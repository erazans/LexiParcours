import {createWord} from '../data/starterLists';
import {
  CharacterMastery,
  ExerciseItem,
  ExerciseType,
  LevelCompletion,
  LevelUnit,
  PairItem,
  VocabList,
  VocabWord,
} from '../types/vocab';
import {
  containsJapaneseScript,
  getJapanesePhoneticVariants,
  getProgressiveSentence,
  getProgressiveWordTerm,
  isKatakanaText,
  kanaToRomaji,
} from './japaneseScript';
import {buildContextualJapaneseSentence} from './contextualSentences';

export function normalizeText(input: string, stripAccents = true): string {
  let out = input.trim().toLowerCase();
  if (stripAccents) {
    out = out
      .replace(/ō/g, 'o')
      .replace(/ū/g, 'u')
      .replace(/ā/g, 'a')
      .replace(/ī/g, 'i')
      .replace(/ē/g, 'e')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .normalize('NFC');
  }
  return out
    .replace(/[’'`´]/g, "'")
    .replace(/[.,!?;:¿¡"()[\]{}—–\-〜~。、！？「」『』]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeJapaneseCompact(input: string): string {
  return normalizeText(input, true).replace(/\s+/g, '');
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({length: m + 1}, () =>
    Array<number>(n + 1).fill(0),
  );
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[m][n];
}

export function similarityScore(a: string, b: string): number {
  const na = normalizeJapaneseCompact(a);
  const nb = normalizeJapaneseCompact(b);
  if (!na && !nb) return 1;
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const dist = levenshtein(na, nb);
  const maxLen = Math.max(na.length, nb.length);
  return Math.max(0, 1 - dist / maxLen);
}

export function bestSimilarityAgainstAccepted(
  input: string | string[],
  acceptedAnswers: string[],
): number {
  const candidates = (Array.isArray(input) ? input : [input])
    .map((s) => s.trim())
    .filter(Boolean);
  if (candidates.length === 0 || acceptedAnswers.length === 0) return 0;

  let best = 0;

  // Precompute normalized phonetic variants for all accepted answers once
  const acceptedVariantSets = acceptedAnswers
    .filter(Boolean)
    .map((ans) => ({
      raw: ans,
      variants: getJapanesePhoneticVariants(ans),
    }));

  for (const cand of candidates) {
    const candVariants = getJapanesePhoneticVariants(cand);

    for (const target of acceptedVariantSets) {
      const directScore = similarityScore(cand, target.raw);
      if (directScore > best) best = directScore;
      if (best >= 1) return 1;

      for (const cv of candVariants) {
        for (const tv of target.variants) {
          if (cv === tv) return 1;
          // Only compute Levenshtein between variants of the same script family
          // (both Japanese kana or both Latin/digits) to avoid misleading cross-script scores
          const cvIsJp = containsJapaneseScript(cv);
          const tvIsJp = containsJapaneseScript(tv);
          if (cvIsJp !== tvIsJp) continue;
          const dist = levenshtein(cv, tv);
          const maxLen = Math.max(cv.length, tv.length);
          const score = maxLen > 0 ? Math.max(0, 1 - dist / maxLen) : 0;
          if (score > best) best = score;
          if (best >= 1) return 1;
        }
      }
    }
  }
  return best;
}

export function evaluateWrittenAnswer(
  userInput: string,
  acceptedAnswers: string[],
): {isCorrect: boolean; almostAccent: boolean; bestMatch: string} {
  const cleanUser = normalizeText(userInput, false);
  const cleanUserNoAccent = normalizeJapaneseCompact(userInput);

  for (const ans of acceptedAnswers) {
    if (!ans) continue;
    if (normalizeText(ans, false) === cleanUser) {
      return {isCorrect: true, almostAccent: false, bestMatch: ans};
    }
  }

  for (const ans of acceptedAnswers) {
    if (!ans) continue;
    if (normalizeJapaneseCompact(ans) === cleanUserNoAccent) {
      return {isCorrect: true, almostAccent: true, bestMatch: ans};
    }
  }

  for (const ans of acceptedAnswers) {
    if (!ans) continue;
    const targetCompact = normalizeJapaneseCompact(ans);
    if (targetCompact.length >= 6) {
      const dist = levenshtein(cleanUserNoAccent, targetCompact);
      if (dist <= 1) {
        return {isCorrect: true, almostAccent: true, bestMatch: ans};
      }
    }
  }

  return {
    isCorrect: false,
    almostAccent: false,
    bestMatch: acceptedAnswers[0] ?? '',
  };
}

export function getSentencePair(
  word: VocabWord,
  targetLang: string,
): {sentence: string; tokens: string[]; translation: string} {
  if (
    word.exampleSentence &&
    word.exampleTokens &&
    word.exampleTokens.length >= 3
  ) {
    return {
      sentence: word.exampleSentence.trim(),
      tokens: word.exampleTokens,
      translation:
        word.exampleTranslation?.trim() ||
        `Phrase avec « ${word.translation} »`,
    };
  }

  if (
    word.exampleSentence &&
    word.exampleSentence.trim().split(/\s+/).length >= 3
  ) {
    const cleanTokens = word.exampleSentence
      .trim()
      .replace(/[.,!?;:¿¡。、！？]/g, '')
      .split(/\s+/)
      .filter(Boolean);
    return {
      sentence: word.exampleSentence.trim(),
      tokens: cleanTokens,
      translation:
        word.exampleTranslation?.trim() ||
        `Phrase avec « ${word.translation} »`,
    };
  }

  const prefix = targetLang.slice(0, 2).toLowerCase();
  if (prefix === 'ja') {
    return buildContextualJapaneseSentence(word);
  }
  if (prefix === 'en') {
    const tokens = ['I', 'remember', 'the', 'word', word.term, 'today'];
    return {
      sentence: tokens.join(' '),
      tokens,
      translation: `Je me souviens du mot « ${word.translation} » aujourd’hui`,
    };
  }
  return {
    sentence: `${word.term} — ${word.translation}`,
    tokens: [word.term, word.translation],
    translation: `Expression pour « ${word.translation} »`,
  };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const LEVEL_TITLES = [
  'Premiers repères (Kana)',
  'Vocabulaire en Kana',
  'Premiers Kanji en contexte',
  'Aisance & nuances',
  'Expressions clés',
  'Maîtrise avancée',
  'Perfectionnement',
  'Consolidation',
];

export function buildLevelsForList(
  list: VocabList,
  completedLevels: Record<string, LevelCompletion>,
): LevelUnit[] {
  const words = list.words;
  if (words.length === 0) return [];

  const chunkSize = words.length <= 8 ? 4 : 5;
  const units: LevelUnit[] = [];

  for (let i = 0; i < words.length; i += chunkSize) {
    const idx = units.length;
    const slice = words.slice(i, i + chunkSize);
    const levelId = `${list.id}:lvl-${idx + 1}`;
    const completion = completedLevels[levelId];
    const prevCompleted = idx === 0 || units[idx - 1].completed;
    const avgMastery = Math.round(
      slice.reduce((acc, w) => acc + w.mastery, 0) / slice.length,
    );

    units.push({
      id: levelId,
      listId: list.id,
      index: idx + 1,
      title: `Niveau ${idx + 1} · ${LEVEL_TITLES[idx % LEVEL_TITLES.length]}`,
      subtitle: `${slice.length} mots`,
      words: slice,
      isBoss: false,
      stars: completion?.stars ?? 0,
      bestScore: completion?.bestScore ?? 0,
      completed: Boolean(completion && completion.stars > 0),
      unlocked: prevCompleted,
      masteryPercent: avgMastery,
    });
  }

  if (units.length >= 2) {
    const bossId = `${list.id}:boss`;
    const completion = completedLevels[bossId];
    const allPrevDone = units.every((u) => u.completed);
    const avgMastery = Math.round(
      words.reduce((acc, w) => acc + w.mastery, 0) / words.length,
    );

    units.push({
      id: bossId,
      listId: list.id,
      index: units.length + 1,
      title: 'Défi final · Révision globale',
      subtitle: `${words.length} mots mélangés`,
      words: shuffle(words).slice(0, Math.min(8, words.length)),
      isBoss: true,
      stars: completion?.stars ?? 0,
      bestScore: completion?.bestScore ?? 0,
      completed: Boolean(completion && completion.stars > 0),
      unlocked: allPrevDone,
      masteryPercent: avgMastery,
    });
  }

  return units;
}

function getDistractorTranslations(
  word: VocabWord,
  pool: VocabWord[],
  count: number,
): string[] {
  const others = shuffle(
    pool.filter(
      (w) =>
        w.id !== word.id &&
        normalizeText(w.translation) !== normalizeText(word.translation),
    ),
  )
    .map((w) => w.translation)
    .slice(0, count);

  const fallbackBank = [
    'montagne',
    'gare',
    'livre',
    'pluie',
    'fleur',
    'temps',
    'train',
    'professeur',
  ].filter(
    (f) =>
      normalizeText(f) !== normalizeText(word.translation) &&
      !others.some((o) => normalizeText(o) === normalizeText(f)),
  );

  while (others.length < count && fallbackBank.length > 0) {
    others.push(fallbackBank.shift()!);
  }
  return others;
}

function getDistractorTerms(
  word: VocabWord,
  pool: VocabWord[],
  count: number,
  targetLang: string,
  progOpts: {
    levelIndex?: number;
    characterMastery?: Record<string, CharacterMastery>;
    progressiveKanji?: boolean;
  },
): string[] {
  const wordDisplay = getProgressiveWordTerm(word, progOpts).displayTerm;
  const others = shuffle(
    pool.filter(
      (w) =>
        w.id !== word.id &&
        normalizeJapaneseCompact(
          getProgressiveWordTerm(w, progOpts).displayTerm,
        ) !== normalizeJapaneseCompact(wordDisplay),
    ),
  )
    .map((w) => getProgressiveWordTerm(w, progOpts).displayTerm)
    .slice(0, count);

  const fallback = targetLang.startsWith('ja')
    ? ['です', 'ます', 'から', 'まで', 'ここ']
    : ['today', 'always', 'place', 'world', 'simple'];

  const cleanFallback = fallback.filter(
    (f) =>
      normalizeJapaneseCompact(f) !== normalizeJapaneseCompact(wordDisplay) &&
      !others.some(
        (o) => normalizeJapaneseCompact(o) === normalizeJapaneseCompact(f),
      ),
  );

  while (others.length < count && cleanFallback.length > 0) {
    others.push(cleanFallback.shift()!);
  }
  return others;
}

function getAcceptedFormsForWord(word: VocabWord): string[] {
  const forms: string[] = [word.term];
  const cleanTerm = word.term.replace(/[〜~]/g, '').trim();
  if (cleanTerm && cleanTerm !== word.term) forms.push(cleanTerm);

  if (word.reading && word.reading !== word.term) {
    forms.push(word.reading);
    const cleanReading = word.reading.replace(/[〜~]/g, '').trim();
    if (cleanReading && cleanReading !== word.reading) forms.push(cleanReading);
  }
  if (word.romaji) {
    forms.push(word.romaji);
    const strippedParen = word.romaji
      .replace(/\([^)]*\)/g, '')
      .replace(/[-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (strippedParen && strippedParen !== word.romaji) {
      forms.push(strippedParen);
    }
    const expandedParen = word.romaji
      .replace(/[()]/g, '')
      .replace(/[-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (expandedParen && expandedParen !== word.romaji) {
      forms.push(expandedParen);
    }
    if (word.romaji.includes('/')) {
      word.romaji
        .split('/')
        .map((p) => p.trim())
        .filter(Boolean)
        .forEach((p) => forms.push(p));
    }
    if (word.romaji.includes('ō')) {
      forms.push(word.romaji.replace(/ō/g, 'ou'));
      forms.push(word.romaji.replace(/ō/g, 'oo'));
      forms.push(word.romaji.replace(/ō/g, 'o'));
    }
    if (word.romaji.includes('ū')) {
      forms.push(word.romaji.replace(/ū/g, 'uu'));
      forms.push(word.romaji.replace(/ū/g, 'u'));
    }
  }
  return Array.from(new Set(forms));
}

export interface ExerciseGenerationOptions {
  levelIndex?: number;
  characterMastery?: Record<string, CharacterMastery>;
  progressiveKanji?: boolean;
}

function makeExercise(
  type: ExerciseType,
  word: VocabWord,
  pool: VocabWord[],
  targetLang: string,
  idx: number,
  progOpts: ExerciseGenerationOptions,
): ExerciseItem {
  const rawPair = getSentencePair(word, targetLang);
  const progSentence = getProgressiveSentence(
    rawPair.tokens,
    rawPair.sentence,
    word,
    progOpts,
  );
  const progWord = getProgressiveWordTerm(word, progOpts);
  const id = `ex-${idx}-${word.id}-${type}`;
  const isJapanese = targetLang.startsWith('ja');

  const expectedKanaOrTerm = word.reading || word.term;
  const targetScript: 'hiragana' | 'katakana' = isKatakanaText(
    expectedKanaOrTerm,
  )
    ? 'katakana'
    : 'hiragana';

  if (type === 'pairs') {
    // Select up to 4 distinct words (no duplicate Japanese display or French translation)
    const seenJp = new Set<string>([
      normalizeJapaneseCompact(progWord.displayTerm),
    ]);
    const seenTr = new Set<string>([normalizeText(word.translation)]);
    const otherWords: VocabWord[] = [];
    for (const candidate of shuffle(pool)) {
      if (candidate.id === word.id) continue;
      const candDisplay = getProgressiveWordTerm(candidate, progOpts).displayTerm;
      const jpKey = normalizeJapaneseCompact(candDisplay);
      const trKey = normalizeText(candidate.translation);
      if (seenJp.has(jpKey) || seenTr.has(trKey)) continue;
      seenJp.add(jpKey);
      seenTr.add(trKey);
      otherWords.push(candidate);
      if (otherWords.length >= 3) break;
    }
    const pairWords = shuffle([word, ...otherWords]);
    const pairs: PairItem[] = pairWords.map((w) => {
      const pw = getProgressiveWordTerm(w, progOpts);
      return {
        wordId: w.id,
        jpDisplay: pw.displayTerm,
        reading: w.reading,
        romaji: w.romaji,
        audioText: w.reading || w.term,
        translation: w.translation,
      };
    });

    return {
      id,
      type: 'pairs',
      word,
      instruction: 'Associez chaque mot japonais à sa traduction française',
      prompt: progWord.displayTerm,
      promptReading: word.reading,
      promptRomaji: word.romaji,
      targetAnswer: word.translation,
      acceptedAnswers: [word.translation],
      pairs,
      audioText: word.reading || word.term,
      audioLang: targetLang,
      explanation: 'Toutes les paires ont été associées !',
    };
  }

  if (type === 'visual-speaking') {
    return {
      id,
      type: 'visual-speaking',
      word,
      instruction: 'Observez l’illustration et prononcez le mot en japonais',
      prompt: progWord.displayTerm,
      promptReading: word.reading,
      promptRomaji: word.romaji,
      promptSubtext: word.translation,
      isKanaReplaced: progWord.isKanaReplaced,
      targetAnswer: progWord.displayTerm,
      acceptedAnswers: getAcceptedFormsForWord(word),
      audioText: word.reading || word.term,
      audioLang: targetLang,
      explanation: `${progWord.displayTerm} — ${word.translation}`,
    };
  }

  if (type === 'reading') {
    const distractors = getDistractorTranslations(word, pool, 3);
    const options = shuffle([word.translation, ...distractors]);
    return {
      id,
      type: 'reading',
      word,
      instruction: 'Choisissez la bonne traduction',
      prompt: progWord.displayTerm,
      promptReading: word.reading,
      promptRomaji: word.romaji,
      isKanaReplaced: progWord.isKanaReplaced,
      promptExampleSentence: word.exampleSentence
        ? progSentence.sentence
        : undefined,
      targetAnswer: word.translation,
      acceptedAnswers: [word.translation],
      options,
      audioText: word.reading || word.term,
      audioLang: targetLang,
      explanation: `${progWord.displayTerm} = ${word.translation}`,
    };
  }

  if (type === 'writing') {
    const accepted = getAcceptedFormsForWord(word);
    const targetDisplay = progWord.displayTerm;
    return {
      id,
      type: 'writing',
      word,
      instruction: isJapanese
        ? `Écrivez en ${targetScript === 'katakana' ? 'katakana' : 'hiragana'}${!progWord.isKanaReplaced && word.term !== word.reading ? ' ou kanji' : ''}`
        : 'Écrivez la traduction dans la langue cible',
      prompt: word.translation,
      promptReading: word.reading,
      promptRomaji: word.romaji,
      isKanaReplaced: progWord.isKanaReplaced,
      targetScript,
      promptSubtext: word.exampleTranslation
        ? `Contexte : ${word.exampleTranslation}`
        : undefined,
      targetAnswer: targetDisplay,
      acceptedAnswers: accepted,
      audioText: word.reading || word.term,
      audioLang: targetLang,
      hint: word.reading
        ? `Commence par « ${word.reading.slice(0, 1)}… » (${word.reading.length} kana)`
        : `Commence par « ${word.term.slice(0, 1)}… »`,
      explanation: `${word.translation} → ${targetDisplay}${word.reading && word.reading !== targetDisplay ? ` (${word.reading})` : ''}`,
    };
  }

  if (type === 'sentence') {
    const cleanTokens = progSentence.tokens;
    const distractors = getDistractorTerms(
      word,
      pool,
      2,
      targetLang,
      progOpts,
    ).filter(
      (d) =>
        !cleanTokens.some(
          (t) => normalizeJapaneseCompact(t) === normalizeJapaneseCompact(d),
        ),
    );
    const bank = shuffle([...cleanTokens, ...distractors]);

    return {
      id,
      type: 'sentence',
      word,
      instruction: 'Construisez la phrase japonaise dans le bon ordre',
      prompt: rawPair.translation,
      promptReading: word.reading,
      promptRomaji: word.romaji,
      isKanaReplaced: progWord.isKanaReplaced,
      promptSubtext: `Mot clé : ${word.translation}`,
      targetAnswer: isJapanese ? cleanTokens.join('') : cleanTokens.join(' '),
      acceptedAnswers: [
        cleanTokens.join(''),
        cleanTokens.join(' '),
        progSentence.sentence,
        rawPair.sentence,
      ],
      sentenceTokens: bank,
      correctTokenOrder: cleanTokens,
      audioText: progSentence.sentence,
      audioLang: targetLang,
      explanation: progSentence.sentence,
    };
  }

  if (type === 'listening') {
    const useSentence = Boolean(word.exampleSentence) && idx % 2 === 1;
    const spoken = useSentence ? progSentence.sentence : progWord.displayTerm;
    const distractors = useSentence
      ? shuffle(
          pool
            .filter((w) => w.id !== word.id)
            .map((w) => {
              const p = getSentencePair(w, targetLang);
              return getProgressiveSentence(
                p.tokens,
                p.sentence,
                w,
                progOpts,
              ).sentence;
            }),
        ).slice(0, 3)
      : getDistractorTerms(word, pool, 3, targetLang, progOpts);

    return {
      id,
      type: 'listening',
      word,
      instruction: 'Écoutez attentivement puis sélectionnez ce que vous entendez',
      prompt: spoken,
      promptReading: word.reading,
      promptRomaji: word.romaji,
      targetScript,
      promptSubtext: useSentence
        ? `Sens : ${rawPair.translation}`
        : `Sens : ${word.translation}`,
      targetAnswer: spoken,
      acceptedAnswers: useSentence
        ? [spoken, rawPair.sentence, progSentence.tokens.join(' ')]
        : getAcceptedFormsForWord(word),
      options: shuffle([spoken, ...distractors]),
      audioText: useSentence ? spoken : word.reading || word.term,
      audioLang: targetLang,
      explanation: `${spoken} (${useSentence ? rawPair.translation : word.translation})`,
    };
  }

  // Speaking
  const usePhrase = Boolean(word.exampleSentence) && idx % 2 === 1;
  const toSpeak = usePhrase ? progSentence.sentence : progWord.displayTerm;
  return {
    id,
    type: 'speaking',
    word,
    instruction: 'Prononcez à voix haute en japonais',
    prompt: toSpeak,
    promptReading: usePhrase ? undefined : word.reading,
    promptRomaji: usePhrase ? undefined : word.romaji,
    isKanaReplaced: progWord.isKanaReplaced,
    promptSubtext: usePhrase ? rawPair.translation : word.translation,
    targetAnswer: toSpeak,
    acceptedAnswers: usePhrase
      ? [toSpeak, rawPair.sentence, progSentence.tokens.join('')]
      : getAcceptedFormsForWord(word),
    audioText: usePhrase ? toSpeak : word.reading || word.term,
    audioLang: targetLang,
    explanation: `${toSpeak} — ${usePhrase ? rawPair.translation : word.translation}`,
  };
}

export function generateLessonExercises(
  levelWords: VocabWord[],
  allListWords: VocabWord[],
  targetLang: string,
  mode: 'mixed' | 'dictation' | ExerciseType = 'mixed',
  options?: ExerciseGenerationOptions,
): ExerciseItem[] {
  if (levelWords.length === 0) return [];
  const pool = allListWords.length >= 4 ? allListWords : levelWords;
  const exercises: ExerciseItem[] = [];
  const progOpts: ExerciseGenerationOptions = options ?? {
    levelIndex: 1,
    progressiveKanji: true,
  };

  if (mode === 'dictation') {
    const selected = shuffle(levelWords).slice(
      0,
      Math.min(8, levelWords.length),
    );
    selected.forEach((w, i) => {
      const baseEx = makeExercise('listening', w, pool, targetLang, i, progOpts);
      exercises.push({
        ...baseEx,
        id: `${baseEx.id}-dictation`,
        instruction:
          'Dictée audio : écoutez sans voir le japonais et écrivez ce que vous entendez',
        isDictation: true,
      });
    });
    return exercises;
  }

  if (mode !== 'mixed') {
    if (mode === 'pairs') {
      const rounds = Math.min(4, Math.max(2, Math.ceil(levelWords.length / 2)));
      const ordered = shuffle(levelWords);
      for (let i = 0; i < rounds; i++) {
        const w = ordered[i % ordered.length];
        exercises.push(makeExercise('pairs', w, pool, targetLang, i, progOpts));
      }
      return exercises;
    }

    const selected = shuffle(levelWords).slice(
      0,
      Math.min(8, levelWords.length),
    );
    selected.forEach((w, i) => {
      exercises.push(makeExercise(mode, w, pool, targetLang, i, progOpts));
    });
    return exercises;
  }

  // Balanced Duolingo sequence featuring all interactive exercise types including pairs and visual-speaking
  const sequence: ExerciseType[] = [
    'reading',
    'pairs',
    'listening',
    'visual-speaking',
    'sentence',
    'writing',
    'speaking',
    'reading',
    'pairs',
    'writing',
  ];

  const totalCount = Math.min(10, Math.max(7, levelWords.length * 2));
  const orderedWords = shuffle(levelWords);

  for (let i = 0; i < totalCount; i++) {
    const word = orderedWords[i % orderedWords.length];
    const exType = sequence[i % sequence.length];
    exercises.push(makeExercise(exType, word, pool, targetLang, i, progOpts));
  }

  return exercises;
}

export interface ImportResult {
  words: VocabWord[];
  skippedLines: number;
}

export function parseImportedVocabulary(rawText: string): ImportResult {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return {words: [], skippedLines: 0};

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const arr = Array.isArray(parsed)
        ? parsed
        : (parsed as {words?: unknown[]}).words;
      if (Array.isArray(arr)) {
        const words: VocabWord[] = [];
        let skippedLines = 0;
        arr.forEach((item, index) => {
          const obj = item as Record<string, unknown>;
          const term = String(
            obj.term ?? obj.word ?? obj.mot ?? obj.kanji ?? obj.front ?? '',
          ).trim();
          const translation = String(
            obj.translation ??
              obj.traduction ??
              obj.meaning ??
              obj.back ??
              '',
          ).trim();
          if (term && translation) {
            words.push(
              createWord(`imp-${Date.now()}-${index}`, term, translation, {
                reading: obj.reading
                  ? String(obj.reading)
                  : obj.kana
                    ? String(obj.kana)
                    : undefined,
                romaji: obj.romaji ? String(obj.romaji) : undefined,
                exampleSentence: obj.exampleSentence
                  ? String(obj.exampleSentence)
                  : obj.example
                    ? String(obj.example)
                    : undefined,
                exampleTranslation: obj.exampleTranslation
                  ? String(obj.exampleTranslation)
                  : undefined,
                phonetic: obj.phonetic ? String(obj.phonetic) : undefined,
                category: obj.category ? String(obj.category) : undefined,
              }),
            );
          } else {
            skippedLines++;
          }
        });
        return {words, skippedLines};
      }
    } catch {
      // Fall through to line-by-line parser
    }
  }

  const lines = trimmed.split(/\r?\n/);
  const words: VocabWord[] = [];
  let skippedLines = 0;

  lines.forEach((line, index) => {
    const clean = line.trim();
    if (!clean) return;
    if (
      index === 0 &&
      /^(mot|word|term|terme|kanji|japonais|fran[cç]ais|traduction)\s*[,;\t|]/i.test(
        clean,
      )
    ) {
      return;
    }

    let parts: string[] = [];
    if (clean.includes('\t')) {
      parts = clean.split('\t');
    } else if (clean.includes('|')) {
      parts = clean.split('|');
    } else if (clean.includes(';')) {
      parts = clean.split(';');
    } else if (clean.includes(',')) {
      parts = clean.split(',');
    } else if (clean.includes('=')) {
      parts = clean.split('=');
    } else if (clean.includes(' - ')) {
      parts = clean.split(' - ');
    } else if (clean.includes(' : ')) {
      parts = clean.split(' : ');
    }

    parts = parts.map((p) => p.trim().replace(/^["']|["']$/g, ''));

    if (parts.length >= 2 && parts[0] && parts[1]) {
      let term = parts[0];
      let translation = parts[1];

      // Auto-detect [French ; Japanese] column order and normalize to term=Japanese, translation=French
      if (!containsJapaneseScript(term) && containsJapaneseScript(translation)) {
        term = parts[1];
        translation = parts[0];
      }

      const col2 = parts[2] || undefined;
      const col3 = parts[3] || undefined;
      const col4 = parts[4] || undefined;
      const col5 = parts[5] || undefined;

      const hasKanaOnly = col2 ? /^[\u3040-\u30FF\sー]+$/.test(col2) : false;
      const hasLatinShort = col3 ? /^[a-zA-Zāīūēō\s'-]+$/.test(col3) : false;
      const termIsKanaOnly = /^[\u3040-\u30FF\sー]+$/.test(term);

      if (hasKanaOnly || hasLatinShort) {
        const resolvedReading = col2 || (termIsKanaOnly ? term : undefined);
        const resolvedRomaji =
          col3 || (resolvedReading ? kanaToRomaji(resolvedReading) : undefined);
        words.push(
          createWord(`imp-${Date.now()}-${index}`, term, translation, {
            reading: resolvedReading,
            romaji: resolvedRomaji,
            exampleSentence: col4,
            exampleTranslation: col5,
          }),
        );
      } else {
        const resolvedReading = col4 || (termIsKanaOnly ? term : undefined);
        const resolvedRomaji =
          col5 || (resolvedReading ? kanaToRomaji(resolvedReading) : undefined);
        words.push(
          createWord(`imp-${Date.now()}-${index}`, term, translation, {
            exampleSentence: col2,
            exampleTranslation: col3,
            reading: resolvedReading,
            romaji: resolvedRomaji,
          }),
        );
      }
    } else {
      skippedLines++;
    }
  });

  return {words, skippedLines};
}

export function exportListToCSV(list: VocabList): string {
  const header =
    'mot;traduction;lecture_kana;romaji;phrase_exemple;traduction_exemple';
  const rows = list.words.map((w) =>
    [
      w.term,
      w.translation,
      w.reading ?? '',
      w.romaji ?? '',
      w.exampleSentence ?? '',
      w.exampleTranslation ?? '',
    ]
      .map((val) => val.replace(/[\r\n]+/g, ' ').replace(/;/g, ','))
      .join(';'),
  );
  return '\uFEFF' + [header, ...rows].join('\r\n');
}
