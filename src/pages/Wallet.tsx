import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  X,
  Loader2,
  AlertCircle,
  RefreshCw,
  Wallet as WalletIcon,
  ChevronDown,
  Pencil,
  Plus,
  ArrowRight,
} from 'lucide-react';
import { api } from '../api';
import type { Currency, Wallet as WalletModel } from '../api';
import {
  AVAILABLE_CURRENCIES,
  CURRENCY_LABELS,
  CURRENCY_SYMBOLS,
  formatCurrency,
  formatDateTime,
  getDefaultCurrency,
  cn,
} from '../lib/utils';
import { useQuickActions } from '../context/QuickActionContext';

export function Wallet() {
  const { refreshToken } = useQuickActions();
  const [wallets, setWallets] = useState<WalletModel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCurrencyLocked, setIsCurrencyLocked] = useState(false);
  const [formCurrency, setFormCurrency] = useState<Currency>(getDefaultCurrency);
  const [formBalance, setFormBalance] = useState<string>('0.00');
  const [formError, setFormError] = useState<string | null>(null);

  const loadWallets = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await api.wallet.getAllWallets();
      setWallets(res.wallets || []);
    } catch (err: any) {
      setError(err.message || 'Ошибка загрузки балансов');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWallets();
  }, [loadWallets, refreshToken]);

  const handleOpenEdit = (wallet: WalletModel) => {
    setFormError(null);
    setIsCurrencyLocked(true);
    setFormCurrency(wallet.currency);
    setFormBalance(wallet.balance);
    setIsModalOpen(true);
  };

  const handleOpenAdjustAny = () => {
    const defaultCurr = getDefaultCurrency();
    const existing = wallets.find((w) => w.currency === defaultCurr);
    setFormError(null);
    setIsCurrencyLocked(false);
    setFormCurrency(defaultCurr);
    setFormBalance(existing ? existing.balance : '0.00');
    setIsModalOpen(true);
  };

  const handleModalCurrencyChange = (currency: Currency) => {
    setFormCurrency(currency);
    const existing = wallets.find((w) => w.currency === currency);
    setFormBalance(existing ? existing.balance : '0.00');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = parseFloat(formBalance);
    if (Number.isNaN(parsed)) {
      setFormError('Введите корректное числовое значение баланса');
      return;
    }

    try {
      setIsSaving(true);
      const updated = await api.wallet.updateWallet({
        currency: formCurrency,
        balance: parsed.toFixed(2),
      });
      setWallets((prev) => {
        const exists = prev.some((w) => w.currency === updated.currency);
        const next = exists
          ? prev.map((w) => (w.currency === updated.currency ? updated : w))
          : [...prev, updated];
        return next.sort((a, b) => a.currency.localeCompare(b.currency));
      });
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Ошибка при обновлении баланса');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-6 lg:p-8 h-full flex flex-col max-w-6xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
            Баланс
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Единый счёт по валютам • Активно:{' '}
            <strong className="font-mono font-medium text-[var(--text-primary)]">
              {wallets.length}
            </strong>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadWallets}
            disabled={isLoading}
            className="h-9 w-9 flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
            title="Обновить балансы"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleOpenAdjustAny}
            className="h-9 flex items-center gap-2 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] px-4 rounded-xl transition-colors font-medium text-xs shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Установить баланс</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-5 p-3.5 rounded-2xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] flex items-center justify-between text-xs font-medium">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={loadWallets} className="underline hover:no-underline ml-4 cursor-pointer">
            Повторить
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="flex-1 flex flex-col items-center justify-center text-[var(--text-muted)] py-16">
          <Loader2 className="w-7 h-7 animate-spin text-[var(--text-primary)] mb-3" />
          <p className="text-xs">Загрузка балансов...</p>
        </div>
      ) : wallets.length === 0 ? (
        <div className="flex-1 soft-card flex flex-col items-center justify-center text-[var(--text-muted)] py-16 px-4">
          <div className="w-12 h-12 rounded-2xl bg-[var(--bg-surface-subtle)] flex items-center justify-center mb-3">
            <WalletIcon className="w-6 h-6 text-[var(--text-muted)]" />
          </div>
          <h3 className="text-base font-semibold text-[var(--text-primary)] mb-1">
            Валютные балансы пока не заданы
          </h3>
          <p className="text-xs text-[var(--text-muted)] mb-4 text-center max-w-sm">
            Баланс создаётся автоматически при добавлении операции или может быть задан вручную.
          </p>
          <button
            type="button"
            onClick={handleOpenAdjustAny}
            className="flex items-center gap-2 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] px-4 py-2 rounded-xl transition-colors text-xs font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Установить баланс</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {wallets.map((wallet) => {
            const balanceNum = parseFloat(wallet.balance) || 0;
            return (
              <div
                key={wallet.currency}
                onClick={() => handleOpenEdit(wallet)}
                className="soft-card-interactive p-6 cursor-pointer group flex flex-col justify-between select-none"
              >
                <div className="flex justify-between items-start mb-5">
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-semibold text-[var(--text-primary)] uppercase bg-[var(--bg-surface-subtle)] px-2.5 py-1 rounded-full">
                        {wallet.currency}
                      </span>
                      <span className="text-xs font-mono text-[var(--text-muted)]">
                        {CURRENCY_SYMBOLS[wallet.currency]}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[var(--text-secondary)] mt-2.5 truncate">
                      {CURRENCY_LABELS[wallet.currency] || wallet.currency}
                    </p>
                  </div>
                  <span className="p-2 rounded-xl text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:bg-[var(--bg-surface-subtle)] transition-colors">
                    <Pencil className="w-4 h-4" />
                  </span>
                </div>

                <div>
                  <span className="text-[11px] text-[var(--text-muted)] font-medium block mb-1">
                    Текущий баланс
                  </span>
                  <p
                    className={cn(
                      'text-2xl font-mono font-semibold tabular-nums tracking-tight',
                      balanceNum < 0 ? 'text-[var(--accent-rose)]' : 'text-[var(--text-primary)]'
                    )}
                  >
                    {formatCurrency(balanceNum, wallet.currency)}
                  </p>
                </div>

                <div className="mt-5 pt-3.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span className="font-mono">{formatDateTime(wallet.updated_at)}</span>
                  <Link
                    to={`/transactions?currency=${wallet.currency}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    <span>Операции</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/25 dark:bg-black/55 backdrop-blur-[2px]"
            onClick={() => !isSaving && setIsModalOpen(false)}
          />
          <div className="relative z-10 soft-card shadow-2xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--border-subtle)]">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                Корректировка баланса
              </h2>
              <button
                type="button"
                onClick={() => !isSaving && setIsModalOpen(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors p-1.5 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
              {formError && (
                <div className="p-3 rounded-xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Валюта
                </label>
                <div className="relative">
                  <select
                    disabled={isCurrencyLocked}
                    value={formCurrency}
                    onChange={(e) => handleModalCurrencyChange(e.target.value as Currency)}
                    className="w-full appearance-none pl-3.5 pr-10 py-2.5 bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] rounded-xl focus:outline-none focus:border-[var(--border-control)] text-[var(--text-primary)] text-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {AVAILABLE_CURRENCIES.map((curr) => (
                      <option key={curr} value={curr}>
                        {CURRENCY_LABELS[curr]}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Новое значение баланса ({CURRENCY_SYMBOLS[formCurrency]})
                </label>
                <input
                  type="number"
                  required
                  step="0.01"
                  value={formBalance}
                  onChange={(e) => setFormBalance(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] rounded-xl focus:outline-none focus:border-[var(--border-control)] text-[var(--text-primary)] font-mono text-lg tabular-nums"
                  placeholder="0.00"
                  autoFocus
                />
                <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed">
                  Ручная сверка устанавливает точный остаток для выбранной валюты. Операции доходов и расходов продолжают обновлять его автоматически.
                </p>
              </div>

              <div className="pt-4 mt-1 border-t border-[var(--border-subtle)] flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] transition-colors font-medium text-sm cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-2 px-5 py-2 bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] rounded-xl transition-colors font-medium text-sm disabled:opacity-50 cursor-pointer"
                >
                  {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Сохранить</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
