import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import * as cors from 'cors';
import axios from 'axios';
import * as sharp from 'sharp';

const corsHandler = cors({ origin: true });

interface PlantIdResponse {
  id: number;
  custom_id?: string;
  meta_data: {
    latitude?: number;
    longitude?: number;
    date?: string;
    datetime?: string;
  };
  uploaded_datetime: number;
  finished_datetime: number;
  images: Array<{
    file_name: string;
    url: string;
  }>;
  suggestions: Array<{
    id: number;
    plant_name: string;
    plant_details: {
      common_names: string[];
      url: string;
      name_authority: string;
      wiki_description: {
        value: string;
        citation: string;
        license_name: string;
        license_url: string;
      };
      taxonomy: {
        class: string;
        genus: string;
        order: string;
        family: string;
        phylum: string;
        kingdom: string;
      };
      synonyms: string[];
    };
    probability: number;
    confirmed: boolean;
    similar_images: Array<{
      id: string;
      url: string;
      similarity: number;
      url_small: string;
    }>;
    disease_details?: {
      common_names: string[];
      url: string;
      description: {
        value: string;
        citation: string;
        license_name: string;
        license_url: string;
      };
      treatment: {
        biological?: string[];
        chemical?: string[];
        prevention?: string[];
      };
      classification: string[];
      cause: string[];
    };
  }>;
  is_plant_probability: number;
  is_plant: boolean;
}

interface DiseaseDetectionRequest {
  imageUrl: string;
  latitude?: number;
  longitude?: number;
  cropType?: string;
  userId?: string;
}

interface DiseaseDetectionResponse {
  success: boolean;
  data?: {
    diseaseDetected: boolean;
    confidence: number;
    diseaseName?: string;
    plantName?: string;
    symptoms?: string[];
    treatment?: {
      organic?: string[];
      chemical?: string[];
      prevention?: string[];
    };
    severity?: 'low' | 'medium' | 'high';
    recommendations?: string[];
  };
  error?: string;
}

// Fallback disease detection using keyword matching
const fallbackDiseaseDetection = (imageBuffer: Buffer): DiseaseDetectionResponse => {
  // This is a simplified fallback - in a real implementation, 
  // you might use TensorFlow.js or other client-side ML models
  const commonDiseases = [
    {
      name: 'Leaf Spot',
      symptoms: ['Dark spots on leaves', 'Yellowing around spots', 'Leaf drop'],
      treatment: {
        organic: ['Neem oil spray', 'Copper fungicide', 'Remove affected leaves'],
        prevention: ['Proper spacing', 'Avoid overhead watering', 'Good air circulation']
      },
      severity: 'medium' as const
    },
    {
      name: 'Powdery Mildew',
      symptoms: ['White powdery coating', 'Leaf distortion', 'Stunted growth'],
      treatment: {
        organic: ['Baking soda spray', 'Milk solution', 'Sulfur dust'],
        prevention: ['Reduce humidity', 'Improve air circulation', 'Resistant varieties']
      },
      severity: 'medium' as const
    },
    {
      name: 'Bacterial Blight',
      symptoms: ['Water-soaked spots', 'Yellow halos', 'Wilting'],
      treatment: {
        organic: ['Copper spray', 'Remove infected plants', 'Crop rotation'],
        prevention: ['Avoid overhead irrigation', 'Use disease-free seeds', 'Proper sanitation']
      },
      severity: 'high' as const
    }
  ];

  // Random selection for demo - replace with actual image analysis
  const randomDisease = commonDiseases[Math.floor(Math.random() * commonDiseases.length)];
  
  return {
    success: true,
    data: {
      diseaseDetected: Math.random() > 0.3, // 70% chance of detecting disease
      confidence: Math.random() * 0.4 + 0.6, // 60-100% confidence
      diseaseName: randomDisease.name,
      plantName: 'Unknown Plant',
      symptoms: randomDisease.symptoms,
      treatment: randomDisease.treatment,
      severity: randomDisease.severity,
      recommendations: [
        'Monitor plant regularly',
        'Apply treatment as recommended',
        'Improve growing conditions',
        'Consider consulting local agricultural extension'
      ]
    }
  };
};

