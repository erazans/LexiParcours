import React, {useEffect, useMemo, useState} from 'react';
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Eye,
  Keyboard,
  RotateCcw,
  Volume2,
  Wrench,
  XCircle,
} from 'lucide-react';
import {CustomSelect, CustomSelectOption} from './CustomSelect';
import {
  computeSheetScore,
  EMPTY_SHEET_STATE,
  GrammarTooltipTrigger,
  SheetAnswersState,
  WorkbookSheetRenderer,
} from './WorkbookBlockRenderer';
import {
  GrammarCheckItem,
  isExerciseAnswerCorrect,
  LESSON1_OCCUPATION_WORD_BANK,
  normalizeExerciseAnswer,
  SHEET_1_1_PART_1,
  SHEET_1_1_PART_2,
  SHEET_1_2_KARINA_ANSWERS,
  SHEET_1_3_GRAMMAR_CHECK,
} from '../data/workbookExercises';
import {WORKBOOK_LESSONS_2_TO_5} from '../data/workbookLessons2to5';
import {WORKBOOK_LESSONS_6_TO_8} from '../data/workbookLessons6to8';
import {WORKBOOK_LESSONS_9_TO_11} from '../data/workbookLessons9to11';
import {INVENTED_SHEETS_1_TO_5} from '../data/workbookInvented1to5';
import {INVENTED_SHEETS_6_TO_11} from '../data/workbookInvented6to11';
import {INVENTED_V2_SHEETS_1_TO_5} from '../data/workbookInventedV2_1to5';
import {INVENTED_V2_SHEETS_6_TO_11} from '../data/workbookInventedV2_6to11';
import {WorkbookLesson, WorkbookSheet} from '../data/workbookTypes';
import {
  convertRomajiInputToHiragana,
  finalizeHiraganaInput,
} from '../utils/romajiToHiragana';
import {playFeedbackSound, speakText} from '../utils/speech';

type SheetId = string;

const ALL_SHEETS_STORAGE_KEY = 'lexiparcours_workbook_all_v1';

const INVENTED_SHEETS_BY_LESSON: Record<number, WorkbookSheet[]> = (() => {
  const merged: Record<number, WorkbookSheet[]> = {};
  const sources = [
    INVENTED_SHEETS_1_TO_5,
    INVENTED_SHEETS_6_TO_11,
    INVENTED_V2_SHEETS_1_TO_5,
    INVENTED_V2_SHEETS_6_TO_11,
  ];
  for (const src of sources) {
    for (const [k, list] of Object.entries(src)) {
      const lessonNum = Number(k);
      merged[lessonNum] = [...(merged[lessonNum] ?? []), ...list];
    }
  }
  return merged;
})();

const LESSON_1_EXTRA_SHEETS: WorkbookSheet[] =
  INVENTED_SHEETS_BY_LESSON[1] ?? [];

interface Lesson1Meta {
  lessonNumber: 1;
  title: string;
  subtitle: string;
  vocabListId: string;
  grammarLessonId: string;
  sheets: Array<{
    id: SheetId;
    number: string;
    shortTab: string;
    titleJp: string;
    titleFr: string;
  }>;
}

const LESSON_1_META: Lesson1Meta = {
  lessonNumber: 1,
  title: 'Leçon 1 — Présentations, professions et nationalités',
  subtitle: `職業名 · 自己紹介・友達紹介 · 文法チェックシート · ${3 + LESSON_1_EXTRA_SHEETS.length} fiches`,
  vocabListId: 'jp-lecon-1',
  grammarLessonId: 'grammar-l1',
  sheets: [
    {
      id: '1-1',
      number: '1-1',
      shortTab: '1-1 職業名',
      titleJp: '職業名',
      titleFr: 'Noms de professions et phrases avec は / も',
    },
    {
      id: '1-2',
      number: '1-2',
      shortTab: '1-2 自己紹介',
      titleJp: '自己紹介・友達紹介',
      titleFr: 'Se présenter et présenter un(e) ami(e)',
    },
    {
      id: '1-3',
      number: '1-3',
      shortTab: '1-3 文法 /10',
      titleJp: '文法チェックシート',
      titleFr: 'Fiche de vérification grammaticale (/10)',
    },
    ...LESSON_1_EXTRA_SHEETS.map((s) => ({
      id: s.id,
      number: s.number,
      shortTab: s.shortTab,
      titleJp: s.titleJp,
      titleFr: s.titleFr,
    })),
  ],
};

const ALL_DYNAMIC_LESSONS: WorkbookLesson[] = [
  ...WORKBOOK_LESSONS_2_TO_5,
  ...WORKBOOK_LESSONS_6_TO_8,
  ...WORKBOOK_LESSONS_9_TO_11,
].map((lesson) => {
  const extra = INVENTED_SHEETS_BY_LESSON[lesson.lessonNumber] ?? [];
  if (extra.length === 0) return lesson;
  return {
    ...lesson,
    sheets: [...lesson.sheets, ...extra],
  };
});

function loadAllSheetsState(): Record<string, SheetAnswersState> {
  try {
    const raw = localStorage.getItem(ALL_SHEETS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<SheetAnswersState>>;
    const normalized: Record<string, SheetAnswersState> = {};
    for (const [k, v] of Object.entries(parsed)) {
      normalized[k] = {
        text: v?.text ?? {},
        brackets: v?.brackets ?? {},
        numbers: v?.numbers ?? {},
        buckets: v?.buckets ?? {},
        wordOrder: v?.wordOrder ?? {},
        checked: Boolean(v?.checked),
      };
    }
    return normalized;
  } catch {
    return {};
  }
}

interface WorkbookState {
  // 1-1
  s1p1: Record<string, string>;
  s1p2: Record<string, string>;
  s1p3SelfJob: string;
  s1p3Rows: [
    {name: string; particle: 'は' | 'も' | null; job: string},
    {name: string; particle: 'は' | 'も' | null; job: string},
  ];
  s1Checked: boolean;
  // 1-2
  s2KarinaJob: string;
  s2KarinaAge: string;
  s2Self: {
    name: string;
    origin: string;
    org: string;
    role: string;
    age: string;
  };
  s2Friend: {
    name: string;
    origin: string;
    org: string;
    role: string;
    age: string;
  };
  s2Checked: boolean;
  // 1-3
  s3Answers: Record<string, 0 | 1>;
  s3Checked: boolean;
}

const STORAGE_KEY = 'lexiparcours_workbook_lesson1_v1';

const DEFAULT_STATE: WorkbookState = {
  s1p1: {},
  s1p2: {},
  s1p3SelfJob: '',
  s1p3Rows: [
    {name: '', particle: null, job: ''},
    {name: '', particle: null, job: ''},
  ],
  s1Checked: false,
  s2KarinaJob: '',
  s2KarinaAge: '',
  s2Self: {name: '', origin: '', org: '', role: '', age: ''},
  s2Friend: {name: '', origin: '', org: '', role: '', age: ''},
  s2Checked: false,
  s3Answers: {},
  s3Checked: false,
};

function loadWorkbookState(): WorkbookState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<WorkbookState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      s1p1: parsed.s1p1 ?? {},
      s1p2: parsed.s1p2 ?? {},
      s1p3Rows:
        Array.isArray(parsed.s1p3Rows) && parsed.s1p3Rows.length === 2
          ? parsed.s1p3Rows
          : DEFAULT_STATE.s1p3Rows,
      s2Self: {...DEFAULT_STATE.s2Self, ...(parsed.s2Self ?? {})},
      s2Friend: {...DEFAULT_STATE.s2Friend, ...(parsed.s2Friend ?? {})},
      s3Answers: parsed.s3Answers ?? {},
    };
  } catch {
    return DEFAULT_STATE;
  }
}

interface WorkbookExercisesViewProps {
  soundEnabled: boolean;
  targetLessonNumber?: number | null;
  onConsumeTargetLesson?: () => void;
  workbookScores?: Record<string, {correct: number; total: number; updatedAt: number}>;
  onRecordWorkbookScore?: (sheetId: string, correct: number, total: number) => void;
  onOpenGrammar?: () => void;
  onOpenLessonVocab?: (vocabListId: string) => void;
}

interface BracketChoiceProps {
  options: [string, string];
  selectedIndex: 0 | 1 | null;
  checked?: boolean;
  correctIndex?: 0 | 1;
  onSelect?: (index: 0 | 1) => void;
  compact?: boolean;
  readOnly?: boolean;
}

