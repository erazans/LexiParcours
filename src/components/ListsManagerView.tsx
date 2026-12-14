import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  Download,
  FileText,
  FileUp,
  FolderPlus,
  Image as ImageIcon,
  Languages,
  Layers,
  Link2,
  Loader2,
  Pencil,
  Play,
  Plus,
  Search,
  Star,
  StickyNote,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  getLanguageOption,
  SUPPORTED_LANGUAGES,
} from '../data/starterLists';
import {CustomSelect} from './CustomSelect';
import {
  ExerciseType,
  ReadingDisplayMode,
  VocabList,
  VocabListGroup,
  VocabWord,
} from '../types/vocab';
import {
  exportListToCSV,
  parseImportedVocabulary,
} from '../utils/exerciseEngine';
import {exportTextFile, sanitizeExportFilename} from '../utils/fileExport';
import {extractVocabularyFromPdf} from '../utils/pdfImport';
import {speakText} from '../utils/speech';
import {JapaneseSentenceDisplay} from './JapaneseTermDisplay';
import {DictionaryView} from './DictionaryView';
import {TranslatorView} from './TranslatorView';

interface ListsManagerViewProps {
  lists: VocabList[];
  listGroups: VocabListGroup[];
  groupDecks: VocabList[];
  activeList: VocabList | null;
  readingDisplayMode: ReadingDisplayMode;
  initialImportOpen?: boolean;
  onSelectList: (listId: string) => void;
  onCreateList: (payload: {
    name: string;
    description: string;
    targetLang: string;
    words: VocabWord[];
  }) => void;
  onAppendWords: (listId: string, words: VocabWord[]) => void;
  onDeleteList: (listId: string) => void;
  onCreateGroup: (name: string, listIds: string[]) => void;
  onDeleteGroup: (groupId: string) => void;
  onAddWord: (
    listId: string,
    word: {
      term: string;
      translation: string;
      exampleSentence?: string;
      exampleTranslation?: string;
      phonetic?: string;
      personalNote?: string;
    },
  ) => void;
  onUpdateWord: (
    listId: string,
    wordId: string,
    updates: {
      term: string;
      translation: string;
      reading?: string;
      romaji?: string;
      phonetic?: string;
      exampleSentence?: string;
      exampleTranslation?: string;
      personalNote?: string;
    },
  ) => void;
  onDeleteWord: (listId: string, wordId: string) => void;
  onToggleFavorite?: (listId: string, wordId: string) => void;
  onStartListReview: (
    deck: VocabList,
    mode: 'mixed' | ExerciseType,
  ) => void;
  onGoToLearn: () => void;
  onGoToFlashcards: () => void;
}

const SAMPLE_PASTE = `駅 ; gare ; えき ; eki ; 駅はここから近いです ; La gare est proche d'ici
電車 ; train ; でんしゃ ; densha ; 電車で東京へ行きます ; Je vais à Tokyo en train
切符 ; billet ; きっぷ ; kippu ; 切符をかいます ; J'achète un billet
食べる ; manger ; たべる ; taberu ; あさごはんを食べます ; Je prends le petit-déjeuner
日本語 ; langue japonaise ; にほんご ; nihongo ; 日本語をべんきょうします ; J'étudie le japonais`;

type GrammaticalFilter =
  | 'all'
  | 'verbs'
  | 'adjectives'
  | 'nouns'
  | 'expressions'
  | 'favorites';

