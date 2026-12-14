import {
  EXTRA_DICTIONARY_ENTRIES,
  OfflineDictionaryEntry,
} from '../data/extraDictionary';
import {getStarterLists} from '../data/starterLists';
import {VocabList} from '../types/vocab';
import {normalizeText} from './exerciseEngine';
import {containsJapaneseScript, containsKanji, kanaToRomaji} from './japaneseScript';
import {finalizeHiraganaInput} from './romajiToHiragana';

export type TranslationDirection = 'fr-ja' | 'ja-fr';
export type DictionaryDirection = 'auto' | 'fr-ja' | 'ja-fr';

export interface DictionarySearchItem {
  id: string;
  term: string;
  reading: string;
  romaji: string;
  translation: string;
  category: string;
  sourceLabel: string;
  inUserLists: boolean;
  exampleSentence?: string;
  exampleTranslation?: string;
}

export interface OnlineTranslationResult {
  sourceText: string;
  translatedText: string;
  direction: TranslationDirection;
  reading?: string;
  romaji?: string;
  sourceRomaji?: string;
  alternatives: string[];
  dictionaryGroups: {
    pos: string;
    terms: string[];
  }[];
  provider: 'server' | 'google' | 'mymemory';
}

export interface TranslationHistoryItem {
  id: string;
  sourceText: string;
  translatedText: string;
  direction: TranslationDirection;
  reading?: string;
  romaji?: string;
  createdAt: number;
}

const HISTORY_STORAGE_KEY = 'lexiparcours_translation_history_v1';
const MAX_HISTORY_ITEMS = 25;

/**
 * Converts a Hepburn romaji transliteration (with macrons like ō, ū, ā) into readable Hiragana.
 */
