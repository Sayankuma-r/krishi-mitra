import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

interface ImageMetadata {
  name: string;
  bucket: string;
  contentType: string;
  size: string;
  timeCreated: string;
  updated: string;
  md5Hash: string;
  crc32c: string;
  etag: string;
  generation: string;
  metageneration: string;
}

// Extract crop type from image name or path
const extractCropType = (imageName: string): string => {
  const cropKeywords = {
    'rice': ['rice', 'paddy', 'chawal'],
    'wheat': ['wheat', 'gehun'],
    'corn': ['corn', 'maize', 'makka'],
    'tomato': ['tomato', 'tamatar'],
    'potato': ['potato', 'aloo'],
    'onion': ['onion', 'pyaz'],
    'cotton': ['cotton', 'kapas'],
    'sugarcane': ['sugarcane', 'ganna'],
    'soybean': ['soybean', 'soya'],
    'groundnut': ['groundnut', 'peanut', 'moongfali']
  };

  const lowerName = imageName.toLowerCase();
  
  for (const [crop, keywords] of Object.entries(cropKeywords)) {
    if (keywords.some(keyword => lowerName.includes(keyword))) {
      return crop;
    }
  }
  
  return 'unknown';
};

// Extract location from image path if available
const extractLocationFromPath = (imagePath: string): { state?: string; district?: string } => {
  const pathParts = imagePath.toLowerCase().split('/');
  
  // Common Indian state abbreviations and names
  const stateMapping: { [key: string]: string } = {
    'up': 'Uttar Pradesh',
    'mp': 'Madhya Pradesh',
    'mh': 'Maharashtra',
    'ka': 'Karnataka',
    'tn': 'Tamil Nadu',
    'ap': 'Andhra Pradesh',
    'ts': 'Telangana',
    'pb': 'Punjab',
    'hr': 'Haryana',
    'rj': 'Rajasthan',
    'gj': 'Gujarat',
    'wb': 'West Bengal',
    'or': 'Odisha',
    'jh': 'Jharkhand',
    'cg': 'Chhattisgarh',
    'bihar': 'Bihar',
    'assam': 'Assam',
    'kerala': 'Kerala'
  };

  let detectedState: string | undefined;
  let detectedDistrict: string | undefined;

  for (const part of pathParts) {
    // Check for state codes or names
    if (stateMapping[part]) {
      detectedState = stateMapping[part];
    }
    
    // Simple heuristic for district names (usually longer than state codes)
    if (part.length > 4 && !stateMapping[part] && !detectedDistrict) {
      detectedDistrict = part.charAt(0).toUpperCase() + part.slice(1);
    }
  }

  return { state: detectedState, district: detectedDistrict };
};

// Generate tags based on image analysis
const generateImageTags = (imageName: string, imagePath: string, contentType: string): string[] => {
  const tags: string[] = [];
  
  // Add crop type tag
  const cropType = extractCropType(imageName);
  if (cropType !== 'unknown') {
    tags.push(`crop:${cropType}`);
  }
  
  // Add image type tags
  if (contentType.includes('image')) {
    tags.push('type:image');
    
    if (contentType.includes('jpeg') || contentType.includes('jpg')) {
      tags.push('format:jpeg');
    } else if (contentType.includes('png')) {
      tags.push('format:png');
    } else if (contentType.includes('webp')) {
      tags.push('format:webp');
    }
  }
  
  // Add location tags if available
  const location = extractLocationFromPath(imagePath);
  if (location.state) {
    tags.push(`state:${location.state.toLowerCase().replace(/\s+/g, '_')}`);
  }
  if (location.district) {
    tags.push(`district:${location.district.toLowerCase().replace(/\s+/g, '_')}`);
  }
  
  // Add temporal tags
  const now = new Date();
  const season = getSeason(now);
  tags.push(`season:${season}`);
  tags.push(`year:${now.getFullYear()}`);
  tags.push(`month:${now.getMonth() + 1}`);
  
  // Add purpose tags based on path structure
  if (imagePath.includes('disease') || imagePath.includes('problem')) {
    tags.push('purpose:disease_detection');
  } else if (imagePath.includes('healthy') || imagePath.includes('normal')) {
    tags.push('purpose:healthy_monitoring');
  } else {
    tags.push('purpose:general_monitoring');
  }
  
  return tags;
};

