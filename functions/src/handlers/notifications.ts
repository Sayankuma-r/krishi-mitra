import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

interface AlertDocument {
  type?: string;
  title?: string;
  message?: string;
  severity?: 'low' | 'medium' | 'high';
  diseaseName?: string;
  location?: {
    latitude: number;
    longitude: number;
  };
  affectedRadius?: number;
}

export const notificationHandler = functions.firestore
  .document('alerts/{alertId}')
  .onCreate(async (snap, context) => {
    const alertId = context.params.alertId;
    const alert = snap.data() as AlertDocument;

    if (!alert) {
      return null;
    }

    try {
      const db = admin.firestore();
      const messaging = admin.messaging();

      // Only send push notifications for high-severity alerts
      if (alert.severity !== 'high') {
        return null;
      }

      // Gather FCM tokens for nearby users
      const usersSnap = await db.collection('userSettings').get();
      const tokens: string[] = [];

      usersSnap.forEach((doc) => {
        const data = doc.data();
        if (data.fcmToken && data.notifications !== false) {
          // Simple proximity check: if user has location and alert has location
          if (alert.location && data.location) {
            const dist = haversineKm(
              data.location.latitude,
              data.location.longitude,
              alert.location.latitude,
              alert.location.longitude
            );
            if (dist <= (alert.affectedRadius ?? 50)) {
              tokens.push(data.fcmToken as string);
            }
          } else {
            // No location data — notify all opted-in users
            tokens.push(data.fcmToken as string);
          }
        }
      });

      if (tokens.length === 0) {
        return null;
      }

      const payload: admin.messaging.MulticastMessage = {
        tokens,
        notification: {
          title: alert.title ?? `🚨 Disease Alert: ${alert.diseaseName ?? 'Unknown'}`,
          body:
            alert.message ??
            'A high-severity disease outbreak has been detected in your area.',
        },
        data: {
          alertId,
          severity: alert.severity ?? 'high',
          type: alert.type ?? 'disease_outbreak',
        },
        android: {
          notification: {
            channelId: 'krishi_alerts',
            priority: 'high',
          },
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
              badge: 1,
            },
          },
        },
      };

      const response = await messaging.sendEachForMulticast(payload);

      if (process.env.FUNCTIONS_EMULATOR) {
        console.log(
          `[notifications] Sent ${response.successCount}/${tokens.length} notifications for alert ${alertId}`
        );
      }

      return null;
    } catch (error) {
      console.error('[notifications] Error sending notifications:', error);
      return null;
    }
  });

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
