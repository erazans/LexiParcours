/// <reference types="vite/client" />

export interface NativeUpdateProgressEvent {
  stage: 'downloading' | 'installing' | 'error';
  percent: number;
  receivedBytes: number;
  totalBytes: number;
  error?: string | null;
}

export interface ElectronUpdaterBridge {
  platform: 'electron';
  getAppVersion: () => Promise<string>;
  downloadAndInstallUpdate: (
    downloadUrl: string,
    fileName: string,
  ) => Promise<{ok: boolean; error?: string}>;
  openExternalUrl: (url: string) => Promise<boolean>;
  onProgress: (cb: (event: NativeUpdateProgressEvent) => void) => () => void;
}

export interface AndroidUpdaterBridge {
  getAppVersion: () => string;
  downloadAndInstallApk: (downloadUrl: string, fileName: string) => void;
  openExternalUrl: (url: string) => void;
}

declare global {
  const __APP_VERSION__: string;
  const __GITHUB_REPO__: string;

  interface Window {
    lexiUpdater?: ElectronUpdaterBridge;
    LexiAndroidUpdater?: AndroidUpdaterBridge;
    __lexiAndroidUpdateEvent?: (event: NativeUpdateProgressEvent) => void;
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
    };
  }
}

export {};
