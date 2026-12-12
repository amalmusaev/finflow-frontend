export type Currency = 'RUB' | 'USD' | 'EUR' | 'BYN' | 'KZT' | 'CNY' | 'UZS';

export type OperationType = 'expense' | 'income';

export interface Wallet {
  currency: Currency;
  balance: string;
  updated_at: string;
}

export interface WalletListResponse {
  wallets: Wallet[];
}

export interface WalletUpdate {
  balance: number | string;
  currency?: Currency;
}

export interface Category {
  id: string;
  name: string;
  type: OperationType;
}

export interface CategoryCreate {
  name: string;
  type: OperationType;
}

export interface CategoryUpdate {
  name?: string | null;
  type?: OperationType | null;
}

export interface CategoryListResponse {
  categories: Category[];
}

export interface CategoryFilters {
  type?: OperationType | null;
  offset?: number;
  limit?: number;
}

export interface Operation {
  id: string;
  description: string;
  amount: string;
  type: OperationType;
  date: string; // YYYY-MM-DD
  category_id: string;
  currency: Currency;
}

export interface OperationCreate {
  description: string;
  amount: number | string;
  type: OperationType;
  date: string; // YYYY-MM-DD
  category_id: string;
  currency?: Currency;
}

export interface OperationUpdate {
  description?: string | null;
  amount?: number | string | null;
  type?: OperationType | null;
  date?: string | null; // YYYY-MM-DD
  category_id?: string | null;
  currency?: Currency | null;
}

export interface OperationListResponse {
  operations: Operation[];
}

export interface OperationFilters {
  currency?: Currency | null;
  category_id?: string | null;
  type?: OperationType | null;
  from_date?: string | null;
  to_date?: string | null;
  limit?: number;
  offset?: number;
}

export interface SummaryMetrics {
  total_income: string;
  total_expense: string;
  net_flow: string;
  savings_rate: string;
  avg_daily_expense: string;
  max_expense_operation: Operation | null;
}

export interface Comparisons {
  has_previous_period: boolean;
  income_growth_percent: string;
  expense_growth_percent: string;
}

export interface TimelinePoint {
  date: string; // YYYY-MM-DD
  income: string;
  expense: string;
}

export interface CategoryGroup {
  category_id: string;
  amount: string;
  count: number;
}

export interface AnalyticsSummaryResponse {
  summary: SummaryMetrics;
  comparisons: Comparisons;
  timeline: TimelinePoint[];
  expenses_by_category: CategoryGroup[];
  incomes_by_category: CategoryGroup[];
}

export interface AnalyticsSummaryParams {
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  currency?: Currency;
}

export interface HealthResponse {
  status?: string;
  app?: string;
  version?: string;
  [key: string]: string | undefined;
}

export interface ApiValidationError {
  loc?: (string | number)[];
  msg: string;
  type?: string;
}

export interface ApiErrorResponse {
  detail?: string | ApiValidationError[];
  message?: string;
}
