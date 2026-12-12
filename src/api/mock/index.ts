export * from './storage';
export * from './wallet';
export * from './categories';
export * from './operations';
export * from './analytics';
export * from './health';

import { mockWalletApi } from './wallet';
import { mockCategoriesApi } from './categories';
import { mockOperationsApi } from './operations';
import { mockAnalyticsApi } from './analytics';
import { mockHealthApi } from './health';

export const mockApi = {
  wallet: mockWalletApi,
  categories: mockCategoriesApi,
  operations: mockOperationsApi,
  analytics: mockAnalyticsApi,
  health: mockHealthApi,
};

export default mockApi;
