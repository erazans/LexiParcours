import {
  FlashcardDailyDeckUsage,
  FlashcardDailyState,
  FlashcardLimitsSettings,
  VocabWord,
} from '../types/vocab';

export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy';
export type AnkiCardRole = 'new' | 'learning' | 'review';

export const DEFAULT_FLASHCARD_LIMITS: FlashcardLimitsSettings = {
  newCardsPerDay: 10,
  reviewsPerDay: 50,
  studyOrder: 'reviews-first',
};

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export function isNewWord(word: VocabWord): boolean {
  return (
    word.repetitions === 0 && word.correctCount === 0 && word.wrongCount === 0
  );
}

export function sanitizeFlashcardLimits(
  raw?: Partial<FlashcardLimitsSettings> | null,
): FlashcardLimitsSettings {
  const newRaw = Number(raw?.newCardsPerDay);
  const revRaw = Number(raw?.reviewsPerDay);
  const newCardsPerDay = Number.isFinite(newRaw)
    ? Math.max(0, Math.min(200, Math.round(newRaw)))
    : DEFAULT_FLASHCARD_LIMITS.newCardsPerDay;
  const reviewsPerDay = Number.isFinite(revRaw)
    ? Math.max(0, Math.min(1000, Math.round(revRaw)))
    : DEFAULT_FLASHCARD_LIMITS.reviewsPerDay;
  const studyOrder =
    raw?.studyOrder === 'new-first' ? 'new-first' : 'reviews-first';
  return {newCardsPerDay, reviewsPerDay, studyOrder};
}

export function getEmptyDeckUsage(): FlashcardDailyDeckUsage {
  return {
    newSeenIds: [],
    reviewSeenIds: [],
    learningIds: [],
    extraNewQuota: 0,
    extraReviewQuota: 0,
  };
}

export function getTodayDeckUsage(
  dailyState: FlashcardDailyState | undefined,
  deckId: string,
  todayDateKey: string,
): FlashcardDailyDeckUsage {
  if (!dailyState || dailyState.date !== todayDateKey) {
    return getEmptyDeckUsage();
  }
  const existing = dailyState.byDeck?.[deckId];
  if (!existing) return getEmptyDeckUsage();
  return {
    newSeenIds: Array.isArray(existing.newSeenIds) ? existing.newSeenIds : [],
    reviewSeenIds: Array.isArray(existing.reviewSeenIds)
      ? existing.reviewSeenIds
      : [],
    learningIds: Array.isArray(existing.learningIds)
      ? existing.learningIds
      : [],
    extraNewQuota: Math.max(0, Number(existing.extraNewQuota ?? 0) || 0),
    extraReviewQuota: Math.max(0, Number(existing.extraReviewQuota ?? 0) || 0),
  };
}

export function recordDeckCardStudy(
  dailyState: FlashcardDailyState | undefined,
  deckId: string,
  wordId: string,
  wasNewBeforeRating: boolean,
  rating: FlashcardRating,
  todayDateKey: string,
): FlashcardDailyState {
  const baseByDeck =
    dailyState && dailyState.date === todayDateKey
      ? {...dailyState.byDeck}
      : {};
  const prev = getTodayDeckUsage(dailyState, deckId, todayDateKey);

  const newSeenSet = new Set(prev.newSeenIds);
  const reviewSeenSet = new Set(prev.reviewSeenIds);
  const learningSet = new Set(prev.learningIds);

  if (wasNewBeforeRating) {
    newSeenSet.add(wordId);
  } else if (!newSeenSet.has(wordId) && !learningSet.has(wordId)) {
    // Only consume a daily review slot if this card was not already introduced or in learning today
    reviewSeenSet.add(wordId);
  }

  if (rating === 'again') {
    learningSet.add(wordId);
  } else {
    learningSet.delete(wordId);
  }

  baseByDeck[deckId] = {
    newSeenIds: Array.from(newSeenSet).slice(-500),
    reviewSeenIds: Array.from(reviewSeenSet).slice(-1000),
    learningIds: Array.from(learningSet).slice(-300),
    extraNewQuota: prev.extraNewQuota ?? 0,
    extraReviewQuota: prev.extraReviewQuota ?? 0,
  };

  return {
    date: todayDateKey,
    byDeck: baseByDeck,
  };
}

