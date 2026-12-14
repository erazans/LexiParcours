import * as pdfjsLib from 'pdfjs-dist';
import {containsJapaneseScript, kanaToRomaji} from './japaneseScript';

// Configure PDF.js worker for Vite bundling
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

interface RawPdfItem {
  str: string;
  x: number;
  y: number;
  width: number;
}

export interface ParsedPdfTableResult {
  /** Tabular semicolon-separated text ready for parseImportedVocabulary */
  formattedText: string;
  rowCount: number;
  pageCount: number;
}

const HEADER_PATTERNS =
  /^(fran[cç]ais|french|japonais|japanese|mot|mots|word|term|terme|traduction|translation|sens|meaning|kanji|hiragana|katakana|kana|romaji|rōmaji|lecture|reading|vocabulaire|liste|n°|#|page\s*\d*)$/i;

function isLikelyHeaderRow(cells: string[]): boolean {
  if (cells.length === 0) return true;
  const nonEmpty = cells.filter(Boolean);
  if (nonEmpty.length === 0) return true;
  const headerMatches = nonEmpty.filter((c) => HEADER_PATTERNS.test(c.trim()));
  if (headerMatches.length >= 2) return true;
  if (nonEmpty.length === 1 && /^\d+$/.test(nonEmpty[0])) return true;
  return false;
}

/**
 * Splits a Japanese cell like "水 (みず)" or "食べる（たべる）" into term and kana reading.
 */
function splitJapaneseAndParentheticalReading(raw: string): {
  term: string;
  reading?: string;
} {
  const m = raw.match(/^(.+?)\s*[（(]([\u3040-\u30FFー\s]+)[）)]$/);
  if (m) {
    return {term: m[1].trim(), reading: m[2].trim()};
  }
  return {term: raw.trim()};
}

function isPureKana(str: string): boolean {
  return /^[\u3040-\u30FFー\s・]+$/.test(str.trim());
}

function isPureRomajiToken(str: string): boolean {
  const clean = str.trim();
  if (!clean) return false;
  // Romaji typically has no French accents like é, è, ç, ê, à, œ and is 1-2 short lowercase words
  return /^[a-zāīūēō'\-\s]{1,28}$/i.test(clean) && !/[éèêàçôûùîïœ]/i.test(clean);
}

/**
 * Extracts table rows from a PDF file using spatial (x, y) coordinates.
 * Handles tables with [French | Japanese], [Japanese | French],
 * [French | Kanji | Kana | Romaji], etc.
 */
export async function extractVocabularyFromPdf(
  file: File,
): Promise<ParsedPdfTableResult> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({data: new Uint8Array(arrayBuffer)});
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  const formattedLines: string[] = [];

  try {
  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    const items: RawPdfItem[] = [];
    for (const raw of textContent.items) {
      if (!('str' in raw)) continue;
      const str = raw.str.replace(/\s+/g, ' ').trim();
      if (!str) continue;
      const transform = raw.transform as number[];
      items.push({
        str,
        x: transform[4],
        y: transform[5],
        width: typeof raw.width === 'number' ? raw.width : 0,
      });
    }

    if (items.length === 0) continue;

    // Group items into visual rows by Y coordinate (tolerance 5.5pt)
    const rows: RawPdfItem[][] = [];
    const sortedByY = [...items].sort((a, b) => b.y - a.y || a.x - b.x);

    for (const item of sortedByY) {
      const existingRow = rows.find(
        (r) => Math.abs(r[0].y - item.y) <= 5.5,
      );
      if (existingRow) {
        existingRow.push(item);
      } else {
        rows.push([item]);
      }
    }

    // For each row, sort left-to-right and split into columns whenever there is a visual horizontal gap
    for (const row of rows) {
      row.sort((a, b) => a.x - b.x);

      const cells: string[] = [];
      let currentCell = row[0].str;
      let prevRight = row[0].x + row[0].width;

      for (let i = 1; i < row.length; i++) {
        const it = row[i];
        const gap = it.x - prevRight;
        // Detect column boundary: gap > 12pt OR script switch between Latin and Japanese with gap > 4pt
        const prevHasJp = containsJapaneseScript(currentCell);
        const curHasJp = containsJapaneseScript(it.str);
        const isColumnSplit =
          gap > 12 || (gap > 4 && prevHasJp !== curHasJp);

        if (isColumnSplit) {
          cells.push(currentCell.trim());
          currentCell = it.str;
        } else {
          // Join within same cell
          const sep =
            prevHasJp && curHasJp ? '' : ' ';
          currentCell += sep + it.str;
        }
        prevRight = Math.max(prevRight, it.x + it.width);
      }
      if (currentCell.trim()) {
        cells.push(currentCell.trim());
      }

      // Clean leading index column like "1" or "1."
      const cleanedCells =
        cells.length >= 3 && /^\d+\.?$/.test(cells[0])
          ? cells.slice(1)
          : cells;

      if (cleanedCells.length < 2 || isLikelyHeaderRow(cleanedCells)) {
        continue;
      }

      // Smart column role detection (handles French-first OR Japanese-first tables!)
      const jpIndices: number[] = [];
      const latinIndices: number[] = [];

      cleanedCells.forEach((cell, idx) => {
        if (containsJapaneseScript(cell)) {
          jpIndices.push(idx);
        } else {
          latinIndices.push(idx);
        }
      });

      let term = '';
      let translation = '';
      let reading = '';
      let romaji = '';

      if (jpIndices.length > 0 && latinIndices.length > 0) {
        // Primary Japanese column (prefer Kanji/mixed over pure kana if 2 Japanese columns exist)
        const kanjiIdx = jpIndices.find((idx) => !isPureKana(cleanedCells[idx]));
        const primaryJpIdx = kanjiIdx ?? jpIndices[0];
        const splitJp = splitJapaneseAndParentheticalReading(
          cleanedCells[primaryJpIdx],
        );
        term = splitJp.term;
        if (splitJp.reading) reading = splitJp.reading;

        // Secondary Japanese column is usually kana reading (hiragana/katakana)
        const otherJpIdx = jpIndices.find((idx) => idx !== primaryJpIdx);
        if (otherJpIdx !== undefined && !reading) {
          reading = cleanedCells[otherJpIdx];
        }

        // Latin columns: distinguish French translation vs Romaji
        if (latinIndices.length === 1) {
          translation = cleanedCells[latinIndices[0]];
        } else {
          // If 2+ Latin columns (e.g. [Français, Kanji, Kana, Romaji] or [Kanji, Romaji, Français])
          // Prefer the column that matches kanaToRomaji or looks like romaji as romaji, and the other as French
          const refRomaji = reading
            ? kanaToRomaji(reading).toLowerCase()
            : isPureKana(term)
              ? kanaToRomaji(term).toLowerCase()
              : '';

          let romajiIdx: number | undefined;
          if (refRomaji) {
            romajiIdx = latinIndices.find(
              (idx) =>
                cleanedCells[idx].toLowerCase().replace(/[^a-z]/g, '') ===
                refRomaji.replace(/[^a-z]/g, ''),
            );
          }
          if (romajiIdx === undefined) {
            // If Japanese is on the right (French | Japanese | Romaji), last latin after JP is romaji
            const afterJp = latinIndices.find(
              (idx) => idx > primaryJpIdx && isPureRomajiToken(cleanedCells[idx]),
            );
            romajiIdx = afterJp;
          }

          if (romajiIdx !== undefined) {
            romaji = cleanedCells[romajiIdx];
            const frIdx = latinIndices.find((idx) => idx !== romajiIdx);
            translation = frIdx !== undefined ? cleanedCells[frIdx] : '';
          } else {
            translation = cleanedCells[latinIndices[0]];
            if (latinIndices[1] !== undefined) {
              romaji = cleanedCells[latinIndices[1]];
            }
          }
        }
      } else {
        // Fallback: 2 columns without Japanese script detected
        term = cleanedCells[0];
        translation = cleanedCells[1];
      }

      if (term && translation) {
        if (!reading && isPureKana(term)) {
          reading = term;
        }
        if (!romaji && reading) {
          romaji = kanaToRomaji(reading);
        }
        const parts = [term, translation, reading, romaji].map((s) =>
          s.replace(/;/g, ',').trim(),
        );
        // Trim trailing empty columns
        while (parts.length > 2 && !parts[parts.length - 1]) {
          parts.pop();
        }
        formattedLines.push(parts.join(' ; '));
      }
    }
  }

  } finally {
    try {
      await pdf.cleanup();
    } catch {
      // Ignore cleanup errors
    }
    try {
      await loadingTask.destroy();
    } catch {
      // Ignore destroy errors
    }
  }

  return {
    formattedText: formattedLines.join('\n'),
    rowCount: formattedLines.length,
    pageCount,
  };
}
