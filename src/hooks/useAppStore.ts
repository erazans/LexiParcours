import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createWord, getStarterLists} from '../data/starterLists';
import {
  AppNotification,
  CharacterMastery,
  FlashcardLimitsSettings,
  NotificationSettings,
  ReadingDisplayMode,
  ThemeMode,
  UserProgress,
  VocabList,
  VocabListGroup,
  VocabWord,
} from '../types/vocab';
import {
  buildAnkiDailyQueue,
  DEFAULT_FLASHCARD_LIMITS,
  FlashcardRating,
  getTodayDeckUsage,
  isNewWord,
  rateFlashcard,
  recordDeckCardStudy,
  sanitizeFlashcardLimits,
  updateWordFromExercise,
} from '../utils/srs';
import {useCloudSync} from './useCloudSync';

const LISTS_KEY = 'lexiparcours_jp_lists_v3';
const LEGACY_LISTS_KEY_V2 = 'lexiparcours_jp_lists_v2';
const GROUPS_KEY = 'lexiparcours_jp_groups_v1';
const DELETED_LISTS_KEY = 'lexiparcours_jp_deleted_lists_v1';
const PROGRESS_KEY = 'lexiparcours_jp_progress_v2';
const THEME_KEY = 'lexiparcours_theme_v1';

function loadSavedTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'dark';
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function yesterdayKey(): string {
  const d = new Date(Date.now() - 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function migrateMergedLesson1(rawLists: VocabList[]): VocabList[] {
  const starterLesson1 = getStarterLists().find((l) => l.id === 'jp-lecon-1');
  const existingL1 = rawLists.find((l) => l.id === 'jp-lecon-1');
  const existingPays = rawLists.find((l) => l.id === 'jp-lecon-1-pays');

  if (!existingL1 && !existingPays) {
    return rawLists;
  }

  const wordById = new Map<string, VocabWord>();
  const wordByTerm = new Map<string, VocabWord>();

  const registerWord = (w: VocabWord) => {
    const key = `${w.term.trim()}::${w.translation.trim()}`;
    const prev = wordById.get(w.id) ?? wordByTerm.get(key);
    if (!prev) {
      wordById.set(w.id, w);
      wordByTerm.set(key, w);
    } else {
      const wProgress =
        (w.repetitions ?? 0) + (w.correctCount ?? 0) + (w.wrongCount ?? 0);
      const pProgress =
        (prev.repetitions ?? 0) +
        (prev.correctCount ?? 0) +
        (prev.wrongCount ?? 0);
      const chosen = wProgress >= pProgress ? w : prev;
      const merged: VocabWord = {
        ...chosen,
        favorite: Boolean(w.favorite || prev.favorite),
      };
      wordById.set(merged.id, merged);
      wordByTerm.set(key, merged);
    }
  };

  if (existingL1) {
    for (const w of existingL1.words) registerWord(w);
  }
  if (existingPays) {
    for (const w of existingPays.words) registerWord(w);
  }
  if (starterLesson1) {
    for (const w of starterLesson1.words) {
      const key = `${w.term.trim()}::${w.translation.trim()}`;
      if (!wordById.has(w.id) && !wordByTerm.has(key)) {
        registerWord(w);
      }
    }
  }

  const mergedLesson1: VocabList = {
    ...(starterLesson1 ?? existingL1 ?? existingPays!),
    id: 'jp-lecon-1',
    name: 'Leçon 1 - Présentation et Introduction',
    description:
      starterLesson1?.description ??
      'Vocabulaire officiel PDF — Leçon 1 (présentations, professions, pays, nationalités et langues).',
    words: Array.from(wordByTerm.values()),
    updatedAt: Math.max(
      existingL1?.updatedAt ?? 0,
      existingPays?.updatedAt ?? 0,
      Date.now(),
    ),
  };

  const out: VocabList[] = [];
  let inserted = false;
  for (const list of rawLists) {
    if (list.id === 'jp-lecon-1' || list.id === 'jp-lecon-1-pays') {
      if (!inserted) {
        out.push(mergedLesson1);
        inserted = true;
      }
    } else {
      out.push(list);
    }
  }
  if (!inserted) {
    out.unshift(mergedLesson1);
  }
  return out;
}

function loadLists(): VocabList[] {
  try {
    const raw = localStorage.getItem(LISTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VocabList[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return migrateMergedLesson1(parsed);
      }
    }

    // One-time migration from v2: discard old pre-existing starter-* lists,
    // install the 12 PDF lists, and keep any user-imported custom lists.
    const starterLists = getStarterLists();
    const legacyRaw = localStorage.getItem(LEGACY_LISTS_KEY_V2);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw) as VocabList[];
      if (Array.isArray(legacyParsed)) {
        const customUserLists = legacyParsed.filter(
          (l) => l && typeof l.id === 'string' && !l.id.startsWith('starter-'),
        );
        if (customUserLists.length > 0) {
          return migrateMergedLesson1([...starterLists, ...customUserLists]);
        }
      }
    }
    return starterLists;
  } catch {
    // Fallback
  }
  return getStarterLists();
}

function loadGroups(): VocabListGroup[] {
  try {
    const raw = localStorage.getItem(GROUPS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VocabListGroup[];
      if (Array.isArray(parsed)) {
        return parsed.map((g) => ({
          ...g,
          listIds: Array.from(
            new Set(
              (g.listIds || []).map((id) =>
                id === 'jp-lecon-1-pays' ? 'jp-lecon-1' : id,
              ),
            ),
          ),
        }));
      }
    }
  } catch {
    // Fallback
  }
  return [];
}

function loadDeletedListIds(): string[] {
  try {
    const raw = localStorage.getItem(DELETED_LISTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as string[];
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is string => typeof id === 'string');
      }
    }
  } catch {
    // Fallback
  }
  return [];
}

