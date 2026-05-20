# 🌾 Krishi Mitra - AI-Powered Crop Disease Management

**Krishi Mitra** is a comprehensive Progressive Web Application (PWA) designed to empower smallholder farmers with AI-driven crop disease detection, organic remedies, and community-based knowledge sharing. Built with React 18, TypeScript, and Firebase, it works offline-first to serve farmers in low-connectivity areas.

## ✨ Features

### 🔍 **AI Disease Detection**
- Photo-based crop disease identification using Plant.id API
- Offline fallback with keyword-based symptom analysis
- High-confidence disease detection with organic remedy suggestions

### 🌱 **Organic Solutions Focus**
- Eco-friendly, low-cost remedies (neem oil, garlic sprays, cow urine fertilizer)
- Traditional farming wisdom combined with modern science
- Cost-effective solutions minimizing chemical dependency

### 🎤 **Farm Echo - Community Voice Sharing**
- Voice recording and playback for farmer experiences
- Location-based peer learning and knowledge exchange
- Multilingual voice transcription and sharing

### 🚨 **Disease Hotspot Alerts**
- Real-time geospatial disease outbreak notifications
- Community-driven alert system with severity levels
- Preventive measure recommendations based on local conditions

### 🌐 **Offline-First Architecture**
- IndexedDB for local data storage and sync
- Service Worker for asset caching and background sync
- Works seamlessly in low-connectivity rural areas

### 🗣️ **Multilingual Support**
- Hindi (हिंदी), English, Kannada (ಕನ್ನಡ) with auto-detection
- Voice input/output in local languages
- Cultural adaptation with local farming practices

## 🛠️ Tech Stack

### Frontend
- **React 18** with TypeScript and Vite
- **Tailwind CSS** with custom farmer-friendly components
- **PWA** capabilities with Workbox service worker
- **i18next** for internationalization
- **Leaflet.js** for offline maps
- **Recharts** for data visualization

### Backend & Services
- **Firebase** (Auth, Firestore, Storage, Functions)
- **Plant.id API** for AI disease detection
- **OpenWeatherMap API** for weather context
- **IndexedDB** for offline data storage

### Key Libraries
- `react-router-dom` - Navigation
- `idb` - IndexedDB wrapper
- `leaflet` & `react-leaflet` - Maps
- `workbox-window` - Service worker management
- `firebase` - Backend services

## 🚀 Getting Started

### Prerequisites
- Node.js 16+ and npm
- Firebase project setup
- API keys for Plant.id and OpenWeatherMap

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd krishi-mitra
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   cp .env.example .env
   ```
   
   Fill in your API keys in `.env`:
   ```env
   VITE_FIREBASE_API_KEY=your_firebase_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   
   VITE_PLANT_ID_API_KEY=your_plant_id_api_key
   VITE_OPENWEATHER_API_KEY=your_openweather_api_key
   ```

4. **Start development server**
   ```bash
   npm run dev
   ```

5. **Build for production**
   ```bash
   npm run build
   ```

---

## 🔧 Setup Before First Run

> [!IMPORTANT]
> These steps must be completed in the Firebase Console before the app will work correctly.
> The app will build and show UI without these, but Firebase features will be blocked.

### 1. Enable Anonymous Authentication

Firebase Console → Authentication → Sign-in method → Anonymous → **Enable**

Without this, the app cannot sign users in and Firestore writes will be rejected.

### 2. Configure Firestore Rules

Firebase Console → Firestore → Rules → paste:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /reports/{doc} {
      allow read, write: if request.auth != null;
    }
    match /echoes/{doc} {
      allow read, write: if request.auth != null;
    }
    match /alerts/{doc} {
      allow read: if request.auth != null;
      allow write: if request.auth != null;
    }
    match /userSettings/{doc} {
      allow read, write: if request.auth != null && request.auth.uid == doc;
    }
    match /hotspots/{doc} {
      allow read: if request.auth != null;
      allow write: if false; // Cloud Functions only
    }
  }
}
```

### 3. Configure Firebase Storage Rules

Firebase Console → Storage → Rules → paste:

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /echoes/{userId}/{file} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == userId
                   && request.resource.size < 10 * 1024 * 1024; // 10MB limit
    }
    match /reports/{userId}/{file} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == userId
                   && request.resource.size < 5 * 1024 * 1024; // 5MB limit
    }
  }
}
```

### 4. Set CORS for Firebase Storage

Create `cors.json`:
```json
[{
  "origin": ["*"],
  "method": ["GET", "POST", "PUT", "DELETE"],
  "maxAgeSeconds": 3600
}]
```

Then apply: `gsutil cors set cors.json gs://YOUR_BUCKET_NAME`

