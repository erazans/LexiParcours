import {CharacterMastery, VocabWord} from '../types/vocab';
import {KANJI_N5_LIST} from '../data/japaneseCurriculum';

const KANJI_REGEX = /[\u4E00-\u9FAF\u3400-\u4DBF]/;
const JAPANESE_SCRIPT_REGEX = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF\u3400-\u4DBF]/;
const KATAKANA_ONLY_REGEX = /^[\u30A0-\u30FFー\s]+$/;

export function containsKanji(text: string): boolean {
  return KANJI_REGEX.test(text);
}

export function containsJapaneseScript(text: string): boolean {
  return JAPANESE_SCRIPT_REGEX.test(text);
}

export function isKatakanaText(text: string): boolean {
  return KATAKANA_ONLY_REGEX.test(text.trim());
}

export function extractKanjiChars(text: string): string[] {
  return Array.from(text).filter((ch) => KANJI_REGEX.test(ch));
}

export function hiraganaToKatakana(str: string): string {
  return str.replace(/[\u3041-\u3096]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) + 0x60),
  );
}

export function katakanaToHiragana(str: string): string {
  return str.replace(/[\u30A1-\u30F6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60),
  );
}

// Comprehensive Hepburn & Kunrei-shiki Romaji -> Hiragana table
const ROMAJI_TO_HIRAGANA_MAP: Record<string, string> = {
  // 3-4 letter combinations
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ',
  sya: 'しゃ', syu: 'しゅ', syo: 'しょ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ',
  tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ',
  jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ',
  zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
  pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  shi: 'し', chi: 'ち', tsu: 'つ',
  // 2 letter syllables
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
  ta: 'た', ti: 'ち', tu: 'つ', te: 'て', to: 'と',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wo: 'を',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  za: 'ざ', ji: 'じ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  // Vowels
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
};

const SORTED_ROMAJI_KEYS = Object.keys(ROMAJI_TO_HIRAGANA_MAP).sort(
  (a, b) => b.length - a.length,
);

// Hiragana -> Hepburn Romaji table
const HIRAGANA_TO_ROMAJI_MAP: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'wo', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
};

