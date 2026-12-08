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

    // Explicit 'nn', "n'", or 'n ' / 'n　' (space disambiguates standalone n from na/ni/nu/ne/no/ny) -> ん / ン
    if (
      rest.startsWith('nn') ||
      rest.startsWith("n'") ||
      rest.startsWith('n ') ||
      rest.startsWith('n\u3000')
    ) {
      result += toTarget('ん');
      i += 2;
      continue;
    }

    // Single 'n' followed by any character that cannot form na/ni/nu/ne/no/nya/nyu/nyo -> ん / ン
    if (
      rest[0] === 'n' &&
      rest.length >= 2 &&
      !/[aiueony']/.test(rest[1])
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
 * Finalizes trailing 'n' into 'ん'/'ン' when submitting or leaving an input.
 */
export function finalizeKanaInput(
  input: string,
  targetScript: 'hiragana' | 'katakana',
): string {
  const converted = convertRomajiInputToKana(input, targetScript);
  if (converted.endsWith('n') || converted.endsWith('N')) {
    return (
      converted.slice(0, -1) + (targetScript === 'katakana' ? 'ン' : 'ん')
    );
  }
  return converted;
}

// Comprehensive vocabulary kanji -> kana dictionary for progressive replacement & sentence furigana
export const TOKEN_KANA_DICTIONARY: Record<string, string> = {
  私: 'わたし',
  私たち: 'わたしたち',
  私達: 'わたしたち',
  貴方: 'あなた',
  あの人: 'あのひと',
  あの方: 'あのかた',
  皆さん: 'みなさん',
  教師: 'きょうし',
  会社員: 'かいしゃいん',
  社員: 'しゃいん',
  銀行員: 'ぎんこういん',
  医者: 'いしゃ',
  研究者: 'けんきゅうしゃ',
  病院: 'びょういん',
  電気: 'でんき',
  誰: 'だれ',
  何歳: 'なんさい',
  中国: 'ちゅうごく',
  韓国: 'かんこく',
  英語: 'えいご',
  辞書: 'じしょ',
  雑誌: 'ざっし',
  新聞: 'しんぶん',
  手帳: 'てちょう',
  名刺: 'めいし',
  鉛筆: 'えんぴつ',
  鍵: 'かぎ',
  時計: 'とけい',
  傘: 'かさ',
  鞄: 'かばん',
  自動車: 'じどうしゃ',
  机: 'つくえ',
  椅子: 'いす',
  教室: 'きょうしつ',
  食堂: 'しょくどう',
  事務所: 'じむしょ',
  会議室: 'かいぎしつ',
  受付: 'うけつけ',
  お手洗い: 'おてあらい',
  階段: 'かいだん',
  お国: 'おくに',
  国: 'くに',
  靴: 'くつ',
  煙草: 'たばこ',
  売り場: 'うりば',
  売場: 'うりば',
  地下: 'ちか',
  何階: 'なんがい',
  銀行: 'ぎんこう',
  郵便局: 'ゆうびんきょく',
  図書館: 'としょかん',
  美術館: 'びじゅつかん',
  何時: 'なんじ',
  何分: 'なんぷん',
  午前: 'ごぜん',
  午後: 'ごご',
  晩: 'ばん',
  一昨日: 'おととい',
  昨日: 'きのう',
  明後日: 'あさって',
  今朝: 'けさ',
  今晩: 'こんばん',
  毎朝: 'まいあさ',
  毎晩: 'まいばん',
  休み: 'やすみ',
  昼休み: 'ひるやすみ',
  何曜日: 'なんようび',
  起きます: 'おきます',
  寝ます: 'ねます',
  終わります: 'おわります',
  働きます: 'はたらきます',
  勉強します: 'べんきょうします',
  休みます: 'やすみます',
  船: 'ふね',
  地下鉄: 'ちかてつ',
  歩いて: 'あるいて',
  彼: 'かれ',
  彼女: 'かのじょ',
  一人で: 'ひとりで',
  何月: 'なんがつ',
  一日: 'ついたち',
  二日: 'ふつか',
  三日: 'みっか',
  四日: 'よっか',
  五日: 'いつか',
  六日: 'むいか',
  七日: 'なのか',
  八日: 'ようか',
  九日: 'ここのか',
  十日: 'とおか',
  十四日: 'じゅうよっか',
  二十日: 'はつか',
  二十四日: 'にじゅうよっか',
  何日: 'なんにち',
  誕生日: 'たんじょうび',
  先週: 'せんしゅう',
  今週: 'こんしゅう',
  来週: 'らいしゅう',
  先月: 'せんげつ',
  今月: 'こんげつ',
  来月: 'らいげつ',
  去年: 'きょねん',
  今年: 'ことし',
  来年: 'らいねん',
  帰ります: 'かえります',
  吸います: 'すいます',
  見ます: 'みます',
  撮ります: 'とります',
  ご飯: 'ごはん',
  御飯: 'ごはん',
  朝ご飯: 'あさごはん',
  朝御飯: 'あさごはん',
  昼ご飯: 'ひるごはん',
  昼御飯: 'ひるごはん',
  晩ご飯: 'ばんごはん',
  晩御飯: 'ばんごはん',
  卵: 'たまご',
  玉子: 'たまご',
  肉: 'にく',
  魚: 'さかな',
  野菜: 'やさい',
  果物: 'くだもの',
  紅茶: 'こうちゃ',
  牛乳: 'ぎゅうにゅう',
  お酒: 'おさけ',
  映画: 'えいが',
  手紙: 'てがみ',
  写真: 'しゃしん',
  店: 'みせ',
  庭: 'にわ',
  宿題: 'しゅくだい',
  野球: 'やきゅう',
  一緒に: 'いっしょに',
  時々: 'ときどき',
  分かりました: 'わかりました',
  分かります: 'わかります',
  切ります: 'きります',
  送ります: 'おくります',
  貸します: 'かします',
  借ります: 'かります',
  教えます: 'おしえます',
  習います: 'ならいます',
  掛けます: 'かけます',
  箸: 'はし',
  鋏: 'はさみ',
  消しゴム: 'けしごむ',
  紙: 'かみ',
  荷物: 'にもつ',
  父: 'ちち',
  母: 'はは',
  お父さん: 'おとうさん',
  お母さん: 'おかあさん',
  綺麗: 'きれい',
  賑やか: 'にぎやか',
  有名: 'ゆうめい',
  親切: 'しんせつ',
  元気: 'げんき',
  暇: 'ひま',
  便利: 'べんり',
  素敵: 'すてき',
  良い: 'いい',
  悪い: 'わるい',
  暑い: 'あつい',
  熱い: 'あつい',
  寒い: 'さむい',
  冷たい: 'つめたい',
  難しい: 'むずかしい',
  易しい: 'やさしい',
  優しい: 'やさしい',
  低い: 'ひくい',
  面白い: 'おもしろい',
  美味しい: 'おいしい',
  忙しい: 'いそがしい',
  楽しい: 'たのしい',
  桜: 'さくら',
  町: 'まち',
  街: 'まち',
  食べ物: 'たべもの',
  所: 'ところ',
  寮: 'りょう',
  生活: 'せいかつ',
  お仕事: 'おしごと',
  好き: 'すき',
  嫌い: 'きらい',
  上手: 'じょうず',
  下手: 'へた',
  料理: 'りょうり',
  飲み物: 'のみもの',
  音楽: 'おんがく',
  歌: 'うた',
  歌舞伎: 'かぶき',
  絵: 'え',
  字: 'じ',
  細かいお金: 'こまかいおかね',
  用事: 'ようじ',
  約束: 'やくそく',
  ご主人: 'ごしゅじん',
  夫: 'おっと',
  主人: 'しゅじん',
  奥さん: 'おくさん',
  妻: 'つま',
  家内: 'かない',
  子ども: 'こども',
  大体: 'だいたい',
  沢山: 'たくさん',
  少し: 'すこし',
  全然: 'ぜんぜん',
  早く: 'はやく',
  速く: 'はやく',
  色々: 'いろいろ',
  男の人: 'おとこのひと',
  男の子: 'おとこのこ',
  女の人: 'おんなのひと',
  女の子: 'おんなのこ',
  犬: 'いぬ',
  猫: 'ねこ',
  物: 'もの',
  電池: 'でんち',
  箱: 'はこ',
  冷蔵庫: 'れいぞうこ',
  棚: 'たな',
  窓: 'まど',
  公園: 'こうえん',
  喫茶店: 'きっさてん',
  本屋: 'ほんや',
  乗り場: 'のりば',
  乗場: 'のりば',
  県: 'けん',
  上: 'うえ',
  下: 'した',
  前: 'まえ',
  後ろ: 'うしろ',
  中: 'なか',
  外: 'そと',
  隣: 'となり',
  近く: 'ちかく',
  間: 'あいだ',
  一番: 'いちばん',
  段目: 'だんめ',
  掛かります: 'かかります',
  一つ: 'ひとつ',
  二つ: 'ふたつ',
  三つ: 'みっつ',
  四つ: 'よっつ',
  五つ: 'いつつ',
  六つ: 'むっつ',
  七つ: 'ななつ',
  八つ: 'やっつ',
  九つ: 'ここのつ',
  幾つ: 'いくつ',
  林檎: 'りんご',
  蜜柑: 'みかん',
  切手: 'きって',
  葉書: 'はがき',
  封筒: 'ふうとう',
  速達: 'そくたつ',
  書留: 'かきとめ',
  船便: 'ふなびん',
  両親: 'りょうしん',
  兄弟: 'きょうだい',
  兄: 'あに',
  お兄さん: 'おにいさん',
  姉: 'あね',
  お姉さん: 'おねえさん',
  弟: 'おとうと',
  弟さん: 'おとうとさん',
  妹: 'いもうと',
  妹さん: 'いもうとさん',
  外国: 'がいこく',
  週間: 'しゅうかん',
  ヶ月: 'かげつ',
  か月: 'かげつ',
  箇月: 'かげつ',
  カ月: 'かげつ',
  全部で: 'ぜんぶで',
  皆: 'みんな',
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

// Homophones, alternate Kanji, Arabic numerals & loanword abbreviations often emitted by ja-JP Speech-to-Text
const SPEECH_EXTRA_MAPPINGS: Record<string, string> = {
  // Arabic numeral dates & counters
  '24日': 'にじゅうよっか',
  '20日': 'はつか',
  '14日': 'じゅうよっか',
  '10日': 'とおか',
  '9日': 'ここのか',
  '8日': 'ようか',
  '7日': 'なのか',
  '6日': 'むいか',
  '5日': 'いつか',
  '4日': 'よっか',
  '3日': 'みっか',
  '2日': 'ふつか',
  '1日': 'ついたち',
  '1人で': 'ひとりで',
  '1人': 'ひとり',
  '2人': 'ふたり',
  '1つ': 'ひとつ',
  '2つ': 'ふたつ',
  '3つ': 'みっつ',
  '4つ': 'よっつ',
  '5つ': 'いつつ',
  '6つ': 'むっつ',
  '7つ': 'ななつ',
  '8つ': 'やっつ',
  '9つ': 'ここのつ',
  '1番': 'いちばん',
  '10000': 'まん',
  '1万': 'まん',
  '1000': 'せん',
  '100': 'ひゃく',
  // Homophones & alternate Kanji STT frequently chooses
  橋: 'はし',
  端: 'はし',
  飴: 'あめ',
  髪: 'かみ',
  神: 'かみ',
  鼻: 'はな',
  厚い: 'あつい',
  聴きます: 'ききます',
  効きます: 'ききます',
  取ります: 'とります',
  観ます: 'みます',
  描きます: 'かきます',
  合います: 'あいます',
  解ります: 'わかります',
  判ります: 'わかります',
  解りました: 'わかりました',
  判りました: 'わかりました',
  返ります: 'かえります',
  変ります: 'かえります',
  着ります: 'きります',
  贈ります: 'おくります',
  上げます: 'あげます',
  挙げます: 'あげます',
  貰います: 'もらいます',
  居ます: 'います',
  有ります: 'あります',
  在ります: 'あります',
  良いですね: 'いいですね',
  良く: 'よく',
  何時も: 'いつも',
  此処: 'ここ',
  其処: 'そこ',
  何処: 'どこ',
  如何: 'どう',
  余り: 'あまり',
  処: 'ところ',
  珈琲: 'こーひー',
  米国: 'あめりか',
  英国: 'いぎりす',
  唄: 'うた',
  柄: 'え',
  次: 'じ',
  気: 'き',
  者: 'もの',
  内: 'うち',
  歳: 'さい',
  才: 'さい',
  階: 'かい',
  回: 'かい',
  円: 'えん',
  百: 'ひゃく',
  千: 'せん',
  万: 'まん',
  半: 'はん',
  台: 'だい',
  大: 'だい',
  代: 'だい',
  枚: 'まい',
  屋: 'や',
  券: 'けん',
  剣: 'けん',
  位: 'ぐらい',
  丈: 'だけ',
  御主人: 'ごしゅじん',
  端書: 'はがき',
};

// Multi-reading Kanji / digits where STT may output a Kanji that maps to more than one valid reading
const SPEECH_MULTI_READINGS: Record<string, string[]> = {
  人: ['ひと', 'じん', 'にん'],
  家: ['いえ', 'うち'],
  何: ['なに', 'なん'],
  何時: ['なんじ', 'いつ'],
  十: ['とお', 'じゅう'],
  '10': ['とお', 'じゅう'],
  三: ['さん', 'みっつ'],
  '3': ['さん'],
  四: ['よん', 'し'],
  '4': ['よん', 'し'],
  七: ['なな', 'しち'],
  '7': ['なな', 'しち'],
  九: ['きゅう', 'く'],
  '9': ['きゅう', 'く'],
  一: ['いち', 'ひとつ'],
  '1': ['いち', 'ひとつ'],
  二: ['に', 'ふたつ'],
  '2': ['に', 'ふたつ'],
  五: ['ご', 'いつつ'],
  '5': ['ご'],
  六: ['ろく', 'むっつ'],
  '6': ['ろく'],
  八: ['はち', 'やっつ'],
  '8': ['はち'],
  良い: ['いい', 'よい'],
  皆: ['みんな', 'みな'],
  明日: ['あした', 'あす'],
  日: ['にち', 'ひ'],
  月: ['がつ', 'つき'],
  時: ['じ', 'とき'],
  分: ['ふん', 'ぷん', 'ぶん'],
  階: ['かい', 'がい'],
  年: ['ねん', 'とし'],
  後: ['うしろ', 'あと'],
  位: ['ぐらい', 'くらい'],
  私: ['わたし', 'わたくし'],
  お国: ['おくに', 'くに'],
  お酒: ['おさけ', 'さけ'],
  お金: ['おかね', 'かね'],
  お仕事: ['おしごと', 'しごと'],
};

// Build multi-reading single-kanji fallback from KANJI_N5_LIST (both kunyomi and onyomi)
const KANJI_N5_ALL_READINGS: Record<string, string[]> = (() => {
  const map: Record<string, string[]> = {};
  for (const item of KANJI_N5_LIST) {
    const readings: string[] = [];
    const addMatches = (raw?: string) => {
      if (!raw) return;
      const parts = raw.split(/[・、,\s/()（）]+/).filter(Boolean);
      for (const p of parts) {
        const clean = katakanaToHiragana(p).replace(/[^ぁ-んー]/g, '');
        if (clean && !readings.includes(clean)) {
          readings.push(clean);
        }
      }
    };
    addMatches(item.kunyomi);
    addMatches(item.onyomi);
    if (readings.length > 0) {
      map[item.char] = readings;
    }
  }
  return map;
})();

const SORTED_SPEECH_KEYS = Array.from(
  new Set([
    ...Object.keys(SPEECH_EXTRA_MAPPINGS),
    ...Object.keys(TOKEN_KANA_DICTIONARY),
  ]),
).sort((a, b) => b.length - a.length);

function convertTextToSpeechHiragana(raw: string): string {
  // NFKC converts full-width ASCII (１２３, ＣＤ) -> half-width AND half-width Katakana -> full-width Katakana
  let src = raw
    .normalize('NFKC')
    .replace(/[’'`´.,!?;:¿¡"()[\]{}—–\-〜~。、！？「」『』\s]/g, '');

  // Handle common English/Latin abbreviations returned by ja-JP STT
  src = src
    .replace(/cd/gi, 'しーでぃー')
    .replace(/tv/gi, 'てれび')
    .replace(/ok/gi, 'おーけー')
    .replace(/pm/gi, 'ごご')
    .replace(/am/gi, 'ごぜん')
    .replace(/¥/g, 'えん');

  let out = '';
  let i = 0;
  while (i < src.length) {
    const rest = src.slice(i);
    let matched = false;
    for (const key of SORTED_SPEECH_KEYS) {
      if (rest.startsWith(key)) {
        out += SPEECH_EXTRA_MAPPINGS[key] ?? TOKEN_KANA_DICTIONARY[key];
        i += key.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    const ch = src[i];
    if (KANJI_REGEX.test(ch) && SINGLE_KANJI_KANA_MAP[ch]) {
      out += SINGLE_KANJI_KANA_MAP[ch];
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }

  // Convert all Katakana to Hiragana and normalize small katakana loanword variations
  return katakanaToHiragana(out)
    .replace(/ヴ/g, 'ぶ')
    .replace(/ゔ/g, 'ぶ')
    .replace(/でぃ/g, 'じ')
    .replace(/てぃ/g, 'ち')
    .replace(/うぃ/g, 'い')
    .replace(/ふぉ/g, 'ほ')
    .replace(/ふぁ/g, 'は')
    .toLowerCase();
}

function foldJapaneseLongVowels(kana: string): string {
  // Fold prolonged sound mark 'ー' and consecutive identical/extended vowels so
  // e.g. こーひー / こおひい / こんぴゅーたー / こんぴゅーた match phonetically.
  let out = kana.replace(/ー/g, '');
  // Convert to romaji and collapse doubled vowels & ou->o, oo->o, uu->u, ei->e, etc.
  const romaji = kanaToRomaji(out)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/ou/g, 'o')
    .replace(/oo/g, 'o')
    .replace(/uu/g, 'u')
    .replace(/aa/g, 'a')
    .replace(/ii/g, 'i')
    .replace(/ee/g, 'e')
    .replace(/dhi/g, 'di')
    .replace(/zi/g, 'ji')
    .replace(/ti/g, 'chi')
    .replace(/tu/g, 'tsu')
    .replace(/si/g, 'shi')
    .replace(/hu/g, 'fu')
    .replace(/wo/g, 'o');
  return romaji;
}

/**
 * Generates normalized phonetic variants (Hiragana + Romaji + multi-reading Kanji expansions)
 * so spoken Japanese transcribed by Android/Chrome STT in Kanji, Katakana, Hiragana, or digits
 * validates accurately against Hiragana/Katakana/Kanji target answers.
 */
export function getJapanesePhoneticVariants(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const nfkcCompact = trimmed
    .normalize('NFKC')
    .replace(/[’'`´.,!?;:¿¡"()[\]{}—–\-〜~。、！？「」『』\s]/g, '');

  const variants = new Set<string>();

  const addKanaAndFolded = (kanaStr: string) => {
    const cleanKana = katakanaToHiragana(kanaStr).toLowerCase().trim();
    if (!cleanKana) return;
    variants.add(cleanKana);
    const noChoon = cleanKana.replace(/ー/g, '');
    if (noChoon) variants.add(noChoon);
    const folded = foldJapaneseLongVowels(cleanKana);
    if (folded) variants.add(folded);
  };

  // 1. Primary dictionary conversion (handles Kanji compounds, Katakana->Hiragana, digits, CD, etc.)
  const primaryKana = convertTextToSpeechHiragana(trimmed);
  addKanaAndFolded(primaryKana);

  // 2. Direct multi-reading expansion if the compact string is a multi-reading Kanji/digit
  if (SPEECH_MULTI_READINGS[nfkcCompact]) {
    for (const r of SPEECH_MULTI_READINGS[nfkcCompact]) {
      addKanaAndFolded(r);
    }
  }

  // 3. Single-kanji N5 all-readings expansion (both kun'yomi & on'yomi)
  if (nfkcCompact.length === 1 && KANJI_N5_ALL_READINGS[nfkcCompact]) {
    for (const r of KANJI_N5_ALL_READINGS[nfkcCompact]) {
      addKanaAndFolded(r);
    }
  }

  // 4. If the input itself is Romaji/Latin (e.g. from acceptedAnswers romaji), fold it too
  if (/^[a-zA-Zāīūēō\s'()-/]+$/.test(trimmed)) {
    const latin = trimmed
      .toLowerCase()
      .replace(/ō/g, 'o')
      .replace(/ū/g, 'u')
      .replace(/ā/g, 'a')
      .replace(/ī/g, 'i')
      .replace(/ē/g, 'e')
      .replace(/[^a-z0-9]/g, '')
      .replace(/ou/g, 'o')
      .replace(/oo/g, 'o')
      .replace(/uu/g, 'u')
      .replace(/aa/g, 'a')
      .replace(/ii/g, 'i')
      .replace(/ee/g, 'e')
      .replace(/dhi/g, 'di')
      .replace(/wo/g, 'o');
    if (latin) variants.add(latin);
  }

  return Array.from(variants);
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
