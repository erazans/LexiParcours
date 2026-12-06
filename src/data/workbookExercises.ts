export interface OccupationWordBankItem {
  id: string;
  kana: string;
  kanji: string;
  romaji: string;
  french: string;
  usedInExample?: boolean;
}

export interface Sheet1Part1Item {
  id: string;
  marker: string; // '①' | '②' | '③' | '④'
  personName: string;
  expectedKana: string;
  acceptedAnswers: string[];
  frenchHint: string;
}

export interface Sheet1Part2Blank {
  id: string;
  expectedDisplay: string;
  acceptedAnswers: string[];
  placeholder?: string;
  isParticleBox?: boolean;
  widthClass?: string;
}

export interface Sheet1Part2Item {
  id: string;
  marker: string;
  /** Segments rendered in order: plain text, highlighted particle, or interactive blank */
  segments: Array<
    | {kind: 'text'; text: string}
    | {kind: 'shaded-particle'; text: string}
    | {kind: 'blank'; blank: Sheet1Part2Blank}
  >;
  fullModelSentence: string;
  fullFrenchTranslation: string;
}

export interface GrammarCheckItem {
  id: string;
  number: number;
  /** Speaker A line if dialogue */
  speakerA?: string;
  /** For dialogues where bracket is inside Speaker A (questions 6 & 7) */
  speakerABefore?: string;
  speakerAAfter?: string;
  /** Speaker B line if dialogue */
  speakerB?: string;
  speakerBBefore?: string;
  speakerBAfter?: string;
  /** Single-sentence items (questions 8, 9, 10) */
  sentenceBefore?: string;
  sentenceAfter?: string;
  options: [string, string];
  correctIndex: 0 | 1;
  explanationFr: string;
  fullAudioJp: string;
}

export const LESSON1_OCCUPATION_WORD_BANK: OccupationWordBankItem[] = [
  {
    id: 'kaishain',
    kana: 'かいしゃいん',
    kanji: '会社員',
    romaji: 'kaishain',
    french: 'employé(e) d’entreprise',
  },
  {
    id: 'sensei',
    kana: 'せんせい',
    kanji: '先生',
    romaji: 'sensei',
    french: 'professeur',
  },
  {
    id: 'gakusei',
    kana: 'がくせい',
    kanji: '学生',
    romaji: 'gakusei',
    french: 'étudiant / élève',
  },
  {
    id: 'isha',
    kana: 'いしゃ',
    kanji: '医者',
    romaji: 'isha',
    french: 'médecin',
  },
  {
    id: 'ginkouin',
    kana: 'ぎんこういん',
    kanji: '銀行員',
    romaji: 'ginkouin',
    french: 'employé de banque',
    usedInExample: true,
  },
];

export const SHEET_1_1_PART_1: Sheet1Part1Item[] = [
  {
    id: 's1p1-1',
    marker: '①',
    personName: 'さとう',
    expectedKana: 'かいしゃいん',
    acceptedAnswers: ['かいしゃいん', '会社員', 'kaishain'],
    frenchHint: 'Employée de bureau (scène ①)',
  },
  {
    id: 's1p1-2',
    marker: '②',
    personName: 'すずき',
    expectedKana: 'せんせい',
    acceptedAnswers: ['せんせい', '先生', 'sensei'],
    frenchHint: 'Professeur au tableau (scène ②)',
  },
  {
    id: 's1p1-3',
    marker: '③',
    personName: 'たろう',
    expectedKana: 'がくせい',
    acceptedAnswers: ['がくせい', '学生', 'gakusei'],
    frenchHint: 'Élève en classe (scène ③)',
  },
  {
    id: 's1p1-4',
    marker: '④',
    personName: 'ワン',
    expectedKana: 'いしゃ',
    acceptedAnswers: ['いしゃ', '医者', 'isha'],
    frenchHint: 'Médecin à la clinique (scène ④)',
  },
];

