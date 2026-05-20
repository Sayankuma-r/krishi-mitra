import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';

interface WeatherApiResponse {
  main: {
    temp: number;
    humidity: number;
  };
  wind: {
    speed: number;
  };
  rain?: {
    '1h'?: number;
  };
  name: string;
}

interface FarmerLocation {
  id: string;
  userId: string;
  latitude: number;
  longitude: number;
}

export const weatherIntegrationHandler = functions.pubsub
  .schedule('every 6 hours')
  .onRun(async (_context) => {
    const db = admin.firestore();
    const apiKey = functions.config().openweather?.api_key;

    if (!apiKey) {
      if (process.env.NODE_ENV !== 'production') {
        console.log('[weatherIntegration] No API key configured, skipping.');
      }
      return null;
    }

    try {
      // Fetch distinct user locations from settings
      const settingsSnap = await db.collection('userSettings').get();
      const locations: FarmerLocation[] = [];

      settingsSnap.forEach((doc) => {
        const data = doc.data();
        if (data.location?.latitude && data.location?.longitude) {
          locations.push({
            id: doc.id,
            userId: data.userId || doc.id,
            latitude: data.location.latitude,
            longitude: data.location.longitude,
          });
        }
      });

      const batch = db.batch();
      const now = admin.firestore.Timestamp.now();

      for (const loc of locations) {
        try {
          const url =
            `https://api.openweathermap.org/data/2.5/weather?lat=${loc.latitude}` +
            `&lon=${loc.longitude}&appid=${apiKey}&units=metric`;

          const axios = await import('axios');
          const resp = await axios.default.get<WeatherApiResponse>(url, { timeout: 10000 });
          const d = resp.data;

          const weatherRef = db.collection('weatherCache').doc(`${loc.userId}`);
          batch.set(weatherRef, {
            userId: loc.userId,
            latitude: loc.latitude,
            longitude: loc.longitude,
            temperature: d.main.temp,
            humidity: d.main.humidity,
            windSpeed: d.wind.speed,
            rainfall: d.rain?.['1h'] ?? 0,
            locationName: d.name,
            updatedAt: now,
          });
        } catch (err) {
          // Per-location failure should not abort the whole run
          if (process.env.FUNCTIONS_EMULATOR) {
            console.error('[weatherIntegration] fetch error for', loc.userId, err);
          }
        }
      }

      await batch.commit();
      return null;
    } catch (error) {
      console.error('[weatherIntegration] Fatal error:', error);
      return null;
    }
  });
