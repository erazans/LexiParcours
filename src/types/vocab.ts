export type ExerciseType =
  | 'reading'
  | 'writing'
  | 'sentence'
  | 'listening'
  | 'speaking'
  | 'pairs'
  | 'visual-speaking';

export type ReadingDisplayMode =
  | 'romaji-all'
  | 'romaji-kanji'
  | 'furigana-kanji'
  | 'none';

export type ThemeMode = 'light' | 'dark';

export interface LanguageOption {
  code: string; // BCP-47 e.g. 'ja-JP'
  shortCode: string; // e.g. 'JA'
  label: string; // French label e.g. 'Japonais'
  specialChars: string[];
}

export interface VocabWord {
  id: string;
  term: string; // e.g. '食べる' or 'おはよう'
  reading?: string; // Kana reading e.g. 'たべる'
  romaji?: string; // Rōmaji reading e.g. 'taberu'
  translation: string; // French translation
  phonetic?: string; // Optional display reading
  exampleSentence?: string;
  exampleReading?: string;
  exampleTokens?: string[]; // Explicit tokens for Japanese sentence construction
  exampleTranslation?: string;
  category?: string;
  /** Marked as favorite / starred by the user (4B) */
  favorite?: boolean;
  /** Personal mnemonic note or tip attached to the card (23) */
  personalNote?: string;
  /** Set dynamically when a word is projected inside a merged VocabListGroup */
  sourceListId?: string;
  // SM-2 Spaced Repetition fields
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: number; // epoch ms
  correctCount: number;
  wrongCount: number;
  mastery: number; // 0..100
  /** True when the word has an unresolved error pending in Learning Path error review */
  needsErrorReview?: boolean;
}

export interface VocabList {
  id: string;
  name: string;
  description: string;
  sourceLang: string; // 'fr-FR'
  targetLang: string; // 'ja-JP'
  words: VocabWord[];
  createdAt: number;
  updatedAt: number;
  /** True when synthesized from a VocabListGroup */
  isGroup?: boolean;
  groupListIds?: string[];
}

export interface VocabListGroup {
  id: string;
  name: string;
  listIds: string[];
  createdAt: number;
}

export interface LevelCompletion {
  stars: number; // 0..3
  bestScore: number; // 0..100
  completions: number;
}

export interface LevelUnit {
  id: string;
  listId: string;
  index: number;
  title: string;
  subtitle: string;
  words: VocabWord[];
  isBoss: boolean;
  stars: number;
  bestScore: number;
  completed: boolean;
  unlocked: boolean;
  masteryPercent: number;
}

export interface PairItem {
  wordId: string;
  jpDisplay: string;
  reading?: string;
  romaji?: string;
  audioText: string;
  translation: string;
}

export interface ExerciseItem {
  id: string;
  type: ExerciseType;
  word: VocabWord;
  instruction: string;
  prompt: string;
  promptReading?: string;
  promptRomaji?: string;
  promptPhonetic?: string;
  promptSubtext?: string;
  promptExampleSentence?: string;
  isKanaReplaced?: boolean;
  targetScript?: 'hiragana' | 'katakana';
  targetAnswer: string;
  acceptedAnswers: string[];
  options?: string[];
  sentenceTokens?: string[];
  correctTokenOrder?: string[];
  pairs?: PairItem[];
  audioText: string;
  audioLang: string;
  hint?: string;
  explanation?: string;
  isDictation?: boolean;
}

export type ScriptCategory = 'hiragana' | 'katakana' | 'kanji';

export interface CharacterItem {
  id: string;
  char: string;
  category: ScriptCategory;
  group: string; // e.g. 'Voyelles (あ行)', 'Nombres & Temps'
  romaji: string;
  meaning?: string; // French meaning for Kanji
  onyomi?: string; // e.g. 'ニチ・ジツ (nichi)'
  kunyomi?: string; // e.g. 'ひ・か (hi)'
  jlpt?: string; // e.g. 'JLPT N5'
  grade?: string; // e.g. 'Kyōiku 1re année'
  strokes: number;
  mnemonic: string;
  examples?: {word: string; reading: string; meaning: string}[];
  /** Optional guided SVG stroke paths in a 0..100 coordinate space */
  strokePaths?: string[];
}

export interface CharacterMastery {
  score: number; // 0..100
  tracedCount: number;
  quizCorrect: number;
  quizWrong: number;
  lastPracticedAt: number;
}

export interface NotificationSettings {
  enabled: boolean;
  dailyReminderTime: string; // HH:mm
  remindStreak: boolean;
  remindFlashcards: boolean;
  lastNotifiedDate: string | null; // YYYY-MM-DD
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
  kind: 'reminder' | 'milestone' | 'flashcard';
}

export type FlashcardStudyOrder = 'reviews-first' | 'new-first';

export interface FlashcardLimitsSettings {
  /** Max new cards introduced per day per deck (0..100, default 10) */
  newCardsPerDay: number;
  /** Max review cards per day per deck (0 = unlimited, default 50) */
  reviewsPerDay: number;
  /** Study order inside today's Anki queue */
  studyOrder: FlashcardStudyOrder;
}

export interface FlashcardDailyDeckUsage {
  /** IDs of new cards first introduced today in this deck */
  newSeenIds: string[];
  /** IDs of review cards reviewed today in this deck */
  reviewSeenIds: string[];
  /** IDs of cards currently in today's learning/relearning ("À revoir") queue */
  learningIds: string[];
  /** Temporary today-only extra new card slots added via custom study */
  extraNewQuota?: number;
  /** Temporary today-only extra review card slots added via custom study */
  extraReviewQuota?: number;
}

export interface FlashcardDailyState {
  date: string; // YYYY-MM-DD
  byDeck: Record<string, FlashcardDailyDeckUsage>;
}

export interface UserProgress {
  xp: number;
  dailyXp: number;
  dailyGoalXp: number;
  streakDays: number;
  lastStudyDate: string | null; // YYYY-MM-DD
  theme: ThemeMode;
  soundEffectsEnabled: boolean;
  speakOnTokenClick: boolean;
  readingDisplayMode: ReadingDisplayMode;
  progressiveKanji: boolean;
  completedLevels: Record<string, LevelCompletion>;
  characterMastery: Record<string, CharacterMastery>;
  totalExercisesCompleted: number;
  activeListId: string;
  notifications: NotificationSettings;
  notificationFeed: AppNotification[];
  speechRate?: 'normal' | 'slow';
  studyHistory?: string[]; // Array of YYYY-MM-DD study dates
  workbookScores?: Record<string, {correct: number; total: number; updatedAt: number}>;
  streakFreezeEnabled?: boolean;
  flashcardLimits?: FlashcardLimitsSettings;
  flashcardDailyState?: FlashcardDailyState;
}

export type ActiveTab =
  | 'learn'
  | 'kana-kanji'
  | 'grammar'
  | 'exercises'
  | 'flashcards'
  | 'lists'
  | 'settings';
