import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Headphones,
  PenTool,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react';
import {
  HIRAGANA_LIST,
  KANJI_N5_LIST,
  KATAKANA_LIST,
} from '../data/japaneseCurriculum';
import {
  CharacterItem,
  CharacterMastery,
  ScriptCategory,
} from '../types/vocab';
import {getSpeakableTextForCharacter} from '../utils/japaneseScript';
import {playFeedbackSound, speakText, stopSpeaking} from '../utils/speech';
import {StrokeCanvas, StrokeEvaluation} from './StrokeCanvas';

interface KanaKanjiViewProps {
  characterMastery: Record<string, CharacterMastery>;
  soundEnabled: boolean;
  onRecordPractice: (
    charId: string,
    outcome: {traced?: boolean; quizCorrect?: boolean; xpGain?: number},
  ) => void;
}

type QuizKind = 'qcm-reading' | 'qcm-listening' | 'trace-drill';

interface QuizQuestion {
  item: CharacterItem;
  options: CharacterItem[];
  promptType: 'char-to-info' | 'info-to-char' | 'audio-to-char' | 'trace';
}

interface GojuonRow {
  consonant: string;
  group: string;
  cells: (CharacterItem | null)[]; // [a, i, u, e, o]
}

const VOWEL_COLUMNS = ['a', 'i', 'u', 'e', 'o'] as const;

