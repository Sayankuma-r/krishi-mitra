import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { offlineDB } from '../config/database';
import { signOut } from 'firebase/auth';
import { auth } from '../config/firebase';

const Settings: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { state, dispatch, getCurrentLocation, requestNotificationPermission } = useApp();
  const [settings, setSettings] = useState({
    language: i18n.language,
    notifications: state.notifications,
    offlineMode: true,
    highContrast: state.highContrast,
    voiceEnabled: state.voiceEnabled,
    locationEnabled: !!state.location
  });
  const [storageInfo, setStorageInfo] = useState({ used: 0, quota: 0 });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadStorageInfo();
    loadUserSettings();
  }, []);

  const loadStorageInfo = async () => {
    try {
      const info = await offlineDB.getStorageUsage();
      setStorageInfo(info);
    } catch (error) {
      console.error('Error loading storage info:', error);
    }
  };

  const loadUserSettings = async () => {
    try {
      const userSettings = await offlineDB.getUserSettings();
      if (userSettings) {
        setSettings(prev => ({
          ...prev,
          language: userSettings.language,
          notifications: userSettings.notifications,
          offlineMode: userSettings.offlineMode,
          highContrast: userSettings.highContrast,
          voiceEnabled: userSettings.voiceEnabled
        }));
      }
    } catch (error) {
      console.error('Error loading user settings:', error);
    }
  };

  const saveSettings = async (newSettings: typeof settings) => {
    try {
      setLoading(true);
      
      // Update local state
      setSettings(newSettings);
      
      // Update app context
      dispatch({ type: 'SET_LANGUAGE', payload: newSettings.language });
      dispatch({ type: 'SET_HIGH_CONTRAST', payload: newSettings.highContrast });
      dispatch({ type: 'SET_VOICE_ENABLED', payload: newSettings.voiceEnabled });
      dispatch({ type: 'SET_NOTIFICATIONS', payload: newSettings.notifications });
      
      // Change language
      i18n.changeLanguage(newSettings.language);
      
      // Save to offline database
      await offlineDB.saveUserSettings({
        id: 'default',
        language: newSettings.language,
        notifications: newSettings.notifications,
        offlineMode: newSettings.offlineMode,
        highContrast: newSettings.highContrast,
        voiceEnabled: newSettings.voiceEnabled,
        location: state.location || undefined,
        cropTypes: [],
        lastSync: Date.now()
      });
    } catch (error) {
      console.error('Error saving settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLanguageChange = (language: string) => {
    saveSettings({ ...settings, language });
  };

  const handleNotificationToggle = async () => {
    if (!settings.notifications) {
      const granted = await requestNotificationPermission();
      saveSettings({ ...settings, notifications: granted });
    } else {
      saveSettings({ ...settings, notifications: false });
    }
  };

  const handleLocationToggle = async () => {
    if (!settings.locationEnabled) {
      try {
        await getCurrentLocation();
        setSettings(prev => ({ ...prev, locationEnabled: true }));
      } catch (error) {
        alert('Location access denied. Please enable location in your browser settings.');
      }
    } else {
      // Can't really disable location once granted, but we can update the setting
      setSettings(prev => ({ ...prev, locationEnabled: false }));
    }
  };

  const clearAllData = async () => {
    if (confirm('Are you sure you want to clear all offline data? This action cannot be undone.')) {
      try {
        setLoading(true);
        await offlineDB.clearAllData();
        await loadStorageInfo();
        alert('All data cleared successfully!');
      } catch (error) {
        console.error('Error clearing data:', error);
        alert('Failed to clear data. Please try again.');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSignOut = async () => {
    if (confirm('Are you sure you want to sign out?')) {
      try {
        await signOut(auth);
      } catch (error) {
        console.error('Error signing out:', error);
      }
    }
  };

  const formatStorageSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStoragePercentage = () => {
    if (storageInfo.quota === 0) return 0;
    return Math.round((storageInfo.used / storageInfo.quota) * 100);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          {t('settings.title')}
        </h1>
        <p className="text-gray-600">
          Customize your Krishi Mitra experience
        </p>
      </div>

      {/* User Info */}
      {state.user && (
        <div className="card-glass p-6 mb-6">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-primary-500 rounded-full flex items-center justify-center">
              <span className="text-2xl text-white">👤</span>
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                {state.user.displayName || 'Farmer'}
              </h3>
              <p className="text-gray-600">{state.user.email}</p>
              <p className="text-sm text-gray-500">
                {state.user.isAnonymous ? 'Anonymous User' : 'Registered User'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Language Settings */}
      <div className="card-glass p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          {t('settings.language')}
        </h2>
        <div className="space-y-3">
          {[
            { code: 'en', name: 'English', flag: '🇺🇸' },
            { code: 'hi', name: 'हिंदी', flag: '🇮🇳' },
            { code: 'kn', name: 'ಕನ್ನಡ', flag: '🇮🇳' }
          ].map((lang) => (
            <button
              key={lang.code}
              onClick={() => handleLanguageChange(lang.code)}
              className={`w-full flex items-center justify-between p-4 rounded-lg border-2 transition-all ${
                settings.language === lang.code
                  ? 'border-primary-500 bg-primary-50'
                  : 'border-gray-200 hover:border-primary-300'
              }`}
            >
              <div className="flex items-center space-x-3">
                <span className="text-2xl">{lang.flag}</span>
                <span className="font-medium">{lang.name}</span>
              </div>
              {settings.language === lang.code && (
                <span className="text-primary-500">✓</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* App Settings */}
      <div className="card-glass p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          App Settings
        </h2>
        <div className="space-y-4">
          {/* Notifications */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-medium text-gray-900">{t('settings.notifications')}</h3>
              <p className="text-sm text-gray-600">Receive alerts and updates</p>
            </div>
            <button
              onClick={handleNotificationToggle}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.notifications ? 'bg-primary-500' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.notifications ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Location */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-medium text-gray-900">{t('settings.location')}</h3>
              <p className="text-sm text-gray-600">Enable location for better alerts</p>
            </div>
            <button
              onClick={handleLocationToggle}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.locationEnabled ? 'bg-primary-500' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.locationEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* High Contrast */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-medium text-gray-900">{t('settings.highContrast')}</h3>
              <p className="text-sm text-gray-600">Better visibility in sunlight</p>
            </div>
            <button
              onClick={() => saveSettings({ ...settings, highContrast: !settings.highContrast })}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.highContrast ? 'bg-primary-500' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.highContrast ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Voice Features */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-medium text-gray-900">{t('settings.voiceEnabled')}</h3>
              <p className="text-sm text-gray-600">Voice recording and playback</p>
            </div>
            <button
              onClick={() => saveSettings({ ...settings, voiceEnabled: !settings.voiceEnabled })}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.voiceEnabled ? 'bg-primary-500' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.voiceEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Offline Mode */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-medium text-gray-900">{t('settings.offlineMode')}</h3>
              <p className="text-sm text-gray-600">Store data locally for offline use</p>
            </div>
            <button
              onClick={() => saveSettings({ ...settings, offlineMode: !settings.offlineMode })}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                settings.offlineMode ? 'bg-primary-500' : 'bg-gray-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  settings.offlineMode ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Storage Info */}
      <div className="card-glass p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          Storage Usage
        </h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-gray-600">Used Storage</span>
            <span className="font-medium">{formatStorageSize(storageInfo.used)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-600">Available Storage</span>
            <span className="font-medium">{formatStorageSize(storageInfo.quota)}</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div
              className="bg-primary-500 h-3 rounded-full transition-all duration-500"
              style={{ width: `${getStoragePercentage()}%` }}
            ></div>
          </div>
          <p className="text-sm text-gray-600">
            {getStoragePercentage()}% of storage used
          </p>
          <button
            onClick={clearAllData}
            disabled={loading}
            className="btn-farmer-danger w-full disabled:opacity-50"
          >
            {loading ? 'Clearing...' : t('settings.clearData')}
          </button>
        </div>
      </div>

      {/* App Info */}
      <div className="card-glass p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          {t('settings.about')}
        </h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-gray-600">{t('settings.version')}</span>
            <span className="font-medium">1.0.0</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-600">Build</span>
            <span className="font-medium">2024.01.19</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-600">Status</span>
            <span className={`font-medium ${state.isOnline ? 'text-green-600' : 'text-yellow-600'}`}>
              {state.isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
        </div>
      </div>

      {/* Links */}
      <div className="card-glass p-6 mb-6">
        <div className="space-y-4">
          <button className="w-full flex items-center justify-between p-4 hover:bg-gray-50 rounded-lg transition-colors">
            <div className="flex items-center space-x-3">
              <span className="text-xl">📋</span>
              <span className="font-medium">{t('settings.privacy')}</span>
            </div>
            <span className="text-gray-400">→</span>
          </button>
          <button className="w-full flex items-center justify-between p-4 hover:bg-gray-50 rounded-lg transition-colors">
            <div className="flex items-center space-x-3">
              <span className="text-xl">❓</span>
              <span className="font-medium">{t('settings.support')}</span>
            </div>
            <span className="text-gray-400">→</span>
          </button>
          <button className="w-full flex items-center justify-between p-4 hover:bg-gray-50 rounded-lg transition-colors">
            <div className="flex items-center space-x-3">
              <span className="text-xl">⭐</span>
              <span className="font-medium">Rate App</span>
            </div>
            <span className="text-gray-400">→</span>
          </button>
        </div>
      </div>

      {/* Sign Out */}
      {state.user && !state.user.isAnonymous && (
        <div className="card-glass p-6">
          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-center space-x-3 p-4 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <span className="text-xl">🚪</span>
            <span className="font-medium">Sign Out</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default Settings;
