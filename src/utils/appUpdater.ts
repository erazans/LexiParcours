export type RuntimePlatform = 'electron' | 'android' | 'web';

export interface ReleaseAssetInfo {
  name: string;
  size: number;
  downloadUrl: string;
}

export interface GitHubReleaseInfo {
  tagName: string;
  version: string;
  name: string;
  body: string;
  publishedAt: string;
  htmlUrl: string;
  windowsAsset: ReleaseAssetInfo | null;
  windowsPortableAsset: ReleaseAssetInfo | null;
  androidAsset: ReleaseAssetInfo | null;
}

export const APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' && __APP_VERSION__
    ? __APP_VERSION__
    : '1.0.0';

export const BUILD_GITHUB_REPO: string =
  typeof __GITHUB_REPO__ !== 'undefined' && __GITHUB_REPO__
    ? __GITHUB_REPO__.trim()
    : '';

const REPO_STORAGE_KEY = 'lexiparcours_github_repo_v1';
const GITHUB_REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

export function detectRuntimePlatform(): RuntimePlatform {
  if (typeof window === 'undefined') return 'web';
  if (window.lexiUpdater?.platform === 'electron') return 'electron';
  if (
    window.LexiAndroidUpdater ||
    window.Capacitor?.isNativePlatform?.() ||
    window.Capacitor?.getPlatform?.() === 'android'
  ) {
    return 'android';
  }
  return 'web';
}

export function normalizeGitHubRepoInput(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (GITHUB_REPO_PATTERN.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(
      trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? trimmed
        : `https://${trimmed}`,
    );
    if (parsed.hostname.toLowerCase() === 'github.com') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2) {
        const repoPart = parts[1].replace(/\.git$/i, '');
        const candidate = `${parts[0]}/${repoPart}`;
        if (GITHUB_REPO_PATTERN.test(candidate)) return candidate;
      }
    }
  } catch {
    // Invalid URL format
  }
  return '';
}

export function isValidGitHubRepo(repo: string): boolean {
  return GITHUB_REPO_PATTERN.test(repo.trim());
}

export function loadConfiguredGitHubRepo(): string {
  try {
    const stored = localStorage.getItem(REPO_STORAGE_KEY);
    if (stored && isValidGitHubRepo(stored)) {
      return stored.trim();
    }
  } catch {
    // Ignore storage access errors
  }
  return isValidGitHubRepo(BUILD_GITHUB_REPO) ? BUILD_GITHUB_REPO : '';
}

export function saveConfiguredGitHubRepo(repo: string): void {
  try {
    if (!repo) {
      localStorage.removeItem(REPO_STORAGE_KEY);
    } else if (isValidGitHubRepo(repo)) {
      localStorage.setItem(REPO_STORAGE_KEY, repo.trim());
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function isTrustedGitHubUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host === 'github.com' ||
      host === 'api.github.com' ||
      host.endsWith('.githubusercontent.com')
    );
  } catch {
    return false;
  }
}

export function normalizeVersionString(raw: string): string {
  return raw.trim().replace(/^v/i, '');
}

/**
 * Compares two semantic version strings (e.g. "1.1.0" vs "1.0.0").
 * Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const cleanA = normalizeVersionString(a).split('-')[0];
  const cleanB = normalizeVersionString(b).split('-')[0];
  const partsA = cleanA.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const partsB = cleanB.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const maxLen = Math.max(partsA.length, partsB.length, 3);
  for (let i = 0; i < maxLen; i++) {
    const va = partsA[i] ?? 0;
    const vb = partsB[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Mo';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} Mo`;
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

interface RawGitHubAsset {
  name?: unknown;
  size?: unknown;
  browser_download_url?: unknown;
}

interface RawGitHubRelease {
  tag_name?: unknown;
  name?: unknown;
  body?: unknown;
  published_at?: unknown;
  html_url?: unknown;
  draft?: unknown;
  prerelease?: unknown;
  assets?: unknown;
}

export async function fetchLatestGitHubRelease(
  repo: string,
): Promise<GitHubReleaseInfo> {
  const normalized = repo.trim();
  if (!isValidGitHubRepo(normalized)) {
    throw new Error(
      'Format du dépôt GitHub invalide (attendu : utilisateur/depot).',
    );
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(
      `https://api.github.com/repos/${normalized}/releases/latest`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
        },
        cache: 'no-store',
        signal: controller.signal,
      },
    );

    if (response.status === 404) {
      throw new Error(
        `Aucune release publiée trouvée sur GitHub pour ${normalized}.`,
      );
    }
    if (response.status === 403) {
      throw new Error(
        'Limite de requêtes GitHub atteinte temporairement. Réessayez dans quelques minutes.',
      );
    }
    if (!response.ok) {
      throw new Error(
        `Impossible de contacter GitHub Releases (HTTP ${response.status}).`,
      );
    }

    const data = (await response.json()) as RawGitHubRelease;
    const tagName =
      typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
    const htmlUrl =
      typeof data.html_url === 'string' && isTrustedGitHubUrl(data.html_url)
        ? data.html_url
        : `https://github.com/${normalized}/releases`;

    if (!tagName) {
      throw new Error('Réponse GitHub invalide (numéro de version absent).');
    }

    const rawAssets = Array.isArray(data.assets)
      ? (data.assets as RawGitHubAsset[])
      : [];

    const safeAssets: ReleaseAssetInfo[] = [];
    for (const a of rawAssets) {
      if (
        typeof a.name === 'string' &&
        typeof a.browser_download_url === 'string' &&
        isTrustedGitHubUrl(a.browser_download_url)
      ) {
        safeAssets.push({
          name: a.name,
          size: typeof a.size === 'number' && a.size > 0 ? a.size : 0,
          downloadUrl: a.browser_download_url,
        });
      }
    }

    const exeAssets = safeAssets.filter((a) =>
      a.name.toLowerCase().endsWith('.exe'),
    );
    const windowsPortableAsset =
      exeAssets.find((a) => a.name.toLowerCase().includes('portable')) ?? null;
    const windowsAsset =
      exeAssets.find((a) => !a.name.toLowerCase().includes('portable')) ??
      exeAssets[0] ??
      null;
    const androidAsset =
      safeAssets.find((a) => a.name.toLowerCase().endsWith('.apk')) ?? null;

    return {
      tagName,
      version: normalizeVersionString(tagName),
      name:
        typeof data.name === 'string' && data.name.trim()
          ? data.name.trim()
          : `LexiParcours ${tagName}`,
      body: typeof data.body === 'string' ? data.body.trim() : '',
      publishedAt:
        typeof data.published_at === 'string' ? data.published_at : '',
      htmlUrl,
      windowsAsset,
      windowsPortableAsset,
      androidAsset,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Délai dépassé lors de la vérification GitHub.');
    }
    throw err;
  } finally {
    window.clearTimeout(timeout);
  }
}

export function getPreferredAssetForPlatform(
  release: GitHubReleaseInfo,
  platform: RuntimePlatform,
): ReleaseAssetInfo | null {
  if (platform === 'electron') {
    return release.windowsAsset ?? release.windowsPortableAsset;
  }
  if (platform === 'android') {
    return release.androidAsset;
  }
  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('android')) return release.androidAsset;
    if (ua.includes('windows')) {
      return release.windowsAsset ?? release.windowsPortableAsset;
    }
  }
  return release.windowsAsset ?? release.androidAsset;
}
