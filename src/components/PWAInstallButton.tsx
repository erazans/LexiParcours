import React, {useState} from 'react';
import {Download, Monitor, Smartphone, WifiOff, X} from 'lucide-react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
}) => {
  const {isInstallable, isInstalled, platform, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors whitespace-nowrap shrink-0 min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
          compact
            ? 'bg-emerald-600 px-3.5 py-2 text-sm text-white hover:bg-emerald-700'
            : 'w-full bg-slate-900 px-4 py-2.5 text-sm text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{compact ? 'Installer' : 'Installer l’app'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="pwa-guide-title"
                  className="font-display text-lg font-bold text-slate-900 dark:text-slate-100"
                >
                  Installer LexiParcours
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Utilisez l’application hors ligne en plein écran sur Android et Windows.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fermer"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div
                className={`rounded-xl border p-4 ${
                  platform === 'android'
                    ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/40'
                    : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Smartphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Sur Android (Chrome / Edge)</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Ouvrez le menu <strong>⋮</strong> en haut à droite de votre navigateur, puis appuyez sur <strong>Installer l’application</strong> ou <strong>Ajouter à l’écran d’accueil</strong>.
                </p>
              </div>

              <div
                className={`rounded-xl border p-4 ${
                  platform === 'windows'
                    ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-800 dark:bg-emerald-950/40'
                    : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Monitor className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Sur Windows (Edge / Chrome)</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Cliquez sur l’icône <strong>Installer</strong> à droite de la barre d’adresse, ou ouvrez le menu du navigateur puis <strong>Applications → Installer LexiParcours</strong>.
                </p>
              </div>

              {platform === 'ios' && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/50 p-4 dark:border-emerald-800 dark:bg-emerald-950/40">
                  <div className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Sur iPhone / iPad (Safari)
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    Appuyez sur le bouton <strong>Partager</strong> puis sélectionnez <strong>Sur l’écran d’accueil</strong>.
                  </p>
                </div>
              )}
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-indigo-900/70 dark:bg-indigo-950/30 dark:text-slate-300">
                Besoin d’un fichier autonome <strong>.exe</strong> (Windows) ou{' '}
                <strong>.apk</strong> (Android) ? Ouvrez{' '}
                <strong>Paramètres → Installateurs natifs</strong> pour les commandes Electron / Capacitor et le workflow automatique.
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                Compris
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 shadow-md lg:bottom-5 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200"
    >
      <WifiOff className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
      <span>Mode hors ligne · Vos données locales restent disponibles</span>
    </div>
  );
};
