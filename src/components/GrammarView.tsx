import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Columns2,
  Hash,
  HelpCircle,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  COUNTER_QUIZ_POOL,
  N5_COUNTERS,
  PARTICLE_COMPARISONS,
} from '../data/grammarExtras';
import {GRAMMAR_LESSONS, GrammarLesson} from '../data/grammarLessons';
import {ReadingDisplayMode} from '../types/vocab';
import {playFeedbackSound, speakText} from '../utils/speech';
import {JapaneseSentenceDisplay} from './JapaneseTermDisplay';
import {CustomSelect} from './CustomSelect';

interface GrammarViewProps {
  readingDisplayMode: ReadingDisplayMode;
  soundEnabled: boolean;
  targetLessonNumber?: number | null;
  onConsumeTargetLesson?: () => void;
  onOpenLessonVocab?: (vocabListId: string) => void;
  onOpenLessonExercises?: (lessonNumber: number) => void;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const GrammarView: React.FC<GrammarViewProps> = ({
  readingDisplayMode,
  soundEnabled,
  targetLessonNumber,
  onConsumeTargetLesson,
  onOpenLessonVocab,
  onOpenLessonExercises,
}) => {
  const [sectionTab, setSectionTab] = useState<
    'lessons' | 'counters' | 'particles'
  >('lessons');
  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    GRAMMAR_LESSONS[0].id,
  );
  const [viewMode, setViewMode] = useState<'course' | 'quiz'>('course');

  // Mini-quiz state per lesson
  const [quizSeed, setQuizSeed] = useState(0);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  // Item 9: N5 Counters state
  const [selectedCounterId, setSelectedCounterId] = useState<string>(
    N5_COUNTERS[0].id,
  );
  const [counterMode, setCounterMode] = useState<'table' | 'quiz'>('table');
  const [counterQuizSeed, setCounterQuizSeed] = useState(0);
  const [counterQuizIndex, setCounterQuizIndex] = useState(0);
  const [counterQuizOption, setCounterQuizOption] = useState<string | null>(null);
  const [counterQuizScore, setCounterQuizScore] = useState(0);
  const [counterQuizDone, setCounterQuizDone] = useState(false);

  // Item 11: Side-by-side Particle Comparator state
  const [selectedPairId, setSelectedPairId] = useState<string>(
    PARTICLE_COMPARISONS[0].id,
  );
  const [particleQuizIndex, setParticleQuizIndex] = useState(0);
  const [particleQuizOption, setParticleQuizOption] = useState<string | null>(
    null,
  );
  const [particleQuizScore, setParticleQuizScore] = useState(0);
  const [particleQuizDone, setParticleQuizDone] = useState(false);

  const activeCounter = useMemo(
    () =>
      N5_COUNTERS.find((c) => c.id === selectedCounterId) ?? N5_COUNTERS[0],
    [selectedCounterId],
  );

  const activeCounterQuizList = useMemo(() => {
    void counterQuizSeed;
    return shuffleArray(COUNTER_QUIZ_POOL).map((q) => ({
      ...q,
      options: shuffleArray(q.options),
    }));
  }, [counterQuizSeed]);

  const activeParticlePair = useMemo(
    () =>
      PARTICLE_COMPARISONS.find((p) => p.id === selectedPairId) ??
      PARTICLE_COMPARISONS[0],
    [selectedPairId],
  );

  const currentIndex = useMemo(
    () =>
      Math.max(
        0,
        GRAMMAR_LESSONS.findIndex((l) => l.id === selectedLessonId),
      ),
    [selectedLessonId],
  );

  const lesson: GrammarLesson = GRAMMAR_LESSONS[currentIndex] ?? GRAMMAR_LESSONS[0];

  const activeQuizQuestions = useMemo(() => {
    void quizSeed;
    return shuffleArray(lesson.quiz).map((q) => ({
      ...q,
      options: shuffleArray(q.options),
    }));
  }, [lesson, quizSeed]);

