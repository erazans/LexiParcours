import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  ClipboardCheck,
  Clock,
  Search,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {GRAMMAR_LESSONS} from '../data/grammarLessons';
import {
  HIRAGANA_LIST,
  KANJI_N5_LIST,
  KATAKANA_LIST,
} from '../data/japaneseCurriculum';
import {VocabList} from '../types/vocab';
import {normalizeText} from '../utils/exerciseEngine';
import {getSpeakableTextForCharacter} from '../utils/japaneseScript';
import {speakText} from '../utils/speech';

const SEARCH_HISTORY_KEY = 'lexiparcours_search_history_v1';
const MAX_SEARCH_HISTORY = 5;

function loadSearchHistory(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_SEARCH_HISTORY);
  } catch {
    return [];
  }
}

function saveSearchHistory(items: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SEARCH_HISTORY_KEY,
      JSON.stringify(items.slice(0, MAX_SEARCH_HISTORY)),
    );
  } catch {
    // ignore storage errors
  }
}

interface GlobalSearchModalProps {
  open: boolean;
  allDecks: VocabList[];
  onClose: () => void;
  onJumpToVocabList: (listId: string) => void;
  onJumpToGrammarLesson: (lessonNumber: number) => void;
  onJumpToWorkbookLesson: (lessonNumber: number) => void;
  onJumpToKanaKanji: () => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  allDecks,
  onClose,
  onJumpToVocabList,
  onJumpToGrammarLesson,
  onJumpToWorkbookLesson,
  onJumpToKanaKanji,
}) => {
  const [query, setQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    loadSearchHistory(),
  );
  const [showHistory, setShowHistory] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const recordRecentSearch = useCallback((rawTerm: string) => {
    const trimmed = rawTerm.trim();
    if (!trimmed) return;
    setRecentSearches((prev) => {
      const next = [
        trimmed,
        ...prev.filter((x) => x.toLowerCase() !== trimmed.toLowerCase()),
      ].slice(0, MAX_SEARCH_HISTORY);
      saveSearchHistory(next);
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    saveSearchHistory([]);
  }, []);

  useEffect(() => {
    if (open) {
      setRecentSearches(loadSearchHistory());
      setShowHistory(false);
      const id = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
    setQuery('');
    setShowHistory(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const standardDecks = useMemo(
    () => allDecks.filter((d) => !d.isGroup),
    [allDecks],
  );

  const allCharacters = useMemo(
    () => [...HIRAGANA_LIST, ...KATAKANA_LIST, ...KANJI_N5_LIST],
    [],
  );

  const results = useMemo(() => {
    const q = normalizeText(query);
    if (!q) {
      return {vocab: [], grammar: [], chars: []};
    }

    // 1. Vocabulary matches
    const vocabMatches: Array<{
      listId: string;
      listName: string;
      wordId: string;
      term: string;
      reading?: string;
      romaji?: string;
      translation: string;
    }> = [];

    for (const list of standardDecks) {
      for (const w of list.words) {
        const hay = normalizeText(
          `${w.term} ${w.reading ?? ''} ${w.romaji ?? ''} ${w.translation}`,
        );
        if (hay.includes(q)) {
          vocabMatches.push({
            listId: list.id,
            listName: list.name,
            wordId: w.id,
            term: w.term,
            reading: w.reading,
            romaji: w.romaji,
            translation: w.translation,
          });
          if (vocabMatches.length >= 12) break;
        }
      }
      if (vocabMatches.length >= 12) break;
    }

    // 2. Grammar matches
    const grammarMatches: Array<{
      lessonNumber: number;
      lessonTitle: string;
      pointFormula: string;
      pointSummary?: string;
    }> = [];

    for (const lesson of GRAMMAR_LESSONS) {
      for (const pt of lesson.points) {
        const hay = normalizeText(
          `${lesson.title} ${lesson.subtitle} ${pt.formula} ${pt.summary ?? ''} ${(pt.notes ?? []).join(' ')}`,
        );
        if (hay.includes(q)) {
          grammarMatches.push({
            lessonNumber: lesson.number,
            lessonTitle: `Leçon ${lesson.number} — ${lesson.subtitle}`,
            pointFormula: pt.formula,
            pointSummary: pt.summary,
          });
          if (grammarMatches.length >= 8) break;
        }
      }
      if (grammarMatches.length >= 8) break;
    }

    // 3. Kana / Kanji matches
    const charMatches = allCharacters
      .filter((c) => {
        const hay = normalizeText(
          `${c.char} ${c.romaji} ${c.meaning ?? ''} ${c.onyomi ?? ''} ${c.kunyomi ?? ''}`,
        );
        return hay.includes(q);
      })
      .slice(0, 8);

    return {
      vocab: vocabMatches,
      grammar: grammarMatches,
      chars: charMatches,
    };
  }, [query, standardDecks, allCharacters]);

  if (!open) return null;

  const totalCount =
    results.vocab.length + results.grammar.length + results.chars.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-3 pt-14 backdrop-blur-xs sm:p-6 sm:pt-20"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Recherche transversale"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Top search bar */}
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <Search className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) {
                recordRecentSearch(query);
              }
            }}
            placeholder="Rechercher un mot (français, rōmaji, kana, kanji) ou un point de grammaire…"
            className="min-w-0 flex-1 bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-base dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              Effacer
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowHistory((prev) => !prev)}
            title="Historique des 5 dernières recherches"
            aria-label="Historique des dernières recherches"
            aria-expanded={showHistory}
            className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              showHistory
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                : 'border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Clock className="h-4 w-4" />
            {recentSearches.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                {recentSearches.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la recherche"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Collapsible Recent Searches Panel (via the clock icon) */}
        {showHistory && (
          <div className="border-b border-slate-200 bg-slate-50/90 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>5 dernières recherches</span>
              </div>
              {recentSearches.length > 0 && (
                <button
                  type="button"
                  onClick={clearRecentSearches}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Vider l’historique</span>
                </button>
              )}
            </div>
            {recentSearches.length === 0 ? (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Aucune recherche récente enregistrée.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      setShowHistory(false);
                      inputRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
                  >
                    <Clock className="h-3 w-3 text-slate-400" />
                    <span className="font-jp">{term}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Results body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {!query.trim() ? (
            <div className="py-8 text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Recherche instantanée dans toute l’application
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Exemples : « watashi », « médecin », « から », « particule も », « 食べる »…
              </p>
            </div>
          ) : totalCount === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Aucun résultat trouvé pour « {query} ».
            </div>
          ) : (
            <>
              {/* Vocabulary Section */}
              {results.vocab.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    <BookMarked className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Vocabulaire ({results.vocab.length})</span>
                  </div>
                  <div className="space-y-2">
                    {results.vocab.map((item) => (
                      <div
                        key={`${item.listId}-${item.wordId}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <span className="font-jp text-base font-bold text-slate-900 dark:text-slate-100">
                              {item.term}
                            </span>
                            {item.reading && item.reading !== item.term && (
                              <span className="font-jp text-xs text-slate-500 dark:text-slate-400">
                                ({item.reading})
                              </span>
                            )}
                            {item.romaji && (
                              <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400">
                                {item.romaji}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-sm font-medium text-slate-700 dark:text-slate-200">
                            {item.translation}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {item.listName}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              recordRecentSearch(query);
                              speakText(item.reading || item.term, 'ja-JP', {
                                rate: 0.92,
                              });
                            }}
                            aria-label={`Écouter ${item.term}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              recordRecentSearch(query);
                              onJumpToVocabList(item.listId);
                              onClose();
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                          >
                            <span>Parcours</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Grammar Section */}
              {results.grammar.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    <BookOpen className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Grammaire ({results.grammar.length})</span>
                  </div>
                  <div className="space-y-2">
                    {results.grammar.map((g, idx) => (
                      <div
                        key={`gram-${g.lessonNumber}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                            {g.pointFormula}
                          </div>
                          {g.pointSummary && (
                            <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                              {g.pointSummary}
                            </div>
                          )}
                          <div className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                            {g.lessonTitle}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              recordRecentSearch(query);
                              onJumpToGrammarLesson(g.lessonNumber);
                              onClose();
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <span>Cours L{g.lessonNumber}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              recordRecentSearch(query);
                              onJumpToWorkbookLesson(g.lessonNumber);
                              onClose();
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5" />
                            <span>Exos L{g.lessonNumber}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Kana & Kanji Section */}
              {results.chars.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    <span className="font-jp text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      あ
                    </span>
                    <span>Kana & Kanji ({results.chars.length})</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {results.chars.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-jp text-2xl font-bold text-slate-900 dark:text-slate-100">
                            {c.char}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-slate-800 dark:text-slate-200">
                              {c.category === 'kanji'
                                ? `${c.meaning} (${c.romaji})`
                                : c.romaji}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {c.group} · {c.strokes} traits
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              recordRecentSearch(query);
                              speakText(
                                getSpeakableTextForCharacter(c),
                                'ja-JP',
                                {rate: 0.88, literalKana: c.category !== 'kanji'},
                              );
                            }}
                            aria-label={`Écouter ${c.char}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              recordRecentSearch(query);
                              onJumpToKanaKanji();
                              onClose();
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <span>Tracé</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
