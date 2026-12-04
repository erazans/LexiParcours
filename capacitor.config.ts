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
  android: {
    allowMixedContent: boolean;
    backgroundColor: string;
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
  android: {
    allowMixedContent: false,
    backgroundColor: '#000000',
    // Clean Chrome Mobile UA without "; wv" or "Version/4.0" so Google OAuth allows sign-in
    overrideUserAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.6613.127 Mobile Safari/537.36',
  },
};

export default config;
