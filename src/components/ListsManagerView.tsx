import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Check,
  ChevronDown,
  Download,
  FileText,
  FileUp,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  Pencil,
  Play,
  Plus,
  Search,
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
import {extractVocabularyFromPdf} from '../utils/pdfImport';
import {speakText} from '../utils/speech';
import {JapaneseSentenceDisplay} from './JapaneseTermDisplay';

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
    },
  ) => void;
  onDeleteWord: (listId: string, wordId: string) => void;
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
  onStartListReview,
  onGoToLearn,
  onGoToFlashcards,
}) => {
  const [mode, setMode] = useState<'manage' | 'import' | 'groups'>(
    initialImportOpen ? 'import' : 'manage',
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteListId, setConfirmDeleteListId] = useState<string | null>(
    null,
  );

  // Add single word form
  const [newTerm, setNewTerm] = useState('');
  const [newTranslation, setNewTranslation] = useState('');
  const [newExample, setNewExample] = useState('');
  const [newExampleTr, setNewExampleTr] = useState('');

  // Inline word editing state
  const [editingWordId, setEditingWordId] = useState<string | null>(null);
  const [editTerm, setEditTerm] = useState('');
  const [editTranslation, setEditTranslation] = useState('');
  const [editReading, setEditReading] = useState('');
  const [editRomaji, setEditRomaji] = useState('');
  const [editPhonetic, setEditPhonetic] = useState('');
  const [editExample, setEditExample] = useState('');
  const [editExampleTr, setEditExampleTr] = useState('');

  useEffect(() => {
    setEditingWordId(null);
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsedPreview = useMemo(
    () => parseImportedVocabulary(rawImportText),
    [rawImportText],
  );

  const filteredWords = useMemo(() => {
    if (!activeList) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeList.words;
    return activeList.words.filter(
      (w) =>
        w.term.toLowerCase().includes(q) ||
        w.translation.toLowerCase().includes(q) ||
        (w.reading?.toLowerCase().includes(q) ?? false) ||
        (w.exampleSentence?.toLowerCase().includes(q) ?? false),
    );
  }, [activeList, searchQuery]);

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
    if (parsedPreview.words.length === 0) return;

    if (importDestination === 'append' && activeList && !activeList.isGroup) {
      onAppendWords(activeList.id, parsedPreview.words);
      setImportBanner(
        `${parsedPreview.words.length} mots ajoutés à « ${activeList.name} ».`,
      );
    } else {
      const langLabel = getLanguageOption(newListLang).label;
      const finalName =
        newListName.trim() ||
        `${langLabel} — Ma liste (${parsedPreview.words.length} mots)`;
      onCreateList({
        name: finalName,
        description: `Liste personnalisée importée (${parsedPreview.words.length} mots).`,
        targetLang: newListLang,
        words: parsedPreview.words,
      });
      setImportBanner(
        `Liste « ${finalName} » créée avec ${parsedPreview.words.length} mots.`,
      );
    }

    setRawImportText('');
    setNewListName('');
    setPdfFeedback(null);
    setMode('manage');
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
    });
    setEditingWordId(null);
  };

  const handleExportCSV = (list: VocabList, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const csv = exportListToCSV(list);
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${list.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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

          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 shrink-0 dark:bg-slate-800">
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

      {mode === 'import' ? (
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

          {/* Live parse preview */}
          {parsedPreview.words.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/60">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <span>
                  Aperçu : {parsedPreview.words.length}{' '}
                  {parsedPreview.words.length > 1
                    ? 'mots détectés'
                    : 'mot détecté'}
                </span>
                {parsedPreview.skippedLines > 0 && (
                  <span className="text-amber-700 dark:text-amber-400">
                    {parsedPreview.skippedLines} ligne(s) ignorée(s)
                  </span>
                )}
              </div>
              <div className="mt-3 max-h-52 divide-y divide-slate-200/70 overflow-y-auto dark:divide-slate-700">
                {parsedPreview.words.slice(0, 15).map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-4 py-2 text-sm"
                  >
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span className="font-jp font-semibold text-slate-900 truncate dark:text-slate-100">
                        {w.term}
                      </span>
                      {w.reading && w.reading !== w.term && (
                        <span className="font-jp text-xs text-emerald-700 dark:text-emerald-400">
                          ({w.reading})
                        </span>
                      )}
                    </div>
                    <span className="text-slate-600 truncate dark:text-slate-300">
                      {w.translation}
                    </span>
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
              disabled={parsedPreview.words.length === 0}
              onClick={handleConfirmImport}
              className="min-h-[44px] rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
            >
              Valider l’import ({parsedPreview.words.length})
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
                <form
                  onSubmit={handleAddSingleWord}
                  className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <input
                    type="text"
                    required
                    value={newTerm}
                    onChange={(e) => setNewTerm(e.target.value)}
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
              )}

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
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                          <span className="hidden font-mono text-xs font-medium text-slate-500 tabular-nums sm:inline sm:mr-1 dark:text-slate-400">
                            {word.mastery}%
                          </span>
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