export const SHEET_1_1_PART_2: Sheet1Part2Item[] = [
  {
    id: 's1p2-1',
    marker: '①',
    segments: [
      {kind: 'text', text: 'さとうさん'},
      {kind: 'shaded-particle', text: 'は'},
      {
        kind: 'blank',
        blank: {
          id: 's1p2-1-b1',
          expectedDisplay: 'かいしゃいん',
          acceptedAnswers: [
            'かいしゃいん',
            '会社員',
            'kaishain',
            'かいしゃいんです',
            '会社員です',
          ],
          placeholder: '…',
          widthClass: 'w-44 sm:w-56',
        },
      },
      {kind: 'text', text: 'です。'},
    ],
    fullModelSentence: 'さとうさんは かいしゃいんです。',
    fullFrenchTranslation: 'Mme Satō est employée d’entreprise.',
  },
  {
    id: 's1p2-2',
    marker: '②',
    segments: [
      {kind: 'text', text: 'すずきさん'},
      {kind: 'shaded-particle', text: 'は'},
      {
        kind: 'blank',
        blank: {
          id: 's1p2-2-b1',
          expectedDisplay: 'せんせいです。',
          acceptedAnswers: [
            'せんせいです',
            '先生です',
            'senseidesu',
            'sensei desu',
          ],
          placeholder: 'profession + です。',
          widthClass: 'w-52 sm:w-64',
        },
      },
    ],
    fullModelSentence: 'すずきさんは せんせいです。',
    fullFrenchTranslation: 'M. Suzuki est professeur.',
  },
  {
    id: 's1p2-3',
    marker: '③',
    segments: [
      {
        kind: 'blank',
        blank: {
          id: 's1p2-3-b1',
          expectedDisplay: 'たろう',
          acceptedAnswers: ['たろう', '太郎', 'tarou', 'taro'],
          placeholder: 'prénom…',
          widthClass: 'w-28 sm:w-32',
        },
      },
      {kind: 'text', text: 'くん'},
      {kind: 'shaded-particle', text: 'は'},
      {
        kind: 'blank',
        blank: {
          id: 's1p2-3-b2',
          expectedDisplay: 'がくせいです。',
          acceptedAnswers: [
            'がくせいです',
            '学生です',
            'gakuseidesu',
            'gakusei desu',
          ],
          placeholder: 'profession + です。',
          widthClass: 'w-48 sm:w-60',
        },
      },
    ],
    fullModelSentence: 'たろうくんは がくせいです。',
    fullFrenchTranslation: 'Tarō est élève / étudiant.',
  },
  {
    id: 's1p2-4',
    marker: '④',
    segments: [
      {
        kind: 'blank',
        blank: {
          id: 's1p2-4-b1',
          expectedDisplay: 'ワンさん',
          acceptedAnswers: ['ワンさん', 'わんさん', 'wansan', 'wan san'],
          placeholder: 'nom + さん',
          widthClass: 'w-32 sm:w-36',
        },
      },
      {
        kind: 'blank',
        blank: {
          id: 's1p2-4-b2',
          expectedDisplay: 'は',
          acceptedAnswers: ['は', 'wa', 'ha'],
          placeholder: '？',
          isParticleBox: true,
          widthClass: 'w-11',
        },
      },
      {
        kind: 'blank',
        blank: {
          id: 's1p2-4-b3',
          expectedDisplay: 'いしゃです。',
          acceptedAnswers: ['いしゃです', '医者です', 'ishadesu', 'isha desu'],
          placeholder: 'profession + です。',
          widthClass: 'w-44 sm:w-56',
        },
      },
    ],
    fullModelSentence: 'ワンさんは いしゃです。',
    fullFrenchTranslation: 'M. Wang est médecin.',
  },
];

export const SHEET_1_2_KARINA_ANSWERS = {
  occupation: {
    expectedDisplay: 'がくせい',
    acceptedAnswers: [
      'がくせい',
      '学生',
      'gakusei',
      'がくせいです',
      '学生です',
    ],
  },
  age: {
    expectedDisplay: '24',
    acceptedAnswers: [
      '24',
      '24さい',
      '24歳',
      'にじゅうよん',
      'にじゅうよんさい',
      '二十四',
      'nijuyon',
      'nijuuyon',
    ],
  },
};

