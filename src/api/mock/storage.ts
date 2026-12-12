import type { Category, Currency, Operation, Wallet } from '../types';
import {
  wallets as initialWallets,
  categories as initialCategories,
  transactions as initialTransactions,
} from '../../lib/mockData';

const MOCK_WALLETS_KEY = 'finflow_mock_wallets_v3';
const MOCK_CATEGORIES_KEY = 'finflow_mock_categories_v2';
const MOCK_OPERATIONS_KEY = 'finflow_mock_operations_v3';

export function getMockWallets(): Wallet[] {
  try {
    const data = localStorage.getItem(MOCK_WALLETS_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback
  }

  const seeded: Wallet[] = initialWallets.map((w) => ({
    currency: w.currency as Currency,
    balance: String(w.balance),
    updated_at: w.updated_at,
  }));
  saveMockWallets(seeded);
  return seeded;
}

export function saveMockWallets(wallets: Wallet[]): void {
  localStorage.setItem(MOCK_WALLETS_KEY, JSON.stringify(wallets));
}

export function adjustMockWalletBalance(currency: Currency, delta: number): Wallet {
  const wallets = getMockWallets();
  const now = new Date().toISOString();
  const idx = wallets.findIndex((w) => w.currency === currency);

  if (idx !== -1) {
    const cur = parseFloat(wallets[idx].balance) || 0;
    const updated: Wallet = {
      ...wallets[idx],
      balance: (cur + delta).toFixed(2),
      updated_at: now,
    };
    wallets[idx] = updated;
    saveMockWallets(wallets);
    return updated;
  }

  const created: Wallet = {
    currency,
    balance: delta.toFixed(2),
    updated_at: now,
  };
  saveMockWallets([...wallets, created].sort((a, b) => a.currency.localeCompare(b.currency)));
  return created;
}

export function getMockCategories(): Category[] {
  try {
    const data = localStorage.getItem(MOCK_CATEGORIES_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback
  }

  const seeded: Category[] = initialCategories.map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type as Category['type'],
  }));
  saveMockCategories(seeded);
  return seeded;
}

export function saveMockCategories(categories: Category[]): void {
  localStorage.setItem(MOCK_CATEGORIES_KEY, JSON.stringify(categories));
}

export function getMockOperations(): Operation[] {
  try {
    const data = localStorage.getItem(MOCK_OPERATIONS_KEY);
    if (data) {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fallback
  }

  const seeded: Operation[] = initialTransactions.map((t) => ({
    id: t.id,
    description: t.description,
    amount: String(Math.abs(t.amount)),
    type: t.amount < 0 ? 'expense' : 'income',
    date: t.date.split('T')[0],
    category_id: t.categoryId,
    currency: (t.currency || 'RUB') as Currency,
  }));
  saveMockOperations(seeded);
  return seeded;
}

export function saveMockOperations(operations: Operation[]): void {
  localStorage.setItem(MOCK_OPERATIONS_KEY, JSON.stringify(operations));
}

export const delay = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));
