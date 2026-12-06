import {useCallback, useEffect, useRef, useState} from 'react';
import {
  APP_VERSION,
  compareSemver,
  detectRuntimePlatform,
  fetchLatestGitHubRelease,
  getPreferredAssetForPlatform,
  GitHubReleaseInfo,
  isTrustedGitHubUrl,
  isValidGitHubRepo,
  loadConfiguredGitHubRepo,
  normalizeGitHubRepoInput,
  RuntimePlatform,
  saveConfiguredGitHubRepo,
} from '../utils/appUpdater';
import {NativeUpdateProgressEvent} from '../vite-env';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'update-available'
  | 'downloading'
  | 'installing'
  | 'unconfigured'
  | 'error';

export interface AppUpdaterState {
  currentVersion: string;
  platform: RuntimePlatform;
  githubRepo: string;
  status: UpdateStatus;
  latestRelease: GitHubReleaseInfo | null;
  progress: {
    percent: number;
    receivedBytes: number;
    totalBytes: number;
  } | null;
  lastCheckedAt: string | null;
  errorMessage: string | null;
  bannerDismissed: boolean;
}

export interface AppUpdaterController extends AppUpdaterState {
  hasUpdate: boolean;
  checkForUpdates: (options?: {silent?: boolean}) => Promise<void>;
  installUpdate: () => Promise<void>;
  setGithubRepo: (rawInput: string) => boolean;
  dismissBanner: () => void;
}

