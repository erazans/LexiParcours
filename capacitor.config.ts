export interface CapacitorConfigShape {
  appId: string;
  appName: string;
  webDir: string;
  server: {
    androidScheme: 'https' | 'http';
    hostname: string;
    cleartext: boolean;
    allowNavigation: string[];
  };
  plugins?: {
    SystemBars?: {
      insetsHandling?: 'css' | 'disable';
    };
  };
  android: {
    allowMixedContent: boolean;
    backgroundColor: string;
    adjustMarginsForEdgeToEdge?: 'auto' | 'force' | 'disable';
    overrideUserAgent: string;
  };
}

const config: CapacitorConfigShape = {
  appId: 'com.lexiparcours.app',
  appName: 'LexiParcours',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    // Authorized Firebase Hosting domain (replaces default "localhost" which Firebase Auth rejects)
    hostname: 'supple-cascade-4pz3c.web.app',
    cleartext: false,
    allowNavigation: [
      'supple-cascade-4pz3c.firebaseapp.com',
      'supple-cascade-4pz3c.web.app',
      '*.google.com',
      '*.googleapis.com',
      '*.googleusercontent.com',
      '*.gstatic.com',
    ],
  },
  plugins: {
    SystemBars: {
      // MainActivity handles WindowInsets (systemBars + cutout + IME) as the single source of truth
      // to prevent Capacitor 8 double-padding / black gap above the Android soft keyboard.
      insetsHandling: 'disable',
    },
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#000000',
    adjustMarginsForEdgeToEdge: 'disable',
    // Clean Chrome Mobile UA without "; wv" or "Version/4.0" so Google OAuth allows sign-in
    overrideUserAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.6613.127 Mobile Safari/537.36',
  },
};

export default config;
