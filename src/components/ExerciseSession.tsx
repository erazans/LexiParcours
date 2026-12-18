import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Delete,
  Headphones,
  Image as ImageIcon,
  Keyboard,
  Lightbulb,
  Link2,
  Mic,
  MicOff,
  PenLine,
  Puzzle,
  RotateCcw,
  Star,
  Turtle,
  Volume2,
  X,
} from 'lucide-react';
import {getLanguageOption} from '../data/starterLists';
import {
  ExerciseItem,
  ExerciseType,
  LevelUnit,
  ReadingDisplayMode,
} from '../types/vocab';
import {
  bestSimilarityAgainstAccepted,
  evaluateWrittenAnswer,
  normalizeJapaneseCompact,
  normalizeText,
} from '../utils/exerciseEngine';
import {
  containsKanji,
  convertRomajiInputToKana,
  finalizeKanaInput,
  HIRAGANA_KEYBOARD_ROWS,
  KATAKANA_KEYBOARD_ROWS,
} from '../utils/japaneseScript';
import {
  createSpeechRecognizer,
  getGlobalSpeechRateMode,
  isSpeechRecognitionSupported,
  playFeedbackSound,
  setGlobalSpeechRateMode,
  speakText,
  SpeechRecognitionLike,
  stopSpeaking,
} from '../utils/speech';
import {analyzeSentenceTokensGrammar} from '../utils/grammarTooltips';
import {
  JapaneseSentenceDisplay,
  JapaneseTermDisplay,
  VocabIllustration,
} from './JapaneseTermDisplay';
import celebrationTrophyImg from '../assets/images/celebration_trophy_emblem_1795823514349.jpg';

interface ExerciseSessionProps {
  level: LevelUnit;
  exercises: ExerciseItem[];
  targetLang: string;
  soundEnabled: boolean;
  speakOnTokenClick: boolean;
  readingDisplayMode: ReadingDisplayMode;
  favoriteWordIds?: string[];
  onToggleFavorite?: (wordId: string) => void;
  onWordResult: (wordId: string, isCorrect: boolean, isRetry?: boolean) => void;
  onComplete: (result: {
    levelId: string;
    accuracy: number;
    earnedXp: number;
    exercisesCount: number;
  }) => void;
  onExit: () => void;
}

const TYPE_META: Record<
  ExerciseType,
  {label: string; icon: React.FC<{className?: string}>}
> = {
  reading: {label: 'Compréhension écrite', icon: BookOpen},
  writing: {label: 'Expression écrite', icon: PenLine},
  sentence: {label: 'Construction de phrase', icon: Puzzle},
  listening: {label: 'Compréhension orale', icon: Headphones},
  speaking: {label: 'Expression orale', icon: Mic},
  pairs: {label: 'Association de paires', icon: Link2},
  'visual-speaking': {label: 'Expression orale illustrée', icon: ImageIcon},
};

