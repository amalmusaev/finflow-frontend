import { useState, useMemo, useId } from 'react';
import type { Currency } from '../../api/types';
import { formatCurrency, cn } from '../../lib/utils';

export interface TimelineDataPoint {
  dateKey: string;
  displayDate: string;
  income: number;
  expense: number;
  net: number;
}

export interface CategoryBreakdownItem {
  id: string;
  name: string;
  amount: number;
  percent: number;
  color: string;
  count: number;
}

const PALETTE = [
  '#0D9488', // muted teal
  '#64748B', // slate
  '#94A3B8', // soft slate
  '#0284C7', // muted sky
  '#6366F1', // soft indigo
  '#D97706', // warm amber
  '#E11D48', // soft rose
  '#8B5CF6', // soft violet
];

export function getCategoryColor(index: number): string {
  return PALETTE[index % PALETTE.length];
}

// -------------------------------------------------------------
// 0. Hero Smooth Sparkline (для Hero-карточки чистого потока)
// -------------------------------------------------------------
interface HeroSparklineProps {
  data: TimelineDataPoint[];
  height?: number;
}

export function HeroSparkline({ data, height = 96 }: HeroSparklineProps) {
  const gradId = useId();

  const cumulative = useMemo(() => {
    let sum = 0;
    return data.map((pt) => {
      sum += pt.net;
      return sum;
    });
  }, [data]);

  if (cumulative.length < 2) {
    return (
      <div
        className="w-full flex items-end justify-between gap-1 opacity-40"
        style={{ height: `${height}px` }}
      >
        <div className="w-full h-px bg-[var(--border-control)] mb-4" />
      </div>
    );
  }

  const width = 600;
  const padY = 10;
  const minVal = Math.min(...cumulative);
  const maxVal = Math.max(...cumulative);
  const range = maxVal - minVal || 1;

  const coords = cumulative.map((val, i) => {
    const x = (i / (cumulative.length - 1)) * width;
    const y = padY + (height - padY * 2) - ((val - minVal) / range) * (height - padY * 2);
    return { x, y };
  });

  // Smooth cubic bezier path
  const linePath = coords.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[i - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="w-full overflow-visible"
      style={{ height: `${height}px` }}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--accent-teal)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--accent-teal)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke="var(--accent-teal)"
        strokeWidth="2.25"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

// -------------------------------------------------------------
// 1. Timeline Bar Chart (Доходы vs Расходы по времени)
// -------------------------------------------------------------
interface BarTimelineChartProps {
  data: TimelineDataPoint[];
  currency?: Currency;
  height?: number;
}

