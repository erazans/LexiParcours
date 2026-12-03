import React, {useMemo} from 'react';
import {ReadingDisplayMode} from '../types/vocab';
import {
  annotateJapaneseSentence,
  containsKanji,
  japaneseToPronounceableRomaji,
} from '../utils/japaneseScript';

interface JapaneseTermDisplayProps {
  text: string;
  reading?: string;
  romaji?: string;
  mode: ReadingDisplayMode;
  sizeClass?: string;
  align?: 'left' | 'center';
}

/**
 * Displays a Japanese term respecting the user's reading preference:
 * - 'romaji-all': shows Rōmaji on all characters (Kana & Kanji)
 * - 'romaji-kanji': shows Rōmaji ONLY when `text` contains at least one Kanji
 * - 'furigana-kanji': shows Hiragana furigana above `text` ONLY when `text` contains at least one Kanji
 * - 'none': shows pure Japanese text without Rōmaji or furigana
 */
export const JapaneseTermDisplay: React.FC<JapaneseTermDisplayProps> = ({
  text,
  reading,
  romaji,
  mode,
  sizeClass = 'text-2xl sm:text-3xl',
  align = 'left',
}) => {
  const hasKanji = containsKanji(text);
  const showFurigana =
    mode === 'furigana-kanji' && hasKanji && Boolean(reading) && reading !== text;
  const showRomaji =
    Boolean(romaji) &&
    (mode === 'romaji-all' || (mode === 'romaji-kanji' && hasKanji));

  return (
    <div
      className={`inline-flex flex-col ${
        align === 'center' ? 'items-center text-center' : 'items-start text-left'
      }`}
    >
      {showFurigana ? (
        <ruby
          className={`font-jp font-bold text-slate-900 dark:text-slate-100 ${sizeClass}`}
        >
          {text}
          <rp>(</rp>
          <rt className="font-jp text-xs font-medium text-emerald-700 dark:text-emerald-400 select-none">
            {reading}
          </rt>
          <rp>)</rp>
        </ruby>
      ) : (
        <div
          className={`font-jp font-bold text-slate-900 dark:text-slate-100 ${sizeClass}`}
        >
          {text}
        </div>
      )}

      {showRomaji && (
        <div className="mt-1 font-mono text-xs font-medium text-slate-500 dark:text-slate-400">
          {romaji}
        </div>
      )}
    </div>
  );
};

interface JapaneseSentenceDisplayProps {
  sentence: string;
  mode: ReadingDisplayMode;
  extraMappings?: Record<string, string>;
  className?: string;
  align?: 'left' | 'center';
}

/**
 * Displays a full Japanese sentence with automatic per-Kanji furigana (<ruby>)
 * or rōmaji annotations according to the user's ReadingDisplayMode.
 */
export const JapaneseSentenceDisplay: React.FC<JapaneseSentenceDisplayProps> = ({
  sentence,
  mode,
  extraMappings,
  className = 'text-base leading-loose',
  align = 'left',
}) => {
  const segments = useMemo(
    () => annotateJapaneseSentence(sentence, extraMappings),
    [sentence, extraMappings],
  );

  const fullRomaji = useMemo(() => {
    if (mode !== 'romaji-all') return '';
    return japaneseToPronounceableRomaji(sentence);
  }, [sentence, mode]);

  return (
    <div
      className={`flex flex-col ${
        align === 'center' ? 'items-center text-center' : 'items-start text-left'
      }`}
    >
      <span
        className={`font-jp text-slate-900 dark:text-slate-100 ${className}`}
      >
        {segments.map((seg, idx) => {
          if (seg.hasKanji && mode === 'furigana-kanji' && seg.reading) {
            return (
              <ruby key={`${idx}-${seg.text}`} className="mx-[1px]">
                {seg.text}
                <rp>(</rp>
                <rt className="font-jp font-medium text-emerald-700 dark:text-emerald-400 select-none">
                  {seg.reading}
                </rt>
                <rp>)</rp>
              </ruby>
            );
          }
          if (seg.hasKanji && mode === 'romaji-kanji' && seg.romaji) {
            return (
              <ruby key={`${idx}-${seg.text}`} className="mx-[1px]">
                {seg.text}
                <rp>(</rp>
                <rt className="font-mono font-medium text-emerald-700 dark:text-emerald-400 select-none">
                  {seg.romaji}
                </rt>
                <rp>)</rp>
              </ruby>
            );
          }
          if (seg.hasKanji && mode === 'romaji-all' && seg.reading) {
            return (
              <ruby key={`${idx}-${seg.text}`} className="mx-[1px]">
                {seg.text}
                <rp>(</rp>
                <rt className="font-jp font-medium text-emerald-700 dark:text-emerald-400 select-none">
                  {seg.reading}
                </rt>
                <rp>)</rp>
              </ruby>
            );
          }
          return <React.Fragment key={`${idx}-${seg.text}`}>{seg.text}</React.Fragment>;
        })}
      </span>

      {mode === 'romaji-all' && fullRomaji && (
        <span className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
          {fullRomaji}
        </span>
      )}
    </div>
  );
};

interface VocabIllustrationProps {
  term: string;
  translation: string;
  category?: string;
  className?: string;
}

/**
 * Renders a thematic vector illustration card for Duolingo-style visual speaking and visual recognition exercises.
 */
