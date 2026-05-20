import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import * as cors from 'cors';
import * as express from 'express';
import { diseaseDetectionHandler } from './handlers/diseaseDetection';
import { hotspotDetectionHandler } from './handlers/hotspotDetection';
import { aiTaggingHandler } from './handlers/aiTagging';
import { weatherIntegrationHandler } from './handlers/weatherIntegration';
import { notificationHandler } from './handlers/notifications';

// Initialize Firebase Admin
admin.initializeApp();

// Initialize Express app with CORS
const app = express();
app.use(cors({ origin: true }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'krishi-mitra-functions'
  });
});

// Disease Detection API
export const detectDisease = functions
  .region('asia-south1')
  .runWith({
    timeoutSeconds: 300,
    memory: '1GB'
  })
  .https.onRequest(diseaseDetectionHandler);

// Hotspot Detection - Triggered when new disease reports are added
export const detectHotspots = functions
  .region('asia-south1')
  .firestore
  .document('diseaseReports/{reportId}')
  .onCreate(hotspotDetectionHandler);

// AI Tagging - Triggered when images are uploaded
export const aiTagging = functions
  .region('asia-south1')
  .storage
  .object()
  .onFinalize(aiTaggingHandler);

// Weather Integration - Scheduled function to update weather data
export const updateWeatherData = functions
  .region('asia-south1')
  .pubsub
  .schedule('every 6 hours')
  .onRun(weatherIntegrationHandler);

// Notification System - Triggered when alerts are created
export const sendNotifications = functions
  .region('asia-south1')
  .firestore
  .document('alerts/{alertId}')
  .onCreate(notificationHandler);

// General API endpoint
export const api = functions
  .region('asia-south1')
  .https.onRequest(app);

// Cleanup old data - Scheduled function
export const cleanupOldData = functions
  .region('asia-south1')
  .pubsub
  .schedule('every 24 hours')
  .onRun(async (context) => {
    const db = admin.firestore();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Clean up old anonymous user data
    const oldReports = await db
      .collection('diseaseReports')
      .where('createdAt', '<', thirtyDaysAgo)
      .where('userId', '==', 'anonymous')
      .get();

    const batch = db.batch();
    oldReports.docs.forEach(doc => {
      batch.delete(doc.ref);
    });

    await batch.commit();
    console.log(`Cleaned up ${oldReports.size} old anonymous reports`);
  });
