import React, {useEffect, useState} from 'react';
import {
  AlertCircle,
  ArrowUpCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import {AppUpdaterController} from '../hooks/useAppUpdater';
import {
  formatBytes,
  getPreferredAssetForPlatform,
  isTrustedGitHubUrl,
} from '../utils/appUpdater';

interface AppUpdatePanelProps {
  updater: AppUpdaterController;
}

export const AppUpdatePanel: React.FC<AppUpdatePanelProps> = ({updater}) => {
  const [repoInput, setRepoInput] = useState(updater.githubRepo);
  const [editingRepo, setEditingRepo] = useState(!updater.githubRepo);

  useEffect(() => {
    setRepoInput(updater.githubRepo);
    if (updater.githubRepo) {
      setEditingRepo(false);
    }
  }, [updater.githubRepo]);

  const platformLabel =
    updater.platform === 'electron'
      ? 'Windows (.exe)'
      : updater.platform === 'android'
        ? 'Android (.apk)'
        : 'Web / PWA';

  const matchedAsset = updater.latestRelease
    ? getPreferredAssetForPlatform(updater.latestRelease, updater.platform)
    : null;

  const isBusy =
    updater.status === 'checking' ||
    updater.status === 'downloading' ||
    updater.status === 'installing';

  const handleSaveRepo = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = updater.setGithubRepo(repoInput);
    if (ok && repoInput.trim()) {
      setEditingRepo(false);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              updater.hasUpdate
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300'
                : 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400'
            }`}
          >
            <ArrowUpCircle className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Mises à jour de l’application
              </h2>
              <span className="font-mono text-xs font-bold text-slate-600 tabular-nums dark:text-slate-300">
                v{updater.currentVersion} · {platformLabel}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              Vérification automatique de la dernière release GitHub à chaque ouverture de l’application.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {updater.hasUpdate && updater.latestRelease && (
            <button
              type="button"
              disabled={
                updater.status === 'downloading' ||
                updater.status === 'installing'
              }
              onClick={() => void updater.installUpdate()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>
                {updater.status === 'downloading'
                  ? 'Téléchargement…'
                  : updater.status === 'installing'
                    ? 'Installation…'
                    : `Mettre à jour (${updater.latestRelease.tagName})`}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={() => void updater.checkForUpdates({silent: false})}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw
              className={`h-4 w-4 shrink-0 ${
                updater.status === 'checking' ? 'animate-spin' : ''
              }`}
            />
            <span>
              {updater.status === 'checking'
                ? 'Vérification…'
                : 'Vérifier les mises à jour'}
            </span>
          </button>
        </div>
      </div>

      {/* Live download/install progress bar */}
      {(updater.status === 'downloading' || updater.status === 'installing') &&
        updater.progress && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-800/80 dark:bg-emerald-950/30">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
              <span>
                {updater.status === 'installing'
                  ? 'Ouverture de l’installateur de mise à jour…'
                  : `Téléchargement de ${matchedAsset?.name ?? 'la mise à jour'}…`}
              </span>
              <span className="font-mono tabular-nums">
                {updater.progress.percent}%
                {updater.progress.totalBytes > 0
                  ? ` (${formatBytes(updater.progress.receivedBytes)} / ${formatBytes(updater.progress.totalBytes)})`
                  : ''}
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-emerald-200/70 dark:bg-emerald-950">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-150 dark:bg-emerald-400"
                style={{width: `${Math.max(4, updater.progress.percent)}%`}}
              />
            </div>
          </div>
        )}

      {/* Update available details card */}
      {updater.status === 'update-available' && updater.latestRelease && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-800/80 dark:bg-emerald-950/25">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
              Nouvelle version disponible : {updater.latestRelease.tagName}
            </div>
            {updater.latestRelease.publishedAt && (
              <span className="font-mono text-xs text-emerald-700 tabular-nums dark:text-emerald-400">
                Publiée le{' '}
                {new Date(updater.latestRelease.publishedAt).toLocaleDateString(
                  'fr-FR',
                )}
              </span>
            )}
          </div>

          {matchedAsset && (
            <div className="mt-1.5 text-xs text-emerald-800 dark:text-emerald-300">
              Paquet détecté :{' '}
              <span className="font-mono font-semibold">{matchedAsset.name}</span>
              {matchedAsset.size > 0
                ? ` (${formatBytes(matchedAsset.size)})`
                : ''}
              . Vos données et votre progression seront conservées.
            </div>
          )}

          {updater.latestRelease.body && (
            <pre className="mt-3 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border border-emerald-200/80 bg-white/80 p-3 font-sans text-xs leading-relaxed text-slate-700 dark:border-emerald-900 dark:bg-slate-900/70 dark:text-slate-300">
              {updater.latestRelease.body}
            </pre>
          )}

          {isTrustedGitHubUrl(updater.latestRelease.htmlUrl) && (
            <div className="mt-3">
              <a
                href={updater.latestRelease.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span>Voir la release sur GitHub</span>
              </a>
            </div>
          )}
        </div>
      )}

      {/* Up-to-date confirmation */}
      {updater.status === 'up-to-date' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              Vous utilisez déjà la dernière version (v{updater.currentVersion}).
            </span>
          </span>
          {updater.lastCheckedAt && (
            <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              Vérifié à{' '}
              {new Date(updater.lastCheckedAt).toLocaleTimeString('fr-FR', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
        </div>
      )}

      {/* Error feedback */}
      {updater.errorMessage && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{updater.errorMessage}</span>
        </div>
      )}

      {/* GitHub Repository Config */}
      <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
        {editingRepo ? (
          <form
            onSubmit={handleSaveRepo}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 flex-1">
              <label
                htmlFor="github-repo-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Dépôt GitHub des releases (rempli automatiquement lors des builds GitHub Actions)
              </label>
              <input
                id="github-repo-input"
                type="text"
                value={repoInput}
                onChange={(e) => setRepoInput(e.target.value)}
                placeholder="ex. votre-pseudo/LexiParcours"
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="min-h-[42px] rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
              >
                Enregistrer & vérifier
              </button>
              {updater.githubRepo && (
                <button
                  type="button"
                  onClick={() => {
                    setRepoInput(updater.githubRepo);
                    setEditingRepo(false);
                  }}
                  className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  Annuler
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Source GitHub Releases :{' '}
              <code className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                {updater.githubRepo}
              </code>
            </span>
            <button
              type="button"
              onClick={() => setEditingRepo(true)}
              className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              Modifier le dépôt
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
