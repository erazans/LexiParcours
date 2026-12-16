import {VocabWord} from '../types/vocab';

export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy';

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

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
