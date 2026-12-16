import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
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
import {getStarterLists} from '../data/starterLists';
import {
  CharacterItem,
  CharacterMastery,
  ScriptCategory,
} from '../types/vocab';
import {getSpeakableTextForCharacter} from '../utils/japaneseScript';
import {playFeedbackSound, speakText, stopSpeaking} from '../utils/speech';
import {StrokeCanvas, StrokeEvaluation} from './StrokeCanvas';
import {CustomSelect} from './CustomSelect';

interface KanaKanjiViewProps {
  characterMastery: Record<string, CharacterMastery>;
  soundEnabled: boolean;
  onRecordPractice: (
    charId: string,
    outcome: {traced?: boolean; quizCorrect?: boolean; xpGain?: number},
  ) => void;
}

type QuizKind =
  | 'qcm-reading'
  | 'qcm-listening'
  | 'trace-drill'
  | 'anti-confusion'
  | 'onyomi-kunyomi';

interface QuizQuestion {
  item: CharacterItem;
  options: CharacterItem[];
  promptType:
    | 'char-to-info'
    | 'info-to-char'
    | 'audio-to-char'
    | 'trace'
    | 'anti-confusion'
    | 'onyomi-kunyomi';
  distinctionTip?: string;
  kanjiContext?: {
    word: string;
    reading: string;
    meaning: string;
    readingType: 'onyomi' | 'kunyomi';
    customOptions: {
      id: string;
      label: string;
      sublabel: string;
      isCorrect: boolean;
    }[];
    explanation: string;
  };
}

const KANA_LOOKALIKE_GROUPS: {
  category: 'hiragana' | 'katakana';
  chars: string[];
  tip: string;
}[] = [
  {
    category: 'hiragana',
    chars: ['ぬ', 'め'],
    tip: 'ぬ (nu) se termine par une petite boucle (« nouille »), alors que め (me) finit par un trait libre sans boucle.',
  },
  {
    category: 'hiragana',
    chars: ['ね', 'れ', 'わ'],
    tip: 'ね (ne) a une boucle finale, れ (re) remonte vers l’extérieur comme un crochet, et わ (wa) s’arrête en courbe arrondie vers l’intérieur.',
  },
  {
    category: 'hiragana',
    chars: ['さ', 'き'],
    tip: 'さ (sa) n’a qu’une seule barre horizontale, tandis que き (ki) possède deux barres horizontales parallèles.',
  },
  {
    category: 'hiragana',
    chars: ['る', 'ろ'],
    tip: 'る (ru) possède une petite boucle finale (« route qui boucle »), tandis que ろ (ro) s’arrête net sans boucle.',
  },
  {
    category: 'hiragana',
    chars: ['は', 'ほ'],
    tip: 'は (ha) n’a qu’une barre horizontale à droite, alors que ほ (ho) a deux barres horizontales (« un chapeau en haut »).',
  },
  {
    category: 'hiragana',
    chars: ['ち', 'ら'],
    tip: 'ち (chi) commence par une barre horizontale traversée (comme le chiffre 5), alors que ら (ra) a un petit trait détaché au-dessus.',
  },
  {
    category: 'katakana',
    chars: ['シ', 'ツ'],
    tip: 'シ (shi) a deux petits traits quasi horizontaux et une courbe qui monte de bas en haut ; ツ (tsu) a deux petits traits verticaux et descend de haut en bas.',
  },
  {
    category: 'katakana',
    chars: ['ソ', 'ン'],
    tip: 'ソ (so) a un petit trait vertical et descend de haut en bas ; ン (n) a un trait horizontal et remonte de bas en haut.',
  },
  {
    category: 'katakana',
    chars: ['ア', 'マ'],
    tip: 'ア (a) descend verticalement avec une courbe ouverte ; マ (ma) se ferme par un court trait oblique en bas.',
  },
  {
    category: 'katakana',
    chars: ['ク', 'タ', 'ケ'],
    tip: 'ク (ku) n’a aucun trait intérieur, タ (ta) a un petit trait au milieu (comme « soir » 夕), et ケ (ke) dépasse en haut avec une barre horizontale.',
  },
  {
    category: 'katakana',
    chars: ['ウ', 'ワ'],
    tip: 'ウ (u) porte une petite barre verticale tout en haut du « toit », tandis que ワ (wa) a un toit plat sans petit trait supérieur.',
  },
  {
    category: 'katakana',
    chars: ['コ', 'ユ'],
    tip: 'Dans コ (ko), le trait vertical reste à droite ; dans ユ (yu), le trait du bas dépasse nettement à droite.',
  },
];

