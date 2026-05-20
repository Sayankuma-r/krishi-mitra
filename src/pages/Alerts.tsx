import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { offlineDB } from '../config/database';

interface Alert {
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
  affectedCrops?: string[];
  distance?: number;
}

const Alerts: React.FC = () => {
  const { t } = useTranslation();
  const { state } = useApp();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread' | 'high'>('unread');

  useEffect(() => {
    loadAlerts();
  }, []);

  const loadAlerts = async () => {
    try {
      // Load alerts from offline database
      const storedAlerts = await offlineDB.getUnreadAlerts();
      
      // Add some mock alerts for demonstration
      const mockAlerts: Alert[] = [
        {
          id: 'alert_1',
          disease: 'Leaf Blight',
          location: { latitude: 12.9716, longitude: 77.5946, radius: 5 },
          severity: 'high',
          timestamp: Date.now() - 2 * 60 * 60 * 1000, // 2 hours ago
          message: 'High risk of leaf blight detected in your area. Take preventive measures immediately.',
          language: 'en',
          read: false,
          affectedCrops: ['Rice', 'Wheat'],
          distance: 2.3
        },
        {
          id: 'alert_2',
          disease: 'Aphid Infestation',
          location: { latitude: 12.9716, longitude: 77.5946, radius: 10 },
          severity: 'medium',
          timestamp: Date.now() - 6 * 60 * 60 * 1000, // 6 hours ago
          message: 'Moderate aphid activity reported. Monitor your crops closely.',
          language: 'en',
          read: false,
          affectedCrops: ['Cotton', 'Tomato'],
          distance: 4.7
        },
        {
          id: 'alert_3',
          disease: 'Fungal Infection',
          location: { latitude: 12.9716, longitude: 77.5946, radius: 3 },
          severity: 'low',
          timestamp: Date.now() - 24 * 60 * 60 * 1000, // 1 day ago
          message: 'Low risk fungal conditions detected. Ensure proper ventilation.',
          language: 'en',
          read: true,
          affectedCrops: ['Potato', 'Onion'],
          distance: 1.2
        }
      ];

      // Combine stored alerts with mock alerts
      const allAlerts = [...storedAlerts, ...mockAlerts];
      
      // Sort by timestamp (newest first)
      allAlerts.sort((a, b) => b.timestamp - a.timestamp);
      
      setAlerts(allAlerts);
    } catch (error) {
      console.error('Error loading alerts:', error);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (alertId: string) => {
    try {
      await offlineDB.markAlertRead(alertId);
      setAlerts(prev => 
        prev.map(alert => 
          alert.id === alertId ? { ...alert, read: true } : alert
        )
      );
    } catch (error) {
      console.error('Error marking alert as read:', error);
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'bg-red-100 border-red-500 text-red-800';
      case 'medium':
        return 'bg-yellow-100 border-yellow-500 text-yellow-800';
      case 'low':
        return 'bg-green-100 border-green-500 text-green-800';
      default:
        return 'bg-gray-100 border-gray-500 text-gray-800';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'high':
        return '🚨';
      case 'medium':
        return '⚠️';
      case 'low':
        return 'ℹ️';
      default:
        return '📢';
    }
  };

  const formatTimeAgo = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days} day${days > 1 ? 's' : ''} ago`;
    } else if (hours > 0) {
      return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    } else {
      return 'Just now';
    }
  };

  const filteredAlerts = alerts.filter(alert => {
    switch (filter) {
      case 'unread':
        return !alert.read;
      case 'high':
        return alert.severity === 'high';
      default:
        return true;
    }
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary-200 border-t-primary-500 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          {t('alerts.title')}
        </h1>
        <p className="text-gray-600">
          {t('alerts.nearbyHotspots')}
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="flex space-x-2 mb-6 overflow-x-auto">
        <button
          onClick={() => setFilter('unread')}
          className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap ${
            filter === 'unread'
              ? 'bg-primary-500 text-white'
              : 'bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >
          Unread ({alerts.filter(a => !a.read).length})
        </button>
        <button
          onClick={() => setFilter('high')}
          className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap ${
            filter === 'high'
              ? 'bg-red-500 text-white'
              : 'bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >
          High Risk ({alerts.filter(a => a.severity === 'high').length})
        </button>
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap ${
            filter === 'all'
              ? 'bg-gray-500 text-white'
              : 'bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >
          All ({alerts.length})
        </button>
      </div>

      {/* Alerts List */}
      {filteredAlerts.length > 0 ? (
        <div className="space-y-4">
          {filteredAlerts.map((alert) => (
            <div
              key={alert.id}
              className={`card-glass p-6 border-l-4 ${getSeverityColor(alert.severity)} ${
                !alert.read ? 'ring-2 ring-primary-200' : ''
              }`}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <span className="text-2xl">
                    {getSeverityIcon(alert.severity)}
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      {alert.disease}
                    </h3>
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <span>{formatTimeAgo(alert.timestamp)}</span>
                      {alert.distance && (
                        <span>{alert.distance} {t('alerts.distance')}</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getSeverityColor(alert.severity)}`}>
                    {t(`alerts.severity.${alert.severity}`)}
                  </span>
                  {!alert.read && (
                    <div className="w-3 h-3 bg-primary-500 rounded-full"></div>
                  )}
                </div>
              </div>

              <p className="text-gray-700 mb-4">
                {alert.message}
              </p>

              {alert.affectedCrops && alert.affectedCrops.length > 0 && (
                <div className="mb-4">
                  <p className="text-sm font-medium text-gray-900 mb-2">
                    {t('alerts.affectedCrops')}:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {alert.affectedCrops.map((crop, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
                      >
                        {crop}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="text-sm text-gray-600">
                  <span className="font-medium">{t('alerts.recommendations')}:</span>
                  <span className="ml-1">
                    {alert.severity === 'high' 
                      ? 'Take immediate action'
                      : alert.severity === 'medium'
                      ? 'Monitor closely'
                      : 'Stay vigilant'
                    }
                  </span>
                </div>
                {!alert.read && (
                  <button
                    onClick={() => markAsRead(alert.id)}
                    className="text-primary-600 hover:text-primary-700 text-sm font-medium"
                  >
                    {t('alerts.markRead')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <div className="text-6xl mb-4">🌾</div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            {filter === 'unread' ? 'No unread alerts' : 'No alerts found'}
          </h3>
          <p className="text-gray-600">
            {t('alerts.noAlerts')}
          </p>
        </div>
      )}

      {/* Location Permission Notice */}
      {!state.location && (
        <div className="fixed bottom-24 left-4 right-4">
          <div className="bg-blue-100 border border-blue-500 text-blue-800 px-4 py-3 rounded-lg">
            <div className="flex items-center space-x-2">
              <span>📍</span>
              <span className="text-sm">
                Enable location access to receive alerts for your area
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Alerts;
