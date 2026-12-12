import { useState, useEffect, useCallback } from 'react';
import {
  Moon,
  Sun,
  ChevronDown,
  Plus,
  X,
  Trash2,
  Loader2,
  AlertCircle,
  RefreshCw,
  Pencil,
  Check,
} from 'lucide-react';
import { api } from '../api';
import type { Category, OperationType, Currency } from '../api';
import { CURRENCY_LABELS, cn } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function Settings() {
  const { theme, setTheme } = useTheme();

  const [defaultCurrency, setDefaultCurrency] = useState<Currency>(() => {
    return (localStorage.getItem('finflow_currency') as Currency) || 'RUB';
  });

  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [categoryType, setCategoryType] = useState<OperationType>('expense');
  const [modalError, setModalError] = useState<string | null>(null);

  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const res = await api.categories.getCategories();
      setCategories(res.categories || []);
    } catch (err: any) {
      setError(err.message || 'Ошибка загрузки категорий');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleCurrencyChange = (curr: Currency) => {
    setDefaultCurrency(curr);
    localStorage.setItem('finflow_currency', curr);
  };

  const handleOpenCreateCategory = () => {
    setModalError(null);
    setEditingCategory(null);
    setCategoryName('');
    setCategoryType('expense');
    setIsCategoryModalOpen(true);
  };

  const handleOpenEditCategory = (cat: Category) => {
    setModalError(null);
    setEditingCategory(cat);
    setCategoryName(cat.name);
    setCategoryType(cat.type);
    setIsCategoryModalOpen(true);
  };

  const handleConfirmDeleteCategory = async () => {
    if (!deletingCategory) return;
    try {
      await api.categories.deleteCategory(deletingCategory.id);
      setCategories((prev) => prev.filter((c) => c.id !== deletingCategory.id));
      setDeletingCategory(null);
    } catch (err: any) {
      setError(`Не удалось удалить категорию: ${err.message}`);
      setDeletingCategory(null);
    }
  };

  const handleSubmitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const name = categoryName.trim();
    if (!name) return;

    try {
      setIsSaving(true);
      if (editingCategory) {
        const updated = await api.categories.updateCategory(editingCategory.id, {
          name,
          type: categoryType,
        });
        setCategories((prev) => prev.map((c) => (c.id === editingCategory.id ? updated : c)));
      } else {
        const created = await api.categories.createCategory({
          name,
          type: categoryType,
        });
        setCategories((prev) => [...prev, created]);
      }
      setIsCategoryModalOpen(false);
      setEditingCategory(null);
      setCategoryName('');
    } catch (err: any) {
      setModalError(
        `Не удалось ${editingCategory ? 'сохранить' : 'создать'} категорию: ${err.message}`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const expenseCategories = categories.filter((c) => c.type === 'expense');
  const incomeCategories = categories.filter((c) => c.type === 'income');

  return (
    <div className="p-6 lg:p-8 h-full flex flex-col max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
            Настройки
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Внешний вид, валюта по умолчанию и категории
          </p>
        </div>
        <button
          type="button"
          onClick={loadCategories}
          disabled={isLoading}
          className="h-9 w-9 flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
          title="Обновить данные"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {error && (
        <div className="mb-5 p-3.5 rounded-2xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] flex items-center justify-between text-xs font-medium">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadCategories}
            className="underline hover:no-underline ml-4 cursor-pointer"
          >
            Повторить
          </button>
        </div>
      )}

      <div className="space-y-5 pb-8">
        {/* Appearance Section with Soft Atmospheric Light/Dark Previews */}
        <section className="soft-card p-6">
          <h2 className="text-base font-semibold text-[var(--text-primary)] mb-1">Внешний вид</h2>
          <p className="text-xs text-[var(--text-muted)] mb-4">
            Выберите тему оформления интерфейса Soft Atmospheric.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={cn(
                'p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3',
                theme === 'light'
                  ? 'border-[var(--accent-teal)] bg-[var(--bg-surface-subtle)]'
                  : 'border-[var(--border-subtle)] hover:bg-[var(--bg-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#F6F6F3] border border-black/10 flex items-center justify-center shrink-0">
                  <Sun className="w-5 h-5 text-[#141619]" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">Светлая</div>
                  <div className="text-xs text-[var(--text-muted)]">Тёплый алебастр</div>
                </div>
              </div>
              {theme === 'light' && (
                <span className="w-6 h-6 rounded-full bg-[var(--accent-teal)] text-white flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={cn(
                'p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3',
                theme === 'dark'
                  ? 'border-[var(--accent-teal)] bg-[var(--bg-surface-subtle)]'
                  : 'border-[var(--border-subtle)] hover:bg-[var(--bg-surface-subtle)]'
              )}
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#131418] border border-white/10 flex items-center justify-center shrink-0">
                  <Moon className="w-5 h-5 text-[#2DD4BF]" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">Тёмная</div>
                  <div className="text-xs text-[var(--text-muted)]">Мягкий графит</div>
                </div>
              </div>
              {theme === 'dark' && (
                <span className="w-6 h-6 rounded-full bg-[var(--accent-teal)] text-[#131418] flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </span>
              )}
            </button>
          </div>
        </section>

        {/* General Settings Section */}
        <section className="soft-card p-6">
          <h2 className="text-base font-semibold text-[var(--text-primary)] mb-1">
            Основные параметры
          </h2>
          <p className="text-xs text-[var(--text-muted)] mb-4">
            Валюта по умолчанию для новых операций и обзора финансов.
          </p>
          <div className="relative w-full sm:w-72">
            <select
              value={defaultCurrency}
              onChange={(e) => handleCurrencyChange(e.target.value as Currency)}
              className="w-full appearance-none bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] rounded-xl pl-3.5 pr-10 py-2.5 text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-control)] text-sm cursor-pointer"
            >
              {(Object.keys(CURRENCY_LABELS) as Currency[]).map((curr) => (
                <option key={curr} value={curr}>
                  {CURRENCY_LABELS[curr]}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)] pointer-events-none" />
          </div>
        </section>

        {/* Categories Section */}
        <section className="soft-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Категории операций
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Управление категориями для доходов и расходов.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenCreateCategory}
              className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent-primary-fg)] bg-[var(--accent-primary)] px-3.5 py-2 rounded-xl hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Добавить</span>
            </button>
          </div>

          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center text-[var(--text-muted)]">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--text-primary)] mb-2" />
              <span className="text-xs">Загрузка категорий...</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Expense Categories */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                  <h3 className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Расходы ({expenseCategories.length})
                  </h3>
                </div>
                {expenseCategories.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                    Нет категорий расходов
                  </p>
                ) : (
                  <ul className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                    {expenseCategories.map((c) => (
                      <li
                        key={c.id}
                        className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[var(--bg-surface-subtle)] border border-transparent hover:border-[var(--border-subtle)] transition-colors group"
                      >
                        <span className="text-sm font-medium text-[var(--text-primary)] truncate mr-2">
                          {c.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEditCategory(c)}
                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-1.5 rounded-lg hover:bg-[var(--bg-surface)] cursor-pointer"
                            title="Редактировать категорию"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingCategory(c)}
                            className="text-[var(--text-muted)] hover:text-[var(--accent-rose)] transition-colors p-1.5 rounded-lg hover:bg-[var(--bg-surface)] cursor-pointer"
                            title="Удалить категорию"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Income Categories */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                  <h3 className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Доходы ({incomeCategories.length})
                  </h3>
                </div>
                {incomeCategories.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                    Нет категорий доходов
                  </p>
                ) : (
                  <ul className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                    {incomeCategories.map((c) => (
                      <li
                        key={c.id}
                        className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[var(--bg-surface-subtle)] border border-transparent hover:border-[var(--border-subtle)] transition-colors group"
                      >
                        <span className="text-sm font-medium text-[var(--text-primary)] truncate mr-2">
                          {c.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEditCategory(c)}
                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-1.5 rounded-lg hover:bg-[var(--bg-surface)] cursor-pointer"
                            title="Редактировать категорию"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingCategory(c)}
                            className="text-[var(--text-muted)] hover:text-[var(--accent-rose)] transition-colors p-1.5 rounded-lg hover:bg-[var(--bg-surface)] cursor-pointer"
                            title="Удалить категорию"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/25 dark:bg-black/55 backdrop-blur-[2px]"
            onClick={() => !isSaving && setIsCategoryModalOpen(false)}
          />
          <div className="relative z-10 soft-card shadow-2xl w-full max-w-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--border-subtle)]">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {editingCategory ? 'Редактировать категорию' : 'Новая категория'}
              </h2>
              <button
                type="button"
                onClick={() => !isSaving && setIsCategoryModalOpen(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-subtle)] transition-colors p-1.5 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitCategory} className="p-6 flex flex-col gap-4">
              {modalError && (
                <div className="p-3 rounded-xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Тип операции
                </label>
                <div className="grid grid-cols-2 bg-[var(--bg-surface-subtle)] p-1 rounded-xl border border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setCategoryType('expense')}
                    className={cn(
                      'py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer',
                      categoryType === 'expense'
                        ? 'bg-[var(--bg-surface)] text-[var(--accent-rose)] shadow-2xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    Расход
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategoryType('income')}
                    className={cn(
                      'py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer',
                      categoryType === 'income'
                        ? 'bg-[var(--bg-surface)] text-[var(--accent-teal)] shadow-2xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    Доход
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Название категории
                </label>
                <input
                  type="text"
                  required
                  maxLength={128}
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] rounded-xl focus:outline-none focus:border-[var(--border-control)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm"
                  placeholder="Например: Продукты, Рестораны"
                  autoFocus
                />
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsCategoryModalOpen(false)}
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
                  <span>{editingCategory ? 'Сохранить' : 'Добавить'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deletingCategory)}
        title="Удалить категорию?"
        description={`Категория «${deletingCategory?.name || ''}» будет удалена. Продолжить?`}
        onConfirm={handleConfirmDeleteCategory}
        onCancel={() => setDeletingCategory(null)}
      />
    </div>
  );
}