export interface AnkiDailyQueueResult {
  /** Ordered cards to study right now (capped by today's Anki limits) */
  queue: VocabWord[];
  /** Red queue: cards in short-term learning/relearning today (never capped) */
  learningCards: VocabWord[];
  /** Green queue: due review cards available within today's review cap */
  dueReviewCards: VocabWord[];
  /** Blue queue: new cards available within today's new-card cap */
  newCards: VocabWord[];
  /** Total unseen new cards in deck (even beyond today's limit) */
  totalWaitingNew: number;
  /** Total due review cards in deck (excluding learning, even beyond today's limit) */
  totalWaitingReviews: number;
  /** Unseen new cards held back for tomorrow because daily new cap was reached */
  hiddenNewByLimit: number;
  /** Due reviews held back for tomorrow because daily review cap was reached */
  hiddenReviewsByLimit: number;
  /** Effective daily new-card quota including today's custom bonus */
  effectiveNewLimit: number;
  /** Effective daily review quota including today's custom bonus (Infinity when unlimited) */
  effectiveReviewLimit: number;
  /** Number of unique new cards already introduced today in this deck */
  newDoneToday: number;
  /** Number of unique review cards already studied today in this deck */
  reviewDoneToday: number;
  /** Remaining new-card slots today */
  remainingNewSlots: number;
  /** Remaining review-card slots today (Infinity when unlimited) */
  remainingReviewSlots: number;
  /** Anki status badge per card id in today's queue */
  cardRoleById: Record<string, AnkiCardRole>;
}

export function buildAnkiDailyQueue(
  words: VocabWord[],
  usage: FlashcardDailyDeckUsage,
  rawLimits: FlashcardLimitsSettings,
  now = Date.now(),
  againQueueOrder: Record<string, number> = {},
): AnkiDailyQueueResult {
  const limits = sanitizeFlashcardLimits(rawLimits);
  const learningSet = new Set(usage.learningIds);
  for (const id of Object.keys(againQueueOrder)) {
    learningSet.add(id);
  }

  const effectiveNewLimit =
    limits.newCardsPerDay + Math.max(0, usage.extraNewQuota ?? 0);
  const effectiveReviewLimit =
    limits.reviewsPerDay === 0
      ? Number.POSITIVE_INFINITY
      : limits.reviewsPerDay + Math.max(0, usage.extraReviewQuota ?? 0);

  const newDoneToday = usage.newSeenIds.length;
  const reviewDoneToday = usage.reviewSeenIds.length;

  const remainingNewSlots = Math.max(0, effectiveNewLimit - newDoneToday);
  const remainingReviewSlots = Number.isFinite(effectiveReviewLimit)
    ? Math.max(0, effectiveReviewLimit - reviewDoneToday)
    : Number.POSITIVE_INFINITY;

  const allLearning: VocabWord[] = [];
  const allDueReviews: VocabWord[] = [];
  const allNew: VocabWord[] = [];

  for (const w of words) {
    if (learningSet.has(w.id)) {
      allLearning.push(w);
    } else if (isNewWord(w)) {
      allNew.push(w);
    } else if (isWordDue(w, now)) {
      allDueReviews.push(w);
    }
  }

  // Sort reviews by most overdue first (classic Anki priority)
  allDueReviews.sort((a, b) => a.nextReviewAt - b.nextReviewAt);

  // Cap reviews & new cards by remaining daily slots (learning cards are NEVER capped)
  const dueReviewCards = Number.isFinite(remainingReviewSlots)
    ? allDueReviews.slice(0, remainingReviewSlots)
    : allDueReviews;
  const newCards = allNew.slice(0, remainingNewSlots);

  // Separate learning cards that were just clicked "again" in this session (go to back)
  // vs persisted learning cards from earlier today (ready immediately at front)
  const readyLearning = allLearning.filter(
    (w) => againQueueOrder[w.id] === undefined,
  );
  const deferredLearning = allLearning
    .filter((w) => againQueueOrder[w.id] !== undefined)
    .sort((a, b) => (againQueueOrder[a.id] ?? 0) - (againQueueOrder[b.id] ?? 0));

  const primaryCards =
    limits.studyOrder === 'new-first'
      ? [...newCards, ...dueReviewCards]
      : [...dueReviewCards, ...newCards];

  const queue = [...readyLearning, ...primaryCards, ...deferredLearning];

  const cardRoleById: Record<string, AnkiCardRole> = {};
  for (const w of allLearning) cardRoleById[w.id] = 'learning';
  for (const w of dueReviewCards) cardRoleById[w.id] = 'review';
  for (const w of newCards) cardRoleById[w.id] = 'new';

  return {
    queue,
    learningCards: allLearning,
    dueReviewCards,
    newCards,
    totalWaitingNew: allNew.length,
    totalWaitingReviews: allDueReviews.length,
    hiddenNewByLimit: Math.max(0, allNew.length - newCards.length),
    hiddenReviewsByLimit: Math.max(0, allDueReviews.length - dueReviewCards.length),
    effectiveNewLimit,
    effectiveReviewLimit,
    newDoneToday,
    reviewDoneToday,
    remainingNewSlots,
    remainingReviewSlots,
    cardRoleById,
  };
}

