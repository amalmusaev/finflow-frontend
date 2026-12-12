import type { Currency, Wallet, WalletListResponse, WalletUpdate } from '../types';
import { delay, getMockWallets, saveMockWallets } from './storage';

export const mockWalletApi = {
  async getWallet(currency: Currency = 'RUB'): Promise<Wallet> {
    await delay();
    const wallets = getMockWallets();
    const existing = wallets.find((w) => w.currency === currency);
    if (existing) return existing;

    const created: Wallet = {
      currency,
      balance: '0.00',
      updated_at: new Date().toISOString(),
    };
    saveMockWallets([...wallets, created].sort((a, b) => a.currency.localeCompare(b.currency)));
    return created;
  },

  async getAllWallets(): Promise<WalletListResponse> {
    await delay();
    const wallets = getMockWallets().sort((a, b) => a.currency.localeCompare(b.currency));
    return { wallets };
  },

  async updateWallet(data: WalletUpdate): Promise<Wallet> {
    await delay();
    const currency: Currency = data.currency || 'RUB';
    const balanceNum = parseFloat(String(data.balance)) || 0;
    const now = new Date().toISOString();

    const wallets = getMockWallets();
    const idx = wallets.findIndex((w) => w.currency === currency);
    const updated: Wallet = {
      currency,
      balance: balanceNum.toFixed(2),
      updated_at: now,
    };

    if (idx !== -1) {
      wallets[idx] = updated;
      saveMockWallets(wallets);
    } else {
      saveMockWallets([...wallets, updated].sort((a, b) => a.currency.localeCompare(b.currency)));
    }
    return updated;
  },
};
