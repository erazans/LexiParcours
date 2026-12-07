// Reliable 3-tier Japanese & multilingual audio engine + Web Speech STT + Web Audio UI feedback
import {japaneseToPronounceableRomaji} from './japaneseScript';

let audioCtx: AudioContext | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let activeUtteranceRef: SpeechSynthesisUtterance | null = null;
let cachedVoices: SpeechSynthesisVoice[] = [];
const audioBlobCache = new Map<string, string>();
let speakSequenceId = 0;
let activeNativeCallbacks: {
  seqId: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
} | null = null;

function ensureAndroidTtsListener(): void {
  if (typeof window === 'undefined') return;
  if (!window.__lexiAndroidTtsEvent) {
    window.__lexiAndroidTtsEvent = (event) => {
      const cb = activeNativeCallbacks;
      if (!cb || event.seqId !== cb.seqId || event.seqId !== speakSequenceId) {
        return;
      }
      if (event.type === 'start') {
        cb.onStart?.();
      } else if (event.type === 'end') {
        activeNativeCallbacks = null;
        cb.onEnd?.();
      } else if (event.type === 'error') {
        activeNativeCallbacks = null;
        cb.onError?.();
      }
    };
  }
}

function initVoices(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const load = () => {
    const list = window.speechSynthesis.getVoices();
    if (list.length > 0) {
      cachedVoices = list;
    }
  };
  load();
  if ('onvoiceschanged' in window.speechSynthesis) {
    window.speechSynthesis.onvoiceschanged = load;
  }
}

if (typeof window !== 'undefined') {
  initVoices();
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext})
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playFeedbackSound(
  kind: 'correct' | 'wrong' | 'complete' | 'tap',
  enabled: boolean,
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  const tone = (
    freq: number,
    startOffset: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine',
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(volume, now + startOffset + 0.015);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      now + startOffset + duration,
    );
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + duration + 0.02);
  };

  if (kind === 'correct') {
    tone(523.25, 0, 0.14, 0.12, 'triangle'); // C5
    tone(659.25, 0.08, 0.2, 0.12, 'triangle'); // E5
  } else if (kind === 'wrong') {
    tone(260, 0, 0.14, 0.1, 'sine');
    tone(210, 0.1, 0.18, 0.1, 'sine');
  } else if (kind === 'complete') {
    tone(523.25, 0, 0.14, 0.12, 'triangle');
    tone(659.25, 0.09, 0.14, 0.12, 'triangle');
    tone(783.99, 0.18, 0.16, 0.12, 'triangle');
    tone(1046.5, 0.28, 0.34, 0.13, 'triangle');
  } else if (kind === 'tap') {
    tone(440, 0, 0.05, 0.04, 'sine');
  }
}

export function isSpeechSynthesisSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.LexiAndroidTts) || 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  speakSequenceId += 1;
  activeNativeCallbacks = null;
  if (typeof window !== 'undefined' && window.LexiAndroidTts) {
    try {
      window.LexiAndroidTts.stop();
    } catch {
      // Ignore native TTS stop error
    }
  }
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // Ignore
    }
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
  activeUtteranceRef = null;
}

const SPEECH_VOICE_STORAGE_KEY = 'lexiparcours_jp_voice_pref_v1';

export type JapaneseVoicePreference = 'auto' | 'female' | 'male' | string;

export function getJapaneseVoicePreference(): JapaneseVoicePreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    return localStorage.getItem(SPEECH_VOICE_STORAGE_KEY) || 'auto';
  } catch {
    return 'auto';
  }
}

export function setJapaneseVoicePreference(pref: JapaneseVoicePreference): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SPEECH_VOICE_STORAGE_KEY, pref);
    window.dispatchEvent(
      new CustomEvent('lexiparcours:speech-voice-change', {detail: pref}),
    );
  } catch {
    // Ignore storage error
  }
}

export function getAvailableJapaneseVoices(): {
  id: string;
  name: string;
  lang: string;
}[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  const voices =
    cachedVoices.length > 0
      ? cachedVoices
      : window.speechSynthesis.getVoices();
  if (voices.length > 0) cachedVoices = voices;

  return voices
    .filter((v) => v.lang.toLowerCase().startsWith('ja'))
    .map((v) => ({
      id: v.voiceURI || v.name,
      name: v.name,
      lang: v.lang,
    }));
}

