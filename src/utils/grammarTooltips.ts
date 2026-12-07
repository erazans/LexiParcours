export interface GrammarRuleTooltip {
  title: string;
  rule: string;
  formula?: string;
}

export interface TokenGrammarAnalysis {
  token: string;
  roleLabel: string;
  badgeClass: string;
  description: string;
}

const GRAMMAR_PATTERNS: Array<{
  match: (text: string) => boolean;
  title: string;
  formula: string;
  rule: string;
}> = [
  {
    match: (t) => /じゃありません|ではありません/.test(t),
    title: 'Négation polie du nom / adjectif en な',
    formula: 'N は N2 じゃありません (ではありません)',
    rule: 'Indique que le thème n’est pas N2 (« n’est pas… »). C’est la forme négative de です au présent.',
  },
  {
    match: (t) => /ませんでした/.test(t),
    title: 'Verbe au passé négatif poli',
    formula: 'Verbe-ませんでした',
    rule: 'Exprime une action qui n’a pas eu lieu dans le passé. Forme passée négative de 〜ます.',
  },
  {
    match: (t) => /ました/.test(t),
    title: 'Verbe au passé affirmatif poli',
    formula: 'Verbe-ました',
    rule: 'Exprime une action accomplie dans le passé. Remplace 〜ます par 〜ました.',
  },
  {
    match: (t) => /ませんか/.test(t),
    title: 'Invitation polie (« Voulez-vous… ? »)',
    formula: 'Verbe-ませんか',
    rule: 'Forme interrogative-négative utilisée pour inviter poliment quelqu’un à faire une activité.',
  },
  {
    match: (t) => /ましょう/.test(t),
    title: 'Proposition enthousiaste (« Faisons… ! »)',
    formula: 'Verbe-ましょう',
    rule: 'Sert à proposer une action commune ou à accepter avec enthousiasme une invitation.',
  },
  {
    match: (t) => /ません/.test(t),
    title: 'Verbe au présent/futur négatif poli',
    formula: 'Verbe-ません',
    rule: 'Exprime qu’une action habituelle ou future ne se fait pas.',
  },
  {
    match: (t) => /くないです/.test(t),
    title: 'Négation d’un adjectif en い',
    formula: 'Adj-(い → くないです)',
    rule: 'Pour mettre un adjectif en い à la forme négative, on remplace le い final par くないです (exception : いい → よくないです).',
  },
  {
    match: (t) => /あります|います/.test(t),
    title: 'Verbes de présence et d’existence (あります / います)',
    formula: '[Lieu] に [Chose/Être] が あります / います',
    rule: 'あります s’utilise pour les objets inanimés et plantes ; います pour les êtres vivants (personnes, animaux). Le lieu est marqué par に et ce qui s’y trouve par が.',
  },
  {
    match: (t) => /すき|きらい|じょうず|へた|わかります/.test(t),
    title: 'Particule が avec les goûts et compétences',
    formula: '[Objet] が すき / じょうず / わかります',
    rule: 'Avec les adjectifs de goût (すき, きらい), d’habileté (じょうず, へた) et わかります, l’objet est toujours marqué par la particule が (et non を).',
  },
  {
    match: (t) => /から|まで/.test(t),
    title: 'Point de départ (から) et limite (まで)',
    formula: '[Début] から [Fin] まで',
    rule: 'から indique l’origine temporelle ou spatiale (« de / depuis ») ou la cause (« parce que »). まで indique le point d’arrivée (« jusqu’à »).',
  },
  {
    match: (t) => /この|その|あの|どの/.test(t),
    title: 'Démonstratifs déterminants + Nom',
    formula: 'この / その / あの + [Nom]',
    rule: 'Contrairement à これ / それ / あれ qui s’emploient seuls, この / その / あの doivent toujours être suivis directement d’un nom.',
  },
  {
    match: (t) => /これ|それ|あれ|どれ/.test(t),
    title: 'Pronoms démonstratifs d’objets',
    formula: 'これ (ici) / それ (près de vous) / あれ (là-bas)',
    rule: 'これ désigne un objet proche de soi, それ proche de l’interlocuteur, et あれ éloigné des deux.',
  },
  {
    match: (t) => /ここ|そこ|あそこ|どこ|こちら|そちら|あちら|どちら/.test(t),
    title: 'Démonstratifs de lieu',
    formula: 'ここ / そこ / あそこ / どこ (poli : こちら…)',
    rule: 'Désignent un endroit : ここ (ici), そこ (là où vous êtes), あそこ (là-bas), どこ (où ?).',
  },
  {
    match: (t) => /(^|\s)で($|\s)|で[いきかきくたのみよは]/.test(t) || t.trim() === 'で',
    title: 'Particule で (Lieu de l’action ou Moyen)',
    formula: '[Lieu / Moyen / Outil] で + Verbe d’action',
    rule: 'La particule で indique soit le lieu où se déroule une action active (manger, travailler, acheter), soit le moyen utilisé (transport, langue, couvert).',
  },
  {
    match: (t) => /(^|\s)に($|\s)/.test(t) || t.trim() === 'に',
    title: 'Particule に (Heure précise, Destination, Lieu d’existence, Destinataire)',
    formula: '[Heure / Lieu / Personne] に',
    rule: 'La particule に marque un moment chiffré (6じに), la destination d’un déplacement, le lieu d’existence avec あります/います, ou le destinataire (あげる/もらう).',
  },
  {
    match: (t) => /(^|\s)を($|\s)/.test(t) || t.trim() === 'を',
    title: 'Particule を (Complément d’objet direct)',
    formula: '[Nom] を + [Verbe transitif]',
    rule: 'La particule を (prononcée « o ») indique l’objet direct sur lequel porte l’action du verbe (boire, manger, lire, regarder…).',
  },
  {
    match: (t) => /(^|\s)へ($|\s)/.test(t) || t.trim() === 'へ',
    title: 'Particule へ (Direction d’un déplacement)',
    formula: '[Lieu] へ いきます / きます / かえります',
    rule: 'La particule へ (prononcée « e ») indique la direction vers laquelle on va, vient ou rentre.',
  },
  {
    match: (t) => /(^|\s)も($|\s)/.test(t) || t.trim() === 'も',
    title: 'Particule も (« aussi / également »)',
    formula: '[Nom] も …',
    rule: 'Remplace は, が ou を lorsque l’affirmation s’applique aussi à un autre sujet ou objet déjà évoqué.',
  },
  {
    match: (t) => /(^|\s)と($|\s)/.test(t) || t.trim() === 'と',
    title: 'Particule と (« et » / « avec »)',
    formula: 'N1 と N2 / [Personne] と + Verbe',
    rule: 'Relie deux noms de manière exhaustive (« A et B ») ou indique la personne avec qui l’on accomplit l’action (« avec… »).',
  },
  {
    match: (t) => /(^|\s)の($|\s)/.test(t) || t.trim() === 'の',
    title: 'Particule の (Appartenance, origine ou détermination)',
    formula: 'N1 の N2',
    rule: 'Relie deux noms : N1 précise à qui appartient N2, son domaine ou sa provenance (ex. : わたしのほん = mon livre).',
  },
  {
    match: (t) => /(^|\s)は($|\s)/.test(t) || t.trim() === 'は',
    title: 'Particule は (Marqueur du thème)',
    formula: '[Thème] は [Commentaire] です',
    rule: 'La particule は (prononcée « wa ») introduit le thème de la phrase (« En ce qui concerne X… »).',
  },
];