function defaultProgress(firstListId: string): UserProgress {
  return {
    xp: 0,
    dailyXp: 0,
    dailyGoalXp: 50,
    streakDays: 0,
    streakFreezeEnabled: false,
    lastStudyDate: null,
    theme: loadSavedTheme(),
    soundEffectsEnabled: true,
    speakOnTokenClick: true,
    readingDisplayMode: 'furigana-kanji',
    progressiveKanji: true,
    completedLevels: {},
    characterMastery: {},
    workbookScores: {},
    studyHistory: [],
    totalExercisesCompleted: 0,
    activeListId: firstListId,
    flashcardLimits: {...DEFAULT_FLASHCARD_LIMITS},
    flashcardDailyState: {date: todayKey(), byDeck: {}},
    notifications: {
      enabled: false,
      dailyReminderTime: '19:00',
      remindStreak: true,
      remindFlashcards: true,
      lastNotifiedDate: null,
    },
    notificationFeed: [
      {
        id: 'welcome-jp-notif',
        title: 'Bienvenue sur LexiParcours Japonais',
        body: 'Entraînez-vous aux Hiragana, Katakana et Kanji officiels JLPT N5 dans l’onglet Kana & Kanji, ou lancez le Niveau 1 de vocabulaire.',
        createdAt: Date.now(),
        read: false,
        kind: 'reminder',
      },
    ],
  };
}

function loadProgress(firstListId: string): UserProgress {
  let explicitTheme: ThemeMode | null = null;
  try {
    const rawTheme = localStorage.getItem(THEME_KEY);
    if (rawTheme === 'light' || rawTheme === 'dark') {
      explicitTheme = rawTheme;
    }
  } catch {
    // Ignore
  }

  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserProgress;
      const today = todayKey();
      const isSameDay = parsed.lastStudyDate === today;
      const isYesterday = parsed.lastStudyDate === yesterdayKey();
      const freezeActive = Boolean(parsed.streakFreezeEnabled);
      const resolvedTheme: ThemeMode =
        explicitTheme ?? (parsed.theme === 'light' ? 'light' : 'dark');
      const normalizedActiveId =
        parsed.activeListId === 'jp-lecon-1-pays'
          ? 'jp-lecon-1'
          : parsed.activeListId;
      return {
        ...defaultProgress(firstListId),
        ...parsed,
        activeListId: normalizedActiveId,
        theme: resolvedTheme,
        streakFreezeEnabled: freezeActive,
        dailyXp: isSameDay ? parsed.dailyXp : 0,
        streakDays:
          isSameDay || isYesterday || freezeActive ? parsed.streakDays : 0,
        characterMastery: parsed.characterMastery ?? {},
        workbookScores: parsed.workbookScores ?? {},
        studyHistory: Array.isArray(parsed.studyHistory)
          ? parsed.studyHistory.slice(-60)
          : parsed.lastStudyDate
            ? [parsed.lastStudyDate]
            : [],
        flashcardLimits: sanitizeFlashcardLimits(parsed.flashcardLimits),
        flashcardDailyState:
          parsed.flashcardDailyState &&
          parsed.flashcardDailyState.date === today &&
          parsed.flashcardDailyState.byDeck &&
          typeof parsed.flashcardDailyState.byDeck === 'object'
            ? parsed.flashcardDailyState
            : {date: today, byDeck: {}},
        notifications: {
          ...defaultProgress(firstListId).notifications,
          ...(parsed.notifications ?? {}),
        },
        notificationFeed: Array.isArray(parsed.notificationFeed)
          ? parsed.notificationFeed.slice(0, 5)
          : defaultProgress(firstListId).notificationFeed,
      };
    }
  } catch {
    // Fallback
  }
  return defaultProgress(firstListId);
}

export function getPlayerRank(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
} {
  const xpPerLevel = 150;
  const level = Math.floor(xp / xpPerLevel) + 1;
  const currentLevelXp = xp % xpPerLevel;
  const titles = [
    'Débutant N5',
    'Apprenti Kana',
    'Lecteur Hiragana',
    'Voyageur N5',
    'Scribe Kanji',
    'Interlocuteur N4',
    'Érudit Japonais',
    'Maître',
  ];
  const title = titles[Math.min(level - 1, titles.length - 1)];
  return {level, title, currentLevelXp, nextLevelXp: xpPerLevel};
}

export function getSystemNotificationPermission():
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported' {
  if (typeof window === 'undefined') return 'unsupported';
  if (window.LexiAndroidNotifications) {
    try {
      return window.LexiAndroidNotifications.getPermissionStatus();
    } catch {
      return 'default';
    }
  }
  if ('Notification' in window) {
    return Notification.permission;
  }
  return 'unsupported';
}

export function requestSystemNotificationPermission(): Promise<
  'granted' | 'denied' | 'default' | 'unsupported'
> {
  if (typeof window === 'undefined') return Promise.resolve('unsupported');
  if (window.LexiAndroidNotifications) {
    try {
      const current = window.LexiAndroidNotifications.getPermissionStatus();
      if (current === 'granted') return Promise.resolve('granted');
      return new Promise((resolve) => {
        let settled = false;
        const finish = (status: 'granted' | 'denied' | 'default') => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timeoutId);
          resolve(status);
        };
        const timeoutId = window.setTimeout(() => {
          try {
            finish(window.LexiAndroidNotifications!.getPermissionStatus());
          } catch {
            finish('default');
          }
        }, 15000);

        window.__lexiAndroidNotificationPermission = (status) => {
          finish(status);
        };
        window.LexiAndroidNotifications!.requestPermission();
      });
    } catch {
      return Promise.resolve('denied');
    }
  }
  if ('Notification' in window) {
    return Notification.requestPermission().catch(() => 'denied');
  }
  return Promise.resolve('unsupported');
}

export function syncNativeDailyReminder(
  notifications: NotificationSettings,
  dueFlashcardsCount: number,
): void {
  if (typeof window === 'undefined' || !window.LexiAndroidNotifications) return;
  try {
    const [rawH, rawM] = (notifications.dailyReminderTime || '19:00')
      .split(':')
      .map((n) => Number.parseInt(n, 10));
    const hour = Number.isFinite(rawH) ? Math.max(0, Math.min(23, rawH)) : 19;
    const minute = Number.isFinite(rawM) ? Math.max(0, Math.min(59, rawM)) : 0;
    const body =
      notifications.remindFlashcards && dueFlashcardsCount > 0
        ? `Vous avez ${dueFlashcardsCount} cartes mémo prêtes à réviser. Maintenez votre série quotidienne !`
        : notifications.remindStreak
          ? 'C’est l’heure de votre session de japonais pour protéger votre série du jour !'
          : 'Prenez 5 minutes pour pratiquer le japonais sur LexiParcours.';
    window.LexiAndroidNotifications.scheduleDailyReminder(
      Boolean(notifications.enabled),
      hour,
      minute,
      'Rappel LexiParcours',
      body,
    );
  } catch {
    // Ignore native scheduler error
  }
}

