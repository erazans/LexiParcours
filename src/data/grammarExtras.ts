export interface CounterForm {
  number: string; // '1' .. '10' | '?'
  kanji: string;
  reading: string;
  romaji: string;
  irregular?: boolean;
}

export interface JapaneseCounterItem {
  id: string;
  suffix: string; // e.g. '〜本'
  reading: string; // e.g. 'ほん / ぼん / ぽん'
  title: string;
  category: string;
  description: string;
  tip: string;
  examples: string[];
  forms: CounterForm[];
}

export interface CounterQuizQuestion {
  id: string;
  counterId: string;
  promptFr: string;
  contextJp: string;
  correctReading: string;
  correctKanji: string;
  options: string[];
  explanation: string;
}

export interface ParticleSide {
  particle: string;
  romaji: string;
  role: string;
  keyRule: string;
  whenToUse: string[];
  exampleJp: string;
  exampleReading: string;
  exampleFr: string;
}

export interface ParticleComparisonQuizItem {
  id: string;
  sentenceBefore: string;
  sentenceAfter: string;
  reading: string;
  translation: string;
  correctParticle: string;
  options: string[];
  explanation: string;
}

export interface ParticleComparisonPair {
  id: string;
  title: string;
  subtitle: string;
  summaryTip: string;
  left: ParticleSide;
  right: ParticleSide;
  quiz: ParticleComparisonQuizItem[];
}

