import {VocabWord} from '../types/vocab';

export interface ContextualSentencePair {
  sentence: string;
  tokens: string[];
  translation: string;
}

interface SentenceCandidate {
  tokens: string[];
  translation: string;
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function cleanFrenchLabel(raw: string): string {
  // Keep the primary meaning concise when a word lists several synonyms or notes
  const first = raw.split(',')[0].trim();
  return first.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim() || raw.trim();
}

const DRINK_TERMS = new Set([
  'コーヒー',
  'ワイン',
  'みず',
  'おちゃ',
  'こうちゃ',
  'ぎゅうにゅう',
  'ミルク',
  'ビール',
  'おさけ',
  'ジュース',
  'コーラ',
]);

const PLACE_TERMS = new Set([
  'だいがく',
  'きょうしつ',
  'がっこう',
  'かいしゃ',
  'ぎんこう',
  'ゆうびんきょく',
  'としょかん',
  'びじゅつかん',
  'びょういん',
  'えき',
  'くうこう',
  'デパート',
  'スーパー',
  'レストラン',
  'きっさてん',
  'ホテル',
  'こうえん',
  'しょくどう',
  'うけつけ',
  'ロビー',
  'トイレ',
  'おてあらい',
  'へや',
  'うち',
  'りょう',
  'うりば',
]);

const READABLE_TERMS = new Set([
  'ほん',
  'じしょ',
  'ざっし',
  'しんぶん',
  'てがみ',
  'はがき',
  'ノート',
  'てちょう',
  'レポート',
]);

const SPORT_TERMS = new Set([
  'テニス',
  'サッカー',
  'やきゅう',
  'スポーツ',
  'ピンポン',
  'ゴルフ',
  '水泳',
  'すいえい',
]);

const LIVING_NATURE_TERMS = new Set([
  'いぬ',
  'ねこ',
  'とり',
  'さかな',
  'ぞう',
  'うま',
  'うさぎ',
]);

const OBJECT_COUNTER_TERMS = new Set([
  'ひとつ',
  'ふたつ',
  'みっつ',
  'よっつ',
  'いつつ',
  'むっつ',
  'ななつ',
  'やっつ',
  'ここのつ',
  'とお',
]);

// Rich, natural JLPT N5 / Minna no Nihongo contextual sentences for specific terms
const EXACT_TERM_SENTENCES: Record<string, SentenceCandidate[]> = {
  // --- Pronoms & Personnes ---
  わたし: [
    {tokens: ['わたし', 'は', 'にほんご', 'を', 'べんきょうします'], translation: 'J’étudie le japonais'},
    {tokens: ['わたし', 'は', 'フランス', 'から', 'きました'], translation: 'Je viens de France'},
    {tokens: ['わたし', 'は', 'がくせい', 'です'], translation: 'Je suis étudiant(e)'},
  ],
  わたしたち: [
    {tokens: ['わたしたち', 'は', 'まいにち', 'べんきょうします'], translation: 'Nous étudions tous les jours'},
    {tokens: ['わたしたち', 'は', 'ともだち', 'です'], translation: 'Nous sommes amis'},
  ],
  あなた: [
    {tokens: ['あなた', 'は', 'がくせい', 'ですか'], translation: 'Êtes-vous étudiant(e) ?'},
    {tokens: ['あなた', 'の', 'なまえ', 'は', 'なん', 'ですか'], translation: 'Quel est votre nom ?'},
  ],
  あのひと: [
    {tokens: ['あのひと', 'は', 'せんせい', 'です'], translation: 'Cette personne est professeur'},
    {tokens: ['あのひと', 'は', 'だれ', 'ですか'], translation: 'Qui est cette personne ?'},
  ],
  あのかた: [
    {tokens: ['あのかた', 'は', 'やまださん', 'です'], translation: 'Cette personne (poli) est M. Yamada'},
    {tokens: ['あのかた', 'は', 'どなた', 'ですか'], translation: 'Qui est cette personne (poli) ?'},
  ],
  みなさん: [
    {tokens: ['みなさん', 'きょう', 'も', 'がんばりましょう'], translation: 'Tout le monde, faisons de notre mieux aujourd’hui aussi'},
    {tokens: ['みなさん', 'は', 'にほんご', 'が', 'すき', 'ですか'], translation: 'Aimez-vous tous le japonais ?'},
  ],

  // --- Suffixes & Particules (〜) ---
  '〜さん': [
    {tokens: ['やまだ', 'さん', 'は', 'せんせい', 'です'], translation: 'M. Yamada est professeur'},
    {tokens: ['さとう', 'さん', 'は', 'かいしゃいん', 'です'], translation: 'Mme Satō est employée d’entreprise'},
  ],
  '〜じん': [
    {tokens: ['わたし', 'は', 'フランス', 'じん', 'です'], translation: 'Je suis français(e)'},
    {tokens: ['やまださん', 'は', 'にほん', 'じん', 'です'], translation: 'M. Yamada est japonais'},
  ],
  '〜しゃいん': [
    {tokens: ['わたし', 'は', 'IMC', 'の', 'しゃいん', 'です'], translation: 'Je suis employé(e) de IMC'},
    {tokens: ['あに', 'は', 'ぎんこう', 'の', 'しゃいん', 'です'], translation: 'Mon grand frère est employé de banque'},
  ],
  '〜さい': [
    {tokens: ['わたし', 'は', 'にじゅう', 'さい', 'です'], translation: 'J’ai vingt ans'},
    {tokens: ['いもうと', 'は', 'じゅうはっ', 'さい', 'です'], translation: 'Ma petite sœur a dix-huit ans'},
  ],
  '〜かい': [
    {tokens: ['くつ', 'うりば', 'は', 'さん', 'かい', 'です'], translation: 'Le rayon chaussures est au 3e étage'},
    {tokens: ['いっしゅうかん', 'に', 'に', 'かい', 'テニス', 'を', 'します'], translation: 'Je joue au tennis deux fois par semaine'},
  ],
  '〜じ': [
    {tokens: ['いま', 'く', 'じ', 'です'], translation: 'Il est neuf heures maintenant'},
    {tokens: ['まいあさ', 'しち', 'じ', 'に', 'おきます'], translation: 'Je me lève à sept heures chaque matin'},
  ],
  '〜ふん': [
    {tokens: ['いま', 'はちじ', 'じゅうご', 'ふん', 'です'], translation: 'Il est huit heures quinze maintenant'},
    {tokens: ['えき', 'まで', 'じゅっ', 'ぷん', 'かかります'], translation: 'Il faut dix minutes jusqu’à la gare'},
  ],
  '〜から': [
    {tokens: ['わたし', 'は', 'フランス', 'から', 'きました'], translation: 'Je viens de France'},
    {tokens: ['しごと', 'は', 'くじ', 'から', 'はじまります'], translation: 'Le travail commence à partir de 9 heures'},
    {tokens: ['じかん', 'が', 'ありません', 'から', 'タクシー', 'で', 'いきます'], translation: 'Comme je n’ai pas le temps, j’y vais en taxi'},
  ],
  '〜まで': [
    {tokens: ['くじ', 'から', 'ごじ', 'まで', 'はたらきます'], translation: 'Je travaille de 9 heures à 17 heures'},
    {tokens: ['えき', 'まで', 'あるいて', 'いきます'], translation: 'Je vais à pied jusqu’à la gare'},
  ],
  '〜と〜': [
    {tokens: ['パン', 'と', 'コーヒー', 'を', 'たべます'], translation: 'Je prends du pain et du café'},
    {tokens: ['ともだち', 'と', 'えいが', 'を', 'みました'], translation: 'J’ai regardé un film avec un ami'},
  ],
  '〜がつ': [
    {tokens: ['いま', 'し', 'がつ', 'です'], translation: 'Nous sommes au mois d’avril'},
    {tokens: ['たんじょうび', 'は', 'じゅう', 'がつ', 'です'], translation: 'Mon anniversaire est en octobre'},
  ],
  '〜にち': [
    {tokens: ['にほん', 'に', 'じゅうご', 'にち', 'います'], translation: 'Je reste quinze jours au Japon'},
    {tokens: ['ごがつ', 'じゅうご', 'にち', 'に', 'かえります'], translation: 'Je rentre le 15 mai'},
  ],
  'て': [
    {tokens: ['ごはん', 'の', 'まえ', 'に', 'て', 'を', 'あらいます'], translation: 'Je me lave les mains avant le repas'},
    {tokens: ['しつもん', 'が', 'あります', 'から', 'て', 'を', 'あげます'], translation: 'Comme j’ai une question, je lève la main'},
  ],
  'かさ': [
    {tokens: ['あめ', 'です', 'から', 'かさ', 'を', 'もって', 'いきます'], translation: 'Comme il pleut, j’emporte un parapluie'},
    {tokens: ['ともだち', 'に', 'かさ', 'を', 'かします'], translation: 'Je prête un parapluie à un ami'},
  ],
  '〜が、〜': [
    {tokens: ['にほんご', 'は', 'むずかしい', 'です', 'が', 'おもしろい', 'です'], translation: 'Le japonais est difficile, mais intéressant'},
    {tokens: ['この', 'へや', 'は', 'ちいさい', 'です', 'が', 'きれい', 'です'], translation: 'Cette pièce est petite, mais jolie'},
  ],
  '〜や': [
    {tokens: ['ほん', 'や', 'で', 'じしょ', 'を', 'かいました'], translation: 'J’ai acheté un dictionnaire à la librairie'},
    {tokens: ['えき', 'の', 'ちかく', 'に', 'はな', 'や', 'が', 'あります'], translation: 'Il y a un fleuriste près de la gare'},
  ],
  '〜けん': [
    {tokens: ['ともだち', 'は', 'ちば', 'けん', 'に', 'すんでいます'], translation: 'Mon ami habite dans la préfecture de Chiba'},
  ],
  '〜や〜など': [
    {tokens: ['はこ', 'の', 'なか', 'に', 'てがみ', 'や', 'しゃしん', 'など', 'が', 'あります'], translation: 'Dans la boîte, il y a des lettres, des photos, etc.'},
  ],
  '〜だんめ': [
    {tokens: ['じしょ', 'は', 'うえ', 'から', 'に', 'だんめ', 'に', 'あります'], translation: 'Le dictionnaire est sur la 2e étagère en partant du haut'},
  ],
  '〜にん': [
    {tokens: ['かぞく', 'は', 'よ', 'にん', 'です'], translation: 'Ma famille compte quatre personnes'},
    {tokens: ['きょうしつ', 'に', 'がくせい', 'が', 'じゅう', 'にん', 'います'], translation: 'Il y a dix étudiants dans la classe'},
  ],
  '〜だい': [
    {tokens: ['うち', 'に', 'じてんしゃ', 'が', 'に', 'だい', 'あります'], translation: 'Il y a deux vélos à la maison'},
  ],
  '〜まい': [
    {tokens: ['きって', 'を', 'ご', 'まい', 'ください'], translation: 'Cinq timbres, s’il vous plaît'},
  ],
  '〜じかん': [
    {tokens: ['まいにち', 'に', 'じかん', 'にほんご', 'を', 'べんきょうします'], translation: 'J’étudie le japonais deux heures par jour'},
  ],
  '〜しゅうかん': [
    {tokens: ['いっ', 'しゅうかん', 'に', 'さんかい', 'うんどうします'], translation: 'Je fais du sport trois fois par semaine'},
  ],
  '〜かげつ': [
    {tokens: ['にほん', 'で', 'さん', 'かげつ', 'べんきょうしました'], translation: 'J’ai étudié trois mois au Japon'},
  ],
  '〜ねん': [
    {tokens: ['わたし', 'は', 'に', 'ねん', 'にほんご', 'を', 'ならいました'], translation: 'J’ai appris le japonais pendant deux ans'},
  ],
  '〜ぐらい': [
    {tokens: ['うち', 'から', 'えき', 'まで', 'じゅっぷん', 'ぐらい', 'です'], translation: 'Il y a environ dix minutes de la maison à la gare'},
  ],
  '〜だけ': [
    {tokens: ['やすみ', 'は', 'にちようび', 'だけ', 'です'], translation: 'Mon jour de repos est seulement le dimanche'},
  ],

  // --- Verbes ---
  おきます: [
    {tokens: ['まいあさ', 'しちじ', 'に', 'おきます'], translation: 'Je me lève à 7 heures chaque matin'},
    {tokens: ['きょう', 'は', 'ろくじ', 'に', 'おきました'], translation: 'Aujourd’hui je me suis levé à 6 heures'},
  ],
  ねます: [
    {tokens: ['まいばん', 'じゅういちじ', 'に', 'ねます'], translation: 'Je me couche à 23 heures chaque soir'},
    {tokens: ['きのう', 'は', 'はやく', 'ねました'], translation: 'Hier je me suis couché tôt'},
  ],
  おわります: [
    {tokens: ['しごと', 'は', 'ごじ', 'に', 'おわります'], translation: 'Le travail finit à 17 heures'},
    {tokens: ['じゅぎょう', 'は', 'さんじ', 'に', 'おわります'], translation: 'Le cours finit à 15 heures'},
  ],
  はたらきます: [
    {tokens: ['くじ', 'から', 'ごじ', 'まで', 'はたらきます'], translation: 'Je travaille de 9h à 17h'},
    {tokens: ['げつようび', 'から', 'きんようび', 'まで', 'はたらきます'], translation: 'Je travaille du lundi au vendredi'},
  ],
  べんきょうします: [
    {tokens: ['まいばん', 'にほんご', 'を', 'べんきょうします'], translation: 'J’étudie le japonais tous les soirs'},
    {tokens: ['としょかん', 'で', 'いっしょに', 'べんきょうします'], translation: 'Nous étudions ensemble à la bibliothèque'},
  ],
  やすみます: [
    {tokens: ['にちようび', 'は', 'うち', 'で', 'やすみます'], translation: 'Le dimanche, je me repose à la maison'},
    {tokens: ['きのう', 'は', 'がっこう', 'を', 'やすみました'], translation: 'Hier je me suis absenté de l’école'},
  ],
  いきます: [
    {tokens: ['あした', 'でんしゃ', 'で', 'とうきょう', 'へ', 'いきます'], translation: 'Demain, je vais à Tokyo en train'},
    {tokens: ['まいにち', 'だいがく', 'へ', 'いきます'], translation: 'Je vais à l’université tous les jours'},
  ],
  きます: [
    {tokens: ['あした', 'ともだち', 'が', 'うち', 'へ', 'きます'], translation: 'Demain, un ami vient à la maison'},
    {tokens: ['まいあさ', 'はちじ', 'に', 'かいしゃ', 'へ', 'きます'], translation: 'J’arrive au bureau à 8h chaque matin'},
  ],
  かえります: [
    {tokens: ['ろくじ', 'に', 'うち', 'へ', 'かえります'], translation: 'Je rentre à la maison à 18 heures'},
    {tokens: ['らいねん', 'フランス', 'へ', 'かえります'], translation: 'L’année prochaine, je rentre en France'},
  ],
  たべます: [
    {tokens: ['まいあさ', 'パン', 'を', 'たべます'], translation: 'Je mange du pain chaque matin'},
    {tokens: ['しょくどう', 'で', 'ひるごはん', 'を', 'たべます'], translation: 'Je mange le déjeuner à la cantine'},
  ],
  のみます: [
    {tokens: ['あさ', 'コーヒー', 'を', 'のみます'], translation: 'Le matin, je bois du café'},
    {tokens: ['まいにち', 'みず', 'を', 'たくさん', 'のみます'], translation: 'Je bois beaucoup d’eau chaque jour'},
  ],
  すいます: [
    {tokens: ['ここ', 'で', 'たばこ', 'を', 'すいます'], translation: 'On fume une cigarette ici'},
    {tokens: ['わたし', 'は', 'たばこ', 'を', 'すいません'], translation: 'Je ne fume pas de cigarettes'},
  ],
  みます: [
    {tokens: ['しゅうまつ', 'に', 'えいが', 'を', 'みます'], translation: 'Le week-end, je regarde un film'},
    {tokens: ['まいばん', 'テレビ', 'を', 'みます'], translation: 'Je regarde la télévision tous les soirs'},
  ],
  ききます: [
    {tokens: ['へや', 'で', 'おんがく', 'を', 'ききます'], translation: 'J’écoute de la musique dans ma chambre'},
    {tokens: ['まいあさ', 'ラジオ', 'を', 'ききます'], translation: 'J’écoute la radio chaque matin'},
  ],
  よみます: [
    {tokens: ['あさ', 'しんぶん', 'を', 'よみます'], translation: 'Le matin, je lis le journal'},
    {tokens: ['でんしゃ', 'の', 'なか', 'で', 'ほん', 'を', 'よみます'], translation: 'Je lis un livre dans le train'},
  ],
  かきます: [
    {tokens: ['ともだち', 'に', 'てがみ', 'を', 'かきます'], translation: 'J’écris une lettre à un ami'},
    {tokens: ['ノート', 'に', 'かんじ', 'を', 'かきます'], translation: 'J’écris des kanji dans mon cahier'},
  ],
  かいます: [
    {tokens: ['スーパー', 'で', 'りんご', 'を', 'かいます'], translation: 'J’achète des pommes au supermarché'},
    {tokens: ['デパート', 'で', 'あたらしい', 'くつ', 'を', 'かいます'], translation: 'J’achète de nouvelles chaussures au grand magasin'},
  ],
  とります: [
    {tokens: ['こうえん', 'で', 'しゃしん', 'を', 'とります'], translation: 'Je prends des photos dans le parc'},
    {tokens: ['さくら', 'の', 'しゃしん', 'を', 'とります'], translation: 'Je prends une photo des cerisiers'},
  ],
  します: [
    {tokens: ['にちようび', 'に', 'サッカー', 'を', 'します'], translation: 'Le dimanche, je joue au football'},
    {tokens: ['しゅくだい', 'を', 'します'], translation: 'Je fais mes devoirs'},
  ],
  あいます: [
    {tokens: ['えき', 'で', 'ともだち', 'に', 'あいます'], translation: 'Je retrouve un ami à la gare'},
    {tokens: ['あした', 'せんせい', 'に', 'あいます'], translation: 'Demain, je vois le professeur'},
  ],
  きります: [
    {tokens: ['はさみ', 'で', 'かみ', 'を', 'きります'], translation: 'Je coupe du papier avec des ciseaux'},
  ],
  おくります: [
    {tokens: ['かぞく', 'に', 'てがみ', 'を', 'おくります'], translation: 'J’envoie une lettre à ma famille'},
    {tokens: ['ゆうびんきょく', 'で', 'にもつ', 'を', 'おくります'], translation: 'J’envoie un colis à la poste'},
  ],
  あげます: [
    {tokens: ['ともだち', 'に', 'プレゼント', 'を', 'あげます'], translation: 'J’offre un cadeau à un ami'},
    {tokens: ['はは', 'に', 'はな', 'を', 'あげます'], translation: 'J’offre des fleurs à ma mère'},
  ],
  もらいます: [
    {tokens: ['たんじょうび', 'に', 'とけい', 'を', 'もらいました'], translation: 'J’ai reçu une montre pour mon anniversaire'},
    {tokens: ['せんせい', 'から', 'ほん', 'を', 'もらいます'], translation: 'Je reçois un livre du professeur'},
  ],
  かします: [
    {tokens: ['ともだち', 'に', 'かさ', 'を', 'かします'], translation: 'Je prête un parapluie à un ami'},
    {tokens: ['やまださん', 'に', 'じしょ', 'を', 'かします'], translation: 'Je prête mon dictionnaire à M. Yamada'},
  ],
  かります: [
    {tokens: ['としょかん', 'で', 'ほん', 'を', 'かります'], translation: 'J’emprunte un livre à la bibliothèque'},
    {tokens: ['ともだち', 'から', 'シーディー', 'を', 'かります'], translation: 'J’emprunte un CD à un ami'},
  ],
  おしえます: [
    {tokens: ['せんせい', 'は', 'にほんご', 'を', 'おしえます'], translation: 'Le professeur enseigne le japonais'},
    {tokens: ['ともだち', 'に', 'フランスご', 'を', 'おしえます'], translation: 'J’enseigne le français à un ami'},
  ],
  ならいます: [
    {tokens: ['わたし', 'は', 'にほんご', 'を', 'ならいます'], translation: 'J’apprends le japonais'},
    {tokens: ['せんせい', 'に', 'かんじ', 'を', 'ならいます'], translation: 'J’apprends les kanji auprès du professeur'},
  ],
  かけます: [
    {tokens: ['まいしゅう', 'かぞく', 'に', 'でんわ', 'を', 'かけます'], translation: 'J’appelle ma famille au téléphone chaque semaine'},
  ],
  わかります: [
    {tokens: ['わたし', 'は', 'にほんご', 'が', 'すこし', 'わかります'], translation: 'Je comprends un peu le japonais'},
    {tokens: ['えいご', 'が', 'よく', 'わかります'], translation: 'Je comprends bien l’anglais'},
  ],
  あります: [
    {tokens: ['つくえ', 'の', 'うえ', 'に', 'ほん', 'が', 'あります'], translation: 'Il y a un livre sur le bureau'},
    {tokens: ['きょう', 'は', 'ようじ', 'が', 'あります'], translation: 'Aujourd’hui j’ai quelque chose à faire'},
  ],
  います: [
    {tokens: ['にわ', 'に', 'いぬ', 'が', 'います'], translation: 'Il y a un chien dans le jardin'},
    {tokens: ['きょうしつ', 'に', 'がくせい', 'が', 'います'], translation: 'Il y a des étudiants dans la salle de classe'},
  ],
  かかります: [
    {tokens: ['えき', 'まで', 'にじゅっぷん', 'かかります'], translation: 'Il faut vingt minutes jusqu’à la gare'},
    {tokens: ['にほん', 'まで', 'じゅうにじかん', 'かかります'], translation: 'Il faut douze heures jusqu’au Japon'},
  ],

  // --- Adjectifs ---
  ハンサム: [
    {tokens: ['あのひと', 'は', 'とても', 'ハンサム', 'です'], translation: 'Cette personne est très belle (homme)'},
  ],
  きれい: [
    {tokens: ['さくら', 'は', 'とても', 'きれい', 'です'], translation: 'Les cerisiers sont très jolis'},
    {tokens: ['この', 'へや', 'は', 'きれい', 'です'], translation: 'Cette pièce est propre et jolie'},
  ],
  しずか: [
    {tokens: ['この', 'まち', 'は', 'とても', 'しずか', 'です'], translation: 'Cette ville est très calme'},
    {tokens: ['としょかん', 'は', 'しずか', 'です'], translation: 'La bibliothèque est calme'},
  ],
  にぎやか: [
    {tokens: ['とうきょう', 'は', 'とても', 'にぎやか', 'です'], translation: 'Tokyo est très animée'},
  ],
  ゆうめい: [
    {tokens: ['きょうと', 'は', 'とても', 'ゆうめい', 'です'], translation: 'Kyoto est très célèbre'},
    {tokens: ['あれ', 'は', 'ゆうめい', 'な', 'やま', 'です'], translation: 'C’est une montagne célèbre'},
  ],
  しんせつ: [
    {tokens: ['やまださん', 'は', 'とても', 'しんせつ', 'です'], translation: 'M. Yamada est très gentil'},
  ],
  げんき: [
    {tokens: ['わたし', 'は', 'きょう', 'とても', 'げんき', 'です'], translation: 'Je suis très en forme aujourd’hui'},
  ],
  ひま: [
    {tokens: ['あした', 'の', 'ごご', 'は', 'ひま', 'です'], translation: 'Demain après-midi, je suis libre'},
  ],
  べんり: [
    {tokens: ['ちかてつ', 'は', 'とても', 'べんり', 'です'], translation: 'Le métro est très pratique'},
  ],
  すてき: [
    {tokens: ['それ', 'は', 'すてき', 'な', 'かばん', 'です'], translation: 'C’est un superbe sac'},
  ],
  おおきい: [
    {tokens: ['この', 'こうえん', 'は', 'とても', 'おおきい', 'です'], translation: 'Ce parc est très grand'},
  ],
  ちいさい: [
    {tokens: ['わたし', 'の', 'へや', 'は', 'ちいさい', 'です'], translation: 'Ma chambre est petite'},
  ],
  あたらしい: [
    {tokens: ['これ', 'は', 'あたらしい', 'パソコン', 'です'], translation: 'Ceci est un nouvel ordinateur'},
  ],
  ふるい: [
    {tokens: ['あの', 'たてもの', 'は', 'とても', 'ふるい', 'です'], translation: 'Ce bâtiment-là est très vieux'},
  ],
  いい: [
    {tokens: ['きょう', 'は', 'いい', 'てんき', 'です'], translation: 'Aujourd’hui il fait beau temps'},
  ],
  わるい: [
    {tokens: ['きょう', 'は', 'てんき', 'が', 'わるい', 'です'], translation: 'Aujourd’hui le temps est mauvais'},
  ],
  あつい: [
    {tokens: ['なつ', 'は', 'とても', 'あつい', 'です'], translation: 'L’été est très chaud'},
    {tokens: ['この', 'コーヒー', 'は', 'あつい', 'です'], translation: 'Ce café est chaud'},
  ],
  さむい: [
    {tokens: ['ふゆ', 'は', 'とても', 'さむい', 'です'], translation: 'L’hiver est très froid'},
    {tokens: ['きょう', 'は', 'すこし', 'さむい', 'です'], translation: 'Aujourd’hui il fait un peu froid'},
  ],
  つめたい: [
    {tokens: ['つめたい', 'みず', 'を', 'のみたい', 'です'], translation: 'Je veux boire de l’eau fraîche'},
    {tokens: ['この', 'ジュース', 'は', 'つめたい', 'です'], translation: 'Ce jus est froid'},
  ],
  むずかしい: [
    {tokens: ['かんじ', 'は', 'すこし', 'むずかしい', 'です'], translation: 'Les kanji sont un peu difficiles'},
  ],
  やさしい: [
    {tokens: ['この', 'しけん', 'は', 'やさしい', 'です'], translation: 'Cet examen est facile'},
  ],
  たかい: [
    {tokens: ['この', 'とけい', 'は', 'とても', 'たかい', 'です'], translation: 'Cette montre est très chère'},
    {tokens: ['ふじさん', 'は', 'たかい', 'やま', 'です'], translation: 'Le mont Fuji est une haute montagne'},
  ],
  やすい: [
    {tokens: ['この', 'レストラン', 'は', 'とても', 'やすい', 'です'], translation: 'Ce restaurant est très bon marché'},
  ],
  ひくい: [
    {tokens: ['あの', 'つくえ', 'は', 'すこし', 'ひくい', 'です'], translation: 'Ce bureau-là est un peu bas'},
  ],
  おもしろい: [
    {tokens: ['この', 'えいが', 'は', 'とても', 'おもしろい', 'です'], translation: 'Ce film est très intéressant'},
  ],
  いそがしい: [
    {tokens: ['こんしゅう', 'は', 'とても', 'いそがしい', 'です'], translation: 'Cette semaine je suis très occupé(e)'},
  ],
  たのしい: [
    {tokens: ['りょこう', 'は', 'とても', 'たのしい', 'です'], translation: 'Le voyage est très agréable'},
  ],
  すき: [
    {tokens: ['わたし', 'は', 'にほん', 'りょうり', 'が', 'すき', 'です'], translation: 'J’aime la cuisine japonaise'},
  ],
  きらい: [
    {tokens: ['わたし', 'は', 'さむい', 'ひ', 'が', 'きらい', 'です'], translation: 'Je n’aime pas les jours froids'},
  ],
  じょうず: [
    {tokens: ['さとうさん', 'は', 'りょうり', 'が', 'じょうず', 'です'], translation: 'Mme Satō est douée en cuisine'},
  ],
  へた: [
    {tokens: ['わたし', 'は', 'うた', 'が', 'へた', 'です'], translation: 'Je suis mauvais(e) en chant'},
  ],
  いろいろ: [
    {tokens: ['この', 'みせ', 'に', 'いろいろ', 'な', 'ほん', 'が', 'あります'], translation: 'Il y a toutes sortes de livres dans cette boutique'},
  ],

  // --- Questions ---
  だれ: [
    {tokens: ['あのひと', 'は', 'だれ', 'ですか'], translation: 'Qui est cette personne ?'},
    {tokens: ['だれ', 'と', 'にほん', 'へ', 'いきますか'], translation: 'Avec qui allez-vous au Japon ?'},
  ],
  なんさい: [
    {tokens: ['おとうとさん', 'は', 'なんさい', 'ですか'], translation: 'Quel âge a votre petit frère ?'},
  ],
  どこ: [
    {tokens: ['トイレ', 'は', 'どこ', 'ですか'], translation: 'Où sont les toilettes ?'},
    {tokens: ['あした', 'どこ', 'へ', 'いきますか'], translation: 'Où allez-vous demain ?'},
  ],
  どちら: [
    {tokens: ['うけつけ', 'は', 'どちら', 'ですか'], translation: 'Où est la réception (poli) ?'},
    {tokens: ['おくに', 'は', 'どちら', 'ですか'], translation: 'De quel pays venez-vous (poli) ?'},
  ],
  どれ: [
    {tokens: ['あなた', 'の', 'かさ', 'は', 'どれ', 'ですか'], translation: 'Lequel est votre parapluie ?'},
  ],
  なんがい: [
    {tokens: ['くつ', 'うりば', 'は', 'なんがい', 'ですか'], translation: 'À quel étage est le rayon chaussures ?'},
  ],
  なんじ: [
    {tokens: ['いま', 'なんじ', 'ですか'], translation: 'Quelle heure est-il maintenant ?'},
    {tokens: ['まいあさ', 'なんじ', 'に', 'おきますか'], translation: 'À quelle heure vous levez-vous chaque matin ?'},
  ],
  なんぷん: [
    {tokens: ['えき', 'まで', 'なんぷん', 'かかりますか'], translation: 'Combien de minutes faut-il jusqu’à la gare ?'},
  ],
  なんようび: [
    {tokens: ['きょう', 'は', 'なんようび', 'ですか'], translation: 'Quel jour de la semaine sommes-nous aujourd’hui ?'},
  ],
  なんがつ: [
    {tokens: ['たんじょうび', 'は', 'なんがつ', 'ですか'], translation: 'En quel mois est votre anniversaire ?'},
  ],
  なんにち: [
    {tokens: ['きょう', 'は', 'なんにち', 'ですか'], translation: 'Quel jour du mois sommes-nous aujourd’hui ?'},
  ],
  いつ: [
    {tokens: ['いつ', 'にほん', 'へ', 'いきますか'], translation: 'Quand allez-vous au Japon ?'},
  ],
  なに: [
    {tokens: ['あさごはん', 'に', 'なに', 'を', 'たべますか'], translation: 'Que mangez-vous au petit déjeuner ?'},
    {tokens: ['これ', 'は', 'なに', 'ですか'], translation: 'Qu’est-ce que c’est ?'},
  ],
  どう: [
    {tokens: ['にほん', 'の', 'せいかつ', 'は', 'どう', 'ですか'], translation: 'Comment est la vie au Japon ?'},
  ],
  どんな: [
    {tokens: ['どんな', 'おんがく', 'が', 'すき', 'ですか'], translation: 'Quel genre de musique aimez-vous ?'},
  ],
  どうして: [
    {tokens: ['どうして', 'きのう', 'やすみましたか'], translation: 'Pourquoi vous êtes-vous absenté hier ?'},
  ],
  いくつ: [
    {tokens: ['りんご', 'を', 'いくつ', 'かいましたか'], translation: 'Combien de pommes avez-vous achetées ?'},
  ],
  どのくらい: [
    {tokens: ['どのくらい', 'にほんご', 'を', 'べんきょうしましたか'], translation: 'Pendant combien de temps avez-vous étudié le japonais ?'},
  ],

  // --- Démonstratifs & Orientation ---
  これ: [
    {tokens: ['これ', 'は', 'わたし', 'の', 'ほん', 'です'], translation: 'Ceci est mon livre'},
    {tokens: ['これ', 'を', 'ください'], translation: 'Donnez-moi celui-ci, s’il vous plaît'},
  ],
  それ: [
    {tokens: ['それ', 'は', 'じしょ', 'です'], translation: 'Cela est un dictionnaire'},
    {tokens: ['それ', 'は', 'だれ', 'の', 'かぎ', 'ですか'], translation: 'À qui est cette clé ?'},
  ],
  あれ: [
    {tokens: ['あれ', 'は', 'だいがく', 'です'], translation: 'Là-bas, c’est l’université'},
  ],
  ここ: [
    {tokens: ['ここ', 'は', 'きょうしつ', 'です'], translation: 'Ici, c’est la salle de classe'},
    {tokens: ['ここ', 'で', 'ひるごはん', 'を', 'たべます'], translation: 'Je prends mon déjeuner ici'},
  ],
  そこ: [
    {tokens: ['そこ', 'は', 'しょくどう', 'です'], translation: 'Là, c’est la cantine'},
  ],
  あそこ: [
    {tokens: ['あそこ', 'に', 'ぎんこう', 'が', 'あります'], translation: 'Il y a une banque là-bas'},
  ],
  こちら: [
    {tokens: ['こちら', 'は', 'やまださん', 'です'], translation: 'Voici M. Yamada (poli)'},
    {tokens: ['うけつけ', 'は', 'こちら', 'です'], translation: 'La réception est par ici'},
  ],
  そちら: [
    {tokens: ['トイレ', 'は', 'そちら', 'です'], translation: 'Les toilettes sont par là'},
  ],
  あちら: [
    {tokens: ['エレベーター', 'は', 'あちら', 'です'], translation: 'L’ascenseur est par là-bas'},
  ],
  うえ: [
    {tokens: ['つくえ', 'の', 'うえ', 'に', 'しゃしん', 'が', 'あります'], translation: 'Il y a une photo sur le bureau'},
  ],
  した: [
    {tokens: ['いす', 'の', 'した', 'に', 'ねこ', 'が', 'います'], translation: 'Il y a un chat sous la chaise'},
  ],
  まえ: [
    {tokens: ['えき', 'の', 'まえ', 'に', 'バス', 'が', 'あります'], translation: 'Il y a un bus devant la gare'},
  ],
  うしろ: [
    {tokens: ['がっこう', 'の', 'うしろ', 'に', 'こうえん', 'が', 'あります'], translation: 'Il y a un parc derrière l’école'},
  ],
  みぎ: [
    {tokens: ['ほんや', 'の', 'みぎ', 'に', 'カフェ', 'が', 'あります'], translation: 'Il y a un café à droite de la librairie'},
  ],
  ひだり: [
    {tokens: ['ぎんこう', 'の', 'ひだり', 'に', 'ポスト', 'が', 'あります'], translation: 'Il y a une boîte aux lettres à gauche de la banque'},
  ],
  なか: [
    {tokens: ['かばん', 'の', 'なか', 'に', 'さいふ', 'が', 'あります'], translation: 'Il y a un portefeuille dans le sac'},
  ],
  そと: [
    {tokens: ['そと', 'は', 'とても', 'さむい', 'です'], translation: 'Il fait très froid dehors'},
  ],
  となり: [
    {tokens: ['スーパー', 'の', 'となり', 'に', 'びょういん', 'が', 'あります'], translation: 'Il y a un hôpital à côté du supermarché'},
  ],
  ちかく: [
    {tokens: ['えき', 'の', 'ちかく', 'に', 'レストラン', 'が', 'あります'], translation: 'Il y a un restaurant près de la gare'},
  ],
  あいだ: [
    {tokens: ['ぎんこう', 'と', 'えき', 'の', 'あいだ', 'に', 'みせ', 'が', 'あります'], translation: 'Il y a une boutique entre la banque et la gare'},
  ],

  // --- Expressions & Adverbes ---
  はい: [
    {tokens: ['はい', 'わたし', 'は', 'がくせい', 'です'], translation: 'Oui, je suis étudiant(e)'},
  ],
  いいえ: [
    {tokens: ['いいえ', 'わたし', 'は', 'いしゃ', 'じゃありません'], translation: 'Non, je ne suis pas médecin'},
  ],
  いいですね: [
    {tokens: ['あした', 'こうえん', 'へ', 'いきましょう', 'いいですね'], translation: 'Allons au parc demain — C’est une bonne idée !'},
  ],
  わかりました: [
    {tokens: ['はい', 'よく', 'わかりました'], translation: 'Oui, j’ai bien compris'},
  ],
  そして: [
    {tokens: ['あさ', 'おきます', 'そして', 'コーヒー', 'を', 'のみます'], translation: 'Le matin je me lève, et puis je bois un café'},
  ],
  いっしょに: [
    {tokens: ['いっしょに', 'ひるごはん', 'を', 'たべませんか'], translation: 'Voulez-vous déjeuner ensemble ?'},
  ],
  ちょっと: [
    {tokens: ['ちょっと', 'まって', 'ください'], translation: 'Attendez un instant, s’il vous plaît'},
  ],
  いつも: [
    {tokens: ['わたし', 'は', 'いつも', 'しちじ', 'に', 'おきます'], translation: 'Je me lève toujours à 7 heures'},
  ],
  ときどき: [
    {tokens: ['ときどき', 'えいが', 'を', 'みます'], translation: 'Je regarde parfois un film'},
  ],
  それから: [
    {tokens: ['ごはん', 'を', 'たべます', 'それから', 'べんきょうします'], translation: 'Je mange, ensuite j’étudie'},
  ],
  もう: [
    {tokens: ['もう', 'ひるごはん', 'を', 'たべました'], translation: 'J’ai déjà mangé le déjeuner'},
  ],
  まだ: [
    {tokens: ['まだ', 'しゅくだい', 'を', 'していません'], translation: 'Je n’ai pas encore fait mes devoirs'},
  ],
  これから: [
    {tokens: ['これから', 'としょかん', 'へ', 'いきます'], translation: 'Je vais à la bibliothèque maintenant'},
  ],
  とても: [
    {tokens: ['きょう', 'は', 'とても', 'たのしい', 'です'], translation: 'Aujourd’hui c’est très amusant'},
  ],
  あまり: [
    {tokens: ['わたし', 'は', 'テレビ', 'を', 'あまり', 'みません'], translation: 'Je ne regarde pas tellement la télévision'},
  ],
  よく: [
    {tokens: ['しゅうまつ', 'に', 'よく', 'おんがく', 'を', 'ききます'], translation: 'Le week-end, j’écoute souvent de la musique'},
  ],
  だいたい: [
    {tokens: ['この', 'ほん', 'は', 'だいたい', 'わかります'], translation: 'Je comprends à peu près ce livre'},
  ],
  たくさん: [
    {tokens: ['テーブル', 'に', 'りんご', 'が', 'たくさん', 'あります'], translation: 'Il y a beaucoup de pommes sur la table'},
  ],
  すこし: [
    {tokens: ['にほんご', 'が', 'すこし', 'わかります'], translation: 'Je comprends un peu le japonais'},
  ],
  ぜんぜん: [
    {tokens: ['おかね', 'が', 'ぜんぜん', 'ありません'], translation: 'Je n’ai pas d’argent du tout'},
  ],
  はやく: [
    {tokens: ['あした', 'は', 'はやく', 'おきます'], translation: 'Demain, je me lève tôt'},
  ],
  いちばん: [
    {tokens: ['スポーツ', 'の', 'なか', 'で', 'サッカー', 'が', 'いちばん', 'すき', 'です'], translation: 'Parmi les sports, c’est le football que j’aime le plus'},
  ],
  ぜんぶで: [
    {tokens: ['ぜんぶで', 'さんぜんえん', 'です'], translation: 'En tout, cela fait 3 000 yens'},
  ],
  みんな: [
    {tokens: ['みんな', 'で', 'パーティー', 'を', 'します'], translation: 'Nous faisons une fête tous ensemble'},
  ],

  // --- Temps courants ---
  いま: [
    {tokens: ['いま', 'なんじ', 'ですか'], translation: 'Quelle heure est-il maintenant ?'},
    {tokens: ['いま', 'にほんご', 'を', 'べんきょうしています'], translation: 'J’étudie le japonais en ce moment'},
  ],
  はん: [
    {tokens: ['いま', 'しちじ', 'はん', 'です'], translation: 'Il est sept heures et demie maintenant'},
  ],
  ごぜん: [
    {tokens: ['ごぜん', 'くじ', 'に', 'かいぎ', 'が', 'あります'], translation: 'Il y a une réunion à 9 heures du matin'},
  ],
  ごご: [
    {tokens: ['ごご', 'にじ', 'に', 'ともだち', 'に', 'あいます'], translation: 'Je retrouve un ami à 14 heures'},
  ],
  あさ: [
    {tokens: ['あさ', 'コーヒー', 'を', 'のみます'], translation: 'Le matin, je bois un café'},
  ],
  ひる: [
    {tokens: ['ひる', 'しょくどう', 'で', 'たべます'], translation: 'À midi, je mange à la cantine'},
  ],
  ばん: [
    {tokens: ['ばん', 'うち', 'で', 'ほん', 'を', 'よみます'], translation: 'Le soir, je lis un livre à la maison'},
  ],
  よる: [
    {tokens: ['よる', 'じゅういちじ', 'に', 'ねます'], translation: 'Je me couche à 23 heures la nuit'},
  ],
  きのう: [
    {tokens: ['きのう', 'えいが', 'を', 'みました'], translation: 'Hier, j’ai regardé un film'},
  ],
  きょう: [
    {tokens: ['きょう', 'は', 'いい', 'てんき', 'です'], translation: 'Aujourd’hui, il fait beau temps'},
  ],
  あした: [
    {tokens: ['あした', 'とうきょう', 'へ', 'いきます'], translation: 'Demain, je vais à Tokyo'},
  ],
  あさって: [
    {tokens: ['あさって', 'は', 'やすみ', 'です'], translation: 'Après-demain est un jour de repos'},
  ],
  おととい: [
    {tokens: ['おととい', 'ともだち', 'に', 'あいました'], translation: 'Avant-hier, j’ai rencontré un ami'},
  ],
  けさ: [
    {tokens: ['けさ', 'ろくじ', 'に', 'おきました'], translation: 'Ce matin, je me suis levé à 6 heures'},
  ],
  こんばん: [
    {tokens: ['こんばん', 'レストラン', 'で', 'たべます'], translation: 'Ce soir, je mange au restaurant'},
  ],
  まいあさ: [
    {tokens: ['まいあさ', 'しんぶん', 'を', 'よみます'], translation: 'Chaque matin, je lis le journal'},
  ],
  まいばん: [
    {tokens: ['まいばん', 'にほんご', 'を', 'べんきょうします'], translation: 'Chaque soir, j’étudie le japonais'},
  ],
  まいにち: [
    {tokens: ['まいにち', 'でんしゃ', 'で', 'かいしゃ', 'へ', 'いきます'], translation: 'Chaque jour, je vais au bureau en train'},
  ],
  やすみ: [
    {tokens: ['どようび', 'と', 'にちようび', 'は', 'やすみ', 'です'], translation: 'Le samedi et le dimanche sont des jours de repos'},
  ],
  あるいて: [
    {tokens: ['えき', 'まで', 'あるいて', 'いきます'], translation: 'Je vais à la gare à pied'},
    {tokens: ['まいにち', 'あるいて', 'がっこう', 'へ', 'いきます'], translation: 'Chaque jour, je vais à l’école à pied'},
  ],
  きっぷ: [
    {tokens: ['えき', 'で', 'きっぷ', 'を', 'かいました'], translation: 'J’ai acheté un billet à la gare'},
    {tokens: ['しんかんせん', 'の', 'きっぷ', 'を', 'かいます'], translation: 'J’achète un billet de Shinkansen'},
  ],
  のりば: [
    {tokens: ['バス', 'の', 'のりば', 'は', 'どこ', 'ですか'], translation: 'Où se trouve l’arrêt de bus ?'},
    {tokens: ['タクシー', 'の', 'のりば', 'は', 'あそこ', 'です'], translation: 'La station de taxis est là-bas'},
  ],
  べんきょう: [
    {tokens: ['にほんご', 'の', 'べんきょう', 'は', 'たのしい', 'です'], translation: 'Étudier le japonais est amusant'},
    {tokens: ['まいにち', 'かんじ', 'の', 'べんきょう', 'を', 'します'], translation: 'J’étudie les kanji chaque jour'},
  ],
  しゅくだい: [
    {tokens: ['まいばん', 'しゅくだい', 'を', 'します'], translation: 'Chaque soir, je fais mes devoirs'},
    {tokens: ['きょう', 'は', 'しゅくだい', 'が', 'たくさん', 'あります'], translation: 'Aujourd’hui, j’ai beaucoup de devoirs'},
  ],
  じ: [
    {tokens: ['きれいな', 'じ', 'を', 'かきます'], translation: 'J’écris de beaux caractères'},
    {tokens: ['この', 'じ', 'は', 'ちょっと', 'むずかしい', 'です'], translation: 'Ce caractère est un peu difficile'},
  ],
};

/**
 * Generates varied, natural, grammatically authentic Japanese contextual sentences
 * tailored to each vocabulary word's meaning and semantic category.
 */
export function buildContextualJapaneseSentence(
  word: VocabWord,
): ContextualSentencePair {
  const term = word.term.trim();
  const label = cleanFrenchLabel(word.translation);
  const category = (word.category ?? '').trim();

  // 1. Exact handcrafted sentence match (verbs, adjectives, pronouns, suffixes, questions, adverbs, time)
  const exactList = EXACT_TERM_SENTENCES[term];
  if (exactList && exactList.length > 0) {
    const chosen = pickRandom(exactList);
    return {
      sentence: chosen.tokens.join(''),
      tokens: chosen.tokens,
      translation: chosen.translation,
    };
  }

  // 2. Category-specific natural sentence patterns
  let candidates: SentenceCandidate[] = [];

  if (category === 'Pays') {
    candidates = [
      {
        tokens: ['わたし', 'は', term, 'から', 'きました'],
        translation: `Je viens de : ${label}`,
      },
      {
        tokens: ['らいねん', term, 'へ', 'いきます'],
        translation: `L’année prochaine, je vais vers : ${label}`,
      },
      {
        tokens: ['やまださん', 'は', term, 'が', 'すき', 'です'],
        translation: `M. Yamada aime : ${label}`,
      },
    ];
  } else if (category === 'Langues') {
    candidates = [
      {
        tokens: ['まいにち', term, 'を', 'べんきょうします'],
        translation: `J’étudie chaque jour : ${label}`,
      },
      {
        tokens: ['わたし', 'は', term, 'が', 'すこし', 'わかります'],
        translation: `Je comprends un peu : ${label}`,
      },
    ];
  } else if (category === 'Lieux' || PLACE_TERMS.has(term)) {
    candidates = [
      {
        tokens: ['あした', term, 'へ', 'いきます'],
        translation: `Demain, je vais à : ${label}`,
      },
      {
        tokens: [term, 'は', 'どこ', 'ですか'],
        translation: `Où se trouve : ${label} ?`,
      },
      {
        tokens: ['えき', 'の', 'ちかく', 'に', term, 'が', 'あります'],
        translation: `Près de la gare, il y a : ${label}`,
      },
    ];
  } else if (category === 'École' || category === 'Travail') {
    candidates = [
      {
        tokens: ['わたし', 'は', term, 'です'],
        translation: `Je suis : ${label}`,
      },
      {
        tokens: ['あのひと', 'は', term, 'です'],
        translation: `Cette personne est : ${label}`,
      },
      {
        tokens: ['やまださん', 'は', term, 'ですか'],
        translation: `M. Yamada est-il : ${label} ?`,
      },
    ];
  } else if (category === 'Personnes') {
    candidates = [
      {
        tokens: [term, 'と', 'えいが', 'を', 'みました'],
        translation: `J’ai regardé un film avec : ${label}`,
      },
      {
        tokens: [term, 'は', 'いま', 'へや', 'に', 'います'],
        translation: `Maintenant dans la pièce : ${label}`,
      },
      {
        tokens: [term, 'に', 'プレゼント', 'を', 'あげました'],
        translation: `J’ai offert un cadeau à : ${label}`,
      },
    ];
  } else if (category === 'Cuisine') {
    if (DRINK_TERMS.has(term)) {
      candidates = [
        {
          tokens: ['まいあさ', term, 'を', 'のみます'],
          translation: `Chaque matin, je bois : ${label}`,
        },
        {
          tokens: ['カフェ', 'で', term, 'を', 'のみました'],
          translation: `J’ai bu au café : ${label}`,
        },
        {
          tokens: ['わたし', 'は', term, 'が', 'すき', 'です'],
          translation: `J’aime beaucoup : ${label}`,
        },
      ];
    } else {
      candidates = [
        {
          tokens: ['きょう', term, 'を', 'たべました'],
          translation: `Aujourd’hui, j’ai mangé : ${label}`,
        },
        {
          tokens: ['レストラン', 'で', term, 'を', 'たべます'],
          translation: `Je mange au restaurant : ${label}`,
        },
        {
          tokens: ['わたし', 'は', term, 'が', 'すき', 'です'],
          translation: `J’aime beaucoup : ${label}`,
        },
      ];
    }
  } else if (category === 'Transport') {
    candidates = [
      {
        tokens: [term, 'で', 'とうきょう', 'へ', 'いきます'],
        translation: `Je vais à Tokyo en : ${label}`,
      },
      {
        tokens: ['まいにち', term, 'で', 'かいしゃ', 'へ', 'いきます'],
        translation: `Chaque jour, je vais au travail en : ${label}`,
      },
      {
        tokens: ['きのう', term, 'で', 'うち', 'へ', 'かえりました'],
        translation: `Hier, je suis rentré à la maison en : ${label}`,
      },
    ];
  } else if (category === 'Jours') {
    candidates = [
      {
        tokens: [term, 'に', 'にほんご', 'を', 'べんきょうします'],
        translation: `Le ${label.toLowerCase()}, j’étudie le japonais`,
      },
      {
        tokens: [term, 'は', 'やすみ', 'です'],
        translation: `Le ${label.toLowerCase()} est un jour de repos`,
      },
      {
        tokens: ['らいしゅう', 'の', term, 'に', 'あいます'],
        translation: `Nous nous voyons ${label.toLowerCase()} prochain`,
      },
    ];
  } else if (category === 'Calendrier') {
    candidates = [
      {
        tokens: ['たんじょうび', 'は', 'ごがつ', term, 'です'],
        translation: `L’anniversaire est en mai : ${label}`,
      },
      {
        tokens: ['らいげつ', 'の', term, 'に', 'にほん', 'へ', 'いきます'],
        translation: `Le mois prochain (${label}), je vais au Japon`,
      },
    ];
  } else if (category === 'Temps') {
    candidates = [
      {
        tokens: [term, 'に', 'ともだち', 'と', 'あいます'],
        translation: `Je retrouve un ami (${label})`,
      },
      {
        tokens: [term, 'にほんご', 'を', 'べんきょうします'],
        translation: `J’étudie le japonais (${label})`,
      },
    ];
  } else if (category === 'Loisirs') {
    if (SPORT_TERMS.has(term)) {
      candidates = [
        {
          tokens: ['にちようび', 'に', term, 'を', 'します'],
          translation: `Le dimanche, je fais : ${label}`,
        },
        {
          tokens: ['ともだち', 'と', term, 'を', 'します'],
          translation: `Je pratique avec un ami : ${label}`,
        },
        {
          tokens: ['わたし', 'は', term, 'が', 'すき', 'です'],
          translation: `J’aime : ${label}`,
        },
      ];
    } else {
      candidates = [
        {
          tokens: ['しゅうまつ', 'に', term, 'を', 'たのしみます'],
          translation: `Le week-end, je profite de : ${label}`,
        },
        {
          tokens: ['わたし', 'は', term, 'が', 'とても', 'すき', 'です'],
          translation: `J’aime beaucoup : ${label}`,
        },
      ];
    }
  } else if (category === 'Nature') {
    if (LIVING_NATURE_TERMS.has(term)) {
      candidates = [
        {
          tokens: ['こうえん', 'に', term, 'が', 'います'],
          translation: `Dans le parc, il y a : ${label}`,
        },
        {
          tokens: ['わたし', 'は', term, 'が', 'すき', 'です'],
          translation: `J’aime beaucoup : ${label}`,
        },
      ];
    } else {
      candidates = [
        {
          tokens: ['あの', term, 'は', 'とても', 'きれい', 'です'],
          translation: `Ce/cette « ${label} » est très beau/belle`,
        },
        {
          tokens: ['きょう', 'こうえん', 'で', term, 'を', 'みました'],
          translation: `Aujourd’hui au parc, j’ai vu : ${label}`,
        },
      ];
    }
  } else if (category === 'Couleurs') {
    const isIAdj = term.endsWith('い');
    candidates = [
      {
        tokens: isIAdj
          ? ['これ', 'は', term, 'かばん', 'です']
          : ['これ', 'は', term, 'の', 'かばん', 'です'],
        translation: `Ceci est un sac : ${label}`,
      },
      {
        tokens: ['あの', 'くるま', 'は', term, 'です'],
        translation: `Cette voiture-là est : ${label}`,
      },
    ];
  } else if (category === 'Météo') {
    if (term.endsWith('い')) {
      candidates = [
        {
          tokens: ['きょう', 'は', 'とても', term, 'です'],
          translation: `Aujourd’hui, il fait très : ${label}`,
        },
        {
          tokens: ['そと', 'は', 'すこし', term, 'です'],
          translation: `Dehors, il fait un peu : ${label}`,
        },
      ];
    } else {
      candidates = [
        {
          tokens: ['きょう', 'は', term, 'です'],
          translation: `Aujourd’hui, le temps est : ${label}`,
        },
        {
          tokens: ['あした', 'は', term, 'でしょう'],
          translation: `Demain, il y aura probablement : ${label}`,
        },
      ];
    }
  } else if (category === 'Corps') {
    candidates = [
      {
        tokens: ['わたし', 'は', term, 'が', 'いたい', 'です'],
        translation: `J’ai mal à : ${label}`,
      },
      {
        tokens: ['これ', 'は', 'わたし', 'の', term, 'です'],
        translation: `Ceci est mon/ma : ${label}`,
      },
    ];
  } else if (category === 'Nombres') {
    if (OBJECT_COUNTER_TERMS.has(term)) {
      candidates = [
        {
          tokens: ['りんご', 'を', term, 'ください'],
          translation: `Des pommes, s’il vous plaît : ${label}`,
        },
        {
          tokens: ['テーブル', 'に', 'みかん', 'が', term, 'あります'],
          translation: `Sur la table, il y a des mandarines : ${label}`,
        },
      ];
    } else {
      candidates = [
        {
          tokens: ['この', 'ほん', 'は', term, 'えん', 'です'],
          translation: `Ce livre coûte : ${label} yens`,
        },
        {
          tokens: ['ぜんぶで', term, 'えん', 'です'],
          translation: `En tout, cela fait : ${label} yens`,
        },
      ];
    }
  } else if (category === 'Poste') {
    candidates = [
      {
        tokens: ['ゆうびんきょく', 'で', term, 'を', 'かいました'],
        translation: `À la poste, j’ai acheté : ${label}`,
      },
      {
        tokens: [term, 'で', 'てがみ', 'を', 'おくります'],
        translation: `J’envoie une lettre avec : ${label}`,
      },
    ];
  } else if (
    category === 'Étude' ||
    category === 'Objets' ||
    category === 'Vêtements' ||
    category === 'Maison' ||
    category === 'Quotidien' ||
    category === 'Achats' ||
    category === 'Voyage'
  ) {
    if (READABLE_TERMS.has(term)) {
      candidates = [
        {
          tokens: ['まいばん', term, 'を', 'よみます'],
          translation: `Chaque soir, je lis : ${label}`,
        },
        {
          tokens: ['つくえ', 'の', 'うえ', 'に', term, 'が', 'あります'],
          translation: `Sur le bureau, il y a : ${label}`,
        },
        {
          tokens: ['きのう', 'あたらしい', term, 'を', 'かいました'],
          translation: `Hier, j’ai acheté un(e) nouveau/nouvelle : ${label}`,
        },
      ];
    } else {
      candidates = [
        {
          tokens: ['これ', 'は', 'わたし', 'の', term, 'です'],
          translation: `Ceci est mon/ma : ${label}`,
        },
        {
          tokens: ['きのう', 'あたらしい', term, 'を', 'かいました'],
          translation: `Hier, j’ai acheté : ${label}`,
        },
        {
          tokens: ['つくえ', 'の', 'うえ', 'に', term, 'が', 'あります'],
          translation: `Sur le bureau, il y a : ${label}`,
        },
        {
          tokens: ['あの', term, 'は', 'とても', 'べんり', 'です'],
          translation: `Ce/cette « ${label} » est très pratique`,
        },
      ];
    }
  } else {
    // 3. Smart morphological & general fallback for custom user-imported lists
    if (term.endsWith('ます')) {
      candidates = [
        {
          tokens: ['わたし', 'は', 'まいにち', term],
          translation: `Chaque jour : ${label}`,
        },
        {
          tokens: ['あした', 'いっしょに', term],
          translation: `Demain ensemble : ${label}`,
        },
      ];
    } else if (term.length >= 2 && term.endsWith('い')) {
      candidates = [
        {
          tokens: ['これ', 'は', 'とても', term, 'です'],
          translation: `Ceci est très : ${label}`,
        },
        {
          tokens: ['きょう', 'は', 'すこし', term, 'です'],
          translation: `Aujourd’hui c’est un peu : ${label}`,
        },
      ];
    } else {
      candidates = [
        {
          tokens: ['これ', 'は', term, 'です'],
          translation: `Ceci est : ${label}`,
        },
        {
          tokens: ['わたし', 'は', term, 'が', 'すき', 'です'],
          translation: `J’aime : ${label}`,
        },
        {
          tokens: ['ここ', 'に', term, 'が', 'あります'],
          translation: `Il y a « ${label} » ici`,
        },
        {
          tokens: ['きのう', term, 'を', 'みました'],
          translation: `Hier, j’ai vu : ${label}`,
        },
        {
          tokens: ['あの', term, 'は', 'とても', 'いい', 'です'],
          translation: `Ce/cette « ${label} » est très bien`,
        },
      ];
    }
  }

  const chosen = pickRandom(candidates);
  return {
    sentence: chosen.tokens.join(''),
    tokens: chosen.tokens,
    translation: chosen.translation,
  };
}