export function romajiTranslitToHiragana(romaji: string): string {
  if (!romaji.trim()) return '';
  const expanded = romaji
    .toLowerCase()
    .replace(/ō/g, 'ou')
    .replace(/ū/g, 'uu')
    .replace(/ā/g, 'aa')
    .replace(/ī/g, 'ii')
    .replace(/ē/g, 'ei')
    .replace(/n'([aiueoy])/g, "n'$1")
    .replace(/[,]/g, '、')
    .replace(/[.]/g, '。')
    .replace(/[?]/g, '？')
    .replace(/[!]/g, '！');
  return finalizeHiraganaInput(expanded).replace(/\s+/g, ' ').trim();
}

export function detectTextDirection(text: string): TranslationDirection {
  return containsJapaneseScript(text) ? 'ja-fr' : 'fr-ja';
}

/**
 * Builds a deduplicated offline dictionary combining all user lists, starter lists,
 * and the curated everyday dictionary.
 */
export function buildLocalDictionary(lists: VocabList[]): DictionarySearchItem[] {
  const seenKeys = new Set<string>();
  const items: DictionarySearchItem[] = [];

  // 1. User's own lists first (highest priority, marked as already in user lists)
  for (const list of lists) {
    if (list.isGroup) continue;
    for (const w of list.words) {
      const key = `${w.term.trim().toLowerCase()}|${normalizeText(w.translation)}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      const reading = w.reading?.trim() || (containsJapaneseScript(w.term) ? w.term.trim() : '');
      const romaji = w.romaji?.trim() || (reading ? kanaToRomaji(reading) : '');
      items.push({
        id: `user-${list.id}-${w.id}`,
        term: w.term.trim(),
        reading,
        romaji,
        translation: w.translation.trim(),
        category: w.category?.trim() || 'Vocabulaire',
        sourceLabel: list.name,
        inUserLists: true,
        exampleSentence: w.exampleSentence,
        exampleTranslation: w.exampleTranslation,
      });
    }
  }

  // 2. Starter lists (in case the user deleted or modified some)
  for (const starter of getStarterLists()) {
    for (const w of starter.words) {
      const key = `${w.term.trim().toLowerCase()}|${normalizeText(w.translation)}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      const reading = w.reading?.trim() || w.term.trim();
      const romaji = w.romaji?.trim() || kanaToRomaji(reading);
      items.push({
        id: `starter-${starter.id}-${w.id}`,
        term: w.term.trim(),
        reading,
        romaji,
        translation: w.translation.trim(),
        category: w.category?.trim() || 'JLPT N5',
        sourceLabel: 'Dictionnaire intégré',
        inUserLists: false,
        exampleSentence: w.exampleSentence,
        exampleTranslation: w.exampleTranslation,
      });
    }
  }

  // 3. Curated extra everyday French-Japanese entries
  EXTRA_DICTIONARY_ENTRIES.forEach((entry: OfflineDictionaryEntry, idx) => {
    const key = `${entry.term.trim().toLowerCase()}|${normalizeText(entry.translation)}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    items.push({
      id: `extra-${idx}-${entry.term}`,
      term: entry.term,
      reading: entry.reading,
      romaji: entry.romaji,
      translation: entry.translation,
      category: entry.category,
      sourceLabel: 'Dictionnaire intégré',
      inUserLists: false,
      exampleSentence: entry.exampleSentence,
      exampleTranslation: entry.exampleTranslation,
    });
  });

  return items;
}

/**
 * Searches the local dictionary with smart ranking (exact matches first, then startsWith, then substring)
 * across French, Japanese Kanji/Kana, Hiragana reading, and Romaji.
 */
export function searchLocalDictionary(
  entries: DictionarySearchItem[],
  query: string,
  direction: DictionaryDirection,
  limit = 60,
): DictionarySearchItem[] {
  const raw = query.trim();
  if (!raw) return entries.slice(0, limit);

  const normQuery = normalizeText(raw);
  const rawLower = raw.toLowerCase();
  const effectiveDir: DictionaryDirection =
    direction === 'auto' ? (containsJapaneseScript(raw) ? 'ja-fr' : 'fr-ja') : direction;

  const scored: {item: DictionarySearchItem; score: number}[] = [];

  for (const item of entries) {
    const normFr = normalizeText(item.translation);
    const termLower = item.term.toLowerCase();
    const readingLower = item.reading.toLowerCase();
    const normRomaji = normalizeText(item.romaji);
    let score = 0;

    // French matching
    if (effectiveDir === 'fr-ja' || direction === 'auto') {
      const frParts = normFr.split(/[,;/()]+/).map((p) => p.trim()).filter(Boolean);
      if (normFr === normQuery || frParts.includes(normQuery)) {
        score = Math.max(score, 100);
      } else if (frParts.some((p) => p.startsWith(normQuery)) || normFr.startsWith(normQuery)) {
        score = Math.max(score, 75);
      } else if (normQuery.length >= 2 && normFr.includes(normQuery)) {
        score = Math.max(score, 45);
      }
    }

    // Japanese / Reading / Romaji matching
    if (effectiveDir === 'ja-fr' || direction === 'auto' || !containsJapaneseScript(raw)) {
      if (termLower === rawLower || readingLower === rawLower) {
        score = Math.max(score, 100);
      } else if (normRomaji && normRomaji === normQuery) {
        score = Math.max(score, 95);
      } else if (
        termLower.startsWith(rawLower) ||
        readingLower.startsWith(rawLower) ||
        (normRomaji && normRomaji.startsWith(normQuery))
      ) {
        score = Math.max(score, 70);
      } else if (
        termLower.includes(rawLower) ||
        readingLower.includes(rawLower) ||
        (normQuery.length >= 2 && normRomaji && normRomaji.includes(normQuery))
      ) {
        score = Math.max(score, 40);
      }
    }

    if (score > 0) {
      // Slightly prefer entries already in user lists on ties
      scored.push({item, score: score + (item.inUserLists ? 2 : 0)});
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}

interface GoogleTranslateDjResponse {
  sentences?: Array<{
    trans?: string;
    orig?: string;
    translit?: string;
    src_translit?: string;
  }>;
  dict?: Array<{
    pos?: string;
    terms?: string[];
  }>;
  alternative_translations?: Array<{
    alternative?: Array<{
      word_postproc?: string;
    }>;
  }>;
}

function parseGoogleDjResponse(
  data: GoogleTranslateDjResponse,
  sourceText: string,
  direction: TranslationDirection,
  provider: 'server' | 'google',
): OnlineTranslationResult | null {
  const sentences = Array.isArray(data.sentences) ? data.sentences : [];
  const translatedText = sentences
    .map((s) => s.trans || '')
    .join('')
    .trim();
  if (!translatedText) return null;

  const translit = sentences
    .map((s) => s.translit || '')
    .filter(Boolean)
    .join(' ')
    .trim();
  const srcTranslit = sentences
    .map((s) => s.src_translit || '')
    .filter(Boolean)
    .join(' ')
    .trim();

  const alternativesSet = new Set<string>();
  const altGroups = Array.isArray(data.alternative_translations)
    ? data.alternative_translations
    : [];
  if (altGroups.length === 1) {
    for (const alt of altGroups[0].alternative ?? []) {
      const candidate = (alt.word_postproc || '').trim();
      if (candidate && candidate !== translatedText) {
        alternativesSet.add(candidate);
      }
    }
  }

  const dictionaryGroups: {pos: string; terms: string[]}[] = [];
  if (Array.isArray(data.dict)) {
    for (const grp of data.dict) {
      if (grp.pos && Array.isArray(grp.terms) && grp.terms.length > 0) {
        dictionaryGroups.push({
          pos: grp.pos,
          terms: grp.terms.slice(0, 8),
        });
      }
    }
  }

  const targetRomaji =
    direction === 'fr-ja'
      ? translit || (containsJapaneseScript(translatedText) ? kanaToRomaji(translatedText) : '')
      : '';
  const targetReading =
    direction === 'fr-ja' && targetRomaji && containsKanji(translatedText)
      ? romajiTranslitToHiragana(targetRomaji)
      : direction === 'ja-fr' && srcTranslit && containsKanji(sourceText)
        ? romajiTranslitToHiragana(srcTranslit)
        : undefined;

  return {
    sourceText,
    translatedText,
    direction,
    romaji: direction === 'fr-ja' ? targetRomaji || undefined : undefined,
    sourceRomaji: direction === 'ja-fr' ? srcTranslit || undefined : undefined,
    reading: targetReading || undefined,
    alternatives: Array.from(alternativesSet).slice(0, 6),
    dictionaryGroups,
    provider,
  };
}

/**
 * Translates any word or sentence between French and Japanese.
 * Uses direct CORS-enabled Google Translate API (works on Web, Electron .exe, and Android .apk),
 * with automatic fallback to backend /api/translate (Web) and MyMemory API.
 */
export async function translateFrenchJapanese(
  rawText: string,
  direction: TranslationDirection,
): Promise<OnlineTranslationResult> {
  const text = rawText.trim();
  if (!text) {
    throw new Error('Veuillez saisir un mot ou une phrase à traduire.');
  }

  const sl = direction === 'fr-ja' ? 'fr' : 'ja';
  const tl = direction === 'fr-ja' ? 'ja' : 'fr';

  // 1. Try direct Google Translate JSON endpoint (CORS: *, fastest, works on Electron & Android APK too)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&hl=fr&dj=1&dt=t&dt=rm&dt=bd&dt=at&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, {signal: controller.signal});
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as GoogleTranslateDjResponse;
      const parsed = parseGoogleDjResponse(json, text, direction, 'google');
      if (parsed) return parsed;
    }
  } catch {
    // Fallback to server proxy or MyMemory
  }

  // 2. Try local Express backend proxy (available on Web deployment)
  if (typeof window !== 'undefined' && /^https?:$/i.test(window.location.protocol)) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(
        `/api/translate?sl=${sl}&tl=${tl}&q=${encodeURIComponent(text)}`,
        {signal: controller.signal},
      );
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as GoogleTranslateDjResponse;
        const parsed = parseGoogleDjResponse(json, text, direction, 'server');
        if (parsed) return parsed;
      }
    } catch {
      // Fallback to MyMemory
    }
  }

  // 3. Fallback to MyMemory public translation API (CORS: *)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${sl}|${tl}`,
      {signal: controller.signal},
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as {
        responseData?: {translatedText?: string};
        matches?: Array<{translation?: string}>;
      };
      const translatedText = json.responseData?.translatedText?.trim() || '';
      if (translatedText) {
        const alts = new Set<string>();
        for (const m of json.matches ?? []) {
          const t = m.translation?.trim();
          if (t && t !== translatedText) alts.add(t);
        }
        const romaji =
          direction === 'fr-ja' && containsJapaneseScript(translatedText)
            ? kanaToRomaji(translatedText)
            : undefined;
        return {
          sourceText: text,
          translatedText,
          direction,
          romaji,
          alternatives: Array.from(alts).slice(0, 5),
          dictionaryGroups: [],
          provider: 'mymemory',
        };
      }
    }
  } catch {
    // All online providers failed
  }

  throw new Error(
    'Connexion Internet requise pour la traduction en ligne. Vérifiez votre réseau et réessayez.',
  );
}

export function loadTranslationHistory(): TranslationHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY_ITEMS) : [];
  } catch {
    return [];
  }
}

export function saveTranslationHistory(items: TranslationHistoryItem[]): void {
  try {
    localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)),
    );
  } catch {
    // Ignore quota errors
  }
}