export const VocabIllustration: React.FC<VocabIllustrationProps> = ({
  term,
  translation,
  category,
  className = 'h-28 w-28',
}) => {
  const key = `${term} ${translation} ${category ?? ''}`.toLowerCase();

  let bg =
    'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300';
  let svgContent: React.ReactNode = null;

  if (
    key.includes('eau') ||
    key.includes('水') ||
    key.includes('pluie') ||
    key.includes('雨')
  ) {
    bg =
      'bg-sky-50 border-sky-200 text-sky-600 dark:bg-sky-950/60 dark:border-sky-800 dark:text-sky-300';
    svgContent = (
      <svg viewBox="0 0 64 64" fill="none" className="h-[62%] w-[62%]">
        <path
          d="M32 10C32 10 16 28 16 40C16 48.8366 23.1634 56 32 56C40.8366 56 48 48.8366 48 40C48 28 32 10 32 10Z"
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M24 41C24 45.4 27.6 49 32 49"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    );
  } else if (
    key.includes('livre') ||
    key.includes('本') ||
    key.includes('étude') ||
    key.includes('japonais')
  ) {
    bg =
      'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-300';
    svgContent = (
      <svg viewBox="0 0 64 64" fill="none" className="h-[62%] w-[62%]">
        <path
          d="M12 18C12 15.7909 13.7909 14 16 14H28C30.2091 14 32 15.7909 32 18V50C32 50 28 47 22 47H16C13.7909 47 12 45.2091 12 43V18Z"
          fill="currentColor"
          fillOpacity="0.18"
          stroke="currentColor"
          strokeWidth="3.5"
        />
        <path
          d="M52 18C52 15.7909 50.2091 14 48 14H36C33.7909 14 32 15.7909 32 18V50C32 50 36 47 42 47H48C50.2091 47 52 45.2091 52 43V18Z"
          fill="currentColor"
          fillOpacity="0.28"
          stroke="currentColor"
          strokeWidth="3.5"
        />
      </svg>
    );
  } else if (
    key.includes('manger') ||
    key.includes('食') ||
    key.includes('délicieux') ||
    key.includes('boire') ||
    key.includes('飲')
  ) {
    bg =
      'bg-rose-50 border-rose-200 text-rose-600 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-300';
    svgContent = (
      <svg viewBox="0 0 64 64" fill="none" className="h-[62%] w-[62%]">
        <path
          d="M12 32H52C52 43.0457 43.0457 52 32 52C20.9543 52 12 43.0457 12 32Z"
          fill="currentColor"
          fillOpacity="0.2"
          stroke="currentColor"
          strokeWidth="3.5"
        />
        <path
          d="M16 20L48 14M16 25L48 21"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </svg>
    );
  } else if (
    key.includes('train') ||
    key.includes('gare') ||
    key.includes('電車') ||
    key.includes('駅') ||
    key.includes('billet')
  ) {
    bg =
      'bg-indigo-50 border-indigo-200 text-indigo-600 dark:bg-indigo-950/60 dark:border-indigo-800 dark:text-indigo-300';
    svgContent = (
      <svg viewBox="0 0 64 64" fill="none" className="h-[62%] w-[62%]">
        <rect
          x="16"
          y="12"
          width="32"
          height="36"
          rx="7"
          fill="currentColor"
          fillOpacity="0.18"
          stroke="currentColor"
          strokeWidth="3.5"
        />
        <rect x="21" y="18" width="22" height="11" rx="2.5" fill="currentColor" />
        <circle cx="24" cy="40" r="2.5" fill="currentColor" />
        <circle cx="40" cy="40" r="2.5" fill="currentColor" />
        <path
          d="M22 48L16 56M42 48L48 56"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
    );
  } else if (
    key.includes('montagne') ||
    key.includes('山') ||
    key.includes('grand') ||
    key.includes('fleur') ||
    key.includes('花')
  ) {
    bg =
      'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300';
    svgContent = (
      <svg viewBox="0 0 64 64" fill="none" className="h-[62%] w-[62%]">
        <path
          d="M10 50L26 20L36 36L44 26L54 50H10Z"
          fill="currentColor"
          fillOpacity="0.22"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <circle cx="48" cy="16" r="5" fill="#FBBF24" />
      </svg>
    );
  } else if (
    key.includes('bonjour') ||
    key.includes('aujourd') ||
    key.includes('demain') ||
    key.includes('temps') ||
    key.includes('heure')
  ) {
    bg =
      'bg-amber-50 border-amber-200 text-amber-600 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-300';
    svgContent = (
      <svg viewBox="0 0 64 64" fill="none" className="h-[62%] w-[62%]">
        <circle
          cx="32"
          cy="32"
          r="12"
          fill="currentColor"
          fillOpacity="0.24"
          stroke="currentColor"
          strokeWidth="3.5"
        />
        <path
          d="M32 10V15M32 49V54M10 32H15M49 32H54M16.5 16.5L20 20M44 44L47.5 47.5M47.5 16.5L44 20M20 44L16.5 47.5"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </svg>
    );
  } else {
    svgContent = (
      <svg viewBox="0 0 64 64" fill="none" className="h-[62%] w-[62%]">
        <rect
          x="12"
          y="14"
          width="40"
          height="36"
          rx="10"
          fill="currentColor"
          fillOpacity="0.2"
          stroke="currentColor"
          strokeWidth="3.5"
        />
        <path
          d="M24 28H40M24 36H34"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl border ${bg} ${className}`}
      aria-hidden="true"
    >
      {svgContent}
    </div>
  );
};
