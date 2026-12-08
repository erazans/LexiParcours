// Live Romaji -> Hiragana conversion utility for workbook & exercise inputs

const ROMAJI_TRIPLETS: Record<string, string> = {
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ',
  sya: 'しゃ', syu: 'しゅ', syo: 'しょ',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ',
  tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ',
  cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ',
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
  dzu: 'づ', dzi: 'ぢ',
};

const ROMAJI_PAIRS: Record<string, string> = {
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
  ta: 'た', ti: 'ち', tu: 'つ', te: 'て', to: 'と',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', hu: 'ふ', he: 'へ', ho: 'ほ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wi: 'ゐ', we: 'ゑ', wo: 'を',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  za: 'ざ', zi: 'じ', ji: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ',
  nn: 'ん', "n'": 'ん',
};

const ROMAJI_VOWELS: Record<string, string> = {
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
};

const VOWEL_SET = new Set(['a', 'i', 'u', 'e', 'o']);
const SOKUON_CONSONANTS = new Set(['k', 's', 't', 'p', 'c', 'g', 'z', 'j', 'd', 'b', 'r', 'h', 'f', 'm']);

/**
 * Converts completed romaji syllables into Hiragana while leaving trailing
 * incomplete consonants intact so the user can type naturally in real time.
 */
export function convertRomajiInputToHiragana(input: string): string {
  if (!input) return input;

  let result = '';
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];
    const lower = ch.toLowerCase();

    // Pass through non-ASCII characters (already kana/kanji/punctuation)
    if (!/[a-z'-]/i.test(ch)) {
      if (ch === '.') {
        result += '。';
      } else if (ch === ',') {
        result += '、';
      } else {
        result += ch;
      }
      i++;
      continue;
    }

    if (ch === '-') {
      result += 'ー';
      i++;
      continue;
    }

    const rem = input.slice(i).toLowerCase();

    // 1. Check 4-letter double consonant + triplet (e.g., kkyo -> っきょ, ssha -> っしゃ, tcha -> っちゃ)
    if (rem.length >= 4) {
      const c1 = rem[0];
      const c2 = rem[1];
      const tri = rem.slice(1, 4);
      if ((c1 === c2 || (c1 === 't' && c2 === 'c')) && SOKUON_CONSONANTS.has(c1) && ROMAJI_TRIPLETS[tri]) {
        result += 'っ' + ROMAJI_TRIPLETS[tri];
        i += 4;
        continue;
      }
    }

    // 2. Check 3-letter double consonant + pair (e.g., kka -> っか, tte -> って, sshi -> っし)
    if (rem.length >= 3) {
      const c1 = rem[0];
      const c2 = rem[1];
      if ((c1 === c2 || (c1 === 't' && c2 === 'c')) && SOKUON_CONSONANTS.has(c1)) {
        const triAfter = rem.slice(1, 4);
        if (rem.length >= 4 && ROMAJI_TRIPLETS[triAfter]) {
          result += 'っ' + ROMAJI_TRIPLETS[triAfter];
          i += 4;
          continue;
        }
        const pairAfter = rem.slice(1, 3);
        if (ROMAJI_PAIRS[pairAfter]) {
          result += 'っ' + ROMAJI_PAIRS[pairAfter];
          i += 3;
          continue;
        }
      }
    }

    // 3. Check 3-letter triplets (kya, shi, chi, tsu, etc.)
    if (rem.length >= 3) {
      const tri = rem.slice(0, 3);
      if (ROMAJI_TRIPLETS[tri]) {
        result += ROMAJI_TRIPLETS[tri];
        i += 3;
        continue;
      }
    }

    // 4. Check 'n' followed by 'n', "'", space (disambiguates standalone n from na/ni/nu/ne/no/ny), or any non-vowel/non-y char
    if (lower === 'n' && rem.length >= 2) {
      const next = rem[1];
      if (next === 'n' || next === "'" || next === ' ' || next === '\u3000') {
        result += 'ん';
        i += 2;
        continue;
      }
      if (!VOWEL_SET.has(next) && next !== 'y') {
        result += 'ん';
        i += 1;
        continue;
      }
    }

    // 5. Check 2-letter pairs (ka, sa, ta, na, ha, ma, ya, ra, wa, etc.)
    if (rem.length >= 2) {
      const pair = rem.slice(0, 2);
      if (ROMAJI_PAIRS[pair]) {
        result += ROMAJI_PAIRS[pair];
        i += 2;
        continue;
      }
    }

    // 6. Check single vowels (a, i, u, e, o)
    if (ROMAJI_VOWELS[lower]) {
      result += ROMAJI_VOWELS[lower];
      i += 1;
      continue;
    }

    // Otherwise leave the incomplete romaji character as-is so the user can finish typing the syllable
    result += ch;
    i++;
  }

  return result;
}

/**
 * Finalizes trailing standalone 'n' into 'ん' when leaving or validating an input.
 */
export function finalizeHiraganaInput(input: string): string {
  const converted = convertRomajiInputToHiragana(input);
  if (converted.endsWith('n') || converted.endsWith('N')) {
    return converted.slice(0, -1) + 'ん';
  }
  return converted;
}