export function explainGrammarRuleForCorrection(
  expectedAnswer: string,
  contextText = '',
  existingExplanation?: string,
): GrammarRuleTooltip {
  const combined = `${expectedAnswer} ${contextText}`.trim();

  for (const pat of GRAMMAR_PATTERNS) {
    if (pat.match(expectedAnswer) || pat.match(combined)) {
      return {
        title: pat.title,
        formula: pat.formula,
        rule: existingExplanation
          ? `${existingExplanation} — ${pat.rule}`
          : pat.rule,
      };
    }
  }

  return {
    title: 'Rappel grammatical & lexical',
    formula: expectedAnswer,
    rule:
      existingExplanation ||
      `Vérifiez l’orthographe exacte en kana, la particule employée et la concordance avec le modèle de la leçon (« ${expectedAnswer} »).`,
  };
}

export function analyzeSentenceTokensGrammar(
  tokens: string[],
): TokenGrammarAnalysis[] {
  return tokens.map((raw) => {
    const t = raw.trim();
    if (t === 'は' || (t.endsWith('は') && t.length > 1 && t !== 'こんにちは')) {
      return {
        token: raw,
        roleLabel: 'Thème (は)',
        badgeClass:
          'border-indigo-300 bg-indigo-50 text-indigo-900 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200',
        description:
          'は (prononcé « wa ») annonce le thème de la phrase (« En ce qui concerne… »).',
      };
    }
    if (t === 'も') {
      return {
        token: raw,
        roleLabel: 'Inclusion (も)',
        badgeClass:
          'border-purple-300 bg-purple-50 text-purple-900 dark:border-purple-700 dark:bg-purple-950/60 dark:text-purple-200',
        description: 'も signifie « aussi / également » et remplace は ou を.',
      };
    }
    if (t === 'が') {
      return {
        token: raw,
        roleLabel: 'Sujet / Cible (が)',
        badgeClass:
          'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200',
        description:
          'が marque le sujet d’existence (あります/います) ou l’objet de goût/capacité (すき/じょうず).',
      };
    }
    if (t === 'を') {
      return {
        token: raw,
        roleLabel: 'Objet COD (を)',
        badgeClass:
          'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-700 dark:bg-sky-950/60 dark:text-sky-200',
        description:
          'を (prononcé « o ») marque le complément d’objet direct du verbe d’action.',
      };
    }
    if (t === 'に') {
      return {
        token: raw,
        roleLabel: 'Cible / Temps (に)',
        badgeClass:
          'border-teal-300 bg-teal-50 text-teal-900 dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-200',
        description:
          'に indique l’heure précise, le lieu d’existence, la destination ou le destinataire.',
      };
    }
    if (t === 'で') {
      return {
        token: raw,
        roleLabel: 'Lieu / Moyen (で)',
        badgeClass:
          'border-cyan-300 bg-cyan-50 text-cyan-900 dark:border-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-200',
        description:
          'で indique le lieu où se déroule l’action ou le moyen/outil utilisé.',
      };
    }
    if (t === 'へ') {
      return {
        token: raw,
        roleLabel: 'Direction (へ)',
        badgeClass:
          'border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-200',
        description:
          'へ (prononcé « e ») indique la direction vers laquelle on se déplace.',
      };
    }
    if (t === 'と') {
      return {
        token: raw,
        roleLabel: 'Et / Avec (と)',
        badgeClass:
          'border-violet-300 bg-violet-50 text-violet-900 dark:border-violet-700 dark:bg-violet-950/60 dark:text-violet-200',
        description:
          'と relie deux noms (« et ») ou indique avec qui on réalise l’action (« avec »).',
      };
    }
    if (t === 'の') {
      return {
        token: raw,
        roleLabel: 'Lien / Possession (の)',
        badgeClass:
          'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200',
        description: 'の relie deux noms (appartenance, origine ou précision).',
      };
    }
    if (t === 'から' || t === 'まで') {
      return {
        token: raw,
        roleLabel: t === 'から' ? 'Départ (から)' : 'Limite (まで)',
        badgeClass:
          'border-orange-300 bg-orange-50 text-orange-900 dark:border-orange-700 dark:bg-orange-950/60 dark:text-orange-200',
        description:
          t === 'から'
            ? 'から indique le point de départ (« depuis ») ou la cause.'
            : 'まで indique la limite finale (« jusqu’à »).',
      };
    }
    if (/ます|ません|ました|です|じゃありません/.test(t)) {
      return {
        token: raw,
        roleLabel: 'Prédicat / Verbe',
        badgeClass:
          'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200',
        description:
          'Placé à la fin de la phrase japonaise, il porte la politesse et le temps.',
      };
    }
    return {
      token: raw,
      roleLabel: 'Mot / Groupe',
      badgeClass:
        'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
      description: 'Élément lexical de la phrase.',
    };
  });
}
