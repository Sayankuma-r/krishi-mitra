import { openDB } from 'idb';
import type { IDBPDatabase } from 'idb';

// ─── Value Types ──────────────────────────────────────────────────────────────

export interface ReportRecord {
  id: string;
  cropType: string;
  symptoms: string[];
  photos: string[];
  location: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  timestamp: number;
  synced: boolean;
  userId?: string;
  diseaseDetection?: {
    disease: string;
    confidence: number;
    remedies: string[];
  };
}

export interface FarmEchoRecord {
  id: string;
  audioBlob: Blob;
  transcript?: string;
  location: {
    latitude: number;
    longitude: number;
  };
  timestamp: number;
  synced: boolean;
  userId?: string;
  tags: string[];
  duration: number;
}

export interface RemedyRecord {
  id: string;
  disease: string;
  remedy: string;
  ingredients: string[];
  instructions: string[];
  effectiveness: number;
  organic: boolean;
  cost: 'low' | 'medium' | 'high';
  language: string;
  lastUpdated: number;
}

export interface AlertRecord {
  id: string;
  disease: string;
  location: {
    latitude: number;
    longitude: number;
    radius: number;
  };
  severity: 'low' | 'medium' | 'high';
  timestamp: number;
  message: string;
  language: string;
  read: boolean;
}

export interface WeatherRecord {
  id: string;
  location: {
    latitude: number;
    longitude: number;
  };
  temperature: number;
  humidity: number;
  rainfall: number;
  windSpeed: number;
  timestamp: number;
  forecast: Array<{
    date: string;
    temperature: { min: number; max: number };
    humidity: number;
    rainfall: number;
  }>;
}

export interface UserSettingsRecord {
  id: string;
  language: string;
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  cropTypes: string[];
  notifications: boolean;
  offlineMode: boolean;
  highContrast: boolean;
  voiceEnabled: boolean;
  lastSync: number;
}

// ─── Store name constants ─────────────────────────────────────────────────────

const DB_NAME = 'KrishiMitraDB';
const DB_VERSION = 2; // v2: added duration to farmEchoes

// ─── Database class ───────────────────────────────────────────────────────────

class OfflineDatabase {
  // Use a relaxed type to bypass idb's strict DBSchema — all I/O is typed at the method level
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private db: IDBPDatabase<any> | null = null;