function buildGojuonMatrix(list: CharacterItem[]): GojuonRow[] {
  const byId = new Map(list.map((item) => [item.id, item]));
  const prefix = list[0]?.category === 'katakana' ? 'k' : 'h';
  const get = (suffix: string | null) =>
    suffix ? (byId.get(`${prefix}-${suffix}`) ?? null) : null;

  const rowSpecs: {
    consonant: string;
    group: string;
    suffixes: (string | null)[];
  }[] = [
    {
      consonant: '—',
      group: prefix === 'h' ? 'Ligne A (あ行)' : 'Ligne A (ア行)',
      suffixes: ['a', 'i', 'u', 'e', 'o'],
    },
    {
      consonant: 'k',
      group: prefix === 'h' ? 'Ligne K (か行)' : 'Ligne K (カ行)',
      suffixes: ['ka', 'ki', 'ku', 'ke', 'ko'],
    },
    {
      consonant: 's',
      group: prefix === 'h' ? 'Ligne S (さ行)' : 'Ligne S (サ行)',
      suffixes: ['sa', 'shi', 'su', 'se', 'so'],
    },
    {
      consonant: 't',
      group: prefix === 'h' ? 'Ligne T (た行)' : 'Ligne T (タ行)',
      suffixes: ['ta', 'chi', 'tsu', 'te', 'to'],
    },
    {
      consonant: 'n',
      group: prefix === 'h' ? 'Ligne N (な行)' : 'Ligne N (ナ行)',
      suffixes: ['na', 'ni', 'nu', 'ne', 'no'],
    },
    {
      consonant: 'h',
      group: prefix === 'h' ? 'Ligne H (は行)' : 'Ligne H (ハ行)',
      suffixes: ['ha', 'hi', 'fu', 'he', 'ho'],
    },
    {
      consonant: 'm',
      group: prefix === 'h' ? 'Ligne M (ま行)' : 'Ligne M (マ行)',
      suffixes: ['ma', 'mi', 'mu', 'me', 'mo'],
    },
    {
      consonant: 'y',
      group: prefix === 'h' ? 'Ligne Y (や行)' : 'Ligne Y (ヤ行)',
      suffixes: ['ya', null, 'yu', null, 'yo'],
    },
    {
      consonant: 'r',
      group: prefix === 'h' ? 'Ligne R (ら行)' : 'Ligne R (ラ行)',
      suffixes: ['ra', 'ri', 'ru', 're', 'ro'],
    },
    {
      consonant: 'w',
      group: prefix === 'h' ? 'Ligne W & N (わ行)' : 'Ligne W & N (ワ行)',
      suffixes: ['wa', null, null, null, 'wo'],
    },
    {
      consonant: 'n',
      group: prefix === 'h' ? 'Ligne W & N (わ行)' : 'Ligne W & N (ワ行)',
      suffixes: ['n', null, null, null, null],
    },
  ];

  return rowSpecs.map((r) => ({
    consonant: r.consonant,
    group: r.group,
    cells: r.suffixes.map(get),
  }));
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const KanaKanjiView: React.FC<KanaKanjiViewProps> = ({
  characterMastery,
  soundEnabled,
  onRecordPractice,
}) => {
  const [scriptTab, setScriptTab] = useState<ScriptCategory>('hiragana');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [selectedCharId, setSelectedCharId] = useState<string>(
    HIRAGANA_LIST[0].id,
  );

  // Track which characters have already consumed their single XP attempt in studio
  const [studioXpConsumed, setStudioXpConsumed] = useState<
    Record<string, boolean>
  >({});
  const [studioLastEval, setStudioLastEval] = useState<
    Record<string, StrokeEvaluation>
  >({});

  // Active quiz state
  const [quizKind, setQuizKind] = useState<QuizKind | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState<{
    correct: boolean;
    message: string;
  } | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [quizFinished, setQuizFinished] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const catalog = useMemo(() => {
    if (scriptTab === 'hiragana') return HIRAGANA_LIST;
    if (scriptTab === 'katakana') return KATAKANA_LIST;
    return KANJI_N5_LIST;
  }, [scriptTab]);

  const groups = useMemo(() => {
    const set = new Set<string>();
    catalog.forEach((c) => set.add(c.group));
    return Array.from(set);
  }, [catalog]);

  const filteredCatalog = useMemo(() => {
    if (selectedGroup === 'all') return catalog;
    return catalog.filter((c) => c.group === selectedGroup);
  }, [catalog, selectedGroup]);

  const gojuonRows = useMemo(() => {
    if (scriptTab === 'kanji') return [];
    const allRows = buildGojuonMatrix(catalog);
    if (selectedGroup === 'all') return allRows;
    return allRows.filter((r) => r.group === selectedGroup);
  }, [scriptTab, catalog, selectedGroup]);

  const selectedItem = useMemo(() => {
    return (
      filteredCatalog.find((c) => c.id === selectedCharId) ??
      filteredCatalog[0] ??
      catalog[0]
    );
  }, [filteredCatalog, catalog, selectedCharId]);

  const masteredCount = useMemo(() => {
    return catalog.filter((c) => (characterMastery[c.id]?.score ?? 0) >= 60)
      .length;
  }, [catalog, characterMastery]);

  const speakCharacter = (item: CharacterItem, rate = 0.88) => {
    speakText(getSpeakableTextForCharacter(item), 'ja-JP', {rate});
  };

  const handleSwitchScript = (next: ScriptCategory) => {
    stopSpeaking();
    setScriptTab(next);
    setSelectedGroup('all');
    const first =
      next === 'hiragana'
        ? HIRAGANA_LIST[0]
        : next === 'katakana'
          ? KATAKANA_LIST[0]
          : KANJI_N5_LIST[0];
    setSelectedCharId(first.id);
    setQuizKind(null);
  };

  const startQuiz = (kind: QuizKind) => {
    stopSpeaking();
    const pool = filteredCatalog.length >= 4 ? filteredCatalog : catalog;
    const count = Math.min(8, pool.length);
    const chosen = shuffle(pool).slice(0, count);

    const questions: QuizQuestion[] = chosen.map((item, idx) => {
      const distractors = shuffle(
        catalog.filter((c) => c.id !== item.id && c.romaji !== item.romaji),
      ).slice(0, 3);
      const options = shuffle([item, ...distractors]);

      if (kind === 'qcm-listening') {
        return {item, options, promptType: 'audio-to-char'};
      }
      if (kind === 'trace-drill') {
        return {item, options: [], promptType: 'trace'};
      }
      return {
        item,
        options,
        promptType: idx % 2 === 0 ? 'char-to-info' : 'info-to-char',
      };
    });

    setQuizKind(kind);
    setQuizQuestions(questions);
    setQuizIndex(0);
    setQuizScore(0);
    setQuizFeedback(null);
    setSelectedOptionId(null);
    setQuizFinished(false);

    if (kind === 'qcm-listening' && questions[0]) {
      window.setTimeout(() => {
        speakCharacter(questions[0].item, 0.85);
      }, 220);
    }
  };

  const handleAnswerQCM = (option: CharacterItem) => {
    if (quizFeedback) return;
    const currentQ = quizQuestions[quizIndex];
    if (!currentQ) return;

    const isCorrect = option.id === currentQ.item.id;
    setSelectedOptionId(option.id);
    playFeedbackSound(isCorrect ? 'correct' : 'wrong', soundEnabled);
    onRecordPractice(currentQ.item.id, {quizCorrect: isCorrect});

    if (isCorrect) {
      setQuizScore((s) => s + 1);
      setQuizFeedback({
        correct: true,
        message:
          currentQ.item.category === 'kanji'
            ? `${currentQ.item.char} — ${currentQ.item.meaning} (${currentQ.item.romaji})`
            : `${currentQ.item.char} se prononce « ${currentQ.item.romaji} »`,
      });
    } else {
      setQuizFeedback({
        correct: false,
        message:
          currentQ.item.category === 'kanji'
            ? `Bonne réponse : ${currentQ.item.char} (${currentQ.item.meaning} · ${currentQ.item.romaji})`
            : `Bonne réponse : ${currentQ.item.char} (${currentQ.item.romaji})`,
      });
    }
  };

  const handleNextQuizStep = () => {
    stopSpeaking();
    if (quizIndex + 1 >= quizQuestions.length) {
      playFeedbackSound('complete', soundEnabled);
      setQuizFinished(true);
      return;
    }
    const nextIdx = quizIndex + 1;
    setQuizIndex(nextIdx);
    setQuizFeedback(null);
    setSelectedOptionId(null);

    const nextQ = quizQuestions[nextIdx];
    if (quizKind === 'qcm-listening' && nextQ) {
      window.setTimeout(() => {
        speakCharacter(nextQ.item, 0.85);
      }, 200);
    }
  };

  // === ACTIVE QUIZ MODE ===
  if (quizKind) {
    if (quizFinished) {
      const accuracy = Math.round(
        (quizScore / Math.max(1, quizQuestions.length)) * 100,
      );
      return (
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600 dark:text-emerald-400" />
          <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Session terminée !
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {scriptTab === 'hiragana'
              ? 'Hiragana'
              : scriptTab === 'katakana'
                ? 'Katakana'
                : 'Kanji officiels JLPT N5'}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="font-mono text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                {quizScore} / {quizQuestions.length}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                Bonnes réponses
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {accuracy}%
              </div>
              <div className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                Précision
              </div>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => startQuiz(quizKind)}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>Recommencer</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setQuizKind(null);
              }}
              className="min-h-[46px] rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              Retour au tableau
            </button>
          </div>
        </div>
      );
    }

    const q = quizQuestions[quizIndex];
    const progressPct = Math.round((quizIndex / quizQuestions.length) * 100);

    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              setQuizKind(null);
            }}
            aria-label="Quitter l’exercice"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all dark:bg-emerald-500"
              style={{width: `${Math.max(8, progressPct)}%`}}
            />
          </div>
          <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300 whitespace-nowrap shrink-0">
            {quizIndex + 1} / {quizQuestions.length}
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          {q.promptType === 'trace' ? (
            <div className="space-y-5">
              <div className="text-center">
                <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Défi tracé de mémoire · {q.item.strokes} traits · 1 tentative
                </div>
                <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                  Tracez :{' '}
                  {q.item.category === 'kanji'
                    ? `${q.item.meaning} (${q.item.romaji})`
                    : `« ${q.item.romaji} »`}
                </h2>
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => speakCharacter(q.item, 0.85)}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:text-sky-300 whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Écouter</span>
                  </button>
                </div>
              </div>

              <StrokeCanvas
                key={`quiz-trace-${quizIndex}-${q.item.id}`}
                item={q.item}
                hideGuideInitially={true}
                attemptUsed={Boolean(quizFeedback)}
                onContinue={handleNextQuizStep}
                canContinue={Boolean(quizFeedback)}
                onEvaluated={(res, isFirstAttempt) => {
                  playFeedbackSound(
                    res.passed ? 'correct' : 'wrong',
                    soundEnabled,
                  );
                  if (isFirstAttempt) {
                    onRecordPractice(q.item.id, {
                      traced: res.passed,
                      quizCorrect: res.passed,
                      xpGain: res.passed ? 8 : 0,
                    });
                    if (res.passed) {
                      setQuizScore((s) => s + 1);
                    }
                  }
                  setQuizFeedback({
                    correct: res.passed,
                    message: `${q.item.char} — ${res.message}`,
                  });
                }}
              />
            </div>
          ) : (
            <div className="space-y-6">
              <div className="text-center">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {q.promptType === 'audio-to-char'
                    ? 'Compréhension orale · Choisissez le bon caractère'
                    : q.promptType === 'char-to-info'
                      ? q.item.category === 'kanji'
                        ? 'QCM Kanji · Quel est le sens et la lecture ?'
                        : 'QCM Kana · Quelle est la lecture ?'
                      : 'QCM Reconnaissance · Trouvez le bon caractère'}
                </div>

                {q.promptType === 'audio-to-char' ? (
                  <div className="mt-5 flex justify-center">
                    <button
                      type="button"
                      onClick={() => speakCharacter(q.item, 0.82)}
                      className="inline-flex min-h-[56px] items-center gap-2.5 rounded-2xl bg-sky-600 px-7 py-3 text-base font-semibold text-white hover:bg-sky-700 whitespace-nowrap shrink-0"
                    >
                      <Volume2 className="h-5 w-5 shrink-0" />
                      <span>Écouter la prononciation</span>
                    </button>
                  </div>
                ) : q.promptType === 'char-to-info' ? (
                  <div className="mt-4">
                    <div className="font-jp text-7xl font-medium text-slate-900 dark:text-slate-100">
                      {q.item.char}
                    </div>
                    <button
                      type="button"
                      onClick={() => speakCharacter(q.item, 0.85)}
                      className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Écouter</span>
                    </button>
                  </div>
                ) : (
                  <div className="mt-4">
                    <div className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
                      {q.item.category === 'kanji'
                        ? q.item.meaning
                        : q.item.romaji}
                    </div>
                    {q.item.category === 'kanji' && (
                      <div className="mt-1 font-mono text-sm text-slate-500 dark:text-slate-400">
                        {q.item.romaji}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {q.options.map((opt) => {
                  const isCorrectOpt = opt.id === q.item.id;
                  const isSelected = selectedOptionId === opt.id;
                  let style =
                    'border-slate-200 bg-white text-slate-900 hover:border-emerald-400 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/30';
                  if (quizFeedback) {
                    if (isCorrectOpt) {
                      style =
                        'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-100';
                    } else if (isSelected) {
                      style =
                        'border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-100';
                    } else {
                      style =
                        'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-600';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(quizFeedback)}
                      onClick={() => handleAnswerQCM(opt)}
                      className={`flex min-h-[72px] flex-col items-center justify-center rounded-xl border px-4 py-3 text-center transition-colors ${style}`}
                    >
                      {q.promptType === 'char-to-info' ? (
                        <>
                          <span className="text-base font-bold leading-snug">
                            {opt.category === 'kanji'
                              ? opt.meaning
                              : opt.romaji}
                          </span>
                          {opt.category === 'kanji' && (
                            <span className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400">
                              {opt.romaji}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="font-jp text-3xl font-medium">
                          {opt.char}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Quiz footer bar (only for QCM modes — Défi Tracé keeps validation & Continuer inside the main card) */}
        {quizFeedback && q.promptType !== 'trace' && (
          <div
            role="status"
            className={`flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
              quizFeedback.correct
                ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/50'
                : 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/50'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              {quizFeedback.correct ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              )}
              <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                {quizFeedback.message}
              </span>
            </div>
            <button
              type="button"
              onClick={handleNextQuizStep}
              className="min-h-[44px] rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              Continuer
            </button>
          </div>
        )}
      </div>
    );
  }

  const studioAttemptEval = selectedItem
    ? studioLastEval[selectedItem.id] ?? null
    : null;
  const studioXpUsed = selectedItem
    ? Boolean(studioXpConsumed[selectedItem.id])
    : false;

  // === MAIN KANA & KANJI EXPLORER + STROKE STUDIO ===
  return (
    <div className="space-y-6">
      {/* Header & Script Switcher */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Programmes officiels japonais · Gojūon & Kyōiku 1re année / JLPT N5
            </div>
            <h1 className="mt-0.5 font-display text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
              Écriture : Kana & Kanji
            </h1>
          </div>

          <div className="font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400 whitespace-nowrap shrink-0">
            Maîtrisés : {masteredCount} / {catalog.length}
          </div>
        </div>

        {/* Script tabs (aligned 3-column bar) */}
        <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              {id: 'hiragana' as const, label: 'Hiragana (46)'},
              {id: 'katakana' as const, label: 'Katakana (46)'},
              {
                id: 'kanji' as const,
                label: `Kanji N5 (${KANJI_N5_LIST.length})`,
              },
            ]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSwitchScript(t.id)}
              className={`min-h-[42px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:text-sm ${
                scriptTab === t.id
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Aligned Group filter + 3 Quiz Launchers */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 lg:grid-cols-12 lg:items-center dark:border-slate-800">
          <div className="lg:col-span-4">
            <select
              aria-label="Filtrer par ligne ou thème"
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-800"
            >
              <option
                value="all"
                className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
              >
                {scriptTab === 'kanji'
                  ? 'Tous les thèmes officiels'
                  : 'Toutes les lignes (46)'}
              </option>
              {groups.map((g) => (
                <option
                  key={g}
                  value={g}
                  className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                >
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:col-span-8">
            <button
              type="button"
              onClick={() => startQuiz('qcm-reading')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>QCM Lecture</span>
            </button>
            <button
              type="button"
              onClick={() => startQuiz('qcm-listening')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:text-sky-300 whitespace-nowrap shrink-0"
            >
              <Headphones className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>QCM Écoute</span>
            </button>
            <button
              type="button"
              onClick={() => startQuiz('trace-drill')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <PenTool className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Défi Tracé</span>
            </button>
          </div>
        </div>
      </section>

      {/* Split Workspace: Interactive Stroke Studio + Official Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left/Top: Selected Character Detail & Stroke Practice */}
        {selectedItem && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {selectedItem.grade
                    ? `${selectedItem.grade} · ${selectedItem.jlpt}`
                    : selectedItem.group}
                </div>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="font-jp text-4xl font-bold text-slate-900 dark:text-slate-100">
                    {selectedItem.char}
                  </span>
                  <span className="font-display text-lg font-bold text-emerald-700 dark:text-emerald-400">
                    {selectedItem.category === 'kanji'
                      ? selectedItem.meaning
                      : selectedItem.romaji}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => speakCharacter(selectedItem, 0.85)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:text-sky-300 whitespace-nowrap shrink-0"
              >
                <Volume2 className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>Écouter</span>
              </button>
            </div>

            {selectedItem.category === 'kanji' && (
              <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-800/70">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">
                    On’yomi (音読み)
                  </div>
                  <div className="mt-0.5 font-jp font-semibold text-slate-900 dark:text-slate-100">
                    {selectedItem.onyomi}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">
                    Kun’yomi (訓読み)
                  </div>
                  <div className="mt-0.5 font-jp font-semibold text-slate-900 dark:text-slate-100">
                    {selectedItem.kunyomi}
                  </div>
                </div>
              </div>
            )}

            <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <strong className="text-slate-800 dark:text-slate-100">
                Astuce mémo :
              </strong>{' '}
              {selectedItem.mnemonic}
            </p>

            {/* Interactive Stroke Canvas — free retries, XP awarded on 1st attempt only */}
            <div className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800">
              <StrokeCanvas
                item={selectedItem}
                attemptUsed={studioXpUsed}
                savedEvaluation={studioAttemptEval}
                onEvaluated={(res, isFirstAttempt) => {
                  setStudioLastEval((prev) => ({
                    ...prev,
                    [selectedItem.id]: res,
                  }));
                  playFeedbackSound(
                    res.passed ? 'correct' : 'wrong',
                    soundEnabled,
                  );
                  if (isFirstAttempt) {
                    setStudioXpConsumed((prev) => ({
                      ...prev,
                      [selectedItem.id]: true,
                    }));
                    onRecordPractice(selectedItem.id, {
                      traced: res.passed,
                      xpGain: res.passed ? 8 : 0,
                    });
                  }
                }}
              />
            </div>

            {selectedItem.examples && selectedItem.examples.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Mots d’exemple courants
                </div>
                <div className="mt-2 space-y-2">
                  {selectedItem.examples.map((ex) => (
                    <div
                      key={ex.word}
                      className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70"
                    >
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                          {ex.word}
                        </span>
                        <span className="font-jp text-slate-500 dark:text-slate-400">
                          ({ex.reading})
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-slate-700 dark:text-slate-300">
                          {ex.meaning}
                        </span>
                        <button
                          type="button"
                          aria-label={`Écouter ${ex.word}`}
                          onClick={() =>
                            speakText(ex.reading || ex.word, 'ja-JP', {
                              rate: 0.9,
                            })
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-sky-600 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950/60"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Right/Bottom: Official Gojūon Matrix (for Kana) or Official Kanji Grid */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              {scriptTab === 'hiragana'
                ? 'Tableau officiel Gojūon — Hiragana'
                : scriptTab === 'katakana'
                  ? 'Tableau officiel Gojūon — Katakana'
                  : 'Kanji officiels — Kyōiku 1re année / JLPT N5'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {scriptTab === 'kanji'
                ? 'Cliquez sur un kanji pour l’écouter et pratiquer son tracé.'
                : 'Consonnes en lignes · Voyelles (a, i, u, e, o) en colonnes.'}
            </p>
          </div>

          {scriptTab !== 'kanji' ? (
            /* === OFFICIAL GOJUON MATRIX: Consonants = Rows, Vowels = Columns === */
            <div className="mt-4 space-y-2">
              {/* Vowel Column Headers */}
              <div className="grid grid-cols-[32px_repeat(5,minmax(0,1fr))] items-center gap-1.5 sm:grid-cols-[40px_repeat(5,minmax(0,1fr))] sm:gap-2">
                <div className="text-center font-mono text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  ·
                </div>
                {VOWEL_COLUMNS.map((vowel) => (
                  <div
                    key={vowel}
                    className="rounded-lg bg-slate-50 py-1.5 text-center font-mono text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {vowel}
                  </div>
                ))}
              </div>

              {/* Consonant Rows */}
              {gojuonRows.map((row, rowIdx) => (
                <div
                  key={`${row.consonant}-${rowIdx}`}
                  className="grid grid-cols-[32px_repeat(5,minmax(0,1fr))] items-stretch gap-1.5 sm:grid-cols-[40px_repeat(5,minmax(0,1fr))] sm:gap-2"
                >
                  <div className="flex items-center justify-center rounded-lg bg-slate-50 font-mono text-xs font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                    {row.consonant}
                  </div>

                  {row.cells.map((item, colIdx) => {
                    if (!item) {
                      return (
                        <div
                          key={`empty-${rowIdx}-${colIdx}`}
                          aria-hidden="true"
                          className="min-h-[64px] rounded-xl border border-dashed border-slate-100 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-950/40"
                        />
                      );
                    }

                    const isSelected = selectedItem?.id === item.id;
                    const mastery = characterMastery[item.id]?.score ?? 0;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedCharId(item.id);
                          speakCharacter(item, 0.9);
                        }}
                        className={`flex min-h-[64px] flex-col items-center justify-between rounded-xl border p-1.5 transition-colors sm:p-2 ${
                          isSelected
                            ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-200 dark:border-emerald-500 dark:bg-emerald-950/50 dark:ring-emerald-900'
                            : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-emerald-500 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="mt-0.5 font-jp text-2xl leading-none font-medium text-slate-900 dark:text-slate-100">
                          {item.char}
                        </span>
                        <span className="mt-1 max-w-full truncate font-mono text-[11px] font-medium text-slate-600 dark:text-slate-300">
                          {item.romaji}
                        </span>
                        <span className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                          <span
                            className="block h-full rounded-full bg-emerald-500 transition-all"
                            style={{width: `${mastery}%`}}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            /* === OFFICIAL KANJI GRID === */
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
              {filteredCatalog.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                const mastery = characterMastery[item.id]?.score ?? 0;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedCharId(item.id);
                      speakCharacter(item, 0.9);
                    }}
                    className={`flex min-h-[68px] flex-col items-center justify-between rounded-xl border p-2 transition-colors ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-200 dark:border-emerald-500 dark:bg-emerald-950/50 dark:ring-emerald-900'
                        : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-emerald-500 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="mt-0.5 font-jp text-2xl leading-none font-medium text-slate-900 dark:text-slate-100">
                      {item.char}
                    </span>
                    <span className="mt-1 max-w-full truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {item.meaning}
                    </span>
                    <span className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                      <span
                        className="block h-full rounded-full bg-emerald-500 transition-all"
                        style={{width: `${mastery}%`}}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