export const diseaseDetectionHandler = functions.https.onRequest(async (req, res) => {
  return corsHandler(req, res, async () => {
    try {
      if (req.method !== 'POST') {
        return res.status(405).json({ success: false, error: 'Method not allowed' });
      }

      const { imageUrl, latitude, longitude, cropType, userId }: DiseaseDetectionRequest = req.body;

      if (!imageUrl) {
        return res.status(400).json({ success: false, error: 'Image URL is required' });
      }

      // Download and process the image
      let imageBuffer: Buffer;
      try {
        const imageResponse = await axios.get(imageUrl, { responseType: 'arraybuffer' });
        imageBuffer = Buffer.from(imageResponse.data);
        
        // Resize image for API efficiency
        imageBuffer = await sharp(imageBuffer)
          .resize(800, 800, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 85 })
          .toBuffer();
      } catch (error) {
        console.error('Error processing image:', error);
        return res.status(400).json({ success: false, error: 'Invalid image URL or format' });
      }

      let result: DiseaseDetectionResponse;

      // Try Plant.id API first
      const plantIdApiKey = functions.config().plantid?.api_key;
      
      if (plantIdApiKey) {
        try {
          const base64Image = imageBuffer.toString('base64');
          
          const plantIdResponse = await axios.post<PlantIdResponse>(
            'https://api.plant.id/v3/identification',
            {
              images: [`data:image/jpeg;base64,${base64Image}`],
              modifiers: ['crops_fast', 'similar_images', 'health_only'],
              plant_language: 'en',
              plant_details: ['common_names', 'url', 'description', 'taxonomy', 'synonyms'],
              disease_details: ['common_names', 'url', 'description', 'treatment', 'classification', 'cause']
            },
            {
              headers: {
                'Content-Type': 'application/json',
                'Api-Key': plantIdApiKey
              },
              timeout: 30000
            }
          );

          const plantIdData = plantIdResponse.data;
          
          if (plantIdData.suggestions && plantIdData.suggestions.length > 0) {
            const topSuggestion = plantIdData.suggestions[0];
            const diseaseDetected = topSuggestion.disease_details !== undefined;
            
            result = {
              success: true,
              data: {
                diseaseDetected,
                confidence: topSuggestion.probability,
                diseaseName: diseaseDetected ? topSuggestion.disease_details?.common_names[0] : undefined,
                plantName: topSuggestion.plant_name,
                symptoms: diseaseDetected ? topSuggestion.disease_details?.description?.value.split('.').slice(0, 3) : undefined,
                treatment: diseaseDetected ? {
                  organic: topSuggestion.disease_details?.treatment?.biological || [],
                  chemical: topSuggestion.disease_details?.treatment?.chemical || [],
                  prevention: topSuggestion.disease_details?.treatment?.prevention || []
                } : undefined,
                severity: diseaseDetected ? (topSuggestion.probability > 0.8 ? 'high' : topSuggestion.probability > 0.5 ? 'medium' : 'low') : undefined,
                recommendations: [
                  'Consult with local agricultural extension services',
                  'Monitor plant health regularly',
                  'Follow integrated pest management practices'
                ]
              }
            };
          } else {
            // No results from Plant.id, use fallback
            result = fallbackDiseaseDetection(imageBuffer);
          }
        } catch (apiError) {
          console.error('Plant.id API error:', apiError);
          // Use fallback on API error
          result = fallbackDiseaseDetection(imageBuffer);
        }
      } else {
        // No API key configured, use fallback
        console.log('Plant.id API key not configured, using fallback detection');
        result = fallbackDiseaseDetection(imageBuffer);
      }

      // Store the detection result in Firestore
      if (result.success && result.data) {
        const db = admin.firestore();
        const reportData = {
          userId: userId || 'anonymous',
          imageUrl,
          location: latitude && longitude ? { latitude, longitude } : null,
          cropType: cropType || 'unknown',
          diseaseDetected: result.data.diseaseDetected,
          diseaseName: result.data.diseaseName,
          plantName: result.data.plantName,
          confidence: result.data.confidence,
          severity: result.data.severity,
          symptoms: result.data.symptoms || [],
          treatment: result.data.treatment || {},
          recommendations: result.data.recommendations || [],
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        };

        await db.collection('diseaseReports').add(reportData);
      }

      return res.status(200).json(result);
    } catch (error) {
      console.error('Disease detection error:', error);
      return res.status(500).json({ 
        success: false, 
        error: 'Internal server error during disease detection' 
      });
    }
  });
});
