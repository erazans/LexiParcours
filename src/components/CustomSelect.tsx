import React, {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {Check, ChevronDown, X} from 'lucide-react';

export interface CustomSelectOption {
  value: string;
  label: string;
}

export interface CustomSelectGroup {
  label?: string;
  options: CustomSelectOption[];
}

interface CustomSelectProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  onChange: (value: string) => void;
  options?: CustomSelectOption[];
  groups?: CustomSelectGroup[];
  placeholder?: string;
  className?: string;
}

interface PopoverRect {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  id,
  ariaLabel,
  value,
  onChange,
  options,
  groups,
  placeholder = 'Sélectionner…',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  const [popoverRect, setPopoverRect] = useState<PopoverRect | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const normalizedGroups: CustomSelectGroup[] = useMemo(() => {
    if (groups && groups.length > 0) {
      return groups.filter((g) => g.options.length > 0);
    }
    if (options && options.length > 0) {
      return [{options}];
    }
    return [];
  }, [groups, options]);

  const selectedOption = useMemo(() => {
    for (const group of normalizedGroups) {
      const found = group.options.find((opt) => opt.value === value);
      if (found) return found;
    }
    return null;
  }, [normalizedGroups, value]);

  const updatePopoverPosition = () => {
    const mobile = window.innerWidth < 640;
    setIsMobileViewport(mobile);
    if (mobile || !triggerRef.current) {
      setPopoverRect(null);
      return;
    }
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const viewportW = window.innerWidth;
    const spaceBelow = viewportH - rect.bottom - 16;
    const spaceAbove = rect.top - 16;
    const desiredMaxH = 340;
    const openUpward = spaceBelow < 200 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      140,
      Math.min(desiredMaxH, openUpward ? spaceAbove : spaceBelow),
    );
    const width = Math.min(Math.max(rect.width, 240), viewportW - 24);
    const left = Math.max(12, Math.min(rect.left, viewportW - width - 12));
    const top = openUpward
      ? Math.max(12, rect.top - maxHeight - 6)
      : rect.bottom + 6;
    setPopoverRect({top, left, width, maxHeight});
  };

  useEffect(() => {
    if (!open) return;
    updatePopoverPosition();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleResizeOrScroll = (e: Event) => {
      if (listRef.current && e.target instanceof Node && listRef.current.contains(e.target)) {
        return;
      }
      updatePopoverPosition();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResizeOrScroll);
    window.addEventListener('scroll', handleResizeOrScroll, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResizeOrScroll);
      window.removeEventListener('scroll', handleResizeOrScroll, true);
    };
  }, [open]);

  // Auto-scroll selected item into view when menu opens
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      const activeEl = listRef.current?.querySelector<HTMLElement>(
        '[data-selected="true"]',
      );
      activeEl?.scrollIntoView({block: 'nearest'});
    }, 10);
    return () => window.clearTimeout(timer);
  }, [open]);

  const handleSelect = (nextValue: string) => {
    setOpen(false);
    if (nextValue !== value) {
      onChange(nextValue);
    }
  };

  const renderOptionsList = () => (
    <div
      ref={listRef}
      role="listbox"
      aria-label={ariaLabel}
      className="overflow-y-auto overscroll-contain p-1.5"
      style={
        !isMobileViewport && popoverRect
          ? {maxHeight: `${popoverRect.maxHeight}px`}
          : undefined
      }
    >
      {normalizedGroups.map((group, gIdx) => (
        <div key={group.label || `group-${gIdx}`} className={gIdx > 0 ? 'mt-2 pt-2 border-t border-slate-100 dark:border-slate-800' : ''}>
          {group.label && (
            <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {group.label}
            </div>
          )}
          <div className="space-y-0.5">
            {group.options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-selected={isSelected ? 'true' : 'false'}
                  onClick={() => handleSelect(opt.value)}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                    isSelected
                      ? 'bg-emerald-50 font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="min-w-0 flex-1 break-words leading-snug">
                    {opt.label}
                  </span>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-left text-sm font-semibold text-slate-800 transition-colors hover:border-slate-300 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600 dark:focus:border-emerald-500 dark:focus:bg-slate-800 ${className}`}
      >
        <span className="min-w-0 flex-1 truncate">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 dark:text-slate-400 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          isMobileViewport ? (
            <div
              className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-[2px] sm:items-center"
              onClick={() => setOpen(false)}
            >
              <div
                className="flex max-h-[75vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                  <span className="truncate font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {ariaLabel || 'Choisir une option'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Fermer le menu"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {renderOptionsList()}
              </div>
            </div>
          ) : (
            <div
              className="fixed inset-0 z-[100]"
              onClick={() => setOpen(false)}
            >
              {popoverRect && (
                <div
                  className="fixed overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  style={{
                    top: `${popoverRect.top}px`,
                    left: `${popoverRect.left}px`,
                    width: `${popoverRect.width}px`,
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {renderOptionsList()}
                </div>
              )}
            </div>
          ),
          document.body,
        )}
    </>
  );
};
