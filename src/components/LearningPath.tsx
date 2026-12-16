import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Headphones,
  Image as ImageIcon,
  Layers,
  Link2,
  Lock,
  Mic,
  Pause,
  PenLine,
  Play,
  Puzzle,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Star,
  Trophy,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {getLanguageOption} from '../data/starterLists';
import mascotOwlImg from '../assets/images/mascot_owl_scholar_1795823513322.jpg';
import {CustomSelect} from './CustomSelect';
import {
  CharacterMastery,
  ExerciseType,
  LevelUnit,
  VocabList,
} from '../types/vocab';
import {getProgressiveWordTerm} from '../utils/japaneseScript';
import {speakText, stopSpeaking} from '../utils/speech';

interface LearningPathProps {
  allDecks: VocabList[];
  activeList: VocabList | null;
  levels: LevelUnit[];
  dueFlashcardsCount: number;
  characterMastery: Record<string, CharacterMastery>;
  progressiveKanji: boolean;
  onSelectList: (listId: string) => void;
  onStartLesson: (
    level: LevelUnit,
    mode: 'mixed' | 'dictation' | ExerciseType,
  ) => void;
  onOpenFlashcards: () => void;
  onOpenKanaKanji: () => void;
  onOpenImport: () => void;
}

const SKILL_DRILLS: {
  id: 'mixed' | 'dictation' | ExerciseType;
  label: string;
  shortDesc: string;
  icon: React.FC<{className?: string}>;
  featured?: boolean;
}[] = [
  {
    id: 'mixed',
    label: 'Mélange complet',
    shortDesc: 'Tous les exercices style Duolingo',
    icon: Shuffle,
    featured: true,
  },
  {
    id: 'pairs',
    label: 'Paires vocabulaire',
    shortDesc: 'Associer japonais et français',
    icon: Link2,
  },
  {
    id: 'visual-speaking',
    label: 'Prononciation illustrée',
    shortDesc: 'Parler avec texte et imagerie',
    icon: ImageIcon,
  },
  {
    id: 'reading',
    label: 'Compréhension écrite',
    shortDesc: 'Lire et reconnaître le sens',
    icon: BookOpen,
  },
  {
    id: 'writing',
    label: 'Expression écrite (Kana)',
    shortDesc: 'Clavier kana ou rōmaji auto',
    icon: PenLine,
  },
  {
    id: 'sentence',
    label: 'Construction de phrase',
    shortDesc: 'Ordonner et écouter au clic',
    icon: Puzzle,
  },
  {
    id: 'listening',
    label: 'Compréhension orale',
    shortDesc: 'Écouter et identifier',
    icon: Headphones,
  },
  {
    id: 'dictation',
    label: 'Dictée audio pure',
    shortDesc: 'Écouter sans texte et écrire en kana',
    icon: Headphones,
  },
  {
    id: 'speaking',
    label: 'Expression orale',
    shortDesc: 'Prononcer au micro',
    icon: Mic,
  },
];