export function rateFlashcard(
  word: VocabWord,
  rating: FlashcardRating,
  now = Date.now(),
): VocabWord {
  let {easeFactor, intervalDays, repetitions, correctCount, wrongCount, mastery} =
    word;

  if (rating === 'again') {
    repetitions = 0;
    intervalDays = 0;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
    wrongCount += 1;
    mastery = Math.max(0, mastery - 18);
    return {
      ...word,
      easeFactor,
      intervalDays,
      repetitions,
      correctCount,
      wrongCount,
      mastery,
      needsErrorReview: true,
      nextReviewAt: now + 2 * MINUTE_MS,
    };
  }

  if (rating === 'hard') {
    repetitions = Math.max(1, repetitions);
    intervalDays = intervalDays === 0 ? 1 : Math.max(1, Math.round(intervalDays * 1.2));
    easeFactor = Math.max(1.3, easeFactor - 0.15);
    correctCount += 1;
    mastery = Math.min(100, mastery + 10);
  } else if (rating === 'good') {
    repetitions += 1;
    if (repetitions === 1) intervalDays = 1;
    else if (repetitions === 2) intervalDays = 3;
    else intervalDays = Math.round(intervalDays * easeFactor);
    correctCount += 1;
    mastery = Math.min(100, mastery + 18);
  } else {
    // easy
    repetitions += 1;
    if (repetitions === 1) intervalDays = 4;
    else intervalDays = Math.round(Math.max(3, intervalDays) * easeFactor * 1.3);
    easeFactor = Math.min(3.0, easeFactor + 0.15);
    correctCount += 1;
    mastery = Math.min(100, mastery + 26);
  }

  return {
    ...word,
    easeFactor,
    intervalDays,
    repetitions,
    correctCount,
    wrongCount,
    mastery,
    needsErrorReview: rating === 'hard' ? word.needsErrorReview : false,
    nextReviewAt: now + intervalDays * DAY_MS,
  };
}

export function updateWordFromExercise(
  word: VocabWord,
  isCorrect: boolean,
  now = Date.now(),
  options?: {isRetry?: boolean},
): VocabWord {
  if (isCorrect) {
    const mastery = Math.min(100, word.mastery + 16);
    const nextInterval =
      word.intervalDays === 0 ? 1 : Math.min(30, Math.round(word.intervalDays * 1.5));
    return {
      ...word,
      correctCount: word.correctCount + 1,
      repetitions: word.repetitions + 1,
      intervalDays: nextInterval,
      mastery,
      needsErrorReview: options?.isRetry ? word.needsErrorReview : false,
      nextReviewAt: now + nextInterval * DAY_MS,
    };
  }

  return {
    ...word,
    wrongCount: word.wrongCount + 1,
    repetitions: 0,
    intervalDays: 0,
    mastery: Math.max(0, word.mastery - 12),
    needsErrorReview: true,
    nextReviewAt: now,
  };
}

export function getNextIntervalLabel(
  word: VocabWord,
  rating: FlashcardRating,
): string {
  if (rating === 'again') return '2 min';
  const simulated = rateFlashcard(word, rating);
  if (simulated.intervalDays <= 1) return '1 j';
  return `${simulated.intervalDays} j`;
}

export function isWordDue(word: VocabWord, now = Date.now()): boolean {
  return word.nextReviewAt <= now;
}
