import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Clock, Keyboard, Minus, Plus, X} from 'lucide-react';

interface ReminderTimePickerProps {
  id?: string;
  value: string;
  onChange: (nextTime: string) => void;
}

type PickerPhase = 'hours' | 'minutes';
type PickerMode = 'clock' | 'manual';

const DIAL_SIZE = 248;
const CENTER = DIAL_SIZE / 2;
const OUTER_RADIUS = 96;
const INNER_RADIUS = 62;

const OUTER_HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const INNER_HOURS = [0, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
const MINUTE_MARKS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function parseTime(raw: string): {hours: number; minutes: number} {
  const [hStr, mStr] = (raw || '19:00').split(':');
  const h = Number.parseInt(hStr ?? '19', 10);
  const m = Number.parseInt(mStr ?? '0', 10);
  return {
    hours: Number.isFinite(h) ? Math.max(0, Math.min(23, h)) : 19,
    minutes: Number.isFinite(m) ? Math.max(0, Math.min(59, m)) : 0,
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function polarToCartesian(angleDeg: number, radius: number): {x: number; y: number} {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: CENTER + radius * Math.cos(rad),
    y: CENTER + radius * Math.sin(rad),
  };
}

function isInnerHour(hour: number): boolean {
  return hour === 0 || hour >= 13;
}

export const ReminderTimePicker: React.FC<ReminderTimePickerProps> = ({
  id,
  value,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<PickerPhase>('hours');
  const [mode, setMode] = useState<PickerMode>('clock');
  const [draftHours, setDraftHours] = useState<number>(() => parseTime(value).hours);
  const [draftMinutes, setDraftMinutes] = useState<number>(() => parseTime(value).minutes);

  const dialRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);

  const formattedCurrent = (() => {
    const parsed = parseTime(value);
    return `${pad2(parsed.hours)}:${pad2(parsed.minutes)}`;
  })();

  const handleOpen = () => {
    const parsed = parseTime(value);
    setDraftHours(parsed.hours);
    setDraftMinutes(parsed.minutes);
    setPhase('hours');
    setMode('clock');
    setOpen(true);
  };

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  const handleConfirm = () => {
    onChange(`${pad2(draftHours)}:${pad2(draftMinutes)}`);
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleClose]);

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = dialRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);

      // Angle in degrees where 0° is 12 o'clock and increases clockwise
      let angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      if (angle < 0) angle += 360;

      if (phase === 'hours') {
        const sector = Math.round(angle / 30) % 12; // 0..11
        const innerThreshold = (rect.width / 2) * 0.64;
        const pickInner = dist < innerThreshold;
        const nextHour = pickInner
          ? sector === 0
            ? 0
            : sector + 12
          : sector === 0
            ? 12
            : sector;
        setDraftHours(nextHour);
      } else {
        const nextMinute = Math.round(angle / 6) % 60;
        setDraftMinutes(nextMinute);
      }
    },
    [phase],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    isDraggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on older WebViews
    }
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    e.preventDefault();
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    updateFromPointer(e.clientX, e.clientY);
    if (phase === 'hours') {
      window.setTimeout(() => setPhase('minutes'), 140);
    }
  };

  // Compute hand target coordinates
  const activeAngle =
    phase === 'hours'
      ? (draftHours % 12) * 30
      : draftMinutes * 6;
  const activeRadius =
    phase === 'hours' && isInnerHour(draftHours)
      ? INNER_RADIUS
      : OUTER_RADIUS;
  const handEnd = polarToCartesian(activeAngle, activeRadius);
  const isExactFiveMinute = phase === 'minutes' && draftMinutes % 5 === 0;

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={handleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="mt-1.5 flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 font-mono text-sm font-semibold tabular-nums text-slate-900 transition-colors hover:border-emerald-400 focus-visible:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/30 focus-visible:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-emerald-500"
      >
        <span>{formattedCurrent}</span>
        <Clock className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reminder-time-modal-title"
          onClick={handleClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[344px] max-h-[90dvh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-2">
              <h3
                id="reminder-time-modal-title"
                className="font-display text-base font-bold text-slate-900 dark:text-slate-100"
              >
                Heure du rappel
              </h3>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Fermer le sélecteur d'heure"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Digital HH : MM Display & Phase Switch */}
            <div className="mt-3 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('clock');
                  setPhase('hours');
                }}
                aria-pressed={phase === 'hours'}
                className={`flex min-h-[64px] min-w-[84px] items-center justify-center rounded-2xl border font-mono text-4xl font-bold tabular-nums transition-colors ${
                  phase === 'hours' && mode === 'clock'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600'
                }`}
              >
                {pad2(draftHours)}
              </button>

              <span
                aria-hidden="true"
                className="font-mono text-3xl font-bold text-slate-400 dark:text-slate-500"
              >
                :
              </span>

              <button
                type="button"
                onClick={() => {
                  setMode('clock');
                  setPhase('minutes');
                }}
                aria-pressed={phase === 'minutes'}
                className={`flex min-h-[64px] min-w-[84px] items-center justify-center rounded-2xl border font-mono text-4xl font-bold tabular-nums transition-colors ${
                  phase === 'minutes' && mode === 'clock'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600'
                }`}
              >
                {pad2(draftMinutes)}
              </button>
            </div>

            <div className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
              {mode === 'manual'
                ? 'Ajustez précisément les heures et minutes'
                : phase === 'hours'
                  ? 'Sélectionnez l’heure (cadran 24h)'
                  : 'Sélectionnez les minutes'}
            </div>

            {/* Analog 24h Clock Dial OR Manual Steppers */}
            {mode === 'clock' ? (
              <div className="mt-4 flex justify-center">
                <div
                  ref={dialRef}
                  role="slider"
                  aria-label={phase === 'hours' ? 'Heures' : 'Minutes'}
                  aria-valuemin={0}
                  aria-valuemax={phase === 'hours' ? 23 : 59}
                  aria-valuenow={phase === 'hours' ? draftHours : draftMinutes}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={() => {
                    isDraggingRef.current = false;
                  }}
                  className="relative h-[248px] w-[248px] touch-none select-none rounded-full border border-slate-200 bg-slate-100 dark:border-slate-700/80 dark:bg-slate-800"
                >
                  <svg
                    width={DIAL_SIZE}
                    height={DIAL_SIZE}
                    viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
                    className="pointer-events-none block h-full w-full"
                    aria-hidden="true"
                  >
                    {/* Clock Hand */}
                    <line
                      x1={CENTER}
                      y1={CENTER}
                      x2={handEnd.x}
                      y2={handEnd.y}
                      stroke="currentColor"
                      strokeWidth="2.5"
                      className="text-emerald-600 dark:text-emerald-400"
                    />
                    <circle
                      cx={CENTER}
                      cy={CENTER}
                      r="4.5"
                      fill="currentColor"
                      className="text-emerald-600 dark:text-emerald-400"
                    />
                    <circle
                      cx={handEnd.x}
                      cy={handEnd.y}
                      r="18"
                      fill="currentColor"
                      className="text-emerald-600 dark:text-emerald-500"
                    />
                    {phase === 'minutes' && !isExactFiveMinute && (
                      <circle
                        cx={handEnd.x}
                        cy={handEnd.y}
                        r="3"
                        fill="#ffffff"
                      />
                    )}

                    {/* Dial Numbers */}
                    {phase === 'hours' ? (
                      <>
                        {OUTER_HOURS.map((hour, idx) => {
                          const pos = polarToCartesian(idx * 30, OUTER_RADIUS);
                          const selected = draftHours === hour;
                          return (
                            <text
                              key={`outer-${hour}`}
                              x={pos.x}
                              y={pos.y}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill="currentColor"
                              className={`font-mono text-sm font-semibold tabular-nums ${
                                selected
                                  ? 'text-white'
                                  : 'text-slate-800 dark:text-slate-100'
                              }`}
                            >
                              {hour}
                            </text>
                          );
                        })}
                        {INNER_HOURS.map((hour, idx) => {
                          const pos = polarToCartesian(idx * 30, INNER_RADIUS);
                          const selected = draftHours === hour;
                          return (
                            <text
                              key={`inner-${hour}`}
                              x={pos.x}
                              y={pos.y}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill="currentColor"
                              className={`font-mono text-xs tabular-nums ${
                                selected
                                  ? 'font-semibold text-white'
                                  : 'font-medium text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {pad2(hour)}
                            </text>
                          );
                        })}
                      </>
                    ) : (
                      MINUTE_MARKS.map((minute, idx) => {
                        const pos = polarToCartesian(idx * 30, OUTER_RADIUS);
                        const selected = draftMinutes === minute;
                        return (
                          <text
                            key={`min-${minute}`}
                            x={pos.x}
                            y={pos.y}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="currentColor"
                            className={`font-mono text-sm font-semibold tabular-nums ${
                              selected
                                ? 'text-white'
                                : 'text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {pad2(minute)}
                          </text>
                        );
                      })
                    )}
                  </svg>
                </div>
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-2 gap-4 py-2">
                {/* Hours Stepper */}
                <div className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Heures
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraftHours((h) => (h + 1) % 24)}
                    aria-label="Augmenter l'heure"
                    className="flex h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={23}
                    value={draftHours}
                    onChange={(e) => {
                      const v = Number.parseInt(e.target.value, 10);
                      if (Number.isFinite(v)) {
                        setDraftHours(Math.max(0, Math.min(23, v)));
                      }
                    }}
                    aria-label="Saisir les heures"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white text-center font-mono text-xl font-bold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setDraftHours((h) => (h + 23) % 24)}
                    aria-label="Diminuer l'heure"
                    className="flex h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                </div>

                {/* Minutes Stepper */}
                <div className="flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Minutes
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraftMinutes((m) => (m + 1) % 60)}
                    aria-label="Augmenter les minutes"
                    className="flex h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={59}
                    value={draftMinutes}
                    onChange={(e) => {
                      const v = Number.parseInt(e.target.value, 10);
                      if (Number.isFinite(v)) {
                        setDraftMinutes(Math.max(0, Math.min(59, v)));
                      }
                    }}
                    aria-label="Saisir les minutes"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white text-center font-mono text-xl font-bold tabular-nums text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => setDraftMinutes((m) => (m + 59) % 60)}
                    aria-label="Diminuer les minutes"
                    className="flex h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Footer Controls */}
            <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() =>
                  setMode((prev) => (prev === 'clock' ? 'manual' : 'clock'))
                }
                aria-label={
                  mode === 'clock'
                    ? 'Passer en saisie manuelle'
                    : 'Revenir à l’horloge'
                }
                title={mode === 'clock' ? 'Saisie manuelle' : 'Horloge'}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                {mode === 'clock' ? (
                  <Keyboard className="h-4 w-4" />
                ) : (
                  <Clock className="h-4 w-4" />
                )}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="min-h-[44px] rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
                >
                  Définir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
