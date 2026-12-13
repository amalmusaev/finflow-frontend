import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  cn,
  formatDate,
  formatISODate,
  parseDisplayDateToISO,
  parseISODate,
} from '../lib/utils';

interface DateInputProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  title?: string;
  className?: string;
  size?: 'sm' | 'md';
}

const MONTH_NAMES = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function formatTypedDate(raw: string, prevText: string): string {
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  if (isoMatch) {
    return formatDate(raw.trim());
  }

  const fullMatch = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(raw.trim());
  if (fullMatch) {
    return `${fullMatch[1]}.${fullMatch[2]}.${fullMatch[3].slice(-2)}`;
  }

  if (raw.length < prevText.length) {
    return raw.replace(/[^\d.]/g, '').slice(0, 8);
  }

  const digits = raw.replace(/\D/g, '').slice(0, 6);
  if (digits.length === 0) return '';
  if (digits.length === 1) return digits;
  if (digits.length === 2) return `${digits}.`;
  if (digits.length === 3) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length === 4) return `${digits.slice(0, 2)}.${digits.slice(2, 4)}.`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4, 6)}`;
}

export function DateInput({
  value,
  onChange,
  placeholder = 'дд.мм.гг',
  required = false,
  disabled = false,
  title,
  className,
  size = 'md',
}: DateInputProps) {
  const [text, setText] = useState(() => formatDate(value));
  const [isOpen, setIsOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => {
    const parsed = parseISODate(value) || new Date();
    return { year: parsed.getFullYear(), month: parsed.getMonth() };
  });
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setText(formatDate(value));
    if (inputRef.current) {
      inputRef.current.setCustomValidity('');
    }
  }, [value]);

  const updatePosition = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const popoverWidth = 256;
    const estimatedHeight = 304;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openBelow = spaceBelow >= estimatedHeight || rect.top < estimatedHeight;

    let left = rect.right - popoverWidth;
    if (left < 8) {
      left = Math.min(rect.left, window.innerWidth - popoverWidth - 8);
    }
    left = Math.max(8, left);

    if (openBelow) {
      setCoords({ top: rect.bottom + 6, left });
    } else {
      setCoords({ bottom: window.innerHeight - rect.top + 6, left });
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const parsed = parseISODate(value) || new Date();
    setViewDate({ year: parsed.getFullYear(), month: parsed.getMonth() });
    updatePosition();

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
      }
    };

    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
    };
  }, [isOpen, value]);

  const todayISO = useMemo(() => formatISODate(new Date()), []);

  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewDate.year, viewDate.month, 1);
    const startWeekday = (firstOfMonth.getDay() + 6) % 7; // Monday = 0
    const gridStart = new Date(viewDate.year, viewDate.month, 1 - startWeekday);

    const days: { date: Date; iso: string; inMonth: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i
      );
      days.push({
        date: d,
        iso: formatISODate(d),
        inMonth: d.getMonth() === viewDate.month,
      });
    }
    return days;
  }, [viewDate.year, viewDate.month]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatTypedDate(e.target.value, text);
    setText(formatted);

    if (formatted === '') {
      e.target.setCustomValidity('');
      onChange('');
      return;
    }

    const parsed = parseDisplayDateToISO(formatted);
    if (parsed) {
      e.target.setCustomValidity('');
      if (parsed !== value) {
        onChange(parsed);
      }
    } else {
      e.target.setCustomValidity('Укажите дату в формате дд.мм.гг');
    }
  };

  const handleBlur = () => {
    if (!text.trim()) {
      if (value !== '') onChange('');
      return;
    }

    const parsed = parseDisplayDateToISO(text);
    if (parsed) {
      setText(formatDate(parsed));
      if (parsed !== value) {
        onChange(parsed);
      }
      if (inputRef.current) {
        inputRef.current.setCustomValidity('');
      }
    } else {
      setText(formatDate(value));
      if (inputRef.current) {
        inputRef.current.setCustomValidity('');
      }
    }
  };

  const handleSelectISO = (iso: string) => {
    onChange(iso);
    setText(formatDate(iso));
    if (inputRef.current) {
      inputRef.current.setCustomValidity('');
    }
    setIsOpen(false);
  };

  const shiftMonth = (delta: number) => {
    setViewDate((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  return (
    <div ref={containerRef} className="relative">
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        required={required}
        disabled={disabled}
        value={text}
        onChange={handleTextChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        title={title}
        maxLength={10}
        className={cn(
          'w-full bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--border-control)] font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:opacity-60',
          size === 'sm'
            ? 'pl-2.5 pr-7 py-1.5 rounded-lg text-xs'
            : 'pl-3 pr-9 py-2.5 rounded-xl text-sm',
          className
        )}
      />

      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Выбрать дату"
        className={cn(
          'absolute top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50',
          size === 'sm' ? 'right-1.5 p-0.5' : 'right-2.5 p-1'
        )}
      >
        <Calendar className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
      </button>

      {isOpen &&
        coords &&
        createPortal(
          <div
            ref={popoverRef}
            data-date-input-popover="true"
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
            }}
            className="z-[70] w-64 soft-card p-3 shadow-xl border border-[var(--border-control)]"
          >
            <div className="flex items-center justify-between mb-2.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer"
                aria-label="Предыдущий месяц"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                {MONTH_NAMES[viewDate.month]} {viewDate.year}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer"
                aria-label="Следующий месяц"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-0.5 mb-1">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="text-center text-[10px] font-medium text-[var(--text-muted)] py-1"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-0.5">
              {calendarDays.map((item) => {
                const isSelected = item.iso === value;
                const isToday = item.iso === todayISO;

                return (
                  <button
                    key={item.iso}
                    type="button"
                    onClick={() => handleSelectISO(item.iso)}
                    className={cn(
                      'h-7 rounded-lg text-xs font-mono tabular-nums transition-colors cursor-pointer flex items-center justify-center',
                      isSelected
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold'
                        : isToday
                        ? 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] font-semibold ring-1 ring-[var(--border-control)]'
                        : item.inMonth
                        ? 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)]'
                        : 'text-[var(--text-muted)] opacity-50 hover:bg-[var(--bg-surface-subtle)]'
                    )}
                  >
                    {item.date.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleSelectISO(todayISO)}
                className="text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors px-1.5 py-0.5 rounded-md hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
              >
                Сегодня ({formatDate(todayISO)})
              </button>
              {!required && value && (
                <button
                  type="button"
                  onClick={() => handleSelectISO('')}
                  className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors px-1.5 py-0.5 rounded-md hover:bg-[var(--bg-surface-subtle)] cursor-pointer"
                >
                  Очистить
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
