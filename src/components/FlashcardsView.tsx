import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Eye,
  Image as ImageIcon,
  Layers,
  Link2,
  Pencil,
  Play,
  Plus,
  RotateCw,
  Shuffle,
  SlidersHorizontal,
  Star,
  StickyNote,
  Turtle,
  Volume2,
} from 'lucide-react';
import {getLanguageOption} from '../data/starterLists';
import {CustomSelect} from './CustomSelect';
import {
  CharacterMastery,
  ExerciseType,
  FlashcardDailyState,
  FlashcardLimitsSettings,
  FlashcardStudyOrder,
  ReadingDisplayMode,
  VocabList,
  VocabWord,
} from '../types/vocab';
import {getProgressiveWordTerm} from '../utils/japaneseScript';
import {playFeedbackSound, speakText} from '../utils/speech';
import {
  buildAnkiDailyQueue,
  FlashcardRating,
  getNextIntervalLabel,
  getTodayDeckUsage,
  isNewWord,
  rateFlashcard,
  sanitizeFlashcardLimits,
} from '../utils/srs';
import {
  JapaneseSentenceDisplay,
  JapaneseTermDisplay,
  VocabIllustration,
} from './JapaneseTermDisplay';

interface FlashcardsViewProps {
  allDecks: VocabList[];
  activeList: VocabList | null;
  soundEnabled: boolean;
  readingDisplayMode: ReadingDisplayMode;
  characterMastery: Record<string, CharacterMastery>;
  progressiveKanji: boolean;
  studyHistory?: string[];
  lastStudyDate?: string | null;
  flashcardLimits?: FlashcardLimitsSettings;
  flashcardDailyState?: FlashcardDailyState;
  onSelectList: (listId: string) => void;
  onRateCard: (
    listId: string,
    wordId: string,
    rating: FlashcardRating,
    activeDeckId?: string,
  ) => void;
  onUpdateFlashcardLimits?: (patch: Partial<FlashcardLimitsSettings>) => void;
  onAddDailyBonus?: (
    deckId: string,
    kind: 'new' | 'review',
    amount: number,
  ) => void;
  onToggleFavorite?: (listId: string, wordId: string) => void;
  onUpdateWordNote?: (listId: string, wordId: string, note: string) => void;
  onStartFlashcardDrill: (
    words: VocabWord[],
    mode: 'mixed' | ExerciseType,
  ) => void;
  onOpenLists: () => void;
}

type CardFilter = 'due' | 'new' | 'hard' | 'favorites' | 'mastered' | 'all';
type CardDirection = 'jp-fr' | 'fr-jp' | 'audio' | 'random-written' | 'random';