  async init(): Promise<void> {
    try {
      this.db = await openDB(DB_NAME, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('reports')) {
            const s = db.createObjectStore('reports', { keyPath: 'id' });
            s.createIndex('timestamp', 'timestamp');
            s.createIndex('synced', 'synced');
            s.createIndex('cropType', 'cropType');
          }

          if (!db.objectStoreNames.contains('farmEchoes')) {
            const s = db.createObjectStore('farmEchoes', { keyPath: 'id' });
            s.createIndex('timestamp', 'timestamp');
            s.createIndex('synced', 'synced');
          }

          if (!db.objectStoreNames.contains('remedies')) {
            const s = db.createObjectStore('remedies', { keyPath: 'id' });
            s.createIndex('disease', 'disease');
            s.createIndex('language', 'language');
            s.createIndex('organic', 'organic');
          }

          if (!db.objectStoreNames.contains('alerts')) {
            const s = db.createObjectStore('alerts', { keyPath: 'id' });
            s.createIndex('timestamp', 'timestamp');
            s.createIndex('read', 'read');
            s.createIndex('severity', 'severity');
          }

          if (!db.objectStoreNames.contains('weather')) {
            const s = db.createObjectStore('weather', { keyPath: 'id' });
            s.createIndex('timestamp', 'timestamp');
          }

          if (!db.objectStoreNames.contains('userSettings')) {
            db.createObjectStore('userSettings', { keyPath: 'id' });
          }
        },
      });
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error('[OfflineDB] Failed to initialize:', error);
      }
      throw error;
    }
  }

  private ensureDB() {
    if (!this.db) throw new Error('Database not initialized');
    return this.db;
  }

  // ─── Reports ───────────────────────────────────────────────────────────────

  async addReport(report: ReportRecord): Promise<void> {
    await this.ensureDB().add('reports', report);
  }

  async getReports(limit?: number): Promise<ReportRecord[]> {
    const db = this.ensureDB();
    const all: ReportRecord[] = await db.getAllFromIndex('reports', 'timestamp');
    return limit ? all.slice(-limit) : all;
  }

  async getUnsyncedReports(): Promise<ReportRecord[]> {
    const db = this.ensureDB();
    return db.getAllFromIndex('reports', 'synced', IDBKeyRange.only(false));
  }

  async markReportSynced(id: string): Promise<void> {
    const db = this.ensureDB();
    const tx = db.transaction('reports', 'readwrite');
    const report: ReportRecord | undefined = await tx.store.get(id);
    if (report) {
      report.synced = true;
      await tx.store.put(report);
    }
    await tx.done;
  }

  // ─── Farm Echoes ───────────────────────────────────────────────────────────

  async addFarmEcho(echo: FarmEchoRecord): Promise<void> {
    await this.ensureDB().add('farmEchoes', echo);
  }

  async getFarmEchoes(limit?: number): Promise<FarmEchoRecord[]> {
    const db = this.ensureDB();
    const all: FarmEchoRecord[] = await db.getAllFromIndex('farmEchoes', 'timestamp');
    return limit ? all.slice(-limit) : all;
  }

  async getUnsyncedFarmEchoes(): Promise<FarmEchoRecord[]> {
    const db = this.ensureDB();
    return db.getAllFromIndex('farmEchoes', 'synced', IDBKeyRange.only(false));
  }

  // ─── Remedies ──────────────────────────────────────────────────────────────

  async addRemedy(remedy: RemedyRecord): Promise<void> {
    await this.ensureDB().put('remedies', remedy);
  }

  async getRemediesByDisease(disease: string): Promise<RemedyRecord[]> {
    return this.ensureDB().getAllFromIndex('remedies', 'disease', IDBKeyRange.only(disease));
  }

  async getOrganicRemedies(): Promise<RemedyRecord[]> {
    return this.ensureDB().getAllFromIndex('remedies', 'organic', IDBKeyRange.only(true));
  }

  // ─── Alerts ────────────────────────────────────────────────────────────────

  async addAlert(alert: AlertRecord): Promise<void> {
    await this.ensureDB().put('alerts', alert);
  }

  async getUnreadAlerts(): Promise<AlertRecord[]> {
    return this.ensureDB().getAllFromIndex('alerts', 'read', IDBKeyRange.only(false));
  }

  async markAlertRead(id: string): Promise<void> {
    const db = this.ensureDB();
    const tx = db.transaction('alerts', 'readwrite');
    const alert: AlertRecord | undefined = await tx.store.get(id);
    if (alert) {
      alert.read = true;
      await tx.store.put(alert);
    }
    await tx.done;
  }

  // ─── Weather ───────────────────────────────────────────────────────────────

  async addWeatherData(weather: WeatherRecord): Promise<void> {
    await this.ensureDB().put('weather', weather);
  }

  async getLatestWeather(): Promise<WeatherRecord | undefined> {
    const db = this.ensureDB();
    const index = db.transaction('weather', 'readonly').store.index('timestamp');
    const cursor = await index.openCursor(null, 'prev');
    return cursor?.value as WeatherRecord | undefined;
  }

  // ─── User Settings ─────────────────────────────────────────────────────────

  async saveUserSettings(settings: UserSettingsRecord): Promise<void> {
    await this.ensureDB().put('userSettings', settings);
  }

  async getUserSettings(): Promise<UserSettingsRecord | undefined> {
    return this.ensureDB().get('userSettings', 'default');
  }

  // ─── Utility ───────────────────────────────────────────────────────────────

  async clearAllData(): Promise<void> {
    const db = this.ensureDB();
    const tx = db.transaction(
      ['reports', 'farmEchoes', 'remedies', 'alerts', 'weather'],
      'readwrite'
    );
    await Promise.all([
      tx.objectStore('reports').clear(),
      tx.objectStore('farmEchoes').clear(),
      tx.objectStore('remedies').clear(),
      tx.objectStore('alerts').clear(),
      tx.objectStore('weather').clear(),
      tx.done,
    ]);
  }

  async getStorageUsage(): Promise<{ used: number; quota: number }> {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      const estimate = await navigator.storage.estimate();
      return { used: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
    }
    return { used: 0, quota: 0 };
  }
}

// Export singleton
export const offlineDB = new OfflineDatabase();

// Initialize on module load — failure is silent to allow graceful offline degradation
offlineDB.init().catch(() => {
  if (import.meta.env.DEV) {
    console.warn('[OfflineDB] IndexedDB init failed — offline storage unavailable');
  }
});

export default offlineDB;