export function kanaToRomaji(input: string): string {
  const hira = katakanaToHiragana(input);
  let out = '';
  let i = 0;
  while (i < hira.length) {
    const ch = hira[i];
    if (ch === 'っ') {
      const nextTwo = hira.slice(i + 1, i + 3);
      const nextOne = hira[i + 1] ?? '';
      const nextRomaji =
        HIRAGANA_TO_ROMAJI_MAP[nextTwo] ?? HIRAGANA_TO_ROMAJI_MAP[nextOne] ?? '';
      if (nextRomaji) {
        out += nextRomaji[0];
      }
      i += 1;
      continue;
    }
    if (ch === 'ー') {
      const prev = out[out.length - 1];
      if (prev && /[aiueo]/.test(prev)) {
        out += prev;
      }
      i += 1;
      continue;
    }
    const two = hira.slice(i, i + 2);
    if (HIRAGANA_TO_ROMAJI_MAP[two]) {
      out += HIRAGANA_TO_ROMAJI_MAP[two];
      i += 2;
      continue;
    }
    if (HIRAGANA_TO_ROMAJI_MAP[ch]) {
      out += HIRAGANA_TO_ROMAJI_MAP[ch];
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

/**
 * Converts a string containing Latin Romaji into Hiragana (or Katakana) in real time
 * while preserving already converted Kana characters and trailing partial consonants.
 */
export function convertRomajiInputToKana(
  rawInput: string,
  targetScript: 'hiragana' | 'katakana',
): string {
  const toTarget = (hira: string) =>
    targetScript === 'katakana' ? hiraganaToKatakana(hira) : hira;

  let result = '';
  let i = 0;
  const src = rawInput;

  while (i < src.length) {
    const ch = src[i];

    // Keep already-typed Japanese characters or spaces untouched
    if (!/[a-zA-Z'-]/.test(ch)) {
      result += ch;
      i += 1;
      continue;
    }

    const rest = src.slice(i).toLowerCase();

    // Long vowel hyphen '-' -> 'ー'
    if (rest[0] === '-') {
      result += 'ー';
      i += 1;
      continue;
    }

    // Explicit 'nn' or "n'" -> ん / ン
    if (rest.startsWith('nn') || rest.startsWith("n'")) {
      result += toTarget('ん');
      i += 2;
      continue;
    }

    // Single 'n' followed by a consonant (not y, not vowel) -> ん / ン
    if (
      rest[0] === 'n' &&
      rest.length >= 2 &&
      !/[aiueony']/.test(rest[1]) &&
      /[a-z]/.test(rest[1])
    ) {
      result += toTarget('ん');
      i += 1;
      continue;
    }

    // Double consonant (geminate sokuon っ / ッ): e.g. kk, pp, tt, ss, cc
    if (
      rest.length >= 2 &&
      rest[0] === rest[1] &&
      /[kstpgzdbpcjfr]/.test(rest[0])
    ) {
      result += toTarget('っ');
      i += 1;
      continue;
    }

    // Match longest romaji syllable
    let matched = false;
    for (const key of SORTED_ROMAJI_KEYS) {
      if (rest.startsWith(key)) {
        result += toTarget(ROMAJI_TO_HIRAGANA_MAP[key]);
        i += key.length;
        matched = true;
        break;
      }
    }

    if (!matched) {
      result += src[i].toLowerCase();
      i += 1;
    }
  }

  return result;
}

/**
 * Finalizes trailing 'n' into 'ん'/'ン' when submitting an answer.
 */
export function finalizeKanaInput(
  input: string,
  targetScript: 'hiragana' | 'katakana',
): string {
  const converted = convertRomajiInputToKana(input, targetScript);
  if (converted.endsWith('n')) {
    return (
      converted.slice(0, -1) + (targetScript === 'katakana' ? 'ン' : 'ん')
    );
  }
  return converted;
}

// Comprehensive vocabulary kanji -> kana dictionary for progressive replacement & sentence furigana
export const TOKEN_KANA_DICTIONARY: Record<string, string> = {
  先生: 'せんせい',
  水: 'みず',
  本: 'ほん',
  学生: 'がくせい',
  日本人: 'にほんじん',
  日本語: 'にほんご',
  日本: 'にほん',
  田中さん: 'たなかさん',
  田中: 'たなか',
  食べます: 'たべます',
  食べる: 'たべる',
  飲みます: 'のみます',
  飲む: 'のむ',
  お茶: 'おちゃ',
  今日: 'きょう',
  天気: 'てんき',
  明日: 'あした',
  大きい: 'おおきい',
  山: 'やま',
  小さい: 'ちいさい',
  入ります: 'はいります',
  入る: 'はいる',
  友達: 'ともだち',
  行きます: 'いきます',
  行く: 'いく',
  時間: 'じかん',
  今: 'いま',
  駅: 'えき',
  近い: 'ちかい',
  電車: 'でんしゃ',
  東京: 'とうきょう',
  切符: 'きっぷ',
  入口: 'いりぐち',
  右: 'みぎ',
  左: 'ひだり',
  出口: 'でぐち',
  東: 'ひがし',
  西: 'にし',
  南: 'みなみ',
  北: 'きた',
  出ます: 'でます',
  出る: 'でる',
  雨: 'あめ',
  新幹線: 'しんかんせん',
  富士山: 'ふじさん',
  見えます: 'みえます',
  見る: 'みる',
  花見: 'はなみ',
  花屋: 'はなや',
  花火: 'はなび',
  花: 'はな',
  春: 'はる',
  夏: 'なつ',
  秋: 'あき',
  冬: 'ふゆ',
  静かな: 'しずかな',
  静か: 'しずか',
  場所: 'ばしょ',
  勉強: 'べんきょう',
  学校: 'がっこう',
  大学: 'だいがく',
  毎日: 'まいにち',
  朝: 'あさ',
  昼: 'ひる',
  夜: 'よる',
  月曜日: 'げつようび',
  火曜日: 'かようび',
  水曜日: 'すいようび',
  木曜日: 'もくようび',
  金曜日: 'きんようび',
  土曜日: 'どようび',
  日曜日: 'にちようび',
  お金: 'おかね',
  一人: 'ひとり',
  二人: 'ふたり',
  子供: 'こども',
  大人: 'おとな',
  家族: 'かぞく',
  家: 'いえ',
  部屋: 'へや',
  会社: 'かいしゃ',
  仕事: 'しごと',
  電話: 'でんわ',
  車: 'くるま',
  自転車: 'じてんしゃ',
  飛行機: 'ひこうき',
  買います: 'かいます',
  買う: 'かう',
  読みます: 'よみます',
  読む: 'よむ',
  書きます: 'かきます',
  書く: 'かく',
  聞きます: 'ききます',
  聞く: 'きく',
  話します: 'はなします',
  話す: 'はなす',
  会います: 'あいます',
  会う: 'あう',
  来ます: 'きます',
  来る: 'くる',
  高い: 'たかい',
  安い: 'やすい',
  新しい: 'あたらしい',
  古い: 'ふるい',
  白い: 'しろい',
  黒い: 'くろい',
  赤い: 'あかい',
  青い: 'あおい',
  川: 'かわ',
  海: 'うみ',
  空: 'そら',
  人: 'ひと',
  男: 'おとこ',
  女: 'おんな',
  木: 'き',
  火: 'ひ',
  土: 'つち',
  金: 'かね',
  目: 'め',
  耳: 'みみ',
  口: 'くち',
  手: 'て',
  足: 'あし',
  心: 'こころ',
  力: 'ちから',
};

// Build fallback single-kanji hiragana map from official KANJI_N5_LIST
const SINGLE_KANJI_KANA_MAP: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const item of KANJI_N5_LIST) {
    if (item.kunyomi) {
      const match = item.kunyomi.match(/[\u3040-\u309F]+/);
      if (match) {
        map[item.char] = match[0];
        continue;
      }
    }
    if (item.onyomi) {
      const match = item.onyomi.match(/[\u30A0-\u30FF]+/);
      if (match) {
        map[item.char] = katakanaToHiragana(match[0]);
      }
    }
  }
  return map;
})();

const SORTED_DICT_KEYS = Object.keys(TOKEN_KANA_DICTIONARY).sort(
  (a, b) => b.length - a.length,
);

export interface AnnotatedSegment {
  text: string;
  reading?: string;
  romaji?: string;
  hasKanji: boolean;
}

/**
 * Splits any Japanese sentence into segments where every Kanji word/character
 * is annotated with its Hiragana furigana and Hepburn Rōmaji.
 */
export function annotateJapaneseSentence(
  sentence: string,
  extraMappings?: Record<string, string>,
): AnnotatedSegment[] {
  if (!sentence) return [];

  const mergedKeys = extraMappings
    ? Array.from(
        new Set([...Object.keys(extraMappings), ...SORTED_DICT_KEYS]),
      ).sort((a, b) => b.length - a.length)
    : SORTED_DICT_KEYS;

  const segments: AnnotatedSegment[] = [];
  let plainBuffer = '';
  let i = 0;

  const flushPlain = () => {
    if (plainBuffer) {
      segments.push({
        text: plainBuffer,
        romaji: kanaToRomaji(plainBuffer),
        hasKanji: false,
      });
      plainBuffer = '';
    }
  };

  while (i < sentence.length) {
    const rest = sentence.slice(i);
    let matchedKey: string | null = null;
    let matchedReading: string | null = null;

    // Only attempt dictionary match if current char starts a kanji or known compound (like お茶)
    if (KANJI_REGEX.test(rest[0]) || rest.startsWith('お')) {
      for (const key of mergedKeys) {
        if (rest.startsWith(key) && containsKanji(key)) {
          matchedKey = key;
          matchedReading =
            extraMappings?.[key] ?? TOKEN_KANA_DICTIONARY[key] ?? null;
          break;
        }
      }
    }

    if (matchedKey && matchedReading) {
      flushPlain();
      // Preserve trailing okurigana cleanly if both key and reading share a kana suffix
      let kEnd = matchedKey.length;
      let rEnd = matchedReading.length;
      let sharedSuffix = '';
      while (
        kEnd > 1 &&
        rEnd > 1 &&
        !KANJI_REGEX.test(matchedKey[kEnd - 1]) &&
        matchedKey[kEnd - 1] === matchedReading[rEnd - 1]
      ) {
        sharedSuffix = matchedKey[kEnd - 1] + sharedSuffix;
        kEnd -= 1;
        rEnd -= 1;
      }
      const kanjiCore = matchedKey.slice(0, kEnd);
      const readingCore = matchedReading.slice(0, rEnd);
      segments.push({
        text: kanjiCore,
        reading: readingCore,
        romaji: kanaToRomaji(readingCore),
        hasKanji: true,
      });
      if (sharedSuffix) {
        plainBuffer += sharedSuffix;
      }
      i += matchedKey.length;
      continue;
    }

    // Fallback single Kanji from official N5 curriculum
    const ch = sentence[i];
    if (KANJI_REGEX.test(ch) && SINGLE_KANJI_KANA_MAP[ch]) {
      flushPlain();
      const reading = SINGLE_KANJI_KANA_MAP[ch];
      segments.push({
        text: ch,
        reading,
        romaji: kanaToRomaji(reading),
        hasKanji: true,
      });
      i += 1;
      continue;
    }

    plainBuffer += ch;
    i += 1;
  }

  flushPlain();
  return segments;
}

/**
 * Converts any Japanese sentence (with Kanji or Kana) into full Hiragana/Kana
 * or pronounceable Rōmaji for offline speech fallback.
 */
export function japaneseSentenceToKana(
  sentence: string,
  extraMappings?: Record<string, string>,
): string {
  const segs = annotateJapaneseSentence(sentence, extraMappings);
  return segs.map((s) => (s.hasKanji && s.reading ? s.reading : s.text)).join('');
}

export function japaneseToPronounceableRomaji(text: string): string {
  const kana = japaneseSentenceToKana(text);
  return kanaToRomaji(kana)
    .replace(/。/g, '. ')
    .replace(/、/g, ', ')
    .replace(/！/g, '! ')
    .replace(/？/g, '? ')
    .trim();
}

/**
 * Extracts a clean spoken Japanese string for a Kanji or Kana CharacterItem
 * so TTS engines pronounce isolated characters cleanly.
 */
export function getSpeakableTextForCharacter(item: {
  char: string;
  category: string;
  kunyomi?: string;
  onyomi?: string;
  romaji?: string;
}): string {
  if (item.category !== 'kanji') {
    return item.char;
  }
  if (item.kunyomi) {
    const match = item.kunyomi.match(/[\u3040-\u309F]+/);
    if (match) return match[0];
  }
  if (item.onyomi) {
    const match = item.onyomi.match(/[\u30A0-\u30FF]+/);
    if (match) return katakanaToHiragana(match[0]);
  }
  return item.char;
}

/**
 * Determines whether a Kanji character is considered "learned" by the user.
 */
export function isKanjiUnlockedForWord(
  wordTerm: string,
  options: {
    levelIndex?: number;
    characterMastery?: Record<string, CharacterMastery>;
    progressiveKanji?: boolean;
  },
): boolean {
  if (options.progressiveKanji === false) {
    return true;
  }

  const kanjiChars = extractKanjiChars(wordTerm);
  if (kanjiChars.length === 0) return true;

  const masteryMap = options.characterMastery ?? {};
  const allPracticedInStudio = kanjiChars.every((kChar) => {
    const found = KANJI_N5_LIST.find((item) => item.char === kChar);
    if (!found) return false;
    return (masteryMap[found.id]?.score ?? 0) >= 20;
  });

  if (allPracticedInStudio) {
    return true;
  }

  const lvl = options.levelIndex ?? 1;
  if (lvl <= 2) {
    return false;
  }

  return true;
}

export function getProgressiveWordTerm(
  word: VocabWord,
  options: {
    levelIndex?: number;
    characterMastery?: Record<string, CharacterMastery>;
    progressiveKanji?: boolean;
  },
): {displayTerm: string; isKanaReplaced: boolean} {
  if (!containsKanji(word.term) || !word.reading) {
    return {displayTerm: word.term, isKanaReplaced: false};
  }
  const unlocked = isKanjiUnlockedForWord(word.term, options);
  if (unlocked) {
    return {displayTerm: word.term, isKanaReplaced: false};
  }
  return {displayTerm: word.reading, isKanaReplaced: true};
}

export function getProgressiveToken(
  token: string,
  word: VocabWord,
  options: {
    levelIndex?: number;
    characterMastery?: Record<string, CharacterMastery>;
    progressiveKanji?: boolean;
  },
): string {
  if (options.progressiveKanji === false || !containsKanji(token)) {
    return token;
  }
  if (isKanjiUnlockedForWord(token, options)) {
    return token;
  }
  if (token === word.term && word.reading) {
    return word.reading;
  }
  return TOKEN_KANA_DICTIONARY[token] ?? token;
}

export function getProgressiveSentence(
  tokens: string[],
  fallbackSentence: string,
  word: VocabWord,
  options: {
    levelIndex?: number;
    characterMastery?: Record<string, CharacterMastery>;
    progressiveKanji?: boolean;
  },
): {sentence: string; tokens: string[]} {
  if (options.progressiveKanji === false) {
    return {sentence: fallbackSentence, tokens};
  }
  const resolvedTokens = tokens.map((t) =>
    getProgressiveToken(t, word, options),
  );
  return {
    sentence: resolvedTokens.join(''),
    tokens: resolvedTokens,
  };
}

// Complete Hiragana & Katakana virtual keyboard rows
export const HIRAGANA_KEYBOARD_ROWS: {label: string; chars: string[]}[] = [
  {label: 'Voyelles', chars: ['あ', 'い', 'う', 'え', 'お']},
  {label: 'K / G', chars: ['か', 'き', 'く', 'け', 'こ', 'が', 'ぎ', 'ぐ', 'げ', 'ご']},
  {label: 'S / Z', chars: ['さ', 'し', 'す', 'せ', 'そ', 'ざ', 'じ', 'ず', 'ぜ', 'ぞ']},
  {label: 'T / D', chars: ['た', 'ち', 'つ', 'て', 'と', 'だ', 'ぢ', 'づ', 'で', 'ど']},
  {label: 'N', chars: ['な', 'に', 'ぬ', 'ね', 'の', 'ん']},
  {label: 'H / B / P', chars: ['は', 'ひ', 'ふ', 'へ', 'ほ', 'ば', 'び', 'ぶ', 'べ', 'ぼ', 'ぱ', 'ぴ', 'ぷ', 'ぺ', 'ぽ']},
  {label: 'M / Y', chars: ['ま', 'み', 'む', 'め', 'も', 'や', 'ゆ', 'よ']},
  {label: 'R / W', chars: ['ら', 'り', 'る', 'れ', 'ろ', 'わ', 'を']},
  {label: 'Petits kana', chars: ['っ', 'ゃ', 'ゅ', 'ょ', 'ー']},
];

export const KATAKANA_KEYBOARD_ROWS: {label: string; chars: string[]}[] = [
  {label: 'Voyelles', chars: ['ア', 'イ', 'ウ', 'エ', 'オ']},
  {label: 'K / G', chars: ['カ', 'キ', 'ク', 'ケ', 'コ', 'ガ', 'ギ', 'グ', 'ゲ', 'ゴ']},
  {label: 'S / Z', chars: ['サ', 'シ', 'ス', 'セ', 'ソ', 'ザ', 'ジ', 'ズ', 'ゼ', 'ゾ']},
  {label: 'T / D', chars: ['タ', 'チ', 'ツ', 'テ', 'ト', 'ダ', 'ヂ', 'ヅ', 'デ', 'ド']},
  {label: 'N', chars: ['ナ', 'ニ', 'ヌ', 'ネ', 'ノ', 'ン']},
  {label: 'H / B / P', chars: ['ハ', 'ヒ', 'フ', 'ヘ', 'ホ', 'バ', 'ビ', 'ブ', 'ベ', 'ボ', 'パ', 'ピ', 'プ', 'ペ', 'ポ']},
  {label: 'M / Y', chars: ['マ', 'ミ', 'ム', 'メ', 'モ', 'ヤ', 'ユ', 'ヨ']},
  {label: 'R / W', chars: ['ラ', 'リ', 'ル', 'レ', 'ロ', 'ワ', 'ヲ']},
  {label: 'Petits kana', chars: ['ッ', 'ャ', 'ュ', 'ョ', 'ー']},
];