export const LearningPath: React.FC<LearningPathProps> = ({
  allDecks,
  activeList,
  levels,
  dueFlashcardsCount,
  characterMastery,
  progressiveKanji,
  onSelectList,
  onStartLesson,
  onOpenFlashcards,
  onOpenKanaKanji,
  onOpenImport,
}) => {
  const [selectedLevelId, setSelectedLevelId] = useState<string | null>(null);

  // 2C: Hands-Free / Passive Audio Loop state
  const [handsFreeOpen, setHandsFreeOpen] = useState(false);
  const [handsFreePlaying, setHandsFreePlaying] = useState(false);
  const [handsFreeIndex, setHandsFreeIndex] = useState(0);
  const [handsFreePhase, setHandsFreePhase] = useState<'jp' | 'fr' | 'ex'>('jp');
  const handsFreeTimerRef = useRef<number | null>(null);

  const currentRecommendedLevel = useMemo(() => {
    const nextUnlocked = levels.find((l) => l.unlocked && !l.completed);
    return nextUnlocked ?? levels[levels.length - 1] ?? null;
  }, [levels]);

  const activeLevel = useMemo(() => {
    if (selectedLevelId) {
      const found = levels.find((l) => l.id === selectedLevelId);
      if (found) return found;
    }
    return currentRecommendedLevel;
  }, [levels, selectedLevelId, currentRecommendedLevel]);

  const handsFreeWords = useMemo(
    () => (activeList?.words.length ? activeList.words : []),
    [activeList],
  );

  // Reset hands-free index when deck changes
  useEffect(() => {
    setHandsFreeIndex(0);
    setHandsFreePhase('jp');
    setHandsFreePlaying(false);
  }, [activeList?.id]);

  // Hands-free audio loop engine
  useEffect(() => {
    if (handsFreeTimerRef.current) {
      window.clearTimeout(handsFreeTimerRef.current);
      handsFreeTimerRef.current = null;
    }
    if (!handsFreeOpen || !handsFreePlaying || handsFreeWords.length === 0) {
      return;
    }

    const safeIdx = handsFreeIndex % handsFreeWords.length;
    const word = handsFreeWords[safeIdx];
    if (!word) return;

    let cancelled = false;

    const advance = (nextPhase: 'jp' | 'fr' | 'ex', nextIdx: number, delayMs: number) => {
      if (cancelled) return;
      handsFreeTimerRef.current = window.setTimeout(() => {
        if (cancelled) return;
        setHandsFreeIndex(nextIdx);
        setHandsFreePhase(nextPhase);
      }, delayMs);
    };

    if (handsFreePhase === 'jp') {
      speakText(word.term, activeList?.targetLang ?? 'ja-JP', {
        rate: 0.9,
        onEnd: () => advance('fr', safeIdx, 1100),
      });
    } else if (handsFreePhase === 'fr') {
      speakText(word.translation, 'fr-FR', {
        rate: 1.0,
        onEnd: () => {
          if (word.exampleSentence) {
            advance('ex', safeIdx, 1000);
          } else {
            advance('jp', (safeIdx + 1) % handsFreeWords.length, 1300);
          }
        },
      });
    } else {
      speakText(word.exampleSentence || word.term, activeList?.targetLang ?? 'ja-JP', {
        rate: 0.9,
        onEnd: () =>
          advance('jp', (safeIdx + 1) % handsFreeWords.length, 1400),
      });
    }

    return () => {
      cancelled = true;
      if (handsFreeTimerRef.current) {
        window.clearTimeout(handsFreeTimerRef.current);
        handsFreeTimerRef.current = null;
      }
    };
  }, [
    handsFreeOpen,
    handsFreePlaying,
    handsFreeIndex,
    handsFreePhase,
    handsFreeWords,
    activeList?.targetLang,
  ]);

  // Stop audio when unmounting
  useEffect(() => {
    return () => {
      if (handsFreeTimerRef.current) {
        window.clearTimeout(handsFreeTimerRef.current);
      }
    };
  }, []);

  if (!activeList || activeList.words.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-2xl bg-white p-2 dark:ring-1 dark:ring-slate-700">
          <img
            src={mascotOwlImg}
            alt="Mascotte LexiParcours"
            referrerPolicy="no-referrer"
            className="h-full w-full rounded-xl object-contain"
          />
        </div>
        <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
          Ajoutez votre première liste de vocabulaire
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Importez un fichier PDF tableau ou CSV, collez vos mots et traductions, ou créez une liste manuellement pour débloquer votre parcours par niveaux.
        </p>
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>Importer une liste</span>
          </button>
        </div>
      </div>
    );
  }

  const targetLang = getLanguageOption(activeList.targetLang);
  const completedCount = levels.filter((l) => l.completed).length;
  const overallMastery = Math.round(
    activeList.words.reduce((acc, w) => acc + w.mastery, 0) /
      Math.max(1, activeList.words.length),
  );

  const offsets = [0, 32, 48, 20, -28, -48, -18];

  const activeLevelDisplayedWords = activeLevel
    ? activeLevel.words.map((w) =>
        getProgressiveWordTerm(w, {
          levelIndex: activeLevel.index,
          characterMastery,
          progressiveKanji,
        }),
      )
    : [];
  const hasKanaReplacedInLevel = activeLevelDisplayedWords.some(
    (d) => d.isKanaReplaced,
  );

  const standardLists = allDecks.filter((d) => !d.isGroup);
  const mergedGroups = allDecks.filter((d) => d.isGroup);

  // 2A. Error Review words: active unresolved errors (cleared once reviewed and answered correctly)
  const errorWords = [...activeList.words]
    .filter(
      (w) =>
        w.needsErrorReview === true ||
        (w.needsErrorReview === undefined &&
          (w.wrongCount > 0 ||
            (w.correctCount + w.wrongCount > 0 && w.mastery < 60))),
    )
    .sort((a, b) => b.wrongCount - a.wrongCount || a.mastery - b.mastery);

  const reviewTargetWords =
    errorWords.length > 0
      ? errorWords.slice(0, 8)
      : [...activeList.words]
          .sort((a, b) => a.mastery - b.mastery)
          .slice(0, Math.min(6, activeList.words.length));

  const handleStartErrorReview = (mode: 'mixed' | 'dictation' = 'mixed') => {
    if (reviewTargetWords.length === 0) return;
    const avgM = Math.round(
      reviewTargetWords.reduce((acc, w) => acc + w.mastery, 0) /
        reviewTargetWords.length,
    );
    const syntheticLevel: LevelUnit = {
      id: `${activeList.id}:error-review`,
      listId: activeList.id,
      index: Math.max(1, levels.length),
      title:
        mode === 'dictation'
          ? 'Dictée audio · Compréhension orale pure'
          : errorWords.length > 0
            ? `Révision des erreurs récentes (${reviewTargetWords.length} mots)`
            : `Révision ciblée · Mots à renforcer (${reviewTargetWords.length} mots)`,
      subtitle: `${reviewTargetWords.length} mots ciblés`,
      words: reviewTargetWords,
      isBoss: false,
      stars: 0,
      bestScore: 0,
      completed: false,
      unlocked: true,
      masteryPercent: avgM,
    };
    onStartLesson(syntheticLevel, mode);
  };

  // 4B: Favorites review
  const favoriteWords = activeList.words.filter((w) => Boolean(w.favorite));

  const handleStartFavoritesReview = () => {
    if (favoriteWords.length === 0) return;
    const sample = favoriteWords.slice(0, 10);
    const avgM = Math.round(
      sample.reduce((acc, w) => acc + w.mastery, 0) / sample.length,
    );
    const syntheticLevel: LevelUnit = {
      id: `${activeList.id}:favorites-review`,
      listId: activeList.id,
      index: Math.max(1, levels.length),
      title: `Révision de mes favoris ⭐ (${sample.length} mots)`,
      subtitle: `${sample.length} mots marqués en favoris`,
      words: sample,
      isBoss: false,
      stars: 0,
      bestScore: 0,
      completed: false,
      unlocked: true,
      masteryPercent: avgM,
    };
    onStartLesson(syntheticLevel, 'mixed');
  };

  const currentHandsFreeWord =
    handsFreeWords[handsFreeIndex % Math.max(1, handsFreeWords.length)];

  return (
    <div className="space-y-6">
      {/* Active deck header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-4">
          <img
            src={mascotOwlImg}
            alt="Mascotte LexiParcours"
            referrerPolicy="no-referrer"
            className="h-16 w-16 shrink-0 rounded-xl border border-slate-100 bg-white object-contain p-1 dark:border-slate-700"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {targetLang.label} · {activeList.words.length} mots · {levels.length} niveaux
              {activeList.isGroup ? ' · Groupe fusionné' : ''}
            </div>
            <h1 className="mt-0.5 font-display text-xl font-bold leading-snug text-slate-900 sm:text-2xl dark:text-slate-100">
              {activeList.name}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
              <span className="font-mono tabular-nums">
                {completedCount}/{levels.length} niveaux validés
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Maîtrise {overallMastery}%
              </span>
              {progressiveKanji && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    Kanji progressifs activés
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Dedicated aligned selector & import bar — never crowds or cuts off the list title */}
        <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center dark:border-slate-800">
          {allDecks.length > 1 && (
            <div className="w-full min-w-0 flex-1">
              <CustomSelect
                ariaLabel="Choisir une liste ou un groupe de vocabulaire"
                value={activeList.id}
                onChange={(nextId) => {
                  setSelectedLevelId(null);
                  onSelectList(nextId);
                }}
                groups={[
                  {
                    label: 'Listes',
                    options: standardLists.map((l) => ({
                      value: l.id,
                      label: `${l.name} (${l.words.length} mots)`,
                    })),
                  },
                  ...(mergedGroups.length > 0
                    ? [
                        {
                          label: 'Groupes fusionnés',
                          options: mergedGroups.map((g) => ({
                            value: g.id,
                            label: `Groupe : ${g.name} (${g.words.length} mots)`,
                          })),
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          )}
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>Importer</span>
          </button>
        </div>

        {/* Clean mastery bar */}
        <div className="mt-4">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
              style={{width: `${Math.max(4, overallMastery)}%`}}
            />
          </div>
        </div>

        {/* 2C & 4B: Quick toolbar for Hands-Free Audio Loop & Favorites Review */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              if (handsFreeOpen) {
                setHandsFreePlaying(false);
                stopSpeaking();
                setHandsFreeOpen(false);
              } else {
                setHandsFreeOpen(true);
                setHandsFreePhase('jp');
                setHandsFreePlaying(true);
              }
            }}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              handsFreeOpen
                ? 'border-sky-500 bg-sky-600 text-white'
                : 'border-sky-200 bg-sky-50/80 text-sky-900 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200 dark:hover:bg-sky-900/50'
            }`}
          >
            <Headphones className="h-3.5 w-3.5 shrink-0" />
            <span>
              {handsFreeOpen
                ? 'Fermer le mode Mains libres'
                : 'Mode Mains libres (Audio continu)'}
            </span>
          </button>

          {favoriteWords.length > 0 && (
            <button
              type="button"
              onClick={handleStartFavoritesReview}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60"
            >
              <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
              <span>Réviser mes favoris ({favoriteWords.length})</span>
            </button>
          )}
        </div>

        {/* 2C: Collapsible Hands-Free Audio Loop Player */}
        {handsFreeOpen && currentHandsFreeWord && (
          <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-800/80 dark:bg-sky-950/40">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-2.5 w-2.5 rounded-full bg-sky-500" />
                <span className="text-xs font-bold text-sky-950 dark:text-sky-200">
                  Écoute passive en boucle · Mot {(handsFreeIndex % handsFreeWords.length) + 1} / {handsFreeWords.length}
                </span>
              </div>
              <button
                type="button"
                aria-label="Fermer le lecteur mains libres"
                onClick={() => {
                  setHandsFreePlaying(false);
                  stopSpeaking();
                  setHandsFreeOpen(false);
                }}
                className="rounded-lg p-1 text-slate-500 hover:bg-sky-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-sky-900/50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1 rounded-xl border border-sky-200/80 bg-white/90 px-4 py-3 dark:border-sky-900 dark:bg-slate-900/90">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-jp text-xl font-bold text-slate-900 dark:text-slate-100">
                    {currentHandsFreeWord.term}
                  </span>
                  {currentHandsFreeWord.reading &&
                    currentHandsFreeWord.reading !== currentHandsFreeWord.term && (
                      <span className="font-jp text-sm text-emerald-700 dark:text-emerald-400">
                        ({currentHandsFreeWord.reading})
                      </span>
                    )}
                  <span className="text-sm font-semibold text-sky-800 dark:text-sky-300">
                    — {currentHandsFreeWord.translation}
                  </span>
                </div>
                {currentHandsFreeWord.exampleSentence && (
                  <div className="mt-1 font-jp text-xs text-slate-600 dark:text-slate-400">
                    Ex : {currentHandsFreeWord.exampleSentence}
                  </div>
                )}
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <Volume2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span>
                    Lecture :{' '}
                    {handsFreePhase === 'jp'
                      ? 'Terme japonais'
                      : handsFreePhase === 'fr'
                        ? 'Traduction française'
                        : 'Phrase d’exemple'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 shrink-0">
                <button
                  type="button"
                  aria-label="Mot précédent"
                  onClick={() => {
                    stopSpeaking();
                    setHandsFreePhase('jp');
                    setHandsFreeIndex(
                      (prev) =>
                        (prev - 1 + handsFreeWords.length) % handsFreeWords.length,
                    );
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200 bg-white text-slate-700 hover:bg-sky-50 dark:border-sky-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (handsFreePlaying) {
                      setHandsFreePlaying(false);
                      stopSpeaking();
                    } else {
                      setHandsFreePlaying(true);
                    }
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  {handsFreePlaying ? (
                    <>
                      <Pause className="h-4 w-4 shrink-0" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 shrink-0 fill-current" />
                      <span>Reprendre</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Mot suivant"
                  onClick={() => {
                    stopSpeaking();
                    setHandsFreePhase('jp');
                    setHandsFreeIndex((prev) => (prev + 1) % handsFreeWords.length);
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200 bg-white text-slate-700 hover:bg-sky-50 dark:border-sky-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Selected Level Action Panel */}
      {activeLevel && (
        <section className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6 dark:border-emerald-900/70 dark:bg-slate-900">
          <div className="space-y-4">
            <div className="min-w-0">
              <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {activeLevel.isBoss
                  ? 'Épreuve récapitulative'
                  : `Étape ${activeLevel.index} sur ${levels.length}`}{' '}
                · {activeLevel.subtitle}
                {hasKanaReplacedInLevel
                  ? ' · Écriture Hiragana / Katakana (avant déblocage Kanji)'
                  : ' · Écriture avec Kanji appris'}
              </div>
              <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900 sm:text-xl dark:text-slate-100">
                {activeLevel.title}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Mots travaillés :{' '}
                <span className="font-jp font-medium text-slate-800 dark:text-slate-200">
                  {activeLevelDisplayedWords.map((d) => d.displayTerm).join(' · ')}
                </span>
              </p>
            </div>

            {/* Aligned 4-column primary action bar including Error Review (2A) & Dictation (2B) */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                disabled={!activeLevel.unlocked}
                onClick={() => onStartLesson(activeLevel, 'mixed')}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
              >
                <Play className="h-4 w-4 shrink-0 fill-current" />
                <span>
                  {activeLevel.completed ? 'Rejouer la leçon' : 'Lancer la leçon'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleStartErrorReview('mixed')}
                className={`inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  errorWords.length > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:bg-amber-900/50'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  {errorWords.length > 0
                    ? `Réviser mes erreurs (${errorWords.length})`
                    : 'Réviser mots faibles'}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenFlashcards}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Layers className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>
                  Cartes mémo
                  {dueFlashcardsCount > 0 ? ` (${dueFlashcardsCount})` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenKanaKanji}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/40 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-600 dark:hover:bg-emerald-950/30"
              >
                <span className="font-jp text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  あ
                </span>
                <span>Kana & Kanji</span>
              </button>
            </div>
          </div>

          {/* Perfectly symmetrical 8-item (2x4 / 4x2) Targeted & Mixed Duolingo Skill Drills */}
          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Choisissez un format d’exercice style Duolingo sur ce niveau :
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SKILL_DRILLS.map((skill) => {
                const Icon = skill.icon;
                return (
                  <button
                    key={skill.id}
                    type="button"
                    disabled={!activeLevel.unlocked}
                    onClick={() => onStartLesson(activeLevel, skill.id)}
                    className={`flex min-h-[54px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors disabled:opacity-50 ${
                      skill.featured
                        ? 'border-emerald-300 bg-emerald-50/70 hover:border-emerald-500 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40 dark:hover:border-emerald-600 dark:hover:bg-emerald-950/70'
                        : 'border-slate-200 bg-slate-50/70 hover:border-emerald-300 hover:bg-emerald-50/40 dark:border-slate-800 dark:bg-slate-800/70 dark:hover:border-emerald-700 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        skill.featured
                          ? 'border-emerald-300 bg-emerald-600 text-white dark:border-emerald-600 dark:bg-emerald-600'
                          : 'border-slate-200 bg-white text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-400'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {skill.label}
                      </span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        {skill.shortDesc}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Duolingo-style Winding Level Map */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Parcours par niveaux
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Premières leçons en Hiragana/Katakana, puis remplacement automatique des mots par les Kanji appris.
            </p>
          </div>
          <span className="font-mono text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap shrink-0 dark:text-slate-400">
            {completedCount} / {levels.length}
          </span>
        </div>

        <div className="relative mx-auto flex max-w-xl flex-col items-center py-8">
          {levels.map((level, i) => {
            const offsetX = offsets[i % offsets.length];
            const isSelected = activeLevel?.id === level.id;
            const isCurrent =
              level.unlocked &&
              !level.completed &&
              currentRecommendedLevel?.id === level.id;

            return (
              <div
                key={level.id}
                className="relative flex w-full flex-col items-center"
              >
                {i > 0 && (
                  <div
                    className={`my-2 h-8 w-0.5 rounded-full ${
                      level.unlocked
                        ? 'bg-emerald-300 dark:bg-emerald-700'
                        : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                )}

                <div
                  className="flex flex-col items-center transition-transform"
                  style={{transform: `translateX(${offsetX}px)`}}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedLevelId(level.id)}
                    aria-label={`${level.title}, ${level.unlocked ? 'débloqué' : 'verrouillé'}`}
                    className={`group relative flex h-20 w-20 items-center justify-center rounded-full border-4 transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 ${
                      !level.unlocked
                        ? 'border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500'
                        : level.completed
                          ? 'border-amber-400 bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                          : isCurrent
                            ? 'border-emerald-300 bg-emerald-600 text-white shadow-lg shadow-emerald-600/25 dark:border-emerald-400'
                            : 'border-emerald-200 bg-white text-emerald-700 dark:border-emerald-700 dark:bg-slate-800 dark:text-emerald-400'
                    } ${isSelected ? 'ring-4 ring-emerald-200 dark:ring-emerald-800' : ''}`}
                  >
                    {!level.unlocked ? (
                      <Lock className="h-7 w-7" />
                    ) : level.isBoss ? (
                      <Trophy className="h-8 w-8" />
                    ) : level.completed ? (
                      <Check className="h-8 w-8 stroke-[2.5]" />
                    ) : (
                      <Sparkles className="h-7 w-7" />
                    )}
                  </button>

                  {/* Stars row */}
                  <div
                    className="mt-2 flex items-center gap-1"
                    aria-label={`${level.stars} étoiles sur 3`}
                  >
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`h-4 w-4 ${
                          s <= level.stars
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-200 dark:text-slate-700'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Clean centered label underneath */}
                  <div className="mt-1.5 max-w-[200px] text-center">
                    <div className="text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100">
                      {level.isBoss ? 'Défi final' : `Niveau ${level.index}`}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {level.subtitle} · {level.masteryPercent}%
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
