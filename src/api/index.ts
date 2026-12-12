export * from './types';
export * from './client';
export * from './wallet';
export * from './categories';
export * from './operations';
export * from './analytics';
export * from './health';

import { walletApi } from './wallet';
import { categoriesApi } from './categories';
import { operationsApi } from './operations';
import { analyticsApi } from './analytics';
import { healthApi } from './health';

import { mockWalletApi } from './mock/wallet';
import { mockCategoriesApi } from './mock/categories';
import { mockOperationsApi } from './mock/operations';
import { mockAnalyticsApi } from './mock/analytics';
import { mockHealthApi } from './mock/health';

export const isMockMode = String(import.meta.env.VITE_USE_MOCK).toLowerCase() === 'true';

export const api = isMockMode
  ? {
      wallet: mockWalletApi,
      categories: mockCategoriesApi,
      operations: mockOperationsApi,
      analytics: mockAnalyticsApi,
      health: mockHealthApi,
    }
  : {
      wallet: walletApi,
      categories: categoriesApi,
      operations: operationsApi,
      analytics: analyticsApi,
      health: healthApi,
    };

export default api;