export function BarTimelineChart({ data, currency = 'RUB', height = 250 }: BarTimelineChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxVal = useMemo(() => {
    if (data.length === 0) return 10000;
    const max = Math.max(...data.map((d) => Math.max(d.income, d.expense)));
    return max > 0 ? max * 1.15 : 10000;
  }, [data]);

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-60 text-[var(--text-muted)] text-xs">
        <span>Нет операций за выбранный период</span>
      </div>
    );
  }

  const svgWidth = 800;
  const svgHeight = height;
  const paddingLeft = 56;
  const paddingRight = 16;
  const paddingTop = 20;
  const paddingBottom = 32;

  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;

  const barGroupWidth = chartWidth / data.length;
  const barSpacing = Math.max(2, Math.min(6, barGroupWidth * 0.08));
  const maxDayBarWidth = Math.min(34, Math.max(8, barGroupWidth * 0.65));
  const singleBarWidth = Math.max(4, (maxDayBarWidth - barSpacing) / 2);
  const totalDayBarWidth = singleBarWidth * 2 + barSpacing;

  const gridSteps = 4;
  const yTicks = Array.from({ length: gridSteps + 1 }, (_, i) => (maxVal / gridSteps) * (gridSteps - i));

  return (
    <div className="w-full relative select-none">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="w-full h-auto overflow-visible"
        style={{ minHeight: `${height}px` }}
      >
        {yTicks.map((val, i) => {
          const y = paddingTop + (i / gridSteps) * chartHeight;
          return (
            <g key={i}>
              <line
                x1={paddingLeft}
                y1={y}
                x2={svgWidth - paddingRight}
                y2={y}
                stroke="var(--border-subtle)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={paddingLeft - 10}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[var(--text-muted)] font-mono text-[10px]"
              >
                {val >= 1000 ? `${Math.round(val / 1000)}k` : Math.round(val)}
              </text>
            </g>
          );
        })}

        {data.map((item, index) => {
          const groupX = paddingLeft + index * barGroupWidth;
          const centerX = groupX + barGroupWidth / 2;

          const incomeHeight = (item.income / maxVal) * chartHeight;
          const expenseHeight = (item.expense / maxVal) * chartHeight;

          const incomeY = paddingTop + chartHeight - incomeHeight;
          const expenseY = paddingTop + chartHeight - expenseHeight;

          const hasIncome = item.income > 0;
          const hasExpense = item.expense > 0;

          let incomeW = singleBarWidth;
          let incomeX = centerX - singleBarWidth - barSpacing / 2;

          let expenseW = singleBarWidth;
          let expenseX = centerX + barSpacing / 2;

          if (hasIncome && !hasExpense) {
            incomeW = totalDayBarWidth;
            incomeX = centerX - totalDayBarWidth / 2;
          } else if (hasExpense && !hasIncome) {
            expenseW = totalDayBarWidth;
            expenseX = centerX - totalDayBarWidth / 2;
          }

          const isHovered = hoveredIdx === index;

          return (
            <g
              key={index}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(index)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <rect
                x={groupX}
                y={paddingTop}
                width={barGroupWidth}
                height={chartHeight + paddingBottom}
                fill="transparent"
              />

              {isHovered && (
                <rect
                  x={groupX + 2}
                  y={paddingTop}
                  width={Math.max(0, barGroupWidth - 4)}
                  height={chartHeight}
                  fill="var(--bg-surface-subtle)"
                  rx="8"
                />
              )}

              {hasIncome && (
                <rect
                  x={incomeX}
                  y={incomeY}
                  width={incomeW}
                  height={Math.max(3, incomeHeight)}
                  rx="4"
                  fill="var(--accent-teal)"
                  className="transition-opacity duration-150 pointer-events-none"
                  opacity={hoveredIdx === null || isHovered ? 0.9 : 0.35}
                />
              )}

              {hasExpense && (
                <rect
                  x={expenseX}
                  y={expenseY}
                  width={expenseW}
                  height={Math.max(3, expenseHeight)}
                  rx="4"
                  fill="var(--mono-300)"
                  className="transition-opacity duration-150 pointer-events-none"
                  opacity={hoveredIdx === null || isHovered ? 0.95 : 0.35}
                />
              )}

              {(data.length <= 15 || index % Math.ceil(data.length / 10) === 0) && (
                <text
                  x={centerX}
                  y={svgHeight - 8}
                  textAnchor="middle"
                  className={cn(
                    'text-[10px] font-mono transition-colors pointer-events-none',
                    isHovered ? 'fill-[var(--text-primary)] font-semibold' : 'fill-[var(--text-muted)]'
                  )}
                >
                  {item.displayDate}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && data[hoveredIdx] && (
        <div
          className="absolute z-20 pointer-events-none bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-xl p-3 shadow-xl border border-[var(--border-control)] text-xs transition-all duration-75"
          style={{
            left: `${Math.min(
              82,
              Math.max(14, ((paddingLeft + (hoveredIdx + 0.5) * barGroupWidth) / svgWidth) * 100)
            )}%`,
            top: '0px',
            transform: 'translateX(-50%) translateY(-18%)',
          }}
        >
          <div className="font-medium text-[11px] text-[var(--text-muted)] font-mono mb-1.5 border-b border-[var(--border-subtle)] pb-1">
            {data[hoveredIdx].displayDate}
          </div>
          <div className="space-y-1 font-mono text-[11px] tabular-nums">
            <div className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-[var(--accent-teal)]">
                <span className="w-2 h-2 rounded-full bg-[var(--accent-teal)] inline-block" />
                Доходы
              </span>
              <span className="font-medium">{formatCurrency(data[hoveredIdx].income, currency)}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                <span className="w-2 h-2 rounded-full bg-[var(--mono-300)] inline-block" />
                Расходы
              </span>
              <span className="font-medium">{formatCurrency(data[hoveredIdx].expense, currency)}</span>
            </div>
            <div className="flex items-center justify-between gap-4 pt-1 border-t border-[var(--border-subtle)] font-semibold">
              <span className="text-[var(--text-muted)]">Сальдо</span>
              <span
                className={
                  data[hoveredIdx].net >= 0 ? 'text-[var(--accent-teal)]' : 'text-[var(--accent-rose)]'
                }
              >
                {data[hoveredIdx].net > 0 ? '+' : ''}
                {formatCurrency(data[hoveredIdx].net, currency)}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-center gap-6 mt-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-teal)]" />
          <span className="text-[var(--text-secondary)]">Доходы</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[var(--mono-300)]" />
          <span className="text-[var(--text-secondary)]">Расходы</span>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 2. Interactive Donut Chart (Структура по категориям)
// -------------------------------------------------------------
interface DonutChartProps {
  items: CategoryBreakdownItem[];
  totalAmount: number;
  currency?: Currency;
  title?: string;
  size?: number;
}

export function DonutChart({
  items,
  totalAmount,
  currency = 'RUB',
  title = 'Всего',
  size = 160,
}: DonutChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const radius = size / 2;
  const strokeWidth = 20;
  const innerRadius = radius - strokeWidth;
  const center = radius;

  const slices = useMemo(() => {
    if (items.length === 0 || totalAmount <= 0) return [];

    let currentAngle = -Math.PI / 2;

    return items.map((item) => {
      const sliceAngle = (item.amount / totalAmount) * 2 * Math.PI;
      const startAngle = currentAngle;
      const endAngle = currentAngle + sliceAngle;
      currentAngle = endAngle;

      if (sliceAngle >= 2 * Math.PI - 0.0001) {
        const pathData = [
          `M ${center} ${center - radius}`,
          `A ${radius} ${radius} 0 1 1 ${center - 0.01} ${center - radius}`,
          `L ${center - 0.01} ${center - innerRadius}`,
          `A ${innerRadius} ${innerRadius} 0 1 0 ${center} ${center - innerRadius}`,
          'Z',
        ].join(' ');
        return { ...item, pathData };
      }

      const x1 = center + innerRadius * Math.cos(startAngle);
      const y1 = center + innerRadius * Math.sin(startAngle);
      const x2 = center + radius * Math.cos(startAngle);
      const y2 = center + radius * Math.sin(startAngle);

      const x3 = center + radius * Math.cos(endAngle);
      const y3 = center + radius * Math.sin(endAngle);
      const x4 = center + innerRadius * Math.cos(endAngle);
      const y4 = center + innerRadius * Math.sin(endAngle);

      const largeArc = sliceAngle > Math.PI ? 1 : 0;

      const pathData = [
        `M ${x1} ${y1}`,
        `L ${x2} ${y2}`,
        `A ${radius} ${radius} 0 ${largeArc} 1 ${x3} ${y3}`,
        `L ${x4} ${y4}`,
        `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x1} ${y1}`,
        'Z',
      ].join(' ');

      return { ...item, pathData };
    });
  }, [items, totalAmount, radius, innerRadius, center]);

  const activeItem = items.find((i) => i.id === hoveredId) || null;

  if (items.length === 0 || totalAmount === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-[var(--text-muted)] text-xs">
        <span>Нет данных для отображения</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-4 w-full">
      <div className="relative select-none shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="overflow-visible">
          {slices.map((slice) => {
            const isHovered = hoveredId === slice.id;
            return (
              <path
                key={slice.id}
                d={slice.pathData}
                fill={slice.color}
                stroke="var(--bg-surface)"
                strokeWidth="2"
                className="transition-all duration-150 cursor-pointer"
                opacity={hoveredId === null || isHovered ? 1 : 0.45}
                style={{
                  transformOrigin: `${center}px ${center}px`,
                  transform: isHovered ? 'scale(1.03)' : 'scale(1)',
                }}
                onMouseEnter={() => setHoveredId(slice.id)}
                onMouseLeave={() => setHoveredId(null)}
              />
            );
          })}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-3">
          <span className="text-[10px] uppercase font-mono tracking-wider text-[var(--text-muted)] truncate max-w-[100px]">
            {activeItem ? activeItem.name : title}
          </span>
          <span className="text-xs font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-0.5 whitespace-nowrap">
            {formatCurrency(activeItem ? activeItem.amount : totalAmount, currency)}
          </span>
          {activeItem && (
            <span className="text-[10px] font-mono text-[var(--text-secondary)]">
              {activeItem.percent.toFixed(1)}%
            </span>
          )}
        </div>
      </div>

      <div className="space-y-1 w-full">
        {items.slice(0, 4).map((item) => {
          const isHovered = hoveredId === item.id;
          return (
            <div
              key={item.id}
              onMouseEnter={() => setHoveredId(item.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={cn(
                'flex items-center justify-between px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer',
                isHovered ? 'bg-[var(--bg-surface-subtle)]' : 'hover:bg-[var(--bg-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-xs text-[var(--text-primary)] font-medium truncate">
                  {item.name}
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 font-mono text-xs tabular-nums whitespace-nowrap pl-2">
                <span className="text-[var(--text-muted)] text-[11px]">{item.percent.toFixed(0)}%</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {formatCurrency(item.amount, currency)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 3. Cumulative Area Trend Chart
// -------------------------------------------------------------
interface AreaTrendChartProps {
  data: TimelineDataPoint[];
  currency?: Currency;
  height?: number;
}

export function AreaTrendChart({ data, currency = 'RUB', height = 250 }: AreaTrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const gradId = useId();

  const cumulativeData = useMemo(() => {
    let runningTotal = 0;
    return data.map((d) => {
      runningTotal += d.net;
      return {
        ...d,
        cumulative: runningTotal,
      };
    });
  }, [data]);

  if (cumulativeData.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-60 text-[var(--text-muted)] text-xs">
        <span>Нет данных за выбранный период</span>
      </div>
    );
  }

  const values = cumulativeData.map((d) => d.cumulative);
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(1000, ...values) * 1.1;
  const valRange = maxVal - minVal || 1;

  const svgWidth = 800;
  const svgHeight = height;
  const paddingLeft = 56;
  const paddingRight = 16;
  const paddingTop = 20;
  const paddingBottom = 32;

  const chartWidth = svgWidth - paddingLeft - paddingRight;
  const chartHeight = svgHeight - paddingTop - paddingBottom;

  const getX = (i: number) => paddingLeft + (i / (cumulativeData.length - 1 || 1)) * chartWidth;
  const getY = (val: number) => paddingTop + chartHeight - ((val - minVal) / valRange) * chartHeight;

  const coords = cumulativeData.map((d, i) => ({ x: getX(i), y: getY(d.cumulative) }));
  const linePath = coords.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[i - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x} ${paddingTop + chartHeight} L ${coords[0].x} ${paddingTop + chartHeight} Z`
      : '';

  return (
    <div className="w-full relative select-none">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="w-full h-auto overflow-visible"
        style={{ minHeight: `${height}px` }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-teal)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--accent-teal)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {minVal < 0 && (
          <line
            x1={paddingLeft}
            y1={getY(0)}
            x2={svgWidth - paddingRight}
            y2={getY(0)}
            stroke="var(--border-control)"
            strokeDasharray="4 4"
            strokeWidth="1.2"
          />
        )}

        {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}

        <path
          d={linePath}
          fill="none"
          stroke="var(--accent-teal)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {cumulativeData.map((d, i) => {
          const cx = getX(i);
          const cy = getY(d.cumulative);
          const isHovered = hoveredIdx === i;

          return (
            <g
              key={i}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <circle cx={cx} cy={cy} r={14} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 5.5 : 3}
                fill={isHovered ? 'var(--accent-teal)' : 'var(--bg-surface)'}
                stroke="var(--accent-teal)"
                strokeWidth="2"
                className="transition-all duration-150"
              />

              {(cumulativeData.length <= 15 || i % Math.ceil(cumulativeData.length / 8) === 0) && (
                <text
                  x={cx}
                  y={svgHeight - 8}
                  textAnchor="middle"
                  className="fill-[var(--text-muted)] font-mono text-[10px]"
                >
                  {d.displayDate}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && cumulativeData[hoveredIdx] && (
        <div
          className="absolute z-20 pointer-events-none bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-xl p-2.5 shadow-xl border border-[var(--border-control)] text-xs font-mono"
          style={{
            left: `${Math.min(84, Math.max(12, (getX(hoveredIdx) / svgWidth) * 100))}%`,
            top: '0px',
            transform: 'translateX(-50%) translateY(-18%)',
          }}
        >
          <div className="text-[10px] text-[var(--text-muted)] mb-1 border-b border-[var(--border-subtle)] pb-0.5">
            {cumulativeData[hoveredIdx].displayDate}
          </div>
          <div className="text-[var(--accent-teal)] font-semibold tabular-nums">
            {formatCurrency(cumulativeData[hoveredIdx].cumulative, currency)}
          </div>
          <div className="text-[10px] font-sans text-[var(--text-secondary)] mt-0.5">
            Накопленный поток
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// 4. Ranked Category Progress Pills (Soft Atmospheric)
// -------------------------------------------------------------
interface CategoryProgressBarListProps {
  items: CategoryBreakdownItem[];
  totalAmount: number;
  currency?: Currency;
}

export function CategoryProgressBarList({
  items,
  totalAmount,
  currency = 'RUB',
}: CategoryProgressBarListProps) {
  if (items.length === 0 || totalAmount === 0) {
    return (
      <div className="text-center py-8 text-[var(--text-muted)] text-xs">
        Нет данных за период
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {items.slice(0, 5).map((item, idx) => {
        const percent = totalAmount > 0 ? (item.amount / totalAmount) * 100 : 0;
        return (
          <div key={item.id} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-medium text-[var(--text-primary)] truncate">{item.name}</span>
              <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                <span className="text-[var(--text-muted)] text-[11px]">{percent.toFixed(0)}%</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {formatCurrency(item.amount, currency)}
                </span>
              </div>
            </div>

            <div className="w-full h-2 bg-[var(--bg-surface-subtle)] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.max(4, percent))}%`,
                  backgroundColor: idx === 0 ? 'var(--accent-teal)' : 'var(--mono-300)',
                  opacity: idx === 0 ? 0.85 : Math.max(0.45, 1 - idx * 0.12),
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