// Determine agricultural season based on date
const getSeason = (date: Date): string => {
  const month = date.getMonth() + 1; // 1-12
  
  if (month >= 4 && month <= 6) {
    return 'summer'; // April-June
  } else if (month >= 7 && month <= 9) {
    return 'monsoon'; // July-September
  } else if (month >= 10 && month <= 12) {
    return 'post_monsoon'; // October-December
  } else {
    return 'winter'; // January-March
  }
};

export const aiTaggingHandler = functions.storage.object().onFinalize(async (object) => {
  try {
    const { name, bucket, contentType, size, timeCreated, md5Hash } = object;
    
    // Only process image files
    if (!contentType || !contentType.startsWith('image/')) {
      console.log('Skipping non-image file:', name);
      return;
    }
    
    // Skip if file is too small (likely not a real crop image)
    const fileSizeKB = parseInt(size || '0') / 1024;
    if (fileSizeKB < 10) {
      console.log('Skipping small file:', name, 'Size:', fileSizeKB, 'KB');
      return;
    }
    
    // Skip if file is in a system directory
    if (name && (name.includes('/.') || name.includes('thumb') || name.includes('cache'))) {
      console.log('Skipping system file:', name);
      return;
    }
    
    const db = admin.firestore();
    const imagePath = name || '';
    const fileName = imagePath.split('/').pop() || '';
    
    // Generate AI tags
    const aiTags = generateImageTags(fileName, imagePath, contentType || '');
    
    // Extract metadata
    const metadata = {
      fileName,
      filePath: imagePath,
      bucket,
      contentType,
      sizeBytes: parseInt(size || '0'),
      sizeKB: Math.round(fileSizeKB),
      uploadedAt: admin.firestore.Timestamp.fromDate(new Date(timeCreated || Date.now())),
      md5Hash,
      aiTags,
      cropType: extractCropType(fileName),
      location: extractLocationFromPath(imagePath),
      season: getSeason(new Date()),
      processed: true,
      processedAt: admin.firestore.FieldValue.serverTimestamp()
    };
    
    // Store metadata in Firestore
    const docRef = await db.collection('imageMetadata').add(metadata);
    
    console.log('AI tagging completed for image:', fileName);
    console.log('Generated tags:', aiTags);
    console.log('Metadata document ID:', docRef.id);
    
    // Update statistics
    await updateImageStats(db, metadata);
    
  } catch (error) {
    console.error('Error in AI tagging:', error);
    // Don't throw error to avoid retries - log and continue
  }
});

// Update image upload statistics
const updateImageStats = async (db: admin.firestore.Firestore, metadata: any) => {
  try {
    const today = new Date();
    const dateKey = today.toISOString().split('T')[0]; // YYYY-MM-DD
    
    const statsRef = db.collection('statistics').doc('imageUploads');
    
    await db.runTransaction(async (transaction) => {
      const statsDoc = await transaction.get(statsRef);
      
      if (statsDoc.exists) {
        const currentStats = statsDoc.data() || {};
        const dailyStats = currentStats.daily || {};
        const cropStats = currentStats.byCrop || {};
        const seasonStats = currentStats.bySeason || {};
        
        // Update daily stats
        dailyStats[dateKey] = (dailyStats[dateKey] || 0) + 1;
        
        // Update crop stats
        if (metadata.cropType && metadata.cropType !== 'unknown') {
          cropStats[metadata.cropType] = (cropStats[metadata.cropType] || 0) + 1;
        }
        
        // Update season stats
        seasonStats[metadata.season] = (seasonStats[metadata.season] || 0) + 1;
        
        transaction.update(statsRef, {
          totalImages: (currentStats.totalImages || 0) + 1,
          totalSizeKB: (currentStats.totalSizeKB || 0) + metadata.sizeKB,
          daily: dailyStats,
          byCrop: cropStats,
          bySeason: seasonStats,
          lastUpdated: admin.firestore.FieldValue.serverTimestamp()
        });
      } else {
        // Create initial stats document
        const initialStats = {
          totalImages: 1,
          totalSizeKB: metadata.sizeKB,
          daily: { [dateKey]: 1 },
          byCrop: metadata.cropType !== 'unknown' ? { [metadata.cropType]: 1 } : {},
          bySeason: { [metadata.season]: 1 },
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          lastUpdated: admin.firestore.FieldValue.serverTimestamp()
        };
        
        transaction.set(statsRef, initialStats);
      }
    });
    
  } catch (error) {
    console.error('Error updating image statistics:', error);
  }
};
