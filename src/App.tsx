import React, { Suspense, useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { registerSW } from 'virtual:pwa-register';

// Import configurations (i18n is already initialized in main.tsx — don't duplicate)
import { offlineDB } from './config/database';
import { db as firestoreDB } from './config/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

// Import components
import Navbar from './components/layout/Navbar';
import LoadingSpinner from './components/ui/LoadingSpinner';
import OfflineIndicator from './components/ui/OfflineIndicator';
import Toast from './components/ui/Toast';
import ErrorBoundary from './components/ui/ErrorBoundary';

// Import pages (lazy loaded for better performance)
const Home = React.lazy(() => import('./pages/Home'));
const Upload = React.lazy(() => import('./pages/Upload'));
const Alerts = React.lazy(() => import('./pages/Alerts'));
const MyFarm = React.lazy(() => import('./pages/MyFarm'));
const Tips = React.lazy(() => import('./pages/Tips'));
const Settings = React.lazy(() => import('./pages/Settings'));
const FarmEcho = React.lazy(() => import('./pages/FarmEcho'));
const Onboarding = React.lazy(() => import('./pages/Onboarding'));



  // Sync offline reports to Firestore when coming back online
  const syncOfflineData = async () => {
    if (!navigator.onLine) return;

    try {
      const unsyncedReports = await offlineDB.getUnsyncedReports();
      const unsyncedEchoes = await offlineDB.getUnsyncedFarmEchoes();
      let synced = 0;

      for (const report of unsyncedReports) {
        try {
          await addDoc(collection(firestoreDB, 'reports'), {
            userId: report.userId ?? 'anonymous',
            crop: report.cropType,
            disease: report.diseaseDetection?.disease ?? null,
            confidence: report.diseaseDetection?.confidence ?? null,
            remedy: report.diseaseDetection?.remedies ?? [],
            imageUrl: null, // stored locally as base64, not uploaded
            location: report.location,
            timestamp: serverTimestamp(),
            synced: true,
          });
          await offlineDB.markReportSynced(report.id);
          synced++;
        } catch {
          // Per-item failure should not abort the whole sync
        }
      }

      if (unsyncedReports.length > 0 || unsyncedEchoes.length > 0) {
        const total = unsyncedReports.length + unsyncedEchoes.length;
        if (synced > 0) {
          showToast(`Synced ${synced} of ${total} items`, 'success');
        }
      }
    } catch {
      showToast('Failed to sync some data. Will retry later.', 'error');
    }
  };

  // Show toast notification
  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type, show: true });
    setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, 4000);
  };

  // Complete onboarding
  const completeOnboarding = async () => {
    try {
      await offlineDB.saveUserSettings({
        id: 'default',
        language: i18n.language,
        notifications: true,
        offlineMode: true,
        highContrast: false,
        voiceEnabled: true,
        cropTypes: [],
        lastSync: Date.now(),
      });
      setShowOnboarding(false);
    } catch {
      // Even if saving fails, let the user through
      setShowOnboarding(false);
    }
  };

  if (showOnboarding) {
    return (
      <Suspense fallback={<LoadingSpinner />}>
        <Onboarding onComplete={completeOnboarding} />
      </Suspense>
    );
  }

  return (
    <AppProvider>
      <Router>
        <div className="min-h-screen bg-gray-50">
          {/* Offline Indicator */}
          {!isOnline && <OfflineIndicator />}

          {/* Navigation */}
          <Navbar />

          {/* Main Content */}
          <main className="pb-20">
            <ErrorBoundary>
              <Suspense fallback={<LoadingSpinner />}>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/upload" element={<Upload />} />
                  <Route path="/alerts" element={<Alerts />} />
                  <Route path="/myfarm" element={<MyFarm />} />
                  <Route path="/tips" element={<Tips />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/farmecho" element={<FarmEcho />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </main>

          {/* Toast Notifications */}
          <Toast
            message={toast.message}
            type={toast.type}
            show={toast.show}
            onClose={() => setToast((prev) => ({ ...prev, show: false }))}
          />
        </div>
      </Router>
    </AppProvider>
  );
}

export default App;