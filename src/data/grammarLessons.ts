export interface GrammarExample {
  jp: string;
  translation?: string;
  replyJp?: string;
  replyTranslation?: string;
}

export interface GrammarTable {
  title?: string;
  headers: string[];
  rows: string[][];
}

export interface GrammarPoint {
  number: string;
  formula: string;
  summary?: string;
  notes?: string[];
  exceptions?: string[];
  tables?: GrammarTable[];
  examples?: GrammarExample[];
}

export interface GrammarQuizQuestion {
  prompt: string;
  sentenceBefore: string;
  sentenceAfter: string;
  options: string[];
  answer: string;
  explanation: string;
  fullAudioJp: string;
}

export interface GrammarLesson {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  vocabListId: string;
  points: GrammarPoint[];
  quiz: GrammarQuizQuestion[];
}

export const GRAMMAR_LESSONS: GrammarLesson[] = [
  {
    id: 'grammar-l1',
    number: 1,
    title: 'Leçon 1 — Grammaire',
    subtitle: 'Phrase nominale (は / です), négation, interrogation (か), も et の',
    vocabListId: 'jp-lecon-1',
    points: [
      {
        number: '①',
        formula: 'N1 は N2 です。',
        summary: '(N = Nom) → « N1 est N2 »',
        notes: [
          'は : c’est une particule (qui relie les mots) indiquant que N1 est le thème / sujet de la phrase (se prononce « wa »).',
          'です : fonctionne comme un verbe (« être ») et se place toujours à la fin de la phrase.',
        ],
        examples: [
          {
            jp: 'わたし は にほんじん です。',
            translation: 'Je suis japonais(e).',
          },
        ],
      },
      {
        number: '②',
        formula: 'N1 は N2 じゃありません（ではありません : vers. polie）。',
        summary: 'La forme négative de です (« N1 n’est pas N2 »).',
        examples: [
          {
            jp: 'わたし は にほんじん じゃありません。',
            translation: 'Je ne suis pas japonais(e).',
          },
        ],
      },
      {
        number: '③',
        formula: 'P か。 (P = Phrase)',
        summary: 'La phrase interrogative.',
        notes: [
          'か placé à la fin de la phrase signifie que la phrase est interrogative.',
          'Les mots et l’ordre des mots ne changent pas.',
        ],
        examples: [
          {
            jp: 'あなた は にほんじん ですか。',
            translation: 'Êtes-vous japonais(e) ?',
          },
        ],
      },
      {
        number: '④',
        formula: 'N1 も N2 です。',
        summary: '« N1 est aussi N2 »',
        notes: [
          'Placer も à la place de は indique « aussi ».',
        ],
        examples: [
          {
            jp: 'わたし も にほんじん です。',
            translation: 'Je suis aussi japonais(e).',
          },
        ],
      },
      {
        number: '⑤',
        formula: 'N1 の N2',
        summary: '« N2 de N1 »',
        notes: [
          'の indique l’appartenance (« de »), mais attention : il faut traduire à l’envers du français.',
        ],
        examples: [
          {
            jp: 'にほんご の がくせい',
            translation: 'L’étudiant de japonais.',
          },
        ],
      },
    ],
    quiz: [
      {
        prompt: 'Complétez pour dire « Je suis étudiant » :',
        sentenceBefore: 'わたし ',
        sentenceAfter: ' がくせい です。',
        options: ['は', 'の', 'か', 'を'],
        answer: 'は',
        explanation: 'La particule は marque le thème / sujet N1 devant N2 です.',
        fullAudioJp: 'わたしはがくせいです。',
      },
      {
        prompt: 'Complétez pour dire « Je suis aussi japonais(e) » :',
        sentenceBefore: 'わたし ',
        sentenceAfter: ' にほんじん です。',
        options: ['も', 'は', 'の', 'か'],
        answer: 'も',
        explanation: 'も remplace は pour indiquer « aussi ».',
        fullAudioJp: 'わたしもにほんじんです。',
      },
      {
        prompt: 'Complétez pour dire « L’étudiant de japonais » :',
        sentenceBefore: 'にほんご ',
        sentenceAfter: ' がくせい',
        options: ['の', 'は', 'も', 'か'],
        answer: 'の',
        explanation: 'N1 の N2 signifie « N2 de N1 » (ordre inversé par rapport au français).',
        fullAudioJp: 'にほんごのがくせい',
      },
      {
        prompt: 'Mettez la phrase à la forme négative (« Je ne suis pas japonais ») :',
        sentenceBefore: 'わたし は にほんじん ',
        sentenceAfter: '。',
        options: ['じゃありません', 'です', 'ですか', 'ません'],
        answer: 'じゃありません',
        explanation: 'La forme négative de です est じゃありません (ou ではありません en version plus polie).',
        fullAudioJp: 'わたしはにほんじんじゃありません。',
      },
      {
        prompt: 'Transformez en question (« Êtes-vous japonais ? ») :',
        sentenceBefore: 'あなた は にほんじん です',
        sentenceAfter: '。',
        options: ['か', 'は', 'も', 'の'],
        answer: 'か',
        explanation: 'Placer か à la fin de la phrase la rend interrogative sans changer l’ordre des mots.',
        fullAudioJp: 'あなたはにほんじんですか。',
      },
      {
        prompt: 'Quelle est la forme négative la plus polie de です ?',
        sentenceBefore: 'わたし は せんせい ',
        sentenceAfter: '。',
        options: ['ではありません', 'じゃです', 'ですか', 'ありませんか'],
        answer: 'ではありません',
        explanation: 'ではありません est la version plus polie de じゃありません.',
        fullAudioJp: 'わたしはせんせいではありません。',
      },
      {
        prompt: 'Complétez pour dire « Un employé d’IMC » (N1 の N2) :',
        sentenceBefore: 'IMC の ',
        sentenceAfter: ' です。',
        options: ['しゃいん', 'だいがく', 'でんき', 'なんさい'],
        answer: 'しゃいん',
        explanation: 'Avec の, le possesseur/l’organisation (IMC) précède le nom (しゃいん).',
        fullAudioJp: 'アイエムシーのしゃいんです。',
      },
      {
        prompt: 'Quel suffixe ajoute-t-on à un nom de pays pour indiquer la nationalité ?',
        sentenceBefore: 'わたし は フランス',
        sentenceAfter: ' です。',
        options: ['じん', 'さい', 'さん', 'ご'],
        answer: 'じん',
        explanation: 'Pays + じん indique l’habitant / la nationalité (フランスじん = Français).',
        fullAudioJp: 'わたしはフランスじんです。',
      },
      {
        prompt: 'Comment demander « Qui est cette personne ? » :',
        sentenceBefore: 'あのひと は ',
        sentenceAfter: ' ですか。',
        options: ['だれ', 'なんさい', 'いいえ', 'はい'],
        answer: 'だれ',
        explanation: 'だれ signifie « qui ».',
        fullAudioJp: 'あのひとはだれですか。',
      },
      {
        prompt: 'Comment demander poliment « Quel âge avez-vous ? » :',
        sentenceBefore: 'あなた は ',
        sentenceAfter: ' ですか。',
        options: ['なんさい', 'だれ', '〜じん', 'みなさん'],
        answer: 'なんさい',
        explanation: 'なんさい signifie « quel âge » et 〜さい indique les années d’âge.',
        fullAudioJp: 'あなたはなんさいですか。',
      },
    ],
  },
  {
    id: 'grammar-l2',
    number: 2,
    title: 'Leçon 2 — Grammaire',
    subtitle: 'Démonstratifs これ/それ/あれ et この/その/あの, choix (P1か、P2か), の',
    vocabListId: 'jp-lecon-2',
    points: [
      {
        number: '①',
        formula: 'Démonstratifs en japonais',
        notes: [
          '1) これ／それ／あれ : ceci / cela (s’emploient seuls comme noms).',
          '2) この／その／あの ＋ N : ce / cette + Nom (toujours suivis d’un nom).',
          'Famille KO (これ／この) : près de moi (locuteur).',
          'Famille SO (それ／その) : près de toi (interlocuteur, loin de moi).',
          'Famille A (あれ／あの) : loin de nous deux.',
        ],
      },
      {
        number: '②',
        formula: 'これ（それ／あれ）は N です。 / ？：これは N ですか。',
        summary: '« C’est un N » / « Est-ce que c’est un N ? »',
        examples: [
          {
            jp: 'これは ほん ですか。',
            translation: 'Est-ce que ceci est un livre ?',
            replyJp: 'はい、そうです。 / いいえ、そうじゃありません。',
            replyTranslation: 'Oui, c’est bien cela. / Non, ce n’est pas cela.',
          },
        ],
      },
      {
        number: '③',
        formula: 'P1 か、P2 か。',
        summary: 'Question alternative (« est-ce P1 ou P2 ? »).',
        notes: [
          'Cette structure est employée quand on a une idée des réponses possibles mais que l’on veut connaître la réponse exacte.',
        ],
        examples: [
          {
            jp: 'それは 「シ」 ですか、「ツ」 ですか。',
            translation: 'Est-ce que c’est « シ » ou « ツ » ?',
            replyJp: 'これは 「シ」 です。',
            replyTranslation: 'C’est « シ ».',
          },
        ],
      },
      {
        number: '④',
        formula: 'N1 の N2 (appartenance « N2 de N1 »)',
        summary: 'Appartenance, possession et contenu.',
        examples: [
          {
            jp: 'IMC の しゃいん',
            translation: 'Employé d’IMC.',
          },
          {
            jp: 'わたし の ほん',
            translation: 'Mon livre (le livre de moi).',
          },
          {
            jp: 'これは だれの ほん ですか。',
            translation: 'C’est le livre de qui ?',
            replyJp: 'わたしの（ほん）です。',
            replyTranslation: 'C’est mon livre (= c’est le mien).',
          },
          {
            jp: 'これは なんの ほん ですか。',
            translation: 'C’est un livre de quoi ?',
            replyJp: 'にほんご の ほん です。',
            replyTranslation: 'C’est un livre de japonais.',
          },
        ],
      },
    ],
    quiz: [
      {
        prompt: 'Pour désigner un objet proche de vous suivi d’un nom (« ce livre ») :',
        sentenceBefore: '',
        sentenceAfter: ' ほん は わたし の です。',
        options: ['この', 'これ', 'その', 'あれ'],
        answer: 'この',
        explanation: 'Devant un nom, on utilise この／その／あの. La famille KO désigne ce qui est près de moi.',
        fullAudioJp: 'このほんはわたしのです。',
      },
      {
        prompt: 'Comment répondre « Oui, c’est bien cela » à これは ほん ですか ？',
        sentenceBefore: 'はい、',
        sentenceAfter: '。',
        options: ['そうです', 'そうじゃありません', 'これです', 'なんのです'],
        answer: 'そうです',
        explanation: 'はい、そうです signifie « Oui, c’est bien cela ».',
        fullAudioJp: 'はい、そうです。',
      },
      {
        prompt: 'Pour demander « C’est le livre de qui ? » :',
        sentenceBefore: 'これは ',
        sentenceAfter: ' ほん ですか。',
        options: ['だれの', 'なんの', 'どれの', 'どこの'],
        answer: 'だれの',
        explanation: 'だれの signifie « de qui » (appartenance à une personne).',
        fullAudioJp: 'これはだれのほんですか。',
      },
      {
        prompt: 'Pour désigner un objet proche de votre interlocuteur sans nom après (« cela ») :',
        sentenceBefore: '',
        sentenceAfter: ' は じしょ です。',
        options: ['それ', 'その', 'これ', 'あの'],
        answer: 'それ',
        explanation: 'Sans nom derrière, on emploie これ／それ／あれ. La famille SO est près de l’interlocuteur.',
        fullAudioJp: 'それはじしょです。',
      },
      {
        prompt: 'Pour désigner un objet loin de vous deux suivi d’un nom (« ce sac là-bas ») :',
        sentenceBefore: '',
        sentenceAfter: ' かばん は だれの ですか。',
        options: ['あの', 'あれ', 'この', 'それ'],
        answer: 'あの',
        explanation: 'La famille A désigne ce qui est loin de nous deux ; devant un nom, on utilise あの.',
        fullAudioJp: 'あのかばんはだれのですか。',
      },
      {
        prompt: 'Comment répondre « Non, ce n’est pas cela » ?',
        sentenceBefore: 'いいえ、',
        sentenceAfter: '。',
        options: ['そうじゃありません', 'そうです', 'これじゃありません', 'なんですか'],
        answer: 'そうじゃありません',
        explanation: 'La réponse négative standard est いいえ、そうじゃありません.',
        fullAudioJp: 'いいえ、そうじゃありません。',
      },
      {
        prompt: 'Complétez la question alternative « Est-ce un シ ou un ツ ? » :',
        sentenceBefore: 'それは 「シ」 です',
        sentenceAfter: '、「ツ」 ですか。',
        options: ['か', 'の', 'は', 'も'],
        answer: 'か',
        explanation: 'La structure alternative est P1 か、P2 か。',
        fullAudioJp: 'それはシですか、ツですか。',
      },
      {
        prompt: 'Pour demander le sujet d’un livre (« C’est un livre de quoi ? ») :',
        sentenceBefore: 'これは ',
        sentenceAfter: ' ほん ですか。',
        options: ['なんの', 'だれの', 'どこの', 'どれの'],
        answer: 'なんの',
        explanation: 'なんの + nom demande le contenu ou le thème (ex. にほんご の ほん).',
        fullAudioJp: 'これはなんのほんですか。',
      },
      {
        prompt: 'Pour dire « C’est le mien » (en omettant ほん déjà connu) :',
        sentenceBefore: 'それは ',
        sentenceAfter: ' です。',
        options: ['わたしの', 'わたしは', 'わたし', 'わたしも'],
        answer: 'わたしの',
        explanation: 'わたしの（ほん）です peut être abrégé en わたしの です (« c’est le mien »).',
        fullAudioJp: 'それはわたしのです。',
      },
      {
        prompt: 'Pour désigner un objet proche de vous seul (sans nom juste après) :',
        sentenceBefore: '',
        sentenceAfter: ' は わたし の とけい です。',
        options: ['これ', 'この', 'それ', 'あれ'],
        answer: 'これ',
        explanation: 'これ (« ceci ») s’emploie seul devant は pour un objet proche du locuteur.',
        fullAudioJp: 'これはわたしのとけいです。',
      },
    ],
  },
  {
    id: 'grammar-l3',
    number: 3,
    title: 'Leçon 3 — Grammaire',
    subtitle: 'Démonstratifs de lieu (ここ/そこ/あそこ), どこ/どちら, origine (の) et préfixe お',
    vocabListId: 'jp-lecon-3',
    points: [
      {
        number: '①',
        formula: 'ここ／そこ／あそこ et こちら／そちら／あちら',
        summary: 'Démonstratifs de lieu et de direction (forme polie).',
        notes: [
          'ここ／そこ／あそこ : démonstratifs de lieu.',
          'こちら／そちら／あちら : montrent la direction (« vers… »), et s’emploient aussi pour les lieux dans un sens plus poli.',
          'Quand le locuteur considère que l’interlocuteur se trouve dans le même endroit : l’endroit où se trouvent les deux = ここ ; un endroit un peu éloigné = そこ ; un endroit beaucoup plus loin = あそこ.',
        ],
        tables: [
          {
            title: 'Résumé des démonstratifs en japonais (KO / SO / A / DO)',
            headers: ['Famille', 'ceci / cela', '+ N', 'lieu', 'direction / lieu poli'],
            rows: [
              ['こ', 'これ', 'この', 'ここ', 'こちら'],
              ['そ', 'それ', 'その', 'そこ', 'そちら'],
              ['あ', 'あれ', 'あの', 'あそこ', 'あちら'],
              ['ど', '（どれ）', '（どの）', 'どこ', 'どちら'],
            ],
          },
        ],
      },
      {
        number: '②',
        formula: 'N1 は N2 (lieu) です。',
        summary: 'Pour désigner le lieu ou expliquer l’endroit où se trouve une chose ou une personne.',
        examples: [
          {
            jp: 'おてあらいは あそこです。',
            translation: 'Les toilettes sont là-bas.',
          },
          {
            jp: 'でんわは 2かいです。',
            translation: 'Le téléphone est au 2e étage.',
          },
          {
            jp: 'やまださんは じむしょです。',
            translation: 'M. Yamada est au bureau.',
          },
        ],
      },
      {
        number: '③',
        formula: 'どこ／どちら',
        summary: '« Où » — mot interrogatif pour demander le lieu ou la direction.',
        notes: [
          'Pour demander le nom du pays, de l’entreprise ou de l’école de l’interlocuteur, on utilise toujours どこ／どちら (et non pas なん).',
        ],
        examples: [
          {
            jp: 'トイレは どこですか。',
            translation: 'Où sont les toilettes ?',
            replyJp: 'あそこです。',
            replyTranslation: 'Elles sont là-bas.',
          },
          {
            jp: 'おてあらいは どちらですか。',
            translation: 'Où sont les toilettes (poli) ?',
            replyJp: 'あちらです。',
            replyTranslation: 'Par là-bas.',
          },
          {
            jp: 'がっこうは どこですか。',
            translation: 'Quelle est votre école ?',
          },
          {
            jp: 'かいしゃは どちらですか。',
            translation: 'Quelle est votre entreprise ? (poli)',
          },
        ],
      },
      {
        number: '④',
        formula: 'N1 (entreprise / pays) の N2 (produit)',
        summary: 'Signifie que N2 est fabriqué dans le pays N1 ou par l’entreprise N1 (= marque).',
        notes: ['Pour demander l’origine ou la marque : どこの.'],
        examples: [
          {
            jp: 'これは どこの コンピューターですか。',
            translation: 'D’où / de quelle marque vient cet ordinateur ?',
            replyJp: '日本の コンピューターです。 / IMCの コンピューターです。',
            replyTranslation: 'C’est un ordinateur japonais. / C’est un ordinateur IMC.',
          },
        ],
      },
      {
        number: '⑤',
        formula: 'おくに (préfixe de politesse お)',
        summary: 'Respect et politesse envers l’interlocuteur.',
        notes: [
          'Certains noms peuvent être accompagnés de お devant. Cela montre le respect ou la politesse du locuteur envers l’interlocuteur.',
        ],
        examples: [
          {
            jp: 'おくには どちらですか。',
            translation: 'Quel est votre pays ? (poli)',
          },
        ],
      },
    ],
    quiz: [
      {
        prompt: 'Pour demander poliment l’entreprise de votre interlocuteur :',
        sentenceBefore: 'かいしゃは ',
        sentenceAfter: ' ですか。',
        options: ['どちら', 'なん', 'だれ', 'どれ'],
        answer: 'どちら',
        explanation: 'Pour demander le pays, l’école ou l’entreprise, on utilise どこ ou どちら (poli), jamais なん.',
        fullAudioJp: 'かいしゃはどちらですか。',
      },
      {
        prompt: 'Pour demander de quelle marque / quel pays est un ordinateur :',
        sentenceBefore: 'これは ',
        sentenceAfter: ' コンピューターですか。',
        options: ['どこの', 'だれの', 'なんの', 'どの'],
        answer: 'どこの',
        explanation: 'どこの + produit sert à demander le pays de fabrication ou la marque.',
        fullAudioJp: 'これはどこのコンピューターですか。',
      },
      {
        prompt: 'Quelle est la forme polie correspondant à あそこ ?',
        sentenceBefore: 'おてあらいは ',
        sentenceAfter: ' です。',
        options: ['あちら', 'こちら', 'そちら', 'どちら'],
        answer: 'あちら',
        explanation: 'Dans la famille あ, あちら est la forme polie / de direction correspondant à あそこ.',
        fullAudioJp: 'おてあらいはあちらです。',
      },
      {
        prompt: 'Pour désigner l’endroit où vous et votre interlocuteur vous trouvez :',
        sentenceBefore: '',
        sentenceAfter: ' は きょうしつ です。',
        options: ['ここ', 'そこ', 'あそこ', 'これ'],
        answer: 'ここ',
        explanation: 'Quand les deux personnes sont au même endroit, cet endroit est ここ.',
        fullAudioJp: 'ここはきょうしつです。',
      },
      {
        prompt: 'Pour indiquer où se trouve le téléphone (« au 2e étage ») :',
        sentenceBefore: 'でんわ ',
        sentenceAfter: ' 2かいです。',
        options: ['は', 'の', 'も', 'か'],
        answer: 'は',
        explanation: 'Structure N1 は N2 (lieu) です pour indiquer où se trouve une chose ou une personne.',
        fullAudioJp: 'でんわはにかいです。',
      },
      {
        prompt: 'Comment demander « Où sont les toilettes ? » (forme standard) :',
        sentenceBefore: 'トイレは ',
        sentenceAfter: ' ですか。',
        options: ['どこ', 'だれ', 'なん', 'どれ'],
        answer: 'どこ',
        explanation: 'どこ est le mot interrogatif pour demander un lieu.',
        fullAudioJp: 'トイレはどこですか。',
      },
      {
        prompt: 'Quel préfixe ajoute-t-on devant くに pour montrer du respect envers l’interlocuteur ?',
        sentenceBefore: '',
        sentenceAfter: 'くには どちらですか。',
        options: ['お', 'こ', 'の', 'は'],
        answer: 'お',
        explanation: 'Le préfixe お devant certains noms (おくに) exprime le respect envers l’interlocuteur.',
        fullAudioJp: 'おくにはどちらですか。',
      },
      {
        prompt: 'Pour demander quelle école fréquente l’interlocuteur :',
        sentenceBefore: 'がっこうは ',
        sentenceAfter: ' ですか。',
        options: ['どこ', 'なん', 'なんの', 'だれ'],
        answer: 'どこ',
        explanation: 'Pour le nom de l’école, de l’entreprise ou du pays, on emploie toujours どこ／どちら (pas なん).',
        fullAudioJp: 'がっこうはどこですか。',
      },
      {
        prompt: 'Comment dire « C’est un ordinateur japonais » (origine : N1 の N2) :',
        sentenceBefore: '日本',
        sentenceAfter: ' コンピューターです。',
        options: ['の', 'は', 'も', 'か'],
        answer: 'の',
        explanation: 'N1 (pays/entreprise) の N2 (produit) indique l’origine ou la marque.',
        fullAudioJp: 'にほんのコンピューターです。',
      },
      {
        prompt: 'Quelle est la forme polie de ここ (« par ici ») ?',
        sentenceBefore: 'うけつけは ',
        sentenceAfter: ' です。',
        options: ['こちら', 'そちら', 'あちら', 'どちら'],
        answer: 'こちら',
        explanation: 'Dans le tableau KO/SO/A/DO : ここ → こちら (poli / direction).',
        fullAudioJp: 'うけつけはこちらです。',
      },
    ],
  },
  {
    id: 'grammar-l4',
    number: 4,
    title: 'Leçon 4 — Grammaire',
    subtitle: 'L’heure (じ / ふん), verbes en ます, temps précis (に), から〜まで et と',
    vocabListId: 'jp-lecon-4',
    points: [
      {
        number: '①',
        formula: 'いま ___じ ___ふん です。',
        summary: 'L’heure en japonais (« maintenant — heure(s) — minute(s) »).',
        notes: [
          'Minutes selon le dernier chiffre :',
          'ふん : 2, 5, 7, 9.',
          'ぷん : 1, 3, 4, 6, 8, 10 (1 : いっぷん、6 : ろっぷん、8 : はっぷん、10 : じゅっぷん).',
          'Question : なんじ なんぷん.',
        ],
        exceptions: [
          'Heures irrégulières — 4h : よじ、7h : しちじ、9h : くじ.',
        ],
        examples: [
          {
            jp: 'にほんは いま なんじ ですか。',
            translation: 'Quelle heure est-il maintenant au Japon ?',
            replyJp: 'いま 9じ（くじ）です。',
            replyTranslation: 'Il est 9 heures maintenant.',
          },
        ],
      },
      {
        number: '②',
        formula: 'Les Verbes en japonais (en forme ます)',
        summary: 'La forme en ます indique que la phrase est polie, affirmative et au présent/futur.',
        notes: ['Pour poser une question : ajouter か à la fin (P + か。).'],
        tables: [
          {
            title: 'Conjugaison polie en ます',
            headers: ['Forme', 'Présent / Futur', 'Passé'],
            rows: [
              ['Phrase affirmative', 'V ます', 'V ました'],
              ['Phrase négative', 'V ません', 'V ませんでした'],
            ],
          },
        ],
        examples: [
          {
            jp: 'まいにち 7じに おきます。',
            translation: 'Je me lève tous les jours à 7 h (présent).',
          },
          {
            jp: 'あした 7じに おきます。',
            translation: 'Demain, je me lèverai à 7 h (futur).',
          },
          {
            jp: 'きのう 7じに おきました。',
            translation: 'Hier, je me suis levé à 7 h (passé).',
          },
        ],
      },
      {
        number: '③',
        formula: 'N (temps précis : heure, date) に V。',
        summary: 'Indiquer le moment précis d’une action.',
        exceptions: [
          'On ne met PAS に après les mots relatifs comme きょう (aujourd’hui), きのう (hier), あした (demain), まいにち, etc.',
        ],
        examples: [
          {
            jp: 'まいあさ 7じに おきます。',
            translation: 'Chaque matin, je me lève à 7 heures.',
          },
        ],
      },
      {
        number: '④',
        formula: 'N1 から N2 まで (de N1 à N2)',
        summary: 'Point de départ (から : de, à partir de) et point d’arrivée (まで : à, jusqu’à).',
        notes: [
          'N1 から N2 まで です : la phrase terminée par です indique des horaires (d’ouverture, par exemple).',
        ],
        examples: [
          {
            jp: '9じから 5じまで はたらきます。',
            translation: 'Je travaille de 9 heures à 5 heures.',
          },
          {
            jp: 'ぎんこうは 9じから 5じまで です。',
            translation: 'La banque est ouverte de 9 heures à 5 heures.',
          },
        ],
      },
      {
        number: '⑤',
        formula: 'N1 と N2 (N1 ET N2)',
        summary: 'Coordination entre deux noms.',
        notes: [
          'Cette structure est utilisable uniquement entre deux NOMS. On ne peut pas relier deux verbes ni deux adjectifs avec と.',
        ],
      },
    ],
    quiz: [
      {
        prompt: 'Comment se lit « 9 heures » en japonais ?',
        sentenceBefore: 'いま ',
        sentenceAfter: ' です。',
        options: ['くじ', 'きゅうじ', 'よじ', 'しちじ'],
        answer: 'くじ',
        explanation: 'Les trois exceptions pour les heures sont 4h (よじ), 7h (しちじ) et 9h (くじ).',
        fullAudioJp: 'いまくじです。',
      },
      {
        prompt: 'Complétez pour dire « Hier, je me suis levé à 7 h » :',
        sentenceBefore: 'きのう 7じに ',
        sentenceAfter: '。',
        options: ['おきました', 'おきます', 'おきません', 'おきましょう'],
        answer: 'おきました',
        explanation: 'きのう (hier) appelle le passé affirmatif : V ました.',
        fullAudioJp: 'きのうしちじにおきました。',
      },
      {
        prompt: 'Complétez « Je travaille de 9 h à 5 h » :',
        sentenceBefore: '9じ',
        sentenceAfter: ' 5じまで はたらきます。',
        options: ['から', 'まで', 'に', 'と'],
        answer: 'から',
        explanation: 'から signifie « de / à partir de » et まで signifie « jusqu’à ».',
        fullAudioJp: 'くじからごじまではたらきます。',
      },
      {
        prompt: 'Comment se lit « 4 heures » (heure irrégulière) ?',
        sentenceBefore: 'いま ',
        sentenceAfter: ' です。',
        options: ['よじ', 'よんじ', 'しじ', 'くじ'],
        answer: 'よじ',
        explanation: '4 heures se dit toujours よじ.',
        fullAudioJp: 'いまよじです。',
      },
      {
        prompt: 'Comment se lit « 10 minutes » (exception en ぷん) ?',
        sentenceBefore: '7じ ',
        sentenceAfter: ' です。',
        options: ['じゅっぷん', 'じゅうふん', 'いっぷん', 'ろっぷん'],
        answer: 'じゅっぷん',
        explanation: 'Les minutes 1, 6, 8 et 10 se lisent いっぷん, ろっぷん, はっぷん, じゅっぷん.',
        fullAudioJp: 'しちじじゅっぷんです。',
      },
      {
        prompt: 'Quelle particule place-t-on après une heure précise devant un verbe ?',
        sentenceBefore: 'まいあさ 7じ',
        sentenceAfter: ' おきます。',
        options: ['に', 'から', 'と', 'の'],
        answer: 'に',
        explanation: 'Un moment précis (heure, date) prend に devant le verbe (mais pas きょう, きのう, etc.).',
        fullAudioJp: 'まいあさしちじにおきます。',
      },
      {
        prompt: 'Mettez « étudier » au passé négatif (« Je n’ai pas étudié hier ») :',
        sentenceBefore: 'きのう べんきょう',
        sentenceAfter: '。',
        options: ['しませんでした', 'しません', 'しました', 'します'],
        answer: 'しませんでした',
        explanation: 'La forme négative au passé est V ませんでした.',
        fullAudioJp: 'きのうべんきょうしませんでした。',
      },
      {
        prompt: 'Complétez pour indiquer les horaires d’ouverture (« La banque est ouverte de 9 h à 15 h ») :',
        sentenceBefore: 'ぎんこうは 9じから 3じまで ',
        sentenceAfter: '。',
        options: ['です', 'に', 'と', 'から'],
        answer: 'です',
        explanation: 'N1 から N2 まで です sert à donner les horaires d’ouverture.',
        fullAudioJp: 'ぎんこうはくじからさんじまでです。',
      },
      {
        prompt: 'Complétez pour relier deux noms (« samedi et dimanche ») :',
        sentenceBefore: 'やすみは どようび ',
        sentenceAfter: ' にちようび です。',
        options: ['と', 'に', 'から', 'まで'],
        answer: 'と',
        explanation: 'N1 と N2 relie deux noms (« N1 et N2 »).',
        fullAudioJp: 'やすみはどようびとにちようびです。',
      },
      {
        prompt: 'Comment demander « Quelle heure est-il maintenant ? » :',
        sentenceBefore: 'いま ',
        sentenceAfter: ' ですか。',
        options: ['なんじ', 'なんようび', 'なんさい', 'なんがい'],
        answer: 'なんじ',
        explanation: 'なんじ signifie « quelle heure » (et なんぷん « combien de minutes »).',
        fullAudioJp: 'いまなんじですか。',
      },
    ],
  },
  {
    id: 'grammar-l5',
    number: 5,
    title: 'Leçon 5 — Grammaire',
    subtitle: 'Déplacement (へ), négation complète (も), moyen de transport (で), compagnie (と), いつ',
    vocabListId: 'jp-lecon-5',
    points: [
      {
        number: '①',
        formula: 'N (Lieu) へ いきます／きます／かえります。',
        summary: 'Indiquer la destination avec un verbe de mouvement.',
        notes: [
          'La particule へ (se prononce « え ») utilisée avec les verbes de mouvement (いきます, きます, かえります) indique que N est la destination.',
        ],
        examples: [
          {jp: 'きょうとへ いきます。', translation: 'Je vais à Kyoto.'},
          {jp: '日本へ きました。', translation: 'Je suis venu(e) au Japon.'},
          {jp: 'うちへ かえります。', translation: 'Je rentre à la maison.'},
        ],
      },
      {
        number: '②',
        formula: 'Mot interrogatif + も + verbe à la négation',
        summary: 'Négation complète (« nulle part », « rien », « personne »).',
        notes: [
          'Ex. : どこ（へ）も いきません／いきませんでした.',
          'Sert à nier toute possibilité (« rien, pas du tout »). La terminaison doit toujours être négative.',
        ],
        examples: [
          {
            jp: 'どこも いきません。',
            translation: 'Je ne vais nulle part.',
          },
          {
            jp: 'なにも たべません。',
            translation: 'Je ne mange rien. (L6)',
          },
          {
            jp: 'だれも いません。',
            translation: 'Il n’y a personne. (L10)',
          },
        ],
      },
      {
        number: '③',
        formula: 'N (véhicule) で いきます／きます／かえります。',
        summary: 'Indiquer le moyen de transport.',
        notes: [
          'La particule で indique un moyen ou une méthode. Avec les verbes de mouvement, N indique le moyen de transport.',
        ],
        exceptions: [
          'あるいて (à pied) → pas besoin de で.',
        ],
        examples: [
          {jp: 'でんしゃで いきます。', translation: 'J’y vais en train.'},
          {
            jp: 'えきから あるいて かえりました。',
            translation: 'Je suis rentré(e) à pied depuis la gare.',
          },
        ],
      },
      {
        number: '④',
        formula: 'N (personne / animal) と V',
        summary: 'Indiquer avec qui on fait l’action (« en compagnie de »).',
        exceptions: [
          'ひとりで (tout seul) → pas besoin de と.',
        ],
        examples: [
          {
            jp: 'かぞくと 日本へ いきます。',
            translation: 'Je vais au Japon avec ma famille.',
          },
          {
            jp: 'ひとりで フランスへ きました。',
            translation: 'Je suis venu(e) en France tout(e) seul(e).',
          },
        ],
      },
      {
        number: '⑤',
        formula: 'いつ (quand)',
        summary: 'Demander quand une action a lieu.',
        notes: [
          'Jusqu’ici, pour poser une question de temps, on utilisait なん (なんさい, なんじ, なんようび…).',
          'Pour demander « quand », on dit いつ, et il ne prend pas de particule に.',
        ],
        examples: [
          {
            jp: 'いつ にほんへ いきますか。',
            translation: 'Quand allez-vous au Japon ?',
          },
        ],
      },
    ],
    quiz: [
      {
        prompt: 'Complétez « Je vais à Kyoto en train » :',
        sentenceBefore: 'でんしゃ',
        sentenceAfter: ' きょうとへ いきます。',
        options: ['で', 'へ', 'と', 'に'],
        answer: 'で',
        explanation: 'La particule で indique le moyen de transport (sauf あるいて, à pied).',
        fullAudioJp: 'でんしゃできょうとへいきます。',
      },
      {
        prompt: 'Complétez « Je ne vais nulle part » :',
        sentenceBefore: 'どこも ',
        sentenceAfter: '。',
        options: ['いきません', 'いきます', 'いきました', 'いきましょう'],
        answer: 'いきません',
        explanation: 'Avec « Mot interrogatif + も », le verbe doit toujours être à la forme négative.',
        fullAudioJp: 'どこもいきません。',
      },
      {
        prompt: 'Complétez « Je vais au Japon avec ma famille » :',
        sentenceBefore: 'かぞく',
        sentenceAfter: ' 日本へ いきます。',
        options: ['と', 'で', 'へ', 'も'],
        answer: 'と',
        explanation: 'N (personne/animal) と V signifie « faire l’action en compagnie de N ».',
        fullAudioJp: 'かぞくとにほんへいきます。',
      },
      {
        prompt: 'Quelle particule indique la destination avec いきます／きます／かえります ?',
        sentenceBefore: 'うち',
        sentenceAfter: ' かえります。',
        options: ['へ', 'で', 'と', 'も'],
        answer: 'へ',
        explanation: 'La particule へ (prononcée え) marque la destination d’un verbe de mouvement.',
        fullAudioJp: 'うちへかえります。',
      },
      {
        prompt: 'Complétez « Je suis rentré à pied depuis la gare » (attention à l’exception !) :',
        sentenceBefore: 'えきから ',
        sentenceAfter: ' かえりました。',
        options: ['あるいて', 'あるいてで', 'あるいてと', 'あるいてへ'],
        answer: 'あるいて',
        explanation: 'Exception : あるいて (« à pied ») ne prend jamais la particule で.',
        fullAudioJp: 'えきからあるいてかえりました。',
      },
      {
        prompt: 'Complétez « Je suis venu(e) en France tout(e) seul(e) » (attention à l’exception !) :',
        sentenceBefore: '',
        sentenceAfter: ' フランスへ きました。',
        options: ['ひとりで', 'ひとりと', 'ひとりへ', 'ひとりも'],
        answer: 'ひとりで',
        explanation: 'Exception : ひとりで (« tout seul ») s’emploie sans la particule と.',
        fullAudioJp: 'ひとりでフランスへきました。',
      },
      {
        prompt: 'Complétez « Quand allez-vous au Japon ? » (sans particule に !) :',
        sentenceBefore: '',
        sentenceAfter: ' にほんへ いきますか。',
        options: ['いつ', 'いつに', 'なん', 'どこ'],
        answer: 'いつ',
        explanation: 'Pour demander « quand », on dit いつ et on ne met pas de particule に après.',
        fullAudioJp: 'いつにほんへいきますか。',
      },
      {
        prompt: 'Complétez la négation complète « Je ne mange rien » :',
        sentenceBefore: 'なに',
        sentenceAfter: ' たべません。',
        options: ['も', 'は', 'を', 'と'],
        answer: 'も',
        explanation: 'Mot interrogatif + も + négation exprime la négation totale (なにも = rien).',
        fullAudioJp: 'なにもたべません。',
      },
      {
        prompt: 'Complétez « Il n’y a personne » :',
        sentenceBefore: 'だれも ',
        sentenceAfter: '。',
        options: ['いません', 'います', 'あります', 'いきません'],
        answer: 'いません',
        explanation: 'だれも + négation (いません) signifie « il n’y a personne ».',
        fullAudioJp: 'だれもいません。',
      },
      {
        prompt: 'Complétez « Hier, je ne suis allé(e) nulle part » :',
        sentenceBefore: 'きのう どこへも ',
        sentenceAfter: '。',
        options: ['いきませんでした', 'いきました', 'いきます', 'きませんでした'],
        answer: 'いきませんでした',
        explanation: 'Passé négatif de いきます : いきませんでした.',
        fullAudioJp: 'きのうどこへもいきませんでした。',
      },
    ],
  },
  {
    id: 'grammar-l6',
    number: 6,
    title: 'Leçon 6 — Grammaire',
    subtitle: 'COD (を), します, 何 (なん/なに), lieu d’action (で), invitations (ませんか / ましょう)',
    vocabListId: 'jp-lecon-6',
    points: [
      {
        number: '①',
        formula: 'N を V',
        summary: 'La particule を marque le complément d’objet direct (COD).',
        notes: [
          'La particule を (se prononce « お ») utilisée avec les verbes d’action (たべます, のみます, かいます…) signifie que N est le COD de la phrase.',
        ],
        examples: [
          {jp: 'すしを たべます。', translation: 'Je mange des sushis.'},
          {jp: 'みずを のみます。', translation: 'Je bois de l’eau.'},
        ],
      },
      {
        number: '②',
        formula: 'N を します (Faire)',
        summary: 'Le verbe « faire » (します) prend des COD très variés.',
        notes: [
          '1) Faire du sport, jouer à un jeu : サッカーを します ／ トランプを します.',
          '2) Organiser une réunion ou une manifestation : かいぎを します ／ パーティーを します.',
          '3) Faire quelque chose, les devoirs, le travail… : しゅくだいを します ／ しごとを します.',
          'Pour poser la question : なにを しますか。',
        ],
        examples: [
          {jp: 'サッカーを します。', translation: 'Je joue au football.'},
          {jp: 'しゅくだいを します。', translation: 'Je fais mes devoirs.'},
          {jp: 'なにを しますか。', translation: 'Que faites-vous ?'},
        ],
      },
      {
        number: '③',
        formula: '何（なん／なに） : quoi, qu’est-ce que',
        summary: 'Quand lire 何 « なん » ou « なに » ?',
        notes: [
          '1) On lit なん quand :',
          'a) Le son qui suit appartient aux lignes た, だ, な : なんですか (ligne だ), なんの ほんですか (ligne な), なんと いいますか (ligne た).',
          'b) On pose une question sur un nombre : なんさい, なんじ, なんがつ, なんにち…',
          '2) En dehors de ces cas, on lit なに : なにを しますか。',
        ],
        examples: [
          {jp: 'なんの ほんですか。', translation: 'C’est un livre de quoi ?'},
          {jp: 'なにを しますか。', translation: 'Qu’est-ce que vous faites ?'},
        ],
      },
      {
        number: '④',
        formula: 'N (Lieu) で V (verbes d’action)。',
        summary: 'Indiquer le lieu où se déroule une action.',
        notes: [
          'La particule で après un lieu indique le lieu d’action.',
          'Ne pas confondre avec Lieu へ V (verbe de déplacement).',
        ],
        examples: [
          {
            jp: 'がっこうで にほんごを べんきょうします。',
            translation: 'J’étudie le japonais à l’école.',
          },
        ],
      },
      {
        number: '⑤',
        formula: 'Formules verbales d’invitation : V ませんか / V ましょう',
        summary: 'Proposer une activité ensemble et accepter.',
        notes: [
          '1) V ませんか (« Désirez-vous faire quelque chose avec moi ? ») : pour proposer poliment à l’interlocuteur de faire quelque chose ensemble.',
          '2) V ましょう (« Faisons ensemble ! ») : sert à proposer activement (ex. ちょっと やすみましょう) ou à répondre positivement à V ませんか.',
        ],
        examples: [
          {
            jp: 'いっしょに きょうとへ いきませんか。',
            translation: 'Voulez-vous aller à Kyoto ensemble ?',
            replyJp: 'はい、いきましょう！',
            replyTranslation: 'Oui, allons-y !',
          },
          {
            jp: 'ちょっと やすみましょう。',
            translation: 'Reposons-nous un peu.',
          },
        ],
      },
    ],
    quiz: [
      {
        prompt: 'Complétez « J’étudie le japonais à l’école » :',
        sentenceBefore: 'がっこう',
        sentenceAfter: ' にほんごを べんきょうします。',
        options: ['で', 'へ', 'を', 'と'],
        answer: 'で',
        explanation: 'で indique le lieu où se déroule une action (べんきょうします).',
        fullAudioJp: 'がっこうでにほんごをべんきょうします。',
      },
      {
        prompt: 'Comment lit-on 何 devant を しますか ？',
        sentenceBefore: '',
        sentenceAfter: 'を しますか。',
        options: ['なに', 'なん', 'だれ', 'どこ'],
        answer: 'なに',
        explanation: 'を n’appartient pas aux lignes た/だ/な et n’est pas un compteur : on lit なに.',
        fullAudioJp: 'なにをしますか。',
      },
      {
        prompt: 'Comment proposer poliment « Voulez-vous aller à Kyoto ensemble ? » :',
        sentenceBefore: 'いっしょに きょうとへ ',
        sentenceAfter: '。',
        options: ['いきませんか', 'いきます', 'いきました', 'いきませんでした'],
        answer: 'いきませんか',
        explanation: 'V ませんか est la formule polie pour inviter quelqu’un à faire une action ensemble.',
        fullAudioJp: 'いっしょにきょうとへいきませんか。',
      },
      {
        prompt: 'Quelle particule marque le COD (Complément d’Objet Direct) ?',
        sentenceBefore: 'すし',
        sentenceAfter: ' たべます。',
        options: ['を', 'で', 'へ', 'と'],
        answer: 'を',
        explanation: 'La particule を (prononcée お) marque le COD d’un verbe d’action.',
        fullAudioJp: 'すしをたべます。',
      },
      {
        prompt: 'Comment accepter positivement l’invitation いっしょに いきませんか ？',
        sentenceBefore: 'はい、',
        sentenceAfter: '！',
        options: ['いきましょう', 'いきません', 'いきました', 'いきませんか'],
        answer: 'いきましょう',
        explanation: 'V ましょう sert à répondre positivement à une invitation en V ませんか.',
        fullAudioJp: 'はい、いきましょう。',
      },
      {
        prompt: 'Comment proposer activement « Reposons-nous un peu ! » :',
        sentenceBefore: 'ちょっと ',
        sentenceAfter: '。',
        options: ['やすみましょう', 'やすみません', 'やすみました', 'やすみますか'],
        answer: 'やすみましょう',
        explanation: 'V ましょう signifie « faisons ensemble ! ».',
        fullAudioJp: 'ちょっとやすみましょう。',
      },
      {
        prompt: 'Comment lit-on 何 devant の ほんですか (ligne な) ?',
        sentenceBefore: '',
        sentenceAfter: 'の ほんですか。',
        options: ['なん', 'なに', 'だれ', 'いつ'],
        answer: 'なん',
        explanation: 'Devant les sons des lignes た, だ, な, 何 se lit toujours なん.',
        fullAudioJp: 'なんのほんですか。',
      },
      {
        prompt: 'Comment lit-on 何 devant ですか (ligne だ) ?',
        sentenceBefore: 'それは ',
        sentenceAfter: 'ですか。',
        options: ['なん', 'なに', 'どれ', 'どこ'],
        answer: 'なん',
        explanation: 'で appartient à la ligne だ : on lit なんですか.',
        fullAudioJp: 'それはなんですか。',
      },
      {
        prompt: 'Quel verbe utilise-t-on pour « jouer au foot / faire ses devoirs / faire une réunion » ?',
        sentenceBefore: 'サッカーを ',
        sentenceAfter: '。',
        options: ['します', 'たべます', 'いきます', 'みます'],
        answer: 'します',
        explanation: 'N を します s’emploie pour les sports, jeux, réunions, devoirs et travail.',
        fullAudioJp: 'サッカーをします。',
      },
      {
        prompt: 'Complétez « Je bois de l’eau au restaurant » :',
        sentenceBefore: 'レストランで みず',
        sentenceAfter: ' のみます。',
        options: ['を', 'で', 'へ', 'に'],
        answer: 'を',
        explanation: 'みず (l’eau) est le COD du verbe のみます : on utilise を.',
        fullAudioJp: 'レストランでみずをのみます。',
      },
    ],
  },
  {
    id: 'grammar-l7',
    number: 7,
    title: 'Leçon 7 — Grammaire',
    subtitle: 'Outil/moyen (で), langue (〜ごで), donner/recevoir (に / から), もう〜ました',
    vocabListId: 'jp-lecon-7',
    points: [
      {
        number: '①',
        formula: 'N (outil / moyen) で V。',
        summary: 'Indiquer l’outil, la langue ou la méthode employée.',
        notes: [
          'En plus du moyen de transport, la particule で indique l’outil ou la méthode employée pour faire quelque chose.',
        ],
        examples: [
          {jp: 'はしで たべます。', translation: 'Je mange avec des baguettes.'},
          {
            jp: '日本語で レポートを かきます。',
            translation: 'J’écris un rapport en japonais.',
          },
        ],
      },
      {
        number: '②',
        formula: '« mot / phrase » は 〜ご（langue）で なんですか。',
        summary: 'Demander comment se dit un mot ou une phrase dans une autre langue.',
        examples: [
          {
            jp: '「ありがとう」は フランスごで なんですか。',
            translation: 'Comment dit-on « Arigatō » en français ?',
            replyJp: '« Merci » です。',
            replyTranslation: 'C’est « Merci ».',
          },
          {
            jp: '« Merci » は 日本語で なんですか。',
            translation: 'Comment dit-on « Merci » en japonais ?',
            replyJp: '「ありがとう」 です。',
            replyTranslation: 'C’est « Arigatō ».',
          },
        ],
      },
      {
        number: '③',
        formula: 'N (personne) に あげます／かします／おしえます。',
        summary: 'La particule に montre À QUI on donne, prête ou enseigne.',
        exceptions: [
          'おくります (envoyer) / かけます (appeler) : un nom de lieu peut être utilisé à la place d’une personne (ex. かいしゃに でんわを かけます).',
        ],
        examples: [
          {
            jp: 'やまださんは きむらさんに はなを あげます。',
            translation: 'M. Yamada offre des fleurs à M. Kimura.',
          },
          {
            jp: 'イーさんに 本を かしました。',
            translation: 'J’ai prêté un livre à M. Lee.',
          },
          {
            jp: 'たろうくんに えいごを おしえます。',
            translation: 'J’enseigne l’anglais à Tarō.',
          },
          {
            jp: 'かいしゃに でんわを かけます。',
            translation: 'J’appelle l’entreprise au téléphone.',
          },
        ],
      },
      {
        number: '④',
        formula: 'N (personne) に（から） もらいます／かります／ならいます。',
        summary: 'Se placer du côté de la personne qui reçoit l’action.',
        notes: [
          'La personne ou l’organisme qui est la source / provenance de l’action est indiqué par に.',
          'Dans cette structure, に peut être remplacé par から (surtout pour une organisation comme une banque).',
        ],
        examples: [
          {
            jp: 'カリナさんに（から） CDを かりました。',
            translation: 'J’ai emprunté un CD à Karina.',
          },
          {
            jp: 'ワンさんに（から） ちゅうごくごを ならいます。',
            translation: 'J’apprends le chinois auprès de M. Wang.',
          },
          {
            jp: 'ぎんこうに（から） おかねを かりました。',
            translation: 'J’ai emprunté de l’argent à la banque.',
          },
        ],
      },
      {
        number: '⑤',
        formula: 'もう (Verbe) ました。',
        summary: 'Exprimer qu’une action est déjà accomplie (« déjà »).',
        notes: [
          'もう (« déjà ») s’emploie toujours avec V ました (au passé).',
        ],
        exceptions: [
          'Pour la réponse négative (« pas encore »), on dit いいえ、まだです — on ne dit JAMAIS « V しませんでした ».',
        ],
        examples: [
          {
            jp: 'もう ひるごはんを たべましたか。',
            translation: 'Avez-vous déjà déjeuné ?',
            replyJp: 'はい、もう たべました。 / いいえ、まだです。',
            replyTranslation: 'Oui, j’ai déjà mangé. / Non, pas encore.',
          },
        ],
      },
    ],
    quiz: [
      {
        prompt: 'Complétez « Je mange avec des baguettes » :',
        sentenceBefore: 'はし',
        sentenceAfter: ' たべます。',
        options: ['で', 'に', 'と', 'を'],
        answer: 'で',
        explanation: 'La particule で marque l’outil ou le moyen utilisé pour l’action.',
        fullAudioJp: 'はしでたべます。',
      },
      {
        prompt: 'Comment répondre « Non, pas encore » à もう ひるごはんを たべましたか ？',
        sentenceBefore: 'いいえ、',
        sentenceAfter: '。',
        options: ['まだです', 'たべませんでした', 'もうです', 'そうじゃありません'],
        answer: 'まだです',
        explanation: 'La réponse négative à もう〜ましたか est toujours いいえ、まだです (jamais V ませんでした).',
        fullAudioJp: 'いいえ、まだです。',
      },
      {
        prompt: 'Complétez « J’ai prêté un livre à M. Lee » :',
        sentenceBefore: 'イーさん',
        sentenceAfter: ' 本を かしました。',
        options: ['に', 'で', 'を', 'へ'],
        answer: 'に',
        explanation: 'Avec あげます / かします / おしえます, le destinataire est marqué par に.',
        fullAudioJp: 'イーさんにほんをかしました。',
      },
      {
        prompt: 'Complétez « J’écris un rapport en japonais » :',
        sentenceBefore: '日本語',
        sentenceAfter: ' レポートを かきます。',
        options: ['で', 'に', 'を', 'へ'],
        answer: 'で',
        explanation: 'La langue employée comme moyen est marquée par で.',
        fullAudioJp: 'にほんごでレポートをかきます。',
      },
      {
        prompt: 'Complétez « Comment dit-on “ありがとう” en français ? » :',
        sentenceBefore: '「ありがとう」は フランスご',
        sentenceAfter: ' なんですか。',
        options: ['で', 'に', 'の', 'を'],
        answer: 'で',
        explanation: 'Formule : « mot » は 〜ご で なんですか。',
        fullAudioJp: 'ありがとうはフランスごでなんですか。',
      },
      {
        prompt: 'Complétez « J’appelle l’entreprise au téléphone » (lieu avec かけます) :',
        sentenceBefore: 'かいしゃ',
        sentenceAfter: ' でんわを かけます。',
        options: ['に', 'で', 'を', 'と'],
        answer: 'に',
        explanation: 'Exception : avec おくります et かけます, un nom de lieu peut être suivi de に.',
        fullAudioJp: 'かいしゃにでんわをかけます。',
      },
      {
        prompt: 'Complétez « J’ai emprunté de l’argent à la banque » (provenance) :',
        sentenceBefore: 'ぎんこう',
        sentenceAfter: ' おかねを かりました。',
        options: ['から', 'で', 'を', 'へ'],
        answer: 'から',
        explanation: 'Avec もらいます / かります / ならいます, に peut être remplacé par から (surtout pour une organisation).',
        fullAudioJp: 'ぎんこうからおかねをかりました。',
      },
      {
        prompt: 'Complétez « J’apprends le chinois auprès de M. Wang » :',
        sentenceBefore: 'ワンさんに ちゅうごくごを ',
        sentenceAfter: '。',
        options: ['ならいます', 'おしえます', 'あげます', 'かします'],
        answer: 'ならいます',
        explanation: 'ならいます (« apprendre ») se place du côté de la personne qui reçoit l’enseignement.',
        fullAudioJp: 'ワンさんにちゅうごくごをならいます。',
      },
      {
        prompt: 'Avec quel temps emploie-t-on toujours もう (« déjà ») ?',
        sentenceBefore: 'はい、もう ',
        sentenceAfter: '。',
        options: ['たべました', 'たべます', 'たべません', 'たべませんでした'],
        answer: 'たべました',
        explanation: 'もう (« déjà ») s’emploie toujours avec le passé V ました.',
        fullAudioJp: 'はい、もうたべました。',
      },
      {
        prompt: 'Complétez « M. Yamada offre des fleurs à M. Kimura » :',
        sentenceBefore: 'やまださんは きむらさんに はなを ',
        sentenceAfter: '。',
        options: ['あげます', 'もらいます', 'かります', 'ならいます'],
        answer: 'あげます',
        explanation: 'あげます signifie « donner / offrir » à quelqu’un (marqué par に).',
        fullAudioJp: 'やまださんはきむらさんにはなをあげます。',
      },
    ],
  },
  {
    id: 'grammar-l8',
    number: 8,
    title: 'Leçon 8 — Grammaire',
    subtitle: 'Adjectifs en な et en い, とても/あまり, どうですか, どんな N, どれ, そして / が',
    vocabListId: 'jp-lecon-8',
    points: [
      {
        number: '①',
        formula: 'Les 2 catégories d’adjectifs : な-adjectifs et い-adjectifs',
        summary: 'Affirmation, négation, interrogation et placement devant un nom.',
        tables: [
          {
            title: 'Déclinaison des adjectifs (présent poli)',
            headers: ['Usage', 'な-adjectif (ex. しんせつ / しずか)', 'い-adjectif (ex. たかい / おもしろい)'],
            rows: [
              ['1) Affirmation', 'N は な-adj (×な) です', 'N は い-adj (○い) です'],
              [
                '2) Négation',
                '(×な) じゃ（では）ありません',
                '(×い) くないです（くありません）',
              ],
              ['3) Interrogation', '〜ですか（はい／いいえ）', '〜ですか（はい／いいえ）'],
              ['4) + Nom', 'な-adj (○な) + Nom', 'い-adj (○い) + Nom'],
            ],
          },
        ],
        exceptions: [
          'いいです (bon) → よくないです (ou よくありません).',
        ],
        examples: [
          {
            jp: 'ワット先生は しんせつです。',
            translation: 'Le professeur Watt est gentil (な supprimé).',
          },
          {
            jp: 'ふじ山は たかいです。',
            translation: 'Le mont Fuji est haut (い gardé).',
          },
          {
            jp: 'きょうしつは しずかじゃありません。',
            translation: 'La salle de classe n’est pas calme.',
          },
          {
            jp: 'この本は おもしろくないです。',
            translation: 'Ce livre n’est pas intéressant.',
          },
          {
            jp: 'ワット先生は しんせつな せんせいです。',
            translation: 'Le professeur Watt est un professeur gentil.',
          },
          {
            jp: 'ふじ山は たかい山です。',
            translation: 'Le mont Fuji est une haute montagne.',
          },
        ],
      },
      {
        number: '②',
        formula: 'とても／あまり + adjectif',
        summary: 'Adverbes de degré placés devant l’adjectif.',
        notes: [
          'とても : « très / beaucoup » → utilisé dans une phrase affirmative.',
          'あまり : « pas très / pas beaucoup » → utilisé dans une phrase négative.',
        ],
        examples: [
          {jp: 'ペキンは とても さむいです。', translation: 'Pékin est très froid.'},
          {
            jp: 'これは とても ゆうめいな えいがです。',
            translation: 'C’est un film très célèbre.',
          },
          {
            jp: 'おおさかは あまり さむくないです。',
            translation: 'Osaka n’est pas très froid.',
          },
          {
            jp: 'さくら大学は あまり ゆうめいな だいがくじゃありません。',
            translation: 'L’université Sakura n’est pas une université très célèbre.',
          },
        ],
      },
      {
        number: '③',
        formula: 'N は どうですか。',
        summary: 'Demander une impression ou une opinion sur un lieu, une personne ou une chose.',
        examples: [
          {
            jp: '日本のせいかつは どうですか。',
            translation: 'Comment est la vie au Japon ?',
          },
        ],
      },
      {
        number: '④',
        formula: 'N1 は どんな N2 ですか。',
        summary: 'Demander une description ou une explication sur N1 (N2 = catégorie).',
        notes: ['どんな est toujours placé devant un nom.'],
        examples: [
          {
            jp: 'きょうとは どんなまちですか。',
            translation: 'Quelle sorte de ville est Kyoto ?',
            replyJp: 'ふるいまちです。',
            replyTranslation: 'C’est une ville ancienne.',
          },
        ],
      },
      {
        number: '⑤',
        formula: 'どれですか。',
        summary: 'Pour spécifier un choix parmi 3 choses ou plus (« lequel ? »).',
        examples: [
          {
            jp: 'あなたのかさは どれですか。',
            translation: 'Lequel est votre parapluie ?',
            replyJp: 'あのあおいかさです。',
            replyTranslation: 'C’est ce parapluie bleu là-bas.',
          },
        ],
      },
      {
        number: '⑥',
        formula: 'Coordonner 2 adjectifs : そして (et) / が (mais)',
        summary: 'Relier deux phrases qualificatives.',
        notes: [
          '1) Même sens (affirmation) : Phrase 1（〜です）。そして、Phrase 2（〜です）。',
          '2) Contradiction (« mais ») : Phrase 1（〜です）が、Phrase 2（〜です）。',
        ],
      },
    ],
    quiz: [
      {
        prompt: 'Quelle est la forme négative de いいです (bon) ?',
        sentenceBefore: 'あまり ',
        sentenceAfter: '。',
        options: ['よくないです', 'いくないです', 'いいじゃありません', 'よないです'],
        answer: 'よくないです',
        explanation: 'いい est irrégulier à la négation : よくないです (ou よくありません).',
        fullAudioJp: 'あまりよくないです。',
      },
      {
        prompt: 'Complétez « Un professeur gentil » (しんせつ = な-adjectif) :',
        sentenceBefore: 'ワット先生は ',
        sentenceAfter: ' せんせいです。',
        options: ['しんせつな', 'しんせつ', 'しんせつの', 'しんせつい'],
        answer: 'しんせつな',
        explanation: 'Devant un nom, un な-adjectif conserve な : しんせつな せんせい.',
        fullAudioJp: 'ワットせんせいはしんせつなせんせいです。',
      },
      {
        prompt: 'Complétez « Osaka n’est pas très froid » :',
        sentenceBefore: 'おおさかは ',
        sentenceAfter: ' さむくないです。',
        options: ['あまり', 'とても', 'どう', 'どんな'],
        answer: 'あまり',
        explanation: 'あまり s’emploie toujours avec une négation (« pas très »).',
        fullAudioJp: 'おおさかはあまりさむくないです。',
      },
      {
        prompt: 'Mettez l’adjectif en な しずか à la négation (« La classe n’est pas calme ») :',
        sentenceBefore: 'きょうしつは ',
        sentenceAfter: '。',
        options: ['しずかじゃありません', 'しずかくないです', 'しずかなじゃありません', 'しずかません'],
        answer: 'しずかじゃありません',
        explanation: 'Pour un な-adjectif, on supprime な et on ajoute じゃ（では）ありません.',
        fullAudioJp: 'きょうしつはしずかじゃありません。',
      },
      {
        prompt: 'Mettez l’adjectif en い おもしろい à la négation (« Ce livre n’est pas intéressant ») :',
        sentenceBefore: 'この本は ',
        sentenceAfter: '。',
        options: ['おもしろくないです', 'おもしろいじゃありません', 'おもしろじゃありません', 'おもしろいないです'],
        answer: 'おもしろくないです',
        explanation: 'Pour un い-adjectif, on remplace le い final par くないです (ou くありません).',
        fullAudioJp: 'このほんはおもしろくないです。',
      },
      {
        prompt: 'Complétez « Pékin est très froid » (phrase affirmative) :',
        sentenceBefore: 'ペキンは ',
        sentenceAfter: ' さむいです。',
        options: ['とても', 'あまり', 'ぜんぜん', 'どう'],
        answer: 'とても',
        explanation: 'とても (« très ») s’utilise dans une phrase affirmative.',
        fullAudioJp: 'ペキンはとてもさむいです。',
      },
      {
        prompt: 'Comment demander « Comment est la vie au Japon ? » (opinion / impression) :',
        sentenceBefore: '日本のせいかつは ',
        sentenceAfter: ' ですか。',
        options: ['どう', 'どんな', 'どれ', 'どこ'],
        answer: 'どう',
        explanation: 'N は どうですか demande l’opinion ou l’impression générale.',
        fullAudioJp: 'にほんのせいかつはどうですか。',
      },
      {
        prompt: 'Comment demander « Quelle sorte de ville est Kyoto ? » (devant le nom まち) :',
        sentenceBefore: 'きょうとは ',
        sentenceAfter: ' まちですか。',
        options: ['どんな', 'どう', 'どれ', 'どこ'],
        answer: 'どんな',
        explanation: 'どんな se place toujours devant un nom (N1 は どんな N2 ですか).',
        fullAudioJp: 'きょうとはどんなまちですか。',
      },
      {
        prompt: 'Comment demander « Lequel est votre parapluie ? » (parmi 3 ou plus) :',
        sentenceBefore: 'あなたのかさは ',
        sentenceAfter: ' ですか。',
        options: ['どれ', 'どんな', 'どう', 'だれ'],
        answer: 'どれ',
        explanation: 'どれですか sert à spécifier un choix parmi trois choses ou plus.',
        fullAudioJp: 'あなたのかさはどれですか。',
      },
      {
        prompt: 'Reliez deux qualités opposées (« C’est cher, MAIS c’est délicieux ») :',
        sentenceBefore: 'たかいです',
        sentenceAfter: '、おいしいです。',
        options: ['が', 'そして', 'と', 'から'],
        answer: 'が',
        explanation: 'Phrase 1 が、Phrase 2 coordonne deux propositions contradictoires (« mais »).',
        fullAudioJp: 'たかいですが、おいしいです。',
      },
    ],
  },
  {
    id: 'grammar-l9',
    number: 9,
    title: 'Leçon 9 — Grammaire',
    subtitle: 'Particule が (あります/わかります/すき…), どんな N, adverbes de degré/quantité, から et どうして',
    vocabListId: 'jp-lecon-9',
    points: [
      {
        number: '①',
        formula: 'N が あります／わかります / すき・きらい・じょうず・へた です。',
        summary: 'La particule が pour le goût, le désir, la capacité et la possession.',
        notes: [
          'Contrairement aux verbes d’action classiques qui prennent を, les verbes あります (avoir/posséder) et わかります (comprendre) prennent la particule が.',
          'Il en va de même pour les adjectifs すきです (aimer), きらいです (détester), じょうずです (doué), へたです (maladroit).',
        ],
        examples: [
          {
            jp: 'わたしは イタリアりょうり が すきです。',
            translation: 'J’aime la cuisine italienne.',
          },
          {
            jp: 'わたしは 日本語 が わかります。',
            translation: 'Je comprends le japonais.',
          },
          {
            jp: 'わたしは くるま が あります。',
            translation: 'J’ai une voiture.',
          },
        ],
      },
      {
        number: '②',
        formula: 'どんな (N)',
        summary: 'Demander un choix spécifique dans une catégorie (en plus de la description vue en L8).',
        examples: [
          {
            jp: 'どんな スポーツ が すきですか。',
            translation: 'Quel genre de sport aimez-vous ?',
            replyJp: 'サッカー が すきです。',
            replyTranslation: 'J’aime le football.',
          },
        ],
      },
      {
        number: '③',
        formula: 'よく／だいたい／たくさん／すこし／あまり／ぜんぜん',
        summary: 'Adverbes de degré et de quantité placés devant le verbe (ou l’adjectif).',
        notes: [
          'すこし et ぜんぜん peuvent également modifier un adjectif.',
        ],
        tables: [
          {
            title: 'Degré (du plus fort au plus faible)',
            headers: ['Degré', 'Adverbe + affirmatif', 'Adverbe + négatif'],
            rows: [
              ['Fort', 'よく わかります', '—'],
              ['↓', 'だいたい わかります', '—'],
              ['↓', 'すこし わかります', '—'],
              ['↓', '—', 'あまり わかりません'],
              ['Faible', '—', 'ぜんぜん わかりません'],
            ],
          },
          {
            title: 'Quantité (de beaucoup à peu)',
            headers: ['Quantité', 'Adverbe + affirmatif', 'Adverbe + négatif'],
            rows: [
              ['Beaucoup', 'たくさん あります', '—'],
              ['↓', 'すこし あります', '—'],
              ['↓', '—', 'あまり ありません'],
              ['Peu / Rien', '—', 'ぜんぜん ありません'],
            ],
          },
        ],
        examples: [
          {jp: 'すこし さむいです。', translation: 'Il fait un peu froid.'},
          {
            jp: 'ぜんぜん おもしろくないです。',
            translation: 'Ce n’est pas intéressant du tout.',
          },
        ],
      },
      {
        number: '④',
        formula: '(P1) から、(P2)',
        summary: 'Exprimer la cause : から indique que P1 est la cause de P2 (« parce que »).',
        notes: [
          'On peut également placer d’abord P2 (le résultat) suivie de P1 (la cause) terminée par から。',
        ],
        examples: [
          {
            jp: 'じかん が ありません から、しんぶん を よみません。',
            translation: 'Comme je n’ai pas le temps, je ne lis pas le journal.',
          },
          {
            jp: 'まいあさ しんぶん を よみますか。',
            translation: 'Lisez-vous le journal tous les matins ?',
            replyJp: 'いいえ、よみません。じかんが ありませんから。',
            replyTranslation: 'Non, je ne le lis pas. Parce que je n’ai pas le temps.',
          },
        ],
      },
      {
        number: '⑤',
        formula: 'どうして : Pourquoi',
        summary: 'Demander une cause ou une raison (la réponse se termine par から).',
        notes: [
          'La question どうしてですか。 s’utilise aussi pour demander la raison d’une affirmation qui vient d’être dite.',
        ],
        examples: [
          {
            jp: 'どうして あさ しんぶん を よみませんか。',
            translation: 'Pourquoi ne lisez-vous pas le journal le matin ?',
            replyJp: 'じかん が ありませんから。',
            replyTranslation: 'Parce que je n’ai pas le temps.',
          },
          {
            jp: 'きょうは はやく かえります。— どうしてですか。',
            translation: 'Aujourd’hui je rentre tôt. — Pourquoi ?',
            replyJp: 'こどもの たんじょうび ですから。',
            replyTranslation: 'Parce que c’est l’anniversaire de mon enfant.',
          },
        ],
      },
    ],
    quiz: [
      {
        prompt: 'Complétez « Je comprends le japonais » :',
        sentenceBefore: 'わたしは 日本語 ',
        sentenceAfter: ' わかります。',
        options: ['が', 'を', 'に', 'で'],
        answer: 'が',
        explanation: 'わかります, あります et すき/きらい/じょうず/へた utilisent la particule が.',
        fullAudioJp: 'わたしはにほんごがわかります。',
      },
      {
        prompt: 'Complétez « Je ne comprends pas du tout » :',
        sentenceBefore: '',
        sentenceAfter: ' わかりません。',
        options: ['ぜんぜん', 'よく', 'だいたい', 'たくさん'],
        answer: 'ぜんぜん',
        explanation: 'ぜんぜん s’emploie avec la négation pour dire « pas du tout ».',
        fullAudioJp: 'ぜんぜんわかりません。',
      },
      {
        prompt: 'Complétez la réponse à どうしてですか (« Parce que c’est son anniversaire ») :',
        sentenceBefore: 'こどもの たんじょうび です',
        sentenceAfter: '。',
        options: ['から', 'まで', 'が', 'も'],
        answer: 'から',
        explanation: 'Une réponse à どうして se termine par から (« parce que »).',
        fullAudioJp: 'こどものたんじょうびですから。',
      },
      {
        prompt: 'Complétez « J’aime la cuisine italienne » :',
        sentenceBefore: 'わたしは イタリアりょうり ',
        sentenceAfter: ' すきです。',
        options: ['が', 'を', 'で', 'へ'],
        answer: 'が',
        explanation: 'L’objet du goût (すき／きらい) est toujours marqué par が.',
        fullAudioJp: 'わたしはイタリアりょうりがすきです。',
      },
      {
        prompt: 'Complétez « J’ai une voiture » (possession) :',
        sentenceBefore: 'わたしは くるま ',
        sentenceAfter: ' あります。',
        options: ['が', 'を', 'に', 'で'],
        answer: 'が',
        explanation: 'Le verbe あります (posséder / avoir) prend la particule が.',
        fullAudioJp: 'わたしはくるまがあります。',
      },
      {
        prompt: 'Complétez « Quel sport aimez-vous ? » (choix spécifique dans un groupe) :',
        sentenceBefore: '',
        sentenceAfter: ' スポーツ が すきですか。',
        options: ['どんな', 'どう', 'どこ', 'だれ'],
        answer: 'どんな',
        explanation: 'どんな + N sert aussi à demander un choix précis dans une catégorie.',
        fullAudioJp: 'どんなスポーツがすきですか。',
      },
      {
        prompt: 'Complétez « Je comprends bien » (degré fort + affirmatif) :',
        sentenceBefore: '',
        sentenceAfter: ' わかります。',
        options: ['よく', 'あまり', 'ぜんぜん', 'たくさん'],
        answer: 'よく',
        explanation: 'Pour le degré de compréhension : よく (bien), だいたい (en gros), すこし (un peu).',
        fullAudioJp: 'よくわかります。',
      },
      {
        prompt: 'Complétez « J’ai beaucoup d’argent » (quantité + affirmatif) :',
        sentenceBefore: 'おかねが ',
        sentenceAfter: ' あります。',
        options: ['たくさん', 'よく', 'あまり', 'ぜんぜん'],
        answer: 'たくさん',
        explanation: 'Pour une grande quantité avec あります, on utilise たくさん (et non よく).',
        fullAudioJp: 'おかねがたくさんあります。',
      },
      {
        prompt: 'Complétez « Comme je n’ai pas le temps, je ne lis pas le journal » :',
        sentenceBefore: 'じかんが ありません',
        sentenceAfter: '、しんぶんを よみません。',
        options: ['から', 'まで', 'と', 'や'],
        answer: 'から',
        explanation: '(P1) から、(P2) indique que P1 est la cause de P2.',
        fullAudioJp: 'じかんがありませんから、しんぶんをよみません。',
      },
      {
        prompt: 'Comment demander « Pourquoi ne lisez-vous pas le journal le matin ? » :',
        sentenceBefore: '',
        sentenceAfter: ' あさ しんぶんを よみませんか。',
        options: ['どうして', 'どんな', 'いつ', 'どこ'],
        answer: 'どうして',
        explanation: 'どうして signifie « pourquoi » et demande la cause.',
        fullAudioJp: 'どうしてあさしんぶんをよみませんか。',
      },
    ],
  },
  {
    id: 'grammar-l10',
    number: 10,
    title: 'Leçon 10 — Grammaire',
    subtitle: 'Existence (あります / います), localisation (に / は), positions (の + position), や〜など',
    vocabListId: 'jp-lecon-10',
    points: [
      {
        number: '①',
        formula: '(N) が あります。／います。(il y a ---)',
        summary: 'Exprimer l’existence ou la présence d’une chose ou d’un être vivant.',
        notes: [
          'N (la chose ou la personne) est le sujet, marqué par が.',
          'あります : employé pour les objets inanimés qui ne bougent pas par eux-mêmes (objets, plantes, lieux…).',
          'います : employé pour les personnes et les animaux (êtres vivants qui bougent par eux-mêmes).',
        ],
        examples: [
          {jp: 'コンピュータが あります。', translation: 'Il y a un ordinateur.'},
          {jp: 'さくらが あります。', translation: 'Il y a un cerisier.'},
          {jp: 'こうえんが あります。', translation: 'Il y a un parc.'},
          {jp: '男の人が います。', translation: 'Il y a un homme.'},
          {jp: '犬が います。', translation: 'Il y a un chien.'},
        ],
      },
      {
        number: '②',
        formula: 'N1 (lieu) に N2 が あります。／います。',
        summary: 'Dire ce qui se trouve dans un lieu précis.',
        notes: [
          '1) Le lieu (N1) où se trouve N2 est marqué par に.',
          '2) Pour demander ce qu’il y a / qui se trouve dans ce lieu : なにが ありますか (objet) / だれが いますか (personne).',
        ],
        examples: [
          {
            jp: 'ちかに なにが ありますか。',
            translation: 'Qu’y a-t-il au sous-sol ?',
            replyJp: 'レストランが あります。',
            replyTranslation: 'Il y a un restaurant.',
          },
          {
            jp: 'うけつけに だれが いますか。',
            translation: 'Qui est à la réception ?',
            replyJp: '木村さんが います。',
            replyTranslation: 'Il y a M. Kimura.',
          },
        ],
      },
      {
        number: '③',
        formula: 'N1 は N2 (lieu) に あります。／います。',
        summary: 'Dire où se trouve une chose ou une personne déjà connue (thème N1 + は).',
        notes: [
          '1) Le locuteur aborde N1 comme thème de conversation (particule は) et explique où il se trouve.',
          '2) Pour demander où se trouve N1 : N1 は どこに ありますか／いますか。',
        ],
        examples: [
          {
            jp: 'とうきょうディズニーランドは ちばけんに あります。',
            translation: 'Tokyo Disneyland se trouve dans la préfecture de Chiba.',
          },
          {
            jp: 'ミラーさんは じむしょに います。',
            translation: 'M. Miller est au bureau.',
          },
          {
            jp: 'ミラーさんは どこに いますか。',
            translation: 'Où est M. Miller ?',
            replyJp: 'じむしょに います。',
            replyTranslation: 'Il est au bureau.',
          },
        ],
      },
      {
        number: '④',
        formula: 'N1 (chose / personne / lieu) の N2 (position)',
        summary: 'Préciser la position relative avec un nom de position.',
        notes: [
          'Noms de position : 上（うえ : sur）、下（した : sous）、前（まえ : devant）、後ろ（うしろ : derrière）、右（みぎ : droite）、左（ひだり : gauche）、中（なか : dedans）、外（そと : dehors）、となり（à côté）、近く（ちかく : près）、間（あいだ : entre）.',
        ],
        examples: [
          {
            jp: 'つくえの上に しゃしんが あります。',
            translation: 'Il y a une photo sur le bureau.',
          },
          {
            jp: 'ゆうびんきょくは ぎんこうの となりに あります。',
            translation: 'La poste se trouve à côté de la banque.',
          },
          {
            jp: 'えきの ちかくで ともだちに あいました。',
            translation: 'J’ai rencontré un ami près de la gare.',
          },
        ],
      },
      {
        number: '⑤',
        formula: 'N1 や N2（など）',
        summary: 'Énumération non exhaustive (« N1, N2, etc. »).',
        notes: [
          'や relie des noms en donnant quelques exemples représentatifs (alors que と donne une liste exhaustive).',
          'など après le dernier nom précise qu’il y a encore d’autres éléments.',
        ],
        examples: [
          {
            jp: 'はこのなかに てがみや しゃしん（など）が あります。',
            translation: 'Dans la boîte, il y a des lettres, des photos, etc.',
          },
        ],
      },
    ],
    quiz: [
      {
        prompt: 'Complétez « Il y a un chat » (être vivant) :',
        sentenceBefore: 'ねこが ',
        sentenceAfter: '。',
        options: ['います', 'あります', 'します', 'きます'],
        answer: 'います',
        explanation: 'います est utilisé pour les personnes et les animaux ; あります pour les objets, plantes et lieux.',
        fullAudioJp: 'ねこがいます。',
      },
      {
        prompt: 'Complétez « Il y a une photo sur le bureau » :',
        sentenceBefore: 'つくえ',
        sentenceAfter: ' 上に しゃしんが あります。',
        options: ['の', 'に', 'で', 'は'],
        answer: 'の',
        explanation: 'On relie le repère et la position par の : N1 の N2 (position).',
        fullAudioJp: 'つくえのうえにしゃしんがあります。',
      },
      {
        prompt: 'Quelle particule utilise-t-on pour une énumération non exhaustive (« des lettres, des photos, etc. ») ?',
        sentenceBefore: 'てがみ',
        sentenceAfter: ' しゃしんなどが あります。',
        options: ['や', 'と', 'も', 'へ'],
        answer: 'や',
        explanation: 'や (+ など) sert à donner quelques exemples non exhaustifs.',
        fullAudioJp: 'てがみやしゃしんなどがあります。',
      },
      {
        prompt: 'Complétez « Il y a un cerisier » (plante = inanimé en japonais) :',
        sentenceBefore: 'さくらが ',
        sentenceAfter: '。',
        options: ['あります', 'います', 'します', 'みます'],
        answer: 'あります',
        explanation: 'Les plantes et les arbres ne bougent pas par eux-mêmes : on emploie あります.',
        fullAudioJp: 'さくらがあります。',
      },
      {
        prompt: 'Quelle particule marque le lieu où se trouve quelque chose avec あります／います ?',
        sentenceBefore: 'ちか',
        sentenceAfter: ' レストランが あります。',
        options: ['に', 'で', 'を', 'へ'],
        answer: 'に',
        explanation: 'Dans « N1 (lieu) に N2 が あります／います », le lieu d’existence prend に.',
        fullAudioJp: 'ちかにレストランがあります。',
      },
      {
        prompt: 'Comment demander « Qui est à la réception ? » :',
        sentenceBefore: 'うけつけに ',
        sentenceAfter: ' いますか。',
        options: ['だれが', 'なにが', 'どこが', 'どれが'],
        answer: 'だれが',
        explanation: 'Pour demander qui est dans un lieu, on utilise だれが いますか.',
        fullAudioJp: 'うけつけにだれがいますか。',
      },
      {
        prompt: 'Complétez « M. Miller est au bureau » (thème connu M. Miller) :',
        sentenceBefore: 'ミラーさん',
        sentenceAfter: ' じむしょに います。',
        options: ['は', 'に', 'で', 'を'],
        answer: 'は',
        explanation: 'Quand N1 est le thème déjà connu, on le marque avec は : N1 は N2 (lieu) に います.',
        fullAudioJp: 'ミラーさんはじむしょにいます。',
      },
      {
        prompt: 'Comment demander « Où se trouve Tokyo Disneyland ? » :',
        sentenceBefore: 'とうきょうディズニーランドは ',
        sentenceAfter: ' ありますか。',
        options: ['どこに', 'どこで', 'なにが', 'だれが'],
        answer: 'どこに',
        explanation: 'Structure : N1 は どこに ありますか／いますか。',
        fullAudioJp: 'とうきょうディズニーランドはどこにありますか。',
      },
      {
        prompt: 'Complétez « La poste se trouve à côté de la banque » :',
        sentenceBefore: 'ゆうびんきょくは ぎんこうの ',
        sentenceAfter: ' あります。',
        options: ['となりに', 'うえに', 'なかに', 'したに'],
        answer: 'となりに',
        explanation: 'となり signifie « à côté / voisin ».',
        fullAudioJp: 'ゆうびんきょくはぎんこうのとなりにあります。',
      },
      {
        prompt: 'Complétez « J’ai rencontré un ami près de la gare » (lieu d’action !) :',
        sentenceBefore: 'えきの ちかく',
        sentenceAfter: ' ともだちに あいました。',
        options: ['で', 'に', 'の', 'を'],
        answer: 'で',
        explanation: 'あいました est un verbe d’action, donc le lieu où l’action a lieu prend で.',
        fullAudioJp: 'えきのちかくでともだちにあいました。',
      },
    ],
  },
  {
    id: 'grammar-l11',
    number: 11,
    title: 'Leçon 11 — Grammaire',
    subtitle: 'Façons de compter, auxiliaires numéraux, interrogatifs, ぐらい, fréquence et だけ',
    vocabListId: 'jp-lecon-11',
    points: [
      {
        number: '①',
        formula: 'Façon de compter & Auxiliaires numéraux (compteurs)',
        summary: 'Compter jusqu’à 10 (ひとつ…とお) et utiliser les suffixes unitaires après les nombres.',
        notes: [
          '1) ひとつ、ふたつ、みっつ…とお : utilisé pour compter des objets jusqu’à 10 (à partir de 11, on utilise les nombres standards).',
          '2) Auxiliaires numéraux : choisis selon la catégorie de ce qu’on compte et placés directement après le nombre.',
          '3) Usage : les quantitatifs (nombre + compteur) se placent habituellement devant le verbe (exception : la durée de temps).',
        ],
        tables: [
          {
            title: 'Principaux auxiliaires numéraux (compteurs)',
            headers: ['Kanji', 'Lecture', 'Ce que l’on compte'],
            rows: [
              ['人', 'にん', 'Personnes — sauf ひとり (1), ふたり (2), よにん (4)'],
              ['台', 'だい', 'Machines, véhicules (voitures, bicyclettes…)'],
              ['枚', 'まい', 'Choses minces ou plates (papiers, chemises, assiettes, CD…)'],
              ['回', 'かい', 'Nombre de fois'],
              ['分', 'ふん', 'Minutes'],
              ['時間', 'じかん', 'Nombre d’heures (durée)'],
              [
                '日',
                'にち',
                'Nombre de jours (identique aux dates, sauf いちにち = 1 jour, et non ついたち)',
              ],
              ['週間', 'しゅうかん', 'Nombre de semaines'],
              ['か月', 'かげつ', 'Nombre de mois'],
              ['年', 'ねん', 'Nombre d’années'],
            ],
          },
        ],
        examples: [
          {
            jp: 'りんごを よっつ かいました。',
            translation: 'J’ai acheté quatre pommes.',
          },
          {
            jp: 'がい国人の 学生が ふたり います。',
            translation: 'Il y a deux étudiants étrangers.',
          },
          {
            jp: '国で 2か月 日本語を 勉強しました。',
            translation: 'J’ai étudié le japonais pendant 2 mois dans mon pays.',
          },
        ],
      },
      {
        number: '②',
        formula: 'Mots interrogatifs de quantité & ぐらい',
        summary: 'Demander combien et exprimer une approximation.',
        notes: [
          'Objets comptés avec ひとつ、ふたつ… → いくつ (« combien ? »).',
          'Objets comptés avec un compteur → なん + compteur (ex. なんにん, なんだい, なんまい…).',
          'Durée de temps → どのくらい (« combien de temps à peu près ? »).',
          'ぐらい ajouté après un mot quantitatif signifie « environ / à peu près ».',
        ],
      },
      {
        number: '③',
        formula: 'Mot quantitatif (période) に 一回 V',
        summary: 'Exprimer la fréquence d’une action (« une fois par période »).',
        examples: [
          {
            jp: '1しゅうかんに 1かい テニスを します。',
            translation: 'Je joue au tennis une fois par semaine.',
          },
        ],
      },
      {
        number: '④',
        formula: 'Mot quantitatif だけ ／ N だけ',
        summary: 'Exprimer la restriction (« seulement / uniquement »).',
        notes: [
          'だけ (« seul, seulement ») se place après le mot quantitatif ou le nom pour signifier qu’il n’y a rien (ou personne) d’autre.',
        ],
        examples: [
          {
            jp: 'IMCに がい国人の しゃいんが ひとりだけ います。',
            translation: 'À IMC, il y a seulement un employé étranger.',
          },
          {
            jp: 'やすみは 日曜日だけ です。',
            translation: 'Mon jour de repos est uniquement le dimanche.',
          },
        ],
      },
    ],
    quiz: [
      {
        prompt: 'Quel compteur utilise-t-on pour des objets fins et plats (papiers, chemises, CD) ?',
        sentenceBefore: 'シャツを 3',
        sentenceAfter: ' かいました。',
        options: ['まい', 'だい', 'にん', 'かい'],
        answer: 'まい',
        explanation: '枚（まい）sert à compter les objets plats ou minces.',
        fullAudioJp: 'シャツをさんまいかいました。',
      },
      {
        prompt: 'Comment dit-on « deux personnes » ?',
        sentenceBefore: 'がくせいが ',
        sentenceAfter: ' います。',
        options: ['ふたり', 'ににん', 'ふたつ', 'ひとり'],
        answer: 'ふたり',
        explanation: '1 personne = ひとり, 2 personnes = ふたり, 4 personnes = よにん.',
        fullAudioJp: 'がくせいがふたりいます。',
      },
      {
        prompt: 'Complétez « Mon congé est seulement le dimanche » :',
        sentenceBefore: 'やすみは 日曜日',
        sentenceAfter: ' です。',
        options: ['だけ', 'ぐらい', 'から', 'まで'],
        answer: 'だけ',
        explanation: 'N だけ signifie « seulement / uniquement N ».',
        fullAudioJp: 'やすみはにちようびだけです。',
      },
      {
        prompt: 'Complétez « J’ai acheté quatre pommes » (compteur général ひとつ…とお) :',
        sentenceBefore: 'りんごを ',
        sentenceAfter: ' かいました。',
        options: ['よっつ', 'よにん', 'よっか', 'ふたつ'],
        answer: 'よっつ',
        explanation: 'Pour compter des objets jusqu’à 10 : ひとつ(1), ふたつ(2), みっつ(3), よっつ(4)…',
        fullAudioJp: 'りんごをよっつかいました。',
      },
      {
        prompt: 'Quel compteur emploie-t-on pour les machines et véhicules (voitures, vélos) ?',
        sentenceBefore: 'じてんしゃが 2',
        sentenceAfter: ' あります。',
        options: ['だい', 'まい', 'にん', 'かい'],
        answer: 'だい',
        explanation: '台（だい）compte les machines, appareils et véhicules.',
        fullAudioJp: 'じてんしゃがにだいあります。',
      },
      {
        prompt: 'Quel mot interrogatif utilise-t-on pour demander « combien d’objets » (ひとつ…) ?',
        sentenceBefore: 'みかんを ',
        sentenceAfter: ' かいましたか。',
        options: ['いくつ', 'どのくらい', 'なんにん', 'いつ'],
        answer: 'いくつ',
        explanation: 'いくつ demande le nombre d’objets comptés avec ひとつ、ふたつ…',
        fullAudioJp: 'みかんをいくつかいましたか。',
      },
      {
        prompt: 'Comment demander une durée (« Combien de temps à peu près ? ») :',
        sentenceBefore: '',
        sentenceAfter: ' 日本語を 勉強しましたか。',
        options: ['どのくらい', 'いくつ', 'なんまい', 'だれ'],
        answer: 'どのくらい',
        explanation: 'どのくらい sert à demander une durée de temps.',
        fullAudioJp: 'どのくらいにほんごをべんきょうしましたか。',
      },
      {
        prompt: 'Comment dire « environ 2 mois » ?',
        sentenceBefore: '2か月',
        sentenceAfter: ' 勉強しました。',
        options: ['ぐらい', 'だけ', 'から', 'まで'],
        answer: 'ぐらい',
        explanation: 'ぐらい placé après un mot quantitatif signifie « environ / à peu près ».',
        fullAudioJp: 'にかげつぐらいべんきょうしました。',
      },
      {
        prompt: 'Complétez l’expression de fréquence « Je joue au tennis une fois par semaine » :',
        sentenceBefore: '1しゅうかん',
        sentenceAfter: ' 1かい テニスを します。',
        options: ['に', 'で', 'を', 'と'],
        answer: 'に',
        explanation: 'Formule de fréquence : période に Xかい V (« X fois par période »).',
        fullAudioJp: 'いっしゅうかんにいっかいテニスをします。',
      },
      {
        prompt: 'Comment dit-on « une durée d’un jour » (attention à l’exception !) ?',
        sentenceBefore: 'くにへ かえるのに ',
        sentenceAfter: ' かかります。',
        options: ['いちにち', 'ついたち', 'ひとつ', 'ひとり'],
        answer: 'いちにち',
        explanation: 'Pour une durée d’un jour, on dit いちにち (et non ついたち, qui signifie le 1er du mois).',
        fullAudioJp: 'くにへかえるのにいちにちかかります。',
      },
    ],
  },
];
