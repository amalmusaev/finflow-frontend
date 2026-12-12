import { apiRequest } from './client';
import type { AnalyticsSummaryParams, AnalyticsSummaryResponse } from './types';

export const analyticsApi = {
  async getSummary(params: AnalyticsSummaryParams): Promise<AnalyticsSummaryResponse> {
    return apiRequest<AnalyticsSummaryResponse>('/api/v1/analytics/summary', {
      method: 'GET',
      params: params as unknown as Record<string, string | number | boolean | null | undefined>,
    });
  },
};
