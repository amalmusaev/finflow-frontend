import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Filter,
  Plus,
  ChevronDown,
  Loader2,
  AlertCircle,
  RefreshCw,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  RotateCcw,
} from 'lucide-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { api } from '../api';
import type { Category, Currency, Operation, OperationType, Wallet } from '../api';
import {
  AVAILABLE_CURRENCIES,
  CURRENCY_SYMBOLS,
  cn,
  formatCurrency,
  formatDate,
} from '../lib/utils';
import { useQuickActions } from '../context/QuickActionContext';

export function Transactions() {
  const [searchParams] = useSearchParams();
  const initialCurrencyParam = searchParams.get('currency') as Currency | null;
  const { openCreateOperation, openEditOperation, refreshToken } = useQuickActions();

  const [operations, setOperations] = useState<Operation[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filters, setFilters] = useState<{
    type: 'all' | OperationType;
    currency: 'all' | Currency;
    categoryId: string;
    startDate: string;
    endDate: string;
  }>(() => ({
    type: 'all',
    currency:
      initialCurrencyParam && AVAILABLE_CURRENCIES.includes(initialCurrencyParam)
        ? initialCurrencyParam
        : 'all',
    categoryId: 'all',
    startDate: '',
    endDate: '',
  }));

  const parentRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const [opsRes, walletsRes, catsRes] = await Promise.all([
        api.operations.getAllOperations(),
        api.wallet.getAllWallets(),
        api.categories.getCategories(),
      ]);

      setOperations(opsRes.operations || []);
      setWallets(walletsRes.wallets || []);
      setCategories(catsRes.categories || []);
    } catch (err: any) {
      setError(err.message || 'Ошибка загрузки данных');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshToken]);

  const walletMap = useMemo(() => {
    const map = new Map<Currency, Wallet>();
    wallets.forEach((w) => map.set(w.currency, w));
    return map;
  }, [wallets]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const sortedOperations = useMemo(() => {
    return [...operations].sort((a, b) => b.date.localeCompare(a.date));
  }, [operations]);

  const filteredOperations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedOperations.filter((op) => {
      const catName = categoryMap.get(op.category_id)?.name || '';
      const matchesSearch =
        !q ||
        (op.description || '').toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q) ||
        op.currency.toLowerCase().includes(q);

      const matchesType = filters.type === 'all' || op.type === filters.type;
      const matchesCurrency = filters.currency === 'all' || op.currency === filters.currency;
      const matchesCategory = filters.categoryId === 'all' || op.category_id === filters.categoryId;
      const matchesStartDate = !filters.startDate || op.date >= filters.startDate;
      const matchesEndDate = !filters.endDate || op.date <= filters.endDate;

      return (
        matchesSearch &&
        matchesType &&
        matchesCurrency &&
        matchesCategory &&
        matchesStartDate &&
        matchesEndDate
      );
    });
  }, [sortedOperations, search, filters, categoryMap]);

  const rowVirtualizer = useVirtualizer({
    count: filteredOperations.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 58,
    overscan: 15,
  });

  const handleDatePreset = (preset: 'all' | 'today' | '7days' | '30days' | 'month') => {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    if (preset === 'all') {
      setFilters((prev) => ({ ...prev, startDate: '', endDate: '' }));
    } else if (preset === 'today') {
      setFilters((prev) => ({ ...prev, startDate: todayStr, endDate: todayStr }));
    } else if (preset === '7days') {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      setFilters((prev) => ({ ...prev, startDate: d.toISOString().split('T')[0], endDate: todayStr }));
    } else if (preset === '30days') {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      setFilters((prev) => ({ ...prev, startDate: d.toISOString().split('T')[0], endDate: todayStr }));
    } else if (preset === 'month') {
      const startOfMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      setFilters((prev) => ({ ...prev, startDate: startOfMonth, endDate: todayStr }));
    }
  };

  const handleResetFilters = () => {
    setFilters({
      type: 'all',
      currency: 'all',
      categoryId: 'all',
      startDate: '',
      endDate: '',
    });
    setSearch('');
  };

  const activeAdvancedFiltersCount = [
    filters.currency !== 'all',
    filters.categoryId !== 'all',
    Boolean(filters.startDate || filters.endDate),
  ].filter(Boolean).length;

  return (
    <div className="p-6 lg:p-8 h-full flex flex-col max-w-6xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
            Операции
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Найдено записей:{' '}
            <span className="font-mono font-medium text-[var(--text-primary)]">
              {filteredOperations.length}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="h-9 w-9 flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            title="Обновить список"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() =>
              openCreateOperation(filters.currency !== 'all' ? filters.currency : undefined)
            }
            className="h-9 flex items-center gap-2 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] px-4 rounded-xl transition-colors font-medium text-xs shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Новая операция</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-5 p-3.5 rounded-2xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] flex items-center justify-between text-xs font-medium">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={loadData} className="underline hover:no-underline ml-4 cursor-pointer">
            Повторить
          </button>
        </div>
      )}

      {/* Search + Quick Type Pills + Advanced Filters */}
      <div className="flex flex-col gap-3 mb-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Поиск по описанию, категории или валюте..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-10 pl-10 pr-14 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl focus:outline-none focus:border-[var(--border-control)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm shadow-xs"
            />
            <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] font-mono text-[10px] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
              ⌘K
            </span>
          </div>

          {/* Quick Type Tabs */}
          <div className="flex items-center bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-1 h-10 shadow-xs">
            {(
              [
                { key: 'all', label: 'Все' },
                { key: 'expense', label: 'Расходы' },
                { key: 'income', label: 'Доходы' },
              ] as const
            ).map((tab) => {
              const isActive = filters.type === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, type: tab.key }))}
                  className={cn(
                    'px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer',
                    isActive
                      ? 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsFilterOpen(!isFilterOpen)}
            className={cn(
              'h-10 flex items-center gap-2 px-3.5 rounded-xl border transition-colors text-xs font-medium shadow-xs cursor-pointer',
              isFilterOpen || activeAdvancedFiltersCount > 0
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border-transparent'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
            )}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Фильтры</span>
            {activeAdvancedFiltersCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-white/20">
                {activeAdvancedFiltersCount}
              </span>
            )}
          </button>
        </div>

        {isFilterOpen && (
          <div className="soft-card p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider mb-1.5">
                  Валюта
                </label>
                <div className="relative">
                  <select
                    value={filters.currency}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, currency: e.target.value as any }))
                    }
                    className="w-full appearance-none pl-3.5 pr-10 py-2 bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] rounded-xl focus:outline-none focus:border-[var(--border-control)] text-[var(--text-primary)] text-sm cursor-pointer"
                  >
                    <option value="all">Все валюты</option>
                    {AVAILABLE_CURRENCIES.map((curr) => {
                      const w = walletMap.get(curr);
                      return (
                        <option key={curr} value={curr}>
                          {curr} ({CURRENCY_SYMBOLS[curr]})
                          {w ? ` — ${formatCurrency(w.balance, curr)}` : ''}
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider mb-1.5">
                  Категория
                </label>
                <div className="relative">
                  <select
                    value={filters.categoryId}
                    onChange={(e) => setFilters((prev) => ({ ...prev, categoryId: e.target.value }))}
                    className="w-full appearance-none pl-3.5 pr-10 py-2 bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] rounded-xl focus:outline-none focus:border-[var(--border-control)] text-[var(--text-primary)] text-sm cursor-pointer"
                  >
                    <option value="all">Все категории ({categories.length})</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.type === 'income' ? 'Доход' : 'Расход'})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] pointer-events-none" />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
                  <Calendar className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-medium uppercase tracking-wider">Период:</span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={filters.startDate}
                    onChange={(e) => setFilters((prev) => ({ ...prev, startDate: e.target.value }))}
                    className="px-2.5 py-1.5 bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] rounded-lg text-xs font-mono text-[var(--text-primary)] focus:outline-none"
                    title="Дата от"
                  />
                  <span className="text-[var(--text-muted)] text-xs">—</span>
                  <input
                    type="date"
                    value={filters.endDate}
                    onChange={(e) => setFilters((prev) => ({ ...prev, endDate: e.target.value }))}
                    className="px-2.5 py-1.5 bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] rounded-lg text-xs font-mono text-[var(--text-primary)] focus:outline-none"
                    title="Дата до"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: 'today', label: 'Сегодня' },
                      { key: '7days', label: '7 дней' },
                      { key: '30days', label: '30 дней' },
                      { key: 'month', label: 'Этот месяц' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => handleDatePreset(p.key)}
                      className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs transition-colors cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {(activeAdvancedFiltersCount > 0 || filters.type !== 'all' || search) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors font-medium self-end md:self-center cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Сбросить</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Virtualized Soft Table */}
      <div className="flex-1 soft-card overflow-hidden flex flex-col min-h-0">
        {isLoading ? (
          <div className="flex-1 flex flex-col items-center justify-center text-[var(--text-muted)] py-16">
            <Loader2 className="w-7 h-7 animate-spin text-[var(--text-primary)] mb-3" />
            <p className="text-xs">Загрузка операций...</p>
          </div>
        ) : filteredOperations.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-[var(--text-muted)] py-16 px-4">
            <p className="text-sm font-medium text-[var(--text-primary)] mb-1">Записей не найдено</p>
            <p className="text-xs text-[var(--text-muted)] mb-4 text-center max-w-xs">
              {operations.length === 0
                ? 'Добавьте первую операцию дохода или расхода.'
                : 'Попробуйте сбросить параметры фильтрации или поисковый запрос.'}
            </p>
            {operations.length === 0 ? (
              <button
                type="button"
                onClick={() => openCreateOperation()}
                className="flex items-center gap-2 bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] px-4 py-2 rounded-xl hover:bg-[var(--accent-primary-hover)] transition-colors text-xs font-medium cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Новая операция</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3.5 py-1.5 rounded-xl bg-[var(--bg-surface-subtle)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
              >
                Сбросить фильтры
              </button>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="bg-[var(--bg-surface-subtle)]/70 border-b border-[var(--border-subtle)] text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)] grid grid-cols-12 px-5 py-3 items-center select-none shrink-0">
              <div className="col-span-5">Операция</div>
              <div className="col-span-2">Категория</div>
              <div className="col-span-1">Валюта</div>
              <div className="col-span-2 text-right">Сумма</div>
              <div className="col-span-2 text-right">Дата</div>
            </div>

            <div ref={parentRef} className="overflow-auto flex-1 relative">
              <div
                style={{
                  height: `${rowVirtualizer.getTotalSize()}px`,
                  width: '100%',
                  position: 'relative',
                }}
              >
                {rowVirtualizer.getVirtualItems().map((virtualRow) => {
                  const op = filteredOperations[virtualRow.index];
                  const category = categoryMap.get(op.category_id);
                  const isIncome = op.type === 'income';

                  return (
                    <div
                      key={op.id}
                      onClick={() => openEditOperation(op)}
                      className="hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer absolute top-0 left-0 w-full grid grid-cols-12 px-5 items-center border-b border-[var(--border-subtle)] text-sm"
                      style={{
                        height: `${virtualRow.size}px`,
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                    >
                      <div className="col-span-5 font-medium text-[var(--text-primary)] flex items-center gap-3 min-w-0 pr-3">
                        <span
                          className={cn(
                            'w-8 h-8 rounded-xl flex items-center justify-center shrink-0',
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
                        </span>
                        <span className="truncate">{op.description}</span>
                      </div>

                      <div className="col-span-2 whitespace-nowrap truncate pr-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] truncate max-w-full">
                          {category?.name || 'Без категории'}
                        </span>
                      </div>

                      <div className="col-span-1 text-xs font-mono text-[var(--text-muted)] whitespace-nowrap">
                        {op.currency}
                      </div>

                      <div
                        className={cn(
                          'col-span-2 text-right font-mono font-semibold tabular-nums text-sm whitespace-nowrap',
                          isIncome ? 'text-[var(--accent-teal)]' : 'text-[var(--text-primary)]'
                        )}
                      >
                        {isIncome ? '+' : '-'}
                        {formatCurrency(op.amount, op.currency)}
                      </div>

                      <div className="col-span-2 text-right text-xs font-mono text-[var(--text-muted)] whitespace-nowrap">
                        {formatDate(op.date)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
