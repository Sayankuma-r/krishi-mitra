import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { offlineDB } from '../config/database';

interface WeatherData {
  temperature: number;
  humidity: number;
  description: string;
  location: string;
}

interface RecentReport {
  id: string;
  cropType: string;
  timestamp: number;
  diseaseDetection?: {
    disease: string;
    confidence: number;
  };
}

const Home: React.FC = () => {
  const { t } = useTranslation();
  const { state, getCurrentLocation } = useApp();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [recentReports, setRecentReports] = useState<RecentReport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadHomeData();
  }, []);

  const loadHomeData = async () => {
    try {
      // Load recent reports
      const reports = await offlineDB.getReports(5);
      setRecentReports(reports);

      // Load weather data if location is available
      if (state.location) {
        await loadWeatherData();
      } else {
        // Try to get location
        try {
          await getCurrentLocation();
        } catch (error) {
          console.log('Location not available:', error);
        }
      }
    } catch (error) {
      console.error('Error loading home data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadWeatherData = async () => {
    if (!state.location) return;

    try {
      // First check offline cache
      const cachedWeather = await offlineDB.getLatestWeather();
      const now = Date.now();
      
      // Use cached data if it's less than 15 minutes old
      if (cachedWeather && (now - cachedWeather.timestamp) < 15 * 60 * 1000) {
        setWeather({
          temperature: cachedWeather.temperature,
          humidity: cachedWeather.humidity,
          description: 'Cached data',
          location: state.location.address || 'Current location'
        });
        return;
      }

      // Fetch fresh weather data if online
      if (state.isOnline && import.meta.env.VITE_OPENWEATHER_API_KEY) {
        const response = await fetch(
          `https://api.openweathermap.org/data/2.5/weather?lat=${state.location.latitude}&lon=${state.location.longitude}&appid=${import.meta.env.VITE_OPENWEATHER_API_KEY}&units=metric`
        );
        
        if (response.ok) {
          const data = await response.json();
          const weatherData = {
            temperature: Math.round(data.main.temp),
            humidity: data.main.humidity,
            description: data.weather[0].description,
            location: data.name
          };
          
          setWeather(weatherData);
          
          // Cache the weather data
          await offlineDB.addWeatherData({
            id: `weather_${now}`,
            location: state.location,
            temperature: data.main.temp,
            humidity: data.main.humidity,
            rainfall: data.rain?.['1h'] || 0,
            windSpeed: data.wind.speed,
            timestamp: now,
            forecast: [] // TODO: Add forecast data
          });
        }
      }
    } catch (error) {
      console.error('Error loading weather data:', error);
    }
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString();
  };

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
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          {t('home.welcome')}
        </h1>
        <p className="text-gray-600 text-lg">
          {t('appTagline')}
        </p>
      </div>

      {/* Weather Card */}
      {weather && (
        <div className="card-glass p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            {t('home.weatherInfo')}
          </h2>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-3xl font-bold text-primary-600">
                {weather.temperature}°C
              </p>
              <p className="text-gray-600 capitalize">
                {weather.description}
              </p>
              <p className="text-sm text-gray-500">
                {weather.location}
              </p>
            </div>
            <div className="text-right">
              <p className="text-lg font-medium text-gray-700">
                {t('weather.humidity')}: {weather.humidity}%
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          {t('home.quickActions')}
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <Link
            to="/upload"
            className="btn-farmer flex-col space-y-2 h-32"
          >
            <span className="text-4xl">📷</span>
            <div className="text-center">
              <p className="font-semibold">{t('home.scanCrop')}</p>
              <p className="text-sm opacity-90">{t('home.scanCropDesc')}</p>
            </div>
          </Link>

          <Link
            to="/farmecho"
            className="btn-farmer flex-col space-y-2 h-32"
          >
            <span className="text-4xl">🎤</span>
            <div className="text-center">
              <p className="font-semibold">{t('home.recordEcho')}</p>
              <p className="text-sm opacity-90">{t('home.recordEchoDesc')}</p>
            </div>
          </Link>

          <Link
            to="/alerts"
            className="btn-farmer flex-col space-y-2 h-32"
          >
            <span className="text-4xl">🚨</span>
            <div className="text-center">
              <p className="font-semibold">{t('home.viewAlerts')}</p>
              <p className="text-sm opacity-90">{t('home.viewAlertsDesc')}</p>
            </div>
          </Link>

          <Link
            to="/myfarm"
            className="btn-farmer flex-col space-y-2 h-32"
          >
            <span className="text-4xl">🌱</span>
            <div className="text-center">
              <p className="font-semibold">{t('nav.myFarm')}</p>
              <p className="text-sm opacity-90">View your farm data</p>
            </div>
          </Link>
        </div>
      </div>

      {/* Recent Reports */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          {t('home.recentReports')}
        </h2>
        {recentReports.length > 0 ? (
          <div className="space-y-3">
            {recentReports.map((report) => (
              <div key={report.id} className="card-glass p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">
                      {report.cropType}
                    </p>
                    <p className="text-sm text-gray-600">
                      {formatDate(report.timestamp)}
                    </p>
                    {report.diseaseDetection && (
                      <p className="text-sm text-red-600">
                        {report.diseaseDetection.disease} 
                        ({Math.round(report.diseaseDetection.confidence * 100)}%)
                      </p>
                    )}
                  </div>
                  <div className="text-2xl">
                    {report.diseaseDetection ? '🦠' : '✅'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card-glass p-8 text-center">
            <div className="text-6xl mb-4">🌾</div>
            <p className="text-gray-600">{t('home.noReports')}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Home;
