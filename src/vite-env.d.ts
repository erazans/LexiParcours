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

export interface AndroidTtsEvent {
  seqId: number;
  type: 'start' | 'end' | 'error';
}

export interface AndroidTtsBridge {
  speak: (
    text: string,
    lang: string,
    rate: number,
    fallbackRomaji: string,
    seqId: number,
  ) => boolean;
  stop: () => void;
  isAvailable: () => boolean;
}

export interface AndroidNotificationsBridge {
  getPermissionStatus: () => 'granted' | 'denied' | 'default';
  requestPermission: () => void;
  showNotification: (title: string, body: string) => boolean;
  scheduleDailyReminder: (
    enabled: boolean,
    hour: number,
    minute: number,
    title: string,
    body: string,
  ) => boolean;
  openNotificationSettings: () => void;
}

export interface ElectronFilesBridge {
  saveTextFile: (
    fileName: string,
    content: string,
    mimeType?: string,
  ) => Promise<{ok: boolean; cancelled?: boolean; path?: string; error?: string}>;
}

export interface AndroidFilesBridge {
  saveTextFile: (
    fileName: string,
    mimeType: string,
    content: string,
  ) => string;
}

declare global {
  const __APP_VERSION__: string;
  const __GITHUB_REPO__: string;

  interface Window {
    lexiUpdater?: ElectronUpdaterBridge;
    lexiFiles?: ElectronFilesBridge;
    LexiAndroidUpdater?: AndroidUpdaterBridge;
    LexiAndroidFiles?: AndroidFilesBridge;
    LexiAndroidTts?: AndroidTtsBridge;
    LexiAndroidNotifications?: AndroidNotificationsBridge;
    __lexiAndroidUpdateEvent?: (event: NativeUpdateProgressEvent) => void;
    __lexiAndroidTtsEvent?: (event: AndroidTtsEvent) => void;
    __lexiAndroidNotificationPermission?: (
      status: 'granted' | 'denied' | 'default',
    ) => void;
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
    };
  }
}

export {};
