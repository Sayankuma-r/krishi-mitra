import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';
import { offlineDB } from '../config/database';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

interface FarmStats {
  totalReports: number;
  healthyScans: number;
  diseaseDetected: number;
  echoesShared: number;
  cropTypes: { [key: string]: number };
  monthlyActivity: { month: string; reports: number; healthy: number; diseased: number }[];
}

const MyFarm: React.FC = () => {
  const { t } = useTranslation();
  useApp(); // context subscription — keeps diagnostics fresh when DB updates
  const [stats, setStats] = useState<FarmStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'year'>('month');

  const COLORS = ['#22c55e', '#ef4444', '#f59e0b', '#3b82f6', '#8b5cf6'];

  useEffect(() => {
    loadFarmStats();
  }, [selectedPeriod]);

  const loadFarmStats = async () => {
    try {
      const reports = await offlineDB.getReports();
      const echoes = await offlineDB.getFarmEchoes();

      // Calculate basic stats
      const totalReports = reports.length;
      const healthyScans = reports.filter(r => !r.diseaseDetection || r.diseaseDetection.disease === 'No disease detected').length;
      const diseaseDetected = totalReports - healthyScans;
      const echoesShared = echoes.length;

      // Calculate crop types distribution
      const cropTypes: { [key: string]: number } = {};
      reports.forEach(report => {
        cropTypes[report.cropType] = (cropTypes[report.cropType] || 0) + 1;
      });

      // Calculate monthly activity
      const monthlyActivity = generateMonthlyActivity(reports);

      setStats({
        totalReports,
        healthyScans,
        diseaseDetected,
        echoesShared,
        cropTypes,
        monthlyActivity
      });
    } catch (error) {
      console.error('Error loading farm stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateMonthlyActivity = (reports: Array<{ timestamp: number; diseaseDetection?: { disease: string } }>) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
    const now = new Date();
    
    return months.map((month, index) => {
      const monthReports = reports.filter(report => {
        const reportDate = new Date(report.timestamp);
        return reportDate.getMonth() === (now.getMonth() - months.length + index + 1 + 12) % 12;
      });

      const healthy = monthReports.filter(r => !r.diseaseDetection || r.diseaseDetection.disease === 'No disease detected').length;
      const diseased = monthReports.length - healthy;

      return {
        month,
        reports: monthReports.length,
        healthy,
        diseased
      };
    });
  };

  const getCropTypesChartData = () => {
    if (!stats) return [];
    
    return Object.entries(stats.cropTypes).map(([crop, count]) => ({
      name: crop,
      value: count
    }));
  };

  const getHealthPercentage = () => {
    if (!stats || stats.totalReports === 0) return 0;
    return Math.round((stats.healthyScans / stats.totalReports) * 100);
  };

  const getRecommendations = () => {
    if (!stats) return [];

    const recommendations = [];
    const healthPercentage = getHealthPercentage();

    if (healthPercentage < 70) {
      recommendations.push({
        icon: '🚨',
        title: 'Improve Crop Health',
        description: 'Your crop health is below average. Consider preventive measures.',
        action: 'View Tips'
      });
    }

    if (stats.totalReports < 5) {
      recommendations.push({
        icon: '📷',
        title: 'Regular Monitoring',
        description: 'Scan your crops more frequently for early disease detection.',
        action: 'Scan Now'
      });
    }

    if (stats.echoesShared === 0) {
      recommendations.push({
        icon: '🎤',
        title: 'Share Experience',
        description: 'Share your farming knowledge with the community.',
        action: 'Record Echo'
      });
    }

    if (recommendations.length === 0) {
      recommendations.push({
        icon: '✅',
        title: 'Great Job!',
        description: 'Your farm management is excellent. Keep it up!',
        action: 'Continue'
      });
    }

    return recommendations;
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
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          {t('myFarm.title')}
        </h1>
        <p className="text-gray-600">
          Track your farming progress and insights
        </p>
      </div>

      {/* Period Selection */}
      <div className="flex space-x-2 mb-6">
        {(['week', 'month', 'year'] as const).map((period) => (
          <button
            key={period}
            onClick={() => setSelectedPeriod(period)}
            className={`px-4 py-2 rounded-lg font-medium capitalize ${
              selectedPeriod === period
                ? 'bg-primary-500 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            {period}
          </button>
        ))}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="card-glass p-6 text-center">
          <div className="text-3xl font-bold text-primary-600 mb-2">
            {stats?.totalReports || 0}
          </div>
          <p className="text-gray-600 font-medium">
            {t('myFarm.totalReports')}
          </p>
        </div>

        <div className="card-glass p-6 text-center">
          <div className="text-3xl font-bold text-green-600 mb-2">
            {stats?.healthyScans || 0}
          </div>
          <p className="text-gray-600 font-medium">
            {t('myFarm.healthyScans')}
          </p>
        </div>

        <div className="card-glass p-6 text-center">
          <div className="text-3xl font-bold text-red-600 mb-2">
            {stats?.diseaseDetected || 0}
          </div>
          <p className="text-gray-600 font-medium">
            {t('myFarm.diseaseDetected')}
          </p>
        </div>

        <div className="card-glass p-6 text-center">
          <div className="text-3xl font-bold text-blue-600 mb-2">
            {stats?.echoesShared || 0}
          </div>
          <p className="text-gray-600 font-medium">
            {t('myFarm.echoesShared')}
          </p>
        </div>
      </div>

      {/* Health Overview */}
      <div className="card-glass p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          {t('myFarm.cropHealth')}
        </h2>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-4xl font-bold text-primary-600">
              {getHealthPercentage()}%
            </div>
            <p className="text-gray-600">Overall Health Score</p>
          </div>
          <div className="text-6xl">
            {getHealthPercentage() >= 80 ? '🌟' : getHealthPercentage() >= 60 ? '🌱' : '⚠️'}
          </div>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div
            className={`h-3 rounded-full transition-all duration-500 ${
              getHealthPercentage() >= 80 ? 'bg-green-500' :
              getHealthPercentage() >= 60 ? 'bg-yellow-500' : 'bg-red-500'
            }`}
            style={{ width: `${getHealthPercentage()}%` }}
          ></div>
        </div>
      </div>

      {/* Activity Chart */}
      {stats && stats.monthlyActivity.length > 0 && (
        <div className="card-glass p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            {t('myFarm.trends')}
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.monthlyActivity}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="healthy" fill="#22c55e" name="Healthy" />
                <Bar dataKey="diseased" fill="#ef4444" name="Diseased" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Crop Distribution */}
      {stats && Object.keys(stats.cropTypes).length > 0 && (
        <div className="card-glass p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            Crop Distribution
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={getCropTypesChartData()}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }: { name: string; percent: number }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {getCropTypesChartData().map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Recommendations */}
      <div className="card-glass p-6 mb-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          {t('myFarm.recommendations')}
        </h2>
        <div className="space-y-4">
          {getRecommendations().map((rec, index) => (
            <div key={index} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center space-x-4">
                <span className="text-2xl">{rec.icon}</span>
                <div>
                  <h3 className="font-semibold text-gray-900">{rec.title}</h3>
                  <p className="text-gray-600 text-sm">{rec.description}</p>
                </div>
              </div>
              <button className="text-primary-600 hover:text-primary-700 font-medium text-sm">
                {rec.action}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card-glass p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">
          {t('myFarm.recentActivity')}
        </h2>
        {stats && stats.totalReports > 0 ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center space-x-3">
                <span className="text-xl">📷</span>
                <span className="text-gray-700">Last crop scan</span>
              </div>
              <span className="text-gray-500 text-sm">2 hours ago</span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center space-x-3">
                <span className="text-xl">🎤</span>
                <span className="text-gray-700">Shared farming tip</span>
              </div>
              <span className="text-gray-500 text-sm">1 day ago</span>
            </div>
          </div>
        ) : (
          <div className="text-center py-8">
            <div className="text-4xl mb-2">🌱</div>
            <p className="text-gray-600">Start scanning your crops to see activity here</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyFarm;
