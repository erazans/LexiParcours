import {serverTimestamp} from 'firebase/firestore';
import {
  CharacterMastery,
  FlashcardDailyDeckUsage,
  FlashcardDailyState,
  FlashcardLimitsSettings,
  LevelCompletion,
  NotificationSettings,
  ReadingDisplayMode,
  ThemeMode,
  UserProgress,
  VocabList,
  VocabListGroup,
  VocabWord,
} from '../types/vocab';
import {sanitizeFlashcardLimits} from './srs';

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  if (cleaned.length > 0 && VALID_ID_RE.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now()}`;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function sanitizeString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, maxLen);
}

function sanitizeWordForCloud(word: VocabWord): Record<string, unknown> {
  const clean: Record<string, unknown> = {
    id: sanitizeFirestoreId(word.id, 'w'),
    term: sanitizeString(word.term, 200),
    translation: sanitizeString(word.translation, 300),
    easeFactor: clamp(Number(word.easeFactor ?? 2.5), 1.3, 5.0),
    intervalDays: clamp(Number(word.intervalDays ?? 0), 0, 36500),
    repetitions: clamp(Number(word.repetitions ?? 0), 0, 100000),
    nextReviewAt: clamp(Number(word.nextReviewAt ?? Date.now()), 0, 9999999999999),
    correctCount: clamp(Number(word.correctCount ?? 0), 0, 1000000),
    wrongCount: clamp(Number(word.wrongCount ?? 0), 0, 1000000),
    mastery: clamp(Number(word.mastery ?? 0), 0, 100),
  };

  if (word.reading) clean.reading = sanitizeString(word.reading, 200);
  if (word.romaji) clean.romaji = sanitizeString(word.romaji, 200);
  if (word.phonetic) clean.phonetic = sanitizeString(word.phonetic, 200);
  if (word.exampleSentence)
    clean.exampleSentence = sanitizeString(word.exampleSentence, 400);
  if (word.exampleReading)
    clean.exampleReading = sanitizeString(word.exampleReading, 400);
  if (Array.isArray(word.exampleTokens) && word.exampleTokens.length > 0) {
    clean.exampleTokens = word.exampleTokens
      .slice(0, 40)
      .map((t) => sanitizeString(t, 80));
  }
  if (word.exampleTranslation)
    clean.exampleTranslation = sanitizeString(word.exampleTranslation, 400);
  if (word.category) clean.category = sanitizeString(word.category, 80);
  if (typeof word.favorite === 'boolean') clean.favorite = word.favorite;
  if (typeof word.needsErrorReview === 'boolean') {
    clean.needsErrorReview = word.needsErrorReview;
  }
  if (word.personalNote) clean.personalNote = sanitizeString(word.personalNote, 400);

  return clean;
}

function sanitizeCompletedLevels(
  map: Record<string, LevelCompletion>,
): Record<string, LevelCompletion> {
  const entries = Object.entries(map || {}).slice(0, 500);
  const out: Record<string, LevelCompletion> = {};
  for (const [key, val] of entries) {
    if (!val || typeof val !== 'object') continue;
    out[key.slice(0, 128)] = {
      stars: clamp(Number(val.stars ?? 0), 0, 3),
      bestScore: clamp(Number(val.bestScore ?? 0), 0, 100),
      completions: clamp(Number(val.completions ?? 0), 0, 100000),
    };
  }
  return out;
}

function sanitizeCharacterMastery(
  map: Record<string, CharacterMastery>,
): Record<string, CharacterMastery> {
  const entries = Object.entries(map || {}).slice(0, 500);
  const out: Record<string, CharacterMastery> = {};
  for (const [key, val] of entries) {
    if (!val || typeof val !== 'object') continue;
    out[key.slice(0, 128)] = {
      score: clamp(Number(val.score ?? 0), 0, 100),
      tracedCount: clamp(Number(val.tracedCount ?? 0), 0, 100000),
      quizCorrect: clamp(Number(val.quizCorrect ?? 0), 0, 100000),
      quizWrong: clamp(Number(val.quizWrong ?? 0), 0, 100000),
      lastPracticedAt: clamp(
        Number(val.lastPracticedAt ?? Date.now()),
        0,
        9999999999999,
      ),
    };
  }
  return out;
}

function sanitizeNotifications(n: NotificationSettings) {
  return {
    enabled: Boolean(n?.enabled),
    dailyReminderTime: sanitizeString(n?.dailyReminderTime, 16, '19:00'),
    remindStreak: Boolean(n?.remindStreak ?? true),
    remindFlashcards: Boolean(n?.remindFlashcards ?? true),
    lastNotifiedDate: sanitizeString(n?.lastNotifiedDate ?? '', 32, ''),
  };
}

function sanitizeReadingMode(mode: unknown): ReadingDisplayMode {
  if (
    mode === 'romaji-all' ||
    mode === 'romaji-kanji' ||
    mode === 'furigana-kanji' ||
    mode === 'none'
  ) {
    return mode;
  }
  return 'furigana-kanji';
}

function sanitizeTheme(theme: unknown): ThemeMode {
  return theme === 'light' ? 'light' : 'dark';
}

export function buildUserProfileCreatePayload(
  uid: string,
  progress: UserProgress,
  deletedListIds: string[],
) {
  const safeDeleted = Array.from(
    new Set(deletedListIds.filter((id) => typeof id === 'string' && id.length > 0)),
  ).slice(0, 200);

  return {
    uid,
    xp: clamp(Number(progress.xp ?? 0), 0, 10000000),
    dailyXp: clamp(Number(progress.dailyXp ?? 0), 0, 1000000),
    dailyGoalXp: clamp(Number(progress.dailyGoalXp ?? 50), 10, 1000),
    streakDays: clamp(Number(progress.streakDays ?? 0), 0, 100000),
    streakFreezeEnabled: Boolean(progress.streakFreezeEnabled),
    lastStudyDate: sanitizeString(progress.lastStudyDate ?? '', 32, ''),
    theme: sanitizeTheme(progress.theme),
    soundEffectsEnabled: Boolean(progress.soundEffectsEnabled),
    speakOnTokenClick: Boolean(progress.speakOnTokenClick),
    readingDisplayMode: sanitizeReadingMode(progress.readingDisplayMode),
    progressiveKanji: Boolean(progress.progressiveKanji),
    completedLevels: sanitizeCompletedLevels(progress.completedLevels),
    characterMastery: sanitizeCharacterMastery(progress.characterMastery),
    totalExercisesCompleted: clamp(
      Number(progress.totalExercisesCompleted ?? 0),
      0,
      10000000,
    ),
    activeListId: sanitizeString(progress.activeListId ?? '', 128, ''),
    deletedListIds: safeDeleted,
    notifications: sanitizeNotifications(progress.notifications),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildUserProfileUpdatePayload(
  progress: UserProgress,
  deletedListIds: string[],
) {
  const safeDeleted = Array.from(
    new Set(deletedListIds.filter((id) => typeof id === 'string' && id.length > 0)),
  ).slice(0, 200);

  return {
    xp: clamp(Number(progress.xp ?? 0), 0, 10000000),
    dailyXp: clamp(Number(progress.dailyXp ?? 0), 0, 1000000),
    dailyGoalXp: clamp(Number(progress.dailyGoalXp ?? 50), 10, 1000),
    streakDays: clamp(Number(progress.streakDays ?? 0), 0, 100000),
    streakFreezeEnabled: Boolean(progress.streakFreezeEnabled),
    lastStudyDate: sanitizeString(progress.lastStudyDate ?? '', 32, ''),
    theme: sanitizeTheme(progress.theme),
    soundEffectsEnabled: Boolean(progress.soundEffectsEnabled),
    speakOnTokenClick: Boolean(progress.speakOnTokenClick),
    readingDisplayMode: sanitizeReadingMode(progress.readingDisplayMode),
    progressiveKanji: Boolean(progress.progressiveKanji),
    completedLevels: sanitizeCompletedLevels(progress.completedLevels),
    characterMastery: sanitizeCharacterMastery(progress.characterMastery),
    totalExercisesCompleted: clamp(
      Number(progress.totalExercisesCompleted ?? 0),
      0,
      10000000,
    ),
    activeListId: sanitizeString(progress.activeListId ?? '', 128, ''),
    deletedListIds: safeDeleted,
    notifications: sanitizeNotifications(progress.notifications),
    updatedAt: serverTimestamp(),
  };
}

export function buildVocabListCreatePayload(uid: string, list: VocabList) {
  const safeId = sanitizeFirestoreId(list.id, 'list');
  return {
    id: safeId,
    ownerId: uid,
    name: sanitizeString(list.name.trim() || 'Liste', 160, 'Liste'),
    description: sanitizeString(list.description ?? '', 500, ''),
    sourceLang: sanitizeString(list.sourceLang || 'fr-FR', 16, 'fr-FR'),
    targetLang: sanitizeString(list.targetLang || 'ja-JP', 16, 'ja-JP'),
    words: (list.words || []).slice(0, 600).map(sanitizeWordForCloud),
    clientUpdatedAt: clamp(Number(list.updatedAt ?? Date.now()), 0, 9999999999999),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildVocabListUpdatePayload(list: VocabList) {
  return {
    name: sanitizeString(list.name.trim() || 'Liste', 160, 'Liste'),
    description: sanitizeString(list.description ?? '', 500, ''),
    sourceLang: sanitizeString(list.sourceLang || 'fr-FR', 16, 'fr-FR'),
    targetLang: sanitizeString(list.targetLang || 'ja-JP', 16, 'ja-JP'),
    words: (list.words || []).slice(0, 600).map(sanitizeWordForCloud),
    clientUpdatedAt: clamp(Number(list.updatedAt ?? Date.now()), 0, 9999999999999),
    updatedAt: serverTimestamp(),
  };
}

export function buildVocabGroupCreatePayload(
  uid: string,
  group: VocabListGroup,
) {
  const safeId = sanitizeFirestoreId(group.id, 'group');
  const safeListIds = group.listIds
    .filter((id) => typeof id === 'string' && id.length > 0)
    .slice(0, 50);

  return {
    id: safeId,
    ownerId: uid,
    name: sanitizeString(group.name.trim() || 'Groupe', 160, 'Groupe'),
    listIds: safeListIds,
    clientCreatedAt: clamp(
      Number(group.createdAt ?? Date.now()),
      0,
      9999999999999,
    ),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export function buildVocabGroupUpdatePayload(group: VocabListGroup) {
  const safeListIds = group.listIds
    .filter((id) => typeof id === 'string' && id.length > 0)
    .slice(0, 50);
  return {
    name: sanitizeString(group.name.trim() || 'Groupe', 160, 'Groupe'),
    listIds: safeListIds,
    updatedAt: serverTimestamp(),
  };
}

export function parseRemoteProfile(
  data: Record<string, unknown>,
  fallback: UserProgress,
): {progress: UserProgress; deletedListIds: string[]} {
  const notificationsRaw =
    (data.notifications as Record<string, unknown> | undefined) ?? {};
  const lastStudyRaw =
    typeof data.lastStudyDate === 'string' && data.lastStudyDate.length > 0
      ? data.lastStudyDate
      : null;
  const lastNotifiedRaw =
    typeof notificationsRaw.lastNotifiedDate === 'string' &&
    notificationsRaw.lastNotifiedDate.length > 0
      ? notificationsRaw.lastNotifiedDate
      : null;

  const progress: UserProgress = {
    ...fallback,
    xp: typeof data.xp === 'number' ? data.xp : fallback.xp,
    dailyXp: typeof data.dailyXp === 'number' ? data.dailyXp : fallback.dailyXp,
    dailyGoalXp:
      typeof data.dailyGoalXp === 'number'
        ? data.dailyGoalXp
        : fallback.dailyGoalXp,
    streakDays:
      typeof data.streakDays === 'number'
        ? data.streakDays
        : fallback.streakDays,
    streakFreezeEnabled:
      typeof data.streakFreezeEnabled === 'boolean'
        ? data.streakFreezeEnabled
        : fallback.streakFreezeEnabled,
    lastStudyDate: lastStudyRaw,
    theme: sanitizeTheme(data.theme ?? fallback.theme),
    soundEffectsEnabled:
      typeof data.soundEffectsEnabled === 'boolean'
        ? data.soundEffectsEnabled
        : fallback.soundEffectsEnabled,
    speakOnTokenClick:
      typeof data.speakOnTokenClick === 'boolean'
        ? data.speakOnTokenClick
        : fallback.speakOnTokenClick,
    readingDisplayMode: sanitizeReadingMode(
      data.readingDisplayMode ?? fallback.readingDisplayMode,
    ),
    progressiveKanji:
      typeof data.progressiveKanji === 'boolean'
        ? data.progressiveKanji
        : fallback.progressiveKanji,
    completedLevels:
      (data.completedLevels as Record<string, LevelCompletion>) ??
      fallback.completedLevels,
    characterMastery:
      (data.characterMastery as Record<string, CharacterMastery>) ??
      fallback.characterMastery,
    totalExercisesCompleted:
      typeof data.totalExercisesCompleted === 'number'
        ? data.totalExercisesCompleted
        : fallback.totalExercisesCompleted,
    activeListId:
      typeof data.activeListId === 'string' && data.activeListId.length > 0
        ? data.activeListId
        : fallback.activeListId,
    notifications: {
      enabled:
        typeof notificationsRaw.enabled === 'boolean'
          ? notificationsRaw.enabled
          : fallback.notifications.enabled,
      dailyReminderTime:
        typeof notificationsRaw.dailyReminderTime === 'string'
          ? notificationsRaw.dailyReminderTime
          : fallback.notifications.dailyReminderTime,
      remindStreak:
        typeof notificationsRaw.remindStreak === 'boolean'
          ? notificationsRaw.remindStreak
          : fallback.notifications.remindStreak,
      remindFlashcards:
        typeof notificationsRaw.remindFlashcards === 'boolean'
          ? notificationsRaw.remindFlashcards
          : fallback.notifications.remindFlashcards,
      lastNotifiedDate: lastNotifiedRaw,
    },
    notificationFeed: fallback.notificationFeed,
    studyHistory: Array.isArray(data.studyHistory)
      ? data.studyHistory
          .filter((d): d is string => typeof d === 'string' && d.length > 0)
          .slice(-60)
      : fallback.studyHistory,
    workbookScores:
      data.workbookScores && typeof data.workbookScores === 'object'
        ? (data.workbookScores as UserProgress['workbookScores'])
        : fallback.workbookScores,
    flashcardLimits:
      data.flashcardLimits && typeof data.flashcardLimits === 'object'
        ? sanitizeFlashcardLimits(
            data.flashcardLimits as Partial<FlashcardLimitsSettings>,
          )
        : sanitizeFlashcardLimits(fallback.flashcardLimits),
    flashcardDailyState:
      data.flashcardDailyState &&
      typeof data.flashcardDailyState === 'object' &&
      typeof (data.flashcardDailyState as Record<string, unknown>).date ===
        'string' &&
      (data.flashcardDailyState as Record<string, unknown>).byDeck &&
      typeof (data.flashcardDailyState as Record<string, unknown>).byDeck ===
        'object'
        ? (data.flashcardDailyState as FlashcardDailyState)
        : fallback.flashcardDailyState,
  };

  const deletedListIds = Array.isArray(data.deletedListIds)
    ? data.deletedListIds.filter((id): id is string => typeof id === 'string')
    : [];

  return {progress, deletedListIds};
}

export function parseRemoteVocabList(
  data: Record<string, unknown>,
): VocabList | null {
  if (typeof data.id !== 'string' || typeof data.name !== 'string') {
    return null;
  }
  const words = Array.isArray(data.words) ? (data.words as VocabWord[]) : [];
  const clientUpdatedAt =
    typeof data.clientUpdatedAt === 'number'
      ? data.clientUpdatedAt
      : Date.now();
  return {
    id: data.id,
    name: data.name,
    description: typeof data.description === 'string' ? data.description : '',
    sourceLang:
      typeof data.sourceLang === 'string' ? data.sourceLang : 'fr-FR',
    targetLang:
      typeof data.targetLang === 'string' ? data.targetLang : 'ja-JP',
    words,
    createdAt: clientUpdatedAt,
    updatedAt: clientUpdatedAt,
  };
}

export function parseRemoteVocabGroup(
  data: Record<string, unknown>,
): VocabListGroup | null {
  if (
    typeof data.id !== 'string' ||
    typeof data.name !== 'string' ||
    !Array.isArray(data.listIds)
  ) {
    return null;
  }
  const listIds = data.listIds.filter(
    (id): id is string => typeof id === 'string' && id.length > 0,
  );
  if (listIds.length === 0) return null;
  return {
    id: data.id,
    name: data.name,
    listIds,
    createdAt:
      typeof data.clientCreatedAt === 'number'
        ? data.clientCreatedAt
        : Date.now(),
  };
}

export function mergeUserProgress(
  local: UserProgress,
  remote: UserProgress,
): UserProgress {
  const completedLevels: Record<string, LevelCompletion> = {
    ...remote.completedLevels,
  };
  for (const [levelId, loc] of Object.entries(local.completedLevels)) {
    const rem = completedLevels[levelId];
    if (!rem) {
      completedLevels[levelId] = loc;
    } else {
      completedLevels[levelId] = {
        stars: Math.max(loc.stars, rem.stars),
        bestScore: Math.max(loc.bestScore, rem.bestScore),
        completions: Math.max(loc.completions, rem.completions),
      };
    }
  }

  const characterMastery: Record<string, CharacterMastery> = {
    ...remote.characterMastery,
  };
  for (const [charId, loc] of Object.entries(local.characterMastery)) {
    const rem = characterMastery[charId];
    if (!rem) {
      characterMastery[charId] = loc;
    } else {
      characterMastery[charId] = {
        score: Math.max(loc.score, rem.score),
        tracedCount: Math.max(loc.tracedCount, rem.tracedCount),
        quizCorrect: Math.max(loc.quizCorrect, rem.quizCorrect),
        quizWrong: Math.max(loc.quizWrong, rem.quizWrong),
        lastPracticedAt: Math.max(loc.lastPracticedAt, rem.lastPracticedAt),
      };
    }
  }

  const workbookScores: NonNullable<UserProgress['workbookScores']> = {
    ...(remote.workbookScores ?? {}),
  };
  for (const [sheetId, loc] of Object.entries(local.workbookScores ?? {})) {
    const rem = workbookScores[sheetId];
    if (!rem || loc.correct > rem.correct || loc.updatedAt > rem.updatedAt) {
      workbookScores[sheetId] = {
        correct: Math.max(loc.correct, rem?.correct ?? 0),
        total: Math.max(loc.total, rem?.total ?? 0),
        updatedAt: Math.max(loc.updatedAt, rem?.updatedAt ?? 0),
      };
    }
  }

  const mergedStudyHistory = Array.from(
    new Set([...(remote.studyHistory ?? []), ...(local.studyHistory ?? [])]),
  )
    .sort()
    .slice(-60);

  const latestStudyDate =
    !local.lastStudyDate
      ? remote.lastStudyDate
      : !remote.lastStudyDate
        ? local.lastStudyDate
        : local.lastStudyDate >= remote.lastStudyDate
          ? local.lastStudyDate
          : remote.lastStudyDate;

  const dailyXp =
    local.lastStudyDate === remote.lastStudyDate
      ? Math.max(local.dailyXp, remote.dailyXp)
      : latestStudyDate === remote.lastStudyDate
        ? remote.dailyXp
        : local.dailyXp;

  let mergedDailyState = remote.flashcardDailyState ?? local.flashcardDailyState;
  if (local.flashcardDailyState && remote.flashcardDailyState) {
    if (local.flashcardDailyState.date > remote.flashcardDailyState.date) {
      mergedDailyState = local.flashcardDailyState;
    } else if (
      remote.flashcardDailyState.date > local.flashcardDailyState.date
    ) {
      mergedDailyState = remote.flashcardDailyState;
    } else {
      const byDeck: Record<string, FlashcardDailyDeckUsage> = {};
      const deckIds = new Set([
        ...Object.keys(local.flashcardDailyState.byDeck ?? {}),
        ...Object.keys(remote.flashcardDailyState.byDeck ?? {}),
      ]);
      for (const id of deckIds) {
        const l = local.flashcardDailyState.byDeck?.[id];
        const r = remote.flashcardDailyState.byDeck?.[id];
        byDeck[id] = {
          newSeenIds: Array.from(
            new Set([...(l?.newSeenIds ?? []), ...(r?.newSeenIds ?? [])]),
          ).slice(-500),
          reviewSeenIds: Array.from(
            new Set([...(l?.reviewSeenIds ?? []), ...(r?.reviewSeenIds ?? [])]),
          ).slice(-1000),
          learningIds: Array.from(
            new Set([...(l?.learningIds ?? []), ...(r?.learningIds ?? [])]),
          ).slice(-300),
          extraNewQuota: Math.max(l?.extraNewQuota ?? 0, r?.extraNewQuota ?? 0),
          extraReviewQuota: Math.max(
            l?.extraReviewQuota ?? 0,
            r?.extraReviewQuota ?? 0,
          ),
        };
      }
      mergedDailyState = {date: local.flashcardDailyState.date, byDeck};
    }
  }

  return {
    ...remote,
    theme: local.theme,
    xp: Math.max(local.xp, remote.xp),
    dailyXp,
    streakDays: Math.max(local.streakDays, remote.streakDays),
    streakFreezeEnabled:
      typeof local.streakFreezeEnabled === 'boolean'
        ? local.streakFreezeEnabled
        : Boolean(remote.streakFreezeEnabled),
    lastStudyDate: latestStudyDate,
    totalExercisesCompleted: Math.max(
      local.totalExercisesCompleted,
      remote.totalExercisesCompleted,
    ),
    completedLevels,
    characterMastery,
    workbookScores,
    studyHistory: mergedStudyHistory,
    flashcardLimits: sanitizeFlashcardLimits(
      remote.flashcardLimits ?? local.flashcardLimits,
    ),
    flashcardDailyState: mergedDailyState,
    notificationFeed: local.notificationFeed,
  };
}

export function mergeVocabLists(
  localList: VocabList,
  remoteList: VocabList,
): VocabList {
  const byId = new Map<string, VocabWord>();
  for (const w of remoteList.words) {
    byId.set(w.id, w);
  }
  for (const lw of localList.words) {
    const rw = byId.get(lw.id);
    if (!rw) {
      byId.set(lw.id, lw);
    } else {
      const localHasMore =
        lw.repetitions + lw.correctCount + lw.wrongCount >
        rw.repetitions + rw.correctCount + rw.wrongCount;
      const mergedWord = localHasMore ? lw : rw;
      byId.set(lw.id, {
        ...mergedWord,
        favorite: Boolean(lw.favorite || rw.favorite),
        personalNote: lw.personalNote || rw.personalNote,
      });
    }
  }

  const newer =
    localList.updatedAt > remoteList.updatedAt ? localList : remoteList;
  return {
    ...newer,
    words: Array.from(byId.values()),
    updatedAt: Math.max(localList.updatedAt, remoteList.updatedAt),
  };
}

export function profileSignature(
  progress: UserProgress,
  deletedListIds: string[],
): string {
  return JSON.stringify({
    xp: progress.xp,
    dailyXp: progress.dailyXp,
    dailyGoalXp: progress.dailyGoalXp,
    streakDays: progress.streakDays,
    streakFreezeEnabled: Boolean(progress.streakFreezeEnabled),
    lastStudyDate: progress.lastStudyDate,
    theme: progress.theme,
    soundEffectsEnabled: progress.soundEffectsEnabled,
    speakOnTokenClick: progress.speakOnTokenClick,
    readingDisplayMode: progress.readingDisplayMode,
    progressiveKanji: progress.progressiveKanji,
    completedLevels: progress.completedLevels,
    characterMastery: progress.characterMastery,
    workbookScores: progress.workbookScores ?? {},
    studyHistory: progress.studyHistory ?? [],
    flashcardLimits: sanitizeFlashcardLimits(progress.flashcardLimits),
    flashcardDailyState: progress.flashcardDailyState ?? null,
    totalExercisesCompleted: progress.totalExercisesCompleted,
    activeListId: progress.activeListId,
    notifications: progress.notifications,
    deletedListIds,
  });
}
