import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  CheckCircle2,
  Eye,
  Image as ImageIcon,
  Layers,
  Link2,
  Play,
  RotateCw,
  Turtle,
  Volume2,
} from 'lucide-react';
import {getLanguageOption} from '../data/starterLists';
import {
  CharacterMastery,
  ExerciseType,
  ReadingDisplayMode,
  VocabList,
  VocabWord,
} from '../types/vocab';
import {getProgressiveWordTerm} from '../utils/japaneseScript';
import {playFeedbackSound, speakText} from '../utils/speech';
import {
  FlashcardRating,
  getNextIntervalLabel,
  isWordDue,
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
  onSelectList: (listId: string) => void;
  onRateCard: (listId: string, wordId: string, rating: FlashcardRating) => void;
  onStartFlashcardDrill: (
    words: VocabWord[],
    mode: 'mixed' | ExerciseType,
  ) => void;
  onOpenLists: () => void;
}

type CardFilter = 'due' | 'all' | 'hard' | 'mastered';

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  allDecks,
  activeList,
  soundEnabled,
  readingDisplayMode,
  characterMastery,
  progressiveKanji,
  onSelectList,
  onRateCard,
  onStartFlashcardDrill,
  onOpenLists,
}) => {
  const [filter, setFilter] = useState<CardFilter>('due');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showContextHint, setShowContextHint] = useState(false);
  const [reviewedInSession, setReviewedInSession] = useState(0);

  const deck = useMemo(() => {
    if (!activeList) return [];
    const now = Date.now();
    if (filter === 'due') {
      return activeList.words.filter((w) => isWordDue(w, now));
    }
    if (filter === 'hard') {
      return activeList.words.filter(
        (w) => w.mastery < 50 || w.wrongCount > w.correctCount,
      );
    }
    if (filter === 'mastered') {
      return activeList.words.filter((w) => w.mastery >= 75);
    }
    return activeList.words;
  }, [activeList, filter]);

  const currentCard = deck[cardIndex] ?? deck[0] ?? null;

  useEffect(() => {
    setCardIndex(0);
    setFlipped(false);
    setShowContextHint(false);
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

  const handleRate = useCallback(
    (rating: FlashcardRating) => {
      if (!currentCard || !activeList) return;
      playFeedbackSound(rating === 'again' ? 'wrong' : 'correct', soundEnabled);
      onRateCard(
        currentCard.sourceListId ?? activeList.id,
        currentCard.id,
        rating,
      );
      setReviewedInSession((c) => c + 1);
      setFlipped(false);
      setShowContextHint(false);

      if (filter !== 'due') {
        setCardIndex((prev) => (prev + 1 < deck.length ? prev + 1 : 0));
      } else {
        setCardIndex(0);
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
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key.toLowerCase() === 'a') {
        handleSpeak(0.95);
      } else if (flipped) {
        if (e.key === '1') handleRate('again');
        if (e.key === '2') handleRate('hard');
        if (e.key === '3') handleRate('good');
        if (e.key === '4') handleRate('easy');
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
  const now = Date.now();
  const counts = {
    due: activeList.words.filter((w) => isWordDue(w, now)).length,
    all: activeList.words.length,
    hard: activeList.words.filter(
      (w) => w.mastery < 50 || w.wrongCount > w.correctCount,
    ).length,
    mastered: activeList.words.filter((w) => w.mastery >= 75).length,
  };

  const tabs: {id: CardFilter; label: string; count: number}[] = [
    {id: 'due', label: 'À réviser', count: counts.due},
    {id: 'all', label: 'Toutes', count: counts.all},
    {id: 'hard', label: 'Difficiles', count: counts.hard},
    {id: 'mastered', label: 'Maîtrisées', count: counts.mastered},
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
            <select
              id="flashcard-deck-select"
              value={activeList.id}
              onChange={(e) => onSelectList(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
            >
              <optgroup
                label="Listes individuelles"
                className="bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                {standardLists.map((l) => (
                  <option
                    key={l.id}
                    value={l.id}
                    className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {l.name} ({l.words.length})
                  </option>
                ))}
              </optgroup>
              {mergedGroups.length > 0 && (
                <optgroup
                  label="Groupes fusionnés"
                  className="bg-white text-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  {mergedGroups.map((g) => (
                    <option
                      key={g.id}
                      value={g.id}
                      className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                    >
                      Groupe : {g.name} ({g.words.length})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
        </div>

        {/* Evenly aligned 4-column segmented filter bar */}
        <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1.5 sm:grid-cols-4 dark:bg-slate-800">
          {tabs.map((t) => {
            const active = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
              ? 'Toutes les cartes dues sont révisées !'
              : 'Aucune carte dans ce filtre'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
            {filter === 'due'
              ? 'Vos intervalles de révision espacée sont à jour. Vous pouvez consulter toutes les cartes ou lancer un exercice interactif ci-dessus.'
              : 'Essayez un autre filtre ou une autre liste pour continuer votre entraînement.'}
          </p>
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Layers className="h-4 w-4 shrink-0" />
              <span>Réviser toutes les cartes</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="space-y-5">
          {/* Card Progress Bar & Counter */}
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">
              Carte {Math.min(cardIndex + 1, deck.length)} sur {deck.length}
            </span>
            <span className="font-mono tabular-nums">
              Maîtrise du mot : {currentCard.mastery}%
            </span>
          </div>

          {/* Solid, Auto-Height Active Card Face (Front OR Back — never mirrored or overlapping) */}
          <div
            key={`${currentCard.id}-${flipped ? 'back' : 'front'}`}
            onClick={() => setFlipped((f) => !f)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setFlipped((f) => !f);
            }}
            aria-label={
              flipped
                ? 'Verso de la carte mémo, cliquez pour revenir au recto'
                : 'Recto de la carte mémo, cliquez pour voir la réponse'
            }
            className={`animate-card-reveal flex min-h-[340px] w-full cursor-pointer flex-col justify-between rounded-2xl border p-6 transition-colors sm:p-8 ${
              flipped
                ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-700 dark:bg-slate-900'
                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
            }`}
          >
            {!flipped ? (
              /* === RECTO (FRONT) === */
              <>
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>{langOption.label} · Recto</span>
                  {currentCard.category && <span>{currentCard.category}</span>}
                </div>

                <div className="my-6 flex flex-col items-center justify-center gap-4 text-center">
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
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-2">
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
                  </div>

                  {currentCard.exampleSentence && (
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
                  <span>Français · Verso</span>
                  <span className="font-mono tabular-nums">
                    {currentCard.correctCount} réussites · {currentCard.wrongCount} erreurs
                  </span>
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
                    sizeClass="text-xl sm:text-2xl leading-relaxed"
                    align="center"
                  />

                  <div className="font-display text-3xl font-bold text-slate-900 sm:text-4xl dark:text-white">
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
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/80 pt-3.5 text-xs text-emerald-900 dark:border-slate-800 dark:text-emerald-300"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span>Évaluez votre mémorisation ci-dessous (touches 1 à 4)</span>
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
