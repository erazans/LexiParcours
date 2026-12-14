import React, {useRef, useState} from 'react';
import {
  ArrowLeftRight,
  Check,
  Clock,
  Copy,
  Languages,
  Loader2,
  Trash2,
  Turtle,
  Volume2,
  X,
} from 'lucide-react';
import {speakText} from '../utils/speech';
import {
  loadTranslationHistory,
  OnlineTranslationResult,
  saveTranslationHistory,
  translateFrenchJapanese,
  TranslationDirection,
  TranslationHistoryItem,
} from '../utils/translationService';

const FR_EXAMPLES = [
  'Bonjour, comment allez-vous ?',
  'Où se trouve la gare ?',
  'Je voudrais un café s’il vous plaît.',
  'J’apprends le japonais tous les jours.',
];

const JA_EXAMPLES = [
  '駅はどこですか？',
  '日本語を勉強しています。',
  'とても美味しかったです。',
  'これをください。',
];

export const TranslatorView: React.FC = () => {
  const [direction, setDirection] = useState<TranslationDirection>('fr-ja');
  const [sourceText, setSourceText] = useState('');
  const [result, setResult] = useState<OnlineTranslationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<TranslationHistoryItem[]>(() =>
    loadTranslationHistory(),
  );
  const requestIdRef = useRef(0);

  const handleTranslate = async (
    overrideText?: string,
    overrideDirection?: TranslationDirection,
  ) => {
    const textToTranslate = (overrideText ?? sourceText).trim();
    const dir = overrideDirection ?? direction;
    if (!textToTranslate) return;

    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    setCopied(false);

    try {
      const res = await translateFrenchJapanese(textToTranslate, dir);
      if (requestIdRef.current !== reqId) return;
      setResult(res);

      // Update local translation history
      const entry: TranslationHistoryItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sourceText: res.sourceText,
        translatedText: res.translatedText,
        direction: res.direction,
        reading: res.reading,
        romaji: res.romaji,
        createdAt: Date.now(),
      };
      setHistory((prev) => {
        const deduped = prev.filter(
          (item) =>
            !(
              item.sourceText === entry.sourceText &&
              item.direction === entry.direction
            ),
        );
        const next = [entry, ...deduped].slice(0, 20);
        saveTranslationHistory(next);
        return next;
      });
    } catch (err) {
      if (requestIdRef.current !== reqId) return;
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de traduire pour le moment.',
      );
    } finally {
      if (requestIdRef.current === reqId) {
        setLoading(false);
      }
    }
  };

  const handleSwapDirection = () => {
    const nextDir: TranslationDirection =
      direction === 'fr-ja' ? 'ja-fr' : 'fr-ja';
    setDirection(nextDir);
    if (result) {
      const swappedInput = result.translatedText;
      setSourceText(swappedInput);
      setResult(null);
      setError(null);
      void handleTranslate(swappedInput, nextDir);
    } else {
      requestIdRef.current += 1;
      setLoading(false);
      setError(null);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.translatedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleClearHistory = () => {
    setHistory([]);
    saveTranslationHistory([]);
  };

  const handleRemoveHistoryItem = (id: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveTranslationHistory(next);
      return next;
    });
  };

  const examples = direction === 'fr-ja' ? FR_EXAMPLES : JA_EXAMPLES;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
        {/* Header & Language Swap Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
              <Languages className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                Traducteur Français ↔ Japonais
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Traduisez n’importe quel mot ou phrase avec lecture et prononciation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <span className="min-w-[72px] rounded-lg bg-white px-3 py-1.5 text-center text-xs font-bold text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100">
              {direction === 'fr-ja' ? 'Français' : 'Japonais'}
            </span>
            <button
              type="button"
              onClick={handleSwapDirection}
              aria-label="Inverser les langues"
              title="Inverser Français ↔ Japonais"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-white hover:text-sky-700 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-sky-400"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
            <span className="min-w-[72px] rounded-lg bg-white px-3 py-1.5 text-center text-xs font-bold text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-slate-100">
              {direction === 'fr-ja' ? 'Japonais' : 'Français'}
            </span>
          </div>
        </div>

        {/* Input & Output Grid */}
        <div className="mt-4 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {/* Source Box */}
          <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-700 dark:bg-slate-800/40">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {direction === 'fr-ja' ? 'Texte en français' : 'Texte en japonais'}
              </span>
              <div className="flex items-center gap-1">
                {sourceText.trim() && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        speakText(
                          sourceText.trim(),
                          direction === 'fr-ja' ? 'fr-FR' : 'ja-JP',
                          {rate: 0.94},
                        )
                      }
                      aria-label="Écouter le texte source"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-sky-600 dark:text-slate-400 dark:hover:bg-slate-700"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        requestIdRef.current += 1;
                        setLoading(false);
                        setSourceText('');
                        setResult(null);
                        setError(null);
                      }}
                      aria-label="Effacer le texte"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            <textarea
              rows={4}
              maxLength={1000}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void handleTranslate();
                }
              }}
              placeholder={
                direction === 'fr-ja'
                  ? 'Écrivez un mot ou une phrase en français…'
                  : '日本語の単語や文章を入力してください…'
              }
              className="mt-2 w-full flex-1 resize-none rounded-lg border border-slate-200 bg-white p-3 font-jp text-base text-slate-900 placeholder:font-sans placeholder:text-sm placeholder:text-slate-400 focus:border-sky-600 focus:ring-2 focus:ring-sky-100 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500 dark:focus:ring-sky-900/40"
            />

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {sourceText.length} / 1000
              </span>
              <button
                type="button"
                disabled={!sourceText.trim() || loading}
                onClick={() => void handleTranslate()}
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-400 whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    <span>Traduction…</span>
                  </>
                ) : (
                  <>
                    <Languages className="h-4 w-4 shrink-0" />
                    <span>Traduire</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Target Result Box */}
          <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-700 dark:bg-slate-800/40">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {direction === 'fr-ja'
                  ? 'Traduction en japonais'
                  : 'Traduction en français'}
              </span>
              {result && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        result.translatedText,
                        result.direction === 'fr-ja' ? 'ja-JP' : 'fr-FR',
                        {rate: 0.92},
                      )
                    }
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    title="Écouter la traduction"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    <span>Écouter</span>
                  </button>
                  {result.direction === 'fr-ja' && (
                    <button
                      type="button"
                      onClick={() =>
                        speakText(result.translatedText, 'ja-JP', {rate: 0.62})
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sky-600 hover:border-sky-300 dark:border-slate-700 dark:bg-slate-900 dark:text-sky-400"
                      title="Écoute lente"
                      aria-label="Écoute lente"
                    >
                      <Turtle className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Copié</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copier</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="mt-2 flex min-h-[116px] flex-1 flex-col justify-between rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-900">
              {loading ? (
                <div className="flex flex-1 items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                  <span>Traduction en cours…</span>
                </div>
              ) : error ? (
                <div className="flex flex-1 items-center justify-center text-center text-sm text-rose-600 dark:text-rose-400">
                  {error}
                </div>
              ) : result ? (
                <div>
                  <div
                    className={`font-bold text-slate-900 dark:text-slate-100 ${
                      result.direction === 'fr-ja'
                        ? 'font-jp text-xl leading-relaxed sm:text-2xl'
                        : 'text-lg leading-relaxed sm:text-xl'
                    }`}
                  >
                    {result.translatedText}
                  </div>

                  {/* Reading & Romaji */}
                  {result.direction === 'fr-ja' &&
                    (result.reading || result.romaji) && (
                      <div className="mt-2.5 space-y-1 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                        {result.reading &&
                          result.reading !== result.translatedText && (
                            <div className="font-jp text-sm font-medium text-emerald-700 dark:text-emerald-400">
                              {result.reading}
                            </div>
                          )}
                        {result.romaji && (
                          <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                            {result.romaji}
                          </div>
                        )}
                      </div>
                    )}

                  {result.direction === 'ja-fr' && result.sourceRomaji && (
                    <div className="mt-2.5 border-t border-slate-100 pt-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <span>Lecture source : </span>
                      {result.reading && (
                        <span className="font-jp font-medium text-emerald-700 dark:text-emerald-400">
                          {result.reading}
                        </span>
                      )}
                      <span className="ml-1.5 font-mono">
                        ({result.sourceRomaji})
                      </span>
                    </div>
                  )}

                  {result.alternatives.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                      <span className="text-[11px] font-medium text-slate-400">
                        Variantes :
                      </span>
                      {result.alternatives.map((alt) => (
                        <span
                          key={alt}
                          className="rounded-md bg-slate-100 px-2 py-0.5 font-jp text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {alt}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-1 items-center justify-center text-center text-sm text-slate-400 dark:text-slate-500">
                  La traduction apparaîtra ici.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quick example phrases */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Exemples :
          </span>
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setSourceText(ex);
                void handleTranslate(ex, direction);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-jp text-xs text-slate-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-emerald-600"
            >
              {ex}
            </button>
          ))}
        </div>
      </section>

      {/* Recent Translation History */}
      {history.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
              <Clock className="h-4 w-4 text-slate-400" />
              <span>Traductions récentes</span>
            </div>
            <button
              type="button"
              onClick={handleClearHistory}
              className="text-xs font-medium text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
            >
              Effacer l’historique
            </button>
          </div>

          <div className="mt-3 space-y-2">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <button
                  type="button"
                  onClick={() => {
                    setDirection(item.direction);
                    setSourceText(item.sourceText);
                    setResult({
                      sourceText: item.sourceText,
                      translatedText: item.translatedText,
                      direction: item.direction,
                      reading: item.reading,
                      romaji: item.romaji,
                      alternatives: [],
                      dictionaryGroups: [],
                      provider: 'google',
                    });
                    setError(null);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                      {item.direction === 'fr-ja' ? 'FR → JP' : 'JP → FR'}
                    </span>
                    <span className="truncate font-jp">{item.sourceText}</span>
                  </div>
                  <div className="mt-0.5 truncate font-jp text-sm font-bold text-slate-900 dark:text-slate-100">
                    {item.translatedText}
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      speakText(
                        item.direction === 'fr-ja'
                          ? item.translatedText
                          : item.sourceText,
                        'ja-JP',
                        {rate: 0.92},
                      )
                    }
                    aria-label="Écouter en japonais"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-sky-600 hover:bg-white dark:text-sky-400 dark:hover:bg-slate-700"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveHistoryItem(item.id)}
                    aria-label="Supprimer de l’historique"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-rose-600 dark:hover:bg-slate-700 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