const BracketChoice: React.FC<BracketChoiceProps> = ({
  options,
  selectedIndex,
  checked = false,
  correctIndex,
  onSelect,
  compact = false,
  readOnly = false,
}) => {
  return (
    <span className="inline-flex max-w-full items-stretch align-middle mx-1.5">
      {/* Left square bracket */}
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
      {/* Right square bracket */}
      <span
        aria-hidden="true"
        className="w-2 shrink-0 rounded-r-xs border-y-2 border-r-2 border-slate-400 dark:border-slate-500"
      />
    </span>
  );
};

export const WorkbookExercisesView: React.FC<WorkbookExercisesViewProps> = ({
  soundEnabled,
  targetLessonNumber,
  onConsumeTargetLesson,
  workbookScores = {},
  onRecordWorkbookScore,
  onOpenGrammar,
  onOpenLessonVocab,
}) => {
  const [selectedLessonNumber, setSelectedLessonNumber] = useState<number>(1);
  const [activeSheet, setActiveSheet] = useState<string>('1-1');
  const [state, setState] = useState<WorkbookState>(() => loadWorkbookState());
  const [dynamicSheetsState, setDynamicSheetsState] = useState<
    Record<string, SheetAnswersState>
  >(() => loadAllSheetsState());
  const [romajiImeEnabled, setRomajiImeEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('lexiparcours_romaji_ime_v1') !== 'false';
    } catch {
      return true;
    }
  });
  const [focusedS1P1Id, setFocusedS1P1Id] = useState<string | null>(null);
  const [img1Error, setImg1Error] = useState(false);
  const [img2Error, setImg2Error] = useState(false);

  const baseUrl = import.meta.env.BASE_URL || '/';
  const occupationsImgSrc = `${baseUrl}assets/exercises/lesson1_1_occupations.png`;
  const karinaImgSrc = `${baseUrl}assets/exercises/lesson1_2_karina.png`;

  const applyIme = (val: string) =>
    romajiImeEnabled ? convertRomajiInputToHiragana(val) : val;

  const finalizeIme = (val: string) =>
    romajiImeEnabled ? finalizeHiraganaInput(val) : val;

  const toggleRomajiIme = () => {
    setRomajiImeEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('lexiparcours_romaji_ime_v1', String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(
        ALL_SHEETS_STORAGE_KEY,
        JSON.stringify(dynamicSheetsState),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [dynamicSheetsState]);

  const handleSelectLesson = (lessonNum: number) => {
    setSelectedLessonNumber(lessonNum);
    if (lessonNum === 1) {
      setActiveSheet('1-1');
    } else {
      const target = ALL_DYNAMIC_LESSONS.find(
        (l) => l.lessonNumber === lessonNum,
      );
      if (target && target.sheets.length > 0) {
        setActiveSheet(target.sheets[0].id);
      }
    }
  };

  useEffect(() => {
    if (targetLessonNumber && targetLessonNumber >= 1 && targetLessonNumber <= 11) {
      handleSelectLesson(targetLessonNumber);
      onConsumeTargetLesson?.();
    }
  }, [targetLessonNumber]);

  const sheetScoreBadgeMap = useMemo(() => {
    const map: Record<string, {checked: boolean; correct: number; total: number}> = {};

    // Lesson 1 sheets
    let s1Correct = 0;
    let s1Total = 0;
    for (const item of SHEET_1_1_PART_1) {
      s1Total++;
      if (isExerciseAnswerCorrect(state.s1p1[item.id] ?? '', item.acceptedAnswers)) {
        s1Correct++;
      }
    }
    for (const item of SHEET_1_1_PART_2) {
      for (const seg of item.segments) {
        if (seg.kind === 'blank') {
          s1Total++;
          if (
            isExerciseAnswerCorrect(
              state.s1p2[seg.blank.id] ?? '',
              seg.blank.acceptedAnswers,
            )
          ) {
            s1Correct++;
          }
        }
      }
    }
    const synced11 = workbookScores['1-1'];
    map['1-1'] = state.s1Checked
      ? {checked: true, correct: s1Correct, total: s1Total}
      : synced11
        ? {checked: true, correct: synced11.correct, total: synced11.total}
        : {checked: false, correct: s1Correct, total: s1Total};

    const s2JobOk = isExerciseAnswerCorrect(
      state.s2KarinaJob,
      SHEET_1_2_KARINA_ANSWERS.occupation.acceptedAnswers,
    );
    const s2AgeOk = isExerciseAnswerCorrect(
      state.s2KarinaAge,
      SHEET_1_2_KARINA_ANSWERS.age.acceptedAnswers,
    );
    const s2C = (s2JobOk ? 1 : 0) + (s2AgeOk ? 1 : 0);
    const synced12 = workbookScores['1-2'];
    map['1-2'] = state.s2Checked
      ? {checked: true, correct: s2C, total: 2}
      : synced12
        ? {checked: true, correct: synced12.correct, total: synced12.total}
        : {checked: false, correct: s2C, total: 2};

    const s3C = SHEET_1_3_GRAMMAR_CHECK.reduce((acc, q) => {
      return acc + (state.s3Answers[q.id] === q.correctIndex ? 1 : 0);
    }, 0);
    const synced13 = workbookScores['1-3'];
    map['1-3'] = state.s3Checked
      ? {checked: true, correct: s3C, total: 10}
      : synced13
        ? {checked: true, correct: synced13.correct, total: synced13.total}
        : {checked: false, correct: s3C, total: 10};

    // Dynamic sheets (Lesson 1 extra sheets + Lessons 2-11)
    const allDynamicSheets: WorkbookSheet[] = [
      ...LESSON_1_EXTRA_SHEETS,
      ...ALL_DYNAMIC_LESSONS.flatMap((l) => l.sheets),
    ];
    for (const sh of allDynamicSheets) {
      const st = dynamicSheetsState[sh.id];
      if (st && st.checked) {
        const sc = computeSheetScore(sh, st);
        map[sh.id] = {checked: true, correct: sc.correct, total: sc.total};
      } else if (workbookScores[sh.id]) {
        map[sh.id] = {
          checked: true,
          correct: workbookScores[sh.id].correct,
          total: workbookScores[sh.id].total,
        };
      } else {
        const sc = computeSheetScore(sh, st ?? EMPTY_SHEET_STATE);
        map[sh.id] = {checked: false, correct: sc.correct, total: sc.total};
      }
    }

    return map;
  }, [state, dynamicSheetsState, workbookScores]);

  const lessonOptions: CustomSelectOption[] = useMemo(() => {
    const l1CheckedCount = LESSON_1_META.sheets.filter(
      (s) => sheetScoreBadgeMap[s.id]?.checked,
    ).length;
    const l1Suffix =
      l1CheckedCount === LESSON_1_META.sheets.length
        ? ` · ✓ ${l1CheckedCount}/${LESSON_1_META.sheets.length}`
        : l1CheckedCount > 0
          ? ` · ${l1CheckedCount}/${LESSON_1_META.sheets.length}`
          : ` (${LESSON_1_META.sheets.length} fiches)`;

    return [
      {
        value: '1',
        label: `Leçon 1 — Présentations & professions${l1Suffix}`,
      },
      ...ALL_DYNAMIC_LESSONS.map((l) => {
        const doneCount = l.sheets.filter(
          (s) => sheetScoreBadgeMap[s.id]?.checked,
        ).length;
        const suffix =
          doneCount === l.sheets.length
            ? ` · ✓ ${doneCount}/${l.sheets.length}`
            : doneCount > 0
              ? ` · ${doneCount}/${l.sheets.length}`
              : ` (${l.sheets.length} fiches)`;
        return {
          value: String(l.lessonNumber),
          label: `${l.title}${suffix}`,
        };
      }),
    ];
  }, [sheetScoreBadgeMap]);

  const currentDynamicLesson = useMemo(
    () =>
      ALL_DYNAMIC_LESSONS.find(
        (l) => l.lessonNumber === selectedLessonNumber,
      ) ?? null,
    [selectedLessonNumber],
  );

  const currentLessonSheets = useMemo(() => {
    if (selectedLessonNumber === 1) {
      return LESSON_1_META.sheets;
    }
    return currentDynamicLesson?.sheets ?? [];
  }, [selectedLessonNumber, currentDynamicLesson]);

  const currentSheetMeta = useMemo(() => {
    return (
      currentLessonSheets.find((s) => s.id === activeSheet) ??
      currentLessonSheets[0]
    );
  }, [currentLessonSheets, activeSheet]);

  const currentDynamicSheet = useMemo(() => {
    if (selectedLessonNumber === 1) {
      return LESSON_1_EXTRA_SHEETS.find((s) => s.id === activeSheet) ?? null;
    }
    if (!currentDynamicLesson) return null;
    return (
      currentDynamicLesson.sheets.find((s) => s.id === activeSheet) ??
      currentDynamicLesson.sheets[0] ??
      null
    );
  }, [selectedLessonNumber, currentDynamicLesson, activeSheet]);

  const currentVocabListId =
    selectedLessonNumber === 1
      ? LESSON_1_META.vocabListId
      : (currentDynamicLesson?.vocabListId ?? 'jp-lecon-1');

  const handleSpeak = (text: string) => {
    const clean = text.replace(/[（）()«»「」]/g, ' ').trim();
    if (!clean) return;
    speakText(clean, 'ja-JP', {rate: 0.92});
  };

  // --- Sheet 1-1 computations ---
  const s1UsedBankIds = useMemo(() => {
    const used = new Set<string>(['ginkouin']);
    Object.values(state.s1p1).forEach((val) => {
      const norm = normalizeExerciseAnswer(val);
      if (!norm) return;
      const match = LESSON1_OCCUPATION_WORD_BANK.find(
        (w) =>
          normalizeExerciseAnswer(w.kana) === norm ||
          normalizeExerciseAnswer(w.kanji) === norm ||
          normalizeExerciseAnswer(w.romaji) === norm,
      );
      if (match) used.add(match.id);
    });
    return used;
  }, [state.s1p1]);

  const s1Score = useMemo(() => {
    let correct = 0;
    let total = 0;
    for (const item of SHEET_1_1_PART_1) {
      total++;
      if (isExerciseAnswerCorrect(state.s1p1[item.id] ?? '', item.acceptedAnswers)) {
        correct++;
      }
    }
    for (const item of SHEET_1_1_PART_2) {
      for (const seg of item.segments) {
        if (seg.kind === 'blank') {
          total++;
          if (
            isExerciseAnswerCorrect(
              state.s1p2[seg.blank.id] ?? '',
              seg.blank.acceptedAnswers,
            )
          ) {
            correct++;
          }
        }
      }
    }
    return {correct, total};
  }, [state.s1p1, state.s1p2]);

  const handleWordBankClick = (kana: string) => {
    handleSpeak(kana);
    const targetId =
      focusedS1P1Id ??
      SHEET_1_1_PART_1.find((item) => !(state.s1p1[item.id] ?? '').trim())?.id ??
      SHEET_1_1_PART_1[0].id;
    setState((prev) => ({
      ...prev,
      s1p1: {...prev.s1p1, [targetId]: kana},
      s1Checked: false,
    }));
    const nextEmpty = SHEET_1_1_PART_1.find(
      (item) => item.id !== targetId && !(state.s1p1[item.id] ?? '').trim(),
    );
    setFocusedS1P1Id(nextEmpty?.id ?? null);
  };

  const evaluateS1P3Row = (row: {
    name: string;
    particle: 'は' | 'も' | null;
    job: string;
  }) => {
    const selfNorm = normalizeExerciseAnswer(state.s1p3SelfJob);
    const rowJobNorm = normalizeExerciseAnswer(row.job);
    const hasAll = Boolean(row.name.trim() && row.particle && rowJobNorm && selfNorm);
    if (!hasAll) {
      return {
        status: 'empty' as const,
        message: '',
      };
    }
    const sameJob = selfNorm === rowJobNorm;
    const expectedParticle: 'は' | 'も' = sameJob ? 'も' : 'は';
    if (row.particle === expectedParticle) {
      return {
        status: 'correct' as const,
        message: sameJob
          ? 'Exact ! Même profession que vous → particule « も » (aussi).'
          : 'Exact ! Profession différente de la vôtre → particule « は ».',
      };
    }
    return {
      status: 'wrong' as const,
      message: sameJob
        ? 'Comme c’est la même profession que vous, utilisez « も » (aussi).'
        : 'Comme la profession est différente de la vôtre, utilisez « は ».',
    };
  };

  const handleCheckS1 = () => {
    const finalizedP1: Record<string, string> = {};
    for (const [k, v] of Object.entries(state.s1p1)) {
      finalizedP1[k] = finalizeIme(v);
    }
    const finalizedP2: Record<string, string> = {};
    for (const [k, v] of Object.entries(state.s1p2)) {
      finalizedP2[k] = finalizeIme(v);
    }
    let correct = 0;
    let total = 0;
    for (const item of SHEET_1_1_PART_1) {
      total++;
      if (isExerciseAnswerCorrect(finalizedP1[item.id] ?? '', item.acceptedAnswers)) {
        correct++;
      }
    }
    for (const item of SHEET_1_1_PART_2) {
      for (const seg of item.segments) {
        if (seg.kind === 'blank') {
          total++;
          if (
            isExerciseAnswerCorrect(
              finalizedP2[seg.blank.id] ?? '',
              seg.blank.acceptedAnswers,
            )
          ) {
            correct++;
          }
        }
      }
    }
    setState((prev) => ({
      ...prev,
      s1p1: finalizedP1,
      s1p2: finalizedP2,
      s1Checked: true,
    }));
    onRecordWorkbookScore?.('1-1', correct, total);
    playFeedbackSound(
      correct === total ? 'complete' : 'correct',
      soundEnabled,
    );
  };

  const handleRetryErrorsS1 = () => {
    setState((prev) => {
      const nextP1 = {...prev.s1p1};
      for (const item of SHEET_1_1_PART_1) {
        if (!isExerciseAnswerCorrect(nextP1[item.id] ?? '', item.acceptedAnswers)) {
          nextP1[item.id] = '';
        }
      }
      const nextP2 = {...prev.s1p2};
      for (const item of SHEET_1_1_PART_2) {
        for (const seg of item.segments) {
          if (seg.kind === 'blank') {
            if (
              !isExerciseAnswerCorrect(
                nextP2[seg.blank.id] ?? '',
                seg.blank.acceptedAnswers,
              )
            ) {
              nextP2[seg.blank.id] = '';
            }
          }
        }
      }
      return {
        ...prev,
        s1p1: nextP1,
        s1p2: nextP2,
        s1Checked: false,
      };
    });
    playFeedbackSound('tap', soundEnabled);
  };

  const handleRevealS1 = () => {
    const filledP1: Record<string, string> = {};
    SHEET_1_1_PART_1.forEach((item) => {
      filledP1[item.id] = item.expectedKana;
    });
    const filledP2: Record<string, string> = {};
    SHEET_1_1_PART_2.forEach((item) => {
      item.segments.forEach((seg) => {
        if (seg.kind === 'blank') {
          filledP2[seg.blank.id] = seg.blank.expectedDisplay;
        }
      });
    });
    setState((prev) => ({
      ...prev,
      s1p1: filledP1,
      s1p2: filledP2,
      s1Checked: true,
    }));
    onRecordWorkbookScore?.('1-1', s1Score.total, s1Score.total);
  };

  const handleResetS1 = () => {
    setState((prev) => ({
      ...prev,
      s1p1: {},
      s1p2: {},
      s1p3SelfJob: '',
      s1p3Rows: [
        {name: '', particle: null, job: ''},
        {name: '', particle: null, job: ''},
      ],
      s1Checked: false,
    }));
    setFocusedS1P1Id(null);
  };

  // --- Sheet 1-2 computations ---
  const s2KarinaJobOk = isExerciseAnswerCorrect(
    state.s2KarinaJob,
    SHEET_1_2_KARINA_ANSWERS.occupation.acceptedAnswers,
  );
  const s2KarinaAgeOk = isExerciseAnswerCorrect(
    state.s2KarinaAge,
    SHEET_1_2_KARINA_ANSWERS.age.acceptedAnswers,
  );

  const handleCheckS2 = () => {
    const finalJob = finalizeIme(state.s2KarinaJob);
    const finalAge = finalizeIme(state.s2KarinaAge);
    const jobOk = isExerciseAnswerCorrect(
      finalJob,
      SHEET_1_2_KARINA_ANSWERS.occupation.acceptedAnswers,
    );
    const ageOk = isExerciseAnswerCorrect(
      finalAge,
      SHEET_1_2_KARINA_ANSWERS.age.acceptedAnswers,
    );
    setState((prev) => ({
      ...prev,
      s2KarinaJob: finalJob,
      s2KarinaAge: finalAge,
      s2Checked: true,
    }));
    const c = (jobOk ? 1 : 0) + (ageOk ? 1 : 0);
    onRecordWorkbookScore?.('1-2', c, 2);
    playFeedbackSound(
      jobOk && ageOk ? 'complete' : 'correct',
      soundEnabled,
    );
  };

  const handleRetryErrorsS2 = () => {
    setState((prev) => ({
      ...prev,
      s2KarinaJob: s2KarinaJobOk ? prev.s2KarinaJob : '',
      s2KarinaAge: s2KarinaAgeOk ? prev.s2KarinaAge : '',
      s2Checked: false,
    }));
    playFeedbackSound('tap', soundEnabled);
  };

  const handleRevealS2Karina = () => {
    setState((prev) => ({
      ...prev,
      s2KarinaJob: SHEET_1_2_KARINA_ANSWERS.occupation.expectedDisplay,
      s2KarinaAge: SHEET_1_2_KARINA_ANSWERS.age.expectedDisplay,
      s2Checked: true,
    }));
    onRecordWorkbookScore?.('1-2', 2, 2);
  };

  const handleResetS2 = () => {
    setState((prev) => ({
      ...prev,
      s2KarinaJob: '',
      s2KarinaAge: '',
      s2Self: {name: '', origin: '', org: '', role: '', age: ''},
      s2Friend: {name: '', origin: '', org: '', role: '', age: ''},
      s2Checked: false,
    }));
  };

  // --- Sheet 1-3 computations ---
  const s3AnsweredCount = Object.keys(state.s3Answers).length;
  const s3Score = useMemo(() => {
    return SHEET_1_3_GRAMMAR_CHECK.reduce((acc, q) => {
      return acc + (state.s3Answers[q.id] === q.correctIndex ? 1 : 0);
    }, 0);
  }, [state.s3Answers]);

  const handleSelectS3 = (questionId: string, optionIdx: 0 | 1) => {
    setState((prev) => ({
      ...prev,
      s3Answers: {...prev.s3Answers, [questionId]: optionIdx},
    }));
  };

  const handleCheckS3 = () => {
    setState((prev) => ({...prev, s3Checked: true}));
    onRecordWorkbookScore?.('1-3', s3Score, 10);
    playFeedbackSound(
      s3Score >= 8 ? 'complete' : s3Score >= 5 ? 'correct' : 'wrong',
      soundEnabled,
    );
  };

  const handleRetryErrorsS3 = () => {
    setState((prev) => {
      const nextAns = {...prev.s3Answers};
      for (const q of SHEET_1_3_GRAMMAR_CHECK) {
        if (nextAns[q.id] !== q.correctIndex) {
          delete nextAns[q.id];
        }
      }
      return {
        ...prev,
        s3Answers: nextAns,
        s3Checked: false,
      };
    });
    playFeedbackSound('tap', soundEnabled);
  };

  const handleRevealS3 = () => {
    const allCorrect: Record<string, 0 | 1> = {};
    SHEET_1_3_GRAMMAR_CHECK.forEach((q) => {
      allCorrect[q.id] = q.correctIndex;
    });
    setState((prev) => ({
      ...prev,
      s3Answers: allCorrect,
      s3Checked: true,
    }));
    onRecordWorkbookScore?.('1-3', 10, 10);
  };

  const handleResetS3 = () => {
    setState((prev) => ({
      ...prev,
      s3Answers: {},
      s3Checked: false,
    }));
  };

  const currentSheetIndex = Math.max(
    0,
    currentLessonSheets.findIndex((s) => s.id === (currentSheetMeta?.id ?? activeSheet)),
  );

  const renderS3QuestionRow = (item: GrammarCheckItem) => {
    const selected = state.s3Answers[item.id] ?? null;
    const isCorrect = selected === item.correctIndex;
    const showStatus = state.s3Checked;

    return (
      <div
        key={item.id}
        className={`rounded-xl border p-4 transition-colors ${
          !showStatus
            ? 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/40'
            : isCorrect
              ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-800/80 dark:bg-emerald-950/30'
              : 'border-rose-200 bg-rose-50/50 dark:border-rose-800/80 dark:bg-rose-950/30'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5 font-jp text-sm leading-relaxed text-slate-900 sm:text-base dark:text-slate-100">
            {/* Case A: Dialogue where bracket is in B */}
            {item.speakerA && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-mono text-sm font-bold text-slate-500 tabular-nums dark:text-slate-400">
                  {item.number}.
                </span>
                <span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    A：
                  </span>
                  {item.speakerA}
                </span>
                <span className="inline-flex flex-wrap items-center">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    B：
                  </span>
                  {item.speakerBBefore && <span>{item.speakerBBefore}</span>}
                  <BracketChoice
                    options={item.options}
                    selectedIndex={selected}
                    checked={showStatus}
                    correctIndex={item.correctIndex}
                    onSelect={(idx) => handleSelectS3(item.id, idx)}
                  />
                  {item.speakerBAfter && <span>{item.speakerBAfter}</span>}
                </span>
              </div>
            )}

            {/* Case B: Dialogue where bracket is in A (questions 6 & 7) */}
            {item.speakerABefore !== undefined && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-mono text-sm font-bold text-slate-500 tabular-nums dark:text-slate-400">
                  {item.number}.
                </span>
                <span className="inline-flex flex-wrap items-center">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    A：
                  </span>
                  <span>{item.speakerABefore}</span>
                  <BracketChoice
                    options={item.options}
                    selectedIndex={selected}
                    checked={showStatus}
                    correctIndex={item.correctIndex}
                    onSelect={(idx) => handleSelectS3(item.id, idx)}
                  />
                  <span>{item.speakerAAfter}</span>
                </span>
                {item.speakerB && (
                  <span>
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      B：
                    </span>
                    {item.speakerB}
                  </span>
                )}
              </div>
            )}

            {/* Case C: Single sentence (questions 8, 9, 10) */}
            {item.sentenceBefore !== undefined && (
              <div className="flex flex-wrap items-center gap-y-1">
                <span className="mr-2 font-mono text-sm font-bold text-slate-500 tabular-nums dark:text-slate-400">
                  {item.number}.
                </span>
                <span>{item.sentenceBefore}</span>
                <BracketChoice
                  options={item.options}
                  selectedIndex={selected}
                  checked={showStatus}
                  correctIndex={item.correctIndex}
                  onSelect={(idx) => handleSelectS3(item.id, idx)}
                />
                <span>{item.sentenceAfter}</span>
              </div>
            )}

            {/* Feedback line after checking */}
            {showStatus && (
              <div className="mt-2 flex flex-wrap items-start gap-2 pt-1 font-sans text-xs sm:text-sm">
                {isCorrect ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                )}
                <span
                  className={
                    isCorrect
                      ? 'text-emerald-900 dark:text-emerald-200'
                      : 'text-rose-900 dark:text-rose-200'
                  }
                >
                  {!isCorrect && (
                    <strong className="mr-1.5 font-jp">
                      Réponse : {item.options[item.correctIndex]} —
                    </strong>
                  )}
                  {item.explanationFr}
                </span>
                {!isCorrect && (
                  <GrammarTooltipTrigger
                    expectedAnswer={item.options[item.correctIndex]}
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
            onClick={() => handleSpeak(item.fullAudioJp)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 transition-colors hover:border-sky-300 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400 dark:hover:bg-slate-800"
          >
            <Volume2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-w-0 max-w-full space-y-6">
      {/* Header: Lesson Dropdown + Exercise Number Selector */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        {/* Top Row: Lesson Dropdown + Prev/Next Lesson */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="min-w-0 flex-1 sm:max-w-md">
              <CustomSelect
                ariaLabel="Choisir la leçon d’exercices"
                value={String(selectedLessonNumber)}
                onChange={(val) => handleSelectLesson(Number(val))}
                options={lessonOptions}
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Leçon précédente"
                disabled={selectedLessonNumber <= 1}
                onClick={() => handleSelectLesson(selectedLessonNumber - 1)}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Leçon suivante"
                disabled={selectedLessonNumber >= 11}
                onClick={() => handleSelectLesson(selectedLessonNumber + 1)}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Helpful links to Grammar & Vocab for selected lesson + Romaji->Hiragana IME toggle */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleRomajiIme}
              aria-pressed={romajiImeEnabled}
              title="Convertir automatiquement le rōmaji tapé (ex. watashi → わたし)"
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                romajiImeEnabled
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Keyboard className="h-3.5 w-3.5 shrink-0" />
              <span>Rōmaji → かな {romajiImeEnabled ? 'ON' : 'OFF'}</span>
            </button>
            {onOpenGrammar && (
              <button
                type="button"
                onClick={onOpenGrammar}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <BookOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Grammaire L{selectedLessonNumber}</span>
              </button>
            )}
            {onOpenLessonVocab && (
              <button
                type="button"
                onClick={() => onOpenLessonVocab(currentVocabListId)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <BookMarked className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Vocabulaire L{selectedLessonNumber}</span>
              </button>
            )}
          </div>
        </div>

        {/* Active Sheet Title */}
        <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Cahier d’exercices · Leçon {selectedLessonNumber} · {currentLessonSheets.length} fiches interactives · Correction & audio
          </div>
          <h1 className="mt-0.5 font-display text-xl font-bold leading-snug text-slate-900 sm:text-2xl dark:text-slate-100">
            Leçon {selectedLessonNumber} — {currentSheetMeta?.number}{' '}
            {currentSheetMeta?.titleJp}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {currentSheetMeta?.titleFr}
          </p>

          {/* Exercise Number Selector (segmented buttons for active lesson) */}
          <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1.5 dark:bg-slate-800">
            {currentLessonSheets.map((s) => {
              const active = (currentSheetMeta?.id ?? activeSheet) === s.id;
              const badge = sheetScoreBadgeMap[s.id];
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSheet(s.id)}
                  className={`inline-flex min-h-[40px] flex-1 basis-auto items-center justify-center gap-1.5 rounded-lg px-3 py-2 font-jp text-xs font-semibold transition-colors whitespace-nowrap sm:text-xs ${
                    active
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-white/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/60 dark:hover:text-white'
                  }`}
                >
                  <span>{s.shortTab}</span>
                  {badge?.checked && badge.total > 0 && (
                    <span
                      className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                        active
                          ? 'bg-white/20 text-white'
                          : badge.correct === badge.total
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                      }`}
                    >
                      ✓ {badge.correct}/{badge.total}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          DYNAMIC WORKBOOK RENDERER (Lesson 1 extra sheets & Lessons 2–11)
      ====================================================================== */}
      {currentDynamicSheet && (
        <WorkbookSheetRenderer
          key={currentDynamicSheet.id}
          sheet={currentDynamicSheet}
          sheetState={
            dynamicSheetsState[currentDynamicSheet.id] ?? EMPTY_SHEET_STATE
          }
          soundEnabled={soundEnabled}
          romajiImeEnabled={romajiImeEnabled}
          onRecordScore={onRecordWorkbookScore}
          onUpdateState={(updater) =>
            setDynamicSheetsState((prev) => ({
              ...prev,
              [currentDynamicSheet.id]: updater(
                prev[currentDynamicSheet.id] ?? EMPTY_SHEET_STATE,
              ),
            }))
          }
        />
      )}

      {/* =====================================================================
          LESSON 1 — SHEET 1-1 : 職業名 (Page 1 / p.2 du cahier)
      ====================================================================== */}
      {selectedLessonNumber === 1 && activeSheet === '1-1' && (
        <div className="space-y-5">
          {/* PART I */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                I. Associez chaque personnage à sa profession
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                1-1 · I
              </span>
            </div>

            {/* Word bank box (exact PDF list, clickable to fill) */}
            <div className="mt-4 rounded-xl border border-slate-300 bg-slate-50/80 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Banque de mots (cliquez sur un mot pour le placer ou saisissez-le au clavier) :
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {LESSON1_OCCUPATION_WORD_BANK.map((w) => {
                  const isUsed = s1UsedBankIds.has(w.id);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      disabled={w.usedInExample}
                      onClick={() => handleWordBankClick(w.kana)}
                      title={`${w.kana} (${w.kanji}) — ${w.french}`}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-1.5 font-jp text-sm font-semibold transition-colors whitespace-nowrap ${
                        w.usedInExample
                          ? 'border-slate-200 bg-slate-100 text-slate-400 line-through dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500'
                          : isUsed
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-700 line-through hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'border-slate-200 bg-white text-slate-900 hover:border-emerald-400 hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-emerald-500'
                      }`}
                    >
                      <span>{w.kana}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Exact PDF Illustration */}
            <div className="mt-5 flex justify-center">
              {!img1Error ? (
                <div className="max-w-full overflow-hidden rounded-xl border border-slate-200 bg-white p-3 sm:p-4 dark:border-slate-700">
                  <img
                    src={occupationsImgSrc}
                    alt="Illustration de l'exercice 1-1 : れい (banquier), ① さとう (employée d'entreprise), ② すずき (professeur), ③ たろう (élève), ④ ワン (médecin)"
                    referrerPolicy="no-referrer"
                    onError={() => setImg1Error(true)}
                    className="mx-auto max-h-60 max-w-full w-auto object-contain"
                  />
                </div>
              ) : (
                <div className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  れい : employé de banque · ① bureau · ② professeur au tableau · ③ élève en classe · ④ médecin à la clinique
                </div>
              )}
            </div>

            {/* Exact fill-in grid: れい + ① ② ③ ④ */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {/* Example card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="font-jp text-xs font-semibold text-slate-500 dark:text-slate-400">
                  れい：やまだ
                </div>
                <div className="mt-2 flex items-center justify-between gap-1 font-jp text-sm font-bold text-slate-800 dark:text-slate-100">
                  <span>（ぎんこういん）</span>
                  <button
                    type="button"
                    aria-label="Écouter ぎんこういん"
                    onClick={() => handleSpeak('ぎんこういん')}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-sky-600 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-slate-700"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {SHEET_1_1_PART_1.map((item) => {
                const val = state.s1p1[item.id] ?? '';
                const isOk = isExerciseAnswerCorrect(val, item.acceptedAnswers);
                const isFocused = focusedS1P1Id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      state.s1Checked
                        ? isOk
                          ? 'border-emerald-300 bg-emerald-50/50 dark:border-emerald-700 dark:bg-emerald-950/30'
                          : 'border-rose-300 bg-rose-50/50 dark:border-rose-700 dark:bg-rose-950/30'
                        : isFocused
                          ? 'border-emerald-500 bg-white dark:border-emerald-500 dark:bg-slate-900'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <label
                      htmlFor={`input-${item.id}`}
                      className="block font-jp text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      {item.marker} {item.personName}
                    </label>
                    <div className="mt-1.5 flex items-center gap-1 font-jp text-sm">
                      <span className="text-slate-400">（</span>
                      <input
                        id={`input-${item.id}`}
                        type="text"
                        value={val}
                        onFocus={() => setFocusedS1P1Id(item.id)}
                        onChange={(e) =>
                          setState((prev) => ({
                            ...prev,
                            s1p1: {...prev.s1p1, [item.id]: applyIme(e.target.value)},
                            s1Checked: false,
                          }))
                        }
                        onBlur={(e) => {
                          const finalized = finalizeIme(e.target.value);
                          if (finalized !== e.target.value) {
                            setState((prev) => ({
                              ...prev,
                              s1p1: {...prev.s1p1, [item.id]: finalized},
                            }));
                          }
                        }}
                        placeholder="…"
                        className="min-h-[36px] w-full min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-center font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                      />
                      <span className="text-slate-400">）</span>
                    </div>
                    {state.s1Checked && (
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
                              {item.expectedKana}
                            </span>
                            <GrammarTooltipTrigger
                              expectedAnswer={item.expectedKana}
                              contextText={`${item.personName}は ${item.expectedKana}です。`}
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

          {/* PART II */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                II. Complétez les phrases sur le modèle
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                1-1 · II
              </span>
            </div>

            {/* Exact example line */}
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="font-jp text-sm font-semibold text-slate-900 sm:text-base dark:text-slate-100">
                <span className="mr-2 text-slate-500 dark:text-slate-400">
                  れい：
                </span>
                やまださん
                <span className="mx-0.5 inline-block rounded-sm bg-slate-200 px-1.5 py-0.5 font-bold text-slate-900 dark:bg-slate-700 dark:text-slate-100">
                  は
                </span>
                ぎんこういんです。
              </div>
              <button
                type="button"
                aria-label="Écouter l’exemple やまださんは ぎんこういんです。"
                onClick={() => handleSpeak('やまださんは ぎんこういんです。')}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>

            {/* Progressive sentences ① - ④ */}
            <div className="mt-4 space-y-3">
              {SHEET_1_1_PART_2.map((item) => {
                const blanks = item.segments.filter((s) => s.kind === 'blank');
                const allOk = blanks.every((s) =>
                  s.kind === 'blank'
                    ? isExerciseAnswerCorrect(
                        state.s1p2[s.blank.id] ?? '',
                        s.blank.acceptedAnswers,
                      )
                    : true,
                );

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      !state.s1Checked
                        ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                        : allOk
                          ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-800/80 dark:bg-emerald-950/25'
                          : 'border-rose-200 bg-rose-50/40 dark:border-rose-800/80 dark:bg-rose-950/25'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-2 font-jp text-sm font-medium text-slate-900 sm:text-base dark:text-slate-100">
                        <span className="mr-1 font-bold text-slate-600 dark:text-slate-400">
                          {item.marker}
                        </span>
                        {item.segments.map((seg, sIdx) => {
                          if (seg.kind === 'text') {
                            return <span key={sIdx}>{seg.text}</span>;
                          }
                          if (seg.kind === 'shaded-particle') {
                            return (
                              <span
                                key={sIdx}
                                className="inline-block rounded-sm bg-slate-200 px-1.5 py-0.5 font-bold text-slate-900 dark:bg-slate-700 dark:text-slate-100"
                              >
                                {seg.text}
                              </span>
                            );
                          }
                          const bVal = state.s1p2[seg.blank.id] ?? '';
                          const bOk = isExerciseAnswerCorrect(
                            bVal,
                            seg.blank.acceptedAnswers,
                          );
                          return (
                            <input
                              key={seg.blank.id}
                              type="text"
                              value={bVal}
                              aria-label={`${item.marker} champ ${sIdx + 1}`}
                              onChange={(e) =>
                                setState((prev) => ({
                                  ...prev,
                                  s1p2: {
                                    ...prev.s1p2,
                                    [seg.blank.id]: applyIme(e.target.value),
                                  },
                                  s1Checked: false,
                                }))
                              }
                              onBlur={(e) => {
                                const finalized = finalizeIme(e.target.value);
                                if (finalized !== e.target.value) {
                                  setState((prev) => ({
                                    ...prev,
                                    s1p2: {
                                      ...prev.s1p2,
                                      [seg.blank.id]: finalized,
                                    },
                                  }));
                                }
                              }}
                              placeholder={seg.blank.placeholder}
                              className={`min-h-[40px] max-w-full rounded-lg border px-2.5 py-1 font-jp text-sm font-semibold focus:outline-none sm:text-base ${
                                seg.blank.widthClass ?? 'w-44'
                              } ${
                                seg.blank.isParticleBox
                                  ? 'text-center bg-slate-200/80 dark:bg-slate-700/80'
                                  : 'bg-slate-50 dark:bg-slate-800'
                              } ${
                                state.s1Checked
                                  ? bOk
                                    ? 'border-emerald-500 text-emerald-900 dark:text-emerald-200'
                                    : 'border-rose-500 text-rose-900 dark:text-rose-200'
                                  : 'border-slate-300 text-slate-900 focus:border-emerald-500 focus:bg-white dark:border-slate-600 dark:text-slate-100 dark:focus:bg-slate-900'
                              }`}
                            />
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        aria-label={`Écouter la phrase ${item.marker}`}
                        onClick={() => handleSpeak(item.fullModelSentence)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                    </div>

                    {state.s1Checked && (
                      <div className="mt-2.5 flex flex-wrap items-start gap-2 text-xs sm:text-sm">
                        {allOk ? (
                          <>
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <span className="text-emerald-800 dark:text-emerald-300">
                              Correct — {item.fullFrenchTranslation}
                            </span>
                          </>
                        ) : (
                          <>
                            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                            <span className="text-rose-800 dark:text-rose-300">
                              Corrigé :{' '}
                              <strong className="font-jp">
                                {item.fullModelSentence}
                              </strong>{' '}
                              ({item.fullFrenchTranslation})
                            </span>
                            <GrammarTooltipTrigger
                              expectedAnswer={item.fullModelSentence}
                              contextText={item.fullFrenchTranslation}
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

          {/* PART III */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                III. Parlez de vous et de deux autres personnes (は / も)
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                1-1 · III
              </span>
            </div>

            {/* Exact example line */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex flex-wrap items-center font-jp text-sm font-semibold text-slate-900 sm:text-base dark:text-slate-100">
                <span className="mr-2 text-slate-500 dark:text-slate-400">
                  れい：
                </span>
                <span>わたしは かいしゃいんです。さとうさん</span>
                <BracketChoice
                  options={['は', 'も']}
                  selectedIndex={1}
                  checked={true}
                  correctIndex={1}
                  compact
                  readOnly
                />
                <span>かいしゃいんです。</span>
              </div>
              <button
                type="button"
                aria-label="Écouter l’exemple de la partie III"
                onClick={() =>
                  handleSpeak(
                    'わたしは かいしゃいんです。さとうさんも かいしゃいんです。',
                  )
                }
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>

            {/* Interactive free writing lines */}
            <div className="mt-4 space-y-3">
              {/* Self line */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 font-jp text-sm sm:text-base dark:border-slate-800 dark:bg-slate-900">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  わたしは
                </span>
                <input
                  type="text"
                  value={state.s1p3SelfJob}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      s1p3SelfJob: e.target.value,
                    }))
                  }
                  placeholder="ex. かいしゃいん / がくせい"
                  className="min-h-[40px] w-52 max-w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none sm:text-base dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  です。
                </span>
              </div>

              {/* 2 comparison lines */}
              {state.s1p3Rows.map((row, idx) => {
                const evaluation = evaluateS1P3Row(row);
                const showRowFeedback =
                  state.s1Checked && evaluation.status !== 'empty';
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-4 transition-colors ${
                      !showRowFeedback
                        ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                        : evaluation.status === 'correct'
                          ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-800/80 dark:bg-emerald-950/25'
                          : 'border-rose-200 bg-rose-50/40 dark:border-rose-800/80 dark:bg-rose-950/25'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-y-2 font-jp text-sm sm:text-base">
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => {
                          const nextRows: WorkbookState['s1p3Rows'] = [
                            {...state.s1p3Rows[0]},
                            {...state.s1p3Rows[1]},
                          ];
                          nextRows[idx].name = e.target.value;
                          setState((prev) => ({...prev, s1p3Rows: nextRows}));
                        }}
                        placeholder="Nom (ex. さとう)"
                        className="min-h-[40px] w-36 max-w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                      />
                      <span className="ml-1.5 font-semibold text-slate-900 dark:text-slate-100">
                        さん
                      </span>
                      <BracketChoice
                        options={['は', 'も']}
                        selectedIndex={
                          row.particle === 'は'
                            ? 0
                            : row.particle === 'も'
                              ? 1
                              : null
                        }
                        onSelect={(choiceIdx) => {
                          const nextRows: WorkbookState['s1p3Rows'] = [
                            {...state.s1p3Rows[0]},
                            {...state.s1p3Rows[1]},
                          ];
                          nextRows[idx].particle = choiceIdx === 0 ? 'は' : 'も';
                          setState((prev) => ({...prev, s1p3Rows: nextRows}));
                        }}
                        compact
                      />
                      <input
                        type="text"
                        value={row.job}
                        onChange={(e) => {
                          const nextRows: WorkbookState['s1p3Rows'] = [
                            {...state.s1p3Rows[0]},
                            {...state.s1p3Rows[1]},
                          ];
                          nextRows[idx].job = e.target.value;
                          setState((prev) => ({...prev, s1p3Rows: nextRows}));
                        }}
                        placeholder="profession…"
                        className="min-h-[40px] w-44 max-w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                      />
                      <span className="ml-1.5 font-semibold text-slate-900 dark:text-slate-100">
                        です。
                      </span>
                    </div>

                    {showRowFeedback && (
                      <div className="mt-2.5 flex items-center gap-1.5 text-xs sm:text-sm">
                        {evaluation.status === 'correct' ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                        )}
                        <span
                          className={
                            evaluation.status === 'correct'
                              ? 'text-emerald-800 dark:text-emerald-300'
                              : 'text-rose-800 dark:text-rose-300'
                          }
                        >
                          {evaluation.message}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}

              {state.s1p3SelfJob.trim() && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const parts = [
                        `わたしは ${state.s1p3SelfJob.trim()}です。`,
                        ...state.s1p3Rows
                          .filter((r) => r.name.trim() && r.particle && r.job.trim())
                          .map(
                            (r) =>
                              `${r.name.trim()}さん${r.particle} ${r.job.trim()}です。`,
                          ),
                      ];
                      handleSpeak(parts.join(' '));
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400 dark:hover:bg-slate-700"
                  >
                    <Volume2 className="h-4 w-4 shrink-0" />
                    <span>Écouter mes phrases</span>
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Sheet 1-1 Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCheckS1}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <ClipboardCheck className="h-4 w-4 shrink-0" />
                <span>Vérifier la fiche 1-1</span>
              </button>
              {state.s1Checked && s1Score.correct < s1Score.total && (
                <button
                  type="button"
                  onClick={handleRetryErrorsS1}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60"
                >
                  <Wrench className="h-4 w-4 shrink-0" />
                  <span>Réessayer mes erreurs ({s1Score.total - s1Score.correct})</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleRevealS1}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Eye className="h-4 w-4 shrink-0" />
                <span>Afficher le corrigé</span>
              </button>
              <button
                type="button"
                onClick={handleResetS1}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4 shrink-0" />
                <span>Effacer</span>
              </button>
            </div>

            {state.s1Checked && (
              <div className="font-mono text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                Parties I & II : {s1Score.correct} / {s1Score.total}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          SHEET 1-2 : 自己紹介・友達紹介 (Page 2 / p.3 du cahier)
      ====================================================================== */}
      {selectedLessonNumber === 1 && activeSheet === '1-2' && (
        <div className="space-y-5">
          {/* 1. カリナさん */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-jp text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                1. カリナさん
              </h2>
              <button
                type="button"
                onClick={() =>
                  handleSpeak(
                    'インドネシアから きました。ふじだいがくの がくせいです。24さいです。',
                  )
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400"
              >
                <Volume2 className="h-3.5 w-3.5 shrink-0" />
                <span>Écouter</span>
              </button>
            </div>

            <div className="mt-4 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              {/* Exact Karina portrait card from PDF */}
              {!img2Error ? (
                <div className="shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700">
                  <img
                    src={karinaImgSrc}
                    alt="Portrait de カリナ : ふじだいがく がくせい (24)"
                    referrerPolicy="no-referrer"
                    onError={() => setImg2Error(true)}
                    className="h-48 w-auto object-contain"
                  />
                </div>
              ) : (
                <div className="w-40 shrink-0 rounded-xl border border-slate-300 bg-slate-50 p-4 text-center font-jp text-sm dark:border-slate-700 dark:bg-slate-800">
                  <div className="font-bold">カリナ</div>
                  <div className="mt-6 text-xs text-slate-600 dark:text-slate-300">
                    ふじだいがく
                    <br />
                    がくせい (24)
                  </div>
                </div>
              )}

              {/* Exact 3 lines */}
              <div className="min-w-0 flex-1 space-y-3.5 font-jp text-sm sm:text-base">
                <div className="flex flex-wrap items-center gap-1.5 text-slate-800 dark:text-slate-200">
                  <span className="border-b-2 border-slate-400 px-2 pb-0.5 font-bold dark:border-slate-500">
                    インドネシア
                  </span>
                  <span>から きました。</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-slate-900 dark:text-slate-100">
                  <span>ふじだいがくの</span>
                  <input
                    type="text"
                    value={state.s2KarinaJob}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        s2KarinaJob: applyIme(e.target.value),
                        s2Checked: false,
                      }))
                    }
                    onBlur={(e) => {
                      const finalized = finalizeIme(e.target.value);
                      if (finalized !== e.target.value) {
                        setState((prev) => ({...prev, s2KarinaJob: finalized}));
                      }
                    }}
                    placeholder="statut…"
                    className={`min-h-[40px] w-40 rounded-lg border px-3 py-1 font-jp text-sm font-semibold focus:outline-none sm:text-base ${
                      state.s2Checked
                        ? s2KarinaJobOk
                          ? 'border-emerald-500 bg-emerald-50/60 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : 'border-rose-500 bg-rose-50/60 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                        : 'border-slate-300 bg-slate-50 text-slate-900 focus:border-emerald-500 focus:bg-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900'
                    }`}
                  />
                  <span>です。</span>
                  {state.s2Checked &&
                    (s2KarinaJobOk ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                        <XCircle className="h-4 w-4 shrink-0" />
                        がくせい
                      </span>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-slate-900 dark:text-slate-100">
                  <input
                    type="text"
                    value={state.s2KarinaAge}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        s2KarinaAge: applyIme(e.target.value),
                        s2Checked: false,
                      }))
                    }
                    onBlur={(e) => {
                      const finalized = finalizeIme(e.target.value);
                      if (finalized !== e.target.value) {
                        setState((prev) => ({...prev, s2KarinaAge: finalized}));
                      }
                    }}
                    placeholder="âge…"
                    className={`min-h-[40px] w-28 rounded-lg border px-3 py-1 font-jp text-sm font-semibold focus:outline-none sm:text-base ${
                      state.s2Checked
                        ? s2KarinaAgeOk
                          ? 'border-emerald-500 bg-emerald-50/60 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : 'border-rose-500 bg-rose-50/60 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
                        : 'border-slate-300 bg-slate-50 text-slate-900 focus:border-emerald-500 focus:bg-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900'
                    }`}
                  />
                  <span>さいです。</span>
                  {state.s2Checked &&
                    (s2KarinaAgeOk ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                        <XCircle className="h-4 w-4 shrink-0" />
                        24 (にじゅうよん)
                      </span>
                    ))}
                </div>
              </div>
            </div>
          </section>

          {/* 2. わたし */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-jp text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                  2. わたし
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Présentez-vous en japonais (nom, pays, université/entreprise & statut, âge).
                </p>
              </div>
              <button
                type="button"
                disabled={!state.s2Self.name.trim() && !state.s2Self.origin.trim()}
                onClick={() => {
                  const lines = [
                    state.s2Self.name.trim()
                      ? `わたしは ${state.s2Self.name.trim()}です。`
                      : '',
                    state.s2Self.origin.trim()
                      ? `${state.s2Self.origin.trim()}から きました。`
                      : '',
                    state.s2Self.org.trim() && state.s2Self.role.trim()
                      ? `${state.s2Self.org.trim()}の ${state.s2Self.role.trim()}です。`
                      : '',
                    state.s2Self.age.trim()
                      ? `${state.s2Self.age.trim()}さいです。`
                      : '',
                  ].filter(Boolean);
                  handleSpeak(lines.join(' '));
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-600 hover:bg-sky-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400"
              >
                <Volume2 className="h-3.5 w-3.5 shrink-0" />
                <span>Écouter ma présentation</span>
              </button>
            </div>

            <div className="mt-4 space-y-3 font-jp text-sm sm:text-base">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  わたしは
                </span>
                <input
                  type="text"
                  value={state.s2Self.name}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      s2Self: {...prev.s2Self, name: e.target.value},
                    }))
                  }
                  placeholder="votre nom (sans さん)"
                  className="min-h-[42px] w-56 max-w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                <span>です。</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={state.s2Self.origin}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      s2Self: {...prev.s2Self, origin: e.target.value},
                    }))
                  }
                  placeholder="ex. フランス"
                  className="min-h-[42px] w-48 max-w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                <span>から きました。</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={state.s2Self.org}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      s2Self: {...prev.s2Self, org: e.target.value},
                    }))
                  }
                  placeholder="entreprise / école"
                  className="min-h-[42px] w-44 max-w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                <span className="font-bold">の</span>
                <input
                  type="text"
                  value={state.s2Self.role}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      s2Self: {...prev.s2Self, role: e.target.value},
                    }))
                  }
                  placeholder="ex. しゃいん / がくせい"
                  className="min-h-[42px] w-44 max-w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                <span>です。</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={state.s2Self.age}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      s2Self: {...prev.s2Self, age: e.target.value},
                    }))
                  }
                  placeholder="ex. 25"
                  className="min-h-[42px] w-32 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                <span>さいです。</span>
              </div>
            </div>
          </section>

          {/* 3. 友達について書きましょう。 */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-jp text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                  3.{' '}
                  <ruby>
                    友達<rt>ともだち</rt>
                  </ruby>
                  について
                  <ruby>
                    書<rt>か</rt>
                  </ruby>
                  きましょう。
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Write about a friend. · Présentez un(e) ami(e) sur le même modèle.
                </p>
              </div>
              <button
                type="button"
                disabled={
                  !state.s2Friend.name.trim() && !state.s2Friend.origin.trim()
                }
                onClick={() => {
                  const lines = [
                    state.s2Friend.name.trim()
                      ? `${state.s2Friend.name.trim()}さん。`
                      : '',
                    state.s2Friend.origin.trim()
                      ? `${state.s2Friend.origin.trim()}から きました。`
                      : '',
                    state.s2Friend.org.trim() && state.s2Friend.role.trim()
                      ? `${state.s2Friend.org.trim()}の ${state.s2Friend.role.trim()}です。`
                      : '',
                    state.s2Friend.age.trim()
                      ? `${state.s2Friend.age.trim()}さいです。`
                      : '',
                  ].filter(Boolean);
                  handleSpeak(lines.join(' '));
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-600 hover:bg-sky-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400"
              >
                <Volume2 className="h-3.5 w-3.5 shrink-0" />
                <span>Écouter</span>
              </button>
            </div>

            <div className="mt-4 space-y-3 font-jp text-sm sm:text-base">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={state.s2Friend.name}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      s2Friend: {...prev.s2Friend, name: e.target.value},
                    }))
                  }
                  placeholder="nom de l’ami(e)"
                  className="min-h-[42px] w-48 max-w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                <span className="font-semibold">さん</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:pl-6">
                <input
                  type="text"
                  value={state.s2Friend.origin}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      s2Friend: {...prev.s2Friend, origin: e.target.value},
                    }))
                  }
                  placeholder="pays / ville"
                  className="min-h-[42px] w-48 max-w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                <span>から きました。</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:pl-6">
                <input
                  type="text"
                  value={state.s2Friend.org}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      s2Friend: {...prev.s2Friend, org: e.target.value},
                    }))
                  }
                  placeholder="entreprise / école"
                  className="min-h-[42px] w-44 max-w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                <span className="font-bold">の</span>
                <input
                  type="text"
                  value={state.s2Friend.role}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      s2Friend: {...prev.s2Friend, role: e.target.value},
                    }))
                  }
                  placeholder="statut / profession"
                  className="min-h-[42px] w-44 max-w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                <span>です。</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:pl-6">
                <input
                  type="text"
                  value={state.s2Friend.age}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      s2Friend: {...prev.s2Friend, age: e.target.value},
                    }))
                  }
                  placeholder="âge"
                  className="min-h-[42px] w-32 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-jp text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
                />
                <span>さいです。</span>
              </div>
            </div>
          </section>

          {/* Sheet 1-2 Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCheckS2}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <ClipboardCheck className="h-4 w-4 shrink-0" />
                <span>Vérifier (カリナさん)</span>
              </button>
              {state.s2Checked && (!s2KarinaJobOk || !s2KarinaAgeOk) && (
                <button
                  type="button"
                  onClick={handleRetryErrorsS2}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60"
                >
                  <Wrench className="h-4 w-4 shrink-0" />
                  <span>Réessayer mes erreurs</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleRevealS2Karina}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Eye className="h-4 w-4 shrink-0" />
                <span>Corrigé カリナ</span>
              </button>
              <button
                type="button"
                onClick={handleResetS2}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4 shrink-0" />
                <span>Effacer</span>
              </button>
            </div>

            {state.s2Checked && (
              <div className="font-mono text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                カリナさん : {(s2KarinaJobOk ? 1 : 0) + (s2KarinaAgeOk ? 1 : 0)} / 2
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          SHEET 1-3 : 文法チェックシート (/10) (Page 3 / p.4 du cahier)
      ====================================================================== */}
      {selectedLessonNumber === 1 && activeSheet === '1-3' && (
        <div className="space-y-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            {/* Top row with exact PDF /10 score box */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-jp text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                  文法チェックシート — Choisissez l’option correcte dans chaque crochet
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Cliquez sur la bonne réponse pour l’entourer ({s3AnsweredCount}/10 répondues).
                </p>
              </div>

              <div className="flex min-w-[104px] items-center justify-center rounded-xl border-2 border-slate-300 bg-slate-50 px-4 py-2 font-mono text-lg font-bold text-slate-900 tabular-nums dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                <span
                  className={
                    state.s3Checked
                      ? s3Score >= 8
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : s3Score >= 5
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }
                >
                  {state.s3Checked ? s3Score : '—'}
                </span>
                <span className="ml-1 text-slate-500 dark:text-slate-400">
                  / 10
                </span>
              </div>
            </div>

            {/* Exact れい row */}
            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-jp text-sm text-slate-900 sm:text-base dark:text-slate-100">
                <span className="font-bold text-slate-500 dark:text-slate-400">
                  れい：
                </span>
                <span>
                  <strong className="text-slate-700 dark:text-slate-300">
                    A：
                  </strong>
                  あなたは がくせいですか。
                </span>
                <span className="inline-flex flex-wrap items-center">
                  <strong className="text-slate-700 dark:text-slate-300">
                    B：
                  </strong>
                  <BracketChoice
                    options={['はい、わたしです。', 'はい、がくせいです。']}
                    selectedIndex={1}
                    checked={true}
                    correctIndex={1}
                    readOnly
                  />
                </span>
              </div>
              <button
                type="button"
                aria-label="Écouter l’exemple de la fiche 1-3"
                onClick={() =>
                  handleSpeak('あなたは がくせいですか。はい、がくせいです。')
                }
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>

            {/* Exact 10 questions */}
            <div className="mt-4 space-y-3">
              {SHEET_1_3_GRAMMAR_CHECK.map(renderS3QuestionRow)}
            </div>
          </section>

          {/* Sheet 1-3 Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCheckS3}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                <ClipboardCheck className="h-4 w-4 shrink-0" />
                <span>Corriger (/10)</span>
              </button>
              {state.s3Checked && s3Score < 10 && (
                <button
                  type="button"
                  onClick={handleRetryErrorsS3}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60"
                >
                  <Wrench className="h-4 w-4 shrink-0" />
                  <span>Réessayer mes erreurs ({10 - s3Score})</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleRevealS3}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Eye className="h-4 w-4 shrink-0" />
                <span>Afficher le corrigé</span>
              </button>
              <button
                type="button"
                onClick={handleResetS3}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-4 w-4 shrink-0" />
                <span>Recommencer</span>
              </button>
            </div>

            {state.s3Checked && (
              <div className="font-mono text-sm font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                Note finale : {s3Score} / 10
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Sheet Pagination */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3 sm:gap-3 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          disabled={currentSheetIndex <= 0}
          onClick={() => {
            const prev = currentLessonSheets[currentSheetIndex - 1];
            if (prev) setActiveSheet(prev.id);
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 sm:gap-2 sm:px-4 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ChevronLeft className="h-4 w-4 shrink-0" />
          <span className="sm:hidden">Précédente</span>
          <span className="hidden sm:inline">Fiche précédente</span>
        </button>

        <span className="min-w-0 truncate text-center font-mono text-xs font-semibold text-slate-500 tabular-nums dark:text-slate-400">
          <span className="hidden sm:inline">Fiche </span>
          {currentSheetIndex + 1} / {currentLessonSheets.length}
        </span>

        <button
          type="button"
          disabled={currentSheetIndex >= currentLessonSheets.length - 1}
          onClick={() => {
            const next = currentLessonSheets[currentSheetIndex + 1];
            if (next) setActiveSheet(next.id);
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 sm:gap-2 sm:px-4 sm:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <span className="sm:hidden">Suivante</span>
          <span className="hidden sm:inline">Fiche suivante</span>
          <ChevronRight className="h-4 w-4 shrink-0" />
        </button>
      </div>
    </div>
  );
};
