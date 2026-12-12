import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  ChevronDown,
  Loader2,
  RefreshCw,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { api } from '../api';
import type {
  AnalyticsSummaryResponse,
  Category,
  Currency,
  Operation,
  Wallet,
} from '../api/types';
import {
  AVAILABLE_CURRENCIES,
  CURRENCY_SYMBOLS,
  formatCurrency,
  formatDate,
  getDefaultCurrency,
  cn,
} from '../lib/utils';
import {
  DateRangePicker,
  computePresetRange,
  type DateRange,
} from '../components/dashboard/DateRangePicker';
import {
  HeroSparkline,
  BarTimelineChart,
  DonutChart,
  AreaTrendChart,
  CategoryProgressBarList,
  getCategoryColor,
  type TimelineDataPoint,
  type CategoryBreakdownItem,
} from '../components/dashboard/Charts';
import { useQuickActions } from '../context/QuickActionContext';

export function Dashboard() {
  const { openCreateOperation, openEditOperation, refreshToken } = useQuickActions();

  const [operations, setOperations] = useState<Operation[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [analyticsSummary, setAnalyticsSummary] = useState<AnalyticsSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const initial = computePresetRange('this_month');
    return {
      startDate: initial.startDate,
      endDate: initial.endDate,
      preset: 'this_month',
      label: initial.label,
    };
  });

  const [selectedCurrency, setSelectedCurrency] = useState<Currency>(getDefaultCurrency);
  const [chartMode, setChartMode] = useState<'bars' | 'area'>('bars');
  const [structureTab, setStructureTab] = useState<'expense' | 'income'>('expense');
  const [structureView, setStructureView] = useState<'bars' | 'donut'>('bars');

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const hasFullBounds = Boolean(dateRange.startDate && dateRange.endDate);

      const [opsRes, walletsRes, catsRes, summaryRes] = await Promise.all([
        api.operations.getAllOperations({
          currency: selectedCurrency,
          from_date: dateRange.startDate || undefined,
          to_date: dateRange.endDate || undefined,
        }),
        api.wallet.getAllWallets(),
        api.categories.getCategories(),
        hasFullBounds
          ? api.analytics.getSummary({
              start_date: dateRange.startDate,
              end_date: dateRange.endDate,
              currency: selectedCurrency,
            })
          : Promise.resolve(null),
      ]);

      setOperations(opsRes.operations || []);
      setWallets(walletsRes.wallets || []);
      setCategories(catsRes.categories || []);
      setAnalyticsSummary(summaryRes);
    } catch (err: any) {
      setError(err.message || 'Ошибка загрузки данных');
    } finally {
      setIsLoading(false);
    }
  }, [dateRange.startDate, dateRange.endDate, selectedCurrency]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshToken]);

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.currency, w])), [wallets]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filteredOperations = useMemo(() => {
    return [...operations]
      .filter((op) => {
        const matchCurrency = op.currency === selectedCurrency;
        const matchStart = !dateRange.startDate || op.date >= dateRange.startDate;
        const matchEnd = !dateRange.endDate || op.date <= dateRange.endDate;
        return matchCurrency && matchStart && matchEnd;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [operations, selectedCurrency, dateRange]);

  const {
    totalIncome,
    totalExpense,
    netFlow,
    savingsRate,
    maxExpenseOp,
    avgDailyExpense,
    incomeGrowth,
    expenseGrowth,
  } = useMemo(() => {
    if (analyticsSummary) {
      const s = analyticsSummary.summary;
      const c = analyticsSummary.comparisons;
      return {
        totalIncome: parseFloat(s.total_income) || 0,
        totalExpense: parseFloat(s.total_expense) || 0,
        netFlow: parseFloat(s.net_flow) || 0,
        savingsRate: parseFloat(s.savings_rate) || 0,
        maxExpenseOp: s.max_expense_operation,
        avgDailyExpense: parseFloat(s.avg_daily_expense) || 0,
        incomeGrowth: c.has_previous_period ? parseFloat(c.income_growth_percent) || 0 : null,
        expenseGrowth: c.has_previous_period ? parseFloat(c.expense_growth_percent) || 0 : null,
      };
    }

    let income = 0;
    let expense = 0;
    let maxExpense = 0;
    let maxOp: Operation | null = null;

    filteredOperations.forEach((op) => {
      const amt = Math.abs(parseFloat(op.amount) || 0);
      if (op.type === 'income') {
        income += amt;
      } else {
        expense += amt;
        if (amt > maxExpense) {
          maxExpense = amt;
          maxOp = op;
        }
      }
    });

    const net = income - expense;
    const rate = income > 0 ? (net / income) * 100 : 0;

    let daysCount = 1;
    const dates = filteredOperations.map((o) => o.date);
    if (dates.length > 0) {
      const minD = new Date(Math.min(...dates.map((d) => new Date(d).getTime())));
      const maxD = new Date(Math.max(...dates.map((d) => new Date(d).getTime())));
      daysCount = Math.max(
        1,
        Math.ceil((maxD.getTime() - minD.getTime()) / (1000 * 60 * 60 * 24)) + 1
      );
    }

    return {
      totalIncome: income,
      totalExpense: expense,
      netFlow: net,
      savingsRate: rate,
      maxExpenseOp: maxOp,
      avgDailyExpense: expense / daysCount,
      incomeGrowth: null,
      expenseGrowth: null,
    };
  }, [analyticsSummary, filteredOperations]);

  const timelineData: TimelineDataPoint[] = useMemo(() => {
    const formatDisplayDate = (dateKey: string) => {
      const d = new Date(dateKey);
      return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
    };

    if (analyticsSummary) {
      const points = analyticsSummary.timeline.map((pt) => {
        const income = parseFloat(pt.income) || 0;
        const expense = parseFloat(pt.expense) || 0;
        return {
          dateKey: pt.date,
          displayDate: formatDisplayDate(pt.date),
          income,
          expense,
          net: income - expense,
        };
      });

      const hasAnyOps = points.some((p) => p.income > 0 || p.expense > 0);
      if (!hasAnyOps) return [];

      if (points.length > 45) {
        return points.filter((p) => p.income > 0 || p.expense > 0);
      }
      return points;
    }

    if (filteredOperations.length === 0) return [];

    const dateMap = new Map<string, { income: number; expense: number }>();
    const sortedOps = [...filteredOperations].sort((a, b) => a.date.localeCompare(b.date));

    sortedOps.forEach((op) => {
      const amt = Math.abs(parseFloat(op.amount) || 0);
      const current = dateMap.get(op.date) || { income: 0, expense: 0 };
      if (op.type === 'income') current.income += amt;
      else current.expense += amt;
      dateMap.set(op.date, current);
    });

    return Array.from(dateMap.keys())
      .sort()
      .map((k) => {
        const val = dateMap.get(k)!;
        return {
          dateKey: k,
          displayDate: formatDisplayDate(k),
          income: val.income,
          expense: val.expense,
          net: val.income - val.expense,
        };
      });
  }, [analyticsSummary, filteredOperations]);

  const expenseCategories: CategoryBreakdownItem[] = useMemo(() => {
    if (analyticsSummary) {
      return analyticsSummary.expenses_by_category.map((group, idx) => {
        const amount = parseFloat(group.amount) || 0;
        const cat = categoryMap.get(group.category_id);
        return {
          id: group.category_id,
          name: cat ? cat.name : 'Без категории',
          amount,
          percent: totalExpense > 0 ? (amount / totalExpense) * 100 : 0,
          color: getCategoryColor(idx),
          count: group.count,
        };
      });
    }

    const map = new Map<string, { amount: number; count: number }>();
    filteredOperations
      .filter((op) => op.type === 'expense')
      .forEach((op) => {
        const catId = op.category_id || 'uncategorized';
        const amt = Math.abs(parseFloat(op.amount) || 0);
        const cur = map.get(catId) || { amount: 0, count: 0 };
        cur.amount += amt;
        cur.count += 1;
        map.set(catId, cur);
      });

    return Array.from(map.entries())
      .sort((a, b) => b[1].amount - a[1].amount)
      .map(([catId, val], idx) => {
        const cat = categoryMap.get(catId);
        return {
          id: catId,
          name: cat ? cat.name : 'Без категории',
          amount: val.amount,
          percent: totalExpense > 0 ? (val.amount / totalExpense) * 100 : 0,
          color: getCategoryColor(idx),
          count: val.count,
        };
      });
  }, [analyticsSummary, filteredOperations, totalExpense, categoryMap]);

  const incomeCategories: CategoryBreakdownItem[] = useMemo(() => {
    if (analyticsSummary) {
      return analyticsSummary.incomes_by_category.map((group, idx) => {
        const amount = parseFloat(group.amount) || 0;
        const cat = categoryMap.get(group.category_id);
        return {
          id: group.category_id,
          name: cat ? cat.name : 'Без категории',
          amount,
          percent: totalIncome > 0 ? (amount / totalIncome) * 100 : 0,
          color: getCategoryColor(idx),
          count: group.count,
        };
      });
    }

    const map = new Map<string, { amount: number; count: number }>();
    filteredOperations
      .filter((op) => op.type === 'income')
      .forEach((op) => {
        const catId = op.category_id || 'uncategorized';
        const amt = Math.abs(parseFloat(op.amount) || 0);
        const cur = map.get(catId) || { amount: 0, count: 0 };
        cur.amount += amt;
        cur.count += 1;
        map.set(catId, cur);
      });

    return Array.from(map.entries())
      .sort((a, b) => b[1].amount - a[1].amount)
      .map(([catId, val], idx) => {
        const cat = categoryMap.get(catId);
        return {
          id: catId,
          name: cat ? cat.name : 'Без категории',
          amount: val.amount,
          percent: totalIncome > 0 ? (val.amount / totalIncome) * 100 : 0,
          color: getCategoryColor(idx),
          count: val.count,
        };
      });
  }, [analyticsSummary, filteredOperations, totalIncome, categoryMap]);

  if (isLoading && operations.length === 0 && !analyticsSummary) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-[var(--text-muted)] gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-[var(--text-primary)]" />
        <span className="text-xs">Загрузка обзора...</span>
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Top Header & Floating Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
            Обзор финансов
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {dateRange.label} • {filteredOperations.length} опер.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick Active Wallet Pills */}
          {wallets.length > 0 && (
            <div className="hidden xl:flex items-center gap-1.5">
              {wallets.slice(0, 3).map((w) => {
                const isSelected = w.currency === selectedCurrency;
                return (
                  <button
                    key={w.currency}
                    type="button"
                    onClick={() => setSelectedCurrency(w.currency)}
                    className={cn(
                      'h-9 px-3 rounded-xl text-xs font-mono font-medium tabular-nums transition-all cursor-pointer border',
                      isSelected
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-control)] shadow-xs'
                        : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
                    )}
                    title={`Переключиться на ${w.currency}`}
                  >
                    {formatCurrency(w.balance, w.currency)}
                  </button>
                );
              })}
            </div>
          )}

          {/* Currency Selector Pill */}
          <div className="flex items-center bg-[var(--bg-surface)] px-3 rounded-xl border border-[var(--border-subtle)] shadow-xs h-9">
            <div className="relative flex items-center">
              <select
                value={selectedCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value as Currency)}
                className="appearance-none bg-transparent text-xs font-medium text-[var(--text-primary)] pr-5 py-0.5 focus:outline-none cursor-pointer"
              >
                {AVAILABLE_CURRENCIES.map((curr) => {
                  const w = walletMap.get(curr);
                  return (
                    <option key={curr} value={curr}>
                      {CURRENCY_SYMBOLS[curr]} {curr}
                      {w ? ` — ${formatCurrency(w.balance, curr)}` : ''}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--text-muted)] pointer-events-none" />
            </div>
          </div>

          <DateRangePicker range={dateRange} onChange={setDateRange} />

          <button
            type="button"
            onClick={loadData}
            className="h-9 w-9 flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shadow-xs cursor-pointer"
            title="Обновить данные"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-xs font-medium flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={loadData} className="underline hover:no-underline cursor-pointer">
            Повторить
          </button>
        </div>
      )}

      {/* Hero Row: Net Flow Sparkline + Stacked Income/Expense */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 soft-card p-6 flex flex-col justify-between min-h-[210px]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-[var(--text-secondary)]">Чистый поток</span>
              <div
                className={cn(
                  'text-3xl font-semibold font-mono tabular-nums tracking-tight mt-1.5',
                  netFlow >= 0 ? 'text-[var(--text-primary)]' : 'text-[var(--accent-rose)]'
                )}
              >
                {netFlow > 0 ? '+' : ''}
                {formatCurrency(netFlow, selectedCurrency)}
              </div>
            </div>

            <span
              className={cn(
                'px-3 py-1 rounded-full text-[11px] font-medium whitespace-nowrap',
                savingsRate >= 0
                  ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]'
                  : 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]'
              )}
            >
              {savingsRate.toFixed(0)}% накоплений
            </span>
          </div>

          <div className="mt-4 -mx-1">
            <HeroSparkline data={timelineData} height={92} />
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {/* Income Card */}
          <div className="soft-card p-5 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Доходы</span>
              <span className="w-8 h-8 rounded-xl bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-2">
              <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--accent-teal)] tracking-tight">
                {formatCurrency(totalIncome, selectedCurrency)}
              </div>
              {incomeGrowth !== null && (
                <div className="text-[11px] font-mono text-[var(--text-muted)] mt-1">
                  <span
                    className={
                      incomeGrowth >= 0 ? 'text-[var(--accent-teal)]' : 'text-[var(--accent-rose)]'
                    }
                  >
                    {incomeGrowth >= 0 ? '+' : ''}
                    {incomeGrowth.toFixed(1)}%
                  </span>{' '}
                  к прошл. периоду
                </div>
              )}
            </div>
          </div>

          {/* Expense Card */}
          <div className="soft-card p-5 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Расходы</span>
              <span className="w-8 h-8 rounded-xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] flex items-center justify-center">
                <TrendingDown className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-2">
              <div className="text-2xl font-semibold font-mono tabular-nums text-[var(--accent-rose)] tracking-tight">
                {formatCurrency(totalExpense, selectedCurrency)}
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-muted)] mt-1">
                <span>
                  Сред./день:{' '}
                  <strong className="font-medium text-[var(--text-secondary)]">
                    {formatCurrency(avgDailyExpense, selectedCurrency)}
                  </strong>
                </span>
                {expenseGrowth !== null ? (
                  <span
                    className={
                      expenseGrowth <= 0 ? 'text-[var(--accent-teal)]' : 'text-[var(--accent-rose)]'
                    }
                  >
                    {expenseGrowth > 0 ? '+' : ''}
                    {expenseGrowth.toFixed(1)}%
                  </span>
                ) : maxExpenseOp ? (
                  <span className="truncate">
                    Макс: {formatCurrency(maxExpenseOp.amount, selectedCurrency)}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Analytics Row: Balance Dynamics + Unified Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 soft-card p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)] tracking-tight">
                Динамика баланса
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {chartMode === 'bars'
                  ? 'Поступления и расходы по датам'
                  : 'Накопительный чистый поток за период'}
              </p>
            </div>

            <div className="flex items-center bg-[var(--bg-surface-subtle)] p-1 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setChartMode('bars')}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer',
                  chartMode === 'bars'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                По дням
              </button>
              <button
                type="button"
                onClick={() => setChartMode('area')}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer',
                  chartMode === 'area'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                Накопительно
              </button>
            </div>
          </div>

          {chartMode === 'bars' ? (
            <BarTimelineChart data={timelineData} currency={selectedCurrency} height={240} />
          ) : (
            <AreaTrendChart data={timelineData} currency={selectedCurrency} height={240} />
          )}
        </div>

        {/* Unified Categories Card */}
        <div className="soft-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-semibold text-[var(--text-primary)] tracking-tight">
                Топ категорий
              </h2>

              <div className="flex items-center bg-[var(--bg-surface-subtle)] p-0.5 rounded-lg text-[11px]">
                <button
                  type="button"
                  onClick={() => setStructureTab('expense')}
                  className={cn(
                    'px-2 py-1 rounded-md font-medium transition-all cursor-pointer',
                    structureTab === 'expense'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)]'
                  )}
                >
                  Траты
                </button>
                <button
                  type="button"
                  onClick={() => setStructureTab('income')}
                  className={cn(
                    'px-2 py-1 rounded-md font-medium transition-all cursor-pointer',
                    structureTab === 'income'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)]'
                  )}
                >
                  Доходы
                </button>
              </div>
            </div>

            {structureView === 'bars' ? (
              <CategoryProgressBarList
                items={structureTab === 'expense' ? expenseCategories : incomeCategories}
                totalAmount={structureTab === 'expense' ? totalExpense : totalIncome}
                currency={selectedCurrency}
              />
            ) : (
              <DonutChart
                items={structureTab === 'expense' ? expenseCategories : incomeCategories}
                totalAmount={structureTab === 'expense' ? totalExpense : totalIncome}
                currency={selectedCurrency}
                title={structureTab === 'expense' ? 'Расходы' : 'Доходы'}
                size={150}
              />
            )}
          </div>

          <div className="mt-5 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <span className="text-[11px] text-[var(--text-muted)]">Вид диаграммы</span>
            <div className="flex items-center gap-1 text-[11px]">
              <button
                type="button"
                onClick={() => setStructureView('bars')}
                className={cn(
                  'px-2 py-0.5 rounded-md transition-colors cursor-pointer',
                  structureView === 'bars'
                    ? 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                )}
              >
                Шкала
              </button>
              <button
                type="button"
                onClick={() => setStructureView('donut')}
                className={cn(
                  'px-2 py-0.5 rounded-md transition-colors cursor-pointer',
                  structureView === 'donut'
                    ? 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                )}
              >
                Кольцо
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Operations */}
      <div className="soft-card p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)] tracking-tight">
              Последние операции
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Записи в {selectedCurrency} за «{dateRange.label}» • Нажмите для редактирования
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openCreateOperation(selectedCurrency)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Операция</span>
            </button>
            <Link
              to="/transactions"
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-[var(--bg-surface-subtle)] transition-colors"
            >
              <span>Все операции</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {filteredOperations.length === 0 ? (
          <div className="py-10 text-center text-[var(--text-muted)] text-xs">
            Нет операций в {selectedCurrency} за период «{dateRange.label}»
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredOperations.slice(0, 6).map((op) => {
              const cat = categoryMap.get(op.category_id);
              const isIncome = op.type === 'income';

              return (
                <div
                  key={op.id}
                  onClick={() => openEditOperation(op)}
                  className="py-3 px-2.5 -mx-2.5 flex items-center justify-between gap-4 hover:bg-[var(--bg-surface-subtle)] rounded-xl transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={cn(
                        'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
                        isIncome
                          ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]'
                          : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                      )}
                    >
                      {isIncome ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : (
                        <ArrowDownRight className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {op.description}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5 sm:hidden">
                        {cat?.name || 'Без категории'} • {formatDate(op.date)}
                      </div>
                    </div>
                  </div>

                  <div className="hidden sm:flex items-center shrink-0">
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]">
                      {cat?.name || 'Без категории'}
                    </span>
                  </div>

                  <div className="flex items-center gap-5 shrink-0">
                    <div
                      className={cn(
                        'text-sm font-mono font-semibold tabular-nums whitespace-nowrap text-right',
                        isIncome ? 'text-[var(--accent-teal)]' : 'text-[var(--text-primary)]'
                      )}
                    >
                      {isIncome ? '+' : '-'}
                      {formatCurrency(op.amount, op.currency)}
                    </div>
                    <span className="hidden md:inline-block w-20 text-right text-xs font-mono text-[var(--text-muted)]">
                      {formatDate(op.date)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