### 5. Create Firestore Indexes

Firebase Console → Firestore → Indexes → Composite Indexes:

| Collection | Fields | Order |
|-----------|--------|-------|
| `reports` | `userId` ASC, `timestamp` DESC | |
| `echoes` | `userId` ASC, `timestamp` DESC | |
| `alerts` | `severity` ASC, `timestamp` DESC | |

### 6. Fill in Environment Variables

```bash
cp .env.example .env
# Then edit .env with your actual API keys
```

Every variable must start with `VITE_` to be available in the browser bundle.

---

## 🚀 Deployment

### Vercel (primary)

```bash
npx vercel --prod
```

Or connect your GitHub repo in the Vercel dashboard — it auto-deploys on push.

### Firebase Hosting (fallback)

```bash
npm run build
npx firebase deploy --only hosting
```

Set your project ID in `.firebaserc` first.



## 📱 PWA Features

- **Installable** on mobile devices and desktops
- **Offline functionality** with service worker caching
- **Background sync** for data when connection returns
- **Push notifications** for disease alerts
- **Responsive design** optimized for mobile-first usage

## 🎨 UI/UX Design

### Farmer-Centric Design
- **Giant touch targets** (44px minimum) for easy mobile use
- **High contrast mode** for sunlight readability
- **Emoji-based navigation** for low-literacy accessibility
- **Voice-first interactions** with speech-to-text support

### Cultural Adaptation
- **Green (#22c55e) and white** color scheme with terracotta accents
- **Glassmorphic design** with backdrop blur effects
- **Local iconography** (leaf symbols, farming tools)
- **Regional language fonts** (Noto Sans Devanagari, Kannada)

## 🗄️ Data Architecture

### Offline Storage (IndexedDB)
- **Reports** - Crop disease reports with photos and analysis
- **Farm Echoes** - Voice recordings with transcripts and tags
- **Remedies** - Cached organic solutions and treatments
- **Alerts** - Disease hotspot notifications
- **Weather** - Local weather data and forecasts
- **User Settings** - Preferences and configuration

### Firebase Integration
- **Authentication** - Anonymous and email-based user accounts
- **Firestore** - Real-time database for reports and community data
- **Storage** - Photo and voice file storage
- **Functions** - Server-side AI processing and alert generation

## 🌍 Offline-First Strategy

1. **Service Worker Caching**
   - Static assets (JS, CSS, images)
   - Translation files and remedies database
   - API responses with TTL-based invalidation

2. **Background Sync**
   - Queue offline reports and voice recordings
   - Automatic sync when connectivity returns
   - Conflict resolution for concurrent edits

3. **Progressive Enhancement**
   - Core functionality works offline
   - Enhanced features available online
   - Graceful degradation for poor connections

## 🔧 Development

### Project Structure
```
src/
├── components/          # Reusable UI components
│   ├── layout/         # Navigation, headers
│   └── ui/             # Buttons, forms, modals
├── pages/              # Route components
├── context/            # React Context providers
├── config/             # Firebase, database, i18n setup
├── hooks/              # Custom React hooks
├── utils/              # Helper functions
└── types/              # TypeScript type definitions
```

### Key Commands
```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run preview      # Preview production build
npm run lint         # Run ESLint
```

## 🧪 Testing

The application includes comprehensive testing for:
- **Offline functionality** - Service worker and IndexedDB
- **Cross-browser compatibility** - Chrome, Firefox, Safari
- **Mobile responsiveness** - Various screen sizes
- **Accessibility** - Screen readers, keyboard navigation
- **Performance** - Lighthouse scoring >90

## 🚀 Deployment

### Recommended Platforms
- **Vercel** - Automatic deployments with GitHub integration
- **Netlify** - PWA-optimized hosting with edge functions
- **Firebase Hosting** - Integrated with Firebase backend

### Performance Targets
- **Bundle size** < 2MB total
- **Load time** < 3s on 3G networks
- **Lighthouse score** > 90 for all metrics
- **Offline availability** > 95% of core features

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Plant.id** for AI disease detection API
- **OpenWeatherMap** for weather data
- **Firebase** for backend infrastructure
- **Tailwind CSS** for styling framework
- **React community** for excellent tooling and libraries

## 📞 Support

For support, email support@krishimitra.com or join our community Discord server.

---

**Built with ❤️ for farmers by farmers** 🌾

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