function findMatchingVoice(lang: string): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const voices =
    cachedVoices.length > 0
      ? cachedVoices
      : window.speechSynthesis.getVoices();
  if (voices.length > 0) cachedVoices = voices;

  const targetLower = lang.toLowerCase();
  const prefix = targetLower.split('-')[0];
  const isJa = prefix === 'ja';
  const voicePref = isJa ? getJapaneseVoicePreference() : 'auto';

  const jaVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ja'));
  if (isJa && jaVoices.length > 0) {
    if (
      voicePref !== 'auto' &&
      voicePref !== 'female' &&
      voicePref !== 'male'
    ) {
      const specific = jaVoices.find(
        (v) => v.voiceURI === voicePref || v.name === voicePref,
      );
      if (specific) return specific;
    }

    if (voicePref === 'male') {
      const maleVoice = jaVoices.find((v) =>
        /keita|ichiro|otoya|hattori|takumi|daichi|male|homme|masculin/i.test(
          v.name,
        ),
      );
      if (maleVoice) return maleVoice;
    }

    if (voicePref === 'female') {
      const femaleVoice = jaVoices.find((v) =>
        /nanami|haruka|kyoko|ayumi|o-ren|sayaka|mizuki|female|femme|google/i.test(
          v.name,
        ),
      );
      if (femaleVoice) return femaleVoice;
    }
  }

  // Prefer native/online high-quality voices matching exact BCP-47 tag
  const exact = voices.filter((v) => v.lang.toLowerCase() === targetLower);
  if (exact.length > 0) {
    const preferred =
      exact.find((v) =>
        /google|nanami|haruka|kyoko|ayumi|o-ren/i.test(v.name),
      ) ?? exact[0];
    return preferred;
  }

  const byPrefix = voices.find((v) =>
    v.lang.toLowerCase().startsWith(prefix),
  );
  return byPrefix ?? null;
}

function speakWithBrowserSynthesis(
  text: string,
  lang: string,
  rate: number,
  seqId: number,
  options?: {
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  },
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onError?.();
    return false;
  }

  const matchingVoice = findMatchingVoice(lang);
  const isJa = lang.toLowerCase().startsWith('ja');
  const voicePref = isJa ? getJapaneseVoicePreference() : 'auto';

  // If no Japanese voice is installed on the OS (very common on French Windows),
  // convert to pronounceable romaji so the default voice actually speaks it instead of staying silent!
  const spokenText =
    isJa && !matchingVoice ? japaneseToPronounceableRomaji(text) : text;
  const spokenLang = isJa && !matchingVoice ? 'fr-FR' : lang;

  const runSpeak = () => {
    if (seqId !== speakSequenceId) return;
    try {
      window.speechSynthesis.resume();
      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.lang = spokenLang;
      utterance.rate = Math.max(0.5, Math.min(1.4, rate));
      utterance.volume = 1;
      if (isJa) {
        if (voicePref === 'male') {
          const isAlreadyMaleNamed =
            matchingVoice &&
            /keita|ichiro|otoya|hattori|takumi|daichi|male/i.test(
              matchingVoice.name,
            );
          utterance.pitch = isAlreadyMaleNamed ? 0.96 : 0.78;
        } else if (voicePref === 'female') {
          utterance.pitch = 1.08;
        } else {
          utterance.pitch = 1.0;
        }
      }
      if (matchingVoice) {
        utterance.voice = matchingVoice;
      }

      // Strong module-level ref prevents Chrome GC bug that silently kills speech
      activeUtteranceRef = utterance;

      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        if (activeUtteranceRef === utterance) activeUtteranceRef = null;
        options?.onEnd?.();
      };

      utterance.onstart = () => {
        if (seqId === speakSequenceId) options?.onStart?.();
      };
      utterance.onend = done;
      utterance.onerror = () => {
        if (finished) return;
        finished = true;
        if (activeUtteranceRef === utterance) activeUtteranceRef = null;
        options?.onError?.();
      };

      window.speechSynthesis.speak(utterance);
    } catch {
      options?.onError?.();
    }
  };

  try {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
      // Short delay avoids Chrome's cancel()+speak() race condition that drops audio
      window.setTimeout(runSpeak, 40);
    } else {
      runSpeak();
    }
    return true;
  } catch {
    options?.onError?.();
    return false;
  }
}

async function fetchServerTtsUrl(
  text: string,
  lang: string,
): Promise<string | null> {
  const shortLang = lang.split('-')[0].toLowerCase();
  const key = `${shortLang}:${text}`;
  const existing = audioBlobCache.get(key);
  if (existing) return existing;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `/api/tts?text=${encodeURIComponent(text)}&lang=${encodeURIComponent(shortLang)}`,
      {signal: controller.signal},
    );
    if (!res.ok) return null;
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('audio/') && !contentType.includes('octet-stream')) {
      return null;
    }
    const blob = await res.blob();
    if (blob.size < 200) return null;
    const url = URL.createObjectURL(blob);
    audioBlobCache.set(key, url);
    return url;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Plays crisp native Japanese (or target-language) audio reliably across Windows, Android,
 * Linux, and sandboxed iframes:
 * 1. Android APK: native Android TextToSpeech + native MediaPlayer MP3 fallback (`window.LexiAndroidTts`).
 * 2. Web / Electron: cached `/api/tts` MP3 playback via HTML5 Audio (works even without OS Japanese voice packs).
 * 3. Fallback: native browser Web Speech API (`speechSynthesis`) with Chrome bug workarounds.
 * 4. Offline last-resort: phonetic Rōmaji reading so audio is never completely silent.
 */
