import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { signInAnonymously, onAuthStateChanged, browserLocalPersistence, setPersistence } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { auth } from '../config/firebase';

// Types
interface AppState {
  user: User | null;
  loading: boolean;
  isOnline: boolean;
  location: {
    latitude: number;
    longitude: number;
    address?: string;
  } | null;
  language: string;
  theme: 'light' | 'dark';
  highContrast: boolean;
  voiceEnabled: boolean;
  notifications: boolean;
}

type AppAction =
  | { type: 'SET_USER'; payload: User | null }
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_ONLINE'; payload: boolean }
  | { type: 'SET_LOCATION'; payload: AppState['location'] }
  | { type: 'SET_LANGUAGE'; payload: string }
  | { type: 'SET_THEME'; payload: 'light' | 'dark' }
  | { type: 'SET_HIGH_CONTRAST'; payload: boolean }
  | { type: 'SET_VOICE_ENABLED'; payload: boolean }
  | { type: 'SET_NOTIFICATIONS'; payload: boolean };

// Initial state
const initialState: AppState = {
  user: null,
  loading: true,
  isOnline: navigator.onLine,
  location: null,
  language: 'en',
  theme: 'light',
  highContrast: false,
  voiceEnabled: true,
  notifications: true,
};

// Reducer
function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_USER':
      return { ...state, user: action.payload, loading: false };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SET_ONLINE':
      return { ...state, isOnline: action.payload };
    case 'SET_LOCATION':
      return { ...state, location: action.payload };
    case 'SET_LANGUAGE':
      return { ...state, language: action.payload };
    case 'SET_THEME':
      return { ...state, theme: action.payload };
    case 'SET_HIGH_CONTRAST':
      return { ...state, highContrast: action.payload };
    case 'SET_VOICE_ENABLED':
      return { ...state, voiceEnabled: action.payload };
    case 'SET_NOTIFICATIONS':
      return { ...state, notifications: action.payload };
    default:
      return state;
  }
}

// Context
const AppContext = createContext<{
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
  getCurrentLocation: () => Promise<void>;
  requestNotificationPermission: () => Promise<boolean>;
} | null>(null);

// Provider component
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  // Auth state listener — signs in anonymously if no user on first load
  useEffect(() => {
    // Enable local persistence so auth survives page refresh
    setPersistence(auth, browserLocalPersistence)
      .then(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
          if (user) {
            dispatch({ type: 'SET_USER', payload: user });
          } else {
            // No user — sign in anonymously so the app is never blocked
            signInAnonymously(auth)
              .then((result) => {
                dispatch({ type: 'SET_USER', payload: result.user });
              })
              .catch((err) => {
                if (import.meta.env.DEV) {
                  console.error('[AppContext] Anonymous sign-in failed:', err);
                }
                // Still unblock loading even if auth fails
                dispatch({ type: 'SET_LOADING', payload: false });
              });
          }
        });
        return unsubscribe;
      })
      .catch((err) => {
        if (import.meta.env.DEV) {
          console.error('[AppContext] setPersistence failed:', err);
        }
        dispatch({ type: 'SET_LOADING', payload: false });
      });
  }, []);

  // Online/offline listener
  useEffect(() => {
    const handleOnline = () => dispatch({ type: 'SET_ONLINE', payload: true });
    const handleOffline = () => dispatch({ type: 'SET_ONLINE', payload: false });

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Get current location
  const getCurrentLocation = (): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;

          // Try to get address from coordinates
          let address: string | undefined;
          try {
            if (navigator.onLine && import.meta.env.VITE_OPENWEATHER_API_KEY) {
              const response = await fetch(
                `https://api.openweathermap.org/geo/1.0/reverse?lat=${latitude}&lon=${longitude}&limit=1&appid=${import.meta.env.VITE_OPENWEATHER_API_KEY}`
              );
              if (response.ok) {
                const data = await response.json() as Array<{ name: string; state: string; country: string }>;
                if (data.length > 0) {
                  address = `${data[0].name}, ${data[0].state}, ${data[0].country}`;
                }
              }
            }
          } catch {
            // Address lookup is best-effort — ignore errors
          }

          dispatch({
            type: 'SET_LOCATION',
            payload: { latitude, longitude, address },
          });
          resolve();
        },
        (error) => {
          if (import.meta.env.DEV) {
            console.error('[AppContext] Geolocation error:', error);
          }
          reject(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000, // 5 minutes
        }
      );
    });
  };

  // Request notification permission
  const requestNotificationPermission = async (): Promise<boolean> => {
    if (!('Notification' in window)) {
      return false;
    }

    if (Notification.permission === 'granted') {
      return true;
    }

    if (Notification.permission === 'denied') {
      return false;
    }

    const permission = await Notification.requestPermission();
    const granted = permission === 'granted';

    dispatch({ type: 'SET_NOTIFICATIONS', payload: granted });
    return granted;
  };

  const value = {
    state,
    dispatch,
    getCurrentLocation,
    requestNotificationPermission,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// Hook to use the context
export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}

export default AppContext;
