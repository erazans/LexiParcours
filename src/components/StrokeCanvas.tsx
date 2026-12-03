import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Play,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import {CharacterItem} from '../types/vocab';

interface Point {
  x: number;
  y: number;
}

export interface StrokeEvaluation {
  passed: boolean;
  score: number;
  message: string;
  xpAwarded: number;
}

interface StrokeCanvasProps {
  item: CharacterItem;
  hideGuideInitially?: boolean;
  /** True once the single XP-bearing attempt for this character has been used */
  attemptUsed?: boolean;
  /** Optional saved evaluation from an earlier attempt */
  savedEvaluation?: StrokeEvaluation | null;
  onEvaluated?: (result: StrokeEvaluation, isFirstAttempt: boolean) => void;
  /** Optional inline "Continuer" button placed next to "Vérifier le tracé" (used in Défi Tracé) */
  onContinue?: () => void;
  canContinue?: boolean;
}

function getPathStartPoint(d: string): {x: number; y: number} | null {
  const m = d.match(/M\s*([0-9.]+)\s+([0-9.]+)/i);
  if (!m) return null;
  return {x: Number(m[1]), y: Number(m[2])};
}

export const StrokeCanvas: React.FC<StrokeCanvasProps> = ({
  item,
  hideGuideInitially = false,
  attemptUsed = false,
  savedEvaluation = null,
  onEvaluated,
  onContinue,
  canContinue = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [strokes, setStrokes] = useState<Point[][]>([]);
  const [activeStroke, setActiveStroke] = useState<Point[] | null>(null);
  const [showGuide, setShowGuide] = useState(!hideGuideInitially);
  const [animatingStep, setAnimatingStep] = useState<number | null>(null);
  const [localEvaluation, setLocalEvaluation] =
    useState<StrokeEvaluation | null>(null);
  const [firstAttemptConsumedLocally, setFirstAttemptConsumedLocally] =
    useState(false);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : false,
  );
  const animTimerRef = useRef<number | null>(null);

  // Observe <html> dark class changes so ink immediately inverts between light and dark mode
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () =>
      setIsDark(document.documentElement.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => obs.disconnect();
  }, []);

  const xpLocked = attemptUsed || firstAttemptConsumedLocally;
  const evaluation = localEvaluation ?? savedEvaluation;

  // Reset local drawing whenever character changes
  useEffect(() => {
    setStrokes([]);
    setActiveStroke(null);
    setLocalEvaluation(null);
    setFirstAttemptConsumedLocally(false);
    setShowGuide(!hideGuideInitially);
    setAnimatingStep(null);
    if (animTimerRef.current) {
      window.clearInterval(animTimerRef.current);
      animTimerRef.current = null;
    }
  }, [item.id, hideGuideInitially]);

  useEffect(() => {
    return () => {
      if (animTimerRef.current) {
        window.clearInterval(animTimerRef.current);
      }
    };
  }, []);

  // Render user ink strokes onto canvas (high-contrast inverted ink in dark mode)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const size = 280;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const inkColor = isDark ? '#F8FAFC' : '#0F172A';

    const drawPath = (pts: Point[]) => {
      if (pts.length === 0) return;
      ctx.beginPath();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 12;
      ctx.strokeStyle = inkColor;

      if (pts.length === 1) {
        ctx.fillStyle = inkColor;
        ctx.arc(pts[0].x, pts[0].y, 6, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = (pts[i].x + pts[i + 1].x) / 2;
        const midY = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    };

    strokes.forEach(drawPath);
    if (activeStroke) drawPath(activeStroke);
  }, [strokes, activeStroke, isDark]);

  const getRelativePoint = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = 280 / rect.width;
    const scaleY = 280 / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getRelativePoint(e);
    setActiveStroke([pt]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStroke) return;
    const pt = getRelativePoint(e);
    setActiveStroke((prev) => (prev ? [...prev, pt] : [pt]));
  };

  const handlePointerUp = () => {
    if (!activeStroke) return;
    setStrokes((prev) => [...prev, activeStroke]);
    setActiveStroke(null);
  };

  const handleClear = () => {
    setStrokes([]);
    setActiveStroke(null);
    setLocalEvaluation(null);
  };

  const handleUndo = () => {
    setStrokes((prev) => prev.slice(0, -1));
    setLocalEvaluation(null);
  };

  const handleAnimateStrokes = () => {
    if (!item.strokePaths || item.strokePaths.length === 0) return;
    setShowGuide(true);
    if (animTimerRef.current) {
      window.clearInterval(animTimerRef.current);
    }
    let step = 1;
    setAnimatingStep(1);
    animTimerRef.current = window.setInterval(() => {
      step += 1;
      if (step > item.strokePaths!.length) {
        if (animTimerRef.current) window.clearInterval(animTimerRef.current);
        animTimerRef.current = null;
        window.setTimeout(() => setAnimatingStep(null), 900);
      } else {
        setAnimatingStep(step);
      }
    }, 650);
  };

  const evaluateDrawing = useCallback(() => {
    if (strokes.length === 0) return;

    const size = 128;
    const refCanvas = document.createElement('canvas');
    refCanvas.width = size;
    refCanvas.height = size;
    const refCtx = refCanvas.getContext('2d');

    const userCanvas = document.createElement('canvas');
    userCanvas.width = size;
    userCanvas.height = size;
    const userCtx = userCanvas.getContext('2d');

    if (!refCtx || !userCtx) return;

    refCtx.textAlign = 'center';
    refCtx.textBaseline = 'middle';
    refCtx.font = '500 92px "Noto Sans JP", sans-serif';
    refCtx.lineWidth = 10;
    refCtx.strokeStyle = '#000';
    refCtx.fillStyle = '#000';
    refCtx.strokeText(item.char, size / 2, size / 2 + 4);
    refCtx.fillText(item.char, size / 2, size / 2 + 4);

    const scale = size / 280;
    userCtx.lineCap = 'round';
    userCtx.lineJoin = 'round';
    userCtx.lineWidth = 14;
    userCtx.strokeStyle = '#000';
    strokes.forEach((pts) => {
      if (pts.length === 0) return;
      userCtx.beginPath();
      userCtx.moveTo(pts[0].x * scale, pts[0].y * scale);
      for (let i = 1; i < pts.length; i++) {
        userCtx.lineTo(pts[i].x * scale, pts[i].y * scale);
      }
      userCtx.stroke();
    });

    const refData = refCtx.getImageData(0, 0, size, size).data;
    const userData = userCtx.getImageData(0, 0, size, size).data;

    let refPixels = 0;
    let userPixels = 0;
    let overlapPixels = 0;

    for (let i = 3; i < refData.length; i += 4) {
      const rOn = refData[i] > 40;
      const uOn = userData[i] > 40;
      if (rOn) refPixels++;
      if (uOn) userPixels++;
      if (rOn && uOn) overlapPixels++;
    }

    const coverage = refPixels > 0 ? overlapPixels / refPixels : 0;
    const precision = userPixels > 0 ? overlapPixels / userPixels : 0;
    const strokeDiff = Math.abs(strokes.length - item.strokes);
    const strokeBonus = strokeDiff === 0 ? 1 : strokeDiff === 1 ? 0.9 : 0.72;

    const rawScore = (coverage * 0.52 + precision * 0.48) * strokeBonus;
    const percent = Math.min(99, Math.max(12, Math.round(rawScore * 125)));
    const passed = percent >= 55 && coverage >= 0.34;

    const isFirstAttempt = !xpLocked;
    const xpAwarded = isFirstAttempt && passed ? 8 : 0;

    let message = '';
    if (passed) {
      message =
        strokeDiff === 0
          ? `Bravo ! Tracé précis et nombre de traits exact (${item.strokes}).`
          : `Tracé reconnu ! Pensez au nombre officiel de traits (${item.strokes}).`;
    } else if (coverage < 0.34) {
      message =
        'Votre tracé est incomplet. Vous pouvez effacer et recommencer librement.';
    } else {
      message =
        'Le tracé s’écarte du modèle. Effacez pour vous réentraîner au centre de la grille.';
    }

    const result: StrokeEvaluation = {
      passed,
      score: percent,
      message,
      xpAwarded,
    };

    setFirstAttemptConsumedLocally(true);
    setLocalEvaluation(result);
    setShowGuide(true);
    onEvaluated?.(result, isFirstAttempt);
  }, [strokes, item, xpLocked, onEvaluated]);

  const hasGuidedPaths = Boolean(
    item.strokePaths && item.strokePaths.length > 0,
  );

  return (
    <div className="flex flex-col items-center">
      {/* Calligraphy square */}
      <div className="relative h-[280px] w-[280px] overflow-hidden rounded-2xl border-2 border-slate-200 bg-white select-none dark:border-slate-700 dark:bg-slate-950">
        {/* Official Japanese calligraphy crosshairs */}
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <line
            x1="50"
            y1="0"
            x2="50"
            y2="100"
            stroke={isDark ? '#334155' : '#E2E8F0'}
            strokeWidth="0.6"
            strokeDasharray="2.5 2.5"
          />
          <line
            x1="0"
            y1="50"
            x2="100"
            y2="50"
            stroke={isDark ? '#334155' : '#E2E8F0'}
            strokeWidth="0.6"
            strokeDasharray="2.5 2.5"
          />
          <rect
            x="12"
            y="12"
            width="76"
            height="76"
            fill="none"
            stroke={isDark ? '#1E293B' : '#F1F5F9'}
            strokeWidth="0.6"
          />
        </svg>

        {/* Watermark character guide */}
        {showGuide && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center font-jp text-[188px] leading-none font-normal text-slate-200/80 select-none dark:text-slate-700/70"
          >
            {item.char}
          </div>
        )}

        {/* Vector stroke-order overlay */}
        {showGuide && hasGuidedPaths && (
          <svg
            viewBox="0 0 100 100"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {item.strokePaths!.map((d, idx) => {
              const stepNum = idx + 1;
              const isHighlighted =
                animatingStep !== null && stepNum <= animatingStep;
              const isActive = animatingStep === stepNum;
              const start = getPathStartPoint(d);

              return (
                <g key={stepNum}>
                  <path
                    d={d}
                    fill="none"
                    stroke={
                      isActive
                        ? '#10B981'
                        : isHighlighted
                          ? '#34D399'
                          : isDark
                            ? '#64748B'
                            : '#94A3B8'
                    }
                    strokeWidth={isActive ? '3.5' : '1.8'}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={animatingStep === null ? '2.5 2' : 'none'}
                    opacity={
                      animatingStep === null
                        ? 0.72
                        : isHighlighted
                          ? 0.95
                          : 0.18
                    }
                  />
                  {start && (
                    <g>
                      <circle
                        cx={start.x}
                        cy={start.y}
                        r="4.2"
                        fill={
                          isActive
                            ? '#059669'
                            : isDark
                              ? '#1E293B'
                              : '#FFFFFF'
                        }
                        stroke={
                          isActive
                            ? '#10B981'
                            : isDark
                              ? '#94A3B8'
                              : '#64748B'
                        }
                        strokeWidth="0.9"
                      />
                      <text
                        x={start.x}
                        y={start.y + 1.4}
                        textAnchor="middle"
                        fontSize="4.6"
                        fontWeight="700"
                        fill={
                          isActive
                            ? '#FFFFFF'
                            : isDark
                              ? '#E2E8F0'
                              : '#334155'
                        }
                      >
                        {stepNum}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        )}

        {/* Interactive Drawing Layer */}
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative z-10 h-full w-full touch-none cursor-crosshair"
        />
      </div>

      {/* Stroke count info */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
        <span>
          Traits tracés :{' '}
          <strong className="text-slate-900 dark:text-slate-100">
            {strokes.length}
          </strong>{' '}
          / {item.strokes}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {xpLocked
            ? 'XP déjà attribuée (entraînement libre)'
            : '1re tentative (+8 XP)'}
        </span>
      </div>

      {/* Clean single-line canvas toolbar (always available to erase & retry) */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        {hasGuidedPaths && (
          <button
            type="button"
            onClick={handleAnimateStrokes}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:text-emerald-700 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-600 dark:hover:text-emerald-300"
          >
            <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
            <span>Animer</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowGuide((g) => !g)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {showGuide ? (
            <>
              <EyeOff className="h-3.5 w-3.5 shrink-0" />
              <span>Masquer</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5 shrink-0" />
              <span>Modèle</span>
            </>
          )}
        </button>

        <button
          type="button"
          disabled={strokes.length === 0}
          onClick={handleUndo}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Undo2 className="h-3.5 w-3.5 shrink-0" />
          <span>Annuler</span>
        </button>

        <button
          type="button"
          disabled={strokes.length === 0}
          onClick={handleClear}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          <span>Effacer</span>
        </button>
      </div>

      {/* Validate button + optional adjacent Continuer button (for Défi Tracé) */}
      <div className="mt-3 flex w-full max-w-[340px] items-center justify-center gap-2.5">
        <button
          type="button"
          disabled={strokes.length === 0}
          onClick={evaluateDrawing}
          className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap shrink-0 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Vérifier le tracé</span>
        </button>

        {onContinue && (
          <button
            type="button"
            disabled={!canContinue}
            onClick={onContinue}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
          >
            <span>Continuer</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </button>
        )}
      </div>

      {/* Inline Feedback inside the main container */}
      {evaluation && (
        <div
          role="status"
          className={`mt-3 w-full max-w-[340px] rounded-xl border px-4 py-3 text-center text-xs leading-relaxed ${
            evaluation.passed
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
              : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
          }`}
        >
          <div className="font-mono text-sm font-bold tabular-nums">
            Score : {evaluation.score}%{' '}
            {evaluation.xpAwarded > 0
              ? '· +8 XP'
              : '· Entraînement (0 XP)'}
          </div>
          <div className="mt-0.5">{evaluation.message}</div>
        </div>
      )}
    </div>
  );
};
