import React, {useEffect, useRef, useState} from 'react';
import {
  BarChart3,
  Bell,
  BellRing,
  CalendarDays,
  Check,
  CheckCheck,
  Cloud,
  Copy,
  Download,
  FileJson,
  Flame,
  Gauge,
  Languages,
  Layers,
  Monitor,
  Moon,
  Package,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Snowflake,
  Sparkles,
  Sun,
  Target,
  Upload,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  getSystemNotificationPermission,
  requestSystemNotificationPermission,
  sendSystemNotification,
} from '../hooks/useAppStore';
import {AppUpdaterController} from '../hooks/useAppUpdater';
import {CloudSyncState} from '../hooks/useCloudSync';
import {
  AppNotification,
  FlashcardLimitsSettings,
  FlashcardStudyOrder,
  NotificationSettings,
  ReadingDisplayMode,
  ThemeMode,
  UserProgress,
} from '../types/vocab';
import {sanitizeFlashcardLimits} from '../utils/srs';
import {exportTextFile} from '../utils/fileExport';
import {
  getGlobalSpeechRateMode,
  setGlobalSpeechRateMode,
  speakText,
} from '../utils/speech';
import {AppUpdatePanel} from './AppUpdatePanel';
import {PWAInstallButton} from './PWAInstallButton';
import {QrSyncPanel} from './QrSyncPanel';
import {ReminderTimePicker} from './ReminderTimePicker';

export type SettingsSubTab =
  | 'dashboard'
  | 'general'
  | 'sync'
  | 'reminders'
  | 'installers';

export interface DashboardTrackingData {
  rank: {
    level: number;
    title: string;
    currentLevelXp: number;
    nextLevelXp: number;
  };
  dailyPct: number;
  weeklySummary: {
    activeDays7: number;
    dayDots: {key: string; label: string; active: boolean}[];
    masteredWordsCount: number;
    totalExercises: number;
  };
  totalWordsCount: number;
  masteredCharsCount: number;
  totalCharsCount: number;
}

