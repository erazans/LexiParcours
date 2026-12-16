import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowUpCircle,
  BookMarked,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Cloud,
  Compass,
  Download,
  Flame,
  Languages,
  Layers,
  Moon,
  Search,
  Settings,
  Sun,
  Target,
  X,
  Zap,
} from 'lucide-react';
import {ExerciseSession} from './components/ExerciseSession';
import {FlashcardsView} from './components/FlashcardsView';
import {GlobalSearchModal} from './components/GlobalSearchModal';
import {GrammarView} from './components/GrammarView';
import {KanaKanjiView} from './components/KanaKanjiView';
import {LearningPath} from './components/LearningPath';
import {ListsManagerView} from './components/ListsManagerView';
import {
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAInstallButton';
import {
  SettingsNotificationsView,
  SettingsSubTab,
} from './components/SettingsNotificationsView';
import {WorkbookExercisesView} from './components/WorkbookExercisesView';
import {ALL_CHARACTERS} from './data/japaneseCurriculum';
import {getPlayerRank, useAppStore} from './hooks/useAppStore';
import {useAppUpdater} from './hooks/useAppUpdater';
import {
  ActiveTab,
  ExerciseItem,
  ExerciseType,
  LevelUnit,
  VocabList,
  VocabWord,
} from './types/vocab';
import {
  buildLevelsForList,
  generateLessonExercises,
} from './utils/exerciseEngine';

interface ActiveSessionState {
  level: LevelUnit;
  exercises: ExerciseItem[];
  listId: string;
  targetLang: string;
}

export default function App() {
  const store = useAppStore();
  const updater = useAppUpdater();
  const [activeTab, setActiveTab] = useState<ActiveTab>('learn');
  const [openImportInitially, setOpenImportInitially] = useState(false);
  const [session, setSession] = useState<ActiveSessionState | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [targetGrammarLesson, setTargetGrammarLesson] = useState<number | null>(
    null,
  );
  const [targetWorkbookLesson, setTargetWorkbookLesson] = useState<
    number | null
  >(null);
  const [targetSettingsSubTab, setTargetSettingsSubTab] =
    useState<SettingsSubTab | null>(null);

  // Global keyboard shortcut Ctrl+K / Cmd+K to open search modal (5A)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const levels = useMemo(() => {
    if (!store.activeList) return [];
    return buildLevelsForList(store.activeList, store.progress.completedLevels);
  }, [store.activeList, store.progress.completedLevels]);

  const rank = useMemo(
    () => getPlayerRank(store.progress.xp),
    [store.progress.xp],
  );

  const masteredCharsCount = useMemo(() => {
    return ALL_CHARACTERS.filter(
      (c) => (store.progress.characterMastery[c.id]?.score ?? 0) >= 60,
    ).length;
  }, [store.progress.characterMastery]);

  const favoriteWordIds = useMemo(() => {
    const ids = new Set<string>();
    for (const l of store.lists) {
      for (const w of l.words) {
        if (w.favorite) ids.add(w.id);
      }
    }
    return Array.from(ids);
  }, [store.lists]);

  // 5A. Weekly 7-day activity summary metrics
  const weeklySummary = useMemo(() => {
    const historySet = new Set(store.progress.studyHistory ?? []);
    if (store.progress.lastStudyDate) {
      historySet.add(store.progress.lastStudyDate);
    }
    let activeDays7 = 0;
    const dayDots: {key: string; label: string; active: boolean}[] = [];
    const weekdayLabels = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400000);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const active = historySet.has(key);
      if (active) activeDays7 += 1;
      dayDots.push({
        key,
        label: weekdayLabels[dt.getDay()],
        active,
      });
    }
    let masteredWordsCount = 0;
    for (const l of store.lists) {
      for (const w of l.words) {
        if (w.mastery >= 75) masteredWordsCount += 1;
      }
    }
    return {
      activeDays7,
      dayDots,
      masteredWordsCount,
      totalExercises: store.progress.totalExercisesCompleted,
    };
  }, [
    store.progress.studyHistory,
    store.progress.lastStudyDate,
    store.progress.totalExercisesCompleted,
    store.lists,
  ]);

  const totalWordsCount = useMemo(
    () => store.lists.reduce((sum, l) => sum + l.words.length, 0),
    [store.lists],
  );

  const dailyPct = Math.min(
    100,
    Math.round(
      (store.progress.dailyXp / Math.max(1, store.progress.dailyGoalXp)) * 100,
    ),
  );

  const toggleTheme = () => {
    store.updatePreferences({
      theme: store.progress.theme === 'dark' ? 'light' : 'dark',
    });
  };

  const handleStartLesson = (
    level: LevelUnit,
    mode: 'mixed' | 'dictation' | ExerciseType,
    overrideDeck?: VocabList,
  ) => {
    const deck = overrideDeck ?? store.activeList;
    if (!deck) return;
    const exercises = generateLessonExercises(
      level.words,
      deck.words,
      deck.targetLang,
      mode,
      {
        levelIndex: level.index,
        characterMastery: store.progress.characterMastery,
        progressiveKanji: store.progress.progressiveKanji,
      },
    );
    if (exercises.length === 0) return;
    setSession({
      level,
      exercises,
      listId: deck.id,
      targetLang: deck.targetLang,
    });
  };

  const handleStartFlashcardDrill = (
    words: VocabWord[],
    mode: 'mixed' | ExerciseType,
  ) => {
    if (!store.activeList || words.length === 0) return;
    const pseudoLevel: LevelUnit = {
      id: `${store.activeList.id}:flashcard-drill`,
      listId: store.activeList.id,
      index: 3,
      title: `Révision · ${store.activeList.name}`,
      subtitle: `${words.length} mots`,
      words,
      isBoss: false,
      stars: 0,
      bestScore: 0,
      completed: false,
      unlocked: true,
      masteryPercent: 0,
    };
    handleStartLesson(pseudoLevel, mode, store.activeList);
  };

  const handleStartListReview = (
    deck: VocabList,
    mode: 'mixed' | ExerciseType,
  ) => {
    if (deck.words.length === 0) return;
    const pseudoLevel: LevelUnit = {
      id: `${deck.id}:list-review`,
      listId: deck.id,
      index: 3,
      title: `Révision · ${deck.name}`,
      subtitle: `${deck.words.length} mots`,
      words: deck.words,
      isBoss: false,
      stars: 0,
      bestScore: 0,
      completed: false,
      unlocked: true,
      masteryPercent: 0,
    };
    handleStartLesson(pseudoLevel, mode, deck);
  };

  const navItems: {
    id: ActiveTab;
    label: string;
    mobileLabel: string;
    icon: React.FC<{className?: string}>;
    badge?: number;
  }[] = [
    {id: 'learn', label: 'Parcours', mobileLabel: 'Parcours', icon: Compass},
    {
      id: 'kana-kanji',
      label: 'Kana & Kanji',
      mobileLabel: 'Kana',
      icon: Languages,
    },
    {
      id: 'grammar',
      label: 'Grammaire',
      mobileLabel: 'Gramm.',
      icon: BookOpen,
    },
    {
      id: 'exercises',
      label: 'Exercices',
      mobileLabel: 'Exos',
      icon: ClipboardCheck,
    },
    {
      id: 'flashcards',
      label: 'Cartes mémo',
      mobileLabel: 'Cartes',
      icon: Layers,
      badge: store.dueFlashcardsCount > 0 ? store.dueFlashcardsCount : undefined,
    },
    {id: 'lists', label: 'Listes', mobileLabel: 'Listes', icon: BookMarked},
    {
      id: 'settings',
      label: 'Paramètres',
      mobileLabel: 'Réglages',
      icon: Settings,
    },
  ];

  const mobileNavItems = navItems.filter((item) => item.id !== 'settings');

  if (session) {
    return (
      <div className="min-h-screen bg-[#F7F9FB] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <div
          aria-hidden="true"
          className="sticky top-0 z-50 h-safe-top w-full bg-black lg:hidden"
        />
        <div className="px-safe">
          <div className="px-3.5 py-2.5 pb-safe sm:px-6 sm:py-5 lg:px-8">
            <ExerciseSession
              level={session.level}
              exercises={session.exercises}
              targetLang={session.targetLang}
              soundEnabled={store.progress.soundEffectsEnabled}
              speakOnTokenClick={store.progress.speakOnTokenClick}
              readingDisplayMode={store.progress.readingDisplayMode}
              favoriteWordIds={favoriteWordIds}
              onToggleFavorite={(wordId) =>
                store.toggleWordFavorite(session.listId, wordId)
              }
              onWordResult={(wordId, isCorrect, isRetry) =>
                store.applyExerciseWordResult(
                  session.listId,
                  wordId,
                  isCorrect,
                  isRetry,
                )
              }
              onComplete={(result) => store.completeLesson(result)}
              onExit={() => setSession(null)}
            />
          </div>
        </div>
        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F7F9FB] text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      {/* Solid black safe-area bar for Android/iOS status bar & camera cutout */}
      <div
        aria-hidden="true"
        className="sticky top-0 z-50 h-safe-top w-full bg-black lg:hidden"
      />
      {/* Mobile / Android Compact Top Bar (54px) */}
      <header className="sticky top-safe z-30 border-b border-slate-200 bg-white/95 px-safe backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex h-[54px] items-center justify-between gap-2 px-3.5">
          <span className="font-display text-base font-extrabold tracking-tight text-emerald-700 whitespace-nowrap shrink-0 sm:text-lg dark:text-emerald-400">
            LexiParcours
          </span>

          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums shrink-0 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                setOpenImportInitially(false);
                setTargetSettingsSubTab('dashboard');
                setActiveTab('settings');
              }}
              aria-label="Ouvrir le tableau de bord et le suivi"
              title="Ouvrir le tableau de bord et le suivi"
              className="inline-flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span className="inline-flex items-center gap-1 text-amber-600 whitespace-nowrap dark:text-amber-400">
                <Flame className="h-3.5 w-3.5 fill-amber-500 text-amber-500 shrink-0" />
                {store.progress.streakDays}j
                {store.progress.streakFreezeEnabled && (
                  <span className="text-[11px]" aria-label="Gel de série actif">
                    ❄️
                  </span>
                )}
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-700 whitespace-nowrap dark:text-emerald-400">
                <Zap className="h-3.5 w-3.5 fill-emerald-600 text-emerald-600 shrink-0 dark:fill-emerald-400 dark:text-emerald-400" />
                {store.progress.xp}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Rechercher dans tout LexiParcours"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                store.progress.theme === 'dark'
                  ? 'Passer en mode clair'
                  : 'Passer en mode sombre'
              }
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 sm:h-9 sm:w-9 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
            >
              {store.progress.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenImportInitially(false);
                setActiveTab('settings');
              }}
              aria-label="Ouvrir les paramètres"
              className={`relative flex h-8 w-8 items-center justify-center rounded-lg border transition-colors sm:h-9 sm:w-9 ${
                activeTab === 'settings'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Shell */}
      <div className="px-safe">
        <div className="mx-auto flex max-w-[1400px] items-start gap-6 px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:py-8">
          {/* Left Navigation Sidebar (Desktop / Windows) */}
          <aside className="sticky top-8 hidden w-60 shrink-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 lg:flex dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="px-2 pb-4">
                <span className="font-display text-xl font-extrabold tracking-tight text-emerald-700 whitespace-nowrap dark:text-emerald-400">
                  LexiParcours
                </span>
              </div>

              {/* Global Search Trigger Button (5A) */}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="mb-3 flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-emerald-700"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Search className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate">Recherche globale…</span>
                </span>
                <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                  Ctrl+K
                </kbd>
              </button>

              <nav aria-label="Navigation principale" className="space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setOpenImportInitially(false);
                        setActiveTab(item.id);
                      }}
                      className={`flex min-h-[46px] w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`h-5 w-5 shrink-0 ${
                            active
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span className="font-mono text-xs font-bold text-emerald-700 tabular-nums shrink-0 dark:text-emerald-400">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="mt-8 space-y-2.5 border-t border-slate-100 pt-5 dark:border-slate-800">
              {store.cloudSync.connected ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-left transition-colors hover:bg-emerald-50 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/60"
                >
                  <Cloud className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                      {store.cloudSync.shortKeyLabel || 'Synchro chiffrée'}
                    </div>
                    <div className="truncate text-[11px] text-emerald-700 dark:text-emerald-400">
                      {store.cloudSync.status === 'syncing'
                        ? 'Synchronisation…'
                        : store.cloudSync.status === 'offline'
                          ? 'Hors ligne'
                          : 'Sync Android ↔ PC'}
                    </div>
                  </div>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap shrink-0 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
                >
                  <Cloud className="h-4 w-4 shrink-0" />
                  <span>Sync Clé / QR Code</span>
                </button>
              )}
              <button
                type="button"
                onClick={toggleTheme}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {store.progress.theme === 'dark' ? (
                  <>
                    <Sun className="h-4 w-4 text-amber-400 shrink-0" />
                    <span>Mode clair</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4 text-slate-600 shrink-0" />
                    <span>Mode sombre</span>
                  </>
                )}
              </button>
              <PWAInstallButton compact={false} />
            </div>
          </aside>

          {/* Central Content Area */}
          <main className="min-w-0 flex-1">
            {updater.hasUpdate &&
              !updater.bannerDismissed &&
              updater.latestRelease &&
              activeTab !== 'settings' && (
                <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3.5 text-emerald-950 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-100">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <ArrowUpCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div className="min-w-0 text-xs sm:text-sm">
                      <div className="font-semibold">
                        Mise à jour disponible : {updater.latestRelease.tagName}{' '}
                        <span className="font-mono text-xs font-normal text-emerald-700 dark:text-emerald-300">
                          (actuelle : v{updater.currentVersion})
                        </span>
                      </div>
                      {updater.status === 'downloading' && updater.progress ? (
                        <div className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300">
                          Téléchargement en cours… {updater.progress.percent}%
                        </div>
                      ) : (
                        <div className="mt-0.5 text-xs text-emerald-800 dark:text-emerald-300">
                          Une nouvelle release GitHub est prête à être installée.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={
                        updater.status === 'downloading' ||
                        updater.status === 'installing'
                      }
                      onClick={() => void updater.installUpdate()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {updater.status === 'downloading'
                          ? 'Téléchargement…'
                          : 'Mettre à jour'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('settings')}
                      className="inline-flex min-h-[38px] items-center rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 whitespace-nowrap dark:border-emerald-700 dark:bg-slate-900 dark:text-emerald-300 dark:hover:bg-slate-800"
                    >
                      Paramètres
                    </button>
                    <button
                      type="button"
                      onClick={updater.dismissBanner}
                      aria-label="Masquer la bannière de mise à jour"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}
            {store.cloudSync.errorMessage && activeTab !== 'settings' && (
              <div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200">
                <span>{store.cloudSync.errorMessage}</span>
                <button
                  type="button"
                  onClick={store.clearCloudError}
                  aria-label="Fermer le message d’erreur"
                  className="shrink-0 rounded-lg p-1 text-rose-600 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-900/50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            {activeTab === 'learn' && (
              <LearningPath
                allDecks={store.allDecks}
                activeList={store.activeList}
                levels={levels}
                dueFlashcardsCount={store.dueFlashcardsCount}
                characterMastery={store.progress.characterMastery}
                progressiveKanji={store.progress.progressiveKanji}
                onSelectList={store.setActiveListId}
                onStartLesson={(level, mode) => handleStartLesson(level, mode)}
                onOpenFlashcards={() => setActiveTab('flashcards')}
                onOpenKanaKanji={() => setActiveTab('kana-kanji')}
                onOpenImport={() => {
                  setOpenImportInitially(true);
                  setActiveTab('lists');
                }}
              />
            )}

            {activeTab === 'kana-kanji' && (
              <KanaKanjiView
                characterMastery={store.progress.characterMastery}
                soundEnabled={store.progress.soundEffectsEnabled}
                onRecordPractice={store.recordCharacterPractice}
              />
            )}

            {activeTab === 'grammar' && (
              <GrammarView
                readingDisplayMode={store.progress.readingDisplayMode}
                soundEnabled={store.progress.soundEffectsEnabled}
                targetLessonNumber={targetGrammarLesson}
                onConsumeTargetLesson={() => setTargetGrammarLesson(null)}
                onOpenLessonVocab={(vocabListId) => {
                  store.setActiveListId(vocabListId);
                  setOpenImportInitially(false);
                  setActiveTab('lists');
                }}
                onOpenLessonExercises={(lessonNumber) => {
                  setTargetWorkbookLesson(lessonNumber);
                  setActiveTab('exercises');
                }}
              />
            )}

            {activeTab === 'exercises' && (
              <WorkbookExercisesView
                soundEnabled={store.progress.soundEffectsEnabled}
                targetLessonNumber={targetWorkbookLesson}
                onConsumeTargetLesson={() => setTargetWorkbookLesson(null)}
                workbookScores={store.progress.workbookScores}
                onRecordWorkbookScore={store.recordWorkbookScore}
                onOpenGrammar={() => setActiveTab('grammar')}
                onOpenLessonVocab={(vocabListId) => {
                  store.setActiveListId(vocabListId);
                  setOpenImportInitially(false);
                  setActiveTab('lists');
                }}
              />
            )}

            {activeTab === 'flashcards' && (
              <FlashcardsView
                allDecks={store.allDecks}
                activeList={store.activeList}
                soundEnabled={store.progress.soundEffectsEnabled}
                readingDisplayMode={store.progress.readingDisplayMode}
                characterMastery={store.progress.characterMastery}
                progressiveKanji={store.progress.progressiveKanji}
                studyHistory={store.progress.studyHistory}
                lastStudyDate={store.progress.lastStudyDate}
                flashcardLimits={store.progress.flashcardLimits}
                flashcardDailyState={store.progress.flashcardDailyState}
                onSelectList={store.setActiveListId}
                onRateCard={store.rateCard}
                onUpdateFlashcardLimits={(patch) =>
                  store.updatePreferences({flashcardLimits: patch})
                }
                onAddDailyBonus={store.addDailyFlashcardBonus}
                onToggleFavorite={store.toggleWordFavorite}
                onUpdateWordNote={store.updateWordNote}
                onStartFlashcardDrill={handleStartFlashcardDrill}
                onOpenLists={() => {
                  setOpenImportInitially(false);
                  setActiveTab('lists');
                }}
              />
            )}

            {activeTab === 'lists' && (
              <ListsManagerView
                lists={store.lists}
                listGroups={store.listGroups}
                groupDecks={store.groupDecks}
                activeList={store.activeList}
                readingDisplayMode={store.progress.readingDisplayMode}
                initialImportOpen={openImportInitially}
                onSelectList={store.setActiveListId}
                onCreateList={store.addVocabList}
                onAppendWords={store.appendWordsToList}
                onDeleteList={store.deleteVocabList}
                onCreateGroup={store.createListGroup}
                onDeleteGroup={store.deleteListGroup}
                onAddWord={store.addWordToList}
                onUpdateWord={store.updateWordInList}
                onDeleteWord={store.deleteWordFromList}
                onToggleFavorite={store.toggleWordFavorite}
                onStartListReview={handleStartListReview}
                onGoToLearn={() => setActiveTab('learn')}
                onGoToFlashcards={() => setActiveTab('flashcards')}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsNotificationsView
                progress={store.progress}
                dueFlashcardsCount={store.dueFlashcardsCount}
                cloudSync={store.cloudSync}
                updater={updater}
                dashboardData={{
                  rank,
                  dailyPct,
                  weeklySummary,
                  totalWordsCount,
                  masteredCharsCount,
                  totalCharsCount: ALL_CHARACTERS.length,
                }}
                initialSubTab={targetSettingsSubTab}
                onConsumeInitialSubTab={() => setTargetSettingsSubTab(null)}
                onOpenKanaKanji={() => setActiveTab('kana-kanji')}
                onOpenFlashcards={() => setActiveTab('flashcards')}
                onCreateNewSyncKey={store.createNewSyncKey}
                onConnectWithSyncKey={store.connectWithSyncKey}
                onDisconnectSync={store.disconnectSync}
                onSyncNow={store.syncNow}
                onUpdateNotifications={store.updateNotificationSettings}
                onPushNotification={store.pushNotification}
                onMarkAllRead={store.markAllNotificationsRead}
                onUpdatePreferences={store.updatePreferences}
                onExportBackupJson={store.exportFullBackupJson}
                onImportBackupJson={store.importFullBackupJson}
                onResetProgress={store.resetProgress}
              />
            )}
          </main>

          {/* Right Progress & Stats Rail (Desktop xl:) */}
          <aside className="sticky top-8 hidden w-72 shrink-0 space-y-5 xl:block">
            {/* Streak & XP */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-amber-50/70 p-3.5 dark:bg-amber-950/40">
                  <div className="flex items-center justify-between gap-1 text-xs font-medium text-amber-800 dark:text-amber-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Flame className="h-4 w-4 fill-amber-500 text-amber-500 shrink-0" />
                      <span>Série</span>
                    </span>
                    {store.progress.streakFreezeEnabled && (
                      <span
                        title="Gel de série activé dans les paramètres"
                        className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800 dark:bg-sky-950 dark:text-sky-300"
                      >
                        ❄️ Gel
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                    {store.progress.streakDays} j
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50/70 p-3.5 dark:bg-emerald-950/40">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    <Zap className="h-4 w-4 fill-emerald-600 text-emerald-600 shrink-0 dark:fill-emerald-400 dark:text-emerald-400" />
                    <span>Total XP</span>
                  </div>
                  <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                    {store.progress.xp}
                  </div>
                </div>
              </div>

              {/* Player Rank */}
              <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Niveau {rank.level} · {rank.title}
                  </span>
                  <span className="font-mono text-slate-500 tabular-nums dark:text-slate-400">
                    {rank.currentLevelXp}/{rank.nextLevelXp} XP
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all dark:bg-emerald-500"
                    style={{
                      width: `${Math.max(
                        4,
                        Math.round((rank.currentLevelXp / rank.nextLevelXp) * 100),
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Daily Goal */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Target className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Objectif du jour</span>
                </div>
                <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {store.progress.dailyXp}/{store.progress.dailyGoalXp} XP
                </span>
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all duration-300"
                  style={{width: `${Math.max(4, dailyPct)}%`}}
                />
              </div>
              <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                {dailyPct >= 100
                  ? 'Objectif validé pour aujourd’hui !'
                  : `Encore ${store.progress.dailyGoalXp - store.progress.dailyXp} XP pour valider votre journée.`}
              </p>
            </div>

            {/* 5A: Bilan des 7 derniers jours (Weekly Activity Summary Card) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  <CalendarDays className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Bilan des 7 derniers jours</span>
                </div>
                <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {weeklySummary.activeDays7}/7 j
                </span>
              </div>

              <div className="mt-3 grid grid-cols-7 gap-1">
                {weeklySummary.dayDots.map((d) => (
                  <div
                    key={d.key}
                    title={`${d.key} : ${d.active ? 'Jour étudié' : 'Repos'}`}
                    className={`flex h-7 items-center justify-center rounded-lg font-mono text-[11px] font-bold ${
                      d.active
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                        : 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                    }`}
                  >
                    {d.label}
                  </div>
                ))}
              </div>

              <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Mots maîtrisés
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                    {weeklySummary.masteredWordsCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Exos complétés
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                    {weeklySummary.totalExercises}
                  </div>
                </div>
              </div>
            </div>

            {/* Kana & Kanji Official Progress Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2">
                <div className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Kana & Kanji N5
                </div>
                <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                  {masteredCharsCount}/{ALL_CHARACTERS.length}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Pratiquez les Hiragana, Katakana, combinaisons (Yōon) et les Kanji officiels de 1re année avec tracés et QCM.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('kana-kanji')}
                className="mt-4 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-emerald-600 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
              >
                Ouvrir l’atelier d’écriture
              </button>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile / Android Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-0 bottom-0 z-40 w-full max-w-[100vw] border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe px-safe lg:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div className="grid h-16 w-full grid-cols-6 items-center">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setOpenImportInitially(false);
                  setActiveTab(item.id);
                }}
                className={`flex h-full min-w-0 flex-col items-center justify-center gap-1 px-0.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    active
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span className="max-w-full truncate text-[10px] font-semibold tracking-tight sm:text-[11px]">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Global Search Modal (5A) */}
      <GlobalSearchModal
        open={searchOpen}
        allDecks={store.allDecks}
        onClose={() => setSearchOpen(false)}
        onJumpToVocabList={(listId) => {
          store.setActiveListId(listId);
          setOpenImportInitially(false);
          setActiveTab('learn');
        }}
        onJumpToGrammarLesson={(lessonNumber) => {
          setTargetGrammarLesson(lessonNumber);
          setActiveTab('grammar');
        }}
        onJumpToWorkbookLesson={(lessonNumber) => {
          setTargetWorkbookLesson(lessonNumber);
          setActiveTab('exercises');
        }}
        onJumpToKanaKanji={() => {
          setActiveTab('kana-kanji');
        }}
      />

      <OfflineIndicator />
    </div>
  );
}