const SPEECH_RATE_STORAGE_KEY = 'lexiparcours_speech_rate_mode_v1';

export function getGlobalSpeechRateMode(): 'normal' | 'slow' {
  if (typeof window === 'undefined') return 'normal';
  try {
    return localStorage.getItem(SPEECH_RATE_STORAGE_KEY) === 'slow' ? 'slow' : 'normal';
  } catch {
    return 'normal';
  }
}

export function setGlobalSpeechRateMode(mode: 'normal' | 'slow'): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SPEECH_RATE_STORAGE_KEY, mode);
    window.dispatchEvent(new CustomEvent('lexiparcours:speech-rate-change', {detail: mode}));
  } catch {
    // Ignore storage error
  }
}

export function speakText(
  text: string,
  lang: string,
  options?: {
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  },
): void {
  const cleanText = text.replace(/[〜~]/g, '').trim();
  if (!cleanText || typeof window === 'undefined') {
    options?.onError?.();
    return;
  }

  stopSpeaking();
  const mySeq = speakSequenceId;
  const globalMode = getGlobalSpeechRateMode();
  const baseRate = options?.rate ?? 0.95;
  const rate = globalMode === 'slow' ? Math.min(baseRate, 0.72) : baseRate;
  const isJa = lang.toLowerCase().startsWith('ja');
  const voicePref = isJa ? getJapaneseVoicePreference() : 'auto';

  // If the user explicitly chose a specific system voice or Masculine/Féminine and a native Japanese
  // Web Speech voice is installed on the device, prioritize Web Speech synthesis so the chosen voice/pitch is used.
  if (isJa && voicePref !== 'auto' && !window.LexiAndroidTts) {
    const matchedVoice = findMatchingVoice(lang);
    if (matchedVoice && matchedVoice.lang.toLowerCase().startsWith('ja')) {
      const ok = speakWithBrowserSynthesis(cleanText, lang, rate, mySeq, options);
      if (ok) return;
    }
  }

  // Android native bridge: avoids Android WebView's missing speechSynthesis & missing /api/tts route
  if (window.LexiAndroidTts) {
    ensureAndroidTtsListener();
    activeNativeCallbacks = {
      seqId: mySeq,
      onStart: options?.onStart,
      onEnd: options?.onEnd,
      onError: options?.onError,
    };
    const fallbackRomaji = isJa
      ? japaneseToPronounceableRomaji(cleanText)
      : cleanText;
    try {
      const started = window.LexiAndroidTts.speak(
        cleanText,
        lang,
        Math.max(0.5, Math.min(1.4, rate)),
        fallbackRomaji,
        mySeq,
      );
      if (started) {
        return;
      }
    } catch {
      // Fall through to web fallback
    }
    activeNativeCallbacks = null;
  }

  // Attempt cached / server MP3 audio first for rock-solid Japanese pronunciation
  const playViaServer = async () => {
    const blobUrl = await fetchServerTtsUrl(cleanText, lang);
    if (mySeq !== speakSequenceId) return;

    if (blobUrl) {
      try {
        const audio = new Audio(blobUrl);
        if (isJa && voicePref === 'male') {
          (
            audio as HTMLAudioElement & {
              preservesPitch?: boolean;
              mozPreservesPitch?: boolean;
              webkitPreservesPitch?: boolean;
            }
          ).preservesPitch = false;
          audio.playbackRate = Math.max(0.55, Math.min(1.15, rate * 0.86));
        } else {
          audio.playbackRate = Math.max(0.55, Math.min(1.3, rate));
        }
        activeAudioEl = audio;

        audio.onplay = () => {
          if (mySeq === speakSequenceId) options?.onStart?.();
        };
        audio.onended = () => {
          if (activeAudioEl === audio) activeAudioEl = null;
          if (mySeq === speakSequenceId) options?.onEnd?.();
        };
        audio.onerror = () => {
          if (activeAudioEl === audio) activeAudioEl = null;
          if (mySeq === speakSequenceId) {
            speakWithBrowserSynthesis(cleanText, lang, rate, mySeq, options);
          }
        };

        await audio.play();
        return;
      } catch {
        // Autoplay policy or decode error -> fall back cleanly to Web Speech
        activeAudioEl = null;
      }
    }

    if (mySeq === speakSequenceId) {
      speakWithBrowserSynthesis(cleanText, lang, rate, mySeq, options);
    }
  };

  void playViaServer();
}

export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: {error: string}) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: {transcript: string; confidence: number};
    };
  };
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function createSpeechRecognizer(
  lang: string,
): SpeechRecognitionLike | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = lang;
  rec.interimResults = true;
  rec.maxAlternatives = 3;
  rec.continuous = false;
  return rec;
}