interface SettingsNotificationsViewProps {
  progress: UserProgress;
  dueFlashcardsCount: number;
  cloudSync: CloudSyncState;
  updater: AppUpdaterController;
  dashboardData?: DashboardTrackingData;
  initialSubTab?: SettingsSubTab | null;
  onConsumeInitialSubTab?: () => void;
  onOpenKanaKanji?: () => void;
  onOpenFlashcards?: () => void;
  onCreateNewSyncKey: () => Promise<string>;
  onConnectWithSyncKey: (rawKey: string) => Promise<boolean>;
  onDisconnectSync: () => void;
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
    streakFreezeEnabled?: boolean;
    flashcardLimits?: Partial<FlashcardLimitsSettings>;
  }) => void;
  onExportBackupJson?: () => string;
  onImportBackupJson?: (rawJson: string) => {ok: boolean; message: string};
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
  updater,
  dashboardData,
  initialSubTab,
  onConsumeInitialSubTab,
  onOpenKanaKanji,
  onOpenFlashcards,
  onCreateNewSyncKey,
  onConnectWithSyncKey,
  onDisconnectSync,
  onSyncNow,
  onUpdateNotifications,
  onPushNotification,
  onMarkAllRead,
  onUpdatePreferences,
  onExportBackupJson,
  onImportBackupJson,
  onResetProgress,
}) => {
  const isAndroidNative =
    typeof window !== 'undefined' && Boolean(window.LexiAndroidNotifications);
  const [activeSubTab, setActiveSubTab] = useState<SettingsSubTab>(
    initialSubTab ?? 'general',
  );

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
      onConsumeInitialSubTab?.();
    }
  }, [initialSubTab, onConsumeInitialSubTab]);

  const [speechRateMode, setSpeechRateMode] = useState<'normal' | 'slow'>(() =>
    getGlobalSpeechRateMode(),
  );

  const [permissionState, setPermissionState] = useState<string>(() =>
    getSystemNotificationPermission(),
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExportJson = async () => {
    if (!onExportBackupJson) return;
    const json = onExportBackupJson();
    const dateStr = new Date().toISOString().slice(0, 10);
    const filename = `lexiparcours-sauvegarde-${dateStr}.json`;
    const result = await exportTextFile(
      filename,
      json,
      'application/json;charset=utf-8',
    );
    if (!result.cancelled) {
      setBackupMessage({
        ok: result.ok,
        text: result.ok
          ? `Sauvegarde complète (.json) exportée : ${result.message}`
          : result.message,
      });
    }
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onImportBackupJson) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportBackupJson(content);
      setBackupMessage({ok: res.ok, text: res.message});
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleSelectSpeechRate = (next: 'normal' | 'slow') => {
    setGlobalSpeechRateMode(next);
    setSpeechRateMode(next);
    speakText('こんにちは、日本語の練習です。', 'ja-JP', {
      rate: next === 'slow' ? 0.68 : 0.92,
    });
  };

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

    const res = await requestSystemNotificationPermission();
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
    } else if (res === 'denied' && isAndroidNative) {
      setStatusMessage(
        'Autorisation refusée : ouvrez les réglages Android pour autoriser les notifications LexiParcours.',
      );
    } else {
      setStatusMessage(
        'Rappels activés dans l’application (autorisation système refusée ou non disponible).',
      );
    }
  };

  const handleSendTest = async () => {
    const body =
      dueFlashcardsCount > 0
        ? `Vous avez ${dueFlashcardsCount} cartes mémo prêtes à réviser et ${progress.streakDays} j de série.`
        : `Continuez votre lancée : objectif du jour ${progress.dailyXp}/${progress.dailyGoalXp} XP.`;

    let perm = getSystemNotificationPermission();
    if (perm !== 'granted' && perm !== 'unsupported') {
      perm = await requestSystemNotificationPermission();
      setPermissionState(perm);
    }

    onPushNotification('Rappel d’étude LexiParcours', body, 'reminder', true);
    if (perm === 'granted') {
      setStatusMessage('Notification de test envoyée sur votre appareil.');
    } else if (isAndroidNative) {
      setStatusMessage(
        'Autorisez les notifications dans les réglages Android pour recevoir les alertes sur votre téléphone.',
      );
    } else {
      setStatusMessage(
        'Notification enregistrée dans le centre interne (notifications système non autorisées).',
      );
    }
  };

  const goals = [30, 50, 100, 150];

  const subTabs: {
    id: SettingsSubTab;
    label: string;
    shortLabel: string;
    icon: React.FC<{className?: string}>;
    badge?: string;
    fullWidthMobile?: boolean;
  }[] = [
    ...(dashboardData
      ? [
          {
            id: 'dashboard' as SettingsSubTab,
            label: 'Tableau de bord',
            shortLabel: 'Tableau de bord & Suivi',
            icon: BarChart3,
            fullWidthMobile: true,
          },
        ]
      : []),
    {
      id: 'general',
      label: 'Général & Audio',
      shortLabel: 'Général',
      icon: SlidersHorizontal,
    },
    {
      id: 'sync',
      label: 'Sync & Mises à jour',
      shortLabel: 'Sync & MàJ',
      icon: Cloud,
      badge: updater.hasUpdate ? 'MàJ' : cloudSync.connected ? 'ON' : undefined,
    },
    {
      id: 'reminders',
      label: 'Rappels & Alertes',
      shortLabel: 'Rappels',
      icon: BellRing,
    },
    {
      id: 'installers',
      label: 'Installateurs',
      shortLabel: 'Apps',
      icon: Package,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Segmented Sub-Tabs (6B) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Version {updater.currentVersion} · Paramètres organisés par catégorie
            </div>
            <h1 className="mt-0.5 font-display text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
              Paramètres
            </h1>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Catégories de paramètres"
          className={`mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1.5 dark:bg-slate-800 ${
            dashboardData ? 'sm:grid-cols-5' : 'sm:grid-cols-4'
          }`}
        >
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveSubTab(tab.id)}
                className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab.fullWidthMobile ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  active
                    ? 'bg-white text-emerald-700 shadow-2xs dark:bg-slate-950 dark:text-emerald-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline truncate">{tab.label}</span>
                <span className="sm:hidden truncate">{tab.shortLabel}</span>
                {tab.badge && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* SUB-TAB 0: TABLEAU DE BORD & SUIVI (Mobile & Tablet access) */}
      {activeSubTab === 'dashboard' && dashboardData && (
        <div className="space-y-5">
          {/* Streak, XP & Player Rank */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-amber-50/70 p-4 dark:bg-amber-950/40">
                <div className="flex items-center justify-between gap-1 text-xs font-medium text-amber-800 dark:text-amber-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Flame className="h-4 w-4 fill-amber-500 text-amber-500 shrink-0" />
                    <span>Série</span>
                  </span>
                  {progress.streakFreezeEnabled && (
                    <span
                      title="Gel de série activé dans les paramètres"
                      className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800 dark:bg-sky-950 dark:text-sky-300"
                    >
                      ❄️ Gel
                    </span>
                  )}
                </div>
                <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                  {progress.streakDays} j
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50/70 p-4 dark:bg-emerald-950/40">
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                  <Zap className="h-4 w-4 fill-emerald-600 text-emerald-600 shrink-0 dark:fill-emerald-400 dark:text-emerald-400" />
                  <span>Total XP</span>
                </div>
                <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                  {progress.xp}
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Niveau {dashboardData.rank.level} · {dashboardData.rank.title}
                </span>
                <span className="font-mono text-slate-500 tabular-nums dark:text-slate-400">
                  {dashboardData.rank.currentLevelXp}/{dashboardData.rank.nextLevelXp} XP
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all dark:bg-emerald-500"
                  style={{
                    width: `${Math.max(
                      4,
                      Math.round(
                        (dashboardData.rank.currentLevelXp /
                          Math.max(1, dashboardData.rank.nextLevelXp)) *
                          100,
                      ),
                    )}%`,
                  }}
                />
              </div>
            </div>
          </section>

          {/* Daily Goal */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                <Target className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Objectif du jour</span>
              </div>
              <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                {progress.dailyXp}/{progress.dailyGoalXp} XP
              </span>
            </div>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-300"
                style={{width: `${Math.max(4, dashboardData.dailyPct)}%`}}
              />
            </div>
            <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
              {dashboardData.dailyPct >= 100
                ? 'Objectif validé pour aujourd’hui !'
                : `Encore ${Math.max(0, progress.dailyGoalXp - progress.dailyXp)} XP pour valider votre journée.`}
            </p>
          </section>

          {/* Weekly 7-Day Activity Summary */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                <CalendarDays className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Bilan des 7 derniers jours</span>
              </div>
              <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                {dashboardData.weeklySummary.activeDays7}/7 j
              </span>
            </div>

            <div className="mt-3 grid grid-cols-7 gap-1.5">
              {dashboardData.weeklySummary.dayDots.map((d) => (
                <div
                  key={d.key}
                  title={`${d.key} : ${d.active ? 'Jour étudié' : 'Repos'}`}
                  className={`flex h-9 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                    d.active
                      ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                      : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                  }`}
                >
                  {d.label}
                </div>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Mots maîtrisés
                </div>
                <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-100">
                  {dashboardData.weeklySummary.masteredWordsCount}
                  <span className="text-xs font-normal text-slate-400">
                    /{dashboardData.totalWordsCount}
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Exos terminés
                </div>
                <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums dark:text-slate-100">
                  {dashboardData.weeklySummary.totalExercises}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Cartes dues
                </div>
                <div className="mt-1 font-mono text-base font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {dueFlashcardsCount}
                </div>
              </div>
            </div>

            {onOpenFlashcards && dueFlashcardsCount > 0 && (
              <button
                type="button"
                onClick={onOpenFlashcards}
                className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Layers className="h-4 w-4 shrink-0" />
                <span>Réviser les {dueFlashcardsCount} cartes mémo dues</span>
              </button>
            )}
          </section>

          {/* Kana & Kanji N5 Progress */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-slate-100">
                <Languages className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Kana & Kanji N5</span>
              </div>
              <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                {dashboardData.masteredCharsCount}/{dashboardData.totalCharsCount}
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all dark:bg-emerald-500"
                style={{
                  width: `${Math.max(
                    3,
                    Math.round(
                      (dashboardData.masteredCharsCount /
                        Math.max(1, dashboardData.totalCharsCount)) *
                        100,
                    ),
                  )}%`,
                }}
              />
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Pratiquez les Hiragana, Katakana, combinaisons (Yōon) et les Kanji officiels de 1re année avec tracés et QCM.
            </p>
            {onOpenKanaKanji && (
              <button
                type="button"
                onClick={onOpenKanaKanji}
                className="mt-4 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-emerald-600 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
              >
                Ouvrir l’atelier d’écriture
              </button>
            )}
          </section>
        </div>
      )}

      {/* SUB-TAB 1: GÉNÉRAL & AUDIO */}
      {activeSubTab === 'general' && (
        <div className="space-y-6">
          {/* Appearance: Light / Dark Mode Switch */}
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

          {/* 2C: Global Pronunciation Speed Selector */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400">
                  <Gauge className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                    Vitesse de prononciation vocale
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Ajustez la cadence de la voix japonaise dans les exercices, les fiches, les cartes mémo et la grammaire.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 shrink-0 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => handleSelectSpeechRate('slow')}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    speechRateMode === 'slow'
                      ? 'bg-white text-emerald-700 shadow-2xs dark:bg-slate-950 dark:text-emerald-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <span>0.75x · Lent</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSpeechRate('normal')}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    speechRateMode === 'normal'
                      ? 'bg-white text-emerald-700 shadow-2xs dark:bg-slate-950 dark:text-emerald-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <span>1.0x · Normal</span>
                </button>
              </div>
            </div>
          </section>

          {/* Japanese Script, Romaji / Furigana & Progressive Kanji Settings */}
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

          {/* Anki / AnkiDroid Daily Flashcard Limits */}
          {(() => {
            const cardLimits = sanitizeFlashcardLimits(progress.flashcardLimits);
            return (
              <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-400">
                    <Layers className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                      Limites quotidiennes des cartes mémo (style Anki)
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Limitez le nombre de nouvelles cartes et de révisions par jour et par paquet pour mémoriser progressivement sans surcharge.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/60">
                    <div className="flex items-center justify-between text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <span>Nouvelles cartes / jour</span>
                      <span className="font-mono text-sky-700 tabular-nums dark:text-sky-400">
                        {cardLimits.newCardsPerDay} / j
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {[5, 10, 15, 20, 30].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() =>
                            onUpdatePreferences({
                              flashcardLimits: {newCardsPerDay: val},
                            })
                          }
                          className={`min-h-[38px] rounded-xl px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                            cardLimits.newCardsPerDay === val
                              ? 'bg-sky-600 text-white'
                              : 'border border-slate-200 bg-white text-slate-700 hover:border-sky-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                          }`}
                        >
                          {val}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={0}
                        max={200}
                        aria-label="Nouvelles cartes par jour"
                        value={cardLimits.newCardsPerDay}
                        onChange={(e) => {
                          const n = Number.parseInt(e.target.value, 10);
                          if (Number.isFinite(n)) {
                            onUpdatePreferences({
                              flashcardLimits: {
                                newCardsPerDay: Math.max(0, Math.min(200, n)),
                              },
                            });
                          }
                        }}
                        className="h-[38px] w-16 rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs font-semibold text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/60">
                    <div className="flex items-center justify-between text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <span>Révisions max / jour</span>
                      <span className="font-mono text-emerald-700 tabular-nums dark:text-emerald-400">
                        {cardLimits.reviewsPerDay === 0
                          ? 'Illimité'
                          : `${cardLimits.reviewsPerDay} / j`}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {[20, 50, 100, 200, 0].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() =>
                            onUpdatePreferences({
                              flashcardLimits: {reviewsPerDay: val},
                            })
                          }
                          className={`min-h-[38px] rounded-xl px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                            cardLimits.reviewsPerDay === val
                              ? 'bg-emerald-600 text-white'
                              : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                          }`}
                        >
                          {val === 0 ? '∞' : val}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        aria-label="Révisions maximum par jour (0 pour illimité)"
                        value={cardLimits.reviewsPerDay}
                        onChange={(e) => {
                          const n = Number.parseInt(e.target.value, 10);
                          if (Number.isFinite(n)) {
                            onUpdatePreferences({
                              flashcardLimits: {
                                reviewsPerDay: Math.max(0, Math.min(1000, n)),
                              },
                            });
                          }
                        }}
                        className="h-[38px] w-16 rounded-xl border border-slate-200 bg-white px-2.5 font-mono text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Ordre d’affichage quotidien :
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        {
                          id: 'reviews-first' as FlashcardStudyOrder,
                          label: 'Révisions puis nouvelles',
                        },
                        {
                          id: 'new-first' as FlashcardStudyOrder,
                          label: 'Nouvelles puis révisions',
                        },
                      ]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onUpdatePreferences({
                            flashcardLimits: {studyOrder: opt.id},
                          })
                        }
                        className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                          cardLimits.studyOrder === opt.id
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            );
          })()}

          {/* Daily Goal & Sound Effects */}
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
                  Effets sonores & Retours audio
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Activez ou coupez les sons de validation et de fin de session.
                </p>
              </div>
              <div className="mt-4">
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

          {/* 5B: Mode Gel de série (activable/désactivable à volonté) */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
                  <Snowflake className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                      Gel de série (Protection anti-oubli)
                    </h2>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        progress.streakFreezeEnabled
                          ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {progress.streakFreezeEnabled ? '❄️ Gel actif' : 'Inactif'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Activez ou désactivez le gel de série à volonté : lorsqu’il est activé, votre compteur de jours consécutifs ({progress.streakDays} j) est protégé et ne retombe pas à zéro si vous manquez une journée.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  onUpdatePreferences({
                    streakFreezeEnabled: !progress.streakFreezeEnabled,
                  })
                }
                className={`min-h-[44px] rounded-xl px-5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  progress.streakFreezeEnabled
                    ? 'bg-sky-600 text-white hover:bg-sky-700'
                    : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {progress.streakFreezeEnabled
                  ? 'Désactiver le gel ❄️'
                  : 'Activer le gel de série ❄️'}
              </button>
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
      )}

      {/* SUB-TAB 2: SYNC & MISES À JOUR */}
      {activeSubTab === 'sync' && (
        <div className="space-y-6">
          <AppUpdatePanel updater={updater} />
          <QrSyncPanel
            cloudSync={cloudSync}
            onCreateNewSyncKey={onCreateNewSyncKey}
            onConnectWithSyncKey={onConnectWithSyncKey}
            onDisconnectSync={onDisconnectSync}
            onSyncNow={onSyncNow}
          />

          {/* 4C: Sauvegarde locale complète (.json) */}
          {(onExportBackupJson || onImportBackupJson) && (
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                    <FileJson className="h-5 w-5" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                      Sauvegarde locale complète (JSON)
                    </h2>
                    <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                      Exportez ou restaurez un fichier <code className="font-mono">.json</code> contenant toutes vos listes, vos favoris, vos scores d’exercices, votre maîtrise des Kana/Kanji et votre progression hors ligne.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    ref={backupFileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportJsonFile}
                    className="hidden"
                  />
                  {onExportBackupJson && (
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
                    >
                      <Download className="h-4 w-4 shrink-0" />
                      <span>Exporter (.json)</span>
                    </button>
                  )}
                  {onImportBackupJson && (
                    <button
                      type="button"
                      onClick={() => backupFileInputRef.current?.click()}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Upload className="h-4 w-4 shrink-0" />
                      <span>Restaurer (.json)</span>
                    </button>
                  )}
                </div>
              </div>

              {backupMessage && (
                <div
                  className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
                    backupMessage.ok
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                  }`}
                >
                  {backupMessage.text}
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* SUB-TAB 3: RAPPELS & NOTIFICATIONS */}
      {activeSubTab === 'reminders' && (
        <div className="space-y-6">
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
                <ReminderTimePicker
                  id="reminder-time"
                  value={progress.notifications.dailyReminderTime}
                  onChange={(nextTime) =>
                    onUpdateNotifications({dailyReminderTime: nextTime})
                  }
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
                {isAndroidNative ? 'Statut téléphone' : 'Statut navigateur'} :{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {permissionState === 'granted'
                    ? 'Autorisé'
                    : permissionState === 'denied'
                      ? isAndroidNative
                        ? 'Bloqué dans Android'
                        : 'Bloqué par le navigateur'
                      : permissionState === 'unsupported'
                        ? 'Non supporté'
                        : 'En attente'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isAndroidNative && permissionState === 'denied' && (
                  <button
                    type="button"
                    onClick={() =>
                      window.LexiAndroidNotifications?.openNotificationSettings()
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap shrink-0 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    <span>Réglages Android</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleSendTest()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <Bell className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Tester une notification</span>
                </button>
              </div>
            </div>

            {statusMessage && (
              <div className="rounded-xl bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {statusMessage}
              </div>
            )}
          </section>

          {/* In-App Notification Feed (limited to 5 items) */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Centre de notifications (5 dernières)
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
                progress.notificationFeed.slice(0, 5).map((item) => (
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
        </div>
      )}

      {/* SUB-TAB 4: INSTALLATEURS */}
      {activeSubTab === 'installers' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Installation rapide (PWA)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Installez LexiParcours en un clic depuis Edge ou Chrome sur Windows et Android, avec accès hors ligne complet.
            </p>
            <div className="mt-4">
              <PWAInstallButton />
            </div>
          </section>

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
                    <code className="font-mono">Installer/LexiParcours-Android.apk</code> avec synchronisation Cloud chiffrée (QR Code), audio, micro et import de fichiers.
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
        </div>
      )}
    </div>
  );
};
