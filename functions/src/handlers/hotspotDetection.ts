import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

interface DiseaseReport {
  userId: string;
  location?: {
    latitude: number;
    longitude: number;
  };
  diseaseDetected: boolean;
  diseaseName?: string;
  severity?: 'low' | 'medium' | 'high';
  createdAt: admin.firestore.Timestamp;
}

interface Hotspot {
  id: string;
  location: {
    latitude: number;
    longitude: number;
  };
  diseaseName: string;
  severity: 'low' | 'medium' | 'high';
  reportCount: number;
  affectedArea: number; // in square kilometers
  firstReported: admin.firestore.Timestamp;
  lastReported: admin.firestore.Timestamp;
  status: 'active' | 'monitoring' | 'resolved';
  reports: string[]; // Array of report IDs
}

// Calculate distance between two coordinates using Haversine formula
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

// Determine hotspot severity based on report count and individual severities
const calculateHotspotSeverity = (reports: DiseaseReport[]): 'low' | 'medium' | 'high' => {
  const severityScores = reports.map(report => {
    switch (report.severity) {
      case 'high': return 3;
      case 'medium': return 2;
      case 'low': return 1;
      default: return 1;
    }
  });

  const averageScore = severityScores.reduce((sum, score) => sum + score, 0) / severityScores.length;
  const reportCount = reports.length;

  // Factor in both average severity and number of reports
  const finalScore = averageScore + (reportCount * 0.2);

  if (finalScore >= 4 || reportCount >= 10) return 'high';
  if (finalScore >= 2.5 || reportCount >= 5) return 'medium';
  return 'low';
};

export const hotspotDetectionHandler = functions.firestore
  .document('diseaseReports/{reportId}')
  .onCreate(async (snap, context) => {
    try {
      const newReport = snap.data() as DiseaseReport;
      const reportId = context.params.reportId;

      // Only process reports with location data and confirmed diseases
      if (!newReport.location || !newReport.diseaseDetected || !newReport.diseaseName) {
        console.log('Skipping hotspot detection - missing location or disease data');
        return;
      }

      const db = admin.firestore();
      const { latitude, longitude } = newReport.location;
      const diseaseName = newReport.diseaseName;

      // Define search radius (5km for hotspot detection)
      const searchRadius = 5; // kilometers

      // Get existing hotspots within radius for the same disease
      const hotspotsSnapshot = await db
        .collection('hotspots')
        .where('diseaseName', '==', diseaseName)
        .where('status', 'in', ['active', 'monitoring'])
        .get();

      let nearbyHotspot: Hotspot | null = null;
      let nearbyHotspotId: string | null = null;

      // Check if there's an existing hotspot within radius
      for (const hotspotDoc of hotspotsSnapshot.docs) {
        const hotspot = hotspotDoc.data() as Hotspot;
        const distance = calculateDistance(
          latitude, 
          longitude, 
          hotspot.location.latitude, 
          hotspot.location.longitude
        );

        if (distance <= searchRadius) {
          nearbyHotspot = hotspot;
          nearbyHotspotId = hotspotDoc.id;
          break;
        }
      }

      if (nearbyHotspot && nearbyHotspotId) {
        // Update existing hotspot
        const updatedReports = [...nearbyHotspot.reports, reportId];
        
        // Get all reports for this hotspot to recalculate severity
        const reportPromises = updatedReports.map(id => 
          db.collection('diseaseReports').doc(id).get()
        );
        const reportDocs = await Promise.all(reportPromises);
        const allReports = reportDocs
          .filter(doc => doc.exists)
          .map(doc => doc.data() as DiseaseReport);

        const newSeverity = calculateHotspotSeverity(allReports);
        
        // Calculate affected area (rough estimation based on report spread)
        const coordinates = allReports
          .filter(report => report.location)
          .map(report => report.location!);
        
        let maxDistance = 0;
        for (let i = 0; i < coordinates.length; i++) {
          for (let j = i + 1; j < coordinates.length; j++) {
            const distance = calculateDistance(
              coordinates[i].latitude,
              coordinates[i].longitude,
              coordinates[j].latitude,
              coordinates[j].longitude
            );
            maxDistance = Math.max(maxDistance, distance);
          }
        }
        
        const affectedArea = Math.PI * Math.pow(maxDistance / 2, 2); // Rough circular area

        await db.collection('hotspots').doc(nearbyHotspotId).update({
          reportCount: updatedReports.length,
          severity: newSeverity,
          affectedArea,
          lastReported: admin.firestore.FieldValue.serverTimestamp(),
          reports: updatedReports,
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        console.log(`Updated existing hotspot ${nearbyHotspotId} with new report ${reportId}`);
      } else {
        // Create new hotspot
        const newHotspot: Omit<Hotspot, 'id'> = {
          location: { latitude, longitude },
          diseaseName,
          severity: newReport.severity || 'low',
          reportCount: 1,
          affectedArea: 1, // 1 sq km initial area
          firstReported: admin.firestore.Timestamp.now(),
          lastReported: admin.firestore.Timestamp.now(),
          status: 'active',
          reports: [reportId]
        };

        const hotspotRef = await db.collection('hotspots').add({
          ...newHotspot,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        console.log(`Created new hotspot ${hotspotRef.id} for report ${reportId}`);
      }

      // Check if we need to create an alert for high-severity hotspots
      const hotspotsForAlert = await db
        .collection('hotspots')
        .where('diseaseName', '==', diseaseName)
        .where('severity', '==', 'high')
        .where('status', '==', 'active')
        .get();

      if (hotspotsForAlert.size > 0) {
        // Create community alert
        const alertData = {
          type: 'disease_outbreak',
          title: `High Risk: ${diseaseName} Outbreak Detected`,
          message: `Multiple cases of ${diseaseName} reported in your area. Take preventive measures immediately.`,
          severity: 'high',
          diseaseName,
          location: { latitude, longitude },
          affectedRadius: searchRadius,
          hotspotCount: hotspotsForAlert.size,
          recommendations: [
            'Inspect your crops immediately',
            'Apply preventive treatments',
            'Avoid moving infected plant material',
            'Contact local agricultural extension services'
          ],
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          expiresAt: admin.firestore.Timestamp.fromDate(
            new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days from now
          ),
          isActive: true
        };

        await db.collection('alerts').add(alertData);
        console.log(`Created high-severity alert for ${diseaseName} outbreak`);
      }

    } catch (error) {
      console.error('Error in hotspot detection:', error);
      // Don't throw error to avoid retries - log and continue
    }
  });
