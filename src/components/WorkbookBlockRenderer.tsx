import React, {useMemo, useState} from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Eye,
  HelpCircle,
  RotateCcw,
  Volume2,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import {
  isExerciseAnswerCorrect,
  normalizeExerciseAnswer,
} from '../data/workbookExercises';
import {
  ClassifyBucketsBlock,
  ClassifyNumberPickBlock,
  FillLineSegment,
  FillLinesBlock,
  GrammarCheckBlock,
  PictureGridBlock,
  TableFillBlock,
  WordOrderBlock,
  WorkbookBlock,
  WorkbookSheet,
} from '../data/workbookTypes';
import {
  convertRomajiInputToHiragana,
  finalizeHiraganaInput,
} from '../utils/romajiToHiragana';
import {explainGrammarRuleForCorrection} from '../utils/grammarTooltips';
import {playFeedbackSound, speakText} from '../utils/speech';

export interface GrammarTooltipTriggerProps {
  expectedAnswer: string;
  contextText?: string;
  existingExplanation?: string;
  compact?: boolean;
}

export const GrammarTooltipTrigger: React.FC<GrammarTooltipTriggerProps> = ({
  expectedAnswer,
  contextText,
  existingExplanation,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const tip = useMemo(
    () =>
      explainGrammarRuleForCorrection(
        expectedAnswer,
        contextText,
        existingExplanation,
      ),
    [expectedAnswer, contextText, existingExplanation],
  );

  return (
    <span className="inline-flex flex-col items-start align-middle">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50/90 font-sans font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 dark:border-indigo-700/80 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-900/60 ${
          compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
        }`}
        title="Voir l'explication grammaticale de cette correction"
      >
        <HelpCircle className="h-3 w-3 shrink-0" />
        <span>{open ? 'Masquer règle' : 'Pourquoi ?'}</span>
      </button>
      {open && (
        <span className="mt-1.5 block max-w-md rounded-xl border border-indigo-200 bg-indigo-50/95 p-2.5 text-left font-sans text-xs leading-relaxed text-slate-800 shadow-2xs dark:border-indigo-800 dark:bg-indigo-950/90 dark:text-slate-100">
          <span className="block font-bold text-indigo-900 dark:text-indigo-200">
            {tip.title}
          </span>
          <span className="mt-0.5 block text-slate-700 dark:text-slate-300">
            {tip.rule}
          </span>
          {tip.formula && (
            <span className="mt-1 block font-jp text-[11px] font-medium text-indigo-800 dark:text-indigo-300">
              Structure : {tip.formula}
            </span>
          )}
        </span>
      )}
    </span>
  );
};

export interface SheetAnswersState {
  /** Text inputs (picture-grid, table-fill, fill-lines blank & free) */
  text: Record<string, string>;
  /** Bracket / choice selections */
  brackets: Record<string, 0 | 1>;
  /** Classify-number selections */
  numbers: Record<string, string>;
  /** Classify-buckets placed words: bucketId -> list of word strings */
  buckets: Record<string, string[]>;
  /** Word-order selected token indices per question id */
  wordOrder: Record<string, number[]>;
  /** Whether the sheet has been checked */
  checked: boolean;
}

export const EMPTY_SHEET_STATE: SheetAnswersState = {
  text: {},
  brackets: {},
  numbers: {},
  buckets: {},
  wordOrder: {},
  checked: false,
};

export interface BracketChoiceProps {
  options: [string, string];
  selectedIndex: 0 | 1 | null;
  checked?: boolean;
  correctIndex?: 0 | 1;
  onSelect?: (index: 0 | 1) => void;
  compact?: boolean;
  readOnly?: boolean;
}

export const BracketChoice: React.FC<BracketChoiceProps> = ({
  options,
  selectedIndex,
  checked = false,
  correctIndex,
  onSelect,
  compact = false,
  readOnly = false,
}) => {
  return (
    <span className="inline-flex max-w-full items-stretch align-middle mx-1.5 my-0.5">
      <span
        aria-hidden="true"
        className="w-2 shrink-0 rounded-l-xs border-y-2 border-l-2 border-slate-400 dark:border-slate-500"
      />
      <span className="flex min-w-0 flex-col gap-1 px-1.5 py-1">
        {options.map((opt, idx) => {
          const optionIndex = idx as 0 | 1;
          const isSelected = selectedIndex === optionIndex;
          const isCorrectOption = checked && correctIndex === optionIndex;
          const isWrongSelection =
            checked && isSelected && correctIndex !== undefined && !isCorrectOption;

          let style = readOnly
            ? 'border-transparent text-slate-600 dark:text-slate-400'
            : 'border-transparent text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800';

          if (checked && correctIndex !== undefined) {
            if (isCorrectOption && isSelected) {
              style =
                'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold dark:border-emerald-400 dark:bg-emerald-950/70 dark:text-emerald-200';
            } else if (isWrongSelection) {
              style =
                'border-rose-500 bg-rose-50 text-rose-900 font-bold line-through decoration-rose-500/70 dark:border-rose-400 dark:bg-rose-950/60 dark:text-rose-200';
            } else if (isCorrectOption) {
              style =
                'border-emerald-500 border-dashed bg-emerald-50/50 text-emerald-800 font-bold dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-300';
            } else {
              style = 'border-transparent text-slate-400 dark:text-slate-500';
            }
          } else if (isSelected) {
            style =
              'border-emerald-600 bg-emerald-50/80 text-emerald-900 font-bold dark:border-emerald-400 dark:bg-emerald-950/70 dark:text-emerald-200';
          }

          const sizeClass = compact
            ? 'min-h-[32px] min-w-[36px] px-2.5 py-0.5 text-sm'
            : 'min-h-[36px] px-3 py-1 text-sm sm:text-base';

          if (readOnly) {
            return (
              <span
                key={idx}
                className={`inline-flex max-w-full items-center justify-center rounded-full border-2 text-center font-jp break-words sm:whitespace-nowrap ${sizeClass} ${style}`}
              >
                {opt}
              </span>
            );
          }

          return (
            <button
              key={idx}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect?.(optionIndex)}
              className={`inline-flex max-w-full items-center justify-center rounded-full border-2 text-center font-jp transition-colors break-words sm:whitespace-nowrap ${sizeClass} ${style}`}
            >
              {opt}
            </button>
          );
        })}
      </span>
      <span
        aria-hidden="true"
        className="w-2 shrink-0 rounded-r-xs border-y-2 border-r-2 border-slate-400 dark:border-slate-500"
      />
    </span>
  );
};

interface WorkbookSheetRendererProps {
  sheet: WorkbookSheet;
  sheetState: SheetAnswersState;
  soundEnabled: boolean;
  romajiImeEnabled?: boolean;
  onRecordScore?: (sheetId: string, correct: number, total: number) => void;
  onUpdateState: (updater: (prev: SheetAnswersState) => SheetAnswersState) => void;
}

function speakJapanese(text: string) {
  const clean = text.replace(/[（）()«»「」…・]/g, ' ').trim();
  if (!clean) return;
  speakText(clean, 'ja-JP', {rate: 0.92});
}

export function computeSheetScore(sheet: WorkbookSheet, state: SheetAnswersState) {
  let correct = 0;
  let total = 0;
  let answered = 0;

  for (const block of sheet.blocks) {
    if (block.type === 'grammar-check') {
      for (const item of block.items) {
        for (const seg of item.segments) {
          if (seg.kind === 'bracket') {
            total += 1;
            const sel = state.brackets[seg.id];
            if (sel !== undefined) answered += 1;
            if (sel === seg.correctIndex) correct += 1;
          }
        }
      }
    } else if (block.type === 'picture-grid') {
      for (const item of block.items) {
        total += 1;
        const val = state.text[item.id] ?? '';
        if (val.trim()) answered += 1;
        if (isExerciseAnswerCorrect(val, item.acceptedAnswers)) correct += 1;
      }
    } else if (block.type === 'classify-number') {
      for (const item of block.items) {
        total += 1;
        const val = state.numbers[item.id];
        if (val) answered += 1;
        if (val === item.correctChoice) correct += 1;
      }
    } else if (block.type === 'classify-buckets') {
      for (const bucket of block.buckets) {
        const expectedNorms = new Set(
          bucket.acceptedWords.map((w) => normalizeExerciseAnswer(w)),
        );
        total += bucket.acceptedWords.length;
        const placed = state.buckets[bucket.id] ?? [];
        answered += Math.min(placed.length, bucket.acceptedWords.length);
        const matched = new Set<string>();
        for (const word of placed) {
          const norm = normalizeExerciseAnswer(word);
          if (expectedNorms.has(norm) && !matched.has(norm)) {
            matched.add(norm);
            correct += 1;
          }
        }
      }
    } else if (block.type === 'word-order') {
      for (const item of block.items) {
        total += 1;
        const indices = state.wordOrder[item.id] ?? [];
        if (indices.length > 0) answered += 1;
        const built = indices.map((i) => item.tokens[i] ?? '').join('');
        if (
          indices.length === item.tokens.length &&
          isExerciseAnswerCorrect(built, item.acceptedSentences)
        ) {
          correct += 1;
        }
      }
    } else if (block.type === 'table-fill') {
      for (const row of block.rows) {
        for (const cell of row.cells) {
          if (cell.kind === 'blank') {
            total += 1;
            const val = state.text[cell.id] ?? '';
            if (val.trim()) answered += 1;
            if (isExerciseAnswerCorrect(val, cell.acceptedAnswers)) correct += 1;
          }
        }
      }
    } else if (block.type === 'fill-lines') {
      for (const row of block.rows) {
        for (const seg of row.segments) {
          if (seg.kind === 'blank') {
            total += 1;
            const val = state.text[seg.id] ?? '';
            if (val.trim()) answered += 1;
            if (isExerciseAnswerCorrect(val, seg.acceptedAnswers)) correct += 1;
          }
        }
      }
    }
  }

  return {correct, total, answered};
}

function buildRevealedState(sheet: WorkbookSheet, prev: SheetAnswersState): SheetAnswersState {
  const nextText = {...prev.text};
  const nextBrackets = {...prev.brackets};
  const nextNumbers = {...prev.numbers};
  const nextBuckets = {...prev.buckets};
  const nextWordOrder = {...prev.wordOrder};

  for (const block of sheet.blocks) {
    if (block.type === 'grammar-check') {
      for (const item of block.items) {
        for (const seg of item.segments) {
          if (seg.kind === 'bracket') {
            nextBrackets[seg.id] = seg.correctIndex;
          }
        }
      }
    } else if (block.type === 'picture-grid') {
      for (const item of block.items) {
        nextText[item.id] = item.expectedDisplay;
      }
    } else if (block.type === 'classify-number') {
      for (const item of block.items) {
        nextNumbers[item.id] = item.correctChoice;
      }
    } else if (block.type === 'classify-buckets') {
      for (const bucket of block.buckets) {
        nextBuckets[bucket.id] = [...bucket.acceptedWords];
      }
    } else if (block.type === 'word-order') {
      for (const item of block.items) {
        // Reconstruct token index order matching expectedSentence
        const target = normalizeExerciseAnswer(item.expectedSentence);
        const remaining = item.tokens.map((t, idx) => ({
          idx,
          norm: normalizeExerciseAnswer(t),
        }));
        const order: number[] = [];
        let cursor = 0;
        let safety = 0;
        while (remaining.length > 0 && safety < 30) {
          safety += 1;
          const foundPos = remaining.findIndex((r) =>
            target.slice(cursor).startsWith(r.norm),
          );
          if (foundPos >= 0) {
            const [picked] = remaining.splice(foundPos, 1);
            order.push(picked.idx);
            cursor += picked.norm.length;
          } else {
            const [fallback] = remaining.splice(0, 1);
            order.push(fallback.idx);
          }
        }
        nextWordOrder[item.id] = order;
      }
    } else if (block.type === 'table-fill') {
      for (const row of block.rows) {
        for (const cell of row.cells) {
          if (cell.kind === 'blank') {
            nextText[cell.id] = cell.expectedDisplay;
          }
        }
      }
    } else if (block.type === 'fill-lines') {
      for (const row of block.rows) {
        for (const seg of row.segments) {
          if (seg.kind === 'blank') {
            nextText[seg.id] = seg.expectedDisplay;
          }
        }
      }
    }
  }

  return {
    text: nextText,
    brackets: nextBrackets,
    numbers: nextNumbers,
    buckets: nextBuckets,
    wordOrder: nextWordOrder,
    checked: true,
  };
}

function buildRetryErrorsState(sheet: WorkbookSheet, prev: SheetAnswersState): SheetAnswersState {
  const nextText = {...prev.text};
  const nextBrackets = {...prev.brackets};
  const nextNumbers = {...prev.numbers};
  const nextBuckets = {...prev.buckets};
  const nextWordOrder = {...prev.wordOrder};

  for (const block of sheet.blocks) {
    if (block.type === 'grammar-check') {
      for (const item of block.items) {
        for (const seg of item.segments) {
          if (seg.kind === 'bracket') {
            if (nextBrackets[seg.id] !== seg.correctIndex) {
              delete nextBrackets[seg.id];
            }
          }
        }
      }
    } else if (block.type === 'picture-grid') {
      for (const item of block.items) {
        const val = nextText[item.id] ?? '';
        if (!isExerciseAnswerCorrect(val, item.acceptedAnswers)) {
          nextText[item.id] = '';
        }
      }
    } else if (block.type === 'classify-number') {
      for (const item of block.items) {
        if (nextNumbers[item.id] !== item.correctChoice) {
          delete nextNumbers[item.id];
        }
      }
    } else if (block.type === 'classify-buckets') {
      for (const bucket of block.buckets) {
        const expectedNorms = new Set(
          bucket.acceptedWords.map((w) => normalizeExerciseAnswer(w)),
        );
        const placed = nextBuckets[bucket.id] ?? [];
        nextBuckets[bucket.id] = placed.filter((w) =>
          expectedNorms.has(normalizeExerciseAnswer(w)),
        );
      }
    } else if (block.type === 'word-order') {
      for (const item of block.items) {
        const indices = nextWordOrder[item.id] ?? [];
        const built = indices.map((i) => item.tokens[i] ?? '').join('');
        const ok =
          indices.length === item.tokens.length &&
          isExerciseAnswerCorrect(built, item.acceptedSentences);
        if (!ok) {
          nextWordOrder[item.id] = [];
        }
      }
    } else if (block.type === 'table-fill') {
      for (const row of block.rows) {
        for (const cell of row.cells) {
          if (cell.kind === 'blank') {
            const val = nextText[cell.id] ?? '';
            if (!isExerciseAnswerCorrect(val, cell.acceptedAnswers)) {
              nextText[cell.id] = '';
            }
          }
        }
      }
    } else if (block.type === 'fill-lines') {
      for (const row of block.rows) {
        for (const seg of row.segments) {
          if (seg.kind === 'blank') {
            const val = nextText[seg.id] ?? '';
            if (!isExerciseAnswerCorrect(val, seg.acceptedAnswers)) {
              nextText[seg.id] = '';
            }
          }
        }
      }
    }
  }

  return {
    text: nextText,
    brackets: nextBrackets,
    numbers: nextNumbers,
    buckets: nextBuckets,
    wordOrder: nextWordOrder,
    checked: false,
  };
}

export const WorkbookSheetRenderer: React.FC<WorkbookSheetRendererProps> = ({
  sheet,
  sheetState,
  soundEnabled,
  romajiImeEnabled = false,
  onRecordScore,
  onUpdateState,
}) => {
  const [focusedInputId, setFocusedInputId] = useState<string | null>(null);
  const [activeBucketByBlock, setActiveBucketByBlock] = useState<Record<string, string>>({});
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const baseUrl = import.meta.env.BASE_URL || '/';
  const resolveImage = (filename: string) => `${baseUrl}assets/exercises/${filename}`;

  const score = useMemo(() => computeSheetScore(sheet, sheetState), [sheet, sheetState]);
  const isGrammarCheckOnly =
    sheet.blocks.length === 1 && sheet.blocks[0].type === 'grammar-check';

  const handleCheck = () => {
    const finalizedText: Record<string, string> = {};
    for (const [k, v] of Object.entries(sheetState.text)) {
      finalizedText[k] = romajiImeEnabled ? finalizeHiraganaInput(v) : v;
    }
    const nextState = {
      ...sheetState,
      text: finalizedText,
      checked: true,
    };
    const finalScore = computeSheetScore(sheet, nextState);
    onUpdateState(() => nextState);
    onRecordScore?.(sheet.id, finalScore.correct, finalScore.total);
    if (finalScore.total > 0) {
      const ratio = finalScore.correct / finalScore.total;
      playFeedbackSound(
        ratio >= 0.8 ? 'complete' : ratio >= 0.5 ? 'correct' : 'wrong',
        soundEnabled,
      );
    }
  };

  const handleRetryErrors = () => {
    onUpdateState((prev) => buildRetryErrorsState(sheet, prev));
    playFeedbackSound('tap', soundEnabled);
  };

  const handleReveal = () => {
    onUpdateState((prev) => buildRevealedState(sheet, prev));
    onRecordScore?.(sheet.id, score.total, score.total);
  };

  const handleReset = () => {
    onUpdateState(() => ({...EMPTY_SHEET_STATE}));
    setFocusedInputId(null);
  };

  const setTextValue = (id: string, value: string) => {
    const transformed = romajiImeEnabled ? convertRomajiInputToHiragana(value) : value;
    onUpdateState((prev) => ({
      ...prev,
      text: {...prev.text, [id]: transformed},
      checked: false,
    }));
  };

  const finalizeTextValue = (id: string, value: string) => {
    if (!romajiImeEnabled) return;
    const finalized = finalizeHiraganaInput(value);
    if (finalized !== value) {
      onUpdateState((prev) => ({
        ...prev,
        text: {...prev.text, [id]: finalized},
      }));
    }
  };

  const setBracketValue = (id: string, idx: 0 | 1) => {
    onUpdateState((prev) => ({
      ...prev,
      brackets: {...prev.brackets, [id]: idx},
    }));
  };

  // -------------------------------------------------------------------------
  // 1. GRAMMAR CHECK BLOCK (/10 QCM)
  // -------------------------------------------------------------------------
  const renderGrammarCheckBlock = (block: GrammarCheckBlock) => {
    return (
      <section
        key={block.id}
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-jp text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
              文法チェックシート — Choisissez l’option correcte dans chaque crochet
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Cliquez sur la bonne réponse pour l’entourer ({score.answered}/{block.totalPoints} répondues).
            </p>
          </div>

          <div className="flex min-w-[104px] items-center justify-center rounded-xl border-2 border-slate-300 bg-slate-50 px-4 py-2 font-mono text-lg font-bold text-slate-900 tabular-nums dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
            <span
              className={
                sheetState.checked
                  ? score.correct >= Math.ceil(block.totalPoints * 0.8)
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : score.correct >= Math.ceil(block.totalPoints * 0.5)
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-400 dark:text-slate-500'
              }
            >
              {sheetState.checked ? score.correct : '—'}
            </span>
            <span className="ml-1 text-slate-500 dark:text-slate-400">
              / {block.totalPoints}
            </span>
          </div>
        </div>

        {/* Example row if present in PDF */}
        {block.example && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex flex-wrap items-center gap-y-1 font-jp text-sm text-slate-900 sm:text-base dark:text-slate-100">
              <span className="mr-1.5 font-bold text-slate-500 dark:text-slate-400">
                れい：
              </span>
              {block.example.segments.map((seg, idx) => {
                if (seg.kind === 'speaker') {
                  return (
                    <strong key={idx} className="mr-1 text-slate-700 dark:text-slate-300">
                      {seg.text}
                    </strong>
                  );
                }
                if (seg.kind === 'text') {
                  return <span key={idx}>{seg.text}</span>;
                }
                return (
                  <BracketChoice
                    key={idx}
                    options={seg.options}
                    selectedIndex={seg.correctIndex}
                    checked={true}
                    correctIndex={seg.correctIndex}
                    readOnly
                  />
                );
              })}
            </div>
            <button
              type="button"
              aria-label="Écouter l’exemple"
              onClick={() => speakJapanese(block.example!.audioJp)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Questions */}
        <div className="mt-4 space-y-3">
          {block.items.map((item) => {
            const brackets = item.segments.filter((s) => s.kind === 'bracket');
            const allCorrect = brackets.every((b) =>
              b.kind === 'bracket'
                ? sheetState.brackets[b.id] === b.correctIndex
                : true,
            );
            const showStatus = sheetState.checked;

            return (
              <div
                key={item.id}
                className={`rounded-xl border p-4 transition-colors ${
                  !showStatus
                    ? 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/40'
                    : allCorrect
                      ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-800/80 dark:bg-emerald-950/30'
                      : 'border-rose-200 bg-rose-50/50 dark:border-rose-800/80 dark:bg-rose-950/30'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 font-jp text-sm leading-relaxed text-slate-900 sm:text-base dark:text-slate-100">
                    <div className="flex flex-wrap items-center gap-y-1">
                      <span className="mr-2 font-mono text-sm font-bold text-slate-500 tabular-nums dark:text-slate-400">
                        {item.number}.
                      </span>
                      {item.segments.map((seg, sIdx) => {
                        if (seg.kind === 'br') {
                          return <span key={sIdx} className="basis-full h-0.5" />;
                        }
                        if (seg.kind === 'speaker') {
                          return (
                            <strong
                              key={sIdx}
                              className="mr-1 text-slate-700 dark:text-slate-300"
                            >
                              {seg.text}
                            </strong>
                          );
                        }
                        if (seg.kind === 'text') {
                          return <span key={sIdx}>{seg.text}</span>;
                        }
                        const selected = sheetState.brackets[seg.id] ?? null;
                        return (
                          <BracketChoice
                            key={seg.id}
                            options={seg.options}
                            selectedIndex={selected}
                            checked={showStatus}
                            correctIndex={seg.correctIndex}
                            onSelect={(idx) => setBracketValue(seg.id, idx)}
                          />
                        );
                      })}
                    </div>

                    {showStatus && (
                      <div className="mt-2.5 flex flex-wrap items-start gap-2 pt-1 font-sans text-xs sm:text-sm">
                        {allCorrect ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                        )}
                        <span
                          className={
                            allCorrect
                              ? 'text-emerald-900 dark:text-emerald-200'
                              : 'text-rose-900 dark:text-rose-200'
                          }
                        >
                          {!allCorrect && (
                            <strong className="mr-1.5 font-jp">
                              Réponse :{' '}
                              {brackets
                                .map((b) =>
                                  b.kind === 'bracket' ? b.options[b.correctIndex] : '',
                                )
                                .join(' / ')}{' '}
                              —
                            </strong>
                          )}
                          {item.explanationFr}
                        </span>
                        {!allCorrect && (
                          <GrammarTooltipTrigger
                            expectedAnswer={brackets
                              .map((b) =>
                                b.kind === 'bracket' ? b.options[b.correctIndex] : '',
                              )
                              .join(' ')}
                            contextText={item.fullAudioJp}
                            existingExplanation={item.explanationFr}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label={`Écouter la question ${item.number}`}
                    onClick={() => speakJapanese(item.fullAudioJp)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 transition-colors hover:border-sky-300 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400 dark:hover:bg-slate-800"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  // -------------------------------------------------------------------------
  // 2. PICTURE GRID BLOCK
  // -------------------------------------------------------------------------
  const renderPictureGridBlock = (block: PictureGridBlock) => {
    const gridCols =
      block.columns === 2
        ? 'sm:grid-cols-2'
        : block.columns === 3
          ? 'sm:grid-cols-2 lg:grid-cols-3'
          : 'sm:grid-cols-2 lg:grid-cols-4';

    const usedWords = new Set<string>();
    if (block.wordBank) {
      for (const item of block.items) {
        const val = normalizeExerciseAnswer(sheetState.text[item.id] ?? '');
        if (!val) continue;
        for (const chip of block.wordBank) {
          if (val.includes(normalizeExerciseAnswer(chip.text))) {
            usedWords.add(chip.id);
          }
        }
      }
    }

    const handleGridChipClick = (chipText: string) => {
      speakJapanese(chipText);
      const validIds = new Set(block.items.map((i) => i.id));
      const targetId =
        focusedInputId && validIds.has(focusedInputId)
          ? focusedInputId
          : block.items.find((i) => !(sheetState.text[i.id] ?? '').trim())?.id ??
            block.items[0]?.id;
      if (!targetId) return;
      setTextValue(targetId, chipText);
      const nextEmpty = block.items.find(
        (i) => i.id !== targetId && !(sheetState.text[i.id] ?? '').trim(),
      );
      setFocusedInputId(nextEmpty?.id ?? null);
    };

    return (
      <section
        key={block.id}
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        {block.title && (
          <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
            {block.title}
          </h2>
        )}
        {block.instruction && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {block.instruction}
          </p>
        )}

        {block.wordBank && block.wordBank.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-300 bg-slate-50/80 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Banque de mots (cliquez pour placer dans la case active ou saisissez au clavier) :
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {block.wordBank.map((chip) => {
                const isUsed = usedWords.has(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    disabled={chip.usedInExample}
                    onClick={() => handleGridChipClick(chip.text)}
                    className={`inline-flex min-h-[38px] items-center rounded-lg border px-3 py-1.5 font-jp text-sm font-semibold transition-colors whitespace-nowrap ${
                      chip.usedInExample
                        ? 'border-slate-200 bg-slate-100 text-slate-400 line-through dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500'
                        : isUsed
                          ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                          : 'border-slate-200 bg-white text-slate-900 hover:border-emerald-400 hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-emerald-500'
                    }`}
                  >
                    {chip.text}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {block.image && !brokenImages[block.image] && (
          <div className="mt-5 flex justify-center">
            <div className="max-w-full overflow-hidden rounded-xl border border-slate-200 bg-white p-3 sm:p-4 dark:border-slate-700">
              <img
                src={resolveImage(block.image)}
                alt={block.imageAlt || block.title || 'Illustration exercice'}
                referrerPolicy="no-referrer"
                onError={() =>
                  setBrokenImages((prev) => ({...prev, [block.image!]: true}))
                }
                className="mx-auto max-h-[420px] max-w-full w-auto object-contain"
              />
            </div>
          </div>
        )}

        <div className={`mt-5 grid grid-cols-1 gap-3 ${gridCols}`}>
          {block.example && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="font-jp text-xs font-semibold text-slate-500 dark:text-slate-400">
                {block.example.marker}
              </div>
              <div className="mt-2 flex items-center justify-between gap-1 font-jp text-sm font-bold text-slate-800 dark:text-slate-100">
                <span>（{block.example.value}）</span>
                {block.example.audioJp && (
                  <button
                    type="button"
                    aria-label={`Écouter ${block.example.value}`}
                    onClick={() => speakJapanese(block.example!.audioJp!)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-sky-600 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-slate-700"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {block.items.map((item) => {
            const val = sheetState.text[item.id] ?? '';
            const isOk = isExerciseAnswerCorrect(val, item.acceptedAnswers);
            const isFocused = focusedInputId === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-3 transition-colors ${
                  sheetState.checked
                    ? isOk
                      ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-700 dark:bg-emerald-950/30'
                      : 'border-rose-300 bg-rose-50/50 dark:border-rose-700 dark:bg-rose-950/30'
                    : isFocused
                      ? 'border-emerald-500 bg-white dark:border-emerald-500 dark:bg-slate-900'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <label
                    htmlFor={`input-${item.id}`}
                    className="font-jp text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {item.marker} {item.prefix ?? ''}
                  </label>
                  {item.audioJp && sheetState.checked && (
                    <button
                      type="button"
                      aria-label={`Écouter ${item.expectedDisplay}`}
                      onClick={() => speakJapanese(item.audioJp!)}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-sky-600 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-slate-800"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="mt-1.5 flex items-center gap-1 font-jp text-sm">
                  <span className="text-slate-400">（</span>
                  <input
                    id={`input-${item.id}`}
                    type="text"
                    value={val}
                    onFocus={() => setFocusedInputId(item.id)}
                    onChange={(e) => setTextValue(item.id, e.target.value)}
                    onBlur={(e) => finalizeTextValue(item.id, e.target.value)}
                    placeholder="…"
                    className="min-h-[36px] w-full min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-center font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                  />
                  <span className="text-slate-400">）</span>
                  {item.suffix && (
                    <span className="text-xs text-slate-600 dark:text-slate-300">
                      {item.suffix}
                    </span>
                  )}
                </div>
                {sheetState.checked && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                    {isOk ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        Correct
                      </span>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1 font-jp font-semibold text-rose-700 dark:text-rose-400">
                          <XCircle className="h-3.5 w-3.5 shrink-0" />
                          {item.expectedDisplay}
                        </span>
                        <GrammarTooltipTrigger
                          expectedAnswer={item.expectedDisplay}
                          contextText={`${item.prefix ?? ''}${item.expectedDisplay}${item.suffix ?? ''}`}
                          compact
                        />
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  // -------------------------------------------------------------------------
  // 3. CLASSIFY NUMBER PICK BLOCK (e.g. 2-2)
  // -------------------------------------------------------------------------
  const renderClassifyNumberBlock = (block: ClassifyNumberPickBlock) => {
    return (
      <section
        key={block.id}
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        {block.title && (
          <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
            {block.title}
          </h2>
        )}
        {block.instruction && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {block.instruction}
          </p>
        )}

        {/* Reference Legend Box */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 rounded-xl border border-slate-300 bg-slate-50/80 p-4 sm:grid-cols-3 dark:border-slate-700 dark:bg-slate-800/60">
          {block.legend.map((entry) => (
            <div
              key={entry.code}
              className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                Groupe {entry.code}
              </div>
              <div className="mt-1 font-jp text-sm font-semibold text-slate-900 dark:text-slate-100">
                {entry.formula}
              </div>
              {entry.reply && (
                <div className="mt-1 font-jp text-xs text-slate-500 dark:text-slate-400">
                  {entry.reply}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Example */}
        {block.example && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="font-jp text-sm font-semibold text-slate-900 sm:text-base dark:text-slate-100">
              <span className="mr-2 text-slate-500 dark:text-slate-400">れい：</span>
              {block.example.text}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400">
                （ {block.example.answer} ）
              </span>
              {block.example.audioJp && (
                <button
                  type="button"
                  aria-label="Écouter l’exemple"
                  onClick={() => speakJapanese(block.example!.audioJp!)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Questions */}
        <div className="mt-4 space-y-2.5">
          {block.items.map((item) => {
            const selected = sheetState.numbers[item.id] ?? '';
            const isOk = selected === item.correctChoice;
            const showStatus = sheetState.checked;
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  !showStatus
                    ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    : isOk
                      ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-800/80 dark:bg-emerald-950/30'
                      : 'border-rose-200 bg-rose-50/50 dark:border-rose-800/80 dark:bg-rose-950/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 font-jp text-sm font-medium text-slate-900 sm:text-base dark:text-slate-100">
                    <span className="mr-1.5 font-bold text-slate-500 dark:text-slate-400">
                      {item.marker}
                    </span>
                    {item.text}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-slate-400">（</span>
                    {block.choices.map((choice) => {
                      const active = selected === choice;
                      const isCorrectBtn = showStatus && choice === item.correctChoice;
                      const isWrongBtn = showStatus && active && !isOk;
                      return (
                        <button
                          key={choice}
                          type="button"
                          onClick={() =>
                            onUpdateState((prev) => ({
                              ...prev,
                              numbers: {...prev.numbers, [item.id]: choice},
                            }))
                          }
                          className={`flex h-9 w-9 items-center justify-center rounded-lg border font-mono text-sm font-bold transition-colors ${
                            isWrongBtn
                              ? 'border-rose-500 bg-rose-100 text-rose-800 dark:border-rose-400 dark:bg-rose-950/70 dark:text-rose-200'
                              : isCorrectBtn
                                ? 'border-emerald-600 bg-emerald-100 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-950/70 dark:text-emerald-200'
                                : active
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {choice}
                        </button>
                      );
                    })}
                    <span className="text-slate-400">）</span>
                    {item.audioJp && (
                      <button
                        type="button"
                        aria-label={`Écouter ${item.marker}`}
                        onClick={() => speakJapanese(item.audioJp!)}
                        className="ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {showStatus && !isOk && (
                  <div className="mt-2 flex flex-wrap items-start gap-2 text-xs text-rose-800 dark:text-rose-300">
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      Réponse : <strong>{item.correctChoice}</strong>
                      {item.explanationFr ? ` — ${item.explanationFr}` : ''}
                    </span>
                    <GrammarTooltipTrigger
                      expectedAnswer={item.text}
                      contextText={item.text}
                      existingExplanation={item.explanationFr}
                      compact
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  // -------------------------------------------------------------------------
  // 4. CLASSIFY BUCKETS BLOCK (tap-to-place chips into groups)
  // -------------------------------------------------------------------------
  const renderClassifyBucketsBlock = (block: ClassifyBucketsBlock) => {
    const activeBucketId = activeBucketByBlock[block.id] ?? block.buckets[0]?.id ?? '';

    // Track placed words across all buckets (for !allowReuse)
    const placedNormCounts = new Map<string, number>();
    for (const bucket of block.buckets) {
      for (const word of sheetState.buckets[bucket.id] ?? []) {
        const n = normalizeExerciseAnswer(word);
        placedNormCounts.set(n, (placedNormCounts.get(n) ?? 0) + 1);
      }
    }

    const handlePlaceWord = (word: string) => {
      speakJapanese(word);
      const targetBucket =
        block.buckets.find((b) => b.id === activeBucketId) ?? block.buckets[0];
      if (!targetBucket) return;

      onUpdateState((prev) => {
        const currentList = prev.buckets[targetBucket.id] ?? [];
        const normWord = normalizeExerciseAnswer(word);
        // Prevent duplicate inside same bucket
        if (currentList.some((w) => normalizeExerciseAnswer(w) === normWord)) {
          return prev;
        }
        // If bucket is full, find first bucket with room
        let chosenBucket = targetBucket;
        if (currentList.length >= targetBucket.slotCount) {
          const openBucket = block.buckets.find(
            (b) =>
              (prev.buckets[b.id] ?? []).length < b.slotCount &&
              !(prev.buckets[b.id] ?? []).some(
                (w) => normalizeExerciseAnswer(w) === normWord,
              ),
          );
          if (!openBucket) return prev;
          chosenBucket = openBucket;
        }
        const nextBuckets = {...prev.buckets};
        // If reuse not allowed, remove from any other bucket first
        if (!block.allowReuse) {
          for (const b of block.buckets) {
            if (b.id !== chosenBucket.id && nextBuckets[b.id]) {
              nextBuckets[b.id] = nextBuckets[b.id].filter(
                (w) => normalizeExerciseAnswer(w) !== normWord,
              );
            }
          }
        }
        nextBuckets[chosenBucket.id] = [
          ...(nextBuckets[chosenBucket.id] ?? []),
          word,
        ];
        return {
          ...prev,
          buckets: nextBuckets,
          checked: false,
        };
      });
    };

    const handleRemoveWord = (bucketId: string, wordIdx: number) => {
      onUpdateState((prev) => {
        const list = [...(prev.buckets[bucketId] ?? [])];
        list.splice(wordIdx, 1);
        return {
          ...prev,
          buckets: {...prev.buckets, [bucketId]: list},
          checked: false,
        };
      });
    };

    return (
      <section
        key={block.id}
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        {block.title && (
          <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
            {block.title}
          </h2>
        )}
        {block.instruction && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {block.instruction}
          </p>
        )}

        {/* Word Bank */}
        <div className="mt-4 rounded-xl border border-slate-300 bg-slate-50/80 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Sélectionnez une catégorie ci-dessous puis cliquez sur les mots à y classer :
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {block.wordBank.map((chip) => {
              const isPlacedElsewhere =
                !block.allowReuse &&
                (placedNormCounts.get(normalizeExerciseAnswer(chip.text)) ?? 0) > 0;
              return (
                <button
                  key={chip.id}
                  type="button"
                  disabled={chip.usedInExample}
                  onClick={() => handlePlaceWord(chip.text)}
                  className={`inline-flex min-h-[40px] items-center rounded-lg border px-3 py-1.5 font-jp text-sm font-semibold transition-colors whitespace-nowrap ${
                    chip.usedInExample
                      ? 'border-slate-200 bg-slate-100 text-slate-400 line-through dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500'
                      : isPlacedElsewhere
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 line-through hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-emerald-400 hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-emerald-500'
                  }`}
                >
                  {chip.text}
                </button>
              );
            })}
          </div>
          {block.exampleNote && (
            <div className="mt-3 border-t border-slate-200 pt-2.5 font-jp text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-400">
              {block.exampleNote}
            </div>
          )}
        </div>

        {/* Buckets Grid */}
        <div
          className={`mt-4 grid grid-cols-1 gap-3 ${
            block.buckets.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-2'
          }`}
        >
          {block.buckets.map((bucket) => {
            const isActive = activeBucketId === bucket.id;
            const placed = sheetState.buckets[bucket.id] ?? [];
            const acceptedNorms = new Set(
              bucket.acceptedWords.map((w) => normalizeExerciseAnswer(w)),
            );
            const missingWords = sheetState.checked
              ? bucket.acceptedWords.filter(
                  (aw) =>
                    !placed.some(
                      (pw) =>
                        normalizeExerciseAnswer(pw) === normalizeExerciseAnswer(aw),
                    ),
                )
              : [];

            return (
              <div
                key={bucket.id}
                onClick={() =>
                  setActiveBucketByBlock((prev) => ({
                    ...prev,
                    [block.id]: bucket.id,
                  }))
                }
                className={`cursor-pointer rounded-xl border-2 p-4 transition-colors ${
                  isActive
                    ? 'border-emerald-500 bg-emerald-50/30 dark:border-emerald-500 dark:bg-emerald-950/20'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-jp text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
                      {bucket.title}
                    </div>
                    {bucket.subtitle && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {bucket.subtitle}
                      </div>
                    )}
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                    {placed.length}/{bucket.slotCount}
                  </span>
                </div>

                {/* Placed slots */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {bucket.exampleWords?.map((ex, exIdx) => (
                    <span
                      key={`ex-${exIdx}`}
                      className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 font-jp text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      れい：{ex}
                    </span>
                  ))}

                  {placed.map((word, wIdx) => {
                    const isWordOk = acceptedNorms.has(
                      normalizeExerciseAnswer(word),
                    );
                    return (
                      <button
                        key={`${word}-${wIdx}`}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveWord(bucket.id, wIdx);
                        }}
                        title="Cliquer pour retirer"
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 font-jp text-xs font-semibold transition-colors sm:text-sm ${
                          !sheetState.checked
                            ? 'border-emerald-300 bg-white text-emerald-900 hover:bg-rose-50 hover:border-rose-300 dark:border-emerald-700 dark:bg-slate-800 dark:text-emerald-200'
                            : isWordOk
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                              : 'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-200'
                        }`}
                      >
                        <span>{word}</span>
                        <X className="h-3 w-3 opacity-60" />
                      </button>
                    );
                  })}

                  {Array.from({
                    length: Math.max(0, bucket.slotCount - placed.length),
                  }).map((_, sIdx) => (
                    <span
                      key={`empty-${sIdx}`}
                      className="inline-flex min-h-[34px] min-w-[72px] items-center justify-center rounded-lg border border-dashed border-slate-300 px-2 text-xs text-slate-400 dark:border-slate-700 dark:text-slate-600"
                    >
                      [ &nbsp;&nbsp;&nbsp; ]
                    </span>
                  ))}
                </div>

                {sheetState.checked && missingWords.length > 0 && (
                  <div className="mt-2.5 text-xs text-rose-700 dark:text-rose-300">
                    Manquant :{' '}
                    <span className="font-jp font-semibold">
                      {missingWords.join('、')}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  // -------------------------------------------------------------------------
  // 5. WORD ORDER BLOCK (e.g. 6-5)
  // -------------------------------------------------------------------------
  const renderWordOrderBlock = (block: WordOrderBlock) => {
    return (
      <section
        key={block.id}
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        {block.title && (
          <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
            {block.title}
          </h2>
        )}
        {block.instruction && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {block.instruction}
          </p>
        )}

        {/* Example */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="space-y-1 font-jp text-sm text-slate-900 dark:text-slate-100">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              れい：{block.example.tokens.join(' ／ ')}
            </div>
            <div className="font-semibold sm:text-base">
              → {block.example.result}
            </div>
          </div>
          <button
            type="button"
            aria-label="Écouter l’exemple"
            onClick={() => speakJapanese(block.example.audioJp)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
          >
            <Volume2 className="h-4 w-4" />
          </button>
        </div>

        {/* Questions */}
        <div className="mt-4 space-y-4">
          {block.items.map((item) => {
            const chosenIndices = sheetState.wordOrder[item.id] ?? [];
            const builtSentence = chosenIndices
              .map((idx) => item.tokens[idx] ?? '')
              .join('');
            const isOk =
              chosenIndices.length === item.tokens.length &&
              isExerciseAnswerCorrect(builtSentence, item.acceptedSentences);

            const toggleToken = (tokenIdx: number) => {
              onUpdateState((prev) => {
                const cur = prev.wordOrder[item.id] ?? [];
                const next = cur.includes(tokenIdx)
                  ? cur.filter((i) => i !== tokenIdx)
                  : [...cur, tokenIdx];
                return {
                  ...prev,
                  wordOrder: {...prev.wordOrder, [item.id]: next},
                  checked: false,
                };
              });
            };

            return (
              <div
                key={item.id}
                className={`rounded-xl border p-4 transition-colors ${
                  !sheetState.checked
                    ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    : isOk
                      ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-800/80 dark:bg-emerald-950/25'
                      : 'border-rose-200 bg-rose-50/40 dark:border-rose-800/80 dark:bg-rose-950/25'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-500 tabular-nums dark:text-slate-400">
                      {item.number}.
                    </span>
                    {item.tokens.map((tok, tIdx) => {
                      const used = chosenIndices.includes(tIdx);
                      return (
                        <button
                          key={tIdx}
                          type="button"
                          onClick={() => toggleToken(tIdx)}
                          className={`min-h-[38px] rounded-lg border px-3 py-1.5 font-jp text-sm font-semibold transition-colors ${
                            used
                              ? 'border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-500'
                              : 'border-slate-300 bg-slate-50 text-slate-900 hover:border-emerald-500 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-emerald-500'
                          }`}
                        >
                          {tok}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    aria-label={`Écouter la phrase ${item.number}`}
                    onClick={() => speakJapanese(item.audioJp)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Built answer tray */}
                <div className="mt-3 flex min-h-[48px] flex-wrap items-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/40">
                  {chosenIndices.length === 0 ? (
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      Cliquez sur les étiquettes dans le bon ordre pour former la phrase…
                    </span>
                  ) : (
                    chosenIndices.map((tokIdx, pos) => (
                      <button
                        key={`${tokIdx}-${pos}`}
                        type="button"
                        onClick={() => toggleToken(tokIdx)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-emerald-400 bg-white px-2.5 py-1 font-jp text-sm font-semibold text-slate-900 hover:border-rose-400 dark:border-emerald-600 dark:bg-slate-900 dark:text-slate-100"
                      >
                        {item.tokens[tokIdx]}
                      </button>
                    ))
                  )}
                </div>

                {sheetState.checked && (
                  <div className="mt-2.5 flex flex-wrap items-start gap-2 text-xs sm:text-sm">
                    {isOk ? (
                      <>
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-800 dark:text-emerald-300">
                          Correct — {item.frenchTranslation}
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                        <span className="text-rose-800 dark:text-rose-300">
                          Corrigé :{' '}
                          <strong className="font-jp">{item.expectedSentence}</strong>{' '}
                          ({item.frenchTranslation})
                        </span>
                        <GrammarTooltipTrigger
                          expectedAnswer={item.expectedSentence}
                          contextText={item.frenchTranslation}
                        />
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  // -------------------------------------------------------------------------
  // 6. TABLE FILL BLOCK (e.g. 3-2, 4-3, 6-4, 8-3, 11-1)
  // -------------------------------------------------------------------------
  const renderTableFillBlock = (block: TableFillBlock) => {
    return (
      <section
        key={block.id}
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        {block.title && (
          <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
            {block.title}
          </h2>
        )}
        {block.instruction && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {block.instruction}
          </p>
        )}

        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/70">
                <th className="w-24 px-3 py-3 text-xs font-bold text-slate-600 dark:text-slate-300">
                  &nbsp;
                </th>
                {block.headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className="border-l border-slate-200 px-3 py-3 text-center font-jp text-sm font-bold text-slate-900 dark:border-slate-700 dark:text-slate-100"
                  >
                    {h.image && !brokenImages[h.image] && (
                      <div className="mb-1.5 flex justify-center">
                        <img
                          src={resolveImage(h.image)}
                          alt={h.label}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({
                              ...prev,
                              [h.image!]: true,
                            }))
                          }
                          className="h-12 w-auto rounded bg-white p-1 object-contain"
                        />
                      </div>
                    )}
                    <div>{h.label}</div>
                    {h.sublabel && (
                      <div className="mt-0.5 font-sans text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        {h.sublabel}
                      </div>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {block.rows.map((row) => (
                <tr
                  key={row.id}
                  className="bg-white dark:bg-slate-900"
                >
                  <th className="bg-slate-50/70 px-3 py-2.5 font-jp text-xs font-bold text-slate-800 sm:text-sm dark:bg-slate-800/40 dark:text-slate-200">
                    {row.rowImage && !brokenImages[row.rowImage] && (
                      <img
                        src={resolveImage(row.rowImage)}
                        alt={row.rowHeader}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({
                            ...prev,
                            [row.rowImage!]: true,
                          }))
                        }
                        className="mb-1 h-10 w-auto rounded bg-white p-0.5 object-contain"
                      />
                    )}
                    <div>{row.rowHeader}</div>
                    {row.rowSublabel && (
                      <div className="font-sans text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        {row.rowSublabel}
                      </div>
                    )}
                  </th>
                  {row.cells.map((cell, cIdx) => {
                    if (cell.kind === 'slash') {
                      return (
                        <td
                          key={cIdx}
                          className="border-l border-slate-200 bg-slate-100/70 px-3 py-2.5 text-center text-slate-400 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-600"
                        >
                          ／
                        </td>
                      );
                    }
                    if (cell.kind === 'given') {
                      return (
                        <td
                          key={cIdx}
                          className={`border-l border-slate-200 px-3 py-2.5 text-center font-jp text-sm font-semibold dark:border-slate-800 ${
                            cell.shaded
                              ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {cell.text}
                        </td>
                      );
                    }
                    const val = sheetState.text[cell.id] ?? '';
                    const isOk = isExerciseAnswerCorrect(val, cell.acceptedAnswers);
                    return (
                      <td
                        key={cell.id}
                        className="border-l border-slate-200 p-2 dark:border-slate-800"
                      >
                        <input
                          type="text"
                          value={val}
                          aria-label={`${row.rowHeader} colonne ${cIdx + 1}`}
                          onChange={(e) => setTextValue(cell.id, e.target.value)}
                          onBlur={(e) => finalizeTextValue(cell.id, e.target.value)}
                          placeholder="…"
                          className={`min-h-[38px] w-full min-w-[90px] rounded-lg border px-2 py-1 text-center font-jp text-sm font-semibold focus:outline-none ${
                            sheetState.checked
                              ? isOk
                                ? 'border-emerald-500 bg-emerald-50/60 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-200'
                                : 'border-rose-500 bg-rose-50/60 text-rose-900 dark:border-rose-500 dark:bg-rose-950/40 dark:text-rose-200'
                              : 'border-slate-300 bg-slate-50 text-slate-900 focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900'
                          }`}
                        />
                        {sheetState.checked && !isOk && (
                          <div className="mt-1 flex flex-col items-center gap-1 text-center font-jp text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                            <span>{cell.expectedDisplay}</span>
                            <GrammarTooltipTrigger
                              expectedAnswer={cell.expectedDisplay}
                              contextText={`${row.rowHeader} ${block.headers[cIdx]?.label ?? ''}`}
                              compact
                            />
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  // -------------------------------------------------------------------------
  // 7. FILL LINES BLOCK (sentences, dialogues, paragraphs, free writing)
  // -------------------------------------------------------------------------
  const renderFillSegment = (seg: FillLineSegment, idx: number) => {
    if (seg.kind === 'br') {
      return <span key={idx} className="basis-full h-1" />;
    }
    if (seg.kind === 'text') {
      return <span key={idx}>{seg.text}</span>;
    }
    if (seg.kind === 'shaded') {
      return (
        <span
          key={idx}
          className="inline-block rounded-sm bg-slate-200 px-1.5 py-0.5 font-bold text-slate-900 dark:bg-slate-700 dark:text-slate-100"
        >
          {seg.text}
        </span>
      );
    }
    if (seg.kind === 'choice') {
      const sel = sheetState.brackets[seg.id] ?? null;
      return (
        <BracketChoice
          key={seg.id}
          options={seg.options}
          selectedIndex={sel}
          compact
          onSelect={(choiceIdx) => setBracketValue(seg.id, choiceIdx)}
        />
      );
    }
    if (seg.kind === 'free') {
      const val = sheetState.text[seg.id] ?? '';
      return (
        <input
          key={seg.id}
          type="text"
          value={val}
          onFocus={() => setFocusedInputId(seg.id)}
          onChange={(e) => setTextValue(seg.id, e.target.value)}
          onBlur={(e) => finalizeTextValue(seg.id, e.target.value)}
          placeholder={seg.placeholder ?? '…'}
          className={`min-h-[38px] max-w-full rounded-lg border border-slate-300 px-2.5 py-1 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none sm:text-base dark:border-slate-600 dark:text-slate-100 dark:focus:bg-slate-900 ${
            seg.shaded
              ? 'bg-slate-200/80 text-center dark:bg-slate-700/80'
              : 'bg-slate-50 dark:bg-slate-800'
          } ${seg.widthClass ?? 'w-48'}`}
        />
      );
    }
    // Graded blank
    const val = sheetState.text[seg.id] ?? '';
    const isOk = isExerciseAnswerCorrect(val, seg.acceptedAnswers);
    return (
      <input
        key={seg.id}
        type="text"
        value={val}
        onFocus={() => setFocusedInputId(seg.id)}
        onChange={(e) => setTextValue(seg.id, e.target.value)}
        onBlur={(e) => finalizeTextValue(seg.id, e.target.value)}
        placeholder={seg.placeholder ?? '…'}
        className={`min-h-[38px] max-w-full rounded-lg border px-2.5 py-1 font-jp text-sm font-semibold focus:outline-none sm:text-base ${
          seg.widthClass ?? 'w-44'
        } ${
          seg.shaded
            ? 'bg-slate-200/80 text-center dark:bg-slate-700/80'
            : 'bg-slate-50 dark:bg-slate-800'
        } ${
          sheetState.checked
            ? isOk
              ? 'border-emerald-500 text-emerald-900 dark:text-emerald-200'
              : 'border-rose-500 text-rose-900 dark:text-rose-200'
            : 'border-slate-300 text-slate-900 focus:border-emerald-500 focus:bg-white dark:border-slate-600 dark:text-slate-100 dark:focus:bg-slate-900'
        }`}
      />
    );
  };

  const renderFillLinesBlock = (block: FillLinesBlock) => {
    // Collect all input IDs in this block for wordBank placement
    const blockInputIds: string[] = [];
    for (const row of block.rows) {
      for (const seg of row.segments) {
        if (seg.kind === 'blank' || seg.kind === 'free') {
          blockInputIds.push(seg.id);
        }
      }
    }

    const handleWordBankClick = (chipText: string) => {
      speakJapanese(chipText);
      const validIds = new Set(blockInputIds);
      const targetId =
        focusedInputId && validIds.has(focusedInputId)
          ? focusedInputId
          : blockInputIds.find((id) => !(sheetState.text[id] ?? '').trim()) ??
            blockInputIds[0];
      if (!targetId) return;
      setTextValue(targetId, chipText);
      const nextEmpty = blockInputIds.find(
        (id) => id !== targetId && !(sheetState.text[id] ?? '').trim(),
      );
      setFocusedInputId(nextEmpty ?? null);
    };

    return (
      <section
        key={block.id}
        className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        {block.title && (
          <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
            {block.title}
          </h2>
        )}
        {block.instruction && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {block.instruction}
          </p>
        )}

        {/* Optional Reference Table (e.g. 5-1 holidays) */}
        {block.referenceTable && (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full border-collapse text-left font-jp text-sm">
              {block.referenceTable.headers && (
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/70">
                    {block.referenceTable.headers.map((h, i) => (
                      <th
                        key={i}
                        className="px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {block.referenceTable.rows.map((r, rIdx) => (
                  <tr
                    key={rIdx}
                    className="bg-white dark:bg-slate-900"
                  >
                    {r.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3 py-2 text-slate-800 dark:text-slate-200"
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Optional Word Bank */}
        {block.wordBank && block.wordBank.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-300 bg-slate-50/80 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Banque de mots (cliquez pour insérer ou saisissez au clavier) :
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {block.wordBank.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  disabled={chip.usedInExample}
                  onClick={() => handleWordBankClick(chip.text)}
                  className={`inline-flex min-h-[38px] items-center rounded-lg border px-3 py-1.5 font-jp text-sm font-semibold transition-colors whitespace-nowrap ${
                    chip.usedInExample
                      ? 'border-slate-200 bg-slate-100 text-slate-400 line-through dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500'
                      : 'border-slate-200 bg-white text-slate-900 hover:border-emerald-400 hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-emerald-500'
                  }`}
                >
                  {chip.text}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Optional Block Illustration */}
        {block.image && !brokenImages[block.image] && (
          <div className="mt-4 flex justify-center">
            <div className="max-w-full overflow-hidden rounded-xl border border-slate-200 bg-white p-3 sm:p-4 dark:border-slate-700">
              <img
                src={resolveImage(block.image)}
                alt={block.imageAlt || block.title || 'Illustration exercice'}
                referrerPolicy="no-referrer"
                onError={() =>
                  setBrokenImages((prev) => ({...prev, [block.image!]: true}))
                }
                className="mx-auto max-h-[380px] max-w-full w-auto object-contain"
              />
            </div>
          </div>
        )}

        {/* Optional Examples */}
        {block.examples && block.examples.length > 0 && (
          <div className="mt-4 space-y-2">
            {block.examples.map((ex, exIdx) => (
              <div
                key={exIdx}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex flex-wrap items-center gap-3">
                  {ex.image && !brokenImages[ex.image] && (
                    <img
                      src={resolveImage(ex.image)}
                      alt={ex.label || 'Exemple'}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages((prev) => ({...prev, [ex.image!]: true}))
                      }
                      className="h-14 w-auto rounded-lg border border-slate-200 bg-white p-1 object-contain"
                    />
                  )}
                  <div className="font-jp text-sm font-semibold text-slate-900 sm:text-base dark:text-slate-100">
                    {ex.label && (
                      <span className="mr-1.5 text-slate-500 dark:text-slate-400">
                        {ex.label}
                      </span>
                    )}
                    {ex.text}
                  </div>
                </div>
                {ex.audioJp && (
                  <button
                    type="button"
                    aria-label="Écouter l’exemple"
                    onClick={() => speakJapanese(ex.audioJp!)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Inline Story Paragraph Mode (e.g. 6-3 Tawapon's day) */}
        {block.inlineParagraph ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex flex-wrap items-center gap-x-1 gap-y-2.5 font-jp text-sm leading-loose text-slate-900 sm:text-base dark:text-slate-100">
              {block.rows.map((row) => (
                <React.Fragment key={row.id}>
                  {row.segments.map((seg, sIdx) => renderFillSegment(seg, sIdx))}
                </React.Fragment>
              ))}
            </div>
            {sheetState.checked && (
              <div className="mt-4 space-y-1.5 border-t border-slate-200 pt-3 text-xs sm:text-sm dark:border-slate-700">
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  Corrigé complet :
                </div>
                <div className="flex flex-wrap gap-2 font-jp">
                  {block.rows.flatMap((row) =>
                    row.segments
                      .filter((s) => s.kind === 'blank')
                      .map((s) => {
                        if (s.kind !== 'blank') return null;
                        const ok = isExerciseAnswerCorrect(
                          sheetState.text[s.id] ?? '',
                          s.acceptedAnswers,
                        );
                        return (
                          <span
                            key={s.id}
                            className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                              ok
                                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                            }`}
                          >
                            {s.expectedDisplay}
                          </span>
                        );
                      }),
                  )}
                </div>
              </div>
            )}
            {block.paragraphAudioJp && (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => speakJapanese(block.paragraphAudioJp!)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                >
                  <Volume2 className="h-4 w-4 shrink-0" />
                  <span>Écouter tout le texte</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Standard Row Mode */
          <div className="mt-4 space-y-3">
            {block.rows.map((row) => {
              const gradedBlanks = row.segments.filter((s) => s.kind === 'blank');
              const hasGraded = gradedBlanks.length > 0;
              const allOk =
                hasGraded &&
                gradedBlanks.every((s) =>
                  s.kind === 'blank'
                    ? isExerciseAnswerCorrect(
                        sheetState.text[s.id] ?? '',
                        s.acceptedAnswers,
                      )
                    : true,
                );
              const showRowStatus = sheetState.checked && hasGraded;

              return (
                <div
                  key={row.id}
                  className={`rounded-xl border p-4 transition-colors ${
                    !showRowStatus
                      ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      : allOk
                        ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-800/80 dark:bg-emerald-950/25'
                        : 'border-rose-200 bg-rose-50/40 dark:border-rose-800/80 dark:bg-rose-950/25'
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                      {row.image && !brokenImages[row.image] && (
                        <img
                          src={resolveImage(row.image)}
                          alt={row.imageAlt || row.marker || 'Illustration'}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({
                              ...prev,
                              [row.image!]: true,
                            }))
                          }
                          className="h-20 w-auto shrink-0 self-start rounded-lg border border-slate-200 bg-white p-1.5 object-contain"
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        {(row.marker || row.cue) && (
                          <div className="mb-1.5 flex flex-wrap items-center gap-2 font-jp text-xs font-bold text-slate-600 sm:text-sm dark:text-slate-300">
                            {row.marker && <span>{row.marker}</span>}
                            {row.cue && (
                              <span className="font-semibold text-slate-500 dark:text-slate-400">
                                {row.cue}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 font-jp text-sm font-medium text-slate-900 sm:text-base dark:text-slate-100">
                          {row.segments.map((seg, sIdx) =>
                            renderFillSegment(seg, sIdx),
                          )}
                        </div>
                      </div>
                    </div>

                    {row.audioJp && (
                      <button
                        type="button"
                        aria-label={`Écouter ${row.marker || 'la phrase'}`}
                        onClick={() => speakJapanese(row.audioJp!)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {showRowStatus && (
                    <div className="mt-2.5 flex flex-wrap items-start gap-2 text-xs sm:text-sm">
                      {allOk ? (
                        <>
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-800 dark:text-emerald-300">
                            Correct{row.frenchHint ? ` — ${row.frenchHint}` : ''}
                          </span>
                        </>
                      ) : (
                        <>
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                          <span className="text-rose-800 dark:text-rose-300">
                            Corrigé :{' '}
                            <strong className="font-jp">
                              {row.modelSentence ??
                                gradedBlanks
                                  .map((b) =>
                                    b.kind === 'blank' ? b.expectedDisplay : '',
                                  )
                                  .join(' / ')}
                            </strong>
                            {row.frenchHint ? ` (${row.frenchHint})` : ''}
                          </span>
                          <GrammarTooltipTrigger
                            expectedAnswer={
                              row.modelSentence ??
                              gradedBlanks
                                .map((b) =>
                                  b.kind === 'blank' ? b.expectedDisplay : '',
                                )
                                .join(' ')
                            }
                            contextText={row.audioJp ?? row.frenchHint}
                          />
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {block.footnote && (
          <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {block.footnote}
          </p>
        )}
      </section>
    );
  };

  const renderBlock = (block: WorkbookBlock) => {
    switch (block.type) {
      case 'grammar-check':
        return renderGrammarCheckBlock(block);
      case 'picture-grid':
        return renderPictureGridBlock(block);
      case 'classify-number':
        return renderClassifyNumberBlock(block);
      case 'classify-buckets':
        return renderClassifyBucketsBlock(block);
      case 'word-order':
        return renderWordOrderBlock(block);
      case 'table-fill':
        return renderTableFillBlock(block);
      case 'fill-lines':
        return renderFillLinesBlock(block);
    }
  };

  return (
    <div className="min-w-0 max-w-full space-y-5">
      {sheet.blocks.map(renderBlock)}

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          {score.total > 0 ? (
            <>
              <button
                type="button"
                onClick={handleCheck}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <ClipboardCheck className="h-4 w-4 shrink-0" />
                <span>
                  {isGrammarCheckOnly
                    ? `Corriger (/${score.total})`
                    : 'Vérifier mes réponses'}
                </span>
              </button>
              {sheetState.checked && score.correct < score.total && (
                <button
                  type="button"
                  onClick={handleRetryErrors}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60"
                >
                  <Wrench className="h-4 w-4 shrink-0" />
                  <span>Réessayer mes erreurs ({score.total - score.correct})</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleReveal}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Eye className="h-4 w-4 shrink-0" />
                <span>Afficher le corrigé</span>
              </button>
            </>
          ) : (
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Exercice d’expression libre — vos phrases sont enregistrées automatiquement.
            </span>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            <span>{score.total > 0 ? 'Recommencer' : 'Effacer la fiche'}</span>
          </button>
        </div>

        {sheetState.checked && score.total > 0 && (
          <div className="font-mono text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
            Score : {score.correct} / {score.total}
          </div>
        )}
      </div>
    </div>
  );
};
