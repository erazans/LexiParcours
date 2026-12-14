import React, {useCallback, useEffect, useRef, useState} from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import {
  Camera,
  Check,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  KeyRound,
  Link2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Unlink,
  X,
} from 'lucide-react';
import {CloudSyncState} from '../hooks/useCloudSync';
import {buildSyncQrPayload, parseSecretSyncKey} from '../utils/syncCrypto';

interface QrSyncPanelProps {
  cloudSync: CloudSyncState;
  onCreateNewSyncKey: () => Promise<string>;
  onConnectWithSyncKey: (rawKey: string) => Promise<boolean>;
  onDisconnectSync: () => void;
  onSyncNow: () => Promise<void>;
}

export const QrSyncPanel: React.FC<QrSyncPanelProps> = ({
  cloudSync,
  onCreateNewSyncKey,
  onConnectWithSyncKey,
  onDisconnectSync,
  onSyncNow,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [showPairingCard, setShowPairingCard] = useState(false);
  const [revealKeyText, setRevealKeyText] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  // Pairing / connecting state (when disconnected)
  const [showConnectForm, setShowConnectForm] = useState(false);
  const [manualKeyInput, setManualKeyInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);

  // Live QR camera scanner state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Render QR code locally whenever syncKey is active
  useEffect(() => {
    let active = true;
    if (!cloudSync.syncKey) {
      setQrDataUrl(null);
      return;
    }
    const payload = buildSyncQrPayload(cloudSync.syncKey);
    QRCode.toDataURL(payload, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [cloudSync.syncKey]);

  const mountedRef = useRef(true);
  const scanSessionRef = useRef(0);
  const decodingRef = useRef(false);

  const stopCameraScanner = useCallback(() => {
    scanSessionRef.current += 1;
    decodingRef.current = false;
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (mountedRef.current) {
      setScannerOpen(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCameraScanner();
    };
  }, [stopCameraScanner]);

  const handleDecodedQrText = useCallback(
    async (decodedText: string) => {
      if (decodingRef.current) return false;
      decodingRef.current = true;
      try {
        const parsed = parseSecretSyncKey(decodedText);
        if (!parsed) {
          if (mountedRef.current) {
            setLocalError(
              'Ce QR Code ne correspond pas à une clé de synchronisation LexiParcours.',
            );
          }
          return false;
        }
        stopCameraScanner();
        if (mountedRef.current) setLocalError(null);
        const ok = await onConnectWithSyncKey(parsed);
        if (ok && mountedRef.current) {
          setShowConnectForm(false);
          setManualKeyInput('');
          setLocalSuccess('Appareil associé avec succès. Synchronisation en cours…');
        }
        return ok;
      } finally {
        decodingRef.current = false;
      }
    },
    [onConnectWithSyncKey, stopCameraScanner],
  );

  const startCameraScanner = async () => {
    setScannerError(null);
    setLocalError(null);
    setLocalSuccess(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setScannerError(
        'Caméra non disponible ici. Utilisez « Scanner une image » ou collez la clé manuellement.',
      );
      return;
    }

    stopCameraScanner();
    const sessionId = ++scanSessionRef.current;
    setScannerOpen(true);

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {facingMode: {ideal: 'environment'}},
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      // If user closed the scanner or navigated away while getUserMedia was pending, release tracks immediately
      if (!mountedRef.current || scanSessionRef.current !== sessionId) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      if (!mountedRef.current || scanSessionRef.current !== sessionId) {
        stopCameraScanner();
        return;
      }

      scanTimerRef.current = window.setInterval(() => {
        if (decodingRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (
          !video ||
          !canvas ||
          video.readyState < 2 ||
          video.videoWidth === 0 ||
          video.videoHeight === 0
        ) {
          return;
        }
        const ctx = canvas.getContext('2d', {willReadFrequently: true});
        if (!ctx) return;

        // Downscale wide camera streams for smooth mobile scanning
        const maxDim = 640;
        const scale = Math.min(
          1,
          maxDim / Math.max(video.videoWidth, video.videoHeight),
        );
        const w = Math.max(1, Math.round(video.videoWidth * scale));
        const h = Math.max(1, Math.round(video.videoHeight * scale));
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(video, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const code = jsQR(imgData.data, w, h, {
          inversionAttempts: 'attemptBoth',
        });
        if (code && code.data) {
          void handleDecodedQrText(code.data);
        }
      }, 180);
    } catch {
      stopCameraScanner();
      if (mountedRef.current) {
        setScannerError(
          'Accès à la caméra refusé ou indisponible. Vous pouvez scanner une capture d’écran du QR Code ou coller la clé.',
        );
      }
    }
  };

  const handleScanImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLocalError(null);
    setScannerError(null);
    setLocalSuccess(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setLocalError('Impossible de lire cette image.');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const decoded = jsQR(imgData.data, w, h, {
          inversionAttempts: 'attemptBoth',
        });
        if (!decoded || !decoded.data) {
          setLocalError(
            'Aucun QR Code détecté dans cette image. Essayez une capture plus nette ou saisissez la clé.',
          );
          return;
        }
        void handleDecodedQrText(decoded.data);
      };
      img.onerror = () => {
        setLocalError('Format d’image non pris en charge.');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleCreateKey = async () => {
    setLocalError(null);
    setScannerError(null);
    await onCreateNewSyncKey();
    setShowPairingCard(true);
    setRevealKeyText(true);
    setLocalSuccess(
      'Clé secrète créée ! Scannez ce QR Code ou copiez la clé sur votre autre appareil.',
    );
  };

  const handleConnectManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setLocalSuccess(null);
    const ok = await onConnectWithSyncKey(manualKeyInput);
    if (ok) {
      setShowConnectForm(false);
      setManualKeyInput('');
      setLocalSuccess('Appareil associé ! Synchronisation en cours…');
    }
  };

  const handleCopyKey = async () => {
    if (!cloudSync.syncKey) return;
    try {
      await navigator.clipboard.writeText(cloudSync.syncKey);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 2200);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6 dark:border-emerald-900/70 dark:bg-slate-900">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Cloud className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Synchronisation Cloud chiffrée (PC ↔ Mobile)
            </h2>
            <p className="mt-0.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Synchronisez automatiquement en temps réel vos XP, séries, niveaux, listes, groupes, cartes mémo et maîtrises Kana/Kanji via une clé secrète et un QR Code — sans aucun compte Google.
            </p>
          </div>
        </div>

        {cloudSync.connected && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowPairingCard((prev) => !prev)}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <QrCode className="h-4 w-4 shrink-0" />
              <span>
                {showPairingCard
                  ? 'Masquer le QR Code'
                  : 'QR Code & Clé'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void onSyncNow()}
              disabled={cloudSync.status === 'syncing'}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80"
            >
              <RefreshCw
                className={`h-4 w-4 shrink-0 ${
                  cloudSync.status === 'syncing' ? 'animate-spin' : ''
                }`}
              />
              <span>Synchroniser</span>
            </button>
          </div>
        )}
      </div>

      {/* Disconnected State: Create Key OR Link Existing Device */}
      {!cloudSync.connected && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={cloudSync.connecting}
              onClick={() => void handleCreateKey()}
              className="flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4 shrink-0" />
              <span>Créer une nouvelle clé de synchro</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowConnectForm((prev) => !prev);
                setLocalError(null);
                setScannerError(null);
              }}
              className={`flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl border px-5 py-3 text-sm font-semibold transition-colors ${
                showConnectForm
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <QrCode className="h-4 w-4 shrink-0" />
              <span>Lier à un appareil existant</span>
            </button>
          </div>

          {showConnectForm && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Associer cet appareil
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Scannez le QR Code affiché sur votre autre appareil ou collez votre clé secrète.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!scannerOpen ? (
                    <button
                      type="button"
                      onClick={() => void startCameraScanner()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
                    >
                      <Camera className="h-4 w-4 shrink-0" />
                      <span>Scanner avec la caméra</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopCameraScanner}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap shrink-0 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                    >
                      <X className="h-4 w-4 shrink-0" />
                      <span>Fermer la caméra</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <ImageIcon className="h-4 w-4 shrink-0" />
                    <span>Scanner une image</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleScanImageFile}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Live Camera Preview */}
              {scannerOpen && (
                <div className="relative mx-auto max-w-xs overflow-hidden rounded-2xl border-2 border-emerald-500 bg-black">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="aspect-square w-full object-cover"
                  />
                  <canvas ref={canvasRef} className="hidden" />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-48 w-48 rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]" />
                  </div>
                  <div className="absolute right-0 bottom-2 left-0 text-center text-xs font-medium text-white drop-shadow">
                    Cadrez le QR Code LexiParcours
                  </div>
                </div>
              )}

              {scannerError && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                  {scannerError}
                </div>
              )}

              {/* Manual Key Entry */}
              <form
                onSubmit={(e) => void handleConnectManual(e)}
                className="flex flex-col gap-2.5 sm:flex-row"
              >
                <input
                  type="text"
                  value={manualKeyInput}
                  onChange={(e) => setManualKeyInput(e.target.value)}
                  placeholder="LEXI-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                  spellCheck={false}
                  autoCapitalize="characters"
                  className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={!manualKeyInput.trim() || cloudSync.connecting}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Link2 className="h-4 w-4 shrink-0" />
                  <span>Associer</span>
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Connected Status Bar */}
      {cloudSync.connected && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Coffre chiffré actif
                </div>
                <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  Clé : {cloudSync.shortKeyLabel}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {cloudSync.status === 'syncing'
                  ? 'Synchronisation en cours…'
                  : cloudSync.status === 'offline'
                    ? 'Hors ligne · reprise automatique au retour du réseau'
                    : cloudSync.lastSyncedAt
                      ? `Synchronisé à ${new Date(
                          cloudSync.lastSyncedAt,
                        ).toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`
                      : 'Synchronisation active'}
              </div>

              {confirmDisconnect ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onDisconnectSync();
                      setConfirmDisconnect(false);
                      setShowPairingCard(false);
                      setLocalSuccess(null);
                    }}
                    className="min-h-[36px] rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
                  >
                    Confirmer
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDisconnect(false)}
                    className="min-h-[36px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    Annuler
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDisconnect(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <Unlink className="h-3.5 w-3.5 shrink-0" />
                  <span>Dissocier</span>
                </button>
              )}
            </div>
          </div>

          {/* Expandable QR Code & Secret Key Card */}
          {showPairingCard && cloudSync.syncKey && (
            <div className="flex flex-col items-center gap-5 rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 sm:flex-row sm:items-start dark:border-emerald-900/60 dark:bg-emerald-950/20">
              {qrDataUrl && (
                <div className="shrink-0 rounded-2xl bg-white p-3 shadow-sm">
                  <img
                    src={qrDataUrl}
                    alt="QR Code de synchronisation LexiParcours"
                    className="h-44 w-44 block"
                  />
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
                <div>
                  <div className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    Connecter votre autre appareil (PC ou Android)
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Ouvrez <strong className="font-semibold text-slate-800 dark:text-slate-200">Paramètres → Lier à un appareil existant</strong> sur votre second appareil puis scannez ce QR Code ou collez la clé ci-dessous. Conservez cette clé en lieu sûr : elle chiffre vos données de bout en bout.
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900">
                  <code className="min-w-0 flex-1 overflow-x-auto font-mono text-xs font-semibold text-slate-900 select-all dark:text-emerald-300">
                    {revealKeyText
                      ? cloudSync.syncKey
                      : 'LEXI-••••-••••-••••-••••-••••-••••'}
                  </code>
                  <button
                    type="button"
                    onClick={() => setRevealKeyText((prev) => !prev)}
                    aria-label={
                      revealKeyText ? 'Masquer la clé' : 'Afficher la clé'
                    }
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    {revealKeyText ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyKey()}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    {copiedKey ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copiée</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copier</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {localSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
          {localSuccess}
        </div>
      )}

      {(localError || cloudSync.errorMessage) && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
          {localError || cloudSync.errorMessage}
        </div>
      )}
    </section>
  );
};
