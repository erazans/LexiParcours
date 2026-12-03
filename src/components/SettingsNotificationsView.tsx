import React, {useState} from 'react';
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Cloud,
  Copy,
  Download,
  Languages,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Package,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {sendSystemNotification} from '../hooks/useAppStore';
import {CloudSyncState} from '../hooks/useCloudSync';
import {
  AppNotification,
  NotificationSettings,
  ReadingDisplayMode,
  ThemeMode,
  UserProgress,
} from '../types/vocab';
import {PWAInstallButton} from './PWAInstallButton';

interface SettingsNotificationsViewProps {
  progress: UserProgress;
  dueFlashcardsCount: number;
  cloudSync: CloudSyncState;
  onSignInWithGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onUpdateNotifications: (patch: Partial<NotificationSettings>) => void;
  onPushNotification: (
    title: string,
    body: string,
    kind?: AppNotification['kind'],
    triggerSystem?: boolean,
  ) => void;
  onMarkAllRead: () => void;
  onUpdatePreferences: (patch: {
    dailyGoalXp?: number;
    theme?: ThemeMode;
    soundEffectsEnabled?: boolean;
    speakOnTokenClick?: boolean;
    readingDisplayMode?: ReadingDisplayMode;
    progressiveKanji?: boolean;
  }) => void;
  onResetProgress: () => void;
}

const READING_MODES: {
  id: ReadingDisplayMode;
  title: string;
  desc: string;
  sample: string;
}[] = [
  {
    id: 'romaji-all',
    title: 'Rōmaji sur tous les caractères',
    desc: 'Affiche la transcription rōmaji sous les kana et les kanji.',
    sample: '食べる / たべる → taberu',
  },
  {
    id: 'romaji-kanji',
    title: 'Rōmaji uniquement sur les kanji',
    desc: 'Affiche le rōmaji seulement lorsque le mot contient un kanji.',
    sample: '食べる → taberu (たべる sans rōmaji)',
  },
  {
    id: 'furigana-kanji',
    title: 'Furigana sur tous les kanji uniquement',
    desc: 'Affiche la lecture en hiragana au-dessus des kanji (mots et phrases).',
    sample: '食べる (たべる au-dessus)',
  },
  {
    id: 'none',
    title: 'Pas du tout (japonais pur)',
    desc: 'Masque tous les rōmaji et furigana pour une lecture immersive.',
    sample: '食べる / たべる',
  },
];

export const SettingsNotificationsView: React.FC<
  SettingsNotificationsViewProps
