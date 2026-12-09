/**
 * Cross-platform text file export utility (CSV, JSON, etc.)
 * Works reliably across:
 * - Windows Electron (native Save dialog via IPC)
 * - Android APK / Capacitor WebView (native MediaStore Downloads / Share sheet via JS bridge)
 * - Web browsers & Windows WebView2 (DOM-attached anchor + delayed Blob URL revocation)
 */

export interface FileExportResult {
  ok: boolean;
  cancelled?: boolean;
  message: string;
}

/**
 * Converts an arbitrary list/document title into a clean, ASCII-safe filename
 * without losing accented characters (e.g. "Leçon 1 - Présentation" -> "lecon-1-presentation.csv").
 */
export function sanitizeExportFilename(
  baseName: string,
  extension: string,
  fallbackBase = 'lexiparcours-export',
): string {
  const cleanExt = extension.replace(/^\.+/, '').toLowerCase() || 'txt';
  const slug = baseName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  return `${slug || fallbackBase}.${cleanExt}`;
}

export async function exportTextFile(
  filename: string,
  content: string,
  mimeType: string,
): Promise<FileExportResult> {
  // 1. Windows Electron native Save dialog
  if (typeof window !== 'undefined' && window.lexiFiles?.saveTextFile) {
    try {
      const res = await window.lexiFiles.saveTextFile(
        filename,
        content,
        mimeType,
      );
      if (res?.cancelled) {
        return {ok: false, cancelled: true, message: 'Export annulé.'};
      }
      if (res?.ok) {
        return {
          ok: true,
          message: `Fichier « ${filename} » enregistré avec succès.`,
        };
      }
    } catch {
      // Fall through to browser download
    }
  }

  // 2. Android APK / Capacitor WebView native Downloads / Share bridge
  if (typeof window !== 'undefined' && window.LexiAndroidFiles?.saveTextFile) {
    try {
      const raw = window.LexiAndroidFiles.saveTextFile(
        filename,
        mimeType,
        content,
      );
      const parsed = JSON.parse(raw || '{}') as {
        ok?: boolean;
        location?: string;
        shared?: boolean;
        error?: string;
      };
      if (parsed.ok) {
        return {
          ok: true,
          message: parsed.shared
            ? `Fichier « ${filename} » prêt à être partagé ou enregistré.`
            : `Fichier enregistré dans ${parsed.location || `Téléchargements/${filename}`}.`,
        };
      }
      return {
        ok: false,
        message:
          parsed.error ||
          `Impossible d’enregistrer « ${filename} » sur l’appareil.`,
      };
    } catch {
      // Fall through to browser download
    }
  }

  // 3. Standard Web / PWA / WebView2 / Fallback download
  try {
    const blob = new Blob([content], {type: mimeType});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();

    window.setTimeout(() => {
      try {
        if (a.parentNode) a.parentNode.removeChild(a);
      } catch {
        // Ignore cleanup errors
      }
    }, 250);

    // Keep the object URL alive long enough for Firefox, Safari, Android Chrome, and WebView2
    window.setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore cleanup errors
      }
    }, 10_000);

    return {
      ok: true,
      message: `Fichier « ${filename} » téléchargé.`,
    };
  } catch {
    return {
      ok: false,
      message: `Impossible de télécharger « ${filename} » sur ce navigateur.`,
    };
  }
}
