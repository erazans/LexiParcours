import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  Copy,
  Globe,
  Loader2,
  Plus,
  Search,
  Turtle,
  Volume2,
  X,
} from 'lucide-react';
import {VocabList} from '../types/vocab';
import {containsJapaneseScript} from '../utils/japaneseScript';
import {speakText} from '../utils/speech';
import {
  buildLocalDictionary,
  DictionaryDirection,
  DictionarySearchItem,
  OnlineTranslationResult,
  searchLocalDictionary,
  translateFrenchJapanese,
} from '../utils/translationService';

interface DictionaryViewProps {
  lists: VocabList[];
  activeList: VocabList | null;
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
}

const BROWSE_FILTERS = [
  {id: 'all', label: 'Tout'},
  {id: 'user', label: 'Mes listes'},
  {id: 'Verbes', label: 'Verbes'},
  {id: 'Adjectifs', label: 'Adjectifs'},
  {id: 'Expressions', label: 'Expressions'},
  {id: 'Cuisine', label: 'Cuisine'},
  {id: 'Voyage', label: 'Voyage'},
  {id: 'Nature', label: 'Nature'},
] as const;

type BrowseFilterId = (typeof BROWSE_FILTERS)[number]['id'];

export const DictionaryView: React.FC<DictionaryViewProps> = ({
  lists,
  activeList,
  onAddWord,
}) => {
  const [direction, setDirection] = useState<'fr-ja' | 'ja-fr'>('fr-ja');
  const [query, setQuery] = useState('');
  const [browseFilter, setBrowseFilter] = useState<BrowseFilterId>('all');
  const [onlineResult, setOnlineResult] =
    useState<OnlineTranslationResult | null>(null);
  const [onlineLoading, setOnlineLoading] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [addedKeys, setAddedKeys] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const nonGroupLists = useMemo(
    () => lists.filter((l) => !l.isGroup),
    [lists],
  );
  const defaultTargetListId =
    (activeList && !activeList.isGroup ? activeList.id : nonGroupLists[0]?.id) ||
    '';
  const [targetListId, setTargetListId] = useState<string>(defaultTargetListId);

  useEffect(() => {
    if (!targetListId && defaultTargetListId) {
      setTargetListId(defaultTargetListId);
    }
  }, [defaultTargetListId, targetListId]);

  const allLocalEntries = useMemo(() => buildLocalDictionary(lists), [lists]);

  const effectiveDirection: 'fr-ja' | 'ja-fr' = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return direction;
    // If user types Japanese script while FR->JA is selected, still help seamlessly
    if (containsJapaneseScript(trimmed)) return 'ja-fr';
    return direction;
  }, [direction, query]);

  const localMatches = useMemo(() => {
    const trimmed = query.trim();
    if (trimmed) {
      const searchDir: DictionaryDirection = containsJapaneseScript(trimmed)
        ? 'ja-fr'
        : 'auto';
      return searchLocalDictionary(allLocalEntries, trimmed, searchDir, 50);
    }
    let filtered = allLocalEntries;
    if (browseFilter === 'user') {
      filtered = allLocalEntries.filter((e) => e.inUserLists);
    } else if (browseFilter !== 'all') {
      filtered = allLocalEntries.filter((e) =>
        e.category.toLowerCase().includes(browseFilter.toLowerCase()),
      );
    }
    return filtered.slice(0, 60);
  }, [allLocalEntries, query, browseFilter]);

  const requestIdRef = useRef(0);

  const runOnlineLookup = async (text: string, dir: 'fr-ja' | 'ja-fr') => {
    const cleaned = text.trim();
    if (!cleaned) {
      setOnlineResult(null);
      setOnlineError(null);
      return;
    }
    const reqId = ++requestIdRef.current;
    setOnlineLoading(true);
    setOnlineError(null);
    try {
      const result = await translateFrenchJapanese(cleaned, dir);
      if (requestIdRef.current !== reqId) return;
      setOnlineResult(result);
    } catch (err) {
      if (requestIdRef.current !== reqId) return;
      setOnlineResult(null);
      setOnlineError(
        err instanceof Error
          ? err.message
          : 'Recherche en ligne indisponible hors connexion.',
      );
    } finally {
      if (requestIdRef.current === reqId) {
        setOnlineLoading(false);
      }
    }
  };

  // Debounced live online dictionary lookup when user types >= 2 characters
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      requestIdRef.current += 1;
      setOnlineResult(null);
      setOnlineError(null);
      setOnlineLoading(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void runOnlineLookup(trimmed, effectiveDirection);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [query, effectiveDirection]);

  const handleSwapDirection = () => {
    setDirection((prev) => (prev === 'fr-ja' ? 'ja-fr' : 'fr-ja'));
  };

  const handleAddToList = (
    key: string,
    term: string,
    translation: string,
    exampleSentence?: string,
    exampleTranslation?: string,
  ) => {
    if (!targetListId) return;
    onAddWord(targetListId, {
      term: term.trim(),
      translation: translation.trim(),
      exampleSentence,
      exampleTranslation,
    });
    setAddedKeys((prev) => ({...prev, [key]: true}));
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      void runOnlineLookup(query, effectiveDirection);
    }
  };

  const selectedListName =
    nonGroupLists.find((l) => l.id === targetListId)?.name || 'Ma liste';

  return (
    <div className="space-y-4">
      {/* Search & Direction Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                Dictionnaire Français ↔ Japonais
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {allLocalEntries.length} entrées hors ligne + recherche en ligne illimitée
              </p>
            </div>
          </div>

          {/* Direction switcher */}
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setDirection('fr-ja')}
              className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                direction === 'fr-ja'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              FR → JP
            </button>
            <button
              type="button"
              onClick={handleSwapDirection}
              aria-label="Inverser le sens du dictionnaire"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white hover:text-emerald-700 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-emerald-400"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDirection('ja-fr')}
              className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                direction === 'ja-fr'
                  ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              JP → FR
            </button>
          </div>
        </div>

        {/* Search input */}
        <form onSubmit={handleSubmit} className="mt-3.5 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                direction === 'fr-ja'
                  ? 'Chercher un mot français (ex. bibliothèque, manger, chat)…'
                  : 'Chercher en japonais ou rōmaji (ex. 食べる, ねこ, arigatou)…'
              }
              className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white py-2.5 pr-10 pl-10 font-jp text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-500 dark:focus:ring-emerald-900/40"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Effacer la recherche"
                className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={!query.trim() || onlineLoading}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 sm:text-sm dark:disabled:bg-slate-800 dark:disabled:text-slate-500 whitespace-nowrap shrink-0"
          >
            {onlineLoading ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            ) : (
              <Search className="h-4 w-4 shrink-0" />
            )}
            <span className="hidden sm:inline">Chercher</span>
          </button>
        </form>

        {/* Browse category filters when search is empty */}
        {!query.trim() && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {BROWSE_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setBrowseFilter(f.id)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  browseFilter === f.id
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Online Dictionary Result Card */}
      {query.trim().length >= 2 && (onlineLoading || onlineResult || onlineError) && (
        <section className="rounded-2xl border border-sky-200 bg-sky-50/40 p-4 sm:p-5 dark:border-sky-900/70 dark:bg-sky-950/25">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-sky-800 dark:text-sky-300">
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span>
                Dictionnaire en ligne ({effectiveDirection === 'fr-ja' ? 'Français → Japonais' : 'Japonais → Français'})
              </span>
            </span>
            {onlineLoading && (
              <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Recherche…</span>
              </span>
            )}
          </div>

          {onlineError && !onlineResult && !onlineLoading && (
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              {onlineError} Les résultats du dictionnaire hors ligne restent disponibles ci-dessous.
            </p>
          )}

          {onlineResult && (
            <div className="mt-3 rounded-xl border border-sky-200/80 bg-white p-4 dark:border-sky-800/70 dark:bg-slate-900">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {onlineResult.sourceText}
                    {onlineResult.sourceRomaji && (
                      <span className="ml-1.5 font-mono text-slate-400">
                        ({onlineResult.sourceRomaji})
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-jp text-xl font-bold leading-snug text-slate-900 sm:text-2xl dark:text-slate-100">
                    {onlineResult.translatedText}
                  </div>
                  {(onlineResult.reading || onlineResult.romaji) && (
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs sm:text-sm">
                      {onlineResult.reading &&
                        onlineResult.reading !== onlineResult.translatedText && (
                          <span className="font-jp font-medium text-emerald-700 dark:text-emerald-400">
                            {onlineResult.reading}
                          </span>
                        )}
                      {onlineResult.romaji && (
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {onlineResult.romaji}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Audio & Copy actions — centered row on mobile, stacked column on desktop */}
                <div className="flex w-full items-center justify-center gap-2 sm:w-auto sm:flex-col sm:items-stretch sm:justify-start sm:gap-1.5 sm:shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        onlineResult.direction === 'fr-ja'
                          ? onlineResult.translatedText
                          : onlineResult.sourceText,
                        'ja-JP',
                        {rate: 0.92},
                      )
                    }
                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500 whitespace-nowrap"
                    title="Écouter en japonais"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Écouter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        onlineResult.direction === 'fr-ja'
                          ? onlineResult.translatedText
                          : onlineResult.sourceText,
                        'ja-JP',
                        {rate: 0.62},
                      )
                    }
                    className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    title="Écoute lente"
                    aria-label="Écoute lente"
                  >
                    <Turtle className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy('online-main', onlineResult.translatedText)
                    }
                    className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap"
                  >
                    {copiedKey === 'online-main' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>Copié</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 shrink-0" />
                        <span>Copier</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Alternatives & dictionary senses */}
              {onlineResult.alternatives.length > 0 && (
                <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Autres traductions possibles :
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {onlineResult.alternatives.map((alt) => (
                      <button
                        key={alt}
                        type="button"
                        onClick={() =>
                          speakText(
                            alt,
                            onlineResult.direction === 'fr-ja'
                              ? 'ja-JP'
                              : 'fr-FR',
                            {rate: 0.92},
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-jp text-xs font-medium text-slate-700 hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <span>{alt}</span>
                        <Volume2 className="h-3 w-3 opacity-60" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {onlineResult.dictionaryGroups.length > 0 && (
                <div className="mt-3 space-y-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  {onlineResult.dictionaryGroups.map((grp) => (
                    <div key={grp.pos} className="text-xs">
                      <span className="font-semibold capitalize text-sky-700 dark:text-sky-400">
                        {grp.pos} :
                      </span>{' '}
                      <span className="font-jp text-slate-700 dark:text-slate-300">
                        {grp.terms.join(' · ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Local Dictionary Results */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
            {query.trim()
              ? `Résultats hors ligne (${localMatches.length})`
              : `Entrées du dictionnaire (${localMatches.length})`}
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            {nonGroupLists.length > 0 && localMatches.some((e) => !e.inUserLists) && (
              <label className="flex items-center gap-1.5">
                <span>Ajouter vers :</span>
                <select
                  value={targetListId}
                  onChange={(e) => setTargetListId(e.target.value)}
                  aria-label="Liste de destination pour les entrées hors ligne"
                  className="max-w-[190px] truncate rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {nonGroupLists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <span>
              {direction === 'fr-ja' ? 'Français → Japonais' : 'Japonais → Français'}
            </span>
          </div>
        </div>

        {localMatches.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            Aucune entrée locale ne correspond à « {query.trim()} ».
            {onlineResult
              ? ' Consultez le résultat du dictionnaire en ligne ci-dessus.'
              : ' Appuyez sur « Chercher » pour interroger le dictionnaire en ligne.'}
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {localMatches.map((entry: DictionarySearchItem) => {
              const isAdded = Boolean(addedKeys[entry.id]);
              return (
                <div
                  key={entry.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 transition-colors hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-emerald-700"
                >
                  <div className="min-w-0 flex-1">
                    {direction === 'fr-ja' ? (
                      <>
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {entry.translation}
                        </div>
                        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="font-jp text-base font-bold text-emerald-700 dark:text-emerald-400">
                            {entry.term}
                          </span>
                          {entry.reading && entry.reading !== entry.term && (
                            <span className="font-jp text-xs text-slate-600 dark:text-slate-300">
                              ({entry.reading})
                            </span>
                          )}
                          {entry.romaji && (
                            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                              {entry.romaji}
                            </span>
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="font-jp text-base font-bold text-slate-900 dark:text-slate-100">
                            {entry.term}
                          </span>
                          {entry.reading && entry.reading !== entry.term && (
                            <span className="font-jp text-xs text-emerald-700 dark:text-emerald-400">
                              ({entry.reading})
                            </span>
                          )}
                          {entry.romaji && (
                            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                              {entry.romaji}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                          {entry.translation}
                        </div>
                      </>
                    )}

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-medium text-slate-700 dark:bg-slate-700/70 dark:text-slate-300">
                        {entry.category}
                      </span>
                      {entry.inUserLists && (
                        <span className="truncate text-emerald-700 dark:text-emerald-400">
                          · {entry.sourceLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        speakText(entry.reading || entry.term, 'ja-JP', {
                          rate: 0.92,
                        })
                      }
                      aria-label={`Écouter ${entry.term}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:border-sky-300 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400 dark:hover:border-sky-500"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                    {!entry.inUserLists && targetListId && (
                      <button
                        type="button"
                        disabled={isAdded}
                        onClick={() =>
                          handleAddToList(
                            entry.id,
                            entry.term,
                            entry.translation,
                            entry.exampleSentence,
                            entry.exampleTranslation,
                          )
                        }
                        title={`Ajouter à ${selectedListName}`}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                      >
                        {isAdded ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>Ajouté</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3 w-3" />
                            <span>Liste</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
