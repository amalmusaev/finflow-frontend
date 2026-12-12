import { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronDown, Check, RotateCcw } from 'lucide-react';
import { cn } from '../../lib/utils';

export type DatePresetKey =
  | 'this_month'
  | 'prev_month'
  | 'last_7_days'
  | 'last_30_days'
  | 'last_90_days'
  | 'this_year'
  | 'all_time'
  | 'custom';

export interface DateRange {
  startDate: string; // YYYY-MM-DD or ''
  endDate: string;   // YYYY-MM-DD or ''
  preset: DatePresetKey;
  label: string;
}

interface DateRangePickerProps {
  range: DateRange;
  onChange: (newRange: DateRange) => void;
  className?: string;
}

export function computePresetRange(preset: DatePresetKey): { startDate: string; endDate: string; label: string } {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  const pad = (n: number) => String(n).padStart(2, '0');
  const formatYMD = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  switch (preset) {
    case 'this_month': {
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      return {
        startDate: formatYMD(firstDay),
        endDate: formatYMD(lastDay),
        label: 'Этот месяц',
      };
    }
    case 'prev_month': {
      const firstDay = new Date(year, month - 1, 1);
      const lastDay = new Date(year, month, 0);
      return {
        startDate: formatYMD(firstDay),
        endDate: formatYMD(lastDay),
        label: 'Прошлый месяц',
      };
    }
    case 'last_7_days': {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      return {
        startDate: formatYMD(start),
        endDate: formatYMD(now),
        label: '7 дней',
      };
    }
    case 'last_30_days': {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      return {
        startDate: formatYMD(start),
        endDate: formatYMD(now),
        label: '30 дней',
      };
    }
    case 'last_90_days': {
      const start = new Date(now);
      start.setDate(start.getDate() - 89);
      return {
        startDate: formatYMD(start),
        endDate: formatYMD(now),
        label: 'Квартал',
      };
    }
    case 'this_year': {
      const firstDay = new Date(year, 0, 1);
      const lastDay = new Date(year, 11, 31);
      return {
        startDate: formatYMD(firstDay),
        endDate: formatYMD(lastDay),
        label: 'Год',
      };
    }
    case 'all_time':
    default:
      return {
        startDate: '',
        endDate: '',
        label: 'Всё время',
      };
  }
}

const PRIMARY_PILLS: { key: DatePresetKey; label: string }[] = [
  { key: 'this_month', label: 'Этот месяц' },
  { key: 'last_90_days', label: 'Квартал' },
  { key: 'this_year', label: 'Год' },
];

const ALL_PRESETS: { key: DatePresetKey; label: string }[] = [
  { key: 'this_month', label: 'Этот месяц' },
  { key: 'prev_month', label: 'Прошлый месяц' },
  { key: 'last_7_days', label: '7 дней' },
  { key: 'last_30_days', label: '30 дней' },
  { key: 'last_90_days', label: 'Квартал (90 дн.)' },
  { key: 'this_year', label: 'Этот год' },
  { key: 'all_time', label: 'Всё время' },
];

export function DateRangePicker({ range, onChange, className }: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [customStart, setCustomStart] = useState(range.startDate);
  const [customEnd, setCustomEnd] = useState(range.endDate);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCustomStart(range.startDate);
    setCustomEnd(range.endDate);
  }, [range]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleSelectPreset = (key: DatePresetKey) => {
    if (key === 'custom') {
      onChange({
        startDate: customStart,
        endDate: customEnd,
        preset: 'custom',
        label: 'Период',
      });
      return;
    }

    const { startDate, endDate, label } = computePresetRange(key);
    onChange({
      startDate,
      endDate,
      preset: key,
      label,
    });
    setIsOpen(false);
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    let label = 'Период';
    if (customStart && customEnd) {
      label = `${customStart} — ${customEnd}`;
    } else if (customStart) {
      label = `С ${customStart}`;
    } else if (customEnd) {
      label = `До ${customEnd}`;
    } else {
      label = 'Всё время';
    }

    onChange({
      startDate: customStart,
      endDate: customEnd,
      preset: 'custom',
      label,
    });
    setIsOpen(false);
  };

  const formatDisplayRange = () => {
    if (range.preset !== 'custom') {
      return range.label;
    }
    if (!range.startDate && !range.endDate) return 'Всё время';
    if (range.startDate && range.endDate) {
      return `${range.startDate} — ${range.endDate}`;
    }
    if (range.startDate) return `С ${range.startDate}`;
    return `До ${range.endDate}`;
  };

  const isSecondaryActive = !PRIMARY_PILLS.some((p) => p.key === range.preset);

  return (
    <div className={cn('relative inline-block text-left', className)} ref={popoverRef}>
      {/* Segmented Pill Container */}
      <div className="flex items-center gap-1 bg-[var(--bg-surface)] p-1 rounded-xl border border-[var(--border-subtle)] shadow-xs h-9">
        <div className="hidden md:flex items-center gap-0.5">
          {PRIMARY_PILLS.map((item) => {
            const isActive = range.preset === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectPreset(item.key)}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs font-medium transition-all select-none whitespace-nowrap cursor-pointer',
                  isActive
                    ? 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                {item.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className={cn(
              'px-2.5 py-1 rounded-lg text-xs font-medium transition-all select-none whitespace-nowrap flex items-center gap-1.5 cursor-pointer',
              isSecondaryActive || isOpen
                ? 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            )}
          >
            <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            {isSecondaryActive && <span>{formatDisplayRange()}</span>}
            <ChevronDown
              className={cn(
                'w-3 h-3 text-[var(--text-muted)] transition-transform',
                isOpen && 'rotate-180'
              )}
            />
          </button>
        </div>

        {/* Mobile / Compact Trigger */}
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex md:hidden items-center gap-2 px-3 py-1 rounded-lg text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer"
        >
          <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          <span>{formatDisplayRange()}</span>
          <ChevronDown
            className={cn('w-3.5 h-3.5 text-[var(--text-muted)] transition-transform', isOpen && 'rotate-180')}
          />
        </button>
      </div>

      {/* Popover Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 soft-card p-4 shadow-xl z-50">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--border-subtle)]">
            <span className="text-xs font-semibold text-[var(--text-primary)]">Выбор периода</span>
            <span className="text-[11px] font-mono text-[var(--text-muted)]">{range.label}</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 mb-4">
            {ALL_PRESETS.map((p) => {
              const isSelected = range.preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handleSelectPreset(p.key)}
                  className={cn(
                    'flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left cursor-pointer',
                    isSelected
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]'
                  )}
                >
                  <span>{p.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleApplyCustom} className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
            <div className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
              Точный интервал
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-mono text-[var(--text-muted)] mb-1">
                  Дата начала
                </label>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="w-full text-xs font-mono bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] rounded-lg px-2 py-1.5 text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-control)]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono text-[var(--text-muted)] mb-1">
                  Дата конца
                </label>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="w-full text-xs font-mono bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] rounded-lg px-2 py-1.5 text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-control)]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCustomStart('');
                  setCustomEnd('');
                  handleSelectPreset('all_time');
                }}
                className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Сбросить</span>
              </button>

              <button
                type="submit"
                className="px-3.5 py-1.5 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium rounded-lg transition-colors cursor-pointer"
              >
                Применить
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
