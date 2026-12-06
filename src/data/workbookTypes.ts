export interface WorkbookWordBankChip {
  id: string;
  text: string;
  usedInExample?: boolean;
}

export type GrammarCheckSegment =
  | {kind: 'speaker'; text: string}
  | {kind: 'text'; text: string}
  | {kind: 'br'}
  | {
      kind: 'bracket';
      id: string;
      options: [string, string];
      correctIndex: 0 | 1;
    };

export interface GrammarCheckQuestion {
  id: string;
  number: number;
  segments: GrammarCheckSegment[];
  explanationFr: string;
  fullAudioJp: string;
}

export interface GrammarCheckBlock {
  type: 'grammar-check';
  id: string;
  totalPoints: number;
  example?: {
    segments: Array<
      | {kind: 'speaker'; text: string}
      | {kind: 'text'; text: string}
      | {kind: 'bracket'; options: [string, string]; correctIndex: 0 | 1}
    >;
    audioJp: string;
  };
  items: GrammarCheckQuestion[];
}

export interface PictureGridItem {
  id: string;
  marker: string;
  prefix?: string;
  suffix?: string;
  expectedDisplay: string;
  acceptedAnswers: string[];
  audioJp?: string;
}

export interface PictureGridBlock {
  type: 'picture-grid';
  id: string;
  title?: string;
  instruction?: string;
  wordBank?: WorkbookWordBankChip[];
  image?: string;
  imageAlt?: string;
  example?: {marker: string; value: string; audioJp?: string};
  columns?: 2 | 3 | 4;
  items: PictureGridItem[];
}

export interface ClassifyNumberPickBlock {
  type: 'classify-number';
  id: string;
  title?: string;
  instruction?: string;
  legend: Array<{code: string; formula: string; reply?: string}>;
  choices: string[];
  example?: {text: string; answer: string; audioJp?: string};
  items: Array<{
    id: string;
    marker: string;
    text: string;
    correctChoice: string;
    explanationFr?: string;
    audioJp?: string;
  }>;
}

export interface ClassifyBucketsBlock {
  type: 'classify-buckets';
  id: string;
  title?: string;
  instruction?: string;
  wordBank: WorkbookWordBankChip[];
  allowReuse?: boolean;
  exampleNote?: string;
  buckets: Array<{
    id: string;
    title: string;
    subtitle?: string;
    exampleWords?: string[];
    slotCount: number;
    acceptedWords: string[];
  }>;
}

export interface WordOrderBlock {
  type: 'word-order';
  id: string;
  title?: string;
  instruction?: string;
  example: {
    tokens: string[];
    result: string;
    audioJp: string;
  };
  items: Array<{
    id: string;
    number: number;
    tokens: string[];
    expectedSentence: string;
    acceptedSentences: string[];
    frenchTranslation: string;
    audioJp: string;
  }>;
}

export type TableCell =
  | {kind: 'given'; text: string; shaded?: boolean}
  | {kind: 'slash'}
  | {
      kind: 'blank';
      id: string;
      expectedDisplay: string;
      acceptedAnswers: string[];
    };

export interface TableFillBlock {
  type: 'table-fill';
  id: string;
  title?: string;
  instruction?: string;
  headers: Array<{label: string; image?: string; sublabel?: string}>;
  rows: Array<{
    id: string;
    rowHeader: string;
    rowSublabel?: string;
    rowImage?: string;
    cells: TableCell[];
  }>;
}

export type FillLineSegment =
  | {kind: 'text'; text: string}
  | {kind: 'shaded'; text: string}
  | {kind: 'br'}
  | {
      kind: 'blank';
      id: string;
      expectedDisplay: string;
      acceptedAnswers: string[];
      placeholder?: string;
      widthClass?: string;
      shaded?: boolean;
    }
  | {
      kind: 'free';
      id: string;
      placeholder?: string;
      widthClass?: string;
      shaded?: boolean;
    }
  | {
      kind: 'choice';
      id: string;
      options: [string, string];
    };

export interface FillLinesRow {
  id: string;
  marker?: string;
  cue?: string;
  image?: string;
  imageAlt?: string;
  segments: FillLineSegment[];
  modelSentence?: string;
  frenchHint?: string;
  audioJp?: string;
}

export interface FillLinesBlock {
  type: 'fill-lines';
  id: string;
  title?: string;
  instruction?: string;
  image?: string;
  imageAlt?: string;
  wordBank?: WorkbookWordBankChip[];
  referenceTable?: {
    headers?: string[];
    rows: string[][];
  };
  examples?: Array<{
    label?: string;
    text: string;
    audioJp?: string;
    image?: string;
  }>;
  /** When true, renders all row segments continuously as a single story paragraph (e.g. 6-3) */
  inlineParagraph?: boolean;
  /** Optional audio for the whole paragraph */
  paragraphAudioJp?: string;
  rows: FillLinesRow[];
  footnote?: string;
}

export type WorkbookBlock =
  | GrammarCheckBlock
  | PictureGridBlock
  | ClassifyNumberPickBlock
  | ClassifyBucketsBlock
  | WordOrderBlock
  | TableFillBlock
  | FillLinesBlock;

export interface WorkbookSheet {
  id: string; // e.g. '2-1'
  number: string; // e.g. '2-1'
  shortTab: string; // e.g. '2-1 物の名前'
  titleJp: string;
  titleFr: string;
  blocks: WorkbookBlock[];
}

export interface WorkbookLesson {
  lessonNumber: number;
  title: string;
  subtitle: string;
  vocabListId: string;
  grammarLessonId: string;
  sheets: WorkbookSheet[];
}