> = ({
  progress,
  dueFlashcardsCount,
  cloudSync,
  onSignInWithGoogle,
  onSignOutGoogle,
  onSyncNow,
  onUpdateNotifications,
  onPushNotification,
  onMarkAllRead,
  onUpdatePreferences,
  onResetProgress,
}) => {
  const [permissionState, setPermissionState] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleToggleNotifications = async () => {
    const nextEnabled = !progress.notifications.enabled;
    if (!nextEnabled) {
      onUpdateNotifications({enabled: false});
      setStatusMessage('Rappels quotidiens désactivés.');
      return;
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const res = await Notification.requestPermission();
        setPermissionState(res);
        onUpdateNotifications({enabled: true});
        if (res === 'granted') {
          setStatusMessage(
            'Notifications système activées sur votre appareil.',
          );
          sendSystemNotification(
            'Rappels LexiParcours activés',
            `Votre rappel quotidien est réglé sur ${progress.notifications.dailyReminderTime}.`,
          );
        } else {
          setStatusMessage(
            'Rappels activés dans l’application (autorisation système refusée ou bloquée dans cet aperçu).',
          );
        }
      } catch {
        onUpdateNotifications({enabled: true});
        setStatusMessage('Rappels activés dans le centre de notifications.');
      }
    } else {
      onUpdateNotifications({enabled: true});
      setStatusMessage('Rappels activés dans le centre de notifications.');
    }
  };

  const handleSendTest = () => {
    const body =
      dueFlashcardsCount > 0
        ? `Vous avez ${dueFlashcardsCount} cartes mémo prêtes à réviser et ${progress.streakDays} j de série.`
        : `Continuez votre lancée : objectif du jour ${progress.dailyXp}/${progress.dailyGoalXp} XP.`;
    onPushNotification('Rappel d’étude LexiParcours', body, 'reminder', true);
    setStatusMessage('Notification de test envoyée.');
  };

  const goals = [30, 50, 100, 150];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Synchronisation Cloud · Installation .exe / .apk · Écriture · Audio · Rappels
        </div>
        <h1 className="mt-0.5 font-display text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
          Paramètres
        </h1>
      </section>

      {/* Online Cloud Sync Android <-> Windows */}
      <section className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6 dark:border-emerald-900/70 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              <Cloud className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Synchronisation en ligne Android ↔ Windows
              </h2>
              <p className="mt-0.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Connectez le même compte Google sur votre PC Windows et votre téléphone Android pour synchroniser automatiquement en temps réel vos XP, séries, listes, groupes, cartes mémo et maîtrises Kana/Kanji.
              </p>
            </div>
          </div>

          {!cloudSync.user ? (
            <button
              type="button"
              disabled={cloudSync.signingIn}
              onClick={() => void onSignInWithGoogle()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <LogIn className="h-4 w-4 shrink-0" />
              <span>
                {cloudSync.signingIn
                  ? 'Connexion en cours…'
                  : 'Se connecter avec Google'}
              </span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void onSyncNow()}
                disabled={cloudSync.status === 'syncing'}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80"
              >
                <RefreshCw
                  className={`h-4 w-4 shrink-0 ${
                    cloudSync.status === 'syncing' ? 'animate-spin' : ''
                  }`}
                />
                <span>Synchroniser</span>
              </button>
              <button
                type="button"
                onClick={() => void onSignOutGoogle()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Déconnexion</span>
              </button>
            </div>
          )}
        </div>

        {cloudSync.user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-3 min-w-0">
              {cloudSync.user.photoURL ? (
                <img
                  src={cloudSync.user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover dark:border-slate-700"
                />
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                  {(cloudSync.user.displayName || cloudSync.user.email || 'U')
                    .slice(0, 1)
                    .toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {cloudSync.user.displayName || 'Compte Google'}
                </div>
                <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {cloudSync.user.email}
                </div>
              </div>
            </div>

            <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {cloudSync.status === 'syncing'
                ? 'Synchronisation en cours…'
                : cloudSync.status === 'offline'
                  ? 'Hors ligne · reprise automatique au retour du réseau'
                  : cloudSync.lastSyncedAt
                    ? `Synchronisé à ${new Date(
                        cloudSync.lastSyncedAt,
                      ).toLocaleTimeString('fr-FR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : 'Synchronisation active'}
            </div>
          </div>
        )}

        {cloudSync.errorMessage && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
            {cloudSync.errorMessage}
          </div>
        )}
      </section>

      {/* 0. Appearance: Light / Dark Mode Switch */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-amber-400">
              {progress.theme === 'dark' ? (
                <Moon className="h-5 w-5" />
              ) : (
                <Sun className="h-5 w-5" />
              )}
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Apparence de l’application
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Activez le mode sombre avec contraste adapté (incluant l’encre blanche sur l’ardoise de tracé).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 shrink-0 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => onUpdatePreferences({theme: 'light'})}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                progress.theme === 'light'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Sun className="h-3.5 w-3.5 shrink-0" />
              <span>Clair</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdatePreferences({theme: 'dark'})}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                progress.theme === 'dark'
                  ? 'bg-slate-950 text-amber-300 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Moon className="h-3.5 w-3.5 shrink-0" />
              <span>Sombre</span>
            </button>
          </div>
        </div>
      </section>

      {/* 1. Japanese Script, Romaji / Furigana & Progressive Kanji Settings */}
      <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Languages className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Affichage Rōmaji, Furigana & Kanji
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Choisissez comment afficher les aides à la lecture sur les mots et phrases d’exemple.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {READING_MODES.map((m) => {
            const active = progress.readingDisplayMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onUpdatePreferences({readingDisplayMode: m.id})}
                className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-200 dark:border-emerald-500 dark:bg-emerald-950/50 dark:ring-emerald-900'
                    : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60 dark:hover:border-emerald-700 dark:hover:bg-slate-800'
                }`}
              >
                <div>
                  <div className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {m.title}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {m.desc}
                  </p>
                </div>
                <div className="mt-3 font-jp text-xs font-semibold text-emerald-800 dark:text-emerald-400">
                  Exemple : {m.sample}
                </div>
              </button>
            );
          })}
        </div>

        {/* Progressive Kanji & Sentence Audio Toggles */}
        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2 dark:border-slate-800">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Découverte progressive des Kanji</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Premières leçons en Hiragana/Katakana, puis remplacement par les Kanji appris.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdatePreferences({
                  progressiveKanji: !progress.progressiveKanji,
                })
              }
              className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                progress.progressiveKanji
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {progress.progressiveKanji ? 'Activé' : 'Désactivé'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Volume2 className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Voix au clic (construction de phrase)</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Prononce chaque terme japonais lorsque vous cliquez dessus pour construire une phrase.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdatePreferences({
                  speakOnTokenClick: !progress.speakOnTokenClick,
                })
              }
              className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                progress.speakOnTokenClick
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {progress.speakOnTokenClick ? 'Activé' : 'Coupé'}
            </button>
          </div>
        </div>
      </section>

      {/* 2. Daily Goal & Audio */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Objectif quotidien (XP)
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Ajustez votre rythme d’apprentissage journalier.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {goals.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onUpdatePreferences({dailyGoalXp: g})}
                className={`min-h-[44px] rounded-xl border px-3 py-2 font-mono text-sm font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                  progress.dailyGoalXp === g
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {g} XP / jour
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Installation rapide (PWA) & Audio
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Installez LexiParcours en un clic depuis Edge ou Chrome sur Windows et Android, avec accès hors ligne complet.
            </p>
          </div>
          <div className="mt-4 space-y-3">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() =>
                onUpdatePreferences({
                  soundEffectsEnabled: !progress.soundEffectsEnabled,
                })
              }
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {progress.soundEffectsEnabled ? (
                <>
                  <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Effets sonores : Activés</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>Effets sonores : Coupés</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 2b. Standalone Windows (.exe) & Android (.apk) Packaging */}
      <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Package className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Installateurs natifs Windows (.exe) & Android (.apk)
            </h2>
            <p className="mt-0.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Le projet inclut la configuration complète pour générer un installateur Windows (Electron NSIS + Portable) et un paquet Android (Capacitor + workflow automatique GitHub Actions).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Windows .exe Card */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <div>
              <div className="flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                <Monitor className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Windows (.exe)</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Assistant d’installation Windows (NSIS) généré dans{' '}
                <code className="font-mono">Installer/LexiParcours-Windows.exe</code> : choix utilisateur, dossier d’installation, raccourcis, désinstalleur Windows et fenêtre dédiée (sans Edge).
              </p>
              <a
                href="/api/installer/LexiParcours-Windows.exe"
                download="LexiParcours-Windows.exe"
                className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-700 whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>Télécharger LexiParcours-Windows.exe</span>
              </a>
              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                <span className="truncate">npm run build:exe</span>
                <button
                  type="button"
                  onClick={() => void handleCopyText('exe', 'npm run build:exe')}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  aria-label="Copier la commande Windows .exe"
                >
                  {copiedKey === 'exe' ? (
                    <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Android .apk Card */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/60">
            <div>
              <div className="flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                <Smartphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Android (.apk)</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Paquet Android signé (v1/v2/v3, Android 6 à 15+) généré dans{' '}
                <code className="font-mono">Installer/LexiParcours-Android.apk</code> avec synchronisation Google, audio, micro et import de fichiers.
              </p>
              <a
                href="/api/installer/LexiParcours-Android.apk"
                download="LexiParcours-Android.apk"
                className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>Télécharger LexiParcours-Android.apk</span>
              </a>
              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                <span className="truncate">npm run build:apk</span>
                <button
                  type="button"
                  onClick={() => void handleCopyText('apk', 'npm run build:apk')}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  aria-label="Copier la commande Android .apk"
                >
                  {copiedKey === 'apk' ? (
                    <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                void handleCopyText(
                  'url',
                  typeof window !== 'undefined' ? window.location.origin : '',
                )
              }
              className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {copiedKey === 'url' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>URL copiée pour PWABuilder</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 shrink-0" />
                  <span>Copier l’URL de l’app (PWABuilder)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 3. Notifications Settings */}
      <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
              <BellRing className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Rappels d’apprentissage
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Recevez un rappel quotidien pour maintenir votre série et réviser vos cartes mémo.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleNotifications}
            className={`min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              progress.notifications.enabled
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            {progress.notifications.enabled ? 'Activées' : 'Activer'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 dark:border-slate-800">
          <div>
            <label
              htmlFor="reminder-time"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Heure du rappel quotidien
            </label>
            <input
              id="reminder-time"
              type="time"
              value={progress.notifications.dailyReminderTime}
              onChange={(e) =>
                onUpdateNotifications({dailyReminderTime: e.target.value})
              }
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-mono text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
            />
          </div>

          <div className="flex flex-col justify-end gap-2">
            <label className="flex min-h-[40px] cursor-pointer items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={progress.notifications.remindStreak}
                onChange={(e) =>
                  onUpdateNotifications({remindStreak: e.target.checked})
                }
                className="h-4 w-4 rounded border-slate-300 accent-emerald-600"
              />
              <span>Protéger ma série quotidienne</span>
            </label>
            <label className="flex min-h-[40px] cursor-pointer items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={progress.notifications.remindFlashcards}
                onChange={(e) =>
                  onUpdateNotifications({remindFlashcards: e.target.checked})
                }
                className="h-4 w-4 rounded border-slate-300 accent-emerald-600"
              />
              <span>Alerter quand des cartes mémo sont dues</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Statut navigateur :{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {permissionState === 'granted'
                ? 'Autorisé'
                : permissionState === 'denied'
                  ? 'Bloqué par le navigateur'
                  : permissionState === 'unsupported'
                    ? 'Non supporté'
                    : 'En attente'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleSendTest}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Bell className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Tester une notification</span>
          </button>
        </div>

        {statusMessage && (
          <div className="rounded-xl bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {statusMessage}
          </div>
        )}
      </section>

      {/* In-App Notification Feed */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Centre de notifications
          </h2>
          {progress.notificationFeed.some((n) => !n.read) && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 whitespace-nowrap shrink-0 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
            >
              <CheckCheck className="h-4 w-4 shrink-0" />
              <span>Tout marquer lu</span>
            </button>
          )}
        </div>

        <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
          {progress.notificationFeed.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              Aucune notification récente.
            </p>
          ) : (
            progress.notificationFeed.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="flex items-start justify-between gap-4 py-3.5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </div>
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                    {item.body}
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-400 whitespace-nowrap shrink-0 dark:text-slate-500">
                  {new Date(item.createdAt).toLocaleTimeString('fr-FR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Reset progress safely */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Réinitialiser la progression
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Remet à zéro vos XP, séries et niveaux sans supprimer vos listes de vocabulaire.
          </div>
        </div>
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onResetProgress();
                setConfirmReset(false);
              }}
              className="min-h-[44px] rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap shrink-0"
            >
              Confirmer la remise à zéro
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Annuler
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            <span>Réinitialiser</span>
          </button>
        )}
      </section>
    </div>
  );
};