export const ExerciseSession: React.FC<ExerciseSessionProps> = ({
  level,
  exercises: initialExercises,
  targetLang,
  soundEnabled,
  speakOnTokenClick,
  readingDisplayMode,
  favoriteWordIds = [],
  onToggleFavorite,
  onWordResult,
  onComplete,
  onExit,
}) => {
  const [queue, setQueue] = useState<ExerciseItem[]>(initialExercises);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [completed, setCompleted] = useState(false);

  // Track words failed during this session so immediate retries don't clear error-review flag
  const failedWordIdsRef = useRef<Set<string>>(new Set());

  // Per-question interaction states
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [listeningTypingMode, setListeningTypingMode] = useState(false);
  const [selectedTokenIndices, setSelectedTokenIndices] = useState<number[]>(
    [],
  );

  // Japanese writing: Auto Romaji -> Kana IME & Full virtual Kana keyboard
  const [autoRomajiToKana, setAutoRomajiToKana] = useState(true);
  const [showKanaKeyboard, setShowKanaKeyboard] = useState(true);
  const [keyboardTab, setKeyboardTab] = useState<'hiragana' | 'katakana'>(
    'hiragana',
  );

  // Pairs matching state
  const [selectedJpPairId, setSelectedJpPairId] = useState<string | null>(null);
  const [selectedFrPairId, setSelectedFrPairId] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [wrongPairFlash, setWrongPairFlash] = useState(false);
  const wrongPairTimerRef = useRef<number | null>(null);

  // Speaking state
  const [isListeningMic, setIsListeningMic] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [spokenSimilarity, setSpokenSimilarity] = useState<number | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);
  const spokenCandidatesRef = useRef<string[]>([]);

  // Audio playback state
  const [isSpeakingAudio, setIsSpeakingAudio] = useState(false);
  const [speechRateMode, setSpeechRateMode] = useState<'normal' | 'slow'>(() =>
    getGlobalSpeechRateMode(),
  );

  const toggleSpeechRate = () => {
    const next = speechRateMode === 'slow' ? 'normal' : 'slow';
    setSpeechRateMode(next);
    setGlobalSpeechRateMode(next);
  };

  // Feedback banner state
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'wrong' | 'skipped';
    title: string;
    detail?: string;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const current = queue[currentIndex];
  const langOption = useMemo(() => getLanguageOption(targetLang), [targetLang]);
  const sttSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const isJapanese = targetLang.startsWith('ja');

  const extraFuriganaMappings = useMemo(() => {
    if (!current?.word.reading) return undefined;
    return {[current.word.term]: current.word.reading};
  }, [current]);

  // Shuffled French column for 'pairs' exercise
  const shuffledFrPairs = useMemo(() => {
    if (!current?.pairs) return [];
    const copy = [...current.pairs];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = (i * 3 + 1) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [current]);

  const resetQuestionState = useCallback((nextItem?: ExerciseItem) => {
    stopSpeaking();
    setSelectedOption(null);
    setTypedAnswer('');
    setShowHint(false);
    setListeningTypingMode(Boolean(nextItem?.isDictation));
    setSelectedTokenIndices([]);
    setSelectedJpPairId(null);
    setSelectedFrPairId(null);
    setMatchedPairIds([]);
    if (wrongPairTimerRef.current !== null) {
      window.clearTimeout(wrongPairTimerRef.current);
      wrongPairTimerRef.current = null;
    }
    setWrongPairFlash(false);
    setSpokenTranscript('');
    setSpokenSimilarity(null);
    spokenCandidatesRef.current = [];
    setMicError(null);
    setFeedback(null);
    if (nextItem?.targetScript) {
      setKeyboardTab(nextItem.targetScript);
    }
    if (recognizerRef.current) {
      try {
        recognizerRef.current.abort();
      } catch {
        // Ignore
      }
      recognizerRef.current = null;
    }
    setIsListeningMic(false);
  }, []);

  useEffect(() => {
    if (current?.targetScript) {
      setKeyboardTab(current.targetScript);
    }
    if (current?.isDictation) {
      setListeningTypingMode(true);
    }
  }, [current]);

  const playAudio = useCallback(
    (rate = 0.95, customText?: string) => {
      if (!current) return;
      speakText(customText ?? current.audioText, current.audioLang, {
        rate,
        onStart: () => setIsSpeakingAudio(true),
        onEnd: () => setIsSpeakingAudio(false),
        onError: () => setIsSpeakingAudio(false),
      });
    },
    [current],
  );

  // Auto-play audio for listening exercises
  useEffect(() => {
    if (!current || completed) return;
    if (current.type === 'listening') {
      const id = window.setTimeout(() => playAudio(0.95), 250);
      return () => window.clearTimeout(id);
    }
    if (current.type === 'writing') {
      const id = window.setTimeout(() => inputRef.current?.focus(), 120);
      return () => window.clearTimeout(id);
    }
  }, [currentIndex, current, completed, playAudio]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (wrongPairTimerRef.current !== null) {
        window.clearTimeout(wrongPairTimerRef.current);
        wrongPairTimerRef.current = null;
      }
      if (recognizerRef.current) {
        try {
          recognizerRef.current.abort();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  const submitResult = useCallback(
    (isCorrect: boolean, detail?: string, isAlmostAccent = false) => {
      if (!current || feedback) return;
      const isRetryItem = current.id.includes('-retry-');
      if (!isCorrect) {
        failedWordIdsRef.current.add(current.word.id);
      }
      const keepErrorFlag =
        isRetryItem || failedWordIdsRef.current.has(current.word.id);
      setTotalAttempts((n) => n + 1);
      onWordResult(current.word.id, isCorrect, isCorrect ? keepErrorFlag : isRetryItem);

      if (isCorrect) {
        if (!isRetryItem) {
          setFirstTryCorrect((n) => n + 1);
        }
        playFeedbackSound('correct', soundEnabled);
        setFeedback({
          status: 'correct',
          title: isAlmostAccent ? 'Correct !' : 'Excellente réponse !',
          detail: detail ?? current.explanation,
        });
      } else {
        playFeedbackSound('wrong', soundEnabled);
        setFeedback({
          status: 'wrong',
          title: 'Pas tout à fait',
          detail: `Réponse attendue : ${current.targetAnswer}`,
        });
        if (!isRetryItem) {
          setQueue((prev) => [
            ...prev,
            {...current, id: `${current.id}-retry-${Date.now()}`},
          ]);
        }
      }
    },
    [current, feedback, onWordResult, soundEnabled],
  );

  // Pair matching click handler
  const handleSelectPairCard = useCallback(
    (side: 'jp' | 'fr', wordId: string, audioText?: string) => {
      if (!current?.pairs || feedback || matchedPairIds.includes(wordId)) return;

      if (side === 'jp' && audioText) {
        speakText(audioText, current.audioLang, {rate: 0.95});
      }

      const nextJp = side === 'jp' ? wordId : selectedJpPairId;
      const nextFr = side === 'fr' ? wordId : selectedFrPairId;

      if (side === 'jp') setSelectedJpPairId(wordId);
      else setSelectedFrPairId(wordId);

      if (nextJp && nextFr) {
        if (nextJp === nextFr) {
          playFeedbackSound('correct', soundEnabled);
          const updated = [...matchedPairIds, nextJp];
          setMatchedPairIds(updated);
          setSelectedJpPairId(null);
          setSelectedFrPairId(null);

          if (updated.length === current.pairs.length) {
            submitResult(true, 'Toutes les paires sont correctement associées !');
          }
        } else {
          playFeedbackSound('wrong', soundEnabled);
          setWrongPairFlash(true);
          if (wrongPairTimerRef.current !== null) {
            window.clearTimeout(wrongPairTimerRef.current);
          }
          wrongPairTimerRef.current = window.setTimeout(() => {
            wrongPairTimerRef.current = null;
            setSelectedJpPairId(null);
            setSelectedFrPairId(null);
            setWrongPairFlash(false);
          }, 420);
        }
      }
    },
    [
      current,
      feedback,
      matchedPairIds,
      selectedJpPairId,
      selectedFrPairId,
      soundEnabled,
      submitResult,
    ],
  );

  const handleTypingChange = (rawVal: string) => {
    if (isJapanese && autoRomajiToKana) {
      const targetScript = current?.targetScript ?? keyboardTab;
      setTypedAnswer(convertRomajiInputToKana(rawVal, targetScript));
    } else {
      setTypedAnswer(rawVal);
    }
  };

  const handleTypingBlur = () => {
    if (isJapanese && autoRomajiToKana && (typedAnswer.endsWith('n') || typedAnswer.endsWith('N'))) {
      const targetScript = current?.targetScript ?? keyboardTab;
      setTypedAnswer(finalizeKanaInput(typedAnswer, targetScript));
    }
  };

  const validateMcqOption = useCallback(
    (option: string) => {
      if (!current || feedback) return;
      setSelectedOption(option);
      const ok =
        normalizeText(option) === normalizeText(current.targetAnswer);
      submitResult(ok);
    },
    [current, feedback, submitResult],
  );

  const handleCheck = useCallback(() => {
    if (!current || feedback) return;

    if (current.type === 'reading') {
      if (!selectedOption) return;
      const ok =
        normalizeText(selectedOption) === normalizeText(current.targetAnswer);
      submitResult(ok);
      return;
    }

    if (current.type === 'listening') {
      if (listeningTypingMode) {
        const finalTyped =
          isJapanese && autoRomajiToKana
            ? finalizeKanaInput(
                typedAnswer,
                current.targetScript ?? keyboardTab,
              )
            : typedAnswer;
        if (!finalTyped.trim()) return;
        const evalRes = evaluateWrittenAnswer(
          finalTyped,
          current.acceptedAnswers,
        );
        submitResult(
          evalRes.isCorrect,
          evalRes.almostAccent
            ? `Écriture attendue : ${current.targetAnswer}`
            : undefined,
          evalRes.almostAccent,
        );
      } else {
        if (!selectedOption) return;
        const ok =
          normalizeText(selectedOption) === normalizeText(current.targetAnswer);
        submitResult(ok);
      }
      return;
    }

    if (current.type === 'writing') {
      const finalTyped =
        isJapanese && autoRomajiToKana
          ? finalizeKanaInput(
              typedAnswer,
              current.targetScript ?? keyboardTab,
            )
          : typedAnswer;
      if (!finalTyped.trim()) return;
      setTypedAnswer(finalTyped);
      const evalRes = evaluateWrittenAnswer(
        finalTyped,
        current.acceptedAnswers,
      );
      submitResult(
        evalRes.isCorrect,
        evalRes.almostAccent
          ? `Forme cible : ${current.targetAnswer}`
          : current.explanation,
        evalRes.almostAccent,
      );
      return;
    }

    if (current.type === 'sentence') {
      if (selectedTokenIndices.length === 0 || !current.sentenceTokens) return;
      const built = selectedTokenIndices
        .map((idx) => current.sentenceTokens![idx])
        .join('');
      const ok =
        normalizeJapaneseCompact(built) ===
        normalizeJapaneseCompact(current.targetAnswer);
      submitResult(ok);
      return;
    }

    if (current.type === 'speaking' || current.type === 'visual-speaking') {
      if (!spokenTranscript.trim()) return;
      const candidates =
        spokenCandidatesRef.current.length > 0
          ? spokenCandidatesRef.current
          : [spokenTranscript];
      const score = bestSimilarityAgainstAccepted(
        candidates,
        current.acceptedAnswers,
      );
      setSpokenSimilarity(Math.round(score * 100));
      submitResult(
        score >= 0.68,
        `Prononciation détectée : « ${spokenTranscript} » (${Math.round(score * 100)}%)`,
      );
    }
  }, [
    current,
    feedback,
    selectedOption,
    listeningTypingMode,
    isJapanese,
    autoRomajiToKana,
    typedAnswer,
    keyboardTab,
    selectedTokenIndices,
    spokenTranscript,
    submitResult,
  ]);

  const handleStartMicrophone = () => {
    if (!current || feedback) return;
    setMicError(null);

    if (isListeningMic && recognizerRef.current) {
      recognizerRef.current.stop();
      setIsListeningMic(false);
      return;
    }

    const rec = createSpeechRecognizer(current.audioLang);
    if (!rec) {
      setMicError(
        'La reconnaissance vocale n’est pas disponible sur ce navigateur. Utilisez « Impossible de parler maintenant » ci-dessous.',
      );
      return;
    }

    recognizerRef.current = rec;
    setSpokenTranscript('');
    setSpokenSimilarity(null);
    spokenCandidatesRef.current = [];
    setIsListeningMic(true);

    let latestTranscript = '';
    let latestCandidates: string[] = [];
    let finalTranscript = '';
    let finalCandidates: string[] = [];

    rec.onresult = (event) => {
      const segmentPrimary: string[] = [];
      let hasFinal = false;
      let maxAlts = 1;

      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const primary = res[0]?.transcript ?? '';
        segmentPrimary.push(primary);
        if (res.isFinal) hasFinal = true;
        if (typeof res.length === 'number' && res.length > maxAlts) {
          maxAlts = res.length;
        }
      }

      const clean = segmentPrimary.join(' ').trim();
      const candidateSet = new Set<string>();
      if (clean) candidateSet.add(clean);

      // Combine parallel alternatives across segments
      for (let altIdx = 0; altIdx < maxAlts; altIdx++) {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const altText = res[altIdx]?.transcript ?? res[0]?.transcript ?? '';
          if (altText) parts.push(altText);
        }
        const joined = parts.join(' ').trim();
        if (joined) candidateSet.add(joined);
      }

      // Also substitute each segment's alternatives individually into the full utterance
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const segLen = typeof res.length === 'number' ? res.length : 1;
        for (let altIdx = 1; altIdx < segLen; altIdx++) {
          const altText = res[altIdx]?.transcript;
          if (!altText) continue;
          const parts = [...segmentPrimary];
          parts[i] = altText;
          const joined = parts.join(' ').trim();
          if (joined) candidateSet.add(joined);
        }
      }

      const candidates = Array.from(candidateSet);
      latestTranscript = clean;
      latestCandidates = candidates;
      spokenCandidatesRef.current = candidates;

      if (hasFinal) {
        finalTranscript = clean;
        finalCandidates = candidates;
      }

      setSpokenTranscript(clean);
      const score = bestSimilarityAgainstAccepted(
        candidates,
        current.acceptedAnswers,
      );
      setSpokenSimilarity(Math.round(score * 100));
    };

    rec.onerror = (err) => {
      setIsListeningMic(false);
      if (err.error === 'not-allowed' || err.error === 'service-not-allowed') {
        setMicError(
          'Accès au microphone refusé. Autorisez le micro ou passez cet exercice oral.',
        );
      } else if (err.error === 'no-speech') {
        setMicError('Aucune voix détectée. Rapprochez-vous et réessayez.');
      } else {
        setMicError('Impossible de capter l’audio. Réessayez.');
      }
    };

    rec.onend = () => {
      setIsListeningMic(false);
      const textToEval = finalTranscript || latestTranscript;
      const candidatesToEval =
        finalCandidates.length > 0 ? finalCandidates : latestCandidates;
      if (textToEval.trim() && candidatesToEval.length > 0) {
        const score = bestSimilarityAgainstAccepted(
          candidatesToEval,
          current.acceptedAnswers,
        );
        setSpokenSimilarity(Math.round(score * 100));
        if (score >= 0.68) {
          submitResult(
            true,
            `Prononciation validée : « ${textToEval} » (${Math.round(score * 100)}%)`,
          );
        }
      }
    };

    try {
      rec.start();
    } catch {
      setIsListeningMic(false);
      setMicError('Microphone indisponible pour le moment.');
    }
  };

  const handleSkipSpeaking = () => {
    if (!current || feedback) return;
    if (recognizerRef.current) {
      try {
        recognizerRef.current.abort();
      } catch {
        // Ignore
      }
    }
    setIsListeningMic(false);
    setFeedback({
      status: 'skipped',
      title: 'Exercice oral passé',
      detail: `Prononciation cible : ${current.targetAnswer}`,
    });
  };

  const handleContinue = useCallback(() => {
    stopSpeaking();
    if (currentIndex + 1 >= queue.length) {
      const baseCount = Math.max(1, initialExercises.length);
      const accuracy = Math.min(
        100,
        Math.round((firstTryCorrect / baseCount) * 100),
      );
      const earnedXp = Math.max(
        15,
        Math.round(baseCount * 5 * (0.5 + accuracy / 200)),
      );
      playFeedbackSound('complete', soundEnabled);
      setCompleted(true);
      onComplete({
        levelId: level.id,
        accuracy,
        earnedXp,
        exercisesCount: Math.max(totalAttempts, baseCount),
      });
    } else {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      resetQuestionState(queue[nextIdx]);
    }
  }, [
    currentIndex,
    queue,
    initialExercises.length,
    firstTryCorrect,
    soundEnabled,
    onComplete,
    level.id,
    totalAttempts,
    resetQuestionState,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (completed) return;
      if (e.key === 'Enter') {
        if (feedback) {
          e.preventDefault();
          handleContinue();
        } else if (
          current?.type === 'writing' ||
          (current?.type === 'listening' && listeningTypingMode)
        ) {
          e.preventDefault();
          handleCheck();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    completed,
    feedback,
    current,
    listeningTypingMode,
    handleContinue,
    handleCheck,
  ]);

  if (completed) {
    const baseCount = Math.max(1, initialExercises.length);
    const accuracy = Math.min(
      100,
      Math.round((firstTryCorrect / baseCount) * 100),
    );
    const earnedXp = Math.max(
      15,
      Math.round(baseCount * 5 * (0.5 + accuracy / 200)),
    );
    const stars = accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1;

    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="inline-flex rounded-2xl bg-white p-2 dark:ring-1 dark:ring-slate-700">
            <img
              src={celebrationTrophyImg}
              alt="Trophée de réussite"
              referrerPolicy="no-referrer"
              className="h-36 w-36 rounded-xl object-contain"
            />
          </div>

          <div className="mt-4 flex items-center justify-center gap-2">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`h-8 w-8 ${
                  s <= stars
                    ? 'fill-amber-400 text-amber-400'
                    : 'text-slate-200 dark:text-slate-700'
                }`}
              />
            ))}
          </div>

          <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Session terminée !
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {level.title}
          </p>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="font-mono text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-400">
                +{earnedXp}
              </div>
              <div className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                XP gagnés
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {accuracy}%
              </div>
              <div className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                Précision
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="font-mono text-2xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
                {stars}/3
              </div>
              <div className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                Étoiles
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onExit}
              className="min-h-[48px] rounded-xl bg-emerald-600 px-8 py-3 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              Continuer
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!current) return null;

  const progressPct = Math.round((currentIndex / queue.length) * 100);
  const TypeIcon = TYPE_META[current.type].icon;
  const activeKeyboardRows =
    keyboardTab === 'katakana'
      ? KATAKANA_KEYBOARD_ROWS
      : HIRAGANA_KEYBOARD_ROWS;
  const targetScriptLabel =
    (current.targetScript ?? keyboardTab) === 'katakana'
      ? 'Katakana'
      : 'Hiragana';

  const canCheck =
    (current.type === 'reading' && Boolean(selectedOption)) ||
    (current.type === 'writing' && typedAnswer.trim().length > 0) ||
    (current.type === 'sentence' && selectedTokenIndices.length > 0) ||
    (current.type === 'listening' &&
      (listeningTypingMode
        ? typedAnswer.trim().length > 0
        : Boolean(selectedOption))) ||
    ((current.type === 'speaking' || current.type === 'visual-speaking') &&
      spokenTranscript.trim().length > 0);

  const isOralExercise =
    current.type === 'listening' ||
    current.type === 'speaking' ||
    current.type === 'visual-speaking';
  const cleanedPromptSubtext = current.promptSubtext
    ? current.promptSubtext.replace(/^Sens\s*:\s*/i, '').trim()
    : '';
  const oralTranslation = isOralExercise
    ? cleanedPromptSubtext || current.word.translation
    : null;
  const oralWordTranslationExtra =
    isOralExercise &&
    oralTranslation &&
    normalizeText(oralTranslation) !== normalizeText(current.word.translation)
      ? `${current.word.term} : ${current.word.translation}`
      : null;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-28px)] max-w-3xl flex-col justify-between pb-2 sm:min-h-[calc(100vh-120px)] sm:pb-6">
      {/* Top exercise progress bar */}
      <div>
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onExit();
            }}
            aria-label="Quitter la leçon"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 sm:h-11 sm:w-11 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex-1 min-w-0">
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
                style={{width: `${Math.max(5, progressPct)}%`}}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={toggleSpeechRate}
            aria-pressed={speechRateMode === 'slow'}
            title="Vitesse de prononciation (0.75x lent / 1.0x normal)"
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 font-mono text-xs font-semibold transition-colors whitespace-nowrap ${
              speechRateMode === 'slow'
                ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            <Turtle className="h-3.5 w-3.5 shrink-0" />
            <span>{speechRateMode === 'slow' ? '0.75x' : '1.0x'}</span>
          </button>
        </div>

        {/* Exercise stage card */}
        <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 sm:mt-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2 min-w-0">
              <TypeIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">{TYPE_META[current.type].label}</span>
              {current.isKanaReplaced && (
                <span className="text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                  · Mode Kana progressif
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onToggleFavorite && current.word?.id && (
                <button
                  type="button"
                  onClick={() => onToggleFavorite(current.word.id)}
                  title={
                    favoriteWordIds.includes(current.word.id) || current.word.favorite
                      ? 'Retirer des favoris'
                      : 'Ajouter aux favoris (à retravailler)'
                  }
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${
                    favoriteWordIds.includes(current.word.id) || current.word.favorite
                      ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-amber-300 hover:text-amber-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 shrink-0 ${
                      favoriteWordIds.includes(current.word.id) || current.word.favorite
                        ? 'fill-amber-400 text-amber-500'
                        : ''
                    }`}
                  />
                  <span className="hidden sm:inline">Favori</span>
                </button>
              )}
              <span className="font-mono tabular-nums whitespace-nowrap shrink-0">
                Question {currentIndex + 1} / {queue.length}
              </span>
            </div>
          </div>

          <h2 className="mt-2 font-display text-base font-bold leading-snug text-slate-900 sm:mt-3 sm:text-2xl dark:text-slate-100">
            {current.instruction}
          </h2>

          {/* === 1. COMPREHENSION ECRITE (READING) === */}
          {current.type === 'reading' && (
            <div className="mt-3.5 space-y-3.5 sm:mt-6 sm:space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-5 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="flex items-center gap-3 min-w-0 sm:gap-4">
                  <VocabIllustration
                    term={current.word.term}
                    translation={current.word.translation}
                    category={current.word.category}
                    className="h-12 w-12 sm:h-16 sm:w-16"
                  />
                  <div className="min-w-0">
                    <JapaneseTermDisplay
                      text={current.prompt}
                      reading={current.promptReading}
                      romaji={current.promptRomaji}
                      mode={readingDisplayMode}
                      sizeClass="text-xl sm:text-3xl"
                    />
                    {current.promptExampleSentence ? (
                      <div className="mt-1.5 flex items-center gap-1.5 text-slate-600 sm:mt-2.5 dark:text-slate-300">
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                          Ex :
                        </span>
                        <JapaneseSentenceDisplay
                          sentence={current.promptExampleSentence}
                          mode={readingDisplayMode}
                          extraMappings={extraFuriganaMappings}
                          className="text-xs leading-relaxed text-slate-700 sm:text-sm sm:leading-loose dark:text-slate-300"
                        />
                      </div>
                    ) : (
                      current.promptSubtext && (
                        <div className="mt-1.5 font-jp text-xs text-slate-600 sm:mt-2 sm:text-sm dark:text-slate-300">
                          {current.promptSubtext}
                        </div>
                      )
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => playAudio(0.95)}
                  className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-sky-300 hover:text-sky-700 sm:min-h-[44px] sm:px-4 sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:text-sky-300 whitespace-nowrap shrink-0"
                >
                  <Volume2 className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Écouter</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
                {current.options?.map((option, idx) => {
                  const isSelected = selectedOption === option;
                  const isAnswer =
                    normalizeText(option) ===
                    normalizeText(current.targetAnswer);
                  let style =
                    'border-slate-200 bg-white text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/30 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/30';
                  if (feedback) {
                    if (isAnswer) {
                      style =
                        'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-100';
                    } else if (isSelected && !isAnswer) {
                      style =
                        'border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-100';
                    } else {
                      style =
                        'border-slate-200 bg-slate-50/60 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-600';
                    }
                  } else if (isSelected) {
                    style =
                      'border-emerald-600 bg-emerald-50 text-emerald-950 font-semibold ring-2 ring-emerald-200 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-100 dark:ring-emerald-900';
                  }

                  const isWrongSelected = Boolean(feedback && isSelected && !isAnswer);

                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() => {
                        if (selectedOption !== option) {
                          playFeedbackSound('tap', soundEnabled);
                          setSelectedOption(option);
                        }
                      }}
                      onDoubleClick={() => validateMcqOption(option)}
                      className={`flex min-h-[46px] select-none items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors sm:min-h-[54px] sm:px-4 sm:py-3 sm:text-base ${style}`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/20 font-mono text-xs font-semibold">
                        {idx + 1}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
                        <span
                          className={
                            isWrongSelected
                              ? 'line-through decoration-2 text-rose-700 dark:text-rose-300'
                              : undefined
                          }
                        >
                          {option}
                        </span>
                        {isWrongSelected && (
                          <>
                            <span
                              aria-hidden="true"
                              className="text-slate-400 dark:text-slate-500"
                            >
                              →
                            </span>
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              {current.targetAnswer}
                            </span>
                          </>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* === 2. EXPRESSION ECRITE (WRITING WITH AUTO ROMAJI->KANA & FULL KANA KEYBOARD) === */}
          {current.type === 'writing' && (
            <div className="mt-3.5 space-y-3.5 sm:mt-6 sm:space-y-5">
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:gap-4 sm:p-5 dark:border-slate-700 dark:bg-slate-800/60">
                <VocabIllustration
                  term={current.word.term}
                  translation={current.word.translation}
                  category={current.word.category}
                  className="h-12 w-12 sm:h-16 sm:w-16"
                />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    À traduire en {langOption.label} ({targetScriptLabel})
                  </div>
                  <div className="mt-0.5 font-display text-xl font-bold text-slate-900 sm:mt-1 sm:text-3xl dark:text-slate-100">
                    {current.prompt}
                  </div>
                  {current.promptSubtext && (
                    <div className="mt-1 text-xs text-slate-600 sm:mt-1.5 sm:text-sm dark:text-slate-300">
                      {current.promptSubtext}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="writing-input"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    Votre réponse ({targetScriptLabel})
                  </label>

                  {isJapanese && !feedback && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAutoRomajiToKana((v) => !v)}
                        className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          autoRomajiToKana
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {autoRomajiToKana
                          ? `Auto Rōmaji → ${targetScriptLabel}`
                          : 'Saisie brute'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowKanaKeyboard((k) => !k)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                      >
                        <Keyboard className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>
                          {showKanaKeyboard
                            ? 'Masquer le clavier'
                            : 'Clavier Kana'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="relative mt-2">
                  {feedback?.status === 'wrong' ? (
                    <div className="flex min-h-[54px] w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-rose-300 bg-white px-4 py-3 font-jp text-lg dark:border-rose-700/80 dark:bg-slate-900">
                      <span className="line-through decoration-2 text-rose-600 dark:text-rose-400">
                        {typedAnswer.trim() || 'Aucune réponse'}
                      </span>
                      <span
                        aria-hidden="true"
                        className="font-sans text-base text-slate-400 dark:text-slate-500"
                      >
                        →
                      </span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        {current.targetAnswer}
                      </span>
                    </div>
                  ) : (
                    <>
                      <input
                        ref={inputRef}
                        id="writing-input"
                        type="text"
                        autoComplete="off"
                        autoCorrect="off"
                        spellCheck={false}
                        disabled={Boolean(feedback)}
                        value={typedAnswer}
                        onChange={(e) => handleTypingChange(e.target.value)}
                        onBlur={handleTypingBlur}
                        placeholder={
                          isJapanese && autoRomajiToKana
                            ? `Tapez en rōmaji (converti automatiquement en ${targetScriptLabel.toLowerCase()}) ou utilisez le clavier…`
                            : `Tapez en ${langOption.label.toLowerCase()}…`
                        }
                        className={`w-full rounded-xl border px-4 py-3.5 pr-14 font-jp text-lg font-medium placeholder:font-sans placeholder:text-sm placeholder:text-slate-400 focus:outline-none dark:placeholder:text-slate-500 ${
                          feedback?.status === 'correct'
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-100'
                            : 'border-slate-300 bg-white text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-emerald-500 dark:focus:ring-emerald-900/40 dark:disabled:bg-slate-900'
                        }`}
                      />
                      {typedAnswer.length > 0 && !feedback && (
                        <button
                          type="button"
                          onClick={() => {
                            setTypedAnswer((prev) => prev.slice(0, -1));
                            inputRef.current?.focus();
                          }}
                          aria-label="Effacer le dernier caractère"
                          className="absolute top-1/2 right-2.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                        >
                          <Delete className="h-4 w-4" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Full Interactive Hiragana / Katakana Virtual Keyboard */}
              {isJapanese && showKanaKeyboard && !feedback && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/60">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5 dark:border-slate-700">
                    <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-900">
                      <button
                        type="button"
                        onClick={() => setKeyboardTab('hiragana')}
                        className={`min-h-[32px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          keyboardTab === 'hiragana'
                            ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-slate-100'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        Hiragana (あ)
                      </button>
                      <button
                        type="button"
                        onClick={() => setKeyboardTab('katakana')}
                        className={`min-h-[32px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          keyboardTab === 'katakana'
                            ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-700 dark:text-slate-100'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        Katakana (ア)
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setTypedAnswer('');
                        inputRef.current?.focus();
                      }}
                      className="min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
                    >
                      Tout effacer
                    </button>
                  </div>

                  <div className="mt-3 max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {activeKeyboardRows.map((row) => (
                      <div
                        key={row.label}
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        <span className="w-16 shrink-0 font-mono text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                          {row.label}
                        </span>
                        <div className="flex flex-1 flex-wrap gap-1">
                          {row.chars.map((ch) => (
                            <button
                              key={ch}
                              type="button"
                              onClick={() => {
                                playFeedbackSound('tap', soundEnabled);
                                setTypedAnswer((prev) => prev + ch);
                                inputRef.current?.focus();
                              }}
                              className="flex h-9 min-w-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white px-2 font-jp text-sm font-medium text-slate-900 hover:border-emerald-400 hover:bg-emerald-50 active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/50 whitespace-nowrap shrink-0"
                            >
                              {ch}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {current.hint && !feedback && (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowHint((h) => !h)}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                  >
                    <Lightbulb className="h-4 w-4 text-amber-500 shrink-0" />
                    <span>{showHint ? 'Masquer l’indice' : 'Indice'}</span>
                  </button>
                  {showHint && (
                    <span className="text-sm text-amber-800 dark:text-amber-300">
                      {current.hint}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* === 3. CONSTRUCTION DE PHRASE (SENTENCE BUILDING WITH AUDIO ON CLICK & FURIGANA) === */}
          {current.type === 'sentence' && (
            <div className="mt-3.5 space-y-3.5 sm:mt-6 sm:space-y-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-5 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Traduisez cette phrase en {langOption.label}
                </div>
                <div className="mt-1 font-display text-lg font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
                  {current.prompt}
                </div>
                {current.promptSubtext && (
                  <div className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {current.promptSubtext}
                  </div>
                )}
              </div>

              {/* Answer drop zone */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Votre phrase construite
                  </span>
                  {selectedTokenIndices.length > 0 && !feedback && (
                    <button
                      type="button"
                      onClick={() => setSelectedTokenIndices([])}
                      className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                      <span>Effacer</span>
                    </button>
                  )}
                </div>

                <div
                  className={`mt-1.5 flex min-h-[60px] flex-wrap items-center gap-2 rounded-xl border-2 p-2.5 sm:mt-2 sm:min-h-[72px] sm:p-3.5 ${
                    feedback?.status === 'wrong'
                      ? 'border-solid border-rose-300 bg-white dark:border-rose-700/80 dark:bg-slate-900'
                      : 'border-dashed border-slate-200 bg-slate-50/40 dark:border-slate-700 dark:bg-slate-800/40'
                  }`}
                >
                  {feedback?.status === 'wrong' ? (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-jp text-base sm:text-lg">
                      <span className="line-through decoration-2 text-rose-600 dark:text-rose-400">
                        {selectedTokenIndices.length > 0
                          ? selectedTokenIndices
                              .map((idx) => current.sentenceTokens?.[idx] ?? '')
                              .join(' ')
                          : 'Aucune réponse'}
                      </span>
                      <span
                        aria-hidden="true"
                        className="font-sans text-sm text-slate-400 dark:text-slate-500"
                      >
                        →
                      </span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        {current.correctTokenOrder && current.correctTokenOrder.length > 0
                          ? current.correctTokenOrder.join(' ')
                          : current.targetAnswer}
                      </span>
                    </div>
                  ) : selectedTokenIndices.length === 0 ? (
                    <span className="text-sm text-slate-400 dark:text-slate-500">
                      Cliquez sur les mots japonais ci-dessous dans l’ordre…
                    </span>
                  ) : (
                    selectedTokenIndices.map((tokenIdx, pos) => {
                      const tokenText = current.sentenceTokens?.[tokenIdx] ?? '';
                      const showTokenFurigana =
                        containsKanji(tokenText) &&
                        readingDisplayMode !== 'none';
                      return (
                        <button
                          key={`sel-${pos}-${tokenIdx}`}
                          type="button"
                          disabled={Boolean(feedback)}
                          onClick={() => {
                            if (speakOnTokenClick) {
                              speakText(tokenText, current.audioLang, {
                                rate: 0.95,
                              });
                            } else {
                              playFeedbackSound('tap', soundEnabled);
                            }
                            setSelectedTokenIndices((prev) =>
                              prev.filter((_, i) => i !== pos),
                            );
                          }}
                          className="min-h-[46px] rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 font-jp text-base font-semibold text-emerald-950 transition-colors hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-100 dark:hover:bg-emerald-900/60 whitespace-nowrap shrink-0"
                        >
                          {showTokenFurigana ? (
                            <JapaneseSentenceDisplay
                              sentence={tokenText}
                              mode={readingDisplayMode}
                              extraMappings={extraFuriganaMappings}
                              className="text-base font-semibold leading-snug text-emerald-950 dark:text-emerald-100"
                              align="center"
                            />
                          ) : (
                            tokenText
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Word bank */}
              <div className="flex flex-wrap gap-2">
                {current.sentenceTokens?.map((token, idx) => {
                  const isUsed = selectedTokenIndices.includes(idx);
                  const showTokenFurigana =
                    !isUsed &&
                    containsKanji(token) &&
                    readingDisplayMode !== 'none';
                  return (
                    <button
                      key={`bank-${idx}-${token}`}
                      type="button"
                      disabled={isUsed || Boolean(feedback)}
                      onClick={() => {
                        if (speakOnTokenClick) {
                          speakText(token, current.audioLang, {rate: 0.95});
                        } else {
                          playFeedbackSound('tap', soundEnabled);
                        }
                        setSelectedTokenIndices((prev) => [...prev, idx]);
                      }}
                      className={`min-h-[46px] rounded-xl border px-4 py-2 font-jp text-base font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isUsed
                          ? 'border-slate-200 bg-slate-100 text-transparent select-none dark:border-slate-800 dark:bg-slate-800/50'
                          : 'border-slate-200 bg-white text-slate-800 shadow-2xs hover:border-emerald-400 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/40'
                      }`}
                    >
                      {showTokenFurigana ? (
                        <JapaneseSentenceDisplay
                          sentence={token}
                          mode={readingDisplayMode}
                          extraMappings={extraFuriganaMappings}
                          className="text-base font-semibold leading-snug text-slate-800 dark:text-slate-100"
                          align="center"
                        />
                      ) : (
                        token
                      )}
                    </button>
                  );
                })}
              </div>

              {/* 2B: Contextual particle & structure breakdown after validation */}
              {feedback && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-800/80 dark:bg-indigo-950/35">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900 dark:text-indigo-200">
                    <Lightbulb className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <span>Analyse des particules et de la structure :</span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {analyzeSentenceTokensGrammar(
                      current.correctTokenOrder && current.correctTokenOrder.length > 0
                        ? current.correctTokenOrder
                        : current.sentenceTokens ?? [],
                    ).map((item, gIdx) => (
                      <div
                        key={`gram-${gIdx}-${item.token}`}
                        className={`flex flex-col rounded-lg border px-2.5 py-1.5 text-left ${item.badgeClass}`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-jp text-sm font-bold">
                            {item.token}
                          </span>
                          <span className="rounded bg-black/5 px-1.5 py-0.5 font-sans text-[10px] font-bold dark:bg-white/10">
                            {item.roleLabel}
                          </span>
                        </div>
                        <span className="mt-0.5 font-sans text-[11px] opacity-90">
                          {item.description}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* === 4. COMPREHENSION ORALE (LISTENING) === */}
          {current.type === 'listening' && (
            <div className="mt-3.5 space-y-3.5 sm:mt-5 sm:space-y-5">
              <div className="flex flex-col items-center justify-center rounded-xl border border-sky-200 bg-sky-50/50 p-3.5 text-center sm:p-5 dark:border-sky-800 dark:bg-sky-950/30">
                <div className="grid w-full max-w-md grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => playAudio(0.95)}
                    className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap sm:min-h-[50px] sm:px-5 ${
                      isSpeakingAudio
                        ? 'bg-sky-700'
                        : 'bg-sky-600 hover:bg-sky-700'
                    }`}
                  >
                    <Volume2 className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                    <span>{isSpeakingAudio ? 'Lecture…' : 'Écouter'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => playAudio(0.62)}
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-sky-200 bg-white px-3 py-2.5 text-sm font-semibold text-sky-800 hover:bg-sky-50 dark:border-sky-700 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-slate-800 whitespace-nowrap sm:min-h-[50px] sm:px-5"
                  >
                    <Turtle className="h-4 w-4 shrink-0 text-sky-600 sm:h-5 sm:w-5 dark:text-sky-400" />
                    <span>Écoute lente</span>
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-600 sm:mt-3.5 sm:gap-3 dark:text-slate-300">
                  <span>Langue audio : {langOption.label}</span>
                  {current.isDictation && current.promptSubtext && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-sky-800 dark:text-sky-300">
                        {current.promptSubtext}
                      </span>
                    </>
                  )}
                  {!current.isDictation && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => {
                          setListeningTypingMode((m) => !m);
                          setSelectedOption(null);
                          setTypedAnswer('');
                        }}
                        className="font-semibold text-sky-700 underline-offset-2 hover:underline dark:text-sky-400 whitespace-nowrap shrink-0"
                      >
                        {listeningTypingMode
                          ? 'Passer au choix multiple'
                          : 'Saisir au clavier'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {listeningTypingMode ? (
                <div>
                  <label
                    htmlFor="listening-dictation"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    Écrivez ce que vous entendez ({targetScriptLabel})
                  </label>
                  {feedback?.status === 'wrong' ? (
                    <div className="mt-2 flex min-h-[50px] w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-rose-300 bg-white px-4 py-3 font-jp text-base dark:border-rose-700/80 dark:bg-slate-900">
                      <span className="line-through decoration-2 text-rose-600 dark:text-rose-400">
                        {typedAnswer.trim() || 'Aucune réponse'}
                      </span>
                      <span
                        aria-hidden="true"
                        className="font-sans text-sm text-slate-400 dark:text-slate-500"
                      >
                        →
                      </span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        {current.targetAnswer}
                      </span>
                    </div>
                  ) : (
                    <input
                      id="listening-dictation"
                      type="text"
                      autoComplete="off"
                      disabled={Boolean(feedback)}
                      value={typedAnswer}
                      onChange={(e) => handleTypingChange(e.target.value)}
                      onBlur={handleTypingBlur}
                      placeholder="Tapez en rōmaji (converti en kana) ou en japonais…"
                      className={`mt-2 w-full rounded-xl border px-4 py-3 font-jp text-base font-medium placeholder:font-sans placeholder:text-slate-400 focus:outline-none dark:placeholder:text-slate-500 ${
                        feedback?.status === 'correct'
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-100'
                          : 'border-slate-300 bg-white text-slate-900 focus:border-sky-600 focus:ring-2 focus:ring-sky-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-sky-500 dark:focus:ring-sky-900/40'
                      }`}
                    />
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:gap-3">
                  {current.options?.map((option, idx) => {
                    const isSelected = selectedOption === option;
                    const isAnswer =
                      normalizeText(option) ===
                      normalizeText(current.targetAnswer);
                    let style =
                      'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/30 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-sky-500 dark:hover:bg-sky-950/30';
                    if (feedback) {
                      if (isAnswer) {
                        style =
                          'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-100';
                      } else if (isSelected && !isAnswer) {
                        style =
                          'border-rose-400 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-100';
                      } else {
                        style =
                          'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-600';
                      }
                    } else if (isSelected) {
                      style =
                        'border-sky-600 bg-sky-50 text-sky-950 font-semibold ring-2 ring-sky-200 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-100 dark:ring-sky-900';
                    }

                    const isWrongSelected = Boolean(feedback && isSelected && !isAnswer);

                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => {
                          if (selectedOption !== option) {
                            playFeedbackSound('tap', soundEnabled);
                            setSelectedOption(option);
                          }
                        }}
                        onDoubleClick={() => validateMcqOption(option)}
                        className={`flex min-h-[46px] select-none items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left font-jp text-base transition-colors sm:min-h-[52px] sm:px-4 sm:py-3 ${style}`}
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-current/20 font-mono text-xs font-semibold">
                          {idx + 1}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
                          <span
                            className={
                              isWrongSelected
                                ? 'line-through decoration-2 text-rose-700 dark:text-rose-300'
                                : undefined
                            }
                          >
                            {option}
                          </span>
                          {isWrongSelected && (
                            <>
                              <span
                                aria-hidden="true"
                                className="font-sans text-slate-400 dark:text-slate-500"
                              >
                                →
                              </span>
                              <span className="font-bold text-emerald-700 dark:text-emerald-300">
                                {current.targetAnswer}
                              </span>
                            </>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {feedback && oralTranslation && (
                <div
                  className={`rounded-xl border px-4 py-3 text-sm ${
                    feedback.status === 'correct'
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-100'
                      : feedback.status === 'skipped'
                        ? 'border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100'
                        : 'border-rose-200 bg-rose-50/70 text-rose-950 dark:border-rose-800/80 dark:bg-rose-950/40 dark:text-rose-100'
                  }`}
                >
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-xs font-semibold uppercase tracking-wide opacity-75">
                      Traduction :
                    </span>
                    <span className="font-semibold">{oralTranslation}</span>
                  </div>
                  {oralWordTranslationExtra && (
                    <div className="mt-1 font-jp text-xs opacity-85">
                      Mot clé · {oralWordTranslationExtra}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* === 5 & 7. EXPRESSION ORALE & EXPRESSION ORALE ILLUSTREE (SPEAKING & VISUAL-SPEAKING) === */}
          {(current.type === 'speaking' ||
            current.type === 'visual-speaking') && (
            <div className="mt-3.5 space-y-4 sm:mt-6 sm:space-y-5">
              <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-center sm:p-6 dark:border-slate-700 dark:bg-slate-800/60">
                {current.type === 'visual-speaking' && (
                  <VocabIllustration
                    term={current.word.term}
                    translation={current.word.translation}
                    category={current.word.category}
                    className="mb-3 h-20 w-20 sm:mb-4 sm:h-28 sm:w-28"
                  />
                )}

                {!current.promptReading && containsKanji(current.prompt) ? (
                  <JapaneseSentenceDisplay
                    sentence={current.prompt}
                    mode={readingDisplayMode}
                    extraMappings={extraFuriganaMappings}
                    className="text-xl font-bold leading-relaxed sm:text-3xl sm:leading-loose"
                    align="center"
                  />
                ) : (
                  <JapaneseTermDisplay
                    text={current.prompt}
                    reading={current.promptReading}
                    romaji={current.promptRomaji}
                    mode={readingDisplayMode}
                    sizeClass="text-xl sm:text-3xl"
                    align="center"
                  />
                )}

                {current.promptSubtext && (
                  <div className="mt-1.5 text-sm font-medium text-slate-600 dark:text-slate-300">
                    {current.promptSubtext}
                  </div>
                )}

                <div className="mt-3 flex justify-center sm:mt-4">
                  <button
                    type="button"
                    onClick={() => playAudio(0.88)}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:text-sky-300 whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Écouter le modèle</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  disabled={Boolean(feedback) || !sttSupported}
                  onClick={handleStartMicrophone}
                  className={`inline-flex min-h-[56px] items-center justify-center gap-3 rounded-2xl px-8 py-3.5 text-base font-semibold text-white transition-colors whitespace-nowrap shrink-0 ${
                    isListeningMic
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-600 dark:disabled:bg-slate-800 dark:disabled:text-slate-500'
                  }`}
                >
                  {isListeningMic ? (
                    <>
                      <MicOff className="h-5 w-5 shrink-0" />
                      <span>Arrêter l’écoute</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-5 w-5 shrink-0" />
                      <span>Parler maintenant</span>
                    </>
                  )}
                </button>

                {!sttSupported && (
                  <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                    Reconnaissance vocale non supportée sur ce navigateur (disponible sur Chrome / Edge Android et Windows).
                  </p>
                )}

                {(spokenTranscript ||
                  feedback?.status === 'wrong' ||
                  feedback?.status === 'skipped') && (
                  <div
                    className={`w-full rounded-xl border px-4 py-3 text-center ${
                      feedback?.status === 'wrong'
                        ? 'border-rose-300 bg-white dark:border-rose-700/80 dark:bg-slate-900'
                        : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70'
                    }`}
                  >
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {feedback?.status === 'skipped'
                        ? 'Prononciation attendue :'
                        : 'Vous avez dit :'}
                    </div>
                    {feedback?.status === 'skipped' ? (
                      <div className="mt-1 font-jp text-base font-bold text-emerald-700 dark:text-emerald-300">
                        {current.targetAnswer}
                      </div>
                    ) : feedback?.status === 'wrong' ? (
                      <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-jp text-base">
                        <span className="line-through decoration-2 text-rose-600 dark:text-rose-400">
                          {spokenTranscript ? `« ${spokenTranscript} »` : 'Aucune réponse'}
                        </span>
                        <span
                          aria-hidden="true"
                          className="font-sans text-sm text-slate-400 dark:text-slate-500"
                        >
                          →
                        </span>
                        <span className="font-bold text-emerald-700 dark:text-emerald-300">
                          {current.targetAnswer}
                        </span>
                      </div>
                    ) : (
                      <div className="mt-1 font-jp text-base font-semibold text-slate-900 dark:text-slate-100">
                        « {spokenTranscript} »
                      </div>
                    )}
                    {spokenSimilarity !== null && feedback?.status !== 'skipped' && (
                      <div
                        className={`mt-1 font-mono text-xs font-semibold tabular-nums ${
                          feedback?.status === 'wrong'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        Correspondance : {spokenSimilarity}%
                      </div>
                    )}
                  </div>
                )}

                {feedback && oralTranslation && (
                  <div
                    className={`w-full rounded-xl border px-4 py-3 text-center text-sm ${
                      feedback.status === 'correct'
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-100'
                        : feedback.status === 'skipped'
                          ? 'border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100'
                          : 'border-rose-200 bg-rose-50/70 text-rose-950 dark:border-rose-800/80 dark:bg-rose-950/40 dark:text-rose-100'
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline justify-center gap-x-2 gap-y-0.5">
                      <span className="text-xs font-semibold uppercase tracking-wide opacity-75">
                        Traduction :
                      </span>
                      <span className="font-semibold">{oralTranslation}</span>
                    </div>
                    {oralWordTranslationExtra && (
                      <div className="mt-1 font-jp text-xs opacity-85">
                        Mot clé · {oralWordTranslationExtra}
                      </div>
                    )}
                  </div>
                )}

                {micError && (
                  <div className="w-full rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                    {micError}
                  </div>
                )}

                {!feedback && (
                  <button
                    type="button"
                    onClick={handleSkipSpeaking}
                    className="min-h-[44px] rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
                  >
                    Impossible de parler maintenant
                  </button>
                )}
              </div>
            </div>
          )}

          {/* === 6. ASSOCIATION DE PAIRES (DUOLINGO PAIR MATCHING) === */}
          {current.type === 'pairs' && current.pairs && (
            <div className="mt-3.5 space-y-2.5 sm:mt-5 sm:space-y-3.5">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Touchez un mot japonais à gauche puis sa traduction française à droite ({matchedPairIds.length}/{current.pairs.length} paires).
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
                {/* Left Column: Japanese terms */}
                <div className="space-y-2">
                  {current.pairs.map((p) => {
                    const isMatched = matchedPairIds.includes(p.wordId);
                    const isSelected = selectedJpPairId === p.wordId;
                    return (
                      <button
                        key={`jp-${p.wordId}`}
                        type="button"
                        disabled={isMatched || Boolean(feedback)}
                        onClick={() =>
                          handleSelectPairCard('jp', p.wordId, p.audioText)
                        }
                        className={`flex min-h-[50px] w-full items-center justify-center rounded-xl border px-2.5 py-2 text-center transition-colors sm:min-h-[60px] sm:px-3 sm:py-2.5 ${
                          isMatched
                            ? 'border-emerald-200 bg-emerald-50/50 text-emerald-700 opacity-50 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : isSelected
                              ? wrongPairFlash
                                ? 'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-100'
                                : 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-200 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-100 dark:ring-emerald-900'
                              : 'border-slate-200 bg-white text-slate-900 hover:border-emerald-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-emerald-500 dark:hover:bg-slate-800'
                        }`}
                      >
                        <JapaneseTermDisplay
                          text={p.jpDisplay}
                          reading={p.reading}
                          romaji={p.romaji}
                          mode={readingDisplayMode}
                          sizeClass="text-base sm:text-xl"
                          align="center"
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Right Column: French translations */}
                <div className="space-y-2">
                  {shuffledFrPairs.map((p) => {
                    const isMatched = matchedPairIds.includes(p.wordId);
                    const isSelected = selectedFrPairId === p.wordId;
                    return (
                      <button
                        key={`fr-${p.wordId}`}
                        type="button"
                        disabled={isMatched || Boolean(feedback)}
                        onClick={() => handleSelectPairCard('fr', p.wordId)}
                        className={`flex min-h-[50px] w-full items-center justify-center rounded-xl border px-2.5 py-2 text-center text-sm font-semibold transition-colors sm:min-h-[60px] sm:px-3 sm:py-2.5 sm:text-base ${
                          isMatched
                            ? 'border-emerald-200 bg-emerald-50/50 text-emerald-700 opacity-50 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : isSelected
                              ? wrongPairFlash
                                ? 'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/60 dark:text-rose-100'
                                : 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-200 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-100 dark:ring-emerald-900'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-emerald-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-emerald-500 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="leading-snug">{p.translation}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              {feedback?.status === 'wrong' && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-800/80 dark:bg-emerald-950/40">
                  <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    Correspondances attendues :
                  </div>
                  <div className="mt-1.5 grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {current.pairs
                      .filter((p) => !matchedPairIds.includes(p.wordId))
                      .map((p) => (
                        <div
                          key={`ans-${p.wordId}`}
                          className="flex items-center gap-1.5 text-xs sm:text-sm"
                        >
                          <span className="font-jp font-bold text-emerald-900 dark:text-emerald-200">
                            {p.jpDisplay}
                          </span>
                          <span className="text-slate-400">→</span>
                          <span className="font-medium text-slate-700 dark:text-slate-200">
                            {p.translation}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Action Bar — sticky so Passer / Vérifier and Bonne/Mauvaise réponse + Continuer stay visible without scrolling */}
      <div className="sticky bottom-0 z-20 mt-3 pt-1">
        <div
          role={feedback ? 'status' : undefined}
          className={`flex items-center justify-between gap-3 rounded-2xl border p-3 shadow-sm backdrop-blur-md transition-colors sm:p-4 ${
            !feedback
              ? 'border-slate-200 bg-white/95 dark:border-slate-800 dark:bg-slate-900/95'
              : feedback.status === 'correct'
                ? 'border-emerald-300 bg-emerald-50/95 dark:border-emerald-800 dark:bg-emerald-950/95'
                : feedback.status === 'skipped'
                  ? 'border-slate-300 bg-slate-100/95 dark:border-slate-700 dark:bg-slate-800/95'
                  : 'border-rose-300 bg-rose-50/95 dark:border-rose-800 dark:bg-rose-950/95'
          }`}
        >
          {!feedback ? (
            <>
              <button
                type="button"
                onClick={() => submitResult(false)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
              >
                Passer
              </button>

              {current.type !== 'pairs' && (
                <button
                  type="button"
                  disabled={!canCheck}
                  onClick={handleCheck}
                  className="min-h-[44px] rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 sm:min-h-[48px] sm:px-7 sm:py-3 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 whitespace-nowrap shrink-0"
                >
                  Vérifier
                </button>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                {feedback.status === 'correct' ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <AlertCircle
                    className={`h-5 w-5 shrink-0 ${
                      feedback.status === 'skipped'
                        ? 'text-slate-600 dark:text-slate-300'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  />
                )}
                <div className="min-w-0">
                  <div
                    className={`font-display text-sm font-bold leading-tight sm:text-base ${
                      feedback.status === 'correct'
                        ? 'text-emerald-900 dark:text-emerald-200'
                        : feedback.status === 'skipped'
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-rose-900 dark:text-rose-200'
                    }`}
                  >
                    {feedback.status === 'correct'
                      ? 'Bonne réponse'
                      : feedback.status === 'skipped'
                        ? 'Question passée'
                        : 'Mauvaise réponse'}
                  </div>
                  {oralTranslation && (
                    <div
                      className={`mt-0.5 text-xs leading-snug ${
                        feedback.status === 'correct'
                          ? 'text-emerald-800 dark:text-emerald-300'
                          : feedback.status === 'skipped'
                            ? 'text-slate-600 dark:text-slate-300'
                            : 'text-rose-800 dark:text-rose-300'
                      }`}
                    >
                      Traduction :{' '}
                      <span className="font-semibold">{oralTranslation}</span>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleContinue}
                className={`min-h-[44px] rounded-xl px-6 py-2.5 text-sm font-semibold transition-colors sm:min-h-[48px] sm:px-7 sm:py-3 whitespace-nowrap shrink-0 ${
                  feedback.status === 'correct'
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : feedback.status === 'skipped'
                      ? 'bg-slate-800 text-white hover:bg-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white'
                      : 'bg-rose-600 text-white hover:bg-rose-700'
                }`}
              >
                Continuer
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