  const resetQuiz = () => {
    setQuizSeed((s) => s + 1);
    setQuizIndex(0);
    setSelectedOption(null);
    setQuizScore(0);
    setQuizFinished(false);
  };

  const selectLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId);
    resetQuiz();
  };

  useEffect(() => {
    if (targetLessonNumber) {
      const target = GRAMMAR_LESSONS.find((l) => l.number === targetLessonNumber);
      if (target) {
        setSectionTab('lessons');
        selectLesson(target.id);
        setViewMode('course');
      }
      onConsumeTargetLesson?.();
    }
  }, [targetLessonNumber]);

  const handlePrevLesson = () => {
    if (currentIndex > 0) {
      selectLesson(GRAMMAR_LESSONS[currentIndex - 1].id);
    }
  };

  const handleNextLesson = () => {
    if (currentIndex < GRAMMAR_LESSONS.length - 1) {
      selectLesson(GRAMMAR_LESSONS[currentIndex + 1].id);
    }
  };

  const currentQuestion = activeQuizQuestions[quizIndex] ?? null;

  const handleSelectAnswer = (option: string) => {
    if (!currentQuestion || selectedOption !== null) return;
    setSelectedOption(option);
    const isCorrect = option === currentQuestion.answer;
    if (isCorrect) {
      setQuizScore((s) => s + 1);
    }
    playFeedbackSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
  };

  const handleAdvanceQuiz = () => {
    if (quizIndex + 1 < activeQuizQuestions.length) {
      setQuizIndex((i) => i + 1);
      setSelectedOption(null);
    } else {
      setQuizFinished(true);
      playFeedbackSound('complete', soundEnabled);
    }
  };

  const handleSpeak = (text: string) => {
    const clean = text.replace(/[（）()«»「」]/g, ' ').trim();
    if (!clean) return;
    speakText(clean, 'ja-JP', {rate: 0.92});
  };

  return (
    <div className="space-y-6">
      {/* Top Grammar Module Switcher: Leçons vs Compteurs N5 (9) vs Comparateur de particules (11) */}
      <div className="grid grid-cols-1 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => setSectionTab('lessons')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
            sectionTab === 'lessons'
              ? 'bg-emerald-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
          }`}
        >
          <BookOpen className="h-4 w-4 shrink-0" />
          <span>Leçons de grammaire (1–16)</span>
        </button>
        <button
          type="button"
          onClick={() => setSectionTab('counters')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
            sectionTab === 'counters'
              ? 'bg-emerald-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
          }`}
        >
          <Hash className="h-4 w-4 shrink-0" />
          <span>Compteurs japonais (助数詞)</span>
        </button>
        <button
          type="button"
          onClick={() => setSectionTab('particles')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
            sectionTab === 'particles'
              ? 'bg-emerald-600 text-white shadow-2xs'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
          }`}
        >
          <Columns2 className="h-4 w-4 shrink-0" />
          <span>Comparateur de particules</span>
        </button>
      </div>

      {sectionTab === 'lessons' && (
        <>
          {/* Header & Lesson Selector */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Programme Japonais · {GRAMMAR_LESSONS.length} leçons de grammaire · Audio intégré
            </div>
            <h1 className="mt-0.5 font-display text-xl font-bold leading-snug text-slate-900 sm:text-2xl dark:text-slate-100">
              {lesson.title}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {lesson.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 shrink-0 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('course')}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'course'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span>Cours</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('quiz')}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'quiz'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5 shrink-0" />
              <span>Quiz ({lesson.quiz.length})</span>
            </button>
          </div>
        </div>

        {/* Aligned Lesson Dropdown + Prev/Next + Linked Vocabulary */}
        <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center dark:border-slate-800">
          <label htmlFor="grammar-lesson-select" className="sr-only">
            Choisir une leçon de grammaire
          </label>
          <div className="w-full min-w-0 flex-1">
            <CustomSelect
              id="grammar-lesson-select"
              ariaLabel="Choisir une leçon de grammaire"
              value={lesson.id}
              onChange={(nextId) => selectLesson(nextId)}
              options={GRAMMAR_LESSONS.map((l) => ({
                value: l.id,
                label: `Leçon ${l.number} — ${l.subtitle}`,
              }))}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={handlePrevLesson}
              aria-label="Leçon précédente"
              className="inline-flex h-[44px] min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" />
              <span>Préc.</span>
            </button>
            <button
              type="button"
              disabled={currentIndex >= GRAMMAR_LESSONS.length - 1}
              onClick={handleNextLesson}
              aria-label="Leçon suivante"
              className="inline-flex h-[44px] min-h-[44px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <span>Suiv.</span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </button>
            {onOpenLessonExercises && (
              <button
                type="button"
                onClick={() => onOpenLessonExercises(lesson.number)}
                className="inline-flex h-[44px] min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap shrink-0 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
              >
                <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Exos L{lesson.number}</span>
              </button>
            )}
            {onOpenLessonVocab && (
              <button
                type="button"
                onClick={() => onOpenLessonVocab(lesson.vocabListId)}
                className="inline-flex h-[44px] min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <BookMarked className="h-3.5 w-3.5 shrink-0" />
                <span>Vocabulaire L{lesson.number}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {viewMode === 'course' ? (
        /* === COURSE CONTENT === */
        <div className="space-y-4">
          {lesson.points.map((point) => (
            <article
              key={`${lesson.id}-${point.number}`}
              className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              {/* Formula Header */}
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 font-jp text-sm font-bold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                  {point.number}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-jp text-base font-bold leading-snug text-slate-900 sm:text-lg dark:text-slate-100">
                    {point.formula}
                  </h2>
                  {point.summary && (
                    <p className="mt-1 text-sm font-medium text-emerald-800 dark:text-emerald-300">
                      {point.summary}
                    </p>
                  )}
                </div>
              </div>

              {/* Rules / Explanation Notes */}
              {point.notes && point.notes.length > 0 && (
                <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-300">
                  {point.notes.map((note, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                      />
                      <span className="font-jp">{note}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Exceptions Callout */}
              {point.exceptions && point.exceptions.length > 0 && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-sm text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Exceptions & remarques</span>
                  </div>
                  <ul className="mt-2 space-y-1 font-jp text-sm leading-relaxed">
                    {point.exceptions.map((ex, idx) => (
                      <li key={idx}>• {ex}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Structured Summary Tables */}
              {point.tables && point.tables.length > 0 && (
                <div className="mt-4 space-y-4">
                  {point.tables.map((table, tIdx) => (
                    <div key={tIdx}>
                      {table.title && (
                        <div className="mb-2 text-xs font-bold text-slate-600 dark:text-slate-400">
                          {table.title}
                        </div>
                      )}
                      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                        <table className="w-full border-collapse text-left text-sm">
                          <thead>
                            <tr className="bg-slate-100 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {table.headers.map((header, hIdx) => (
                                <th
                                  key={hIdx}
                                  className="border-b border-slate-200 px-3.5 py-2.5 whitespace-nowrap dark:border-slate-700"
                                >
                                  {header}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-jp dark:divide-slate-800">
                            {table.rows.map((row, rIdx) => (
                              <tr
                                key={rIdx}
                                className="bg-white odd:bg-white even:bg-slate-50/60 dark:odd:bg-slate-900 dark:even:bg-slate-800/50"
                              >
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className={`px-3.5 py-2.5 text-slate-800 dark:text-slate-200 ${
                                      cIdx === 0 ? 'font-semibold' : ''
                                    }`}
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Interactive Audio Examples */}
              {point.examples && point.examples.length > 0 && (
                <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Exemples (れい) — cliquez sur le haut-parleur pour écouter
                  </div>
                  {point.examples.map((example, eIdx) => (
                    <div
                      key={eIdx}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700/80 dark:bg-slate-800/60"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <JapaneseSentenceDisplay
                            sentence={example.jp}
                            mode={readingDisplayMode}
                            className="text-base font-semibold leading-loose"
                          />
                          {example.translation && (
                            <div className="mt-1 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                              {example.translation}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          aria-label={`Écouter l’exemple : ${example.jp}`}
                          onClick={() => handleSpeak(example.jp)}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 transition-colors hover:border-sky-300 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400 dark:hover:border-sky-500 dark:hover:bg-slate-800"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>

                      {example.replyJp && (
                        <div className="mt-2.5 flex items-start justify-between gap-3 border-t border-slate-200/80 pt-2.5 dark:border-slate-700">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline gap-2">
                              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                →
                              </span>
                              <JapaneseSentenceDisplay
                                sentence={example.replyJp}
                                mode={readingDisplayMode}
                                className="text-sm font-semibold leading-loose sm:text-base"
                              />
                            </div>
                            {example.replyTranslation && (
                              <div className="mt-0.5 pl-5 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                                {example.replyTranslation}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            aria-label={`Écouter la réponse : ${example.replyJp}`}
                            onClick={() => handleSpeak(example.replyJp!)}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 transition-colors hover:border-sky-300 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400 dark:hover:border-sky-500 dark:hover:bg-slate-800"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}

          {/* Bottom Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={handlePrevLesson}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" />
              <span>Leçon précédente</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {onOpenLessonExercises && (
                <button
                  type="button"
                  onClick={() => onOpenLessonExercises(lesson.number)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap shrink-0 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
                >
                  <ClipboardCheck className="h-4 w-4 shrink-0" />
                  <span>Pratiquer dans les Exos (Leçon {lesson.number})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  resetQuiz();
                  setViewMode('quiz');
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <HelpCircle className="h-4 w-4 shrink-0" />
                <span>Tester la Leçon {lesson.number}</span>
              </button>
            </div>

            <button
              type="button"
              disabled={currentIndex >= GRAMMAR_LESSONS.length - 1}
              onClick={handleNextLesson}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <span>Leçon suivante</span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>
      ) : (
        /* === INTERACTIVE GRAMMAR QUIZ === */
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          {quizFinished ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600 dark:text-emerald-400" />
              <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                Quiz Leçon {lesson.number} terminé !
              </h2>
              <p className="mt-2 font-mono text-lg font-bold text-emerald-700 dark:text-emerald-400">
                Score : {quizScore} / {lesson.quiz.length}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={resetQuiz}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <RotateCcw className="h-4 w-4 shrink-0" />
                  <span>Recommencer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('course')}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <BookOpen className="h-4 w-4 shrink-0" />
                  <span>Revoir le cours</span>
                </button>
                {currentIndex < GRAMMAR_LESSONS.length - 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      handleNextLesson();
                      setViewMode('course');
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
                  >
                    <span>Leçon {lesson.number + 1}</span>
                    <ChevronRight className="h-4 w-4 shrink-0" />
                  </button>
                )}
              </div>
            </div>
          ) : currentQuestion ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">
                  Question {quizIndex + 1} / {lesson.quiz.length}
                </span>
                <span className="font-mono tabular-nums">
                  Réussites : {quizScore}
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all dark:bg-emerald-500"
                  style={{
                    width: `${Math.round(((quizIndex + (selectedOption ? 1 : 0)) / lesson.quiz.length) * 100)}%`,
                  }}
                />
              </div>

              <div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {currentQuestion.prompt}
                </p>
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-5 text-center font-jp text-xl font-bold text-slate-900 sm:text-2xl dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100">
                  <span>{currentQuestion.sentenceBefore}</span>
                  <span
                    className={`mx-1 inline-block min-w-[3.5rem] rounded-lg border-2 border-dashed px-2.5 py-0.5 ${
                      selectedOption === null
                        ? 'border-emerald-400 bg-white text-emerald-700 dark:border-emerald-600 dark:bg-slate-900 dark:text-emerald-300'
                        : selectedOption === currentQuestion.answer
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-rose-500 bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                    }`}
                  >
                    {selectedOption ?? '___'}
                  </span>
                  <span>{currentQuestion.sentenceAfter}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {currentQuestion.options.map((opt) => {
                  const isChosen = selectedOption === opt;
                  const isCorrect = opt === currentQuestion.answer;
                  let btnStyle =
                    'border-slate-200 bg-white text-slate-900 hover:border-emerald-400 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-emerald-500';
                  if (selectedOption !== null) {
                    if (isCorrect) {
                      btnStyle =
                        'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200';
                    } else if (isChosen) {
                      btnStyle =
                        'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-200';
                    } else {
                      btnStyle =
                        'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={selectedOption !== null}
                      onClick={() => handleSelectAnswer(opt)}
                      className={`min-h-[52px] rounded-xl border px-4 py-3 font-jp text-base font-bold transition-colors whitespace-nowrap ${btnStyle}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div
                  className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
                    selectedOption === currentQuestion.answer
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                      : 'border-rose-200 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {selectedOption === currentQuestion.answer ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                    <div className="text-sm">
                      <div className="font-bold">
                        {selectedOption === currentQuestion.answer
                          ? 'Bonne réponse !'
                          : `Réponse attendue : ${currentQuestion.answer}`}
                      </div>
                      <div className="mt-0.5 opacity-90">
                        {currentQuestion.explanation}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSpeak(currentQuestion.fullAudioJp)}
                      aria-label="Écouter la phrase complète"
                      className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleAdvanceQuiz}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
                    >
                      <span>
                        {quizIndex + 1 < lesson.quiz.length
                          ? 'Suivante'
                          : 'Voir le bilan'}
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}
        </>
      )}

      {/* === MODULE 2: COMPTEURS JAPONAIS N5 (助数詞 — ITEM 9) === */}
      {sectionTab === 'counters' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Entraîneur JLPT N5 · 9 compteurs essentiels & mutations phonétiques
                </div>
                <h1 className="mt-0.5 font-display text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
                  Compteurs japonais (助数詞 — Josūshi)
                </h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  En japonais, on choisit un suffixe selon la forme ou la nature de ce que l’on compte. Les lectures irrégulières (petit っ, p/b) sont mises en évidence.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 shrink-0 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setCounterMode('table')}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    counterMode === 'table'
                      ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0" />
                  <span>Tableaux (1–10)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCounterMode('quiz');
                    setCounterQuizIndex(0);
                    setCounterQuizOption(null);
                    setCounterQuizScore(0);
                    setCounterQuizDone(false);
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    counterMode === 'quiz'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>Quiz Compteurs ({COUNTER_QUIZ_POOL.length})</span>
                </button>
              </div>
            </div>

            {counterMode === 'table' && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                {N5_COUNTERS.map((c) => {
                  const active = c.id === activeCounter.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCounterId(c.id)}
                      className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-2xs'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span className="font-jp text-sm font-bold">{c.suffix}</span>
                      <span className={active ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}>
                        {c.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {counterMode === 'table' ? (
            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="inline-flex items-center gap-2">
                    <span className="rounded-xl bg-emerald-50 px-3 py-1 font-jp text-xl font-bold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                      {activeCounter.suffix}
                    </span>
                    <div>
                      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                        {activeCounter.title} ({activeCounter.reading})
                      </h2>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Catégorie : {activeCounter.category}
                      </div>
                    </div>
                  </div>
                  <p className="mt-2.5 text-sm text-slate-700 dark:text-slate-300">
                    {activeCounter.description}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs leading-relaxed text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200">
                <span className="font-bold">Astuce phonétique : </span>
                {activeCounter.tip}
              </div>

              {/* 1-10 + ? Interactive Audio Grid */}
              <div>
                <div className="mb-2.5 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <span>Cliquez sur une case pour écouter la prononciation</span>
                  <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span>Lecture irrégulière / euphonique</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
                  {activeCounter.forms.map((form) => (
                    <button
                      key={form.number}
                      type="button"
                      onClick={() => handleSpeak(form.reading)}
                      className={`group flex flex-col items-center justify-between rounded-xl border p-3 text-center transition-colors ${
                        form.irregular
                          ? 'border-amber-300 bg-amber-50/70 hover:border-amber-500 dark:border-amber-700/80 dark:bg-amber-950/35'
                          : 'border-slate-200 bg-slate-50/60 hover:border-emerald-400 hover:bg-white dark:border-slate-800 dark:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between text-[11px] font-bold text-slate-400 dark:text-slate-500">
                        <span>{form.number === '?' ? 'Question' : `${form.number}`}</span>
                        <Volume2 className="h-3.5 w-3.5 text-sky-600 opacity-75 group-hover:opacity-100 dark:text-sky-400" />
                      </div>
                      <div className="mt-1 font-jp text-lg font-bold text-slate-900 dark:text-slate-100">
                        {form.kanji}
                      </div>
                      <div
                        className={`mt-0.5 font-jp text-xs font-bold ${
                          form.irregular
                            ? 'text-amber-800 dark:text-amber-300'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {form.reading}
                      </div>
                      {readingDisplayMode !== 'none' && (
                        <div className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          {form.romaji}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Examples */}
              <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Exemples en contexte
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {activeCounter.examples.map((ex, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <span className="font-jp text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {ex}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleSpeak(ex.replace(/\([^)]*\)/g, ''))
                        }
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                        aria-label="Écouter l'exemple"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ) : (
            /* Counter Quiz Trainer */
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              {counterQuizDone ? (
                <div className="py-6 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600 dark:text-emerald-400" />
                  <h2 className="mt-3 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                    Entraînement aux compteurs terminé !
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                    Score : {counterQuizScore} / {activeCounterQuizList.length}
                  </p>
                  <div className="mt-5 flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setCounterQuizSeed((s) => s + 1);
                        setCounterQuizIndex(0);
                        setCounterQuizOption(null);
                        setCounterQuizScore(0);
                        setCounterQuizDone(false);
                      }}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Recommencer le quiz</span>
                    </button>
                  </div>
                </div>
              ) : (
                (() => {
                  const q = activeCounterQuizList[counterQuizIndex];
                  if (!q) return null;
                  return (
                    <div className="space-y-5">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                        <span>
                          Question {counterQuizIndex + 1} sur{' '}
                          {activeCounterQuizList.length}
                        </span>
                        <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          Score : {counterQuizScore}
                        </span>
                      </div>

                      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-center dark:border-slate-800 dark:bg-slate-800/50">
                        <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          Quel compteur et quelle lecture choisir ?
                        </div>
                        <div className="mt-2 font-display text-lg font-bold text-slate-900 sm:text-xl dark:text-slate-100">
                          « {q.promptFr} »
                        </div>
                        <div className="mt-2 font-jp text-xl font-bold text-slate-800 dark:text-slate-200">
                          {q.contextJp}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {q.options.map((opt) => {
                          const isSelected = counterQuizOption === opt;
                          const isAnswer = opt === q.correctReading;
                          let style =
                            'border-slate-200 bg-white text-slate-900 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';
                          if (counterQuizOption !== null) {
                            if (isAnswer) {
                              style =
                                'border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200';
                            } else if (isSelected) {
                              style =
                                'border-rose-400 bg-rose-50 text-rose-950 dark:bg-rose-950/60 dark:text-rose-200';
                            } else {
                              style =
                                'border-slate-200 bg-slate-50 text-slate-400 opacity-60 dark:border-slate-800 dark:bg-slate-900';
                            }
                          }
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={counterQuizOption !== null}
                              onClick={() => {
                                setCounterQuizOption(opt);
                                const ok = opt === q.correctReading;
                                if (ok) setCounterQuizScore((s) => s + 1);
                                playFeedbackSound(
                                  ok ? 'correct' : 'wrong',
                                  soundEnabled,
                                );
                                handleSpeak(q.correctReading);
                              }}
                              className={`min-h-[52px] rounded-xl border px-4 py-3 font-jp text-base font-bold transition-colors ${style}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>

                      {counterQuizOption !== null && (
                        <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-800 dark:bg-emerald-950/40">
                          <div className="text-sm text-slate-800 dark:text-slate-200">
                            <div className="font-bold">
                              {counterQuizOption === q.correctReading
                                ? `Exact ! ${q.correctKanji} (${q.correctReading})`
                                : `Réponse : ${q.correctKanji} (${q.correctReading})`}
                            </div>
                            <div className="mt-0.5 text-xs opacity-90">
                              {q.explanation}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                counterQuizIndex + 1 <
                                activeCounterQuizList.length
                              ) {
                                setCounterQuizIndex((i) => i + 1);
                                setCounterQuizOption(null);
                              } else {
                                setCounterQuizDone(true);
                                playFeedbackSound('complete', soundEnabled);
                              }
                            }}
                            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 shrink-0"
                          >
                            <span>Suivante</span>
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()
              )}
            </section>
          )}
        </div>
      )}

      {/* === MODULE 3: COMPARATEUR CÔTE À CÔTE DES PARTICULES PROCHES (ITEM 11) === */}
      {sectionTab === 'particles' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              Anti-confusion JLPT N5 · 5 duels de particules + Quiz express à trous
            </div>
            <h1 className="mt-0.5 font-display text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
              Comparateur côte à côte des particules proches
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Visualisez immédiatement la différence entre les particules souvent confondues et testez-vous sur 5 phrases à trous ciblées.
            </p>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              {PARTICLE_COMPARISONS.map((pair) => {
                const active = pair.id === activeParticlePair.id;
                return (
                  <button
                    key={pair.id}
                    type="button"
                    onClick={() => {
                      setSelectedPairId(pair.id);
                      setParticleQuizIndex(0);
                      setParticleQuizOption(null);
                      setParticleQuizScore(0);
                      setParticleQuizDone(false);
                    }}
                    className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
                      active
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-2xs'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span className="font-jp text-sm">{pair.title}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Side-by-Side Comparison Cards */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                {activeParticlePair.title} — {activeParticlePair.subtitle}
              </h2>
              <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs leading-relaxed text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-200">
                <span className="font-bold">Règle d’or : </span>
                {activeParticlePair.summaryTip}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[activeParticlePair.left, activeParticlePair.right].map(
                (side, idx) => (
                  <div
                    key={side.particle + idx}
                    className={`flex flex-col justify-between rounded-2xl border p-4 sm:p-5 ${
                      idx === 0
                        ? 'border-sky-200 bg-sky-50/40 dark:border-sky-900/60 dark:bg-sky-950/20'
                        : 'border-amber-200 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-jp text-2xl font-bold ${
                            idx === 0
                              ? 'bg-sky-600 text-white'
                              : 'bg-amber-600 text-white'
                          }`}
                        >
                          {side.particle}
                        </span>
                        <div>
                          <div className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                            Particule {side.particle} ({side.romaji})
                          </div>
                          <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                            {side.role}
                          </div>
                        </div>
                      </div>

                      <p className="mt-3 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {side.keyRule}
                      </p>

                      <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                        {side.whenToUse.map((item, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                      <div className="min-w-0">
                        <div className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                          {side.exampleJp}
                        </div>
                        {readingDisplayMode !== 'none' && (
                          <div className="font-jp text-xs text-slate-500 dark:text-slate-400">
                            {side.exampleReading}
                          </div>
                        )}
                        <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          {side.exampleFr}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSpeak(side.exampleJp)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400"
                        aria-label="Écouter l'exemple"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ),
              )}
            </div>
          </section>

          {/* Express 5-Question Fill-in-the-Blank Quiz for the selected pair */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Quiz express 5 questions — {activeParticlePair.title}
              </h3>
              <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Score : {particleQuizScore} / {activeParticlePair.quiz.length}
              </span>
            </div>

            {particleQuizDone ? (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 text-center dark:border-emerald-800 dark:bg-emerald-950/35">
                <div className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Duel {activeParticlePair.title} terminé : {particleQuizScore} /{' '}
                  {activeParticlePair.quiz.length}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setParticleQuizIndex(0);
                    setParticleQuizOption(null);
                    setParticleQuizScore(0);
                    setParticleQuizDone(false);
                  }}
                  className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Refaire ces 5 questions</span>
                </button>
              </div>
            ) : (
              (() => {
                const pq = activeParticlePair.quiz[particleQuizIndex];
                if (!pq) return null;
                return (
                  <div className="mt-4 space-y-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-center dark:border-slate-800 dark:bg-slate-800/50">
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Question {particleQuizIndex + 1} /{' '}
                        {activeParticlePair.quiz.length}
                      </div>
                      <div className="mt-2 font-jp text-xl font-bold text-slate-900 dark:text-slate-100">
                        {pq.sentenceBefore}
                        <span className="mx-1 inline-block rounded-lg border-2 border-dashed border-emerald-500 bg-emerald-50 px-3 py-0.5 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          {particleQuizOption ?? '？'}
                        </span>
                        {pq.sentenceAfter}
                      </div>
                      <div className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                        « {pq.translation} »
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {pq.options.map((opt) => {
                        const isSelected = particleQuizOption === opt;
                        const isAnswer = opt === pq.correctParticle;
                        let style =
                          'border-slate-200 bg-white text-slate-900 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';
                        if (particleQuizOption !== null) {
                          if (isAnswer) {
                            style =
                              'border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200';
                          } else if (isSelected) {
                            style =
                              'border-rose-400 bg-rose-50 text-rose-950 dark:bg-rose-950/60 dark:text-rose-200';
                          }
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={particleQuizOption !== null}
                            onClick={() => {
                              setParticleQuizOption(opt);
                              const ok = opt === pq.correctParticle;
                              if (ok) setParticleQuizScore((s) => s + 1);
                              playFeedbackSound(
                                ok ? 'correct' : 'wrong',
                                soundEnabled,
                              );
                              handleSpeak(
                                `${pq.sentenceBefore}${pq.correctParticle}${pq.sentenceAfter}`,
                              );
                            }}
                            className={`min-h-[52px] rounded-xl border px-4 py-3 font-jp text-xl font-bold transition-colors ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {particleQuizOption !== null && (
                      <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-800 dark:bg-emerald-950/40">
                        <div className="text-xs sm:text-sm text-slate-800 dark:text-slate-200">
                          <div className="font-bold">
                            {particleQuizOption === pq.correctParticle
                              ? 'Bonne particule !'
                              : `Particule attendue : ${pq.correctParticle}`}
                          </div>
                          <div className="mt-0.5 opacity-90">
                            {pq.explanation}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              particleQuizIndex + 1 <
                              activeParticlePair.quiz.length
                            ) {
                              setParticleQuizIndex((i) => i + 1);
                              setParticleQuizOption(null);
                            } else {
                              setParticleQuizDone(true);
                              playFeedbackSound('complete', soundEnabled);
                            }
                          }}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 shrink-0"
                        >
                          <span>Suivante</span>
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </section>
        </div>
      )}
    </div>
  );
};
