export interface CapacitorConfigShape {
  appId: string;
  appName: string;
  webDir: string;
  server: {
    androidScheme: 'https' | 'http';
    cleartext: boolean;
  };
  android: {
    allowMixedContent: boolean;
    backgroundColor: string;
  };
}

const config: CapacitorConfigShape = {
  appId: 'com.lexiparcours.app',
  appName: 'LexiParcours',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#059669',
  },
};

export default config;