const ONYOMI_KUNYOMI_DRILL_POOL: {
  kanjiChar: string;
  word: string;
  reading: string;
  meaning: string;
  readingType: 'onyomi' | 'kunyomi';
  distractorReading: string;
  explanation: string;
}[] = [
  {
    kanjiChar: '日',
    word: '日本',
    reading: 'にほん',
    meaning: 'Japon',
    readingType: 'onyomi',
    distractorReading: 'ひもと',
    explanation: 'Dans le mot composé (Jukugo) 日本, 日 utilise sa lecture sino-japonaise On’yomi (ニ・ニチ).',
  },
  {
    kanjiChar: '日',
    word: '日曜日',
    reading: 'にちようび',
    meaning: 'Dimanche',
    readingType: 'onyomi',
    distractorReading: 'ひようび',
    explanation: 'Le premier 日 de 日曜日 est en composé sino-japonais : lecture On’yomi ニチ (nichi).',
  },
  {
    kanjiChar: '人',
    word: '日本人',
    reading: 'にほんじん',
    meaning: 'Japonais(e) (personne)',
    readingType: 'onyomi',
    distractorReading: 'にほんひと',
    explanation: 'En suffixe de nationalité (〜人), 人 se lit toujours en On’yomi : ジン (jin).',
  },
  {
    kanjiChar: '人',
    word: '人',
    reading: 'ひと',
    meaning: 'Une personne',
    readingType: 'kunyomi',
    distractorReading: 'じん',
    explanation: 'Employé tout seul comme nom autonome, 人 prend sa lecture japonaise native Kun’yomi : ひと (hito).',
  },
  {
    kanjiChar: '水',
    word: '水',
    reading: 'みず',
    meaning: 'L’eau',
    readingType: 'kunyomi',
    distractorReading: 'すい',
    explanation: 'Employé seul, 水 se lit avec sa lecture japonaise Kun’yomi : みず (mizu).',
  },
  {
    kanjiChar: '水',
    word: '水曜日',
    reading: 'すいようび',
    meaning: 'Mercredi',
    readingType: 'onyomi',
    distractorReading: 'みずようび',
    explanation: 'Dans le mot composé 水曜日 (mercredi), 水 prend sa lecture sino-japonaise On’yomi : スイ (sui).',
  },
  {
    kanjiChar: '食',
    word: '食べる',
    reading: 'たべる',
    meaning: 'Manger',
    readingType: 'kunyomi',
    distractorReading: 'しょくべる',
    explanation: 'Suivi d’okurigana en hiragana (〜べる), 食 utilise sa lecture verbale Kun’yomi : た (ta-beru).',
  },
  {
    kanjiChar: '食',
    word: '食堂',
    reading: 'しょくどう',
    meaning: 'Cantine / réfectoire',
    readingType: 'onyomi',
    distractorReading: 'たべどう',
    explanation: 'Dans le composé de 2 kanji 食堂, 食 utilise sa lecture On’yomi : ショク (shoku).',
  },
  {
    kanjiChar: '学',
    word: '大学',
    reading: 'だいがく',
    meaning: 'Université',
    readingType: 'onyomi',
    distractorReading: 'だいまなら',
    explanation: 'Dans le mot composé 大学, 学 prend sa lecture sino-japonaise On’yomi : ガク (gaku).',
  },
  {
    kanjiChar: '行',
    word: '行く',
    reading: 'いく',
    meaning: 'Aller',
    readingType: 'kunyomi',
    distractorReading: 'こうく',
    explanation: 'Le verbe 行く (avec okurigana く) utilise la lecture purement japonaise Kun’yomi : い (i-ku).',
  },
  {
    kanjiChar: '行',
    word: '銀行',
    reading: 'ぎんこう',
    meaning: 'Banque',
    readingType: 'onyomi',
    distractorReading: 'ぎんいく',
    explanation: 'Dans le mot composé 銀行 (banque), 行 prend sa lecture sino-japonaise On’yomi : コウ (kō).',
  },
  {
    kanjiChar: '山',
    word: '山',
    reading: 'やま',
    meaning: 'La montagne',
    readingType: 'kunyomi',
    distractorReading: 'さん',
    explanation: 'Employé seul, 山 prend sa lecture native Kun’yomi : やま (yama).',
  },
  {
    kanjiChar: '山',
    word: '富士山',
    reading: 'ふじさん',
    meaning: 'Le mont Fuji',
    readingType: 'onyomi',
    distractorReading: 'ふじやま',
    explanation: 'Dans un nom de sommet composé comme 富士山, 山 se lit en On’yomi : サン (san) — jamais « Fujiyama » !',
  },
  {
    kanjiChar: '見',
    word: '見る',
    reading: 'みる',
    meaning: 'Voir / regarder',
    readingType: 'kunyomi',
    distractorReading: 'けんる',
    explanation: 'Avec l’okurigana る, le verbe 見る utilise la lecture Kun’yomi : み (mi-ru).',
  },
];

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
  const [blindSlateMode, setBlindSlateMode] = useState(false);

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

  const combinationItems = useMemo(() => {
    if (scriptTab === 'kanji') return [];
    const combos = catalog.filter((c) => c.group.startsWith('Combinaisons'));
    if (selectedGroup === 'all' || selectedGroup.startsWith('Combinaisons')) {
      return combos;
    }
    return [];
  }, [scriptTab, catalog, selectedGroup]);

  // 3C: Find Jukugo N5 / curriculum vocabulary words containing the selected Kanji
  const kanjiJukugoWords = useMemo(() => {
    if (!selectedItem || selectedItem.category !== 'kanji') return [];
    const allLists = getStarterLists();
    const matches: Array<{
      term: string;
      reading?: string;
      translation: string;
      lessonName: string;
    }> = [];
    const seen = new Set<string>();
    for (const ex of selectedItem.examples ?? []) {
      seen.add(ex.word);
    }
    for (const list of allLists) {
      for (const w of list.words) {
        if (w.term.includes(selectedItem.char) && !seen.has(w.term)) {
          seen.add(w.term);
          matches.push({
            term: w.term,
            reading: w.reading,
            translation: w.translation,
            lessonName: list.name.split('—')[0].split('-')[0].trim(),
          });
          if (matches.length >= 5) return matches;
        }
      }
    }
    return matches;
  }, [selectedItem]);

  const masteredCount = useMemo(() => {
    return catalog.filter((c) => (characterMastery[c.id]?.score ?? 0) >= 60)
      .length;
  }, [catalog, characterMastery]);

  const speakCharacter = (item: CharacterItem, rate = 0.88) => {
    speakText(getSpeakableTextForCharacter(item), 'ja-JP', {
      rate,
      literalKana: item.category !== 'kanji',
    });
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

    if (kind === 'anti-confusion' && scriptTab !== 'kanji') {
      const lookalikes = KANA_LOOKALIKE_GROUPS.filter(
        (g) => g.category === scriptTab,
      );
      const questions: QuizQuestion[] = [];
      for (const grp of shuffle(lookalikes)) {
        const groupItems = grp.chars
          .map((ch) => catalog.find((c) => c.char === ch))
          .filter((c): c is CharacterItem => Boolean(c));
        for (const target of groupItems) {
          const sameGroupDistractors = groupItems.filter(
            (c) => c.id !== target.id,
          );
          const extraDistractors = shuffle(
            catalog.filter(
              (c) =>
                !groupItems.some((g) => g.id === c.id) &&
                c.romaji !== target.romaji,
            ),
          ).slice(0, Math.max(0, 3 - sameGroupDistractors.length));
          const options = shuffle([
            target,
            ...sameGroupDistractors,
            ...extraDistractors,
          ]);
          questions.push({
            item: target,
            options,
            promptType: 'anti-confusion',
            distinctionTip: grp.tip,
          });
        }
      }
      const selectedQuestions = shuffle(questions).slice(0, 10);
      setQuizKind(kind);
      setQuizQuestions(selectedQuestions);
      setQuizIndex(0);
      setQuizScore(0);
      setQuizFeedback(null);
      setSelectedOptionId(null);
      setQuizFinished(false);
      return;
    }

    if (kind === 'onyomi-kunyomi') {
      const drillItems = shuffle(ONYOMI_KUNYOMI_DRILL_POOL).slice(0, 8);
      const questions: QuizQuestion[] = drillItems.map((entry) => {
        const kanjiItem =
          KANJI_N5_LIST.find((k) => k.char === entry.kanjiChar) ??
          KANJI_N5_LIST[0];
        const customOptions = shuffle([
          {
            id: 'opt-correct',
            label: `${entry.reading}`,
            sublabel:
              entry.readingType === 'onyomi'
                ? 'On’yomi (音読み · composé)'
                : 'Kun’yomi (訓読み · mot japonais)',
            isCorrect: true,
          },
          {
            id: 'opt-wrong-type',
            label: `${entry.reading}`,
            sublabel:
              entry.readingType === 'onyomi'
                ? 'Kun’yomi (訓読み · mot japonais)'
                : 'On’yomi (音読み · composé)',
            isCorrect: false,
          },
          {
            id: 'opt-wrong-read-1',
            label: `${entry.distractorReading}`,
            sublabel: 'On’yomi (音読み · composé)',
            isCorrect: false,
          },
          {
            id: 'opt-wrong-read-2',
            label: `${entry.distractorReading}`,
            sublabel: 'Kun’yomi (訓読み · mot japonais)',
            isCorrect: false,
          },
        ]);

        return {
          item: kanjiItem,
          options: [],
          promptType: 'onyomi-kunyomi',
          kanjiContext: {
            word: entry.word,
            reading: entry.reading,
            meaning: entry.meaning,
            readingType: entry.readingType,
            customOptions,
            explanation: entry.explanation,
          },
        };
      });

      setQuizKind(kind);
      setQuizQuestions(questions);
      setQuizIndex(0);
      setQuizScore(0);
      setQuizFeedback(null);
      setSelectedOptionId(null);
      setQuizFinished(false);
      return;
    }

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
        message: currentQ.distinctionTip
          ? `${currentQ.item.char} (${currentQ.item.romaji}) — ${currentQ.distinctionTip}`
          : currentQ.item.category === 'kanji'
            ? `${currentQ.item.char} — ${currentQ.item.meaning} (${currentQ.item.romaji})`
            : `${currentQ.item.char} se prononce « ${currentQ.item.romaji} »`,
      });
    } else {
      setQuizFeedback({
        correct: false,
        message: currentQ.distinctionTip
          ? `Bonne réponse : ${currentQ.item.char} (${currentQ.item.romaji}). Astuce : ${currentQ.distinctionTip}`
          : currentQ.item.category === 'kanji'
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
          ) : q.promptType === 'onyomi-kunyomi' && q.kanjiContext ? (
            /* Item 17: On'yomi vs Kun'yomi in context */
            <div className="space-y-6">
              <div className="text-center">
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Lecture On’yomi vs Kun’yomi · Kanji « {q.item.char} » ({q.item.meaning})
                </div>
                <div className="mt-4 font-jp text-5xl font-bold text-slate-900 sm:text-6xl dark:text-slate-100">
                  {q.kanjiContext.word}
                </div>
                <div className="mt-2 text-base font-semibold text-slate-600 dark:text-slate-300">
                  Sens : « {q.kanjiContext.meaning} »
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Quelle est la lecture exacte de ce mot et quel type de lecture utilise le kanji « {q.item.char} » ?
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {q.kanjiContext.customOptions.map((opt) => {
                  const isSelected = selectedOptionId === opt.id;
                  let style =
                    'border-slate-200 bg-white text-slate-900 hover:border-emerald-400 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100';
                  if (quizFeedback) {
                    if (opt.isCorrect) {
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
                      onClick={() => {
                        if (quizFeedback || !q.kanjiContext) return;
                        setSelectedOptionId(opt.id);
                        playFeedbackSound(
                          opt.isCorrect ? 'correct' : 'wrong',
                          soundEnabled,
                        );
                        onRecordPractice(q.item.id, {
                          quizCorrect: opt.isCorrect,
                        });
                        speakText(q.kanjiContext.reading, 'ja-JP', {rate: 0.9});
                        if (opt.isCorrect) {
                          setQuizScore((s) => s + 1);
                        }
                        setQuizFeedback({
                          correct: opt.isCorrect,
                          message: q.kanjiContext.explanation,
                        });
                      }}
                      className={`flex min-h-[72px] flex-col items-center justify-center rounded-xl border px-4 py-3 text-center transition-colors ${style}`}
                    >
                      <span className="font-jp text-xl font-bold">
                        {opt.label}
                      </span>
                      <span className="mt-1 text-xs font-medium opacity-80">
                        {opt.sublabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="text-center">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {q.promptType === 'audio-to-char'
                    ? 'Compréhension orale · Choisissez le bon caractère'
                    : q.promptType === 'anti-confusion'
                      ? 'Anti-confusion · Kana visuellement proches : trouvez le bon caractère'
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
                        : `« ${q.item.romaji} »`}
                    </div>
                    {q.item.category === 'kanji' && (
                      <div className="mt-1 font-mono text-sm text-slate-500 dark:text-slate-400">
                        {q.item.romaji}
                      </div>
                    )}
                    {q.promptType === 'anti-confusion' && (
                      <button
                        type="button"
                        onClick={() => speakCharacter(q.item, 0.85)}
                        className="mt-2.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                        <span>Écouter le son</span>
                      </button>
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
              {
                id: 'hiragana' as const,
                label: `Hiragana (${HIRAGANA_LIST.length})`,
              },
              {
                id: 'katakana' as const,
                label: `Katakana (${KATAKANA_LIST.length})`,
              },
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
            <CustomSelect
              ariaLabel="Filtrer par ligne ou thème"
              value={selectedGroup}
              onChange={(nextGroup) => setSelectedGroup(nextGroup)}
              options={[
                {
                  value: 'all',
                  label:
                    scriptTab === 'kanji'
                      ? 'Tous les thèmes officiels'
                      : 'Toutes les lignes (46)',
                },
                ...groups.map((g) => ({
                  value: g,
                  label: g,
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4 lg:col-span-8">
            <button
              type="button"
              onClick={() => startQuiz('qcm-reading')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>QCM Lecture</span>
            </button>
            <button
              type="button"
              onClick={() => startQuiz('qcm-listening')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:text-sky-300 whitespace-nowrap shrink-0"
            >
              <Headphones className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>QCM Écoute</span>
            </button>
            <button
              type="button"
              onClick={() => startQuiz('trace-drill')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <PenTool className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Défi Tracé</span>
            </button>
            {scriptTab !== 'kanji' ? (
              <button
                type="button"
                onClick={() => startQuiz('anti-confusion')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50/80 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200 whitespace-nowrap shrink-0"
              >
                <Eye className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Kana proches</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startQuiz('onyomi-kunyomi')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50/80 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200 whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>On’yomi vs Kun’yomi</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Split Workspace: Interactive Stroke Studio + Official Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left/Top: Selected Character Detail & Stroke Practice */}
        {selectedItem && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {selectedItem.grade
                    ? `${selectedItem.grade} · ${selectedItem.jlpt}`
                    : selectedItem.group}
                </div>
                <div className="mt-1 flex items-baseline gap-3">
                  <span
                    className={`font-jp text-4xl font-bold transition-all ${
                      blindSlateMode
                        ? 'select-none rounded-lg bg-slate-200 px-2 text-transparent dark:bg-slate-800'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {selectedItem.char}
                  </span>
                  <span className="font-display text-lg font-bold text-emerald-700 dark:text-emerald-400">
                    {selectedItem.category === 'kanji'
                      ? `${selectedItem.meaning} (${selectedItem.romaji})`
                      : selectedItem.romaji}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setBlindSlateMode((b) => !b)}
                  aria-pressed={blindSlateMode}
                  title="Cacher le modèle sur l’ardoise pour tracer de mémoire"
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    blindSlateMode
                      ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {blindSlateMode ? (
                    <EyeOff className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Eye className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>Quiz à l’aveugle</span>
                </button>

                <button
                  type="button"
                  onClick={() => speakCharacter(selectedItem, 0.85)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:text-sky-300 whitespace-nowrap shrink-0"
                >
                  <Volume2 className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Écouter</span>
                </button>
              </div>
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
                hideGuideInitially={blindSlateMode}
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

            {/* 3C: Mots composés du parcours (Jukugo N5) contenant ce Kanji */}
            {selectedItem.category === 'kanji' && kanjiJukugoWords.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  Mots composés du parcours (Jukugo N5) avec « {selectedItem.char} »
                </div>
                <div className="mt-2 space-y-2">
                  {kanjiJukugoWords.map((jw) => (
                    <div
                      key={jw.term}
                      className="flex items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50/40 px-3 py-2 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/25"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-1.5">
                          <span className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                            {jw.term}
                          </span>
                          {jw.reading && (
                            <span className="font-jp text-slate-500 dark:text-slate-400">
                              ({jw.reading})
                            </span>
                          )}
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-200">
                            {jw.lessonName}
                          </span>
                        </div>
                        <div className="mt-0.5 text-slate-700 dark:text-slate-300">
                          {jw.translation}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Écouter ${jw.term}`}
                        onClick={() =>
                          speakText(jw.reading || jw.term, 'ja-JP', {
                            rate: 0.9,
                          })
                        }
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sky-600 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950/60"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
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

              {/* 3A: Combinaisons Yōon (拗音), petit っ / ッ et allongement ー */}
              {combinationItems.length > 0 && (
                <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-slate-800 dark:text-slate-200">
                      Combinaisons (拗音 Yōon · っ/ッ · ー)
                    </h3>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {combinationItems.length} sons
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                    {combinationItems.map((item) => {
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
                          className={`flex min-h-[64px] flex-col items-center justify-between rounded-xl border p-2 transition-colors ${
                            isSelected
                              ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-200 dark:border-emerald-500 dark:bg-emerald-950/50 dark:ring-emerald-900'
                              : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-emerald-500 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="mt-0.5 font-jp text-xl leading-none font-bold text-slate-900 dark:text-slate-100">
                            {item.char}
                          </span>
                          <span className="mt-1 max-w-full truncate font-mono text-[10px] font-medium text-slate-600 dark:text-slate-300">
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
                </div>
              )}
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