export function sendSystemNotification(title: string, body: string): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  if (window.LexiAndroidNotifications) {
    try {
      return Boolean(window.LexiAndroidNotifications.showNotification(title, body));
    } catch {
      return false;
    }
  }
  if (!('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  try {
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready
        .then((reg) => {
          reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
          });
        })
        .catch(() => {
          new Notification(title, {body, icon: '/pwa-192x192.png'});
        });
    } else {
      new Notification(title, {body, icon: '/pwa-192x192.png'});
    }
    return true;
  } catch {
    return false;
  }
}

export function useAppStore() {
  const [lists, setLists] = useState<VocabList[]>(() => loadLists());
  const listsRef = useRef<VocabList[]>(lists);
  listsRef.current = lists;
  const [listGroups, setListGroups] = useState<VocabListGroup[]>(() =>
    loadGroups(),
  );
  const [deletedListIds, setDeletedListIds] = useState<string[]>(() =>
    loadDeletedListIds(),
  );
  const [progress, setProgress] = useState<UserProgress>(() => {
    const initialLists = loadLists();
    const firstId = initialLists[0]?.id ?? 'jp-lecon-1';
    const loaded = loadProgress(firstId);
    const hasActive =
      initialLists.some((l) => l.id === loaded.activeListId) ||
      loaded.activeListId.startsWith('group-');
    return hasActive ? loaded : {...loaded, activeListId: firstId};
  });

  const handleApplyRemoteState = useCallback(
    (patch: {
      lists?: VocabList[];
      listGroups?: VocabListGroup[];
      progress?: UserProgress;
      deletedListIds?: string[];
    }) => {
      if (patch.lists) setLists(migrateMergedLesson1(patch.lists));
      if (patch.listGroups) setListGroups(patch.listGroups);
      if (patch.deletedListIds) setDeletedListIds(patch.deletedListIds);
      if (patch.progress) {
        const incomingProgress = patch.progress;
        setProgress((prev) => ({
          ...incomingProgress,
          activeListId:
            incomingProgress.activeListId === 'jp-lecon-1-pays'
              ? 'jp-lecon-1'
              : incomingProgress.activeListId,
          notificationFeed: Array.isArray(incomingProgress.notificationFeed)
            ? incomingProgress.notificationFeed.slice(0, 5)
            : prev.notificationFeed.slice(0, 5),
          theme: prev.theme,
        }));
      }
    },
    [],
  );

  const {
    cloudSync,
    createNewSyncKey,
    connectWithSyncKey,
    disconnectSync,
    syncNow,
    clearCloudError,
  } = useCloudSync({
    lists,
    listGroups,
    progress,
    deletedListIds,
    onApplyRemoteState: handleApplyRemoteState,
  });

  // Sync Tailwind v4 `.dark` class on <html>, browser theme-color meta, and dedicated theme key
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isDark = progress.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#000000' : '#059669');
    }
    try {
      localStorage.setItem(THEME_KEY, progress.theme);
    } catch {
      // Ignore quota errors
    }
  }, [progress.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(LISTS_KEY, JSON.stringify(lists));
    } catch {
      // Ignore quota errors
    }
  }, [lists]);

  useEffect(() => {
    try {
      localStorage.setItem(GROUPS_KEY, JSON.stringify(listGroups));
    } catch {
      // Ignore quota errors
    }
  }, [listGroups]);

  useEffect(() => {
    try {
      localStorage.setItem(DELETED_LISTS_KEY, JSON.stringify(deletedListIds));
    } catch {
      // Ignore quota errors
    }
  }, [deletedListIds]);

  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // Ignore quota errors
    }
  }, [progress]);

  // Synthesize merged VocabList views for each user-created list group
  const groupDecks = useMemo<VocabList[]>(() => {
    return listGroups
      .map((group) => {
        const memberLists = group.listIds
          .map((id) => lists.find((l) => l.id === id))
          .filter((l): l is VocabList => Boolean(l));

        const seenTerms = new Set<string>();
        const mergedWords: VocabWord[] = [];
        for (const ml of memberLists) {
          for (const w of ml.words) {
            const key = `${w.term.trim().toLowerCase()}::${w.translation.trim().toLowerCase()}`;
            if (!seenTerms.has(key)) {
              seenTerms.add(key);
              mergedWords.push({...w, sourceListId: ml.id});
            }
          }
        }

        return {
          id: group.id,
          name: group.name,
          description: `Groupe fusionné (${memberLists.length} listes : ${memberLists.map((m) => m.name).join(', ')})`,
          sourceLang: memberLists[0]?.sourceLang ?? 'fr-FR',
          targetLang: memberLists[0]?.targetLang ?? 'ja-JP',
          words: mergedWords,
          createdAt: group.createdAt,
          updatedAt: Date.now(),
          isGroup: true,
          groupListIds: memberLists.map((m) => m.id),
        };
      })
      .filter((g) => g.words.length > 0 || (g.groupListIds?.length ?? 0) > 0);
  }, [listGroups, lists]);

  const allDecks = useMemo(
    () => [...lists, ...groupDecks],
    [lists, groupDecks],
  );

  const activeList = useMemo(() => {
    return (
      allDecks.find((l) => l.id === progress.activeListId) ??
      lists[0] ??
      null
    );
  }, [allDecks, lists, progress.activeListId]);

  const dueFlashcardsCount = useMemo(() => {
    if (!activeList) return 0;
    const today = todayKey();
    const limits = sanitizeFlashcardLimits(progress.flashcardLimits);
    const usage = getTodayDeckUsage(
      progress.flashcardDailyState,
      activeList.id,
      today,
    );
    return buildAnkiDailyQueue(activeList.words, usage, limits, Date.now()).queue
      .length;
  }, [activeList, progress.flashcardLimits, progress.flashcardDailyState]);

  const unreadNotificationsCount = useMemo(() => {
    return progress.notificationFeed.filter((n) => !n.read).length;
  }, [progress.notificationFeed]);

  const pushNotification = useCallback(
    (
      title: string,
      body: string,
      kind: AppNotification['kind'] = 'reminder',
      triggerSystem = false,
    ) => {
      const item: AppNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title,
        body,
        createdAt: Date.now(),
        read: false,
        kind,
      };
      setProgress((prev) => ({
        ...prev,
        notificationFeed: [item, ...prev.notificationFeed].slice(0, 5),
      }));
      if (triggerSystem) {
        sendSystemNotification(title, body);
      }
    },
    [],
  );

  // Sync Android native AlarmManager daily reminder whenever settings change
  useEffect(() => {
    syncNativeDailyReminder(progress.notifications, dueFlashcardsCount);
  }, [
    progress.notifications.enabled,
    progress.notifications.dailyReminderTime,
    progress.notifications.remindStreak,
    progress.notifications.remindFlashcards,
    dueFlashcardsCount,
  ]);

  useEffect(() => {
    const checkReminder = () => {
      const {notifications, dailyXp, dailyGoalXp} = progress;
      if (!notifications.enabled) return;
      const today = todayKey();
      if (notifications.lastNotifiedDate === today) return;

      const [hh, mm] = notifications.dailyReminderTime.split(':').map(Number);
      const now = new Date();
      const scheduledMinutes = (hh || 19) * 60 + (mm || 0);
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      if (currentMinutes >= scheduledMinutes && dailyXp < dailyGoalXp) {
        const remaining = dailyGoalXp - dailyXp;
        const msg =
          dueFlashcardsCount > 0
            ? `Il vous reste ${remaining} XP pour votre objectif japonais et ${dueFlashcardsCount} cartes mémo à réviser.`
            : `Il vous reste ${remaining} XP pour valider votre série du jour !`;
        pushNotification('Rappel LexiParcours', msg, 'reminder', true);
        setProgress((prev) => ({
          ...prev,
          notifications: {
            ...prev.notifications,
            lastNotifiedDate: today,
          },
        }));
      }
    };

    checkReminder();
    const timer = window.setInterval(checkReminder, 60000);
    return () => window.clearInterval(timer);
  }, [
    progress.notifications.enabled,
    progress.notifications.dailyReminderTime,
    progress.notifications.lastNotifiedDate,
    progress.dailyXp,
    progress.dailyGoalXp,
    dueFlashcardsCount,
    pushNotification,
  ]);

  const setActiveListId = useCallback((listId: string) => {
    setProgress((prev) => ({...prev, activeListId: listId}));
  }, []);

  const addVocabList = useCallback(
    (payload: {
      name: string;
      description: string;
      targetLang: string;
      words: VocabWord[];
    }) => {
      const now = Date.now();
      const newList: VocabList = {
        id: `list-${now}`,
        name: payload.name.trim() || 'Nouvelle liste',
        description: payload.description.trim(),
        sourceLang: 'fr-FR',
        targetLang: payload.targetLang || 'ja-JP',
        words: payload.words,
        createdAt: now,
        updatedAt: now,
      };
      setLists((prev) => [newList, ...prev]);
      setProgress((prev) => ({...prev, activeListId: newList.id}));
      return newList;
    },
    [],
  );

  const deleteVocabList = useCallback((listId: string) => {
    setDeletedListIds((prev) =>
      Array.from(new Set([...prev, listId])).slice(-200),
    );
    setLists((prev) => {
      const remaining = prev.filter((l) => l.id !== listId);
      setProgress((p) => ({
        ...p,
        activeListId:
          p.activeListId === listId ? (remaining[0]?.id ?? '') : p.activeListId,
      }));
      return remaining;
    });
    // Also clean this list out of any saved groups
    setListGroups((prev) =>
      prev
        .map((g) => ({...g, listIds: g.listIds.filter((id) => id !== listId)}))
        .filter((g) => g.listIds.length > 0),
    );
  }, []);

  const createListGroup = useCallback((name: string, listIds: string[]) => {
    const cleanIds = Array.from(new Set(listIds));
    if (cleanIds.length < 2) return null;
    const now = Date.now();
    const group: VocabListGroup = {
      id: `group-${now}`,
      name: name.trim() || `Groupe (${cleanIds.length} listes)`,
      listIds: cleanIds,
      createdAt: now,
    };
    setListGroups((prev) => [group, ...prev]);
    setProgress((prev) => ({...prev, activeListId: group.id}));
    return group;
  }, []);

  const deleteListGroup = useCallback(
    (groupId: string) => {
      setListGroups((prev) => prev.filter((g) => g.id !== groupId));
      setProgress((p) => ({
        ...p,
        activeListId:
          p.activeListId === groupId ? (lists[0]?.id ?? '') : p.activeListId,
      }));
    },
    [lists],
  );

  const addWordToList = useCallback(
    (
      listId: string,
      data: {
        term: string;
        translation: string;
        reading?: string;
        romaji?: string;
        exampleSentence?: string;
        exampleTranslation?: string;
        phonetic?: string;
        personalNote?: string;
      },
    ) => {
      const baseWord = createWord(
        `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        data.term,
        data.translation,
        {
          reading: data.reading?.trim() || undefined,
          romaji: data.romaji?.trim() || undefined,
          exampleSentence: data.exampleSentence?.trim() || undefined,
          exampleTranslation: data.exampleTranslation?.trim() || undefined,
          phonetic: data.phonetic?.trim() || undefined,
        },
      );
      const word: VocabWord = data.personalNote?.trim()
        ? {...baseWord, personalNote: data.personalNote.trim()}
        : baseWord;
      setLists((prev) =>
        prev.map((l) =>
          l.id === listId
            ? {...l, words: [...l.words, word], updatedAt: Date.now()}
            : l,
        ),
      );
    },
    [],
  );

  const appendWordsToList = useCallback(
    (listId: string, newWords: VocabWord[]) => {
      setLists((prev) =>
        prev.map((l) =>
          l.id === listId
            ? {...l, words: [...l.words, ...newWords], updatedAt: Date.now()}
            : l,
        ),
      );
    },
    [],
  );

  const deleteWordFromList = useCallback((listId: string, wordId: string) => {
    setLists((prev) =>
      prev.map((l) =>
        l.id === listId || listId.startsWith('group-')
          ? {
              ...l,
              updatedAt: Date.now(),
              words: l.words.filter((w) => w.id !== wordId),
            }
          : l,
      ),
    );
  }, []);

  const updateWordInList = useCallback(
    (
      listId: string,
      wordId: string,
      updates: {
        term: string;
        translation: string;
        reading?: string;
        romaji?: string;
        phonetic?: string;
        exampleSentence?: string;
        exampleTranslation?: string;
        personalNote?: string;
      },
    ) => {
      const nextTerm = updates.term.trim();
      const nextTranslation = updates.translation.trim();
      if (!nextTerm || !nextTranslation) return;
      setLists((prev) =>
        prev.map((l) => {
          if (l.id !== listId && !listId.startsWith('group-')) return l;
          const hasWord = l.words.some((w) => w.id === wordId);
          if (!hasWord) return l;
          return {
            ...l,
            updatedAt: Date.now(),
            words: l.words.map((w) => {
              if (w.id !== wordId) return w;
              const nextReading = updates.reading?.trim() || undefined;
              const nextRomaji = updates.romaji?.trim() || undefined;
              const nextPhonetic =
                updates.phonetic !== undefined
                  ? updates.phonetic.trim() || undefined
                  : nextReading && nextRomaji
                    ? `${nextReading} · ${nextRomaji}`
                    : nextReading || nextRomaji;
              const nextExample = updates.exampleSentence?.trim() || undefined;
              const nextExampleTr =
                updates.exampleTranslation?.trim() || undefined;
              const nextPersonalNote =
                updates.personalNote !== undefined
                  ? updates.personalNote.trim() || undefined
                  : w.personalNote;
              const exampleChanged = nextExample !== w.exampleSentence;
              return {
                ...w,
                term: nextTerm,
                translation: nextTranslation,
                reading: nextReading,
                romaji: nextRomaji,
                phonetic: nextPhonetic,
                exampleSentence: nextExample,
                exampleTranslation: nextExampleTr,
                personalNote: nextPersonalNote,
                ...(exampleChanged
                  ? {exampleReading: undefined, exampleTokens: undefined}
                  : {}),
              };
            }),
          };
        }),
      );
    },
    [],
  );

  const updateWordNote = useCallback(
    (listId: string, wordId: string, personalNote: string) => {
      const isGroupId = listId.startsWith('group-');
      const cleaned = personalNote.trim() || undefined;
      setLists((prev) =>
        prev.map((l) => {
          if (!isGroupId && l.id !== listId) return l;
          const hasWord = l.words.some((w) => w.id === wordId);
          if (!hasWord) return l;
          return {
            ...l,
            updatedAt: Date.now(),
            words: l.words.map((w) =>
              w.id === wordId ? {...w, personalNote: cleaned} : w,
            ),
          };
        }),
      );
    },
    [],
  );

  const toggleWordFavorite = useCallback((listId: string, wordId: string) => {
    const isGroupId = listId.startsWith('group-');
    setLists((prev) =>
      prev.map((l) => {
        if (!isGroupId && l.id !== listId) return l;
        const hasWord = l.words.some((w) => w.id === wordId);
        if (!hasWord) return l;
        return {
          ...l,
          updatedAt: Date.now(),
          words: l.words.map((w) =>
            w.id === wordId ? {...w, favorite: !w.favorite} : w,
          ),
        };
      }),
    );
  }, []);

  const applyExerciseWordResult = useCallback(
    (listId: string, wordId: string, isCorrect: boolean, isRetry = false) => {
      const isGroupId = listId.startsWith('group-');
      setLists((prev) =>
        prev.map((l) => {
          if (!isGroupId && l.id !== listId) return l;
          const hasWord = l.words.some((w) => w.id === wordId);
          if (!hasWord) return l;
          return {
            ...l,
            updatedAt: Date.now(),
            words: l.words.map((w) =>
              w.id === wordId
                ? updateWordFromExercise(w, isCorrect, undefined, {isRetry})
                : w,
            ),
          };
        }),
      );
    },
    [],
  );

  const completeLesson = useCallback(
    (payload: {
      levelId: string;
      accuracy: number;
      earnedXp: number;
      exercisesCount: number;
    }) => {
      const today = todayKey();
      const stars =
        payload.accuracy >= 90 ? 3 : payload.accuracy >= 70 ? 2 : 1;

      setProgress((prev) => {
        const prevLevel = prev.completedLevels[payload.levelId];
        const isNewDay = prev.lastStudyDate !== today;
        const continuesStreak =
          prev.lastStudyDate === yesterdayKey() ||
          prev.streakDays === 0 ||
          Boolean(prev.streakFreezeEnabled);
        const nextStreak = isNewDay
          ? continuesStreak
            ? prev.streakDays + 1
            : 1
          : Math.max(1, prev.streakDays);

        const nextDailyXp = (isNewDay ? 0 : prev.dailyXp) + payload.earnedXp;
        const justReachedGoal =
          prev.dailyXp < prev.dailyGoalXp && nextDailyXp >= prev.dailyGoalXp;

        const nextFeed = justReachedGoal
          ? [
              {
                id: `goal-${Date.now()}`,
                title: 'Objectif quotidien atteint',
                body: `Bravo ! Vous avez atteint ${prev.dailyGoalXp} XP aujourd’hui (${nextStreak} j de série).`,
                createdAt: Date.now(),
                read: false,
                kind: 'milestone' as const,
              },
              ...prev.notificationFeed,
            ].slice(0, 20)
          : prev.notificationFeed;

        const nextHistory = Array.from(
          new Set([...(prev.studyHistory ?? []), today]),
        ).slice(-60);

        return {
          ...prev,
          xp: prev.xp + payload.earnedXp,
          dailyXp: nextDailyXp,
          streakDays: nextStreak,
          lastStudyDate: today,
          studyHistory: nextHistory,
          totalExercisesCompleted:
            prev.totalExercisesCompleted + payload.exercisesCount,
          completedLevels: {
            ...prev.completedLevels,
            [payload.levelId]: {
              stars: Math.max(prevLevel?.stars ?? 0, stars),
              bestScore: Math.max(prevLevel?.bestScore ?? 0, payload.accuracy),
              completions: (prevLevel?.completions ?? 0) + 1,
            },
          },
          notificationFeed: nextFeed.slice(0, 5),
        };
      });
    },
    [],
  );

  const recordCharacterPractice = useCallback(
    (
      charId: string,
      outcome: {traced?: boolean; quizCorrect?: boolean; xpGain?: number},
    ) => {
      const today = todayKey();
      const xpGain =
        outcome.xpGain ??
        (outcome.traced ? 8 : outcome.quizCorrect ? 6 : 1);

      setProgress((prev) => {
        const current: CharacterMastery = prev.characterMastery[charId] ?? {
          score: 0,
          tracedCount: 0,
          quizCorrect: 0,
          quizWrong: 0,
          lastPracticedAt: Date.now(),
        };

        let nextScore = current.score;
        if (outcome.traced) nextScore = Math.min(100, nextScore + 25);
        if (outcome.quizCorrect === true)
          nextScore = Math.min(100, nextScore + 20);
        if (outcome.quizCorrect === false)
          nextScore = Math.max(0, nextScore - 10);

        const isNewDay = prev.lastStudyDate !== today;
        const continuesStreak =
          prev.lastStudyDate === yesterdayKey() ||
          prev.streakDays === 0 ||
          Boolean(prev.streakFreezeEnabled);
        const nextStreak = isNewDay
          ? continuesStreak
            ? prev.streakDays + 1
            : 1
          : Math.max(1, prev.streakDays);

        const nextHistory = Array.from(
          new Set([...(prev.studyHistory ?? []), today]),
        ).slice(-60);

        return {
          ...prev,
          xp: prev.xp + xpGain,
          dailyXp: (isNewDay ? 0 : prev.dailyXp) + xpGain,
          streakDays: nextStreak,
          lastStudyDate: today,
          studyHistory: nextHistory,
          totalExercisesCompleted: prev.totalExercisesCompleted + 1,
          characterMastery: {
            ...prev.characterMastery,
            [charId]: {
              score: nextScore,
              tracedCount: current.tracedCount + (outcome.traced ? 1 : 0),
              quizCorrect:
                current.quizCorrect + (outcome.quizCorrect === true ? 1 : 0),
              quizWrong:
                current.quizWrong + (outcome.quizCorrect === false ? 1 : 0),
              lastPracticedAt: Date.now(),
            },
          },
        };
      });
    },
    [],
  );

  const recordWorkbookScore = useCallback(
    (sheetId: string, correct: number, total: number) => {
      const today = todayKey();
      setProgress((prev) => {
        const existing = prev.workbookScores?.[sheetId];
        const bestCorrect = Math.max(existing?.correct ?? 0, correct);
        const nextHistory = Array.from(
          new Set([...(prev.studyHistory ?? []), today]),
        ).slice(-60);
        const isNewDay = prev.lastStudyDate !== today;
        const continuesStreak =
          prev.lastStudyDate === yesterdayKey() ||
          prev.streakDays === 0 ||
          Boolean(prev.streakFreezeEnabled);
        const nextStreak = isNewDay
          ? continuesStreak
            ? prev.streakDays + 1
            : 1
          : Math.max(1, prev.streakDays);
        const xpGain = !existing ? 10 : correct > existing.correct ? 5 : 2;

        return {
          ...prev,
          xp: prev.xp + xpGain,
          dailyXp: (isNewDay ? 0 : prev.dailyXp) + xpGain,
          streakDays: nextStreak,
          lastStudyDate: today,
          studyHistory: nextHistory,
          workbookScores: {
            ...(prev.workbookScores ?? {}),
            [sheetId]: {
              correct: bestCorrect,
              total,
              updatedAt: Date.now(),
            },
          },
        };
      });
    },
    [],
  );

  const rateCard = useCallback(
    (
      listId: string,
      wordId: string,
      rating: FlashcardRating,
      activeDeckId?: string,
    ) => {
      const isGroupId = listId.startsWith('group-');
      let wasNewBeforeRating = false;
      for (const l of listsRef.current) {
        if (!isGroupId && l.id !== listId) continue;
        const found = l.words.find((w) => w.id === wordId);
        if (found) {
          wasNewBeforeRating = isNewWord(found);
          break;
        }
      }

      setLists((prev) =>
        prev.map((l) => {
          if (!isGroupId && l.id !== listId) return l;
          const hasWord = l.words.some((w) => w.id === wordId);
          if (!hasWord) return l;
          return {
            ...l,
            updatedAt: Date.now(),
            words: l.words.map((w) =>
              w.id === wordId ? rateFlashcard(w, rating) : w,
            ),
          };
        }),
      );
      const bonusXp = rating === 'again' ? 2 : 5;
      const today = todayKey();
      const trackingDeckId = activeDeckId || listId;
      setProgress((prev) => {
        const isNewDay = prev.lastStudyDate !== today;
        const continuesStreak =
          prev.lastStudyDate === yesterdayKey() ||
          prev.streakDays === 0 ||
          Boolean(prev.streakFreezeEnabled);
        const nextHistory = Array.from(
          new Set([...(prev.studyHistory ?? []), today]),
        ).slice(-60);
        const nextDailyState = recordDeckCardStudy(
          prev.flashcardDailyState,
          trackingDeckId,
          wordId,
          wasNewBeforeRating,
          rating,
          today,
        );
        return {
          ...prev,
          xp: prev.xp + bonusXp,
          dailyXp: (isNewDay ? 0 : prev.dailyXp) + bonusXp,
          streakDays: isNewDay
            ? continuesStreak
              ? prev.streakDays + 1
              : 1
            : Math.max(1, prev.streakDays),
          lastStudyDate: today,
          studyHistory: nextHistory,
          flashcardDailyState: nextDailyState,
        };
      });
    },
    [],
  );

  const addDailyFlashcardBonus = useCallback(
    (deckId: string, kind: 'new' | 'review', amount: number) => {
      const safeAmount = Math.max(1, Math.min(200, Math.round(amount)));
      const today = todayKey();
      setProgress((prev) => {
        const baseByDeck =
          prev.flashcardDailyState && prev.flashcardDailyState.date === today
            ? {...prev.flashcardDailyState.byDeck}
            : {};
        const currentUsage = getTodayDeckUsage(
          prev.flashcardDailyState,
          deckId,
          today,
        );
        baseByDeck[deckId] = {
          ...currentUsage,
          extraNewQuota:
            (currentUsage.extraNewQuota ?? 0) +
            (kind === 'new' ? safeAmount : 0),
          extraReviewQuota:
            (currentUsage.extraReviewQuota ?? 0) +
            (kind === 'review' ? safeAmount : 0),
        };
        return {
          ...prev,
          flashcardDailyState: {
            date: today,
            byDeck: baseByDeck,
          },
        };
      });
    },
    [],
  );

  const updateNotificationSettings = useCallback(
    (patch: Partial<NotificationSettings>) => {
      setProgress((prev) => ({
        ...prev,
        notifications: {...prev.notifications, ...patch},
      }));
    },
    [],
  );

  const markAllNotificationsRead = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      notificationFeed: prev.notificationFeed.map((n) => ({...n, read: true})),
    }));
  }, []);

  const updatePreferences = useCallback(
    (patch: {
      dailyGoalXp?: number;
      theme?: ThemeMode;
      soundEffectsEnabled?: boolean;
      speakOnTokenClick?: boolean;
      readingDisplayMode?: ReadingDisplayMode;
      progressiveKanji?: boolean;
      streakFreezeEnabled?: boolean;
      flashcardLimits?: Partial<FlashcardLimitsSettings>;
    }) => {
      if (patch.theme === 'light' || patch.theme === 'dark') {
        try {
          localStorage.setItem(THEME_KEY, patch.theme);
        } catch {
          // Ignore quota errors
        }
        if (typeof document !== 'undefined') {
          document.documentElement.classList.toggle(
            'dark',
            patch.theme === 'dark',
          );
        }
      }
      setProgress((prev) => {
        const {flashcardLimits: limitsPatch, ...restPatch} = patch;
        const nextLimits = limitsPatch
          ? sanitizeFlashcardLimits({
              ...sanitizeFlashcardLimits(prev.flashcardLimits),
              ...limitsPatch,
            })
          : prev.flashcardLimits;
        const next: UserProgress = {
          ...prev,
          ...restPatch,
          ...(nextLimits ? {flashcardLimits: nextLimits} : {}),
        };
        try {
          localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
        } catch {
          // Ignore quota errors
        }
        return next;
      });
    },
    [],
  );

  const exportFullBackupJson = useCallback(() => {
    let workbookLesson1: unknown = null;
    let workbookAllSheets: unknown = null;
    let translationHistory: unknown = null;
    try {
      const rawL1 = localStorage.getItem('lexiparcours_workbook_lesson1_v1');
      if (rawL1) workbookLesson1 = JSON.parse(rawL1);
    } catch {
      // Ignore invalid local workbook state
    }
    try {
      const rawAll = localStorage.getItem('lexiparcours_workbook_all_v1');
      if (rawAll) workbookAllSheets = JSON.parse(rawAll);
    } catch {
      // Ignore invalid local workbook sheets
    }
    try {
      const rawHist = localStorage.getItem('lexiparcours_translation_history_v1');
      if (rawHist) translationHistory = JSON.parse(rawHist);
    } catch {
      // Ignore invalid translation history
    }

    const payload = {
      app: 'LexiParcours',
      version: '1.6.0',
      exportedAt: Date.now(),
      lists,
      listGroups,
      deletedListIds,
      progress,
      ...(workbookLesson1 ? {workbookLesson1} : {}),
      ...(workbookAllSheets ? {workbookAllSheets} : {}),
      ...(Array.isArray(translationHistory) ? {translationHistory} : {}),
    };
    return JSON.stringify(payload, null, 2);
  }, [lists, listGroups, deletedListIds, progress]);

  const importFullBackupJson = useCallback(
    (rawJson: string): {ok: boolean; message: string} => {
      try {
        const parsed = JSON.parse(rawJson) as {
          lists?: unknown[];
          listGroups?: unknown[];
          deletedListIds?: unknown[];
          progress?: Partial<UserProgress>;
          workbookLesson1?: unknown;
          workbookAllSheets?: unknown;
          translationHistory?: unknown;
        };
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return {ok: false, message: 'Fichier JSON invalide.'};
        }
        if (!Array.isArray(parsed.lists) || parsed.lists.length === 0) {
          return {
            ok: false,
            message: 'Le fichier de sauvegarde ne contient aucune liste valide.',
          };
        }

        const now = Date.now();
        const clampNum = (v: unknown, min: number, max: number, fallback: number) => {
          const n = Number(v);
          return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
        };

        const sanitizedLists: VocabList[] = [];
        for (let li = 0; li < parsed.lists.length && li < 120; li++) {
          const rawList = parsed.lists[li] as Record<string, unknown> | null;
          if (!rawList || typeof rawList !== 'object' || !Array.isArray(rawList.words)) {
            continue;
          }
          const rawWords = rawList.words as Array<Record<string, unknown> | null>;
          const cleanWords: VocabWord[] = [];
          for (let wi = 0; wi < rawWords.length && wi < 1000; wi++) {
            const rw = rawWords[wi];
            if (!rw || typeof rw !== 'object') continue;
            const term = typeof rw.term === 'string' ? rw.term.trim().slice(0, 200) : '';
            const translation =
              typeof rw.translation === 'string' ? rw.translation.trim().slice(0, 300) : '';
            if (!term || !translation) continue;
            cleanWords.push({
              id:
                typeof rw.id === 'string' && rw.id.trim()
                  ? rw.id.trim().slice(0, 128)
                  : `w-${now}-${li}-${wi}`,
              term,
              reading:
                typeof rw.reading === 'string' && rw.reading.trim()
                  ? rw.reading.trim().slice(0, 200)
                  : undefined,
              romaji:
                typeof rw.romaji === 'string' && rw.romaji.trim()
                  ? rw.romaji.trim().slice(0, 200)
                  : undefined,
              phonetic:
                typeof rw.phonetic === 'string' && rw.phonetic.trim()
                  ? rw.phonetic.trim().slice(0, 200)
                  : undefined,
              translation,
              exampleSentence:
                typeof rw.exampleSentence === 'string' && rw.exampleSentence.trim()
                  ? rw.exampleSentence.trim().slice(0, 400)
                  : undefined,
              exampleReading:
                typeof rw.exampleReading === 'string' && rw.exampleReading.trim()
                  ? rw.exampleReading.trim().slice(0, 400)
                  : undefined,
              exampleTokens: Array.isArray(rw.exampleTokens)
                ? rw.exampleTokens
                    .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
                    .slice(0, 40)
                : undefined,
              exampleTranslation:
                typeof rw.exampleTranslation === 'string' && rw.exampleTranslation.trim()
                  ? rw.exampleTranslation.trim().slice(0, 400)
                  : undefined,
              category:
                typeof rw.category === 'string' && rw.category.trim()
                  ? rw.category.trim().slice(0, 80)
                  : undefined,
              favorite: Boolean(rw.favorite),
              personalNote:
                typeof rw.personalNote === 'string' && rw.personalNote.trim()
                  ? rw.personalNote.trim().slice(0, 400)
                  : undefined,
              easeFactor: clampNum(rw.easeFactor, 1.3, 5.0, 2.5),
              intervalDays: clampNum(rw.intervalDays, 0, 36500, 0),
              repetitions: clampNum(rw.repetitions, 0, 100000, 0),
              nextReviewAt: clampNum(rw.nextReviewAt, 0, 9999999999999, now),
              correctCount: clampNum(rw.correctCount, 0, 1000000, 0),
              wrongCount: clampNum(rw.wrongCount, 0, 1000000, 0),
              mastery: clampNum(rw.mastery, 0, 100, 0),
              ...(typeof rw.needsErrorReview === 'boolean'
                ? {needsErrorReview: rw.needsErrorReview}
                : {}),
            });
          }

          if (cleanWords.length === 0) continue;
          const listId =
            typeof rawList.id === 'string' && rawList.id.trim()
              ? rawList.id.trim().slice(0, 128)
              : `list-${now}-${li}`;
          const listName =
            typeof rawList.name === 'string' && rawList.name.trim()
              ? rawList.name.trim().slice(0, 160)
              : `Liste ${li + 1}`;
          sanitizedLists.push({
            id: listId,
            name: listName,
            description:
              typeof rawList.description === 'string'
                ? rawList.description.slice(0, 500)
                : '',
            sourceLang:
              typeof rawList.sourceLang === 'string' && rawList.sourceLang.trim()
                ? rawList.sourceLang.trim().slice(0, 16)
                : 'fr-FR',
            targetLang:
              typeof rawList.targetLang === 'string' && rawList.targetLang.trim()
                ? rawList.targetLang.trim().slice(0, 16)
                : 'ja-JP',
            words: cleanWords,
            createdAt: clampNum(rawList.createdAt, 0, 9999999999999, now),
            updatedAt: clampNum(rawList.updatedAt, 0, 9999999999999, now),
          });
        }

        if (sanitizedLists.length === 0) {
          return {
            ok: false,
            message: 'Aucune liste ou entrée de vocabulaire valide trouvée dans cette sauvegarde.',
          };
        }

        const migratedLists = migrateMergedLesson1(sanitizedLists);
        const restoredListIds = new Set(migratedLists.map((l) => l.id));
        setLists(migratedLists);

        if (Array.isArray(parsed.listGroups)) {
          const validGroups: VocabListGroup[] = [];
          for (const g of parsed.listGroups.slice(0, 50)) {
            const rg = g as Record<string, unknown> | null;
            if (!rg || typeof rg !== 'object' || !Array.isArray(rg.listIds)) continue;
            const gListIds = rg.listIds.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0,
            );
            if (gListIds.length === 0) continue;
            validGroups.push({
              id:
                typeof rg.id === 'string' && rg.id.trim()
                  ? rg.id.trim().slice(0, 128)
                  : `group-${now}-${validGroups.length}`,
              name:
                typeof rg.name === 'string' && rg.name.trim()
                  ? rg.name.trim().slice(0, 160)
                  : 'Groupe',
              listIds: gListIds.slice(0, 50),
              createdAt: clampNum(rg.createdAt, 0, 9999999999999, now),
            });
          }
          setListGroups(validGroups);
        }

        if (Array.isArray(parsed.deletedListIds)) {
          const cleanDeleted = parsed.deletedListIds
            .filter(
              (id): id is string =>
                typeof id === 'string' && id.trim().length > 0 && !restoredListIds.has(id),
            )
            .slice(0, 200);
          setDeletedListIds(Array.from(new Set(cleanDeleted)));
        } else {
          // Clear any stale tombstones that conflict with restored lists
          setDeletedListIds((prev) => prev.filter((id) => !restoredListIds.has(id)));
        }

        if (parsed.progress && typeof parsed.progress === 'object') {
          const firstId = migratedLists[0]?.id ?? 'jp-lecon-1';
          setProgress((prev) => ({
            ...defaultProgress(firstId),
            ...prev,
            ...parsed.progress,
            theme: prev.theme,
            notificationFeed: Array.isArray(parsed.progress?.notificationFeed)
              ? parsed.progress.notificationFeed.slice(0, 5)
              : prev.notificationFeed.slice(0, 5),
          }));
        }

        // Restore optional workbook & translation history snapshots safely
        try {
          if (parsed.workbookLesson1 && typeof parsed.workbookLesson1 === 'object') {
            localStorage.setItem(
              'lexiparcours_workbook_lesson1_v1',
              JSON.stringify(parsed.workbookLesson1),
            );
          }
          if (parsed.workbookAllSheets && typeof parsed.workbookAllSheets === 'object') {
            localStorage.setItem(
              'lexiparcours_workbook_all_v1',
              JSON.stringify(parsed.workbookAllSheets),
            );
          }
          if (Array.isArray(parsed.translationHistory)) {
            localStorage.setItem(
              'lexiparcours_translation_history_v1',
              JSON.stringify(parsed.translationHistory.slice(0, 25)),
            );
          }
        } catch {
          // Ignore optional localStorage quota errors
        }

        return {
          ok: true,
          message: `Sauvegarde restaurée avec succès (${migratedLists.length} listes).`,
        };
      } catch {
        return {
          ok: false,
          message: 'Impossible de lire ce fichier JSON. Vérifiez son format.',
        };
      }
    },
    [],
  );

  const resetProgress = useCallback(() => {
    const firstId = lists[0]?.id ?? '';
    setProgress((prev) => ({
      ...defaultProgress(firstId),
      theme: prev.theme,
    }));
    setLists((prev) =>
      prev.map((l) => ({
        ...l,
        words: l.words.map((w) => ({
          ...w,
          easeFactor: 2.5,
          intervalDays: 0,
          repetitions: 0,
          nextReviewAt: Date.now(),
          correctCount: 0,
          wrongCount: 0,
          mastery: 0,
          needsErrorReview: false,
        })),
      })),
    );
  }, [lists]);

  return {
    lists,
    listGroups,
    groupDecks,
    allDecks,
    activeList,
    progress,
    dueFlashcardsCount,
    unreadNotificationsCount,
    cloudSync,
    createNewSyncKey,
    connectWithSyncKey,
    disconnectSync,
    syncNow,
    clearCloudError,
    setActiveListId,
    addVocabList,
    deleteVocabList,
    createListGroup,
    deleteListGroup,
    addWordToList,
    appendWordsToList,
    updateWordInList,
    updateWordNote,
    deleteWordFromList,
    toggleWordFavorite,
    applyExerciseWordResult,
    completeLesson,
    recordCharacterPractice,
    recordWorkbookScore,
    rateCard,
    addDailyFlashcardBonus,
    pushNotification,
    updateNotificationSettings,
    markAllNotificationsRead,
    updatePreferences,
    exportFullBackupJson,
    importFullBackupJson,
    resetProgress,
  };
}
