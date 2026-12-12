import { apiRequest } from './client';
import type { Currency, Wallet, WalletListResponse, WalletUpdate } from './types';

export const walletApi = {
  async getWallet(currency: Currency = 'RUB'): Promise<Wallet> {
    return apiRequest<Wallet>('/api/v1/wallet', {
      method: 'GET',
      params: { currency },
    });
  },

  async getAllWallets(): Promise<WalletListResponse> {
    return apiRequest<WalletListResponse>('/api/v1/wallet/all', {
      method: 'GET',
    });
  },

  async updateWallet(data: WalletUpdate): Promise<Wallet> {
    return apiRequest<Wallet>('/api/v1/wallet', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
};
