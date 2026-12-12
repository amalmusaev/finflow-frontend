import { useEffect, useMemo, useState } from 'react';
import { X, ChevronDown, Loader2, Trash2, AlertCircle } from 'lucide-react';
import { api } from '../api';
import type { Category, Currency, Operation, OperationType, Wallet } from '../api/types';
import {
  AVAILABLE_CURRENCIES,
  CURRENCY_SYMBOLS,
  cn,
  formatCurrency,
  getDefaultCurrency,
} from '../lib/utils';

interface OperationDrawerProps {
  isOpen: boolean;
  operation: Operation | null;
  preferredCurrency?: Currency;
  onClose: () => void;
  onSaved: () => void;
}

export function OperationDrawer({
  isOpen,
  operation,
  preferredCurrency,
  onClose,
  onSaved,
}: OperationDrawerProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [isLoadingMeta, setIsLoadingMeta] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [formData, setFormData] = useState<{
    type: OperationType;
    amount: string;
    date: string;
    description: string;
    categoryId: string;
    currency: Currency;
  }>({
    type: 'expense',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    description: '',
    categoryId: '',
    currency: getDefaultCurrency(),
  });

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    setConfirmDelete(false);

    let cancelled = false;
    setIsLoadingMeta(true);
    Promise.all([api.categories.getCategories(), api.wallet.getAllWallets()])
      .then(([catsRes, walletsRes]) => {
        if (cancelled) return;
        const loadedCats = catsRes.categories || [];
        setCategories(loadedCats);
        setWallets(walletsRes.wallets || []);

        if (operation) {
          setFormData({
            type: operation.type,
            amount: operation.amount,
            date: operation.date,
            description: operation.description,
            categoryId: operation.category_id,
            currency: operation.currency,
          });
        } else {
          const defaultType: OperationType = 'expense';
          const firstCat =
            loadedCats.find((c) => c.type === defaultType)?.id || loadedCats[0]?.id || '';
          setFormData({
            type: defaultType,
            amount: '',
            date: new Date().toISOString().split('T')[0],
            description: '',
            categoryId: firstCat,
            currency: preferredCurrency || getDefaultCurrency(),
          });
        }
      })
      .catch((err: any) => {
        if (!cancelled) setFormError(err.message || 'Не удалось загрузить справочники');
      })
      .finally(() => {
        if (!cancelled) setIsLoadingMeta(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, operation, preferredCurrency]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSaving, onClose]);

  const walletMap = useMemo(() => {
    const map = new Map<Currency, Wallet>();
    wallets.forEach((w) => map.set(w.currency, w));
    return map;
  }, [wallets]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === formData.type),
    [categories, formData.type]
  );

  if (!isOpen) return null;

  const handleTypeSwitch = (nextType: OperationType) => {
    setFormData((prev) => ({
      ...prev,
      type: nextType,
      categoryId: categories.find((c) => c.type === nextType)?.id || prev.categoryId,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const amountNum = parseFloat(formData.amount);
    if (!amountNum || amountNum <= 0) {
      setFormError('Введите корректную положительную сумму');
      return;
    }

    if (!formData.categoryId) {
      setFormError('Выберите категорию операции');
      return;
    }

    try {
      setIsSaving(true);
      if (operation) {
        await api.operations.updateOperation(operation.id, {
          description: formData.description.trim() || 'Без описания',
          amount: amountNum,
          type: formData.type,
          date: formData.date,
          category_id: formData.categoryId,
          currency: formData.currency,
        });
      } else {
        await api.operations.createOperation({
          description: formData.description.trim() || 'Без описания',
          amount: amountNum,
          type: formData.type,
          date: formData.date,
          category_id: formData.categoryId,
          currency: formData.currency,
        });
      }
      onSaved();
    } catch (err: any) {
      setFormError(err.message || 'Ошибка при сохранении операции');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!operation) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    try {
      setIsSaving(true);
      setFormError(null);
      await api.operations.deleteOperation(operation.id);
      onSaved();
    } catch (err: any) {
      setFormError(err.message || 'Не удалось удалить операцию');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/25 dark:bg-black/50 backdrop-blur-[2px] transition-opacity"
        onClick={() => !isSaving && onClose()}
      />

      {/* Right Slide-Over Panel */}
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 w-full max-w-md h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] shadow-2xl flex flex-col sm:rounded-l-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--border-subtle)] shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              {operation ? 'Редактировать операцию' : 'Новая операция'}
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {operation ? 'Изменение записи обновит баланс валюты' : 'Баланс выбранной валюты обновится автоматически'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => !isSaving && onClose()}
            className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer"
            title="Закрыть (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-5">
          {formError && (
            <div className="p-3 rounded-xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Pill Type Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={cn(
                'py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer',
                formData.type === 'expense'
                  ? 'bg-[var(--bg-surface)] text-[var(--accent-rose)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              Расход
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={cn(
                'py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer',
                formData.type === 'income'
                  ? 'bg-[var(--bg-surface)] text-[var(--accent-teal)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              Доход
            </button>
          </div>

          {/* Hero Amount Input */}
          <div className="p-4 rounded-2xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)]">
            <label className="block text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider mb-1.5">
              Сумма
            </label>
            <div className="flex items-baseline gap-2">
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={formData.amount}
                onChange={(e) => setFormData((prev) => ({ ...prev, amount: e.target.value }))}
                className="w-full bg-transparent text-3xl font-mono font-semibold tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                placeholder="0.00"
                autoFocus={!operation}
              />
              <span className="text-lg font-mono font-medium text-[var(--text-secondary)] shrink-0">
                {CURRENCY_SYMBOLS[formData.currency]}
              </span>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Описание
            </label>
            <input
              type="text"
              required
              maxLength={255}
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--border-control)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              placeholder="Например: ВкусВилл, Кофейня, Зарплата"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Категория
            </label>
            <div className="relative">
              <select
                required
                disabled={isLoadingMeta}
                value={formData.categoryId}
                onChange={(e) => setFormData((prev) => ({ ...prev, categoryId: e.target.value }))}
                className="w-full appearance-none pl-3.5 pr-10 py-2.5 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--border-control)] text-sm text-[var(--text-primary)] cursor-pointer disabled:opacity-60"
              >
                <option value="" disabled>
                  Выберите категорию
                </option>
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] pointer-events-none" />
            </div>
          </div>

          {/* Currency & Date Row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Валюта
              </label>
              <div className="relative">
                <select
                  required
                  value={formData.currency}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, currency: e.target.value as Currency }))
                  }
                  className="w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--border-control)] text-sm text-[var(--text-primary)] cursor-pointer"
                >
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
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] pointer-events-none" />
              </div>
              {walletMap.get(formData.currency) && (
                <p className="text-[11px] font-mono text-[var(--text-muted)] mt-1">
                  Баланс: {formatCurrency(walletMap.get(formData.currency)!.balance, formData.currency)}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Дата
              </label>
              <input
                type="date"
                required
                value={formData.date}
                onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
                className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--border-control)] text-sm font-mono text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="mt-auto pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
            {operation ? (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleDelete}
                className={cn(
                  'px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer',
                  confirmDelete
                    ? 'bg-[var(--accent-rose)] text-white'
                    : 'text-[var(--accent-rose)] hover:bg-[var(--accent-rose-soft)]'
                )}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{confirmDelete ? 'Подтвердить удаление' : 'Удалить'}</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors cursor-pointer"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={isSaving || isLoadingMeta}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-sm font-medium transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{operation ? 'Сохранить' : 'Добавить'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
