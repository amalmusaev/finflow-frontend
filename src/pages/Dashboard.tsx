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
  CURRENCY_LABELS,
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
  BarTimelineChart,
  DonutChart,
  AreaTrendChart,
  CategoryProgressBarList,
  getCategoryColor,
  type TimelineDataPoint,
  type CategoryBreakdownItem,
} from '../components/dashboard/Charts';

export function Dashboard() {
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
  const [structureTab, setStructureTab] = useState<'expense' | 'income'>('expense');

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
  }, [loadData]);

  const walletMap = useMemo(() => new Map(wallets.map((w) => [w.currency, w])), [wallets]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // Operations sorted newest-first for the recent operations table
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

  // Key KPI totals: prefer backend /api/v1/analytics/summary when date range has both bounds,
  // otherwise compute client-side for all_time / open-ended custom ranges.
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

  // Timeline data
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

      // Keep continuous daily bars for <= 45 days; for longer ranges show active days to avoid bar crowding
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

  // Expense & Income Categories Breakdown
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
          color: getCategoryColor(idx + 5),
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
          color: getCategoryColor(idx + 5),
          count: val.count,
        };
      });
  }, [analyticsSummary, filteredOperations, totalIncome, categoryMap]);

  if (isLoading && operations.length === 0 && !analyticsSummary) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-mono-400 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-mono-900" />
        <span className="font-mono text-xs">Загрузка аналитических данных...</span>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8">
      {/* Top Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-mono-900 tracking-tight shrink-0">
          Дашборд
        </h1>

        {/* Global Filters: Currency & Date Range */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Currency Filter */}
          <div className="flex items-center gap-2 bg-mono-100 px-3.5 py-1.5 rounded-none border border-mono-200 shadow-xs h-9">
            <span className="text-xs font-mono text-mono-400 hidden sm:inline">Валюта:</span>
            <div className="relative flex items-center">
              <select
                value={selectedCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value as Currency)}
                className="appearance-none bg-transparent text-xs font-medium text-mono-900 pr-5 py-0.5 focus:outline-none cursor-pointer"
              >
                {AVAILABLE_CURRENCIES.map((curr) => {
                  const w = walletMap.get(curr);
                  return (
                    <option key={curr} value={curr} className="bg-mono-100 text-mono-900">
                      {curr} ({CURRENCY_SYMBOLS[curr]})
                      {w ? ` — ${formatCurrency(w.balance, curr)}` : ''}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-mono-500 pointer-events-none" />
            </div>
          </div>

          {/* Date Range Picker with Presets & Custom Dates */}
          <DateRangePicker range={dateRange} onChange={setDateRange} />

          <button
            onClick={loadData}
            className="p-2 rounded-none border border-mono-200 bg-mono-100 hover:bg-mono-200 text-mono-600 hover:text-mono-900 transition-colors shadow-xs"
            title="Обновить данные"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Error Alert if any */}
      {error && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-none text-rose-600 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Income */}
        <div className="bg-mono-50 border border-mono-200 rounded-none p-5 shadow-xs flex flex-col justify-between transition-all hover:border-mono-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-mono-500">Доходы за период</span>
            <div className="w-8 h-8 rounded-none bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-bold font-mono text-mono-900 tracking-tight whitespace-nowrap">
              {formatCurrency(totalIncome, selectedCurrency)}
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-[11px] font-mono">
              {incomeGrowth !== null ? (
                <span
                  className={cn(
                    "flex items-center font-medium",
                    incomeGrowth >= 0 ? "text-emerald-600" : "text-rose-600"
                  )}
                >
                  {incomeGrowth >= 0 ? '+' : ''}
                  {incomeGrowth.toFixed(1)}%
                </span>
              ) : (
                <span className="text-mono-400">—</span>
              )}
              <span className="text-mono-400">к прошл. периоду</span>
            </div>
          </div>
        </div>

        {/* Total Expenses */}
        <div className="bg-mono-50 border border-mono-200 rounded-none p-5 shadow-xs flex flex-col justify-between transition-all hover:border-mono-300">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-mono-500">Расходы за период</span>
            <div className="w-8 h-8 rounded-none bg-rose-500/10 text-rose-600 flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-bold font-mono text-mono-900 tracking-tight whitespace-nowrap">
              {formatCurrency(totalExpense, selectedCurrency)}
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-[11px] font-mono">
              {expenseGrowth !== null ? (
                <span
                  className={cn(
                    "flex items-center font-medium",
                    expenseGrowth <= 0 ? "text-emerald-600" : "text-rose-600"
                  )}
                >
                  {expenseGrowth > 0 ? '+' : ''}
                  {expenseGrowth.toFixed(1)}%
                </span>
              ) : (
                <span className="text-mono-400">—</span>
              )}
              <span className="text-mono-400">к прошл. периоду</span>
            </div>
          </div>
        </div>

        {/* Net Flow */}
        <div className="bg-mono-50 border border-mono-200 rounded-none p-5 shadow-xs flex flex-col justify-between transition-all hover:border-mono-300">
          <div>
            <span className="text-xs font-medium text-mono-500">Чистый денежный поток</span>
          </div>
          <div className="mt-4">
            <div
              className={cn(
                "text-2xl font-bold font-mono tracking-tight whitespace-nowrap",
                netFlow >= 0 ? "text-emerald-600" : "text-rose-600"
              )}
            >
              {netFlow > 0 ? '+' : ''}
              {formatCurrency(netFlow, selectedCurrency)}
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-[11px] font-mono text-mono-500">
              <span>Норма сбережений:</span>
              <span className="font-semibold text-mono-900">{savingsRate.toFixed(1)}%</span>
            </div>
          </div>
        </div>

        {/* Avg Daily Expense & Max Expense */}
        <div className="bg-mono-50 border border-mono-200 rounded-none p-5 shadow-xs flex flex-col justify-between transition-all hover:border-mono-300">
          <div>
            <span className="text-xs font-medium text-mono-500">Средний расход в день</span>
          </div>
          <div className="mt-4">
            <div className="text-2xl font-bold font-mono text-mono-900 tracking-tight whitespace-nowrap">
              {formatCurrency(avgDailyExpense, selectedCurrency)}
            </div>
            <div className="flex items-center justify-between mt-2 text-[11px] font-mono text-mono-400 gap-1">
              <span className="truncate">Макс. трата:</span>
              <span className="font-medium text-mono-700 whitespace-nowrap">
                {maxExpenseOp ? formatCurrency(maxExpenseOp.amount, selectedCurrency) : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Timeline Bar Chart */}
        <div className="lg:col-span-2 bg-mono-50 border border-mono-200 rounded-none p-6 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-bold text-mono-900 tracking-tight">
                Динамика доходов и расходов
              </h2>
              <p className="text-xs text-mono-500 mt-0.5">
                Поступления и списания по датам за период «{dateRange.label}» ({selectedCurrency})
              </p>
            </div>
            <span className="text-xs font-mono text-mono-500 bg-mono-200/60 px-2.5 py-1 rounded-none">
              {filteredOperations.length} опер.
            </span>
          </div>

          <BarTimelineChart data={timelineData} currency={selectedCurrency} height={270} />
        </div>

        {/* Structure Donut Chart */}
        <div className="bg-mono-50 border border-mono-200 rounded-none p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold text-mono-900 tracking-tight">
                {structureTab === 'expense' ? 'Структура расходов' : 'Структура доходов'}
              </h2>
              <p className="text-xs text-mono-500 mt-0.5">
                Распределение по категориям
              </p>
            </div>

            <div className="flex items-center bg-mono-200/70 p-0.5 rounded-none text-xs font-medium">
              <button
                type="button"
                onClick={() => setStructureTab('expense')}
                className={cn(
                  "px-2.5 py-1 rounded-none text-[11px] transition-all",
                  structureTab === 'expense'
                    ? "bg-mono-900 text-mono-50 shadow-xs"
                    : "text-mono-600 hover:text-mono-900"
                )}
              >
                Расходы
              </button>
              <button
                type="button"
                onClick={() => setStructureTab('income')}
                className={cn(
                  "px-2.5 py-1 rounded-none text-[11px] transition-all",
                  structureTab === 'income'
                    ? "bg-mono-900 text-mono-50 shadow-xs"
                    : "text-mono-600 hover:text-mono-900"
                )}
              >
                Доходы
              </button>
            </div>
          </div>

          <DonutChart
            items={structureTab === 'expense' ? expenseCategories : incomeCategories}
            totalAmount={structureTab === 'expense' ? totalExpense : totalIncome}
            currency={selectedCurrency}
            title={structureTab === 'expense' ? 'Расходы' : 'Доходы'}
            size={160}
          />
        </div>
      </div>

      {/* Second Row of Charts & Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-mono-50 border border-mono-200 rounded-none p-6 shadow-xs">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-bold text-mono-900 tracking-tight">
                Накопительный денежный поток
              </h2>
              <p className="text-xs text-mono-500 mt-0.5">
                Динамика изменения чистых сбережений (доходы минус расходы)
              </p>
            </div>
          </div>

          <AreaTrendChart data={timelineData} currency={selectedCurrency} height={230} />
        </div>

        <div className="bg-mono-50 border border-mono-200 rounded-none p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-mono-900 tracking-tight">
                Топ категорий трат
              </h2>
              <span className="text-[11px] font-mono text-mono-400">Рейтинг</span>
            </div>

            <CategoryProgressBarList
              items={expenseCategories}
              totalAmount={totalExpense}
              currency={selectedCurrency}
            />
          </div>

          {incomeCategories.length > 0 && (
            <div className="mt-6 pt-4 border-t border-mono-200">
              <div className="text-xs font-semibold text-mono-900 mb-2">Источники доходов:</div>
              <div className="space-y-1.5">
                {incomeCategories.slice(0, 3).map((item) => (
                  <div key={item.id} className="flex items-center justify-between text-xs font-mono gap-2">
                    <span className="text-mono-600 truncate min-w-0 flex-1">{item.name}</span>
                    <span className="text-emerald-600 font-medium whitespace-nowrap flex-shrink-0">
                      {formatCurrency(item.amount, selectedCurrency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Section: Currency Wallets Overview & Recent Operations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-mono-50 border border-mono-200 rounded-none p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-mono-900 tracking-tight">
                Валютные балансы
              </h2>
              <p className="text-xs text-mono-500 mt-0.5">
                Нажмите на валюту для переключения
              </p>
            </div>
            <Link
              to="/wallet"
              className="text-xs font-medium text-mono-600 hover:text-mono-900 flex items-center gap-1 transition-colors"
            >
              Управление <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {wallets.length === 0 ? (
            <div className="py-8 text-center text-mono-400 font-mono text-xs">
              Нет активных валютных балансов
            </div>
          ) : (
            <div className="space-y-2.5 mt-4">
              {wallets.map((w) => {
                const isSelected = selectedCurrency === w.currency;
                return (
                  <div
                    key={w.currency}
                    onClick={() => setSelectedCurrency(w.currency)}
                    className={cn(
                      "flex items-center justify-between p-3 rounded-none border transition-all cursor-pointer",
                      isSelected
                        ? "bg-mono-200/80 border-mono-400 shadow-xs"
                        : "bg-mono-50 border-mono-200 hover:bg-mono-200/40"
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-mono-900 font-mono">{w.currency}</div>
                      <div className="text-[10px] font-mono text-mono-400 truncate">
                        {CURRENCY_LABELS[w.currency] || w.currency}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0 pl-2">
                      <div className="text-xs font-bold font-mono text-mono-900 whitespace-nowrap">
                        {formatCurrency(w.balance, w.currency)}
                      </div>
                      {isSelected && (
                        <span className="text-[10px] font-mono text-mono-500 block">Фильтр активен</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Latest Operations Table of Period */}
        <div className="lg:col-span-2 bg-mono-50 border border-mono-200 rounded-none p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-mono-900 tracking-tight">
                  Операции выбранного периода
                </h2>
                <p className="text-xs text-mono-500 mt-0.5">
                  Показаны последние записи в {selectedCurrency} ({filteredOperations.length})
                </p>
              </div>
              <Link
                to="/"
                className="text-xs font-medium text-mono-600 hover:text-mono-900 flex items-center gap-1 transition-colors"
              >
                Все операции <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {filteredOperations.length === 0 ? (
              <div className="py-12 text-center text-mono-400 font-mono text-xs">
                Нет операций в {selectedCurrency} за период «{dateRange.label}»
              </div>
            ) : (
              <div className="divide-y divide-mono-200 overflow-hidden">
                {filteredOperations.slice(0, 6).map((op) => {
                  const cat = categoryMap.get(op.category_id);
                  const isIncome = op.type === 'income';

                  return (
                    <div
                      key={op.id}
                      className="py-3 flex items-center justify-between gap-4 hover:bg-mono-200/30 px-2 rounded-none transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={cn(
                            "w-8 h-8 rounded-none flex items-center justify-center flex-shrink-0",
                            isIncome ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-600"
                          )}
                        >
                          {isIncome ? (
                            <ArrowDownRight className="w-4 h-4" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-mono-900 truncate">
                            {op.description}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] font-mono text-mono-400">
                            <span>{formatDate(op.date)}</span>
                            <span>•</span>
                            <span className="truncate">{cat?.name || 'Без категории'}</span>
                            <span>•</span>
                            <span>{op.currency}</span>
                          </div>
                        </div>
                      </div>

                      <div
                        className={cn(
                          "text-xs font-bold font-mono flex-shrink-0 whitespace-nowrap",
                          isIncome ? "text-emerald-600" : "text-mono-900"
                        )}
                      >
                        {isIncome ? '+' : '-'}
                        {formatCurrency(op.amount, op.currency)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