function classifyWordGrammaticalCategory(
  word: VocabWord,
): 'verbs' | 'adjectives' | 'nouns' | 'expressions' {
  const cat = (word.category || '').toLowerCase();
  const term = word.term.trim();
  const tr = word.translation.trim().toLowerCase();

  if (
    cat.includes('verbe') ||
    cat.includes('action') ||
    term.endsWith('ます') ||
    term.endsWith('する') ||
    term.endsWith('くる') ||
    term.endsWith('来る')
  ) {
    return 'verbs';
  }
  const firstFrWord = tr
    .replace(/^(\(.*?\)\s*|s'|se\s+)/, '')
    .split(/[\s,;/]+/)[0];
  const frenchNonVerbNouns = new Set([
    'hiver',
    'mer',
    'hier',
    'cuillère',
    'bière',
    'verre',
    'père',
    'mère',
    'frère',
    'sœur',
    'soir',
    'noir',
    'couloir',
    'miroir',
    'devoir',
    'pouvoir',
    'dîner',
    'déjeuner',
    'goûter',
    'métier',
    'quartier',
    'cahier',
    'papier',
    'escalier',
    'calendrier',
    'policier',
    'infirmier',
    'cuisinier',
  ]);
  if (
    firstFrWord &&
    !frenchNonVerbNouns.has(firstFrWord) &&
    (/^(être|avoir|aller|faire|dire|venir|voir|savoir|vouloir|pouvoir|devoir|prendre|mettre|boire|lire|écrire|dormir|partir|sortir|ouvrir|offrir|courir|servir|vivre|suivre|conduire|traduire|construire|attendre|entendre|répondre|vendre|perdre|descendre|comprendre|apprendre)$/.test(
      firstFrWord,
    ) ||
      (firstFrWord.length > 3 &&
        (firstFrWord.endsWith('er') ||
          firstFrWord.endsWith('ir') ||
          firstFrWord.endsWith('uire') ||
          firstFrWord.endsWith('ndre')) &&
        !/^(un|une|le|la|les|du|de|des|mon|ma|mes)\b/.test(tr)))
  ) {
    return 'verbs';
  }

  if (
    cat.includes('salutation') ||
    cat.includes('expression') ||
    cat.includes('politesse') ||
    /[！？!?。]/.test(term) ||
    /^(bonjour|bonsoir|salut|merci|pardon|excusez|au revoir|bonne nuit|enchanté|s'il vous plaît|je vous en prie|bienvenue|à bientôt|bon appétit)/.test(
      tr,
    )
  ) {
    return 'expressions';
  }

  if (
    cat.includes('adjectif') ||
    cat.includes('qualité') ||
    cat.includes('couleur') ||
    /\(na\)|\(i\)|adj\./i.test(tr) ||
    /^(grand|petit|nouveau|vieux|ancien|bon|mauvais|chaud|froid|cher|bon marché|facile|difficile|intéressant|amusant|délicieux|joli|beau|propre|calme|animé|célèbre|gentil|pratique|occupé|proche|loin|haut|bas|long|court|rapide|lent|clair|sombre|lourd|léger)(\b|\/|\s|\()/.test(
      tr,
    )
  ) {
    return 'adjectives';
  }

  return 'nouns';
}

export const ListsManagerView: React.FC<ListsManagerViewProps> = ({
  lists,
  listGroups,
  groupDecks,
  activeList,
  readingDisplayMode,
  initialImportOpen = false,
  onSelectList,
  onCreateList,
  onAppendWords,
  onDeleteList,
  onCreateGroup,
  onDeleteGroup,
  onAddWord,
  onUpdateWord,
  onDeleteWord,
  onToggleFavorite,
  onStartListReview,
  onGoToLearn,
  onGoToFlashcards,
}) => {
  const [mode, setMode] = useState<
    'manage' | 'import' | 'groups' | 'dictionary' | 'translate'
  >(initialImportOpen ? 'import' : 'manage');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [grammaticalFilter, setGrammaticalFilter] =
    useState<GrammaticalFilter>('all');
  const [confirmDeleteListId, setConfirmDeleteListId] = useState<string | null>(
    null,
  );

  // Add single word form
  const [newTerm, setNewTerm] = useState('');
  const [newTranslation, setNewTranslation] = useState('');
  const [newExample, setNewExample] = useState('');
  const [newExampleTr, setNewExampleTr] = useState('');
  const [pendingSingleDuplicate, setPendingSingleDuplicate] = useState<{
    originLists: string[];
  } | null>(null);

  // Inline word editing state
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [editTerm, setEditTerm] = useState('');
  const [editTranslation, setEditTranslation] = useState('');
  const [editReading, setEditReading] = useState('');
  const [editRomaji, setEditRomaji] = useState('');
  const [editPhonetic, setEditPhonetic] = useState('');
  const [editExample, setEditExample] = useState('');
  const [editExampleTr, setEditExampleTr] = useState('');
  const [editPersonalNote, setEditPersonalNote] = useState('');

  useEffect(() => {
    setEditingWordId(null);
    setPendingSingleDuplicate(null);
  }, [activeList?.id]);

  // Group creator state
  const [groupName, setGroupName] = useState('');
  const [selectedGroupListIds, setSelectedGroupListIds] = useState<string[]>(
    [],
  );

  // Import state
  const [importDestination, setImportDestination] = useState<'new' | 'append'>(
    'new',
  );
  const [newListName, setNewListName] = useState('');
  const [newListLang, setNewListLang] = useState('ja-JP');
  const [rawImportText, setRawImportText] = useState('');
  const [isParsingPdf, setIsParsingPdf] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState<string | null>(null);
  const [importBanner, setImportBanner] = useState<string | null>(null);
  const [keepImportDuplicates, setKeepImportDuplicates] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Item 24: Map every existing term across all lists -> array of origin list names
  const existingTermOriginsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const l of lists) {
      for (const w of l.words) {
        const key = w.term.trim().toLowerCase();
        if (!key) continue;
        const arr = map.get(key) ?? [];
        if (!arr.includes(l.name)) {
          arr.push(l.name);
        }
        map.set(key, arr);
      }
    }
    return map;
  }, [lists]);

  const parsedPreview = useMemo(
    () => parseImportedVocabulary(rawImportText),
    [rawImportText],
  );

  // Item 24: Annotate each imported word with duplicate origin list names
  const annotatedImportWords = useMemo(() => {
    const seenInBatch = new Set<string>();
    return parsedPreview.words.map((w) => {
      const key = w.term.trim().toLowerCase();
      const existingOrigins = existingTermOriginsMap.get(key) ?? [];
      const origins = [...existingOrigins];
      if (seenInBatch.has(key)) {
        origins.push('Texte d’import actuel (doublon interne)');
      }
      seenInBatch.add(key);
      return {
        word: w,
        isDuplicate: origins.length > 0,
        originLists: origins,
      };
    });
  }, [parsedPreview.words, existingTermOriginsMap]);

  const importDuplicateCount = useMemo(
    () => annotatedImportWords.filter((item) => item.isDuplicate).length,
    [annotatedImportWords],
  );

  const effectiveImportWords = useMemo(() => {
    if (keepImportDuplicates) {
      return annotatedImportWords.map((item) => item.word);
    }
    return annotatedImportWords
      .filter((item) => !item.isDuplicate)
      .map((item) => item.word);
  }, [annotatedImportWords, keepImportDuplicates]);

  // Item 26: Counts per grammatical category in activeList
  const categoryCounts = useMemo(() => {
    const counts = {
      all: 0,
      verbs: 0,
      adjectives: 0,
      nouns: 0,
      expressions: 0,
      favorites: 0,
    };
    if (!activeList) return counts;
    counts.all = activeList.words.length;
    for (const w of activeList.words) {
      if (w.favorite) counts.favorites += 1;
      const g = classifyWordGrammaticalCategory(w);
      counts[g] += 1;
    }
    return counts;
  }, [activeList]);

  const filteredWords = useMemo(() => {
    if (!activeList) return [];
    const q = searchQuery.trim().toLowerCase();
    return activeList.words.filter((w) => {
      if (grammaticalFilter === 'favorites' && !w.favorite) return false;
      if (
        grammaticalFilter !== 'all' &&
        grammaticalFilter !== 'favorites' &&
        classifyWordGrammaticalCategory(w) !== grammaticalFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        w.term.toLowerCase().includes(q) ||
        w.translation.toLowerCase().includes(q) ||
        (w.reading?.toLowerCase().includes(q) ?? false) ||
        (w.exampleSentence?.toLowerCase().includes(q) ?? false) ||
        (w.personalNote?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [activeList, searchQuery, grammaticalFilter]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfFeedback(null);

    const isPdf =
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf');

    if (isPdf) {
      setIsParsingPdf(true);
      try {
        const result = await extractVocabularyFromPdf(file);
        if (result.rowCount > 0) {
          setRawImportText(result.formattedText);
          if (!newListName.trim()) {
            setNewListName(file.name.replace(/\.pdf$/i, ''));
          }
          setPdfFeedback(
            `Tableau PDF reconnu : ${result.rowCount} lignes extraites sur ${result.pageCount} page(s).`,
          );
        } else {
          setPdfFeedback(
            'Aucun tableau de vocabulaire détecté dans ce PDF. Vérifiez que le texte du PDF est sélectionnable (non scanné en image).',
          );
        }
      } catch {
        setPdfFeedback(
          'Impossible de lire ce fichier PDF. Vérifiez qu’il n’est pas protégé par mot de passe.',
        );
      } finally {
        setIsParsingPdf(false);
      }
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawImportText(content);
      if (!newListName.trim()) {
        setNewListName(file.name.replace(/\.(csv|txt|tsv|json)$/i, ''));
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (effectiveImportWords.length === 0) return;

    if (importDestination === 'append' && activeList && !activeList.isGroup) {
      onAppendWords(activeList.id, effectiveImportWords);
      setImportBanner(
        `${effectiveImportWords.length} mots ajoutés à « ${activeList.name} ».`,
      );
    } else {
      const langLabel = getLanguageOption(newListLang).label;
      const finalName =
        newListName.trim() ||
        `${langLabel} — Ma liste (${effectiveImportWords.length} mots)`;
      onCreateList({
        name: finalName,
        description: `Liste personnalisée importée (${effectiveImportWords.length} mots).`,
        targetLang: newListLang,
        words: effectiveImportWords,
      });
      setImportBanner(
        `Liste « ${finalName} » créée avec ${effectiveImportWords.length} mots.`,
      );
    }

    setRawImportText('');
    setNewListName('');
    setPdfFeedback(null);
    setMode('manage');
  };

  const commitAddSingleWord = () => {
    if (
      !activeList ||
      activeList.isGroup ||
      !newTerm.trim() ||
      !newTranslation.trim()
    ) {
      return;
    }
    onAddWord(activeList.id, {
      term: newTerm,
      translation: newTranslation,
      exampleSentence: newExample,
      exampleTranslation: newExampleTr,
    });
    setNewTerm('');
    setNewTranslation('');
    setNewExample('');
    setNewExampleTr('');
    setPendingSingleDuplicate(null);
  };

  const handleAddSingleWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !activeList ||
      activeList.isGroup ||
      !newTerm.trim() ||
      !newTranslation.trim()
    ) {
      return;
    }
    const key = newTerm.trim().toLowerCase();
    const origins = existingTermOriginsMap.get(key) ?? [];
    if (origins.length > 0 && !pendingSingleDuplicate) {
      setPendingSingleDuplicate({originLists: origins});
      return;
    }
    commitAddSingleWord();
  };

  const handleStartEditWord = (word: VocabWord) => {
    setEditingWordId(word.id);
    setEditTerm(word.term);
    setEditTranslation(word.translation);
    setEditReading(word.reading ?? '');
    setEditRomaji(word.romaji ?? '');
    setEditPhonetic(word.phonetic ?? '');
    setEditExample(word.exampleSentence ?? '');
    setEditExampleTr(word.exampleTranslation ?? '');
    setEditPersonalNote(word.personalNote ?? '');
  };

  const handleCancelEditWord = () => {
    setEditingWordId(null);
  };

  const handleSaveEditWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !activeList ||
      activeList.isGroup ||
      !editingWordId ||
      !editTerm.trim() ||
      !editTranslation.trim()
    ) {
      return;
    }
    const isJapanese = activeList.targetLang.startsWith('ja');
    onUpdateWord(activeList.id, editingWordId, {
      term: editTerm,
      translation: editTranslation,
      reading: isJapanese ? editReading : undefined,
      romaji: isJapanese ? editRomaji : undefined,
      phonetic: isJapanese ? undefined : editPhonetic,
      exampleSentence: editExample,
      exampleTranslation: editExampleTr,
      personalNote: editPersonalNote,
    });
    setEditingWordId(null);
  };

  const handleExportCSV = async (list: VocabList, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const csv = exportListToCSV(list);
    const filename = sanitizeExportFilename(list.name, 'csv', 'liste-vocabulaire');
    const result = await exportTextFile(
      filename,
      csv,
      'text/csv;charset=utf-8',
    );
    if (!result.cancelled) {
      setImportBanner(
        result.ok
          ? `Liste « ${list.name} » exportée : ${result.message}`
          : result.message,
      );
    }
  };

  const handleToggleGroupList = (id: string) => {
    setSelectedGroupListIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleCreateGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedGroupListIds.length < 2) return;
    onCreateGroup(groupName, selectedGroupListIds);
    setGroupName('');
    setSelectedGroupListIds([]);
    setImportBanner('Groupe de listes créé et sélectionné pour vos révisions !');
    setMode('manage');
  };

  return (
    <div className="space-y-6">
      {/* Header + Clean 3-tab Segmented Switch */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lists.length} {lists.length > 1 ? 'listes' : 'liste'} ·{' '}
              {listGroups.length} {listGroups.length > 1 ? 'groupes' : 'groupe'} · Stockage hors ligne
            </div>
            <h1 className="mt-0.5 font-display text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">
              Listes & Groupes
            </h1>
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setMode('manage')}
                className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'manage'
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Mes listes
              </button>
              <button
                type="button"
                onClick={() => setMode('groups')}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'groups'
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <FolderPlus className="h-3.5 w-3.5 shrink-0" />
                <span>Groupes</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('import')}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'import'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span>Importer</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setMode('dictionary')}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'dictionary'
                    ? 'bg-white text-emerald-700 shadow-2xs dark:bg-slate-900 dark:text-emerald-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" />
                <span>Dictionnaire</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('translate')}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'translate'
                    ? 'bg-white text-sky-700 shadow-2xs dark:bg-slate-900 dark:text-sky-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Languages className="h-3.5 w-3.5 shrink-0" />
                <span>Traduire</span>
              </button>
            </div>
          </div>
        </div>

        {importBanner && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{importBanner}</span>
            </div>
            <button
              type="button"
              onClick={onGoToLearn}
              className="min-h-[36px] rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              Ouvrir le parcours
            </button>
          </div>
        )}
      </section>

      {mode === 'dictionary' ? (
        <DictionaryView
          lists={lists}
          activeList={activeList}
          onAddWord={onAddWord}
        />
      ) : mode === 'translate' ? (
        <TranslatorView />
      ) : mode === 'import' ? (
        /* === IMPORT VIEW (PDF Table + CSV / TXT / JSON) === */
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Importer une liste (PDF tableau, CSV, TXT, JSON)
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Importez un fichier <strong>PDF contenant un tableau</strong> (ex. colonne Français puis colonne Japonais — l’ordre des colonnes est reconnu automatiquement), un fichier CSV/TXT/JSON, ou collez vos lignes ci-dessous.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Destination
              </label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setImportDestination('new')}
                  className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                    importDestination === 'new'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Nouvelle liste
                </button>
                <button
                  type="button"
                  disabled={!activeList || activeList.isGroup}
                  onClick={() => setImportDestination('append')}
                  className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 disabled:opacity-50 ${
                    importDestination === 'append'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Liste active
                </button>
              </div>
            </div>

            {importDestination === 'new' && (
              <div>
                <label
                  htmlFor="import-lang"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Langue apprise (voix & micro)
                </label>
                <div className="mt-1.5">
                  <CustomSelect
                    id="import-lang"
                    ariaLabel="Langue apprise (voix & micro)"
                    value={newListLang}
                    onChange={(nextLang) => setNewListLang(nextLang)}
                    options={SUPPORTED_LANGUAGES.map((l) => ({
                      value: l.code,
                      label: `${l.label} (${l.shortCode})`,
                    }))}
                  />
                </div>
              </div>
            )}
          </div>

          {importDestination === 'new' && (
            <div>
              <label
                htmlFor="import-list-name"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Nom de la liste
              </label>
              <input
                id="import-list-name"
                type="text"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="Ex. Japonais — Vocabulaire JLPT N5"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          )}

          {/* File upload supporting PDF, CSV, TXT, TSV, JSON */}
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.csv,.txt,.tsv,.json,application/pdf"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={isParsingPdf}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50/70 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100/70 disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
            >
              {isParsingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              ) : (
                <FileUp className="h-4 w-4 shrink-0" />
              )}
              <span>
                {isParsingPdf
                  ? 'Analyse du tableau PDF…'
                  : 'Importer PDF / CSV / TXT'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setRawImportText(SAMPLE_PASTE)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FileText className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>Charger un exemple</span>
            </button>
          </div>

          {pdfFeedback && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-medium text-sky-900 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200">
              {pdfFeedback}
            </div>
          )}

          <div>
            <label
              htmlFor="import-textarea"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Contenu détecté ou collé (accepte Français ; Japonais ou Japonais ; Français)
            </label>
            <textarea
              id="import-textarea"
              rows={7}
              value={rawImportText}
              onChange={(e) => setRawImportText(e.target.value)}
              placeholder={`eau ; 水 ; みず ; mizu\n水 ; eau ; みず ; mizu ; つめたい水をのみます ; Je bois de l'eau fraîche`}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 p-4 font-mono text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
            />
          </div>

          {/* Live parse preview with Item 24 Duplicate Detection & Origin Lists */}
          {annotatedImportWords.length > 0 && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/60">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>
                  Aperçu : {annotatedImportWords.length}{' '}
                  {annotatedImportWords.length > 1
                    ? 'mots détectés'
                    : 'mot détecté'}
                  {importDuplicateCount > 0 && (
                    <span className="ml-2 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:bg-amber-950/70 dark:text-amber-300">
                      {importDuplicateCount} doublon{importDuplicateCount > 1 ? 's' : ''} détecté{importDuplicateCount > 1 ? 's' : ''}
                    </span>
                  )}
                </span>
                {parsedPreview.skippedLines > 0 && (
                  <span className="text-amber-700 dark:text-amber-400">
                    {parsedPreview.skippedLines} ligne(s) ignorée(s)
                  </span>
                )}
              </div>

              {importDuplicateCount > 0 && (
                <div className="flex flex-col gap-2.5 rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-amber-700/80 dark:bg-amber-950/40">
                  <div className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div>
                      <div className="font-bold">
                        {importDuplicateCount} mot{importDuplicateCount > 1 ? 's existent' : ' existe'} déjà dans vos listes (provenance indiquée ci-dessous).
                      </div>
                      <div className="mt-0.5 opacity-90">
                        Choisissez si vous souhaitez laisser les doublons ou les ignorer lors de l’import :
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-white/80 p-1 shrink-0 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setKeepImportDuplicates(true)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        keepImportDuplicates
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      Laisser les doublons
                    </button>
                    <button
                      type="button"
                      onClick={() => setKeepImportDuplicates(false)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        !keepImportDuplicates
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      Ignorer les doublons
                    </button>
                  </div>
                </div>
              )}

              <div className="max-h-56 divide-y divide-slate-200/70 overflow-y-auto dark:divide-slate-700">
                {annotatedImportWords.slice(0, 20).map((item) => (
                  <div
                    key={item.word.id}
                    className={`flex flex-col gap-1 py-2 text-sm sm:flex-row sm:items-center sm:justify-between ${
                      item.isDuplicate && !keepImportDuplicates
                        ? 'opacity-45 line-through'
                        : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                      <span className="font-jp font-semibold text-slate-900 dark:text-slate-100">
                        {item.word.term}
                      </span>
                      {item.word.reading &&
                        item.word.reading !== item.word.term && (
                          <span className="font-jp text-xs text-emerald-700 dark:text-emerald-400">
                            ({item.word.reading})
                          </span>
                        )}
                      <span className="text-slate-500 dark:text-slate-300">
                        → {item.word.translation}
                      </span>
                    </div>
                    {item.isDuplicate && (
                      <span className="inline-flex items-center gap-1 self-start rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 sm:self-auto shrink-0 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                        <span>
                          Doublon de : {item.originLists.join(' · ')}
                        </span>
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setMode('manage')}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={effectiveImportWords.length === 0}
              onClick={handleConfirmImport}
              className="min-h-[44px] rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
            >
              Valider l’import ({effectiveImportWords.length})
            </button>
          </div>
        </section>
      ) : mode === 'groups' ? (
        /* === LIST GROUPS VIEW (Merge multiple lists for combined revisions) === */
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Créer un groupe de listes
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Fusionnez 2 listes ou plus pour réviser tous leurs mots ensemble dans le Parcours, les Cartes mémo ou les exercices interactifs.
            </p>
          </div>

          <form onSubmit={handleCreateGroupSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="group-name-input"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Nom du groupe
              </label>
              <input
                id="group-name-input"
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Ex. Révision globale JLPT N5"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Sélectionnez les listes à fusionner ({selectedGroupListIds.length} sélectionnées)
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {lists.map((list) => {
                  const checked = selectedGroupListIds.includes(list.id);
                  return (
                    <button
                      key={list.id}
                      type="button"
                      onClick={() => handleToggleGroupList(list.id)}
                      className={`flex min-h-[52px] items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left transition-colors ${
                        checked
                          ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200'
                          : 'border-slate-200 bg-slate-50/60 text-slate-800 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
                      }`}
                    >
                      <span className="min-w-0 truncate text-sm font-semibold">
                        {list.name}
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0 dark:text-slate-400">
                        {list.words.length} mots
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={selectedGroupListIds.length < 2}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
              >
                <FolderPlus className="h-4 w-4 shrink-0" />
                <span>Créer le groupe fusionné</span>
              </button>
            </div>
          </form>

          {/* Existing Groups List */}
          {groupDecks.length > 0 && (
            <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Groupes enregistrés ({groupDecks.length})
              </h3>
              <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {groupDecks.map((group) => (
                  <div
                    key={group.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectList(group.id);
                        setMode('manage');
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-sm font-bold text-slate-900 hover:text-emerald-700 dark:text-slate-100 dark:hover:text-emerald-400">
                        {group.name}
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {group.words.length} mots fusionnés · Cliquer pour sélectionner
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onStartListReview(group, 'mixed')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
                      >
                        <Play className="h-3.5 w-3.5 fill-current shrink-0" />
                        <span>Réviser</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleExportCSV(group, e)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" />
                        <span>CSV</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Supprimer le groupe ${group.name}`}
                        onClick={() => onDeleteGroup(group.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : (
        /* === MANAGE VIEW: Compact Dropdown of Lists + Duolingo Review Options + Word Editor === */
        <>
          {/* Compact Lists & Groups Dropdown Menu */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Menu déroulant des listes · Sélectionnez une liste pour l’afficher ou la réviser
              </div>
              <div className="mt-2 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => setDropdownOpen((o) => !o)}
                  aria-expanded={dropdownOpen}
                  className="inline-flex h-[44px] min-h-[44px] w-full min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-left text-sm font-bold text-slate-900 transition-colors hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-emerald-500"
                >
                  <span className="truncate">
                    {activeList
                      ? `${activeList.isGroup ? 'Groupe : ' : ''}${activeList.name} (${activeList.words.length} mots)`
                      : 'Choisir une liste'}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-500 transition-transform dark:text-slate-400 ${
                      dropdownOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {activeList && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleExportCSV(activeList)}
                      className="inline-flex h-[44px] min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Download className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Télécharger CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={onGoToLearn}
                      className="inline-flex h-[44px] min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
                    >
                      <Play className="h-3.5 w-3.5 fill-current shrink-0" />
                      <span>Parcours</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Collapsible Compact Rows */}
            {dropdownOpen && (
              <div className="mt-3 max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 dark:divide-slate-800 dark:border-slate-700 dark:bg-slate-950">
                {lists.map((list) => {
                  const isActive = list.id === activeList?.id;
                  return (
                    <div
                      key={list.id}
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-emerald-50/50 dark:hover:bg-slate-800/70 ${
                        isActive ? 'bg-emerald-50/70 dark:bg-emerald-950/30' : ''
                      }`}
                    >
                      {/* Clicking the list name selects it while staying in Listes */}
                      <button
                        type="button"
                        onClick={() => {
                          onSelectList(list.id);
                          setDropdownOpen(false);
                        }}
                        className="flex min-h-[40px] min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {list.name}
                        </span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0 dark:text-slate-400">
                          {list.words.length} mots
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => handleExportCSV(list, e)}
                          aria-label={`Télécharger ${list.name} en CSV`}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-700 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-600 dark:hover:text-emerald-300"
                        >
                          <Download className="h-3.5 w-3.5 shrink-0" />
                          <span>CSV</span>
                        </button>
                        {lists.length > 1 &&
                          (confirmDeleteListId === list.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteList(list.id);
                                setConfirmDeleteListId(null);
                              }}
                              className="min-h-[36px] rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap shrink-0"
                            >
                              Supprimer ?
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Supprimer ${list.name}`}
                              onClick={() => setConfirmDeleteListId(list.id)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          ))}
                      </div>
                    </div>
                  );
                })}

                {groupDecks.map((group) => {
                  const isActive = group.id === activeList?.id;
                  return (
                    <div
                      key={group.id}
                      className={`flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-emerald-50/50 dark:hover:bg-slate-800/70 ${
                        isActive ? 'bg-emerald-50/70 dark:bg-emerald-950/30' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectList(group.id);
                          setDropdownOpen(false);
                        }}
                        className="flex min-h-[40px] min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span className="truncate text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                          Groupe · {group.name}
                        </span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0 dark:text-slate-400">
                          {group.words.length} mots
                        </span>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => handleExportCSV(group, e)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-700 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Download className="h-3.5 w-3.5 shrink-0" />
                          <span>CSV</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Supprimer le groupe ${group.name}`}
                          onClick={() => onDeleteGroup(group.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Duolingo-style Review Exercises right inside Listes (aligned 4-button grid) */}
            {activeList && activeList.words.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Réviser « {activeList.name} » directement depuis les listes
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => onStartListReview(activeList, 'pairs')}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/60 hover:text-emerald-900 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-emerald-600 dark:hover:text-emerald-300"
                  >
                    <Link2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Jeu des paires</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onStartListReview(activeList, 'visual-speaking')
                    }
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/60 hover:text-emerald-900 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-emerald-600 dark:hover:text-emerald-300"
                  >
                    <ImageIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Prononciation & Imagerie</span>
                  </button>
                  <button
                    type="button"
                    onClick={onGoToFlashcards}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-emerald-400 hover:bg-emerald-50/60 hover:text-emerald-900 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-emerald-600 dark:hover:text-emerald-300"
                  >
                    <Layers className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Cartes mémo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartListReview(activeList, 'mixed')}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
                  >
                    <Play className="h-4 w-4 fill-current shrink-0" />
                    <span>Révision interactive</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Active list vocabulary editor */}
          {activeList && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                    Contenu — {activeList.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeList.isGroup
                      ? 'Vue fusionnée de toutes les listes de ce groupe.'
                      : 'Ajoutez, écoutez ou gérez les mots de votre liste active.'}
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Rechercher un mot…"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3.5 pl-10 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900"
                  />
                </div>
              </div>

              {/* Add word form (only for non-group individual lists) */}
              {!activeList.isGroup && (
                <div className="mt-5 space-y-3">
                  <form
                    onSubmit={handleAddSingleWord}
                    className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <input
                      type="text"
                      required
                      value={newTerm}
                      onChange={(e) => {
                        setNewTerm(e.target.value);
                        if (pendingSingleDuplicate) {
                          setPendingSingleDuplicate(null);
                        }
                      }}
                      placeholder={`Mot (${getLanguageOption(activeList.targetLang).label})`}
                      className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                    <input
                      type="text"
                      required
                      value={newTranslation}
                      onChange={(e) => setNewTranslation(e.target.value)}
                      placeholder="Traduction (Français)"
                      className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                    <input
                      type="text"
                      value={newExample}
                      onChange={(e) => setNewExample(e.target.value)}
                      placeholder="Phrase d’exemple (optionnel)"
                      className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                    <input
                      type="text"
                      value={newExampleTr}
                      onChange={(e) => setNewExampleTr(e.target.value)}
                      placeholder="Traduction phrase (optionnel)"
                      className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-4 w-4 shrink-0" />
                      <span>Ajouter</span>
                    </button>
                  </form>

                  {/* Item 24: Single-word duplicate confirmation banner with origin list(s) */}
                  {pendingSingleDuplicate && (
                    <div className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50/90 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-700 dark:bg-amber-950/45">
                      <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div>
                          <div className="font-bold">
                            Doublon détecté : « {newTerm.trim()} » existe déjà !
                          </div>
                          <div className="mt-0.5 text-xs">
                            Provenance du doublon :{' '}
                            <span className="font-semibold underline">
                              {pendingSingleDuplicate.originLists.join(' · ')}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPendingSingleDuplicate(null)}
                          className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          Annuler
                        </button>
                        <button
                          type="button"
                          onClick={commitAddSingleWord}
                          className="min-h-[38px] rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          Laisser le doublon (ajouter quand même)
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Item 26: Grammatical Category Filter Pills */}
              <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1.5 dark:bg-slate-800/80">
                {(
                  [
                    {
                      id: 'all' as GrammaticalFilter,
                      label: 'Tous',
                      count: categoryCounts.all,
                    },
                    {
                      id: 'verbs' as GrammaticalFilter,
                      label: 'Verbes',
                      count: categoryCounts.verbs,
                    },
                    {
                      id: 'adjectives' as GrammaticalFilter,
                      label: 'Adjectifs',
                      count: categoryCounts.adjectives,
                    },
                    {
                      id: 'nouns' as GrammaticalFilter,
                      label: 'Noms',
                      count: categoryCounts.nouns,
                    },
                    {
                      id: 'expressions' as GrammaticalFilter,
                      label: 'Expressions',
                      count: categoryCounts.expressions,
                    },
                    {
                      id: 'favorites' as GrammaticalFilter,
                      label: 'Favoris ⭐',
                      count: categoryCounts.favorites,
                    },
                  ]
                ).map((pill) => {
                  const active = grammaticalFilter === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setGrammaticalFilter(pill.id)}
                      className={`min-h-[36px] flex-1 basis-auto rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-emerald-700 shadow-2xs dark:bg-slate-950 dark:text-emerald-400'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      {pill.label} ({pill.count})
                    </button>
                  );
                })}
              </div>

              {/* Word list rows with furigana on example sentences */}
              <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
                {filteredWords.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    Aucun mot trouvé.
                  </p>
                ) : (
                  filteredWords.map((word) => {
                    const isEditing =
                      !activeList.isGroup && editingWordId === word.id;
                    const isJapanese = activeList.targetLang.startsWith('ja');

                    if (isEditing) {
                      return (
                        <form
                          key={`${word.sourceListId ?? activeList.id}-${word.id}`}
                          onSubmit={handleSaveEditWord}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') handleCancelEditWord();
                          }}
                          className="my-2 space-y-3 rounded-xl border border-emerald-300 bg-emerald-50/40 p-4 dark:border-emerald-700/80 dark:bg-emerald-950/25"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                              Modifier le mot
                            </span>
                            <button
                              type="button"
                              onClick={handleCancelEditWord}
                              aria-label="Annuler la modification"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                Mot ({getLanguageOption(activeList.targetLang).label})
                              </label>
                              <input
                                type="text"
                                required
                                autoFocus
                                value={editTerm}
                                onChange={(e) => setEditTerm(e.target.value)}
                                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                Traduction (Français)
                              </label>
                              <input
                                type="text"
                                required
                                value={editTranslation}
                                onChange={(e) =>
                                  setEditTranslation(e.target.value)
                                }
                                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                            </div>

                            {isJapanese ? (
                              <>
                                <div>
                                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                    Lecture kana (optionnel)
                                  </label>
                                  <input
                                    type="text"
                                    value={editReading}
                                    onChange={(e) =>
                                      setEditReading(e.target.value)
                                    }
                                    placeholder="Ex. たべる"
                                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                    Rōmaji (optionnel)
                                  </label>
                                  <input
                                    type="text"
                                    value={editRomaji}
                                    onChange={(e) =>
                                      setEditRomaji(e.target.value)
                                    }
                                    placeholder="Ex. taberu"
                                    className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                                  />
                                </div>
                              </>
                            ) : (
                              <div className="sm:col-span-2">
                                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                  Prononciation / Phonétique (optionnel)
                                </label>
                                <input
                                  type="text"
                                  value={editPhonetic}
                                  onChange={(e) =>
                                    setEditPhonetic(e.target.value)
                                  }
                                  className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                                />
                              </div>
                            )}

                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                Phrase d’exemple (optionnel)
                              </label>
                              <input
                                type="text"
                                value={editExample}
                                onChange={(e) => setEditExample(e.target.value)}
                                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                Traduction phrase (optionnel)
                              </label>
                              <input
                                type="text"
                                value={editExampleTr}
                                onChange={(e) =>
                                  setEditExampleTr(e.target.value)
                                }
                                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                Note personnelle / Astuce mémo (optionnel)
                              </label>
                              <input
                                type="text"
                                value={editPersonalNote}
                                onChange={(e) =>
                                  setEditPersonalNote(e.target.value)
                                }
                                placeholder="Ex. Moyen mnémotechnique, nuance grammaticale..."
                                className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={handleCancelEditWord}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Annuler</span>
                            </button>
                            <button
                              type="submit"
                              disabled={
                                !editTerm.trim() || !editTranslation.trim()
                              }
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Enregistrer</span>
                            </button>
                          </div>
                        </form>
                      );
                    }

                    return (
                      <div
                        key={`${word.sourceListId ?? activeList.id}-${word.id}`}
                        className="flex items-center justify-between gap-4 py-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <button
                            type="button"
                            aria-label={`Écouter ${word.term}`}
                            onClick={() =>
                              speakText(
                                word.reading || word.term,
                                activeList.targetLang,
                              )
                            }
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-400 dark:hover:bg-slate-700"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span className="font-jp font-semibold text-slate-900 dark:text-slate-100">
                                {word.term}
                              </span>
                              <span className="text-sm text-slate-400">→</span>
                              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                                {word.translation}
                              </span>
                              {word.phonetic && (
                                <span className="font-mono text-xs text-slate-400 dark:text-slate-400">
                                  {word.phonetic}
                                </span>
                              )}
                            </div>
                            {word.exampleSentence && (
                              <div className="mt-1">
                                <JapaneseSentenceDisplay
                                  sentence={word.exampleSentence}
                                  mode={readingDisplayMode}
                                  extraMappings={
                                    word.reading
                                      ? {[word.term]: word.reading}
                                      : undefined
                                  }
                                  className="text-xs leading-loose text-slate-500 dark:text-slate-400"
                                />
                              </div>
                            )}
                            {word.personalNote && (
                              <div className="mt-1 inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50/80 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                                <StickyNote className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                                <span>{word.personalNote}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                          <span className="hidden font-mono text-xs font-medium text-slate-500 tabular-nums sm:inline sm:mr-1 dark:text-slate-400">
                            {word.mastery}%
                          </span>
                          {onToggleFavorite && (
                            <button
                              type="button"
                              aria-label={
                                word.favorite
                                  ? `Retirer ${word.term} des favoris`
                                  : `Marquer ${word.term} en favori`
                              }
                              title={
                                word.favorite
                                  ? 'Retirer des favoris'
                                  : 'Ajouter aux favoris ⭐'
                              }
                              onClick={() =>
                                onToggleFavorite(
                                  word.sourceListId ?? activeList.id,
                                  word.id,
                                )
                              }
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                                word.favorite
                                  ? 'bg-amber-50 text-amber-500 dark:bg-amber-950/60 dark:text-amber-400'
                                  : 'text-slate-400 hover:bg-amber-50/70 hover:text-amber-500 dark:hover:bg-amber-950/40 dark:hover:text-amber-400'
                              }`}
                            >
                              <Star
                                className={`h-4 w-4 ${word.favorite ? 'fill-current' : ''}`}
                              />
                            </button>
                          )}
                          {!activeList.isGroup && (
                            <>
                              <button
                                type="button"
                                aria-label={`Modifier ${word.term}`}
                                title="Modifier ce mot"
                                onClick={() => handleStartEditWord(word)}
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-400"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Supprimer ${word.term}`}
                                title="Supprimer ce mot"
                                onClick={() => {
                                  if (editingWordId === word.id) {
                                    setEditingWordId(null);
                                  }
                                  onDeleteWord(activeList.id, word.id);
                                }}
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
