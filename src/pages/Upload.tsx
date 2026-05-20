import React, { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { offlineDB } from '../config/database';
import { matchSymptoms } from '../utils/symptomMatcher';
import { getRemediesForDisease } from '../utils/offlineRemedies';

interface DiseaseResult {
  disease: string;
  confidence: number;
  remedies: string[];
  isOfflineFallback?: boolean;
}

const Upload: React.FC = () => {
  const { t } = useTranslation();
  const { state } = useApp();
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [cropType, setCropType] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<DiseaseResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [step, setStep] = useState<'capture' | 'details' | 'analyzing' | 'results'>('capture');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isUsingCamera, setIsUsingCamera] = useState(false);

  const cropTypes = [
    'Rice', 'Wheat', 'Maize', 'Cotton', 'Sugarcane', 'Tomato',
    'Potato', 'Onion', 'Chili', 'Soybean', 'Groundnut', 'Other',
  ];

  const commonSymptoms = [
    'Yellowing leaves', 'Brown spots', 'Wilting', 'Stunted growth',
    'Leaf curl', 'White powder', 'Black spots', 'Holes in leaves',
  ];

  // Start camera
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setIsUsingCamera(true);
      }
    } catch {
      setErrorMsg('Camera access denied. Please use file upload instead.');
    }
  };

  // Stop camera
  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
      setIsUsingCamera(false);
    }
  };

  // Capture photo from camera
  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      const context = canvas.getContext('2d');

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      if (context) {
        context.drawImage(video, 0, 0);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const file = new File([blob], 'camera-capture.jpg', { type: 'image/jpeg' });
              handleImageSelect(file);
              stopCamera();
            }
          },
          'image/jpeg',
          0.8
        );
      }
    }
  };

  // Handle file selection
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleImageSelect(file);
    }
  };

  // Process selected image
  const handleImageSelect = (file: File) => {
    setSelectedImage(file);
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      setImagePreview(e.target?.result as string);
      setStep('details');
    };
    reader.readAsDataURL(file);
  };

  // Analyze image with Plant.id v3 API — uses multipart/form-data (NOT JSON)
  const analyzeImage = async () => {
    if (!selectedImage) return;
    if (!cropType) {
      setErrorMsg(t('upload.cropRequired'));
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);
    setStep('analyzing');

    let detectedResult: DiseaseResult;

    try {
      if (state.isOnline && import.meta.env.VITE_PLANT_ID_API_KEY) {
        try {
          // Plant.id v3 requires multipart/form-data — NOT JSON body
          const formData = new FormData();
          formData.append('images', selectedImage);
          formData.append('health', 'all');
          formData.append('language', state.language);

          const response = await fetch('https://plant.id/api/v3/health_assessment', {
            method: 'POST',
            headers: {
              'Api-Key': import.meta.env.VITE_PLANT_ID_API_KEY,
              // Do NOT set Content-Type — browser sets it automatically with boundary for FormData
            },
            body: formData,
          });

          if (!response.ok) {
            throw new Error(`Plant.id API error: ${response.status}`);
          }

          const data = await response.json() as {
            result?: {
              disease?: {
                suggestions?: Array<{
                  name: string;
                  probability: number;
                  details?: {
                    treatment?: {
                      biological?: string[];
                      prevention?: string[];
                    };
                  };
                }>;
              };
              is_healthy?: { probability: number };
            };
          };

          const suggestions = data.result?.disease?.suggestions ?? [];
          const topDisease = suggestions[0];
          const isHealthy = !topDisease || (data.result?.is_healthy?.probability ?? 0) > 0.7;

          if (isHealthy || !topDisease) {
            detectedResult = {
              disease: 'No disease detected',
              confidence: data.result?.is_healthy?.probability ?? 0.9,
              remedies: ['Your crop appears healthy! Continue regular monitoring.'],
            };
          } else {
            const organicRemedies =
              topDisease.details?.treatment?.biological ??
              topDisease.details?.treatment?.prevention ??
              getRemediesForDisease(topDisease.name);

            detectedResult = {
              disease: topDisease.name,
              confidence: topDisease.probability,
              remedies: organicRemedies.length > 0
                ? organicRemedies
                : getRemediesForDisease(topDisease.name),
            };
          }
        } catch (apiErr) {
          if (import.meta.env.DEV) {
            console.error('[Upload] Plant.id API failed, using offline fallback:', apiErr);
          }
          // Fall through to offline analysis
          detectedResult = performOfflineAnalysis(symptoms);
        }
      } else {
        // Offline fallback
        detectedResult = performOfflineAnalysis(symptoms);
      }

      // Save report immediately to IndexedDB
      await saveReport(detectedResult);

      setResult(detectedResult);
      setStep('results');
    } catch (err) {
      setErrorMsg(t('upload.error'));
      setStep('details');
      if (import.meta.env.DEV) {
        console.error('[Upload] analyzeImage error:', err);
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Offline analysis — uses symptomMatcher + offlineRemedies
  const performOfflineAnalysis = (symptomText: string): DiseaseResult => {
    const matched = matchSymptoms(symptomText);
    const remedies = getRemediesForDisease(matched.disease);

    return {
      disease: matched.disease,
      confidence: matched.confidence,
      remedies: remedies.length > 0 ? remedies : [
        'Apply organic compost',
        'Ensure proper watering',
        'Monitor plant regularly',
        'Consult local agricultural expert',
      ],
      isOfflineFallback: true,
    };
  };

  // Save report to IndexedDB — result passed explicitly to avoid closure stale-state bug
  const saveReport = async (reportResult: DiseaseResult) => {
    try {
      await offlineDB.addReport({
        id: `report_${Date.now()}`,
        cropType,
        symptoms: symptoms.split(',').map((s) => s.trim()).filter(Boolean),
        photos: imagePreview ? [imagePreview] : [],
        location: state.location ?? { latitude: 0, longitude: 0 },
        timestamp: Date.now(),
        synced: false, // Always start unsynced; App.tsx syncs when online
        userId: state.user?.uid,
        diseaseDetection: {
          disease: reportResult.disease,
          confidence: reportResult.confidence,
          remedies: reportResult.remedies,
        },
      });
    } catch {
      // Non-critical — report analysis still shown to user
    }
  };

  // Reset form
  const resetForm = () => {
    setSelectedImage(null);
    setImagePreview(null);
    setCropType('');
    setSymptoms('');
    setResult(null);
    setErrorMsg(null);
    setStep('capture');
    stopCamera();
  };

  const renderStep = () => {
    switch (step) {
      case 'capture':
        return (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">{t('upload.title')}</h2>
              <p className="text-gray-600">Take a clear photo of the affected crop</p>
            </div>

            {/* Camera View */}
            {isUsingCamera && (
              <div className="relative">
                <video ref={videoRef} autoPlay playsInline className="w-full rounded-lg" />
                <canvas ref={canvasRef} className="hidden" />
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-4">
                  <button onClick={capturePhoto} className="btn-farmer w-16 h-16">📷</button>
                  <button onClick={stopCamera} className="btn-farmer-secondary w-16 h-16">✕</button>
                </div>
              </div>
            )}

            {!isUsingCamera && (
              <div className="space-y-4">
                <button onClick={startCamera} className="btn-farmer w-full">
                  <span className="text-3xl mr-3">📷</span>
                  {t('upload.takePhoto')}
                </button>

                <div className="text-center text-gray-500">or</div>

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-farmer-secondary w-full"
                >
                  <span className="text-3xl mr-3">📁</span>
                  {t('upload.uploadPhoto')}
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                  aria-label="Upload crop photo"
                />
              </div>
            )}

            {errorMsg && (
              <div className="bg-red-50 border border-red-300 text-red-700 px-4 py-3 rounded-lg text-sm">
                {errorMsg}
              </div>
            )}
          </div>
        );

      case 'details':
        return (
          <div className="space-y-6">
            {/* Image Preview */}
            {imagePreview && (
              <div className="text-center">
                <img
                  src={imagePreview}
                  alt="Crop preview"
                  className="w-full max-w-sm mx-auto rounded-lg shadow-lg"
                />
                <button
                  onClick={resetForm}
                  className="mt-2 text-primary-600 hover:text-primary-700 font-medium"
                >
                  {t('upload.retake')}
                </button>
              </div>
            )}

            {/* Crop Type Selection */}
            <div>
              <label className="block text-lg font-medium text-gray-900 mb-3">
                {t('upload.selectCrop')} <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                {cropTypes.map((crop) => (
                  <button
                    key={crop}
                    onClick={() => setCropType(crop)}
                    className={`p-3 rounded-lg border-2 transition-all ${
                      cropType === crop
                        ? 'border-primary-500 bg-primary-50 text-primary-700 font-semibold'
                        : 'border-gray-300 hover:border-primary-300'
                    }`}
                  >
                    {crop}
                  </button>
                ))}
              </div>
            </div>

            {/* Symptoms */}
            <div>
              <label className="block text-lg font-medium text-gray-900 mb-3">
                {t('upload.addSymptoms')}
              </label>
              <div className="grid grid-cols-2 gap-2 mb-4">
                {commonSymptoms.map((symptom) => (
                  <button
                    key={symptom}
                    onClick={() => {
                      const current = symptoms.split(',').map((s) => s.trim()).filter(Boolean);
                      if (current.includes(symptom)) {
                        setSymptoms(current.filter((s) => s !== symptom).join(', '));
                      } else {
                        setSymptoms([...current, symptom].join(', '));
                      }
                    }}
                    className={`p-2 text-sm rounded-lg border-2 transition-all ${
                      symptoms.includes(symptom)
                        ? 'border-primary-500 bg-primary-50 text-primary-700'
                        : 'border-gray-300 hover:border-primary-300'
                    }`}
                  >
                    {symptom}
                  </button>
                ))}
              </div>
              <textarea
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder={t('upload.symptomsPlaceholder')}
                className="input-farmer w-full h-24 resize-none"
                id="symptoms-input"
              />
            </div>

            {errorMsg && (
              <div className="bg-red-50 border border-red-300 text-red-700 px-4 py-3 rounded-lg text-sm">
                {errorMsg}
              </div>
            )}

            {/* Offline notice */}
            {!state.isOnline && (
              <div className="bg-yellow-50 border border-yellow-300 text-yellow-800 px-4 py-3 rounded-lg text-sm flex items-center space-x-2">
                <span>📡</span>
                <span>{t('upload.offlineMode')}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              onClick={analyzeImage}
              disabled={!cropType || isAnalyzing}
              className="btn-farmer w-full disabled:opacity-50 disabled:cursor-not-allowed"
              id="detect-disease-btn"
            >
              <span className="text-2xl mr-3">🔍</span>
              {t('upload.submit')}
            </button>
          </div>
        );

      case 'analyzing':
        return (
          <div className="text-center py-12">
            <div className="w-20 h-20 border-4 border-primary-200 border-t-primary-500 rounded-full animate-spin mx-auto mb-6" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">{t('upload.analyzing')}</h2>
            <p className="text-gray-600">
              {state.isOnline ? 'Using AI analysis...' : 'Analyzing offline...'}
            </p>
          </div>
        );

      case 'results':
        return (
          <div className="space-y-6">
            {result && (
              <>
                <div className="text-center">
                  <div className="text-6xl mb-4">
                    {result.disease === 'No disease detected' ? '✅' : '🦠'}
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-2">{result.disease}</h2>
                  <p className="text-lg text-gray-600">
                    {t('results.confidence')}: {Math.round(result.confidence * 100)}%
                  </p>
                  {result.isOfflineFallback && (
                    <p className="text-sm text-yellow-700 mt-1">
                      📡 {t('results.offlineFallback')}
                    </p>
                  )}
                </div>

                <div className="card-glass p-6">
                  <h3 className="text-xl font-semibold text-gray-900 mb-4">
                    {t('results.organicRemedies')}
                  </h3>
                  <ul className="space-y-2">
                    {result.remedies.map((remedy, index) => (
                      <li key={index} className="flex items-start space-x-3">
                        <span className="text-primary-500 mt-1">•</span>
                        <span className="text-gray-700">{remedy}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex space-x-4">
                  <button onClick={resetForm} className="btn-farmer-secondary flex-1">
                    Scan Another
                  </button>
                  <button
                    onClick={() => {
                      if (navigator.share) {
                        navigator.share({
                          title: 'Krishi Mitra — Disease Report',
                          text: `Disease: ${result.disease} (${Math.round(result.confidence * 100)}% confidence)\nRemedies: ${result.remedies.join(', ')}`,
                        }).catch(() => undefined);
                      }
                    }}
                    className="btn-farmer flex-1"
                  >
                    {t('common.share')}
                  </button>
                </div>
              </>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-md mx-auto">{renderStep()}</div>
    </div>
  );
};

export default Upload;
