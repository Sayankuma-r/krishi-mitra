import React from 'react';
import { useTranslation } from 'react-i18next';

const OfflineIndicator: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-yellow-500 text-yellow-900 px-4 py-2 text-center text-sm font-medium">
      <div className="flex items-center justify-center space-x-2">
        <div className="w-2 h-2 bg-yellow-900 rounded-full animate-pulse"></div>
        <span>{t('common.offline')} - {t('upload.offlineMode')}</span>
      </div>
    </div>
  );
};

export default OfflineIndicator;
