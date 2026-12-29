import {WorkbookSheet} from './workbookTypes';

/**
 * Série 2 d’exercices originaux inventés pour les Leçons 6 à 11 (V2.0.0) :
 * tableaux ciblés, textes suivis avec audio et défis pratiques de grammaire.
 */
export const INVENTED_V2_SHEETS_6_TO_11: Record<number, WorkbookSheet[]> = {
  // =========================================================================
  // LEÇON 6 — 6-9 & 6-10
  // =========================================================================
  6: [
    {
      id: '6-9',
      number: '6-9',
      shortTab: '6-9 なに・週末文',
      titleJp: '「なに」と「なん」の区別・土曜日の日記',
      titleFr: 'Distinguer なに vs なん et compléter un récit continu de week-end',
      blocks: [
        {
          type: 'table-fill',
          id: 'b-6-9-nani',
          title: 'I. Écrivez « なに » ou « なん » selon le mot qui suit',
          instruction:
            'Règle : なん devant t / d / n et devant les compteurs (じ, さい, がい, ようび…) ; なに devant を / が / か.',
          headers: [
            {label: '文', sublabel: 'Contexte'},
            {label: 'なに／なん', sublabel: 'Lecture correcte'},
          ],
          rows: [
            {
              id: 'tr-69-1',
              rowHeader: '①',
              rowSublabel: 'Que mangez-vous ?',
              cells: [
                {kind: 'given', text: '（　）を たべますか。'},
                {
                  kind: 'blank',
                  id: 'tb-69-1',
                  expectedDisplay: 'なに',
                  acceptedAnswers: ['なに', 'nani'],
                },
              ],
            },
            {
              id: 'tr-69-2',
              rowHeader: '②',
              rowSublabel: 'Qu’est-ce que c’est ?',
              cells: [
                {kind: 'given', text: 'それは（　）ですか。'},
                {
                  kind: 'blank',
                  id: 'tb-69-2',
                  expectedDisplay: 'なん',
                  acceptedAnswers: ['なん', 'nan'],
                },
              ],
            },
            {
              id: 'tr-69-3',
              rowHeader: '③',
              rowSublabel: 'Un livre de quoi ?',
              cells: [
                {kind: 'given', text: '（　）の ほんですか。'},
                {
                  kind: 'blank',
                  id: 'tb-69-3',
                  expectedDisplay: 'なん',
                  acceptedAnswers: ['なん', 'nan'],
                },
              ],
            },
            {
              id: 'tr-69-4',
              rowHeader: '④',
              rowSublabel: 'Que faites-vous demain ?',
              cells: [
                {kind: 'given', text: 'あした（　）を しますか。'},
                {
                  kind: 'blank',
                  id: 'tb-69-4',
                  expectedDisplay: 'なに',
                  acceptedAnswers: ['なに', 'nani'],
                },
              ],
            },
            {
              id: 'tr-69-5',
              rowHeader: '⑤',
              rowSublabel: 'Quelle heure est-il ?',
              cells: [
                {kind: 'given', text: 'いま（　）じですか。'},
                {
                  kind: 'blank',
                  id: 'tb-69-5',
                  expectedDisplay: 'なん',
                  acceptedAnswers: ['なん', 'nan'],
                },
              ],
            },
            {
              id: 'tr-69-6',
              rowHeader: '⑥',
              rowSublabel: 'Quel jour sommes-nous ?',
              cells: [
                {kind: 'given', text: 'きょうは（　）ようびですか。'},
                {
                  kind: 'blank',
                  id: 'tb-69-6',
                  expectedDisplay: 'なん',
                  acceptedAnswers: ['なん', 'nan'],
                },
              ],
            },
          ],
        },
        {
          type: 'fill-lines',
          id: 'b-6-9-story',
          title: 'II. Texte continu : mon samedi habituel',
          instruction: 'Complétez le récit avec les adverbes et particules de la Leçon 6.',
          inlineParagraph: true,
          paragraphAudioJp:
            'わたしは いつも どようびに スーパーで やさいと くだものを かいます。ときどき レストランで ともだちに あいます。いっしょに ひるごはんを たべます。それから えいがを みます。',
          wordBank: [
            {id: 'wb69-1', text: 'いつも'},
            {id: 'wb69-2', text: 'で'},
            {id: 'wb69-3', text: 'ときどき'},
            {id: 'wb69-4', text: 'に'},
            {id: 'wb69-5', text: 'いっしょに'},
            {id: 'wb69-6', text: 'それから'},
          ],
          rows: [
            {
              id: 'r-69-p1',
              segments: [
                {kind: 'text', text: 'わたしは '},
                {
                  kind: 'blank',
                  id: 'f-69-1',
                  expectedDisplay: 'いつも',
                  acceptedAnswers: ['いつも', 'itsumo'],
                  widthClass: 'w-24',
                },
                {kind: 'text', text: '（toujours）どようびに スーパー'},
                {
                  kind: 'blank',
                  id: 'f-69-2',
                  expectedDisplay: 'で',
                  acceptedAnswers: ['で', 'de'],
                  widthClass: 'w-14',
                  shaded: true,
                },
                {kind: 'text', text: ' やさいと くだものを かいます。'},
                {
                  kind: 'blank',
                  id: 'f-69-3',
                  expectedDisplay: 'ときどき',
                  acceptedAnswers: ['ときどき', '時々', 'tokidoki'],
                  widthClass: 'w-28',
                },
                {kind: 'text', text: '（parfois）レストランで ともだち'},
                {
                  kind: 'blank',
                  id: 'f-69-4',
                  expectedDisplay: 'に',
                  acceptedAnswers: ['に', 'ni'],
                  widthClass: 'w-14',
                  shaded: true,
                },
                {kind: 'text', text: ' あいます。'},
                {
                  kind: 'blank',
                  id: 'f-69-5',
                  expectedDisplay: 'いっしょに',
                  acceptedAnswers: ['いっしょに', '一緒に', 'isshoni'],
                  widthClass: 'w-32',
                },
                {kind: 'text', text: '（ensemble）ひるごはんを たべます。'},
                {
                  kind: 'blank',
                  id: 'f-69-6',
                  expectedDisplay: 'それから',
                  acceptedAnswers: ['それから', 'sorekara'],
                  widthClass: 'w-28',
                },
                {kind: 'text', text: '（ensuite）えいがを みます。'},
              ],
            },
          ],
        },
      ],
    },
    {
      id: '6-10',
      number: '6-10',
      shortTab: '6-10 実践チェック',
      titleJp: '第6課 実践チェック（/8）',
      titleFr: '8 pièges sur les verbes d’action, で/を/に et les invitations',
      blocks: [
        {
          type: 'grammar-check',
          id: 'b-6-10-gc',
          totalPoints: 8,
          items: [
            {
              id: 'gc610-1',
              number: 1,
              segments: [
                {kind: 'text', text: 'きのう にわ '},
                {kind: 'bracket', id: 'gb-610-1', options: ['で', 'へ'], correctIndex: 0},
                {kind: 'text', text: ' しゃしんを とりました。'},
              ],
              explanationFr: 'Lieu où se déroule l’action de prendre des photos → で.',
              fullAudioJp: 'きのう にわで しゃしんを とりました。',
            },
            {
              id: 'gc610-2',
              number: 2,
              segments: [
                {kind: 'text', text: 'あした ともだち '},
                {kind: 'bracket', id: 'gb-610-2', options: ['を', 'に'], correctIndex: 1},
                {kind: 'text', text: ' あいます。'},
              ],
              explanationFr: 'Le verbe あいます (rencontrer quelqu’un) prend toujours la particule に.',
              fullAudioJp: 'あした ともだちに あいます。',
            },
            {
              id: 'gc610-3',
              number: 3,
              segments: [
                {kind: 'speaker', text: 'A：'},
                {kind: 'text', text: 'いっしょに コーヒーを のみませんか。'},
                {kind: 'br'},
                {kind: 'speaker', text: 'B：'},
                {kind: 'text', text: 'ええ、'},
                {kind: 'bracket', id: 'gb-610-3', options: ['のみましょう', 'のみませんでした'], correctIndex: 0},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'Pour accepter une invitation en ～ませんか, on répond par ～ましょう.',
              fullAudioJp: 'いっしょに コーヒーを のみませんか。ええ、のみましょう。',
            },
            {
              id: 'gc610-4',
              number: 4,
              segments: [
                {kind: 'text', text: 'けさ なにも '},
                {kind: 'bracket', id: 'gb-610-4', options: ['たべました', 'たべませんでした'], correctIndex: 1},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'なにも (rien) exige toujours une forme négative (たべませんでした).',
              fullAudioJp: 'けさ なにも たべませんでした。',
            },
            {
              id: 'gc610-5',
              number: 5,
              segments: [
                {kind: 'text', text: 'わたしは たばこを '},
                {kind: 'bracket', id: 'gb-610-5', options: ['すいません', 'のみません'], correctIndex: 0},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'Avec たばこ (cigarette), le verbe est すいます / すいません (fumer).',
              fullAudioJp: 'わたしは たばこを すいません。',
            },
            {
              id: 'gc610-6',
              number: 6,
              segments: [
                {kind: 'text', text: 'まいばん おんがくの シーディーを '},
                {kind: 'bracket', id: 'gb-610-6', options: ['みます', 'ききます'], correctIndex: 1},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'Écouter un CD → ききます (みます = regarder).',
              fullAudioJp: 'まいばん おんがくの シーディーを ききます。',
            },
            {
              id: 'gc610-7',
              number: 7,
              segments: [
                {kind: 'text', text: 'にちようび うちで しゅくだいを '},
                {kind: 'bracket', id: 'gb-610-7', options: ['します', 'かいます'], correctIndex: 0},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'Faire ses devoirs → しゅくだいを します.',
              fullAudioJp: 'にちようび うちで しゅくだいを します。',
            },
            {
              id: 'gc610-8',
              number: 8,
              segments: [
                {kind: 'speaker', text: 'A：'},
                {kind: 'text', text: 'あした 10じに えきで あいましょう。'},
                {kind: 'br'},
                {kind: 'speaker', text: 'B：'},
                {kind: 'bracket', id: 'gb-610-8', options: ['わかりました。', 'はじめまして。'], correctIndex: 0},
              ],
              explanationFr: 'わかりました = « C’est compris / D’accord ! ».',
              fullAudioJp: 'あした じゅうじに えきで あいましょう。わかりました。',
            },
          ],
        },
      ],
    },
  ],

  // =========================================================================
  // LEÇON 7 — 7-10 & 7-11
  // =========================================================================
  7: [
    {
      id: '7-10',
      number: '7-10',
      shortTab: '7-10 道具とクリスマス',
      titleJp: '行動と道具のペア・クリスマスの日記',
      titleFr: 'Associer chaque action à son outil (で) et compléter un récit de Noël',
      blocks: [
        {
          type: 'table-fill',
          id: 'b-7-10-tools',
          title: 'I. Quel outil utilise-t-on pour chaque action ? (Leçon 7)',
          instruction: 'Écrivez le nom de l’outil approprié en hiragana ou katakana.',
          headers: [
            {label: '行動', sublabel: 'Action'},
            {label: 'どうぐ', sublabel: 'Outil (～で)'},
          ],
          rows: [
            {
              id: 'tr-710-1',
              rowHeader: '①',
              rowSublabel: 'manger du riz',
              cells: [
                {kind: 'given', text: '（　）で ごはんを たべます'},
                {
                  kind: 'blank',
                  id: 'tb-710-1',
                  expectedDisplay: 'はし',
                  acceptedAnswers: ['はし', '箸', 'スプーン', 'hashi'],
                },
              ],
            },
            {
              id: 'tr-710-2',
              rowHeader: '②',
              rowSublabel: 'couper du papier',
              cells: [
                {kind: 'given', text: '（　）で かみを きります'},
                {
                  kind: 'blank',
                  id: 'tb-710-2',
                  expectedDisplay: 'はさみ',
                  acceptedAnswers: ['はさみ', '鋏', 'hasami'],
                },
              ],
            },
            {
              id: 'tr-710-3',
              rowHeader: '③',
              rowSublabel: 'couper de la viande',
              cells: [
                {kind: 'given', text: '（　）で にくを きります'},
                {
                  kind: 'blank',
                  id: 'tb-710-3',
                  expectedDisplay: 'ナイフ',
                  acceptedAnswers: ['ナイフ', 'ないふ', 'naifu'],
                },
              ],
            },
            {
              id: 'tr-710-4',
              rowHeader: '④',
              rowSublabel: 'envoyer un fax',
              cells: [
                {kind: 'given', text: '（　）で レポートを おくります'},
                {
                  kind: 'blank',
                  id: 'tb-710-4',
                  expectedDisplay: 'ファックス',
                  acceptedAnswers: ['ファックス', 'パソコン', 'ふぁっくす', 'ぱそこん', 'fakkusu', 'pasokon'],
                },
              ],
            },
            {
              id: 'tr-710-5',
              rowHeader: '⑤',
              rowSublabel: 'écrire une lettre',
              cells: [
                {kind: 'given', text: '（　）で てがみを かきます'},
                {
                  kind: 'blank',
                  id: 'tb-710-5',
                  expectedDisplay: 'ペン',
                  acceptedAnswers: ['ペン', 'えんぴつ', 'ぺん', 'pen', 'enpitsu'],
                },
              ],
            },
            {
              id: 'tr-710-6',
              rowHeader: '⑥',
              rowSublabel: 'téléphoner à la maison',
              cells: [
                {kind: 'given', text: 'うちへ（　）を かけます'},
                {
                  kind: 'blank',
                  id: 'tb-710-6',
                  expectedDisplay: 'でんわ',
                  acceptedAnswers: ['でんわ', '電話', 'denwa'],
                },
              ],
            },
          ],
        },
        {
          type: 'fill-lines',
          id: 'b-7-10-story',
          title: 'II. Texte continu : mon Noël en famille',
          instruction: 'Complétez le récit avec les verbes d’échange et les mots de famille.',
          inlineParagraph: true,
          paragraphAudioJp:
            'きょねんの クリスマスに わたしは ちちに シャツを あげました。ははに はなを あげました。わたしは ちちと ははから とけいを もらいました。そして、かぞくに でんわを かけました。',
          wordBank: [
            {id: 'wb710-1', text: 'ちち'},
            {id: 'wb710-2', text: 'あげました'},
            {id: 'wb710-3', text: 'はは'},
            {id: 'wb710-4', text: 'から'},
            {id: 'wb710-5', text: 'もらいました'},
            {id: 'wb710-6', text: 'かけました'},
          ],
          rows: [
            {
              id: 'r-710-p1',
              segments: [
                {kind: 'text', text: 'きょねんの クリスマスに わたしは '},
                {
                  kind: 'blank',
                  id: 'f-710-1',
                  expectedDisplay: 'ちち',
                  acceptedAnswers: ['ちち', '父', 'chichi'],
                  widthClass: 'w-20',
                },
                {kind: 'text', text: '（mon père）に シャツを '},
                {
                  kind: 'blank',
                  id: 'f-710-2',
                  expectedDisplay: 'あげました',
                  acceptedAnswers: ['あげました', 'agemashita'],
                  widthClass: 'w-32',
                },
                {kind: 'text', text: '。'},
                {
                  kind: 'blank',
                  id: 'f-710-3',
                  expectedDisplay: 'はは',
                  acceptedAnswers: ['はは', '母', 'haha'],
                  widthClass: 'w-20',
                },
                {kind: 'text', text: '（ma mère）に はなを あげました。わたしは ちちと はは'},
                {
                  kind: 'blank',
                  id: 'f-710-4',
                  expectedDisplay: 'から',
                  acceptedAnswers: ['から', 'に', 'kara', 'ni'],
                  widthClass: 'w-20',
                  shaded: true,
                },
                {kind: 'text', text: ' とけいを '},
                {
                  kind: 'blank',
                  id: 'f-710-5',
                  expectedDisplay: 'もらいました',
                  acceptedAnswers: ['もらいました', '貰いました', 'moraimashita'],
                  widthClass: 'w-36',
                },
                {kind: 'text', text: '。そして、かぞくに でんわを '},
                {
                  kind: 'blank',
                  id: 'f-710-6',
                  expectedDisplay: 'かけました',
                  acceptedAnswers: ['かけました', 'kakemashita'],
                  widthClass: 'w-32',
                },
                {kind: 'text', text: '。'},
              ],
            },
          ],
        },
      ],
    },
    {
      id: '7-11',
      number: '7-11',
      shortTab: '7-11 実践チェック',
      titleJp: '第7課 実践チェック（/8）',
      titleFr: '8 pièges sur で (outil/langue), donner/recevoir, famille et もう/まだ',
      blocks: [
        {
          type: 'grammar-check',
          id: 'b-7-11-gc',
          totalPoints: 8,
          items: [
            {
              id: 'gc711-1',
              number: 1,
              segments: [
                {kind: 'text', text: '「ありがとう」は えいご '},
                {kind: 'bracket', id: 'gb-711-1', options: ['で', 'に'], correctIndex: 0},
                {kind: 'text', text: ' なんですか。'},
              ],
              explanationFr: 'La langue employée est un moyen/outil → particule で (えいごで).',
              fullAudioJp: 'ありがとうは えいごで なんですか。',
            },
            {
              id: 'gc711-2',
              number: 2,
              segments: [
                {kind: 'text', text: 'わたしは やまださん '},
                {kind: 'bracket', id: 'gb-711-2', options: ['に', 'から'], correctIndex: 0},
                {kind: 'text', text: ' おかねを かしました。'},
              ],
              explanationFr: 'Avec かします (prêter à quelqu’un), le destinataire prend に (jamais から).',
              fullAudioJp: 'わたしは やまださんに おかねを かしました。',
            },
            {
              id: 'gc711-3',
              number: 3,
              segments: [
                {kind: 'text', text: 'わたしは ぎんこう '},
                {kind: 'bracket', id: 'gb-711-3', options: ['から', 'で'], correctIndex: 0},
                {kind: 'text', text: ' おかねを かりました。'},
              ],
              explanationFr: 'Quand on emprunte à une institution (ぎんこう), on emploie から (jamais に pour une organisation).',
              fullAudioJp: 'わたしは ぎんこうから おかねを かりました。',
            },
            {
              id: 'gc711-4',
              number: 4,
              segments: [
                {kind: 'text', text: 'さとうさんの '},
                {kind: 'bracket', id: 'gb-711-4', options: ['はは', 'おかあさん'], correctIndex: 1},
                {kind: 'text', text: ' は いしゃです。'},
              ],
              explanationFr: 'Pour parler de la mère de quelqu’un d’autre → おかあさん (はは = ma propre mère).',
              fullAudioJp: 'さとうさんの おかあさんは いしゃです。',
            },
            {
              id: 'gc711-5',
              number: 5,
              segments: [
                {kind: 'speaker', text: 'A：'},
                {kind: 'text', text: 'もう にもつを おくりましたか。'},
                {kind: 'br'},
                {kind: 'speaker', text: 'B：'},
                {kind: 'text', text: 'いいえ、'},
                {kind: 'bracket', id: 'gb-711-5', options: ['まだです', 'まだ おくりませんでした'], correctIndex: 0},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'En japonais, on répond toujours « いいえ、まだです » (pas encore), jamais まだ〜ませんでした.',
              fullAudioJp: 'もう にもつを おくりましたか。いいえ、まだです。',
            },
            {
              id: 'gc711-6',
              number: 6,
              segments: [
                {kind: 'text', text: 'わたしは ミラーさんに にほんごを '},
                {kind: 'bracket', id: 'gb-711-6', options: ['おしえました', 'ならいました'], correctIndex: 0},
                {kind: 'text', text: '。（C’est moi qui suis le professeur）'},
              ],
              explanationFr: 'Enseigner à quelqu’un = おしえます ; apprendre de quelqu’un = ならいます.',
              fullAudioJp: 'わたしは ミラーさんに にほんごを おしえました。',
            },
            {
              id: 'gc711-7',
              number: 7,
              segments: [
                {kind: 'text', text: 'て '},
                {kind: 'bracket', id: 'gb-711-7', options: ['で', 'を'], correctIndex: 0},
                {kind: 'text', text: ' ごはんを たべます。'},
              ],
              explanationFr: 'てで (avec la main) : la main est le moyen utilisé → で.',
              fullAudioJp: 'てで ごはんを たべます。',
            },
            {
              id: 'gc711-8',
              number: 8,
              segments: [
                {kind: 'text', text: 'わたしは たんじょうびに ともだちから プレゼントを '},
                {kind: 'bracket', id: 'gb-711-8', options: ['あげました', 'もらいました'], correctIndex: 1},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'Avec から (de la part d’un ami), le verbe est もらいました (recevoir).',
              fullAudioJp: 'わたしは たんじょうびに ともだちから プレゼントを もらいました。',
            },
          ],
        },
      ],
    },
  ],

  // =========================================================================
  // LEÇON 8 — 8-8 & 8-9
  // =========================================================================
  8: [
    {
      id: '8-8',
      number: '8-8',
      shortTab: '8-8 修飾・手紙',
      titleJp: '名詞修飾（い／な）と 奈良からの手紙',
      titleFr: 'Relier correctement un adjectif à un nom et compléter une lettre de voyage',
      blocks: [
        {
          type: 'table-fill',
          id: 'b-8-8-mod',
          title: 'I. Reliez chaque adjectif au nom (ajoutez « な » uniquement pour les adjectifs en な !)',
          instruction: 'Attention aux faux amis きれい et ゆうめい qui sont des adjectifs en な !',
          headers: [
            {label: '形容詞 ＋ 名詞', sublabel: 'Éléments'},
            {label: 'こたえ', sublabel: 'Groupe nominal complet'},
          ],
          rows: [
            {
              id: 'tr-88-1',
              rowHeader: '①',
              rowSublabel: 'une belle ville',
              cells: [
                {kind: 'given', text: 'きれい ＋ まち'},
                {
                  kind: 'blank',
                  id: 'tb-88-1',
                  expectedDisplay: 'きれいな まち',
                  acceptedAnswers: ['きれいなまち', '綺麗な町', 'kireinamachi'],
                },
              ],
            },
            {
              id: 'tr-88-2',
              rowHeader: '②',
              rowSublabel: 'un endroit calme',
              cells: [
                {kind: 'given', text: 'しずか ＋ ところ'},
                {
                  kind: 'blank',
                  id: 'tb-88-2',
                  expectedDisplay: 'しずかな ところ',
                  acceptedAnswers: ['しずかなところ', '静かな所', 'shizukanatokoro'],
                },
              ],
            },
            {
              id: 'tr-88-3',
              rowHeader: '③',
              rowSublabel: 'une montagne célèbre',
              cells: [
                {kind: 'given', text: 'ゆうめい ＋ やま'},
                {
                  kind: 'blank',
                  id: 'tb-88-3',
                  expectedDisplay: 'ゆうめいな やま',
                  acceptedAnswers: ['ゆうめいなやま', '有名な山', 'yuumeinayama'],
                },
              ],
            },
            {
              id: 'tr-88-4',
              rowHeader: '④',
              rowSublabel: 'une personne gentille',
              cells: [
                {kind: 'given', text: 'しんせつ ＋ ひと'},
                {
                  kind: 'blank',
                  id: 'tb-88-4',
                  expectedDisplay: 'しんせつな ひと',
                  acceptedAnswers: ['しんせつなひと', '親切な人', 'shinsetsunahito'],
                },
              ],
            },
            {
              id: 'tr-88-5',
              rowHeader: '⑤',
              rowSublabel: 'une grande voiture',
              cells: [
                {kind: 'given', text: 'おおきい ＋ くるま'},
                {
                  kind: 'blank',
                  id: 'tb-88-5',
                  expectedDisplay: 'おおきい くるま',
                  acceptedAnswers: ['おおきいくるま', '大きい車', 'ookiikuruma'],
                },
              ],
            },
            {
              id: 'tr-88-6',
              rowHeader: '⑥',
              rowSublabel: 'une nourriture délicieuse',
              cells: [
                {kind: 'given', text: 'おいしい ＋ たべもの'},
                {
                  kind: 'blank',
                  id: 'tb-88-6',
                  expectedDisplay: 'おいしい たべもの',
                  acceptedAnswers: ['おいしいたべもの', '美味しい食べ物', 'oishiitabemono'],
                },
              ],
            },
            {
              id: 'tr-88-7',
              rowHeader: '⑦',
              rowSublabel: 'une fleur rouge',
              cells: [
                {kind: 'given', text: 'あかい ＋ はな'},
                {
                  kind: 'blank',
                  id: 'tb-88-7',
                  expectedDisplay: 'あかい はな',
                  acceptedAnswers: ['あかいはな', '赤い花', 'akaihana'],
                },
              ],
            },
            {
              id: 'tr-88-8',
              rowHeader: '⑧',
              rowSublabel: 'un bon dictionnaire',
              cells: [
                {kind: 'given', text: 'いい ＋ じしょ'},
                {
                  kind: 'blank',
                  id: 'tb-88-8',
                  expectedDisplay: 'いい じしょ',
                  acceptedAnswers: ['いいじしょ', 'いい辞書', 'iijisho'],
                },
              ],
            },
          ],
        },
        {
          type: 'fill-lines',
          id: 'b-8-8-letter',
          title: 'II. Texte continu : carte postale depuis Nara',
          instruction: 'Complétez la lettre avec les adjectifs et connecteurs de la Leçon 8.',
          inlineParagraph: true,
          paragraphAudioJp:
            'ならは とても ふるい まちです。そして、しずかな ところです。たべものは おいしいですが、あまり たかくないです。ひとも とても しんせつです。ならの せいかつは たのしいです。',
          wordBank: [
            {id: 'wb88-1', text: 'とても'},
            {id: 'wb88-2', text: 'そして'},
            {id: 'wb88-3', text: 'しずかな'},
            {id: 'wb88-4', text: 'が'},
            {id: 'wb88-5', text: 'あまり'},
            {id: 'wb88-6', text: 'たのしい'},
          ],
          rows: [
            {
              id: 'r-88-p1',
              segments: [
                {kind: 'text', text: 'ならは '},
                {
                  kind: 'blank',
                  id: 'f-88-1',
                  expectedDisplay: 'とても',
                  acceptedAnswers: ['とても', 'totemo'],
                  widthClass: 'w-24',
                },
                {kind: 'text', text: ' ふるい まちです。'},
                {
                  kind: 'blank',
                  id: 'f-88-2',
                  expectedDisplay: 'そして',
                  acceptedAnswers: ['そして', 'soshite'],
                  widthClass: 'w-24',
                },
                {kind: 'text', text: '、'},
                {
                  kind: 'blank',
                  id: 'f-88-3',
                  expectedDisplay: 'しずかな',
                  acceptedAnswers: ['しずかな', '静かな', 'shizukana'],
                  widthClass: 'w-28',
                },
                {kind: 'text', text: ' ところです。たべものは おいしいです'},
                {
                  kind: 'blank',
                  id: 'f-88-4',
                  expectedDisplay: 'が',
                  acceptedAnswers: ['が', 'ga'],
                  widthClass: 'w-14',
                  shaded: true,
                },
                {kind: 'text', text: '、'},
                {
                  kind: 'blank',
                  id: 'f-88-5',
                  expectedDisplay: 'あまり',
                  acceptedAnswers: ['あまり', 'amari'],
                  widthClass: 'w-24',
                },
                {kind: 'text', text: ' たかくないです。ひとも とても しんせつです。ならの せいかつは '},
                {
                  kind: 'blank',
                  id: 'f-88-6',
                  expectedDisplay: 'たのしい',
                  acceptedAnswers: ['たのしい', '楽しい', 'tanoshii'],
                  widthClass: 'w-28',
                },
                {kind: 'text', text: 'です。'},
              ],
            },
          ],
        },
      ],
    },
    {
      id: '8-9',
      number: '8-9',
      shortTab: '8-9 実践チェック',
      titleJp: '第8課 実践チェック（/8）',
      titleFr: '8 pièges majeurs sur les adjectifs en い et な (きれい, いい, あまり…)',
      blocks: [
        {
          type: 'grammar-check',
          id: 'b-8-9-gc',
          totalPoints: 8,
          items: [
            {
              id: 'gc89-1',
              number: 1,
              segments: [
                {kind: 'text', text: 'この へやは あまり '},
                {kind: 'bracket', id: 'gb-89-1', options: ['きれくないです', 'きれいじゃありません'], correctIndex: 1},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'Piège classique : きれい est un adjectif en な (et non en い) → négatif きれいじゃありません !',
              fullAudioJp: 'このへやは あまり きれいじゃありません。',
            },
            {
              id: 'gc89-2',
              number: 2,
              segments: [
                {kind: 'text', text: 'きょうは てんきが あまり '},
                {kind: 'bracket', id: 'gb-89-2', options: ['いくないです', 'よくないです'], correctIndex: 1},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'Exception incontournable : いい (bon) se conjugue toujours sur la base よい → よくないです.',
              fullAudioJp: 'きょうは てんきが あまり よくないです。',
            },
            {
              id: 'gc89-3',
              number: 3,
              segments: [
                {kind: 'text', text: 'とうきょうは '},
                {kind: 'bracket', id: 'gb-89-3', options: ['ゆうめい', 'ゆうめいな'], correctIndex: 1},
                {kind: 'text', text: ' まちです。'},
              ],
              explanationFr: 'ゆうめい est un adjectif en な → il prend な devant un nom (ゆうめいな まち).',
              fullAudioJp: 'とうきょうは ゆうめいな まちです。',
            },
            {
              id: 'gc89-4',
              number: 4,
              segments: [
                {kind: 'text', text: 'この コーヒーは '},
                {kind: 'bracket', id: 'gb-89-4', options: ['つめたい', 'さむい'], correctIndex: 0},
                {kind: 'text', text: ' です。'},
              ],
              explanationFr: 'Pour un objet ou une boisson froide au toucher → つめたい (さむい = temps/air froid).',
              fullAudioJp: 'このコーヒーは つめたいです。',
            },
            {
              id: 'gc89-5',
              number: 5,
              segments: [
                {kind: 'speaker', text: 'A：'},
                {kind: 'text', text: 'おしごとは '},
                {kind: 'bracket', id: 'gb-89-5', options: ['どう', 'どんな'], correctIndex: 0},
                {kind: 'text', text: ' ですか。'},
                {kind: 'br'},
                {kind: 'speaker', text: 'B：'},
                {kind: 'text', text: 'いそがしいですが、おもしろいです。'},
              ],
              explanationFr: 'Sans nom après l’interrogatif → どうですか (どんな doit être suivi d’un nom).',
              fullAudioJp: 'おしごとは どうですか。いそがしいですが、おもしろいです。',
            },
            {
              id: 'gc89-6',
              number: 6,
              segments: [
                {kind: 'text', text: 'きょうは '},
                {kind: 'bracket', id: 'gb-89-6', options: ['とても', 'あまり'], correctIndex: 0},
                {kind: 'text', text: ' さむいです。'},
              ],
              explanationFr: 'Phrase affirmative (さむいです) → とても (あまり exige la négation).',
              fullAudioJp: 'きょうは とても さむいです。',
            },
            {
              id: 'gc89-7',
              number: 7,
              segments: [
                {kind: 'text', text: 'この くるまは あたらしいです '},
                {kind: 'bracket', id: 'gb-89-7', options: ['が', 'そして'], correctIndex: 0},
                {kind: 'text', text: '、あまり べんりじゃありません。'},
              ],
              explanationFr: 'Opposition entre « neuve » et « pas très pratique » → が (« mais »).',
              fullAudioJp: 'このくるまは あたらしいですが、あまり べんりじゃありません。',
            },
            {
              id: 'gc89-8',
              number: 8,
              segments: [
                {kind: 'speaker', text: 'A：'},
                {kind: 'text', text: 'ミラーさんの かさは '},
                {kind: 'bracket', id: 'gb-89-8', options: ['どれ', 'どんな'], correctIndex: 0},
                {kind: 'text', text: ' ですか。'},
                {kind: 'br'},
                {kind: 'speaker', text: 'B：'},
                {kind: 'text', text: 'あの あおい かさです。'},
              ],
              explanationFr: 'Pour identifier un objet parmi plusieurs (« lequel ? ») → どれ.',
              fullAudioJp: 'ミラーさんの かさは どれですか。あの あおい かさです。',
            },
          ],
        },
      ],
    },
  ],

  // =========================================================================
  // LEÇON 9 — 9-8 & 9-9
  // =========================================================================
  9: [
    {
      id: '9-8',
      number: '9-8',
      shortTab: '9-8 家族・紹介文',
      titleJp: '家族のことば・対義語と 田中さん一家',
      titleFr: 'Tableau politesse familiale / antonymes et portrait continu d’une famille',
      blocks: [
        {
          type: 'table-fill',
          id: 'b-9-8-family',
          title: 'I. Ma famille vs la famille d’autrui, et paires d’adjectifs (Leçon 9)',
          instruction: 'Complétez la colonne de droite en hiragana.',
          headers: [
            {label: 'ヒント', sublabel: 'Référence'},
            {label: 'こたえ', sublabel: 'Mot correspondant'},
          ],
          rows: [
            {
              id: 'tr-98-1',
              rowHeader: '①',
              rowSublabel: 'le mari de qqn',
              cells: [
                {kind: 'given', text: 'おっと（mon mari）↔'},
                {
                  kind: 'blank',
                  id: 'tb-98-1',
                  expectedDisplay: 'ごしゅじん',
                  acceptedAnswers: ['ごしゅじん', 'ご主人', 'goshujin'],
                },
              ],
            },
            {
              id: 'tr-98-2',
              rowHeader: '②',
              rowSublabel: 'la femme de qqn',
              cells: [
                {kind: 'given', text: 'つま（ma femme）↔'},
                {
                  kind: 'blank',
                  id: 'tb-98-2',
                  expectedDisplay: 'おくさん',
                  acceptedAnswers: ['おくさん', '奥さん', 'okusan'],
                },
              ],
            },
            {
              id: 'tr-98-3',
              rowHeader: '③',
              rowSublabel: 'le père de qqn',
              cells: [
                {kind: 'given', text: 'ちち（mon père）↔'},
                {
                  kind: 'blank',
                  id: 'tb-98-3',
                  expectedDisplay: 'おとうさん',
                  acceptedAnswers: ['おとうさん', 'お父さん', 'otousan'],
                },
              ],
            },
            {
              id: 'tr-98-4',
              rowHeader: '④',
              rowSublabel: 'la mère de qqn',
              cells: [
                {kind: 'given', text: 'はは（ma mère）↔'},
                {
                  kind: 'blank',
                  id: 'tb-98-4',
                  expectedDisplay: 'おかあさん',
                  acceptedAnswers: ['おかあさん', 'お母さん', 'okaasan'],
                },
              ],
            },
            {
              id: 'tr-98-5',
              rowHeader: '⑤',
              rowSublabel: 'contraire de すき',
              cells: [
                {kind: 'given', text: 'すき（aimer）↔'},
                {
                  kind: 'blank',
                  id: 'tb-98-5',
                  expectedDisplay: 'きらい',
                  acceptedAnswers: ['きらい', '嫌い', 'kirai'],
                },
              ],
            },
            {
              id: 'tr-98-6',
              rowHeader: '⑥',
              rowSublabel: 'contraire de じょうず',
              cells: [
                {kind: 'given', text: 'じょうず（doué）↔'},
                {
                  kind: 'blank',
                  id: 'tb-98-6',
                  expectedDisplay: 'へた',
                  acceptedAnswers: ['へた', '下手', 'heta'],
                },
              ],
            },
          ],
        },
        {
          type: 'fill-lines',
          id: 'b-9-8-story',
          title: 'II. Texte continu : les goûts de la famille Tanaka',
          instruction: 'Complétez le texte avec la banque de mots puis écoutez-le.',
          inlineParagraph: true,
          paragraphAudioJp:
            'たなかさんは スポーツが とても すきです。やきゅうが じょうずです。おくさんは りょうりが よく わかります。こどもは えいごが すこし わかります。きょうは ようじが ありますから、はやく かえります。',
          wordBank: [
            {id: 'wb98-1', text: 'が'},
            {id: 'wb98-2', text: 'じょうず'},
            {id: 'wb98-3', text: 'おくさん'},
            {id: 'wb98-4', text: 'すこし'},
            {id: 'wb98-5', text: 'から'},
            {id: 'wb98-6', text: 'はやく'},
          ],
          rows: [
            {
              id: 'r-98-p1',
              segments: [
                {kind: 'text', text: 'たなかさんは スポーツ'},
                {
                  kind: 'blank',
                  id: 'f-98-1',
                  expectedDisplay: 'が',
                  acceptedAnswers: ['が', 'ga'],
                  widthClass: 'w-14',
                  shaded: true,
                },
                {kind: 'text', text: ' とても すきです。やきゅうが '},
                {
                  kind: 'blank',
                  id: 'f-98-2',
                  expectedDisplay: 'じょうず',
                  acceptedAnswers: ['じょうず', '上手', 'jouzu'],
                  widthClass: 'w-28',
                },
                {kind: 'text', text: 'です。'},
                {
                  kind: 'blank',
                  id: 'f-98-3',
                  expectedDisplay: 'おくさん',
                  acceptedAnswers: ['おくさん', '奥さん', 'okusan'],
                  widthClass: 'w-28',
                },
                {kind: 'text', text: 'は りょうりが よく わかります。こどもは えいごが '},
                {
                  kind: 'blank',
                  id: 'f-98-4',
                  expectedDisplay: 'すこし',
                  acceptedAnswers: ['すこし', '少し', 'sukoshi'],
                  widthClass: 'w-24',
                },
                {kind: 'text', text: ' わかります。きょうは ようじが あります'},
                {
                  kind: 'blank',
                  id: 'f-98-5',
                  expectedDisplay: 'から',
                  acceptedAnswers: ['から', 'kara'],
                  widthClass: 'w-20',
                  shaded: true,
                },
                {kind: 'text', text: '、'},
                {
                  kind: 'blank',
                  id: 'f-98-6',
                  expectedDisplay: 'はやく',
                  acceptedAnswers: ['はやく', '早く', 'hayaku'],
                  widthClass: 'w-24',
                },
                {kind: 'text', text: ' かえります。'},
              ],
            },
          ],
        },
      ],
    },
    {
      id: '9-9',
      number: '9-9',
      shortTab: '9-9 実践チェック',
      titleJp: '第9課 実践チェック（/8）',
      titleFr: '8 pièges sur が, les adverbes de degré/quantité et ～から',
      blocks: [
        {
          type: 'grammar-check',
          id: 'b-9-9-gc',
          totalPoints: 8,
          items: [
            {
              id: 'gc99-1',
              number: 1,
              segments: [
                {kind: 'text', text: 'わたしは かぶき '},
                {kind: 'bracket', id: 'gb-99-1', options: ['を', 'が'], correctIndex: 1},
                {kind: 'text', text: ' すきです。'},
              ],
              explanationFr: 'L’objet des goûts (すき / きらい) est toujours marqué par が (jamais を).',
              fullAudioJp: 'わたしは かぶきが すきです。',
            },
            {
              id: 'gc99-2',
              number: 2,
              segments: [
                {kind: 'text', text: 'わたしは ドイツごが '},
                {kind: 'bracket', id: 'gb-99-2', options: ['よく', 'ぜんぜん'], correctIndex: 1},
                {kind: 'text', text: ' わかりません。'},
              ],
              explanationFr: 'Avec un verbe négatif (わかりません), on utilise ぜんぜん (pas du tout).',
              fullAudioJp: 'わたしは ドイツごが ぜんぜん わかりません。',
            },
            {
              id: 'gc99-3',
              number: 3,
              segments: [
                {kind: 'text', text: 'わたしは コンサートの チケットが '},
                {kind: 'bracket', id: 'gb-99-3', options: ['あります', 'わかります'], correctIndex: 0},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'Posséder un billet → チケットが あります.',
              fullAudioJp: 'わたしは コンサートの チケットが あります。',
            },
            {
              id: 'gc99-4',
              number: 4,
              segments: [
                {kind: 'text', text: 'ミラーさんは かんじが '},
                {kind: 'bracket', id: 'gb-99-4', options: ['たくさん', 'だいたい'], correctIndex: 1},
                {kind: 'text', text: ' わかります。'},
              ],
              explanationFr: 'Avec わかります (degré de compréhension), on utilise だいたい (en gros) et non たくさん (quantité).',
              fullAudioJp: 'ミラーさんは かんじが だいたい わかります。',
            },
            {
              id: 'gc99-5',
              number: 5,
              segments: [
                {kind: 'text', text: 'おかねが '},
                {kind: 'bracket', id: 'gb-99-5', options: ['よく', 'たくさん'], correctIndex: 1},
                {kind: 'text', text: ' あります。'},
              ],
              explanationFr: 'Avec あります (quantité d’argent), on utilise たくさん (beaucoup) et non よく.',
              fullAudioJp: 'おかねが たくさん あります。',
            },
            {
              id: 'gc99-6',
              number: 6,
              segments: [
                {kind: 'speaker', text: 'A：'},
                {kind: 'bracket', id: 'gb-99-6', options: ['どうして', 'どんな'], correctIndex: 0},
                {kind: 'text', text: ' さかなを たべませんか。'},
                {kind: 'br'},
                {kind: 'speaker', text: 'B：'},
                {kind: 'text', text: 'きらいですから。'},
              ],
              explanationFr: 'La réponse donne une cause (～から) → question どうして (pourquoi).',
              fullAudioJp: 'どうして さかなを たべませんか。きらいですから。',
            },
            {
              id: 'gc99-7',
              number: 7,
              segments: [
                {kind: 'text', text: 'わたしは '},
                {kind: 'bracket', id: 'gb-99-7', options: ['じ', 'のみもの'], correctIndex: 0},
                {kind: 'text', text: ' が へたです。'},
              ],
              explanationFr: 'じが へたです = j’écris mal (caractères / calligraphie).',
              fullAudioJp: 'わたしは じが へたです。',
            },
            {
              id: 'gc99-8',
              number: 8,
              segments: [
                {kind: 'text', text: 'あした テストが あります '},
                {kind: 'bracket', id: 'gb-99-8', options: ['から', 'が'], correctIndex: 0},
                {kind: 'text', text: '、こんばん べんきょうします。'},
              ],
              explanationFr: 'Lien de cause à conséquence (« comme j’ai un examen demain, j’étudie ce soir ») → から.',
              fullAudioJp: 'あした テストが ありますから、こんばん べんきょうします。',
            },
          ],
        },
      ],
    },
  ],

  // =========================================================================
  // LEÇON 10 — 10-9 & 10-10
  // =========================================================================
  10: [
    {
      id: '10-9',
      number: '10-9',
      shortTab: '10-9 位置対・街文',
      titleJp: '位置の反対語と わたしの街の案内',
      titleFr: 'Maîtriser les paires de positions opposées et décrire un quartier',
      blocks: [
        {
          type: 'table-fill',
          id: 'b-10-9-pos',
          title: 'I. Écrivez le mot de position contraire (Leçon 10)',
          instruction: 'Complétez chaque paire en hiragana.',
          headers: [
            {label: '位置', sublabel: 'Position donnée'},
            {label: '反対', sublabel: 'Position opposée'},
          ],
          rows: [
            {
              id: 'tr-109-1',
              rowHeader: '①',
              rowSublabel: 'dessus ↔ dessous',
              cells: [
                {kind: 'given', text: 'うえ'},
                {
                  kind: 'blank',
                  id: 'tb-109-1',
                  expectedDisplay: 'した',
                  acceptedAnswers: ['した', '下', 'shita'],
                },
              ],
            },
            {
              id: 'tr-109-2',
              rowHeader: '②',
              rowSublabel: 'devant ↔ derrière',
              cells: [
                {kind: 'given', text: 'まえ'},
                {
                  kind: 'blank',
                  id: 'tb-109-2',
                  expectedDisplay: 'うしろ',
                  acceptedAnswers: ['うしろ', '後ろ', 'ushiro'],
                },
              ],
            },
            {
              id: 'tr-109-3',
              rowHeader: '③',
              rowSublabel: 'droite ↔ gauche',
              cells: [
                {kind: 'given', text: 'みぎ'},
                {
                  kind: 'blank',
                  id: 'tb-109-3',
                  expectedDisplay: 'ひだり',
                  acceptedAnswers: ['ひだり', '左', 'hidari'],
                },
              ],
            },
            {
              id: 'tr-109-4',
              rowHeader: '④',
              rowSublabel: 'dedans ↔ dehors',
              cells: [
                {kind: 'given', text: 'なか'},
                {
                  kind: 'blank',
                  id: 'tb-109-4',
                  expectedDisplay: 'そと',
                  acceptedAnswers: ['そと', '外', 'soto'],
                },
              ],
            },
          ],
        },
        {
          type: 'fill-lines',
          id: 'b-10-9-town',
          title: 'II. Texte continu : le quartier autour de la gare',
          instruction: 'Complétez la description du quartier puis écoutez tout le texte.',
          inlineParagraph: true,
          paragraphAudioJp:
            'えきの まえに おおきい ビルが あります。ビルの となりに きっさてんが あります。きっさてんと ほんやの あいだに ポストが あります。こうえんの なかに いぬと こどもが います。',
          wordBank: [
            {id: 'wb109-1', text: 'まえ'},
            {id: 'wb109-2', text: 'あります'},
            {id: 'wb109-3', text: 'となり'},
            {id: 'wb109-4', text: 'あいだ'},
            {id: 'wb109-5', text: 'なか'},
            {id: 'wb109-6', text: 'います'},
          ],
          rows: [
            {
              id: 'r-109-p1',
              segments: [
                {kind: 'text', text: 'えきの '},
                {
                  kind: 'blank',
                  id: 'f-109-1',
                  expectedDisplay: 'まえ',
                  acceptedAnswers: ['まえ', '前', 'mae'],
                  widthClass: 'w-20',
                },
                {kind: 'text', text: '（devant）に おおきい ビルが '},
                {
                  kind: 'blank',
                  id: 'f-109-2',
                  expectedDisplay: 'あります',
                  acceptedAnswers: ['あります', 'arimasu'],
                  widthClass: 'w-28',
                },
                {kind: 'text', text: '。ビルの '},
                {
                  kind: 'blank',
                  id: 'f-109-3',
                  expectedDisplay: 'となり',
                  acceptedAnswers: ['となり', '隣', 'tonari'],
                  widthClass: 'w-24',
                },
                {kind: 'text', text: '（à côté）に きっさてんが あります。きっさてんと ほんやの '},
                {
                  kind: 'blank',
                  id: 'f-109-4',
                  expectedDisplay: 'あいだ',
                  acceptedAnswers: ['あいだ', '間', 'aida'],
                  widthClass: 'w-24',
                },
                {kind: 'text', text: '（entre）に ポストが あります。こうえんの '},
                {
                  kind: 'blank',
                  id: 'f-109-5',
                  expectedDisplay: 'なか',
                  acceptedAnswers: ['なか', '中', 'naka'],
                  widthClass: 'w-20',
                },
                {kind: 'text', text: '（dans）に いぬと こどもが '},
                {
                  kind: 'blank',
                  id: 'f-109-6',
                  expectedDisplay: 'います',
                  acceptedAnswers: ['います', 'imasu'],
                  widthClass: 'w-24',
                },
                {kind: 'text', text: '。'},
              ],
            },
          ],
        },
      ],
    },
    {
      id: '10-10',
      number: '10-10',
      shortTab: '10-10 実践チェック',
      titleJp: '第10課 実践チェック（/8）',
      titleFr: '8 pièges sur あります/います, に/で/へ, は/が et や～など',
      blocks: [
        {
          type: 'grammar-check',
          id: 'b-10-10-gc',
          totalPoints: 8,
          items: [
            {
              id: 'gc1010-1',
              number: 1,
              segments: [
                {kind: 'text', text: 'あそこに たかい きが '},
                {kind: 'bracket', id: 'gb-1010-1', options: ['あります', 'います'], correctIndex: 0},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'Les arbres et plantes (き) utilisent toujours あります.',
              fullAudioJp: 'あそこに たかい きが あります。',
            },
            {
              id: 'gc1010-2',
              number: 2,
              segments: [
                {kind: 'text', text: 'へや '},
                {kind: 'bracket', id: 'gb-1010-2', options: ['に', 'で'], correctIndex: 0},
                {kind: 'text', text: ' ベッドと つくえが あります。'},
              ],
              explanationFr: 'Lieu d’existence statique (あります / います) → toujours に (et non で).',
              fullAudioJp: 'へやに ベッドと つくえが あります。',
            },
            {
              id: 'gc1010-3',
              number: 3,
              segments: [
                {kind: 'text', text: 'きっさてん '},
                {kind: 'bracket', id: 'gb-1010-3', options: ['に', 'で'], correctIndex: 1},
                {kind: 'text', text: ' コーヒーを のみました。'},
              ],
              explanationFr: 'Lieu où se déroule une action active (のみました) → で.',
              fullAudioJp: 'きっさてんで コーヒーを のみました。',
            },
            {
              id: 'gc1010-4',
              number: 4,
              segments: [
                {kind: 'text', text: 'ミラーさん '},
                {kind: 'bracket', id: 'gb-1010-4', options: ['は', 'が'], correctIndex: 0},
                {kind: 'text', text: ' じむしょに います。'},
              ],
              explanationFr: 'Quand le sujet est placé en tête comme thème connu (« Où est Miller ? Miller est… ») → は.',
              fullAudioJp: 'ミラーさんは じむしょに います。',
            },
            {
              id: 'gc1010-5',
              number: 5,
              segments: [
                {kind: 'text', text: 'れいぞうこの なかに なにも '},
                {kind: 'bracket', id: 'gb-1010-5', options: ['ありません', 'いません'], correctIndex: 0},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'なにも (rien, choses inanimées) → ありません (だれも → いません).',
              fullAudioJp: 'れいぞうこの なかに なにも ありません。',
            },
            {
              id: 'gc1010-6',
              number: 6,
              segments: [
                {kind: 'text', text: 'まどの '},
                {kind: 'bracket', id: 'gb-1010-6', options: ['ちかくに', 'あいだに'], correctIndex: 0},
                {kind: 'text', text: ' いすが あります。'},
              ],
              explanationFr: 'あいだ exige deux repères (A と B の あいだ). Avec un seul nom (まど), on utilise ちかくに.',
              fullAudioJp: 'まどの ちかくに いすが あります。',
            },
            {
              id: 'gc1010-7',
              number: 7,
              segments: [
                {kind: 'text', text: 'はこの なかに ペン '},
                {kind: 'bracket', id: 'gb-1010-7', options: ['や', 'に'], correctIndex: 0},
                {kind: 'text', text: ' けしゴムなどが あります。'},
              ],
              explanationFr: 'Liste d’exemples non exhaustive → A や B など.',
              fullAudioJp: 'はこの なかに ペンや けしゴムなどが あります。',
            },
            {
              id: 'gc1010-8',
              number: 8,
              segments: [
                {kind: 'text', text: 'ほんは たなの うえから 2 '},
                {kind: 'bracket', id: 'gb-1010-8', options: ['だんめ', 'かい'], correctIndex: 0},
                {kind: 'text', text: ' に あります。（sur la 2e étagère）'},
              ],
              explanationFr: '～だんめ compte les étagères/rayons d’un meuble (2だんめ = 2e étagère).',
              fullAudioJp: 'ほんは たなの うえから にだんめに あります。',
            },
          ],
        },
      ],
    },
  ],

  // =========================================================================
  // LEÇON 11 — 11-10 & 11-11
  // =========================================================================
  11: [
    {
      id: '11-10',
      number: '11-10',
      shortTab: '11-10 助数詞・留学',
      titleJp: '特別な助数詞・期間の読みと 日本での生活',
      titleFr: 'Maîtriser les lectures irrégulières des compteurs et compléter un récit de séjour',
      blocks: [
        {
          type: 'table-fill',
          id: 'b-11-10-counters',
          title: 'I. Écrivez en hiragana ces 8 compteurs et durées irréguliers',
          instruction: 'Attention aux formes natives (ひとつ, ふたり, とお) et aux assimilations (いっ〜, ろっ〜) !',
          headers: [
            {label: '表記', sublabel: 'Quantité / durée'},
            {label: 'よみかた', sublabel: 'Lecture en hiragana'},
          ],
          rows: [
            {
              id: 'tr-1110-1',
              rowHeader: '1人',
              rowSublabel: '1 personne',
              cells: [
                {kind: 'given', text: '1にん →'},
                {
                  kind: 'blank',
                  id: 'tb-1110-1',
                  expectedDisplay: 'ひとり',
                  acceptedAnswers: ['ひとり', 'hitori'],
                },
              ],
            },
            {
              id: 'tr-1110-2',
              rowHeader: '2人',
              rowSublabel: '2 personnes',
              cells: [
                {kind: 'given', text: '2にん →'},
                {
                  kind: 'blank',
                  id: 'tb-1110-2',
                  expectedDisplay: 'ふたり',
                  acceptedAnswers: ['ふたり', 'futari'],
                },
              ],
            },
            {
              id: 'tr-1110-3',
              rowHeader: '4人',
              rowSublabel: '4 personnes',
              cells: [
                {kind: 'given', text: '4にん →'},
                {
                  kind: 'blank',
                  id: 'tb-1110-3',
                  expectedDisplay: 'よにん',
                  acceptedAnswers: ['よにん', 'yonin'],
                },
              ],
            },
            {
              id: 'tr-1110-4',
              rowHeader: '4つ',
              rowSublabel: '4 objets',
              cells: [
                {kind: 'given', text: '4つ →'},
                {
                  kind: 'blank',
                  id: 'tb-1110-4',
                  expectedDisplay: 'よっつ',
                  acceptedAnswers: ['よっつ', 'yottsu'],
                },
              ],
            },
            {
              id: 'tr-1110-5',
              rowHeader: '9つ',
              rowSublabel: '9 objets',
              cells: [
                {kind: 'given', text: '9つ →'},
                {
                  kind: 'blank',
                  id: 'tb-1110-5',
                  expectedDisplay: 'ここのつ',
                  acceptedAnswers: ['ここのつ', 'kokonotsu'],
                },
              ],
            },
            {
              id: 'tr-1110-6',
              rowHeader: '10（物）',
              rowSublabel: '10 objets',
              cells: [
                {kind: 'given', text: '10 →'},
                {
                  kind: 'blank',
                  id: 'tb-1110-6',
                  expectedDisplay: 'とお',
                  acceptedAnswers: ['とお', 'too'],
                },
              ],
            },
            {
              id: 'tr-1110-7',
              rowHeader: '1週間',
              rowSublabel: '1 semaine',
              cells: [
                {kind: 'given', text: '1しゅうかん →'},
                {
                  kind: 'blank',
                  id: 'tb-1110-7',
                  expectedDisplay: 'いっしゅうかん',
                  acceptedAnswers: ['いっしゅうかん', 'isshuukan'],
                },
              ],
            },
            {
              id: 'tr-1110-8',
              rowHeader: '6か月',
              rowSublabel: '6 mois',
              cells: [
                {kind: 'given', text: '6かげつ →'},
                {
                  kind: 'blank',
                  id: 'tb-1110-8',
                  expectedDisplay: 'ろっかげつ',
                  acceptedAnswers: ['ろっかげつ', 'rokkagetsu'],
                },
              ],
            },
          ],
        },
        {
          type: 'fill-lines',
          id: 'b-11-10-story',
          title: 'II. Texte continu : mon séjour d’étude au Japon',
          instruction: 'Complétez le témoignage avec les mots clés de la Leçon 11.',
          inlineParagraph: true,
          paragraphAudioJp:
            'わたしの かぞくは ぜんぶで よにんです。くにに りょうしんと おとうとが います。にほんに いちねん います。うちから だいがくまで でんしゃで さんじゅっぷんぐらい かかります。いっしゅうかんに いっかい くにへ でんわを かけます。やすみは にちようびだけです。',
          wordBank: [
            {id: 'wb1110-1', text: 'ぜんぶで'},
            {id: 'wb1110-2', text: 'りょうしん'},
            {id: 'wb1110-3', text: 'ぐらい'},
            {id: 'wb1110-4', text: 'かかります'},
            {id: 'wb1110-5', text: 'いっかい'},
            {id: 'wb1110-6', text: 'だけ'},
          ],
          rows: [
            {
              id: 'r-1110-p1',
              segments: [
                {kind: 'text', text: 'わたしの かぞくは '},
                {
                  kind: 'blank',
                  id: 'f-1110-1',
                  expectedDisplay: 'ぜんぶで',
                  acceptedAnswers: ['ぜんぶで', '全部で', 'zenbude'],
                  widthClass: 'w-28',
                },
                {kind: 'text', text: ' 4にんです。くにに '},
                {
                  kind: 'blank',
                  id: 'f-1110-2',
                  expectedDisplay: 'りょうしん',
                  acceptedAnswers: ['りょうしん', '両親', 'ryoushin'],
                  widthClass: 'w-32',
                },
                {kind: 'text', text: '（parents）と おとうとが います。にほんに 1ねん います。うちから だいがくまで でんしゃで 30ぷん'},
                {
                  kind: 'blank',
                  id: 'f-1110-3',
                  expectedDisplay: 'ぐらい',
                  acceptedAnswers: ['ぐらい', 'くらい', 'gurai', 'kurai'],
                  widthClass: 'w-24',
                },
                {kind: 'text', text: ' '},
                {
                  kind: 'blank',
                  id: 'f-1110-4',
                  expectedDisplay: 'かかります',
                  acceptedAnswers: ['かかります', '掛かります', 'kakarimasu'],
                  widthClass: 'w-32',
                },
                {kind: 'text', text: '。1しゅうかんに '},
                {
                  kind: 'blank',
                  id: 'f-1110-5',
                  expectedDisplay: 'いっかい',
                  acceptedAnswers: ['いっかい', '1かい', '１かい', '1回', '１回', 'ikkai'],
                  widthClass: 'w-24',
                },
                {kind: 'text', text: ' くにへ でんわを かけます。やすみは にちようび'},
                {
                  kind: 'blank',
                  id: 'f-1110-6',
                  expectedDisplay: 'だけ',
                  acceptedAnswers: ['だけ', 'dake'],
                  widthClass: 'w-20',
                  shaded: true,
                },
                {kind: 'text', text: 'です。'},
              ],
            },
          ],
        },
      ],
    },
    {
      id: '11-11',
      number: '11-11',
      shortTab: '11-11 実践チェック',
      titleJp: '第11課 実践チェック（/8）',
      titleFr: '8 pièges sur les compteurs, durées, fréquences et la fratrie',
      blocks: [
        {
          type: 'grammar-check',
          id: 'b-11-11-gc',
          totalPoints: 8,
          items: [
            {
              id: 'gc1111-1',
              number: 1,
              segments: [
                {kind: 'text', text: 'きのう りんごを '},
                {kind: 'bracket', id: 'gb-1111-1', options: ['いつつ', 'ごまい'], correctIndex: 0},
                {kind: 'text', text: ' かいました。'},
              ],
              explanationFr: 'Les fruits comme りんご se comptent avec ～つ (いつつ = 5), et non ～まい (objets plats).',
              fullAudioJp: 'きのう りんごを いつつ かいました。',
            },
            {
              id: 'gc1111-2',
              number: 2,
              segments: [
                {kind: 'text', text: 'うちの まえに じてんしゃが '},
                {kind: 'bracket', id: 'gb-1111-2', options: ['2だい', '2まい'], correctIndex: 0},
                {kind: 'text', text: ' あります。'},
              ],
              explanationFr: 'じてんしゃ (vélo / véhicule) utilise le compteur ～だい.',
              fullAudioJp: 'うちの まえに じてんしゃが にだい あります。',
            },
            {
              id: 'gc1111-3',
              number: 3,
              segments: [
                {kind: 'speaker', text: 'A：'},
                {kind: 'text', text: 'とうきょうから おおさかまで '},
                {kind: 'bracket', id: 'gb-1111-3', options: ['どのくらい', 'いくつ'], correctIndex: 0},
                {kind: 'text', text: ' かかりますか。'},
                {kind: 'br'},
                {kind: 'speaker', text: 'B：'},
                {kind: 'text', text: 'しんかんせんで 2じかんはんぐらい かかります。'},
              ],
              explanationFr: 'Pour demander une durée (« combien de temps ? ») → どのくらい.',
              fullAudioJp: 'とうきょうから おおさかまで どのくらい かかりますか。しんかんせんで にじかんはんぐらい かかります。',
            },
            {
              id: 'gc1111-4',
              number: 4,
              segments: [
                {kind: 'text', text: '1しゅうかん '},
                {kind: 'bracket', id: 'gb-1111-4', options: ['に', 'で'], correctIndex: 0},
                {kind: 'text', text: ' 3かい テニスを します。'},
              ],
              explanationFr: 'La fréquence suit le modèle [période] に [nombre] かい.',
              fullAudioJp: 'いっしゅうかんに さんかい テニスを します。',
            },
            {
              id: 'gc1111-5',
              number: 5,
              segments: [
                {kind: 'text', text: 'さとうさんの '},
                {kind: 'bracket', id: 'gb-1111-5', options: ['あに', 'おにいさん'], correctIndex: 1},
                {kind: 'text', text: ' は ぎんこういんです。'},
              ],
              explanationFr: 'Pour le grand frère de quelqu’un d’autre → おにいさん (あに = mon grand frère).',
              fullAudioJp: 'さとうさんの おにいさんは ぎんこういんです。',
            },
            {
              id: 'gc1111-6',
              number: 6,
              segments: [
                {kind: 'text', text: 'わたしは きょう かいしゃを '},
                {kind: 'bracket', id: 'gb-1111-6', options: ['やすみました', 'かかりました'], correctIndex: 0},
                {kind: 'text', text: '。'},
              ],
              explanationFr: 'かいしゃを やすみます = s’absenter du travail / prendre congé.',
              fullAudioJp: 'わたしは きょう かいしゃを やすみました。',
            },
            {
              id: 'gc1111-7',
              number: 7,
              segments: [
                {kind: 'text', text: 'この にもつを '},
                {kind: 'bracket', id: 'gb-1111-7', options: ['そくたつで', 'そくたつを'], correctIndex: 0},
                {kind: 'text', text: ' おくります。'},
              ],
              explanationFr: 'Mode d’envoi postal (express = そくたつ) → particule で (moyen).',
              fullAudioJp: 'このにもつを そくたつで おくります。',
            },
            {
              id: 'gc1111-8',
              number: 8,
              segments: [
                {kind: 'text', text: 'きょうしつに がくせいが ひとり '},
                {kind: 'bracket', id: 'gb-1111-8', options: ['だけ', 'ぐらい'], correctIndex: 0},
                {kind: 'text', text: ' います。（seulement 1 étudiant）'},
              ],
              explanationFr: 'だけ = seulement / uniquement (ぐらい = environ).',
              fullAudioJp: 'きょうしつに がくせいが ひとりだけ います。',
            },
          ],
        },
      ],
    },
  ],
};