export const N5_COUNTERS: JapaneseCounterItem[] = [
  {
    id: 'counter-tsu',
    suffix: '〜つ',
    reading: 'ひとつ・ふたつ…',
    title: 'Objets généraux (compteur natif Wago)',
    category: 'Universel (1 à 10)',
    description:
      'S’utilise pour compter les objets de forme abstraite ou générale (ou quand on a oublié le compteur spécifique), jusqu’à 10.',
    tip: 'Les lectures sont purement japonaises (kun’yomi) : ひとつ, ふたつ, みっつ, よっつ… Question : いくつ (combien ?).',
    examples: ['りんごを 二つ (ふたつ) ください。', 'いすが 四つ (よっつ) あります。'],
    forms: [
      {number: '1', kanji: '一つ', reading: 'ひとつ', romaji: 'hitotsu', irregular: true},
      {number: '2', kanji: '二つ', reading: 'ふたつ', romaji: 'futatsu', irregular: true},
      {number: '3', kanji: '三つ', reading: 'みっつ', romaji: 'mittsu', irregular: true},
      {number: '4', kanji: '四つ', reading: 'よっつ', romaji: 'yottsu', irregular: true},
      {number: '5', kanji: '五つ', reading: 'いつつ', romaji: 'itsutsu', irregular: true},
      {number: '6', kanji: '六つ', reading: 'むっつ', romaji: 'muttsu', irregular: true},
      {number: '7', kanji: '七つ', reading: 'ななつ', romaji: 'nanatsu', irregular: true},
      {number: '8', kanji: '八つ', reading: 'やっつ', romaji: 'yattsu', irregular: true},
      {number: '9', kanji: '九つ', reading: 'ここのつ', romaji: 'kokonotsu', irregular: true},
      {number: '10', kanji: '十', reading: 'とお', romaji: 'tō', irregular: true},
      {number: '?', kanji: '幾つ', reading: 'いくつ', romaji: 'ikutsu', irregular: true},
    ],
  },
  {
    id: 'counter-nin',
    suffix: '〜人',
    reading: 'ひとり・ふたり・〜にん',
    title: 'Personnes',
    category: 'Êtres humains',
    description:
      'Sert à compter toutes les personnes (amis, étudiants, membres de la famille, clients).',
    tip: 'Attention aux 2 exceptions majeures : 1 personne = ひとり (hitori) et 2 personnes = ふたり (futari). 4 personnes se dit よにん (yonin, sans le « u »).',
    examples: ['学生が 三人 (さんにん) います。', '一人 (ひとり) で 行きます。'],
    forms: [
      {number: '1', kanji: '一人', reading: 'ひとり', romaji: 'hitori', irregular: true},
      {number: '2', kanji: '二人', reading: 'ふたり', romaji: 'futari', irregular: true},
      {number: '3', kanji: '三人', reading: 'さんにん', romaji: 'sannin'},
      {number: '4', kanji: '四人', reading: 'よにん', romaji: 'yonin', irregular: true},
      {number: '5', kanji: '五人', reading: 'ごにん', romaji: 'gonin'},
      {number: '6', kanji: '六人', reading: 'ろくにん', romaji: 'rokunin'},
      {number: '7', kanji: '七人', reading: 'ななにん', romaji: 'nananin'},
      {number: '8', kanji: '八人', reading: 'はちにん', romaji: 'hachinin'},
      {number: '9', kanji: '九人', reading: 'きゅうにん', romaji: 'kyūnin'},
      {number: '10', kanji: '十人', reading: 'じゅうにん', romaji: 'jūnin'},
      {number: '?', kanji: '何人', reading: 'なんにん', romaji: 'nannin'},
    ],
  },
  {
    id: 'counter-mai',
    suffix: '〜枚',
    reading: '〜まい',
    title: 'Objets plats et fins',
    category: 'Feuilles, vêtements fins, billets',
    description:
      'Pour les feuilles de papier, billets, timbres, photos, chemises, T-shirts, assiettes, pizzas ou tranches.',
    tip: 'Excellente nouvelle : 〜枚 (まい) est 100 % régulier de 1 à 10 ! Aucune modification phonétique.',
    examples: ['切手を 二枚 (にまい) 買いました。', 'シャツを 三枚 (さんまい) 持っています。'],
    forms: [
      {number: '1', kanji: '一枚', reading: 'いちまい', romaji: 'ichimai'},
      {number: '2', kanji: '二枚', reading: 'にまい', romaji: 'nimai'},
      {number: '3', kanji: '三枚', reading: 'さんまい', romaji: 'sanmai'},
      {number: '4', kanji: '四枚', reading: 'よんまい', romaji: 'yonmai'},
      {number: '5', kanji: '五枚', reading: 'ごまい', romaji: 'gomai'},
      {number: '6', kanji: '六枚', reading: 'ろくまい', romaji: 'rokumai'},
      {number: '7', kanji: '七枚', reading: 'ななまい', romaji: 'nanamai'},
      {number: '8', kanji: '八枚', reading: 'はちまい', romaji: 'hachimai'},
      {number: '9', kanji: '九枚', reading: 'きゅうまい', romaji: 'kyūmai'},
      {number: '10', kanji: '十枚', reading: 'じゅうまい', romaji: 'jūmai'},
      {number: '?', kanji: '何枚', reading: 'なんまい', romaji: 'nanmai'},
    ],
  },
  {
    id: 'counter-hon',
    suffix: '〜本',
    reading: '〜ほん / ぼん / ぽん',
    title: 'Objets longs et cylindriques',
    category: 'Stylo, bouteille, parapluie, arbre, train',
    description:
      'Pour les crayons, bouteilles, parapluies, bananes, arbres, rues, films ou trajets de train.',
    tip: 'Règle H → P / B : 1, 6, 8, 10 prennent « ぽん (-pon) » avec petit っ ; 3 et 何 (combien) prennent « ぼん (-bon) ».',
    examples: ['ペンが 一本 (いっぽん) あります。', '水を 三本 (さんぼん) ください。'],
    forms: [
      {number: '1', kanji: '一本', reading: 'いっぽん', romaji: 'ippon', irregular: true},
      {number: '2', kanji: '二本', reading: 'にほん', romaji: 'nihon'},
      {number: '3', kanji: '三本', reading: 'さんぼん', romaji: 'sanbon', irregular: true},
      {number: '4', kanji: '四本', reading: 'よんほん', romaji: 'yonhon'},
      {number: '5', kanji: '五本', reading: 'ごほん', romaji: 'gohon'},
      {number: '6', kanji: '六本', reading: 'ろっぽん', romaji: 'roppon', irregular: true},
      {number: '7', kanji: '七本', reading: 'ななほん', romaji: 'nanahon'},
      {number: '8', kanji: '八本', reading: 'はっぽん', romaji: 'happon', irregular: true},
      {number: '9', kanji: '九本', reading: 'きゅうほん', romaji: 'kyūhon'},
      {number: '10', kanji: '十本', reading: 'じゅっぽん', romaji: 'juppon', irregular: true},
      {number: '?', kanji: '何本', reading: 'なんぼん', romaji: 'nanbon', irregular: true},
    ],
  },
  {
    id: 'counter-hiki',
    suffix: '〜匹',
    reading: '〜ひき / びき / ぴき',
    title: 'Petits animaux',
    category: 'Chats, chiens, poissons, insectes',
    description:
      'S’utilise pour compter les animaux de taille petite ou moyenne (chiens, chats, poissons, insectes).',
    tip: 'Même règle phonétique que 〜本 : 1, 6, 8, 10 deviennent « ぴき (-piki) » ; 3 et 何 deviennent « びき (-biki) ».',
    examples: ['猫が 二匹 (にひき) います。', '犬が 一匹 (いっぴき) います。'],
    forms: [
      {number: '1', kanji: '一匹', reading: 'いっぴき', romaji: 'ippiki', irregular: true},
      {number: '2', kanji: '二匹', reading: 'にひき', romaji: 'nihiki'},
      {number: '3', kanji: '三匹', reading: 'さんびき', romaji: 'sanbiki', irregular: true},
      {number: '4', kanji: '四匹', reading: 'よんひき', romaji: 'yonhiki'},
      {number: '5', kanji: '五匹', reading: 'ごひき', romaji: 'gohiki'},
      {number: '6', kanji: '六匹', reading: 'ろっぴき', romaji: 'roppiki', irregular: true},
      {number: '7', kanji: '七匹', reading: 'ななひき', romaji: 'nanahiki'},
      {number: '8', kanji: '八匹', reading: 'はっぴき', romaji: 'happiki', irregular: true},
      {number: '9', kanji: '九匹', reading: 'きゅうひき', romaji: 'kyūhiki'},
      {number: '10', kanji: '十匹', reading: 'じゅっぴき', romaji: 'juppiki', irregular: true},
      {number: '?', kanji: '何匹', reading: 'なんびき', romaji: 'nanbiki', irregular: true},
    ],
  },
  {
    id: 'counter-dai',
    suffix: '〜台',
    reading: '〜だい',
    title: 'Machines, appareils et véhicules',
    category: 'Voitures, vélos, ordinateurs, téléphones',
    description:
      'Pour compter les véhicules (voitures, vélos) et les appareils électroniques ou électroménagers (PC, TV).',
    tip: 'Comme 〜枚, le compteur 〜台 (だい) est 100 % régulier de 1 à 10 !',
    examples: ['自転車が 一台 (いちだい) あります。', 'パソコンを 二台 (にだい) 持っています。'],
    forms: [
      {number: '1', kanji: '一台', reading: 'いちだい', romaji: 'ichidai'},
      {number: '2', kanji: '二台', reading: 'にだい', romaji: 'nidai'},
      {number: '3', kanji: '三台', reading: 'さんだい', romaji: 'sandai'},
      {number: '4', kanji: '四台', reading: 'よんだい', romaji: 'yondai'},
      {number: '5', kanji: '五台', reading: 'ごだい', romaji: 'godai'},
      {number: '6', kanji: '六台', reading: 'ろくだい', romaji: 'rokudai'},
      {number: '7', kanji: '七台', reading: 'ななだい', romaji: 'nanadai'},
      {number: '8', kanji: '八台', reading: 'はちだい', romaji: 'hachidai'},
      {number: '9', kanji: '九台', reading: 'きゅうだい', romaji: 'kyūdai'},
      {number: '10', kanji: '十台', reading: 'じゅうだい', romaji: 'jūdai'},
      {number: '?', kanji: '何台', reading: 'なんだい', romaji: 'nandai'},
    ],
  },
  {
    id: 'counter-satsu',
    suffix: '〜冊',
    reading: '〜さつ',
    title: 'Livres, cahiers et magazines',
    category: 'Ouvrages reliés',
    description:
      'Pour compter tout ce qui est relié : livres, mangas, dictionnaires, cahiers, magazines.',
    tip: 'Avec un son en « S », les chiffres 1, 8 et 10 prennent un petit っ : いっさつ (1), はっさつ (8), じゅっさつ (10).',
    examples: ['本を 一冊 (いっさつ) 読みました。', 'ノートを 三冊 (さんさつ) 買いました。'],
    forms: [
      {number: '1', kanji: '一冊', reading: 'いっさつ', romaji: 'issatsu', irregular: true},
      {number: '2', kanji: '二冊', reading: 'にさつ', romaji: 'nisatsu'},
      {number: '3', kanji: '三冊', reading: 'さんさつ', romaji: 'sansatsu'},
      {number: '4', kanji: '四冊', reading: 'よんさつ', romaji: 'yonsatsu'},
      {number: '5', kanji: '五冊', reading: 'ごさつ', romaji: 'gosatsu'},
      {number: '6', kanji: '六冊', reading: 'ろくさつ', romaji: 'rokusatsu'},
      {number: '7', kanji: '七冊', reading: 'ななさつ', romaji: 'nanasatsu'},
      {number: '8', kanji: '八冊', reading: 'はっさつ', romaji: 'hassatsu', irregular: true},
      {number: '9', kanji: '九冊', reading: 'きゅうさつ', romaji: 'kyūsatsu'},
      {number: '10', kanji: '十冊', reading: 'じゅっさつ', romaji: 'jussatsu', irregular: true},
      {number: '?', kanji: '何冊', reading: 'なんさつ', romaji: 'nansatsu'},
    ],
  },
  {
    id: 'counter-hai',
    suffix: '〜杯',
    reading: '〜はい / ばい / ぱい',
    title: 'Tasses, verres et bols',
    category: 'Boissons et bols servis',
    description:
      'Pour commander ou compter des verres d’eau, tasses de café/thé, bols de riz ou de ramen.',
    tip: 'Suit exactement la même règle H → P / B que 〜本 et 〜匹 : いっぱい (1), さんばい (3), ろっぱい (6), はっぱい (8), じゅっぱい (10).',
    examples: ['コーヒーを 二杯 (にはい) ください。', '水を 一杯 (いっぱい) 飲みます。'],
    forms: [
      {number: '1', kanji: '一杯', reading: 'いっぱい', romaji: 'ippai', irregular: true},
      {number: '2', kanji: '二杯', reading: 'にはい', romaji: 'nihai'},
      {number: '3', kanji: '三杯', reading: 'さんばい', romaji: 'sanbai', irregular: true},
      {number: '4', kanji: '四杯', reading: 'よんはい', romaji: 'yonhai'},
      {number: '5', kanji: '五杯', reading: 'ごはい', romaji: 'gohai'},
      {number: '6', kanji: '六杯', reading: 'ろっぱい', romaji: 'roppai', irregular: true},
      {number: '7', kanji: '七杯', reading: 'ななはい', romaji: 'nanahai'},
      {number: '8', kanji: '八杯', reading: 'はっぱい', romaji: 'happai', irregular: true},
      {number: '9', kanji: '九杯', reading: 'きゅうはい', romaji: 'kyūhai'},
      {number: '10', kanji: '十杯', reading: 'じゅっぱい', romaji: 'juppai', irregular: true},
      {number: '?', kanji: '何杯', reading: 'なんばい', romaji: 'nanbai', irregular: true},
    ],
  },
  {
    id: 'counter-kai',
    suffix: '〜階',
    reading: '〜かい / がい',
    title: 'Étages d’un bâtiment',
    category: 'Architecture & lieux',
    description:
      'Indique les étages d’un immeuble ou magasin (1階 = rez-de-chaussée au Japon !).',
    tip: '1, 6, 8, 10 prennent un petit っ (いっかい, ろっかい, はっかい, じゅっかい) ; 3階 et 何階 se prononcent souvent さんがい et なんがい.',
    examples: ['レストランは 三階 (さんがい) です。', 'トイレは 一階 (いっかい) に あります。'],
    forms: [
      {number: '1', kanji: '一階', reading: 'いっかい', romaji: 'ikkai', irregular: true},
      {number: '2', kanji: '二階', reading: 'にかい', romaji: 'nikai'},
      {number: '3', kanji: '三階', reading: 'さんがい', romaji: 'sangai', irregular: true},
      {number: '4', kanji: '四階', reading: 'よんかい', romaji: 'yonkai'},
      {number: '5', kanji: '五階', reading: 'ごかい', romaji: 'gokai'},
      {number: '6', kanji: '六階', reading: 'ろっかい', romaji: 'rokkai', irregular: true},
      {number: '7', kanji: '七階', reading: 'ななかい', romaji: 'nanakai'},
      {number: '8', kanji: '八階', reading: 'はっかい', romaji: 'hakkai', irregular: true},
      {number: '9', kanji: '九階', reading: 'きゅうかい', romaji: 'kyūkai'},
      {number: '10', kanji: '十階', reading: 'じゅっかい', romaji: 'jukkai', irregular: true},
      {number: '?', kanji: '何階', reading: 'なんがい', romaji: 'nangai', irregular: true},
    ],
  },
];

