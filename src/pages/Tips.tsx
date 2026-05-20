import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../context/AppContext';

interface Tip {
  id: string;
  title: string;
  description: string;
  category: 'organic' | 'prevention' | 'treatment' | 'seasonal' | 'weather';
  ingredients?: string[];
  instructions: string[];
  effectiveness: number;
  cost: 'low' | 'medium' | 'high';
  season?: string;
  crops: string[];
  language: string;
}

const Tips: React.FC = () => {
  const { t } = useTranslation();
  useApp(); // keeps component subscribed to context
  const [tips, setTips] = useState<Tip[]>([]);
  const [filteredTips, setFilteredTips] = useState<Tip[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const categories = [
    { id: 'all', name: 'All Tips', icon: '📚' },
    { id: 'organic', name: t('tips.categories.organic'), icon: '🌿' },
    { id: 'prevention', name: t('tips.categories.prevention'), icon: '🛡️' },
    { id: 'treatment', name: t('tips.categories.treatment'), icon: '💊' },
    { id: 'seasonal', name: t('tips.categories.seasonal'), icon: '🌦️' },
    { id: 'weather', name: t('tips.categories.weather'), icon: '☀️' }
  ];

  useEffect(() => {
    loadTips();
  }, []);

  useEffect(() => {
    filterTips();
  }, [tips, selectedCategory, searchQuery]);

  const loadTips = async () => {
    try {
      // Mock tips data - in real app, this would come from Firebase/API
      const mockTips: Tip[] = [
        {
          id: 'tip_1',
          title: 'Neem Oil Spray for Pest Control',
          description: 'Natural organic solution to control aphids, whiteflies, and other soft-bodied insects.',
          category: 'organic',
          ingredients: ['Neem oil - 2 tablespoons', 'Water - 1 liter', 'Liquid soap - 1 teaspoon'],
          instructions: [
            'Mix neem oil with liquid soap first',
            'Add the mixture to water and stir well',
            'Spray on affected plants in the evening',
            'Repeat every 7-10 days as needed'
          ],
          effectiveness: 85,
          cost: 'low',
          crops: ['Tomato', 'Cotton', 'Chili', 'Brinjal'],
          language: 'en'
        },
        {
          id: 'tip_2',
          title: 'Garlic-Chili Spray',
          description: 'Powerful organic pesticide that repels most insects and some fungal diseases.',
          category: 'organic',
          ingredients: ['Garlic cloves - 10', 'Green chilies - 5', 'Water - 1 liter', 'Soap - 1 tsp'],
          instructions: [
            'Blend garlic and chilies with little water',
            'Strain the mixture and add to remaining water',
            'Add soap and mix well',
            'Spray early morning or evening',
            'Use within 24 hours of preparation'
          ],
          effectiveness: 80,
          cost: 'low',
          crops: ['All vegetables', 'Fruit trees'],
          language: 'en'
        },
        {
          id: 'tip_3',
          title: 'Cow Urine Fertilizer',
          description: 'Traditional organic fertilizer rich in nitrogen and growth hormones.',
          category: 'organic',
          ingredients: ['Fresh cow urine - 1 liter', 'Water - 10 liters'],
          instructions: [
            'Collect fresh cow urine in clean container',
            'Dilute with water in 1:10 ratio',
            'Apply to soil around plants',
            'Best used in early morning',
            'Apply every 15 days during growing season'
          ],
          effectiveness: 90,
          cost: 'low',
          crops: ['Rice', 'Wheat', 'Vegetables'],
          language: 'en'
        },
        {
          id: 'tip_4',
          title: 'Crop Rotation for Disease Prevention',
          description: 'Systematic rotation of crops to prevent soil-borne diseases and maintain soil health.',
          category: 'prevention',
          instructions: [
            'Rotate crops from different families each season',
            'Follow legumes with cereals for nitrogen benefit',
            'Avoid planting same crop family for 2-3 seasons',
            'Include cover crops to improve soil health',
            'Keep detailed records of rotation schedule'
          ],
          effectiveness: 95,
          cost: 'low',
          crops: ['All crops'],
          language: 'en'
        },
        {
          id: 'tip_5',
          title: 'Turmeric Paste for Fungal Diseases',
          description: 'Natural antifungal treatment using turmeric powder.',
          category: 'treatment',
          ingredients: ['Turmeric powder - 2 tablespoons', 'Water - 1 cup', 'Neem oil - 1 tsp'],
          instructions: [
            'Make paste with turmeric and water',
            'Add neem oil and mix well',
            'Apply directly on affected areas',
            'Cover with banana leaf if possible',
            'Repeat every 3 days until healed'
          ],
          effectiveness: 75,
          cost: 'low',
          crops: ['Tomato', 'Potato', 'Fruit trees'],
          language: 'en'
        },
        {
          id: 'tip_6',
          title: 'Monsoon Preparation Checklist',
          description: 'Essential steps to prepare your crops for monsoon season.',
          category: 'seasonal',
          season: 'Monsoon',
          instructions: [
            'Ensure proper drainage in fields',
            'Apply preventive fungicide spray',
            'Stake tall plants to prevent lodging',
            'Harvest mature crops before heavy rains',
            'Prepare emergency drainage channels'
          ],
          effectiveness: 90,
          cost: 'medium',
          crops: ['All crops'],
          language: 'en'
        },
        {
          id: 'tip_7',
          title: 'Heat Stress Management',
          description: 'Protect crops during extreme heat conditions.',
          category: 'weather',
          instructions: [
            'Increase watering frequency but reduce quantity',
            'Apply mulch to retain soil moisture',
            'Use shade nets for sensitive crops',
            'Spray water on leaves during peak heat',
            'Harvest early morning or late evening'
          ],
          effectiveness: 85,
          cost: 'medium',
          crops: ['Leafy vegetables', 'Tomato', 'Pepper'],
          language: 'en'
        }
      ];

      setTips(mockTips);
    } catch (error) {
      console.error('Error loading tips:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterTips = () => {
    let filtered = tips;

    // Filter by category
    if (selectedCategory !== 'all') {
      filtered = filtered.filter(tip => tip.category === selectedCategory);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(tip =>
        tip.title.toLowerCase().includes(query) ||
        tip.description.toLowerCase().includes(query) ||
        tip.crops.some(crop => crop.toLowerCase().includes(query)) ||
        tip.ingredients?.some(ingredient => ingredient.toLowerCase().includes(query))
      );
    }

    setFilteredTips(filtered);
  };

  const getCostColor = (cost: string) => {
    switch (cost) {
      case 'low':
        return 'text-green-600 bg-green-100';
      case 'medium':
        return 'text-yellow-600 bg-yellow-100';
      case 'high':
        return 'text-red-600 bg-red-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  const getEffectivenessColor = (effectiveness: number) => {
    if (effectiveness >= 90) return 'text-green-600';
    if (effectiveness >= 75) return 'text-yellow-600';
    return 'text-red-600';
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
          {t('tips.title')}
        </h1>
        <p className="text-gray-600">
          Organic and sustainable farming solutions
        </p>
      </div>

      {/* Search Bar */}
      <div className="mb-6">
        <div className="relative">
          <input
            type="text"
            placeholder={t('tips.searchTips')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-farmer w-full pl-12"
          />
          <div className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400">
            🔍
          </div>
        </div>
      </div>

      {/* Category Filters */}
      <div className="flex space-x-2 mb-6 overflow-x-auto pb-2">
        {categories.map((category) => (
          <button
            key={category.id}
            onClick={() => setSelectedCategory(category.id)}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium whitespace-nowrap ${
              selectedCategory === category.id
                ? 'bg-primary-500 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            <span>{category.icon}</span>
            <span>{category.name}</span>
          </button>
        ))}
      </div>

      {/* Tips List */}
      {filteredTips.length > 0 ? (
        <div className="space-y-6">
          {filteredTips.map((tip) => (
            <div key={tip.id} className="card-glass p-6">
              {/* Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">
                    {tip.title}
                  </h3>
                  <p className="text-gray-600 mb-3">
                    {tip.description}
                  </p>
                  <div className="flex items-center space-x-4">
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${getCostColor(tip.cost)}`}>
                      {tip.cost.charAt(0).toUpperCase() + tip.cost.slice(1)} Cost
                    </span>
                    <span className={`font-medium ${getEffectivenessColor(tip.effectiveness)}`}>
                      {tip.effectiveness}% Effective
                    </span>
                  </div>
                </div>
                <div className="text-3xl ml-4">
                  {categories.find(c => c.id === tip.category)?.icon || '📝'}
                </div>
              </div>

              {/* Ingredients */}
              {tip.ingredients && tip.ingredients.length > 0 && (
                <div className="mb-4">
                  <h4 className="font-semibold text-gray-900 mb-2">Ingredients:</h4>
                  <ul className="space-y-1">
                    {tip.ingredients.map((ingredient, index) => (
                      <li key={index} className="flex items-start space-x-2">
                        <span className="text-primary-500 mt-1">•</span>
                        <span className="text-gray-700">{ingredient}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Instructions */}
              <div className="mb-4">
                <h4 className="font-semibold text-gray-900 mb-2">Instructions:</h4>
                <ol className="space-y-2">
                  {tip.instructions.map((instruction, index) => (
                    <li key={index} className="flex items-start space-x-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-primary-500 text-white rounded-full flex items-center justify-center text-sm font-medium">
                        {index + 1}
                      </span>
                      <span className="text-gray-700">{instruction}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Suitable Crops */}
              <div className="mb-4">
                <h4 className="font-semibold text-gray-900 mb-2">Suitable for:</h4>
                <div className="flex flex-wrap gap-2">
                  {tip.crops.map((crop, index) => (
                    <span
                      key={index}
                      className="px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm"
                    >
                      {crop}
                    </span>
                  ))}
                </div>
              </div>

              {/* Season Info */}
              {tip.season && (
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <span>🌦️</span>
                  <span>Best for: {tip.season}</span>
                </div>
              )}

              {/* Actions */}
              <div className="flex space-x-3 mt-4 pt-4 border-t border-gray-200">
                <button className="flex items-center space-x-2 text-primary-600 hover:text-primary-700">
                  <span>📋</span>
                  <span>Save Tip</span>
                </button>
                <button className="flex items-center space-x-2 text-primary-600 hover:text-primary-700">
                  <span>📤</span>
                  <span>Share</span>
                </button>
                <button className="flex items-center space-x-2 text-primary-600 hover:text-primary-700">
                  <span>⭐</span>
                  <span>Rate</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <div className="text-6xl mb-4">🔍</div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            No tips found
          </h3>
          <p className="text-gray-600">
            Try adjusting your search or category filter
          </p>
        </div>
      )}

      {/* Community Contribution */}
      <div className="card-glass p-6 mt-8">
        <div className="text-center">
          <div className="text-4xl mb-4">🤝</div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            Share Your Knowledge
          </h3>
          <p className="text-gray-600 mb-4">
            Have a farming tip that works? Share it with the community!
          </p>
          <button className="btn-farmer">
            <span className="text-2xl mr-2">✍️</span>
            Submit Tip
          </button>
        </div>
      </div>
    </div>
  );
};

export default Tips;