export function useAppUpdater(): AppUpdaterController {
  const [platform] = useState<RuntimePlatform>(() => detectRuntimePlatform());
  const [currentVersion, setCurrentVersion] = useState<string>(APP_VERSION);
  const [githubRepo, setGithubRepoState] = useState<string>(() =>
    loadConfiguredGitHubRepo(),
  );
  const [status, setStatus] = useState<UpdateStatus>(() =>
    loadConfiguredGitHubRepo() ? 'idle' : 'unconfigured',
  );
  const [latestRelease, setLatestRelease] = useState<GitHubReleaseInfo | null>(
    null,
  );
  const [progress, setProgress] = useState<{
    percent: number;
    receivedBytes: number;
    totalBytes: number;
  } | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const checkingRef = useRef(false);
  const currentVersionRef = useRef(currentVersion);
  currentVersionRef.current = currentVersion;

  // Read native binary version on Electron / Android if available
  useEffect(() => {
    let active = true;
    const resolveNativeVersion = async () => {
      try {
        if (window.lexiUpdater?.getAppVersion) {
          const v = await window.lexiUpdater.getAppVersion();
          if (active && v && v !== '0.0.0') {
            setCurrentVersion(v);
          }
        } else if (window.LexiAndroidUpdater?.getAppVersion) {
          const v = window.LexiAndroidUpdater.getAppVersion();
          if (active && v && v !== '0.0.0') {
            setCurrentVersion(v);
          }
        }
      } catch {
        // Keep Vite build version fallback
      }
    };
    void resolveNativeVersion();
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to native download/install progress events (Electron + Android)
  useEffect(() => {
    const handleNativeEvent = (ev: NativeUpdateProgressEvent) => {
      if (ev.stage === 'downloading') {
        setStatus('downloading');
        setProgress({
          percent: ev.percent,
          receivedBytes: ev.receivedBytes,
          totalBytes: ev.totalBytes,
        });
      } else if (ev.stage === 'installing') {
        setStatus('installing');
        setProgress({
          percent: 100,
          receivedBytes: ev.receivedBytes,
          totalBytes: ev.totalBytes,
        });
      } else if (ev.stage === 'error') {
        setStatus('error');
        setProgress(null);
        setErrorMessage(
          ev.error || 'Échec du téléchargement de la mise à jour.',
        );
      }
    };

    const unsubElectron = window.lexiUpdater?.onProgress?.(handleNativeEvent);
    window.__lexiAndroidUpdateEvent = handleNativeEvent;

    return () => {
      unsubElectron?.();
      if (window.__lexiAndroidUpdateEvent === handleNativeEvent) {
        delete window.__lexiAndroidUpdateEvent;
      }
    };
  }, []);

  const checkForUpdates = useCallback(
    async (options?: {silent?: boolean; repoOverride?: string}) => {
      const targetRepo = (options?.repoOverride ?? githubRepo).trim();
      if (!isValidGitHubRepo(targetRepo)) {
        setStatus('unconfigured');
        if (!options?.silent) {
          setErrorMessage(
            'Renseignez le dépôt GitHub (utilisateur/depot) pour vérifier les releases.',
          );
        }
        return;
      }

      if (checkingRef.current) return;
      checkingRef.current = true;
      setStatus('checking');
      setErrorMessage(null);

      try {
        // Also refresh PWA service worker silently when running on web
        if (
          typeof navigator !== 'undefined' &&
          'serviceWorker' in navigator &&
          platform === 'web'
        ) {
          navigator.serviceWorker
            .getRegistration()
            .then((reg) => reg?.update())
            .catch(() => {});
        }

        const release = await fetchLatestGitHubRelease(targetRepo);
        setLatestRelease(release);
        setLastCheckedAt(new Date().toISOString());

        const isNewer =
          compareSemver(release.version, currentVersionRef.current) > 0;
        if (isNewer) {
          setStatus('update-available');
          setBannerDismissed(false);
        } else {
          setStatus('up-to-date');
        }
      } catch (err) {
        if (options?.silent) {
          // On silent startup check (e.g. offline), don't disrupt the user
          setStatus((prev) => (prev === 'checking' ? 'idle' : prev));
        } else {
          setStatus('error');
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'Impossible de vérifier les mises à jour GitHub.',
          );
        }
      } finally {
        checkingRef.current = false;
      }
    },
    [githubRepo, platform],
  );

  // Automatic silent check at every app launch
  const startupCheckedRef = useRef(false);
  useEffect(() => {
    if (startupCheckedRef.current) return;
    startupCheckedRef.current = true;
    if (!isValidGitHubRepo(githubRepo)) return;
    const timer = window.setTimeout(() => {
      void checkForUpdates({silent: true});
    }, 800);
    return () => window.clearTimeout(timer);
  }, [githubRepo, checkForUpdates]);

  const setGithubRepo = useCallback(
    (rawInput: string): boolean => {
      const trimmed = rawInput.trim();
      if (!trimmed) {
        saveConfiguredGitHubRepo('');
        setGithubRepoState('');
        setLatestRelease(null);
        setStatus('unconfigured');
        setErrorMessage(null);
        return true;
      }
      const normalized = normalizeGitHubRepoInput(trimmed);
      if (!normalized) {
        setErrorMessage(
          'Format invalide : indiquez utilisateur/depot (ex. monpseudo/LexiParcours).',
        );
        return false;
      }
      saveConfiguredGitHubRepo(normalized);
      setGithubRepoState(normalized);
      setErrorMessage(null);
      void checkForUpdates({silent: false, repoOverride: normalized});
      return true;
    },
    [checkForUpdates],
  );

  const installUpdate = useCallback(async () => {
    if (!latestRelease) {
      await checkForUpdates({silent: false});
      return;
    }

    const asset = getPreferredAssetForPlatform(latestRelease, platform);
    setErrorMessage(null);

    // 1. Windows Electron native in-place download & installer launch
    if (platform === 'electron' && window.lexiUpdater) {
      if (asset && isTrustedGitHubUrl(asset.downloadUrl)) {
        setStatus('downloading');
        setProgress({percent: 0, receivedBytes: 0, totalBytes: asset.size});
        const res = await window.lexiUpdater.downloadAndInstallUpdate(
          asset.downloadUrl,
          asset.name,
        );
        if (!res.ok) {
          setStatus('error');
          setProgress(null);
          setErrorMessage(
            res.error || 'Échec du lancement de la mise à jour Windows.',
          );
        }
        return;
      }
      if (isTrustedGitHubUrl(latestRelease.htmlUrl)) {
        await window.lexiUpdater.openExternalUrl(latestRelease.htmlUrl);
      }
      return;
    }

    // 2. Android Capacitor native APK download & PackageInstaller launch
    if (platform === 'android' && window.LexiAndroidUpdater) {
      if (asset && isTrustedGitHubUrl(asset.downloadUrl)) {
        setStatus('downloading');
        setProgress({percent: 0, receivedBytes: 0, totalBytes: asset.size});
        window.LexiAndroidUpdater.downloadAndInstallApk(
          asset.downloadUrl,
          asset.name,
        );
        return;
      }
      if (isTrustedGitHubUrl(latestRelease.htmlUrl)) {
        window.LexiAndroidUpdater.openExternalUrl(latestRelease.htmlUrl);
      }
      return;
    }

    // 3. Web / PWA fallback: trigger safe direct download of matching asset (no window.open)
    const targetUrl =
      asset && isTrustedGitHubUrl(asset.downloadUrl)
        ? asset.downloadUrl
        : isTrustedGitHubUrl(latestRelease.htmlUrl)
          ? latestRelease.htmlUrl
          : null;

    if (targetUrl) {
      const link = document.createElement('a');
      link.href = targetUrl;
      link.rel = 'noopener noreferrer';
      if (asset) {
        link.download = asset.name;
      }
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }, [latestRelease, platform, checkForUpdates]);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
  }, []);

  const hasUpdate =
    status === 'update-available' ||
    status === 'downloading' ||
    status === 'installing';

  return {
    currentVersion,
    platform,
    githubRepo,
    status,
    latestRelease,
    progress,
    lastCheckedAt,
    errorMessage,
    bannerDismissed,
    hasUpdate,
    checkForUpdates,
    installUpdate,
    setGithubRepo,
    dismissBanner,
  };
}