const NEW_LIMIT_PRESETS = [5, 10, 15, 20, 30];
const REVIEW_LIMIT_PRESETS = [20, 50, 100, 200, 0]; // 0 = unlimited

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  allDecks,
  activeList,
  soundEnabled,
  readingDisplayMode,
  characterMastery,
  progressiveKanji,
  studyHistory = [],
  lastStudyDate = null,
  flashcardLimits,
  flashcardDailyState,
  onSelectList,
  onRateCard,
  onUpdateFlashcardLimits,
  onAddDailyBonus,
  onToggleFavorite,
  onUpdateWordNote,
  onStartFlashcardDrill,
  onOpenLists,
}) => {
  const [filter, setFilter] = useState<CardFilter>('due');
  const [showAnkiOptions, setShowAnkiOptions] = useState(false);
  const [cardDirection, setCardDirection] = useState<CardDirection>('jp-fr');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showContextHint, setShowContextHint] = useState(false);
  const [reviewedInSession, setReviewedInSession] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [swipeDeltaX, setSwipeDeltaX] = useState<number>(0);
  const [editingNoteCardId, setEditingNoteCardId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [againQueueOrder, setAgainQueueOrder] = useState<Record<string, number>>({});

  const limits = useMemo(
    () => sanitizeFlashcardLimits(flashcardLimits),
    [flashcardLimits],
  );

  const todayDateKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, [reviewedInSession, activeList?.id, flashcardDailyState?.date]);

  const todayDeckUsage = useMemo(() => {
    if (!activeList) {
      return getTodayDeckUsage(undefined, '', todayDateKey);
    }
    return getTodayDeckUsage(flashcardDailyState, activeList.id, todayDateKey);
  }, [flashcardDailyState, activeList, todayDateKey]);

  const ankiQueue = useMemo(() => {
    if (!activeList) {
      return buildAnkiDailyQueue([], todayDeckUsage, limits, Date.now(), {});
    }
    return buildAnkiDailyQueue(
      activeList.words,
      todayDeckUsage,
      limits,
      Date.now(),
      againQueueOrder,
    );
  }, [activeList, todayDeckUsage, limits, againQueueOrder]);

  const deck = useMemo(() => {
    if (!activeList) return [];
    if (filter === 'due') {
      return ankiQueue.queue;
    }
    if (filter === 'new') {
      return ankiQueue.newCards;
    }
    if (filter === 'hard') {
      return activeList.words.filter(
        (w) => w.mastery < 50 || w.wrongCount > 0,
      );
    }
    if (filter === 'favorites') {
      return activeList.words.filter((w) => Boolean(w.favorite));
    }
    if (filter === 'mastered') {
      return activeList.words.filter((w) => w.mastery >= 75);
    }
    return activeList.words;
  }, [activeList, filter, ankiQueue]);

  const currentCard = deck[cardIndex] ?? deck[0] ?? null;

  const effectiveDirection = useMemo<'jp-fr' | 'fr-jp' | 'audio'>(() => {
    if (cardDirection !== 'random' && cardDirection !== 'random-written') {
      return cardDirection;
    }
    if (!currentCard) return 'jp-fr';
    let hash = reviewedInSession * 17;
    for (let i = 0; i < currentCard.id.length; i++) {
      hash = (hash * 31 + currentCard.id.charCodeAt(i)) % 997;
    }
    if (cardDirection === 'random-written') {
      const writtenModes: ('jp-fr' | 'fr-jp')[] = ['jp-fr', 'fr-jp'];
      return writtenModes[Math.abs(hash) % writtenModes.length];
    }
    const modes: ('jp-fr' | 'fr-jp' | 'audio')[] = ['jp-fr', 'fr-jp', 'audio'];
    return modes[Math.abs(hash) % modes.length];
  }, [cardDirection, currentCard, reviewedInSession]);

  useEffect(() => {
    setCardIndex(0);
    setFlipped(false);
    setShowContextHint(false);
    setSwipeDeltaX(0);
    setAgainQueueOrder({});
  }, [filter, activeList?.id]);

  const handleSpeak = useCallback(
    (rate = 0.95, customText?: string) => {
      if (!currentCard || !activeList) return;
      speakText(
        customText ?? (currentCard.reading || currentCard.term),
        activeList.targetLang,
        {rate},
      );
    },
    [currentCard, activeList],
  );

  // Auto-speak when entering an audio-only front face
  useEffect(() => {
    if (!flipped && effectiveDirection === 'audio' && currentCard && activeList) {
      speakText(
        currentCard.reading || currentCard.term,
        activeList.targetLang,
        {rate: 0.92},
      );
    }
  }, [flipped, effectiveDirection, currentCard, activeList]);

  const handleRate = useCallback(
    (rating: FlashcardRating) => {
      if (!currentCard || !activeList) return;
      playFeedbackSound(rating === 'again' ? 'wrong' : 'correct', soundEnabled);
      const nextCardState = rateFlashcard(currentCard, rating);
      onRateCard(
        currentCard.sourceListId ?? activeList.id,
        currentCard.id,
        rating,
        activeList.id,
      );
      setReviewedInSession((c) => c + 1);
      setFlipped(false);
      setShowContextHint(false);

      if (filter === 'due' || filter === 'new') {
        if (rating === 'again') {
          setAgainQueueOrder((prev) => ({
            ...prev,
            [currentCard.id]: Date.now(),
          }));
        } else {
          setAgainQueueOrder((prev) => {
            if (prev[currentCard.id] === undefined) return prev;
            const copy = {...prev};
            delete copy[currentCard.id];
            return copy;
          });
        }
        // In Anki progressive queue, graduated cards leave the front and "again" cards move to the back
        setCardIndex(0);
        return;
      }

      const staysInFilter =
        filter === 'all' ||
        filter === 'favorites' ||
        (filter === 'hard' &&
          (nextCardState.mastery < 50 || nextCardState.wrongCount > 0)) ||
        (filter === 'mastered' && nextCardState.mastery >= 75);

      if (staysInFilter) {
        setCardIndex((prev) => (prev + 1 < deck.length ? prev + 1 : 0));
      } else {
        const nextLen = Math.max(0, deck.length - 1);
        setCardIndex((prev) => (prev < nextLen ? prev : 0));
      }
    },
    [currentCard, activeList, soundEnabled, onRateCard, filter, deck.length],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (!currentCard) return;
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key.toLowerCase() === 'a') {
        handleSpeak(0.95);
      } else if (flipped) {
        if (e.key === '1' || e.key === 'ArrowLeft') handleRate('again');
        if (e.key === '2' || e.key === 'ArrowDown') handleRate('hard');
        if (e.key === '3' || e.key === 'ArrowUp') handleRate('good');
        if (e.key === '4' || e.key === 'ArrowRight') handleRate('easy');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, flipped, handleRate, handleSpeak]);

  if (!activeList || activeList.words.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
          Aucune carte mémo disponible
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Importez ou créez une liste de vocabulaire pour commencer la révision espacée.
        </p>
        <div className="mt-5">
          <button
            type="button"
            onClick={onOpenLists}
            className="min-h-[44px] rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            Ouvrir mes listes
          </button>
        </div>
      </div>
    );
  }

  const langOption = getLanguageOption(activeList.targetLang);
  const counts = {
    due: ankiQueue.queue.length,
    newWords: ankiQueue.newCards.length,
    totalNewAll: activeList.words.filter((w) => isNewWord(w)).length,
    hard: activeList.words.filter(
      (w) => w.mastery < 50 || w.wrongCount > 0,
    ).length,
    favorites: activeList.words.filter((w) => Boolean(w.favorite)).length,
    mastered: activeList.words.filter((w) => w.mastery >= 75).length,
    all: activeList.words.length,
  };

  const inProgressCount = Math.max(
    0,
    counts.all - counts.totalNewAll - counts.mastered,
  );
  const newPct = Math.round((counts.totalNewAll / Math.max(1, counts.all)) * 100);
  const inProgPct = Math.round(
    (inProgressCount / Math.max(1, counts.all)) * 100,
  );
  const masteredPct = Math.max(0, 100 - newPct - inProgPct);

  // 14-day study consistency strip
  const last14Days = useMemo(() => {
    const historySet = new Set(studyHistory);
    if (lastStudyDate) historySet.add(lastStudyDate);
    if (reviewedInSession > 0) {
      historySet.add(todayDateKey);
    }
    const days: {dateKey: string; shortLabel: string; active: boolean}[] = [];
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400000);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const dayNum = dt.getDate();
      days.push({
        dateKey: key,
        shortLabel: String(dayNum),
        active: historySet.has(key),
      });
    }
    return days;
  }, [studyHistory, lastStudyDate, reviewedInSession, todayDateKey]);

  const tabs: {id: CardFilter; label: string; count: number}[] = [
    {id: 'due', label: 'Aujourd’hui', count: counts.due},
    {id: 'new', label: 'Nouvelles', count: counts.newWords},
    {id: 'hard', label: 'Difficiles', count: counts.hard},
    {id: 'favorites', label: 'Favoris ⭐', count: counts.favorites},
    {id: 'mastered', label: 'Maîtrisées', count: counts.mastered},
    {id: 'all', label: 'Toutes', count: counts.all},
  ];

  const drillWords = deck.length > 0 ? deck : activeList.words;
  const progCard = currentCard
    ? getProgressiveWordTerm(currentCard, {
        levelIndex: 3,
        characterMastery,
        progressiveKanji,
      })
    : null;

  const extraSentenceMap =
    currentCard && currentCard.reading
      ? {[currentCard.term]: currentCard.reading}
      : undefined;

  const standardLists = allDecks.filter((d) => !d.isGroup);
  const mergedGroups = allDecks.filter((d) => d.isGroup);

  return (
    <div className="space-y-6">
      {/* Header, Direct List/Group Switcher, Filters & Aligned Duolingo Drills */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Répétition espacée SM-2 · {langOption.label}
              {activeList.isGroup ? ' · Groupe fusionné' : ''} · Révisées :{' '}
              <span className="font-mono tabular-nums">{reviewedInSession}</span>
            </div>
            <h1 className="mt-1 truncate font-display text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
              Cartes mémo
            </h1>
          </div>

          {/* Direct list/group switcher inside Flashcards */}
          <div className="w-full sm:w-auto sm:min-w-[240px] sm:max-w-[300px]">
            <label htmlFor="flashcard-deck-select" className="sr-only">
              Changer de liste ou de groupe
            </label>
            <CustomSelect
              id="flashcard-deck-select"
              ariaLabel="Changer de liste ou de groupe"
              value={activeList.id}
              onChange={(nextId) => onSelectList(nextId)}
              groups={[
                {
                  label: 'Listes individuelles',
                  options: standardLists.map((l) => ({
                    value: l.id,
                    label: `${l.name} (${l.words.length})`,
                  })),
                },
                ...(mergedGroups.length > 0
                  ? [
                      {
                        label: 'Groupes fusionnés',
                        options: mergedGroups.map((g) => ({
                          value: g.id,
                          label: `Groupe : ${g.name} (${g.words.length})`,
                        })),
                      },
                    ]
                  : []),
              ]}
            />
          </div>
        </div>

        {/* Visual Mastery Distribution Bar & 14-day Study Consistency Strip */}
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 lg:grid-cols-12 lg:items-center dark:border-slate-800 dark:bg-slate-800/40">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Répartition de maîtrise ({counts.all} mots)
              </span>
              <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
                  Nouv. {counts.totalNewAll}
                </span>
                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  En cours {inProgressCount}
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Maîtrisés {counts.mastered}
                </span>
              </div>
            </div>
            <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              {counts.mastered > 0 && (
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{width: `${masteredPct}%`}}
                />
              )}
              {inProgressCount > 0 && (
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{width: `${inProgPct}%`}}
                />
              )}
              {counts.totalNewAll > 0 && (
                <div
                  className="h-full bg-slate-300 transition-all dark:bg-slate-600"
                  style={{width: `${newPct}%`}}
                />
              )}
            </div>
          </div>

          <div className="border-t border-slate-200/70 pt-2.5 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4 dark:border-slate-700">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span>Régularité (14 derniers jours)</span>
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {last14Days.filter((d) => d.active).length}/14 j
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-14 gap-1">
              {last14Days.map((d) => (
                <div
                  key={d.dateKey}
                  title={`${d.dateKey} : ${d.active ? 'Session effectuée' : 'Repos'}`}
                  className={`flex h-6 items-center justify-center rounded-md font-mono text-[10px] font-semibold tabular-nums ${
                    d.active
                      ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                      : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-500'
                  }`}
                >
                  {d.shortLabel}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Anki / AnkiDroid Daily Quota Strip (Blue: New · Red: Learning · Green: Reviews) */}
        <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500 shrink-0" />
                <div className="text-xs">
                  <span className="font-mono text-sm font-bold text-sky-700 tabular-nums dark:text-sky-400">
                    {ankiQueue.newCards.length}
                  </span>{' '}
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    nouvelles
                  </span>
                  <span className="ml-1 font-mono text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                    ({ankiQueue.newDoneToday}/{ankiQueue.effectiveNewLimit})
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 shrink-0" />
                <div className="text-xs">
                  <span className="font-mono text-sm font-bold text-rose-700 tabular-nums dark:text-rose-400">
                    {ankiQueue.learningCards.length}
                  </span>{' '}
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    à revoir
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" />
                <div className="text-xs">
                  <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                    {ankiQueue.dueReviewCards.length}
                  </span>{' '}
                  <span className="font-medium text-slate-600 dark:text-slate-300">
                    à réviser
                  </span>
                  <span className="ml-1 font-mono text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                    (
                    {Number.isFinite(ankiQueue.effectiveReviewLimit)
                      ? `${ankiQueue.reviewDoneToday}/${ankiQueue.effectiveReviewLimit}`
                      : `${ankiQueue.reviewDoneToday}/∞`}
                    )
                  </span>
                </div>
              </div>
            </div>

            {onUpdateFlashcardLimits && (
              <button
                type="button"
                onClick={() => setShowAnkiOptions((v) => !v)}
                aria-expanded={showAnkiOptions}
                className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  showAnkiOptions
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-emerald-600'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Limites Anki ({limits.newCardsPerDay} nouv. ·{' '}
                  {limits.reviewsPerDay === 0 ? '∞' : limits.reviewsPerDay} rév.)
                </span>
              </button>
            )}
          </div>

          {/* Collapsible AnkiDroid-style Deck Limits Panel */}
          {showAnkiOptions && onUpdateFlashcardLimits && (
            <div className="mt-3.5 space-y-3.5 border-t border-slate-200/80 pt-3.5 dark:border-slate-700">
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span>Nouvelles cartes / jour</span>
                    <span className="font-mono text-sky-700 tabular-nums dark:text-sky-400">
                      {limits.newCardsPerDay} / jour
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {NEW_LIMIT_PRESETS.map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          onUpdateFlashcardLimits({newCardsPerDay: val})
                        }
                        className={`min-h-[34px] rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition-colors ${
                          limits.newCardsPerDay === val
                            ? 'bg-sky-600 text-white shadow-2xs'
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
                      aria-label="Nombre personnalisé de nouvelles cartes par jour"
                      value={limits.newCardsPerDay}
                      onChange={(e) => {
                        const n = Number.parseInt(e.target.value, 10);
                        if (Number.isFinite(n)) {
                          onUpdateFlashcardLimits({
                            newCardsPerDay: Math.max(0, Math.min(200, n)),
                          });
                        }
                      }}
                      className="h-[34px] w-16 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs font-semibold text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <span>Révisions max / jour</span>
                    <span className="font-mono text-emerald-700 tabular-nums dark:text-emerald-400">
                      {limits.reviewsPerDay === 0
                        ? 'Illimité'
                        : `${limits.reviewsPerDay} / jour`}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {REVIEW_LIMIT_PRESETS.map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          onUpdateFlashcardLimits({reviewsPerDay: val})
                        }
                        className={`min-h-[34px] rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition-colors ${
                          limits.reviewsPerDay === val
                            ? 'bg-emerald-600 text-white shadow-2xs'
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
                      aria-label="Nombre personnalisé de révisions maximum par jour (0 pour illimité)"
                      value={limits.reviewsPerDay}
                      onChange={(e) => {
                        const n = Number.parseInt(e.target.value, 10);
                        if (Number.isFinite(n)) {
                          onUpdateFlashcardLimits({
                            reviewsPerDay: Math.max(0, Math.min(1000, n)),
                          });
                        }
                      }}
                      className="h-[34px] w-16 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Ordre d’étude :
                  </span>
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
                        onUpdateFlashcardLimits({studyOrder: opt.id})
                      }
                      className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                        limits.studyOrder === opt.id
                          ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                          : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Les cartes notées « À revoir » restent toujours dans la session jusqu’à validation.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Filter tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1.5 dark:bg-slate-800">
          {tabs.map((t) => {
            const active = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`min-h-[38px] flex-1 basis-auto rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {t.label} ({t.count})
              </button>
            );
          })}
        </div>

        {/* 4A. Card Direction Selector (Japonais -> Français, Français -> Japonais, Audio -> Sens, Aléatoire) */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Sens des cartes :</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {id: 'jp-fr' as CardDirection, label: 'Japonais → Français'},
                {id: 'fr-jp' as CardDirection, label: 'Français → Japonais'},
                {id: 'audio' as CardDirection, label: 'Audio seul → Sens'},
                {id: 'random-written' as CardDirection, label: 'Aléatoire - Ecrit'},
                {id: 'random' as CardDirection, label: 'Aléatoire'},
              ]
            ).map((dir) => {
              const active = cardDirection === dir.id;
              return (
                <button
                  key={dir.id}
                  type="button"
                  onClick={() => {
                    setCardDirection(dir.id);
                    setFlipped(false);
                  }}
                  className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {(dir.id === 'random' || dir.id === 'random-written') && (
                    <Shuffle className="h-3 w-3 shrink-0" />
                  )}
                  <span>{dir.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Perfectly aligned 3-column Duolingo review drills */}
        <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Exercices interactifs style Duolingo sur ce paquet ({drillWords.length} mots)
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
            <button
              type="button"
              onClick={() => onStartFlashcardDrill(drillWords, 'pairs')}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/60 hover:text-emerald-900 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-emerald-600 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
            >
              <Link2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Jeu des paires</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onStartFlashcardDrill(drillWords, 'visual-speaking')
              }
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/60 hover:text-emerald-900 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-emerald-600 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
            >
              <ImageIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Prononciation & Imagerie</span>
            </button>
            <button
              type="button"
              onClick={() => onStartFlashcardDrill(drillWords, 'mixed')}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4 fill-current shrink-0" />
              <span>Révision interactive</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Flashcard Stage — Single opaque active face: ZERO bleed-through & ZERO text overlap */}
      {!currentCard || !progCard ? (
        <section className="rounded-2xl border border-emerald-200 bg-white p-8 text-center dark:border-emerald-900/70 dark:bg-slate-900">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600 dark:text-emerald-400" />
          <h2 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {filter === 'due'
              ? ankiQueue.hiddenNewByLimit > 0 || ankiQueue.hiddenReviewsByLimit > 0
                ? 'Objectif du jour atteint pour ce paquet !'
                : 'Toutes les cartes du paquet sont à jour !'
              : filter === 'new'
                ? ankiQueue.hiddenNewByLimit > 0
                  ? 'Limite quotidienne de nouvelles cartes atteinte !'
                  : 'Aucune nouvelle carte restante'
                : filter === 'favorites'
                  ? 'Aucun mot marqué en favori ⭐'
                  : 'Aucune carte dans ce filtre'}
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600 dark:text-slate-400">
            {filter === 'due' ? (
              ankiQueue.hiddenNewByLimit > 0 || ankiQueue.hiddenReviewsByLimit > 0 ? (
                <>
                  Vous avez étudié{' '}
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {ankiQueue.newDoneToday} nouvelle{ankiQueue.newDoneToday > 1 ? 's' : ''}
                  </span>{' '}
                  et{' '}
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {ankiQueue.reviewDoneToday} révision{ankiQueue.reviewDoneToday > 1 ? 's' : ''}
                  </span>{' '}
                  aujourd’hui. Pour un apprentissage progressif type Anki,{' '}
                  {ankiQueue.hiddenNewByLimit > 0
                    ? `${ankiQueue.hiddenNewByLimit} nouvelle${ankiQueue.hiddenNewByLimit > 1 ? 's' : ''} carte${ankiQueue.hiddenNewByLimit > 1 ? 's' : ''}`
                    : ''}
                  {ankiQueue.hiddenNewByLimit > 0 && ankiQueue.hiddenReviewsByLimit > 0
                    ? ' et '
                    : ''}
                  {ankiQueue.hiddenReviewsByLimit > 0
                    ? `${ankiQueue.hiddenReviewsByLimit} révision${ankiQueue.hiddenReviewsByLimit > 1 ? 's' : ''}`
                    : ''}{' '}
                  attendent demain.
                </>
              ) : (
                'Vos intervalles de révision espacée sont à jour. Vous pouvez consulter toutes les cartes ou lancer un exercice interactif ci-dessus.'
              )
            ) : filter === 'new' ? (
              ankiQueue.hiddenNewByLimit > 0 ? (
                <>
                  Vous avez déjà découvert {ankiQueue.newDoneToday} nouvelles cartes aujourd’hui sur ce paquet.{' '}
                  {ankiQueue.hiddenNewByLimit} autres attendent les prochains jours pour éviter la surcharge.
                </>
              ) : (
                'Tous les mots de ce paquet ont déjà été découverts au moins une fois.'
              )
            ) : filter === 'favorites' ? (
              'Cliquez sur l’étoile ⭐ sur n’importe quelle carte mémo, dans un exercice ou dans vos listes pour l’ajouter à vos favoris.'
            ) : (
              'Essayez un autre filtre ou une autre liste pour continuer votre entraînement.'
            )}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            {(filter === 'due' || filter === 'new') &&
              ankiQueue.hiddenNewByLimit > 0 &&
              onAddDailyBonus && (
                <button
                  type="button"
                  onClick={() => onAddDailyBonus(activeList.id, 'new', 5)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>+5 nouvelles cartes aujourd’hui</span>
                </button>
              )}
            {filter === 'due' &&
              ankiQueue.hiddenReviewsByLimit > 0 &&
              onAddDailyBonus && (
                <button
                  type="button"
                  onClick={() => onAddDailyBonus(activeList.id, 'review', 20)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>+20 révisions aujourd’hui</span>
                </button>
              )}
            <button
              type="button"
              onClick={() => setFilter('all')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Layers className="h-4 w-4 shrink-0" />
              <span>Parcourir toutes les cartes</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="space-y-5">
          {/* Card Progress Bar & Anki Counter */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono tabular-nums">
                Carte {Math.min(cardIndex + 1, deck.length)} sur {deck.length}
              </span>
              {(filter === 'due' || filter === 'new') && (() => {
                const role = ankiQueue.cardRoleById[currentCard.id];
                if (!role) return null;
                return (
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      role === 'new'
                        ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300'
                        : role === 'learning'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                    }`}
                  >
                    {role === 'new'
                      ? 'Nouvelle'
                      : role === 'learning'
                        ? 'À revoir'
                        : 'Révision'}
                  </span>
                );
              })()}
              {(cardDirection === 'random' ||
                cardDirection === 'random-written') && (
                <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  Mode :{' '}
                  {effectiveDirection === 'jp-fr'
                    ? 'JP → FR'
                    : effectiveDirection === 'fr-jp'
                      ? 'FR → JP'
                      : 'Audio → Sens'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 font-mono tabular-nums">
              {filter === 'due' && (
                <span
                  title="Restantes aujourd'hui : Nouvelles / À revoir / À réviser"
                  className="inline-flex items-center gap-1.5 text-xs font-bold"
                >
                  <span
                    className={`text-sky-600 dark:text-sky-400 ${
                      ankiQueue.cardRoleById[currentCard.id] === 'new'
                        ? 'underline decoration-2 underline-offset-4'
                        : ''
                    }`}
                  >
                    {ankiQueue.newCards.length}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span
                    className={`text-rose-600 dark:text-rose-400 ${
                      ankiQueue.cardRoleById[currentCard.id] === 'learning'
                        ? 'underline decoration-2 underline-offset-4'
                        : ''
                    }`}
                  >
                    {ankiQueue.learningCards.length}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span
                    className={`text-emerald-600 dark:text-emerald-400 ${
                      ankiQueue.cardRoleById[currentCard.id] === 'review'
                        ? 'underline decoration-2 underline-offset-4'
                        : ''
                    }`}
                  >
                    {ankiQueue.dueReviewCards.length}
                  </span>
                </span>
              )}
              <span>Maîtrise : {currentCard.mastery}%</span>
            </div>
          </div>

          {/* Solid, Auto-Height Active Card Face (Front OR Back — never mirrored or overlapping) with mobile touch swipe support */}
          <div
            key={`${currentCard.id}-${flipped ? 'back' : 'front'}-${effectiveDirection}`}
            onClick={() => {
              if (Math.abs(swipeDeltaX) < 12) {
                setFlipped((f) => !f);
              }
            }}
            onTouchStart={(e) => {
              setTouchStartX(e.touches[0]?.clientX ?? null);
              setSwipeDeltaX(0);
            }}
            onTouchMove={(e) => {
              if (touchStartX === null) return;
              const currentX = e.touches[0]?.clientX ?? touchStartX;
              setSwipeDeltaX(currentX - touchStartX);
            }}
            onTouchEnd={() => {
              if (touchStartX !== null) {
                if (flipped && swipeDeltaX <= -65) {
                  handleRate('again');
                } else if (flipped && swipeDeltaX >= 65) {
                  handleRate('good');
                } else if (!flipped && Math.abs(swipeDeltaX) >= 65) {
                  setFlipped(true);
                }
              }
              setTouchStartX(null);
              setSwipeDeltaX(0);
            }}
            role="button"
            tabIndex={0}
            aria-label={
              flipped
                ? 'Verso de la carte mémo, cliquez pour revenir au recto'
                : 'Recto de la carte mémo, cliquez pour voir la réponse'
            }
            className={`animate-card-reveal flex min-h-[340px] w-full cursor-pointer flex-col justify-between rounded-2xl border p-6 transition-colors sm:p-8 ${
              flipped
                ? swipeDeltaX <= -40
                  ? 'border-rose-400 bg-rose-50/70 dark:border-rose-600 dark:bg-slate-900'
                  : swipeDeltaX >= 40
                    ? 'border-emerald-500 bg-emerald-100/70 dark:border-emerald-500 dark:bg-slate-900'
                    : 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-700 dark:bg-slate-900'
                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
            }`}
          >
            {!flipped ? (
              /* === RECTO (FRONT) === */
              <>
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>
                    {effectiveDirection === 'fr-jp'
                      ? 'Français · Recto (Trouvez le japonais)'
                      : effectiveDirection === 'audio'
                        ? 'Écoute seule · Recto (Devinez le mot)'
                        : `${langOption.label} · Recto`}
                  </span>
                  <div
                    className="flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {currentCard.category && <span>{currentCard.category}</span>}
                    {onToggleFavorite && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleFavorite(
                            currentCard.sourceListId ?? activeList.id,
                            currentCard.id,
                          )
                        }
                        aria-label={
                          currentCard.favorite
                            ? 'Retirer des favoris'
                            : 'Ajouter aux favoris'
                        }
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                          currentCard.favorite
                            ? 'border-amber-300 bg-amber-50 text-amber-500 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                            : 'border-slate-200 bg-white text-slate-400 hover:text-amber-500 dark:border-slate-700 dark:bg-slate-800'
                        }`}
                      >
                        <Star
                          className={`h-4 w-4 ${currentCard.favorite ? 'fill-current' : ''}`}
                        />
                      </button>
                    )}
                  </div>
                </div>

                <div className="my-6 flex flex-col items-center justify-center gap-4 text-center">
                  {effectiveDirection === 'fr-jp' ? (
                    <>
                      <VocabIllustration
                        term={currentCard.term}
                        translation={currentCard.translation}
                        category={currentCard.category}
                        className="h-20 w-20"
                      />
                      <div className="font-display text-3xl font-bold text-slate-900 sm:text-5xl dark:text-white">
                        {currentCard.translation}
                      </div>
                      {showContextHint && currentCard.exampleTranslation && (
                        <div className="mx-auto mt-1 max-w-lg rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300">
                          « {currentCard.exampleTranslation} »
                        </div>
                      )}
                    </>
                  ) : effectiveDirection === 'audio' ? (
                    <div
                      className="flex flex-col items-center gap-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => handleSpeak(0.95)}
                        className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-sky-300 bg-sky-50 text-sky-600 shadow-xs transition-transform hover:scale-105 hover:bg-sky-100 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-400"
                        aria-label="Écouter le mot japonais"
                      >
                        <Volume2 className="h-10 w-10" />
                      </button>
                      <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                        Écoutez la prononciation et retrouvez le sens avant de retourner la carte
                      </p>
                    </div>
                  ) : (
                    <>
                      <VocabIllustration
                        term={currentCard.term}
                        translation={currentCard.translation}
                        category={currentCard.category}
                        className="h-20 w-20"
                      />

                      <JapaneseTermDisplay
                        text={progCard.displayTerm}
                        reading={currentCard.reading}
                        romaji={currentCard.romaji}
                        mode={readingDisplayMode}
                        sizeClass="text-3xl sm:text-5xl leading-relaxed"
                        align="center"
                      />

                      {showContextHint && currentCard.exampleSentence && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mx-auto mt-1 flex w-full max-w-lg items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left dark:border-slate-700 dark:bg-slate-800/80"
                        >
                          <JapaneseSentenceDisplay
                            sentence={currentCard.exampleSentence}
                            mode={readingDisplayMode}
                            extraMappings={extraSentenceMap}
                            className="text-sm sm:text-base leading-loose font-medium"
                          />
                          <button
                            type="button"
                            aria-label="Écouter la phrase d'exemple"
                            onClick={() =>
                              handleSpeak(0.92, currentCard.exampleSentence)
                            }
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400 dark:hover:bg-slate-700"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-2">
                    {effectiveDirection !== 'fr-jp' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSpeak(0.95)}
                          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:text-sky-300"
                        >
                          <Volume2 className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                          <span>Écouter</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSpeak(0.65)}
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:text-sky-300"
                        >
                          <Turtle className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                          <span>Lent</span>
                        </button>
                      </>
                    )}
                  </div>

                  {currentCard.exampleSentence && effectiveDirection !== 'audio' && (
                    <button
                      type="button"
                      onClick={() => setShowContextHint((s) => !s)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Eye className="h-4 w-4 shrink-0" />
                      <span>{showContextHint ? 'Masquer l’exemple' : 'Voir un exemple'}</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              /* === VERSO (BACK) === */
              <>
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                  <span>Réponse complète · Verso</span>
                  <div
                    className="flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="font-mono tabular-nums">
                      {currentCard.correctCount} réussites · {currentCard.wrongCount} erreurs
                    </span>
                    {onToggleFavorite && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleFavorite(
                            currentCard.sourceListId ?? activeList.id,
                            currentCard.id,
                          )
                        }
                        aria-label={
                          currentCard.favorite
                            ? 'Retirer des favoris'
                            : 'Ajouter aux favoris'
                        }
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                          currentCard.favorite
                            ? 'border-amber-300 bg-amber-50 text-amber-500 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                            : 'border-emerald-200 bg-white text-slate-400 hover:text-amber-500 dark:border-slate-700 dark:bg-slate-800'
                        }`}
                      >
                        <Star
                          className={`h-4 w-4 ${currentCard.favorite ? 'fill-current' : ''}`}
                        />
                      </button>
                    )}
                  </div>
                </div>

                <div className="my-6 flex flex-col items-center justify-center gap-4 text-center">
                  <JapaneseTermDisplay
                    text={currentCard.term}
                    reading={currentCard.reading}
                    romaji={currentCard.romaji}
                    mode={
                      readingDisplayMode === 'none'
                        ? 'furigana-kanji'
                        : readingDisplayMode
                    }
                    sizeClass="text-2xl sm:text-4xl leading-relaxed"
                    align="center"
                  />

                  <div className="font-display text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">
                    {currentCard.translation}
                  </div>

                  {currentCard.exampleSentence && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mx-auto mt-1 w-full max-w-lg rounded-xl border border-emerald-200 bg-white p-4 text-left dark:border-slate-700 dark:bg-slate-800/90"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <JapaneseSentenceDisplay
                          sentence={currentCard.exampleSentence}
                          mode={readingDisplayMode}
                          extraMappings={extraSentenceMap}
                          className="text-sm sm:text-base leading-loose font-semibold"
                        />
                        <button
                          type="button"
                          aria-label="Écouter la phrase d'exemple"
                          onClick={() =>
                            handleSpeak(0.92, currentCard.exampleSentence)
                          }
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400 dark:hover:bg-slate-700"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                      {currentCard.exampleTranslation && (
                        <div className="mt-2 border-t border-slate-100 pt-2 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
                          {currentCard.exampleTranslation}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 23. Note personnelle / Astuce mémo par carte */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mx-auto mt-1 w-full max-w-lg text-left"
                  >
                    {editingNoteCardId === currentCard.id ? (
                      <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 dark:border-amber-700/80 dark:bg-amber-950/40">
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-900 dark:text-amber-300">
                          <span className="inline-flex items-center gap-1.5">
                            <StickyNote className="h-3.5 w-3.5 shrink-0" />
                            <span>Note personnelle / Astuce mémo</span>
                          </span>
                        </div>
                        <textarea
                          rows={2}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Ex. Moyen mnémotechnique, association d'idée, nuance..."
                          className="mt-2 w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-amber-500 focus:outline-none dark:border-amber-800 dark:bg-slate-900 dark:text-slate-100"
                        />
                        <div className="mt-2 flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingNoteCardId(null)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            Annuler
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateWordNote?.(
                                currentCard.sourceListId ?? activeList.id,
                                currentCard.id,
                                noteDraft,
                              );
                              setEditingNoteCardId(null);
                            }}
                            className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                          >
                            Enregistrer la note
                          </button>
                        </div>
                      </div>
                    ) : currentCard.personalNote ? (
                      <div className="flex items-start justify-between gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 dark:border-amber-800/70 dark:bg-amber-950/35">
                        <div className="min-w-0">
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                            <StickyNote className="h-3.5 w-3.5 shrink-0" />
                            <span>Ma note mémo</span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                            {currentCard.personalNote}
                          </p>
                        </div>
                        {onUpdateWordNote && (
                          <button
                            type="button"
                            onClick={() => {
                              setNoteDraft(currentCard.personalNote ?? '');
                              setEditingNoteCardId(currentCard.id);
                            }}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-white text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-300"
                            aria-label="Modifier la note personnelle"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    ) : (
                      onUpdateWordNote && (
                        <div className="flex justify-center">
                          <button
                            type="button"
                            onClick={() => {
                              setNoteDraft('');
                              setEditingNoteCardId(currentCard.id);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-emerald-300 bg-white/80 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:border-emerald-500 hover:bg-white dark:border-slate-700 dark:bg-slate-800/70 dark:text-emerald-300"
                          >
                            <StickyNote className="h-3.5 w-3.5 shrink-0" />
                            <span>+ Ajouter une note / astuce mémo</span>
                          </button>
                        </div>
                      )
                    )}
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/80 pt-3.5 text-xs text-emerald-900 dark:border-slate-800 dark:text-emerald-300"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span>
                    Touches 1–4 / flèches · Tactile : glisser ← À revoir / Bien →
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSpeak(0.95)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Réécouter</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Flip or SM-2 Rating Actions */}
          {!flipped ? (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-8 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <RotateCw className="h-4 w-4 shrink-0" />
                <span>Voir la réponse</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {(
                [
                  {
                    id: 'again' as const,
                    label: 'À revoir',
                    style:
                      'border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200 dark:hover:bg-rose-950/80',
                  },
                  {
                    id: 'hard' as const,
                    label: 'Difficile',
                    style:
                      'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-950/80',
                  },
                  {
                    id: 'good' as const,
                    label: 'Bien',
                    style:
                      'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200 dark:hover:bg-emerald-950/80',
                  },
                  {
                    id: 'easy' as const,
                    label: 'Facile',
                    style:
                      'border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-200 dark:hover:bg-sky-950/80',
                  },
                ]
              ).map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => handleRate(btn.id)}
                  className={`flex min-h-[52px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${btn.style}`}
                >
                  <span>{btn.label}</span>
                  <span className="font-mono text-xs opacity-75">
                    ({getNextIntervalLabel(currentCard, btn.id)})
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