export const SHEET_1_3_GRAMMAR_CHECK: GrammarCheckItem[] = [
  {
    id: 'gc-1',
    number: 1,
    speakerA: 'あなたは ミラーさんですか。',
    speakerBBefore: 'はい、',
    speakerBAfter: 'です。',
    options: ['ミラーさん', 'ミラー'],
    correctIndex: 1,
    explanationFr:
      'On n’ajoute jamais « さん » à son propre nom en japonais : on répond simplement « はい、ミラーです。 ».',
    fullAudioJp: 'あなたは ミラーさんですか。はい、ミラーです。',
  },
  {
    id: 'gc-2',
    number: 2,
    speakerA: 'やまださんは ぎんこういんですか。',
    speakerBBefore: '',
    speakerBAfter: 'ぎんこういんです。',
    options: ['はい、', 'いいえ、'],
    correctIndex: 0,
    explanationFr:
      'La réponse se termine par la forme affirmative « ぎんこういんです。 », donc on commence par « はい、 ».',
    fullAudioJp: 'やまださんは ぎんこういんですか。はい、ぎんこういんです。',
  },
  {
    id: 'gc-3',
    number: 3,
    speakerA: 'ワンさんは かいしゃいんですか。',
    speakerBBefore: 'いいえ、かいしゃいん',
    speakerBAfter: '',
    options: ['です。', 'じゃ ありません。'],
    correctIndex: 1,
    explanationFr:
      'Après « いいえ、 » (non), on emploie la forme négative « じゃ ありません。 ».',
    fullAudioJp:
      'ワンさんは かいしゃいんですか。いいえ、かいしゃいんじゃ ありません。',
  },
  {
    id: 'gc-4',
    number: 4,
    speakerA: 'やまださんは なんさいですか。',
    speakerBBefore: '',
    speakerBAfter: '',
    options: ['はい、35さいです。', '35さいです。'],
    correctIndex: 1,
    explanationFr:
      'À une question ouverte contenant un mot interrogatif (« なんさい » = quel âge), on ne répond pas par « はい ».',
    fullAudioJp: 'やまださんは なんさいですか。35さいです。',
  },
  {
    id: 'gc-5',
    number: 5,
    speakerA: 'あの ひとは だれですか。',
    speakerBBefore: '',
    speakerBAfter: '',
    options: ['だれですか。', 'さとうさんです。'],
    correctIndex: 1,
    explanationFr:
      'On répond à la question « あの ひとは だれですか。 » (Qui est cette personne ?) en donnant son nom : « さとうさんです。 ».',
    fullAudioJp: 'あの ひとは だれですか。さとうさんです。',
  },
  {
    id: 'gc-6',
    number: 6,
    speakerABefore: 'たろうくんは',
    speakerAAfter: 'ですか。',
    speakerB: '8さいです。',
    options: ['なんさい', 'だれ'],
    correctIndex: 0,
    explanationFr:
      'La réponse « 8さいです。 » (8 ans) indique l’âge : le mot interrogatif attendu est donc « なんさい ».',
    fullAudioJp: 'たろうくんは なんさいですか。8さいです。',
  },
  {
    id: 'gc-7',
    number: 7,
    speakerABefore: 'あの かたは',
    speakerAAfter: 'ですか。',
    speakerB: 'ミラーさんです。',
    options: ['おいくつ', 'どなた'],
    correctIndex: 1,
    explanationFr:
      '« どなた » est l’équivalent poli de « だれ » (qui) et s’accorde avec « あの かた » et la réponse « ミラーさんです。 ».',
    fullAudioJp: 'あの かたは どなたですか。ミラーさんです。',
  },
  {
    id: 'gc-8',
    number: 8,
    sentenceBefore: 'わたしは',
    sentenceAfter: 'から きました。',
    options: ['ブラジル', 'ブラジルじん'],
    correctIndex: 0,
    explanationFr:
      '« ～から きました » signifie « je viens de [pays] » : on utilise le nom du pays « ブラジル » et non la nationalité « ブラジルじん ».',
    fullAudioJp: 'わたしは ブラジルから きました。',
  },
  {
    id: 'gc-9',
    number: 9,
    sentenceBefore: 'さとうさんは にほんじんです。やまださん',
    sentenceAfter: 'にほんじんです。',
    options: ['の', 'も'],
    correctIndex: 1,
    explanationFr:
      'La particule « も » signifie « aussi » quand la même caractéristique s’applique à une seconde personne.',
    fullAudioJp: 'さとうさんは にほんじんです。やまださんも にほんじんです。',
  },
  {
    id: 'gc-10',
    number: 10,
    sentenceBefore: 'やまださんは IMC',
    sentenceAfter: 'しゃいんです。',
    options: ['の', 'も'],
    correctIndex: 0,
    explanationFr:
      'La particule « の » relie deux noms pour exprimer l’appartenance : « IMC の しゃいん » (employé de IMC).',
    fullAudioJp: 'やまださんは IMCの しゃいんです。',
  },
];

/**
 * Normalizes Japanese / Romaji / full-width digit answers for forgiving grading
 * while keeping strict correctness on the actual Japanese word.
 */
export function normalizeExerciseAnswer(raw: string): string {
  return raw
    .trim()
    .replace(/[０-９]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xfee0),
    )
    .replace(/[\s\u3000]+/g, '')
    .replace(/[。．.、,！!？?]+$/g, '')
    .toLowerCase();
}

export function isExerciseAnswerCorrect(
  input: string,
  acceptedAnswers: string[],
): boolean {
  const norm = normalizeExerciseAnswer(input);
  if (!norm) return false;
  return acceptedAnswers.some((ans) => normalizeExerciseAnswer(ans) === norm);
}