export const COUNTER_QUIZ_POOL: CounterQuizQuestion[] = [
  {
    id: 'cq-1',
    counterId: 'counter-nin',
    promptFr: '2 personnes (deux étudiants)',
    contextJp: '学生が ＿＿ います。',
    correctReading: 'ふたり',
    correctKanji: '二人',
    options: ['ふたり', 'ににん', 'ふたつ', 'にまい'],
    explanation: 'Pour 2 personnes, on utilise la lecture native irrégulière ふたり (二人).',
  },
  {
    id: 'cq-2',
    counterId: 'counter-hon',
    promptFr: '1 stylo / 1 bouteille (objet long)',
    contextJp: 'ペンを ＿＿ ください。',
    correctReading: 'いっぽん',
    correctKanji: '一本',
    options: ['いっぽん', 'いちほん', 'いちまい', 'いっさつ'],
    explanation: 'Avec 〜本, le chiffre 1 provoque une gémination + son P : いっぽん (一本).',
  },
  {
    id: 'cq-3',
    counterId: 'counter-hon',
    promptFr: '3 bouteilles d’eau (objets cylindriques)',
    contextJp: '水を ＿＿ 買いました。',
    correctReading: 'さんぼん',
    correctKanji: '三本',
    options: ['さんぼん', 'さんほん', 'さんぽん', 'さんまい'],
    explanation: 'Après 3 (さん), le H de 〜本 se voise en B : さんぼん (三本).',
  },
  {
    id: 'cq-4',
    counterId: 'counter-mai',
    promptFr: '3 billets / 3 feuilles (objets plats)',
    contextJp: '切符を ＿＿ ください。',
    correctReading: 'さんまい',
    correctKanji: '三枚',
    options: ['さんまい', 'さんぼん', 'みっつ', 'さんさつ'],
    explanation: 'Les billets et feuilles sont plats : on utilise 〜枚 → さんまい (三枚).',
  },
  {
    id: 'cq-5',
    counterId: 'counter-hiki',
    promptFr: '1 petit animal (un chat)',
    contextJp: '猫が ＿＿ います。',
    correctReading: 'いっぴき',
    correctKanji: '一匹',
    options: ['いっぴき', 'いちひき', 'いっぽん', 'ひとり'],
    explanation: 'Pour les petits animaux (〜匹), 1 se prononce いっぴき (一匹).',
  },
  {
    id: 'cq-6',
    counterId: 'counter-satsu',
    promptFr: '1 livre / 1 manga (ouvrage relié)',
    contextJp: '本を ＿＿ 読みました。',
    correctReading: 'いっさつ',
    correctKanji: '一冊',
    options: ['いっさつ', 'いちさつ', 'いちまい', 'いっぽん'],
    explanation: 'Les livres se comptent avec 〜冊. 1 livre se contracte en いっさつ (一冊).',
  },
  {
    id: 'cq-7',
    counterId: 'counter-hai',
    promptFr: '1 tasse de café / 1 verre',
    contextJp: 'コーヒーを ＿＿ お願いします。',
    correctReading: 'いっぱい',
    correctKanji: '一杯',
    options: ['いっぱい', 'いちはい', 'いっぽん', 'ひとつ'],
    explanation: 'Les tasses et verres utilisent 〜杯 : 1 tasse = いっぱい (一杯).',
  },
  {
    id: 'cq-8',
    counterId: 'counter-tsu',
    promptFr: '3 objets généraux (ex. 3 pommes)',
    contextJp: 'りんごを ＿＿ ください。',
    correctReading: 'みっつ',
    correctKanji: '三つ',
    options: ['みっつ', 'さんつ', 'よっつ', 'むっつ'],
    explanation: 'Dans la série universelle 〜つ, 3 se dit みっつ (三つ) et 6 se dit むっつ (六つ).',
  },
  {
    id: 'cq-9',
    counterId: 'counter-kai',
    promptFr: 'Le 3e étage d’un bâtiment',
    contextJp: 'レストランは ＿＿ です。',
    correctReading: 'さんがい',
    correctKanji: '三階',
    options: ['さんがい', 'さんかい', 'さんだい', 'さんまい'],
    explanation: 'Avec 〜階 (étage), le chiffre 3 entraîne le voisement : さんがい (三階).',
  },
  {
    id: 'cq-10',
    counterId: 'counter-dai',
    promptFr: '2 voitures / 2 ordinateurs',
    contextJp: '車が ＿＿ あります。',
    correctReading: 'にだい',
    correctKanji: '二台',
    options: ['にだい', 'にまい', 'にほん', 'ふたつ'],
    explanation: 'Les véhicules et machines se comptent avec le compteur régulier 〜台 : にだい (二台).',
  },
  {
    id: 'cq-11',
    counterId: 'counter-nin',
    promptFr: '4 personnes',
    contextJp: '家族は ＿＿ です。',
    correctReading: 'よにん',
    correctKanji: '四人',
    options: ['よにん', 'よんにん', 'しにん', 'よっつ'],
    explanation: 'Attention : 4 personnes se prononce よにん (四人), sans le « ん » intermédiaire !',
  },
  {
    id: 'cq-12',
    counterId: 'counter-hon',
    promptFr: '6 crayons / 6 bouteilles',
    contextJp: '鉛筆が ＿＿ あります。',
    correctReading: 'ろっぽん',
    correctKanji: '六本',
    options: ['ろっぽん', 'ろくほん', 'ろくぼん', 'ろっぴき'],
    explanation: 'Avec 6 (ろく) + 〜本, « ku + ho » se contracte en ろっぽん (六本).',
  },
];

