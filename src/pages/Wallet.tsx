import { useState, useEffect, useCallback } from 'react';
import {
  X,
  Loader2,
  AlertCircle,
  RefreshCw,
  Wallet as WalletIcon,
  ChevronDown,
  Pencil,
  Plus,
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

export function Wallet() {
  const [wallets, setWallets] = useState<WalletModel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCurrencyLocked, setIsCurrencyLocked] = useState(false);
  const [formCurrency, setFormCurrency] = useState<Currency>(getDefaultCurrency);
  const [formBalance, setFormBalance] = useState<string>('0.00');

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
  }, [loadWallets]);

  const handleOpenEdit = (wallet: WalletModel) => {
    setIsCurrencyLocked(true);
    setFormCurrency(wallet.currency);
    setFormBalance(wallet.balance);
    setIsModalOpen(true);
  };

  const handleOpenAdjustAny = () => {
    const defaultCurr = getDefaultCurrency();
    const existing = wallets.find((w) => w.currency === defaultCurr);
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
    const parsed = parseFloat(formBalance);
    if (Number.isNaN(parsed)) {
      alert('Пожалуйста, введите корректное числовое значение баланса');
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
      alert(`Ошибка при обновлении баланса: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-8 h-full flex flex-col max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-semibold text-mono-900 tracking-tight mb-1">Баланс</h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-mono-500">
            <span>
              Единый счёт по валютам • Активно:{' '}
              <strong className="font-mono text-mono-800 font-medium">{wallets.length}</strong>
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadWallets}
            disabled={isLoading}
            className="p-2 border border-mono-200 rounded-none hover:bg-mono-200 text-mono-600 transition-colors disabled:opacity-50"
            title="Обновить балансы"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleOpenAdjustAny}
            className="flex items-center gap-2 bg-mono-900 text-mono-50 px-4 py-2 rounded-none hover:bg-mono-800 transition-colors font-medium text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Установить баланс</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/30 rounded-none flex items-center justify-between text-rose-700 dark:text-rose-400">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span className="text-sm font-medium">{error}</span>
          </div>
          <button
            onClick={loadWallets}
            className="text-xs font-semibold underline hover:no-underline ml-4"
          >
            Повторить
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="flex-1 flex flex-col items-center justify-center text-mono-500 py-16">
          <Loader2 className="w-8 h-8 animate-spin text-mono-400 mb-3" />
          <p className="text-sm">Загрузка балансов...</p>
        </div>
      ) : wallets.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-mono-500 py-16 border border-dashed border-mono-200 rounded-none bg-mono-100/50">
          <WalletIcon className="w-12 h-12 text-mono-300 mb-3" />
          <h3 className="text-lg font-medium text-mono-800 mb-1">Валютные балансы пока не заданы</h3>
          <p className="text-sm text-mono-500 mb-4 text-center max-w-sm">
            Баланс создаётся автоматически при добавлении операции или может быть задан вручную.
          </p>
          <button
            onClick={handleOpenAdjustAny}
            className="flex items-center gap-2 bg-mono-900 text-mono-50 px-4 py-2 rounded-none hover:bg-mono-800 transition-colors text-sm font-medium"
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
                className={cn(
                  'bg-mono-50 border border-mono-200 hover:border-mono-400 rounded-none p-6 transition-all cursor-pointer group flex flex-col justify-between select-none'
                )}
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-semibold text-mono-900 uppercase bg-mono-200 px-2 py-0.5 rounded-none">
                        {wallet.currency}
                      </span>
                      <span className="text-xs font-mono text-mono-400">
                        {CURRENCY_SYMBOLS[wallet.currency]}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-mono-700 mt-2 truncate">
                      {CURRENCY_LABELS[wallet.currency] || wallet.currency}
                    </p>
                  </div>
                  <span className="p-1.5 text-mono-400 group-hover:text-mono-900 transition-colors">
                    <Pencil className="w-4 h-4" />
                  </span>
                </div>

                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-xs text-mono-500 font-medium">Текущий баланс</span>
                  <p
                    className={cn(
                      'text-2xl font-mono font-semibold tracking-tight',
                      balanceNum < 0 ? 'text-rose-600' : 'text-mono-900'
                    )}
                  >
                    {formatCurrency(balanceNum, wallet.currency)}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-mono-200/70 flex items-center justify-between text-[11px] font-mono text-mono-400">
                  <span>Обновлён</span>
                  <span>{formatDateTime(wallet.updated_at)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-mono-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-mono-50 rounded-none shadow-xl w-full max-w-md overflow-hidden flex flex-col border border-mono-200">
            <div className="flex items-center justify-between p-5 border-b border-mono-200">
              <h2 className="text-lg font-semibold text-mono-900">
                Корректировка баланса
              </h2>
              <button
                onClick={() => !isSaving && setIsModalOpen(false)}
                className="text-mono-500 hover:text-mono-900 transition-colors p-1 rounded-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
              <div>
                <label className="block text-sm font-medium text-mono-700 mb-1.5">Валюта</label>
                <div className="relative">
                  <select
                    disabled={isCurrencyLocked}
                    value={formCurrency}
                    onChange={(e) => handleModalCurrencyChange(e.target.value as Currency)}
                    className="w-full appearance-none pl-3 pr-10 py-2 bg-mono-50 border border-mono-200 rounded-none focus:outline-none focus:border-mono-400 focus:ring-1 focus:ring-mono-400 text-mono-900 text-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {AVAILABLE_CURRENCIES.map((curr) => (
                      <option key={curr} value={curr}>
                        {CURRENCY_LABELS[curr]}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-mono-500 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-mono-700 mb-1.5">
                  Новое значение баланса ({CURRENCY_SYMBOLS[formCurrency]})
                </label>
                <input
                  type="number"
                  required
                  step="0.01"
                  value={formBalance}
                  onChange={(e) => setFormBalance(e.target.value)}
                  className="w-full px-3 py-2 bg-mono-50 border border-mono-200 rounded-none focus:outline-none focus:border-mono-400 focus:ring-1 focus:ring-mono-400 text-mono-900 font-mono text-base"
                  placeholder="0.00"
                  autoFocus
                />
                <p className="text-xs text-mono-500 mt-1.5">
                  Ручная сверка устанавливает точный остаток для выбранной валюты. Операции доходов и расходов продолжают обновлять его автоматически.
                </p>
              </div>

              <div className="pt-4 mt-2 border-t border-mono-200 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-mono-600 hover:text-mono-900 transition-colors font-medium text-sm"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center gap-2 px-4 py-2 bg-mono-900 text-mono-50 rounded-none hover:bg-mono-800 transition-colors font-medium text-sm disabled:opacity-50"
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