export const PARTICLE_COMPARISONS: ParticleComparisonPair[] = [
  {
    id: 'pair-wa-ga',
    title: 'は (wa) vs が (ga)',
    subtitle: 'Thème de la phrase vs Sujet mis en focus / existence',
    summaryTip:
      'Utilisez は pour poser le cadre connu (« En ce qui concerne X… ») ou exprimer un contraste. Utilisez が pour introduire une information nouvelle, avec あります/います, ou pour exprimer goûts et capacités (好き・上手・わかります).',
    left: {
      particle: 'は',
      romaji: 'wa',
      role: 'Thème connu & Contraste',
      keyRule: 'Présente le thème général dont on va parler (« Quant à X… »).',
      whenToUse: [
        'Présenter quelqu’un ou définir une identité (私は学生です)',
        'Parler d’un sujet déjà connu dans la conversation',
        'Marquer une opposition entre deux éléments (肉は食べますが、魚は…)',
      ],
      exampleJp: '私は フランス人です。',
      exampleReading: 'わたしは フランスじんです。',
      exampleFr: 'En ce qui me concerne, je suis français(e).',
    },
    right: {
      particle: 'が',
      romaji: 'ga',
      role: 'Sujet précis, Existence & Goûts',
      keyRule: 'Identifie précisément le sujet ou l’objet d’un état.',
      whenToUse: [
        'Avec les verbes de présence あります / います (猫がいます)',
        'Avec 好き (aimer), 嫌い, 上手 (doué), わかります (comprendre), 欲しい',
        'Après un mot interrogatif sujet (だれが 来ますか)',
      ],
      exampleJp: '私は 日本語が 好きです。',
      exampleReading: 'わたしは にほんごが すきです。',
      exampleFr: 'Moi (thème は), j’aime le japonais (objet du goût が).',
    },
    quiz: [
      {
        id: 'wg-1',
        sentenceBefore: '部屋に 猫 ',
        sentenceAfter: ' います。',
        reading: 'へやに ねこ [が] います。',
        translation: 'Il y a un chat dans la chambre.',
        correctParticle: 'が',
        options: ['は', 'が'],
        explanation: 'Avec les verbes d’existence います et あります, le sujet qui existe est marqué par が.',
      },
      {
        id: 'wg-2',
        sentenceBefore: '私 ',
        sentenceAfter: ' 会社員です。',
        reading: 'わたし [は] かいしゃいんです。',
        translation: 'Je suis employé(e) d’entreprise.',
        correctParticle: 'は',
        options: ['は', 'が'],
        explanation: 'Pour se présenter et poser le thème de la phrase (« Quant à moi… »), on utilise は.',
      },
      {
        id: 'wg-3',
        sentenceBefore: '田中さんは フランス語 ',
        sentenceAfter: ' わかります。',
        reading: 'たなかさんは フランスご [が] わかります。',
        translation: 'M. Tanaka comprend le français.',
        correctParticle: 'が',
        options: ['は', 'が'],
        explanation: 'Le verbe d’état わかります (comprendre) construit toujours son objet avec la particule が.',
      },
      {
        id: 'wg-4',
        sentenceBefore: 'だれ ',
        sentenceAfter: ' 来ましたか。',
        reading: 'だれ [が] きましたか。',
        translation: 'Qui est venu ?',
        correctParticle: 'が',
        options: ['は', 'が'],
        explanation: 'Un pronom interrogatif sujet (だれ, なに, どれ) est toujours suivi de が, jamais de は.',
      },
      {
        id: 'wg-5',
        sentenceBefore: 'コーヒー ',
        sentenceAfter: ' 飲みますが、紅茶は 飲みません。',
        reading: 'コーヒー [は] のみますが、こうちゃは のみません。',
        translation: 'Je bois du café, mais je ne bois pas de thé noir.',
        correctParticle: 'は',
        options: ['は', 'が'],
        explanation: 'Ici は sert à mettre en contraste deux éléments (コーヒーは … 紅茶は …).',
      },
    ],
  },
  {
    id: 'pair-ni-de',
    title: 'に (ni) vs で (de)',
    subtitle: 'Lieu d’existence statique vs Lieu d’action active',
    summaryTip:
      'Astuce infaillible : si la phrase dit simplement que quelque chose « se trouve / existe » (あります・います・住んでいます) ou indique la destination d’un déplacement → に. Si une action se déroule à cet endroit (manger, travailler, acheter, étudier) → で.',
    left: {
      particle: 'に',
      romaji: 'ni',
      role: 'Existence statique, Destination & Heure',
      keyRule: 'Indique où quelque chose se trouve (statique) ou le point d’arrivée.',
      whenToUse: [
        'Lieu de présence avec あります / います (机の上に本があります)',
        'Destination d’un déplacement avec 行きます / 来ます / 帰ります',
        'Heure ou jour précis (七時に 起きます)',
      ],
      exampleJp: '駅に 友だちが います。',
      exampleReading: 'えきに ともだちが います。',
      exampleFr: 'Mon ami se trouve à la gare (présence statique).',
    },
    right: {
      particle: 'で',
      romaji: 'de',
      role: 'Lieu de l’action & Moyen/Outil',
      keyRule: 'Indique le théâtre où se déroule une action dynamique (ou l’outil utilisé).',
      whenToUse: [
        'Lieu où l’on fait une activité : 食べます, 勉強します, 買います, 働きます',
        'Moyen de transport (電車で 行きます)',
        'Outil, ustensile ou langue utilisée (日本語で 話します)',
      ],
      exampleJp: 'レストランで 昼ごはんを 食べます。',
      exampleReading: 'レストランで ひるごはんを たべます。',
      exampleFr: 'Je déjeune au restaurant (lieu de l’action de manger).',
    },
    quiz: [
      {
        id: 'nd-1',
        sentenceBefore: '図書館 ',
        sentenceAfter: ' 勉強します。',
        reading: 'としょかん [で] べんきょうします。',
        translation: 'J’étudie à la bibliothèque.',
        correctParticle: 'で',
        options: ['に', 'で'],
        explanation: '勉強します (étudier) est une action active qui se déroule dans un lieu : on utilise で.',
      },
      {
        id: 'nd-2',
        sentenceBefore: '庭 ',
        sentenceAfter: ' 犬が います。',
        reading: 'にわ [に] いぬが います。',
        translation: 'Il y a un chien dans le jardin.',
        correctParticle: 'に',
        options: ['に', 'で'],
        explanation: 'Avec います (se trouver / exister), le lieu d’existence statique prend la particule に.',
      },
      {
        id: 'nd-3',
        sentenceBefore: 'スーパー ',
        sentenceAfter: ' 野菜を 買いました。',
        reading: 'スーパー [で] やさいを かいました。',
        translation: 'J’ai acheté des légumes au supermarché.',
        correctParticle: 'で',
        options: ['に', 'で'],
        explanation: 'Acheter (買いました) est une action effectuée au supermarché → particule で.',
      },
      {
        id: 'nd-4',
        sentenceBefore: '明日 京都 ',
        sentenceAfter: ' 行きます。',
        reading: 'あした きょうと [に] いきます。',
        translation: 'Demain, je vais à Kyoto.',
        correctParticle: 'に',
        options: ['に', 'で'],
        explanation: 'Kyoto est la destination du verbe de mouvement 行きます : on utilise に (et non で).',
      },
      {
        id: 'nd-5',
        sentenceBefore: 'バス ',
        sentenceAfter: ' 会社へ 行きます。',
        reading: 'バス [で] かいしゃへ いきます。',
        translation: 'Je vais au bureau en bus.',
        correctParticle: 'で',
        options: ['に', 'で'],
        explanation: 'Le moyen de transport (バス) est toujours marqué par la particule で.',
      },
    ],
  },
  {
    id: 'pair-e-ni',
    title: 'へ (e) vs に (ni)',
    subtitle: 'Direction du mouvement vs Point précis / Heure / Cible',
    summaryTip:
      'Avec 行きます・来ます・帰ります, へ et に sont tous deux possibles (へ insiste sur le cap/la direction, に sur le point d’arrivée). Mais seuls に peut marquer l’heure (6時に), le destinataire (友だちに会う) ou le lieu d’existence (部屋にいる) !',
    left: {
      particle: 'へ',
      romaji: 'e (écrit へ)',
      role: 'Direction & Cap d’un déplacement',
      keyRule: 'S’utilise uniquement avec un mouvement orienté vers un lieu (« en direction de »).',
      whenToUse: [
        'Avec 行きます (aller), 来ます (venir), 帰ります (rentrer)',
        'Met l’accent sur le trajet ou l’orientation vers une destination',
        'Ne s’utilise JAMAIS pour l’heure ni avec あります/います',
      ],
      exampleJp: '来月 日本へ 行きます。',
      exampleReading: 'らいげつ にほんへ いきます。',
      exampleFr: 'Le mois prochain, je pars au Japon (cap / direction).',
    },
    right: {
      particle: 'に',
      romaji: 'ni',
      role: 'Cible précise, Heure, Destinataire & Existence',
      keyRule: 'Marque un point précis dans le temps, dans l’espace ou la personne cible.',
      whenToUse: [
        'Heure / date précise (八時に 起きます)',
        'Entrer / monter dans un lieu ou véhicule (電車に 乗ります)',
        'Rencontrer ou donner à quelqu’un (友だちに 会います)',
      ],
      exampleJp: '毎朝 七時に 起きます。',
      exampleReading: 'まいあさ しちじに おきます。',
      exampleFr: 'Je me lève tous les matins à 7 heures.',
    },
    quiz: [
      {
        id: 'en-1',
        sentenceBefore: '毎晩 十一時 ',
        sentenceAfter: ' 寝ます。',
        reading: 'まいばん じゅういちじ [に] ねます。',
        translation: 'Je me couche tous les soirs à 23 h.',
        correctParticle: 'に',
        options: ['へ', 'に'],
        explanation: 'L’heure précise est toujours marquée par に (jamais par へ).',
      },
      {
        id: 'en-2',
        sentenceBefore: '駅で 電車 ',
        sentenceAfter: ' 乗ります。',
        reading: 'えきで でんしゃ [に] のります。',
        translation: 'Je monte dans le train à la gare.',
        correctParticle: 'に',
        options: ['へ', 'に'],
        explanation: 'Le verbe 乗ります (monter dans un véhicule) exige toujours la particule に.',
      },
      {
        id: 'en-3',
        sentenceBefore: '日曜日 友だち ',
        sentenceAfter: ' 会いました。',
        reading: 'にちようび ともだち [に] あいました。',
        translation: 'J’ai rencontré un ami dimanche.',
        correctParticle: 'に',
        options: ['へ', 'に'],
        explanation: 'Avec 会います (rencontrer quelqu’un), la personne rencontrée est marquée par に.',
      },
      {
        id: 'en-4',
        sentenceBefore: 'これから 東京の 方向 ',
        sentenceAfter: ' 向かいます。',
        reading: 'これから とうきょうの ほうこう [へ] むかいます。',
        translation: 'Je me dirige maintenant en direction de Tokyo.',
        correctParticle: 'へ',
        options: ['へ', 'に'],
        explanation: 'Quand on exprime la direction / le cap (« en direction de »), へ est la particule idéale.',
      },
      {
        id: 'en-5',
        sentenceBefore: '机の上 ',
        sentenceAfter: ' 辞書が あります。',
        reading: 'つくえのうえ [に] じしょが あります。',
        translation: 'Il y a un dictionnaire sur le bureau.',
        correctParticle: 'に',
        options: ['へ', 'に'],
        explanation: 'L’emplacement d’un objet avec あります utilise obligatoirement に.',
      },
    ],
  },
  {
    id: 'pair-to-ya',
    title: 'と (to) vs や (ya)',
    subtitle: 'Liste exhaustive (« et ») vs Liste d’exemples (« entre autres »)',
    summaryTip:
      'Utilisez と quand vous citez TOUS les éléments (A et B, rien d’autre). Utilisez や (souvent accompagné de など) quand vous ne donnez que quelques exemples parmi d’autres (« A, B, etc. »).',
    left: {
      particle: 'と',
      romaji: 'to',
      role: 'Énumération complète + « Avec »',
      keyRule: 'Relie tous les noms d’une liste fermée, ou indique avec qui on fait l’action.',
      whenToUse: [
        'Citer une liste complète (A と B を買いました = j’ai acheté A et B uniquement)',
        'Indiquer l’accompagnement : 友だちと 行きます (aller avec un ami)',
      ],
      exampleJp: 'パンと 卵を 食べました。',
      exampleReading: 'パンと たまごを たべました。',
      exampleFr: 'J’ai mangé du pain et un œuf (liste complète).',
    },
    right: {
      particle: 'や',
      romaji: 'ya',
      role: 'Énumération partielle (« A, B, etc. »)',
      keyRule: 'Cite quelques exemples représentatifs dans un ensemble plus large.',
      whenToUse: [
        'Donner des exemples non exhaustifs (A や B)',
        'S’associe très souvent à など (etc.) : 本や 雑誌などを 読みます',
      ],
      exampleJp: 'かばんの中に ペンや ノートなどが あります。',
      exampleReading: 'かばんのなかに ペンや ノートなどが あります。',
      exampleFr: 'Dans mon sac, il y a entre autres des stylos et des cahiers.',
    },
    quiz: [
      {
        id: 'ty-1',
        sentenceBefore: '机の上に パソコン ',
        sentenceAfter: ' 電話などが あります。',
        reading: 'つくえのうえに パソコン [や] でんわなどが あります。',
        translation: 'Sur le bureau, il y a un ordinateur, un téléphone, etc.',
        correctParticle: 'や',
        options: ['と', 'や'],
        explanation: 'La présence de など (« etc. ») indique une liste d’exemples non exhaustive : on utilise や.',
      },
      {
        id: 'ty-2',
        sentenceBefore: '昨日 家族 ',
        sentenceAfter: ' 映画を 見ました。',
        reading: 'きのう かぞく [と] えいがを みました。',
        translation: 'Hier, j’ai regardé un film avec ma famille.',
        correctParticle: 'と',
        options: ['と', 'や'],
        explanation: 'Pour dire « avec quelqu’un » (accompagnement), seule la particule と est possible.',
      },
      {
        id: 'ty-3',
        sentenceBefore: '日本の 食べ物では 寿司 ',
        sentenceAfter: ' ラーメンなどが 好きです。',
        reading: 'にほんの たべものでは すし [や] ラーメンなどが すきです。',
        translation: 'Parmi les plats japonais, j’aime les sushis, les ramens, etc.',
        correctParticle: 'や',
        options: ['と', 'や'],
        explanation: 'On cite quelques exemples parmi d’autres avec など → particule や.',
      },
      {
        id: 'ty-4',
        sentenceBefore: '休みは 土曜日 ',
        sentenceAfter: ' 日曜日だけです。',
        reading: 'やすみは どようび [と] にちようびだけです。',
        translation: 'Mes jours de congé sont uniquement le samedi et le dimanche.',
        correctParticle: 'と',
        options: ['と', 'や'],
        explanation: 'Le mot だけ (« uniquement ») montre que la liste est exhaustive : on utilise と.',
      },
      {
        id: 'ty-5',
        sentenceBefore: '母 ',
        sentenceAfter: ' いっしょに 買い物しました。',
        reading: 'はは [と] いっしょに かいものしました。',
        translation: 'J’ai fait les courses ensemble avec ma mère.',
        correctParticle: 'と',
        options: ['と', 'や'],
        explanation: 'L’expression « 〜といっしょに » (ensemble avec…) utilise toujours la particule と.',
      },
    ],
  },
  {
    id: 'pair-kara-made',
    title: 'から (kara) vs まで (made)',
    subtitle: 'Point de départ (« depuis / à partir de ») vs Point d’arrivée (« jusqu’à »)',
    summaryTip:
      'から indique toujours l’origine (dans le temps ou l’espace) ou la cause (« parce que » en fin de proposition). まで indique la limite finale (« jusqu’à »). Ensemble : A から B まで = de A à B.',
    left: {
      particle: 'から',
      romaji: 'kara',
      role: 'Point de départ & Origine',
      keyRule: 'Indique le début d’une plage horaire ou le lieu de provenance.',
      whenToUse: [
        'Heure de début : 九時から 働きます (travailler à partir de 9 h)',
        'Provenance : フランスから 来ました (je viens de France)',
        'Après une phrase : exprime la cause (« parce que »)',
      ],
      exampleJp: '授業は 九時から 始まります。',
      exampleReading: 'じゅぎょうは くじから はじまります。',
      exampleFr: 'Le cours commence à partir de 9 heures.',
    },
    right: {
      particle: 'まで',
      romaji: 'made',
      role: 'Limite finale (« jusqu’à »)',
      keyRule: 'Indique la fin d’une durée ou le terme d’un trajet.',
      whenToUse: [
        'Heure de fin : 五時まで 勉強します (étudier jusqu’à 17 h)',
        'Terme d’un déplacement : 駅まで 歩きます (marcher jusqu’à la gare)',
        'Souvent combiné avec から : 月曜日から 金曜日まで',
      ],
      exampleJp: '銀行は 三時までです。',
      exampleReading: 'ぎんこうは さんじまでです。',
      exampleFr: 'La banque est ouverte jusqu’à 15 heures.',
    },
    quiz: [
      {
        id: 'km-1',
        sentenceBefore: '私は パリ ',
        sentenceAfter: ' 来ました。',
        reading: 'わたしは パリ [から] きました。',
        translation: 'Je viens de Paris.',
        correctParticle: 'から',
        options: ['から', 'まで'],
        explanation: 'Pour indiquer sa ville ou son pays d’origine avec 来ました, on utilise から.',
      },
      {
        id: 'km-2',
        sentenceBefore: '家から 駅 ',
        sentenceAfter: ' 歩いて 十分です。',
        reading: 'いえから えき [まで] あるいて じゅっぷんです。',
        translation: 'Il faut 10 minutes à pied de la maison jusqu’à la gare.',
        correctParticle: 'まで',
        options: ['から', 'まで'],
        explanation: '家から marque le départ (« de la maison »), donc 駅まで marque l’arrivée (« jusqu’à la gare »).',
      },
      {
        id: 'km-3',
        sentenceBefore: '昼休みは 十二時 ',
        sentenceAfter: ' 一時までです。',
        reading: 'ひるやすみは じゅうにじ [から] いちじまでです。',
        translation: 'La pause déjeuner est de 12 h à 13 h.',
        correctParticle: 'から',
        options: ['から', 'まで'],
        explanation: '12 h est le début de la plage horaire (十二時から 一時まで).',
      },
      {
        id: 'km-4',
        sentenceBefore: 'きのうは 夜遅く ',
        sentenceAfter: ' 仕事を しました。',
        reading: 'きのうは よるおそく [まで] しごとを しました。',
        translation: 'Hier, j’ai travaillé jusque tard le soir.',
        correctParticle: 'まで',
        options: ['から', 'まで'],
        explanation: '« Jusque tard le soir » exprime la limite finale de l’action → まで.',
      },
      {
        id: 'km-5',
        sentenceBefore: '今から テストが 始まります ',
        sentenceAfter: ' 静かに してください。',
        reading: 'いまから テストが はじまります [から] しずかに してください。',
        translation: 'Comme le test va commencer maintenant, faites silence s’il vous plaît.',
        correctParticle: 'から',
        options: ['から', 'まで'],
        explanation: 'Après un verbe (始まりますから), から signifie « parce que / comme ».',
      },
    ],
  },
];
