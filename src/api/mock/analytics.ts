import type {
  AnalyticsSummaryParams,
  AnalyticsSummaryResponse,
  CategoryGroup,
  TimelinePoint,
} from '../types';
import { delay, getMockOperations } from './storage';

export const mockAnalyticsApi = {
  async getSummary(params: AnalyticsSummaryParams): Promise<AnalyticsSummaryResponse> {
    await delay();
    const currency = params.currency || 'RUB';
    const allOps = getMockOperations().filter((op) => op.currency === currency);

    const start = new Date(params.start_date);
    const end = new Date(params.end_date);
    const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);

    const prevEnd = new Date(start);
    prevEnd.setDate(prevEnd.getDate() - 1);
    const prevStart = new Date(prevEnd);
    prevStart.setDate(prevStart.getDate() - days + 1);

    const pad = (n: number) => String(n).padStart(2, '0');
    const formatYMD = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const prevStartStr = formatYMD(prevStart);
    const prevEndStr = formatYMD(prevEnd);

    const operations = allOps.filter((op) => op.date >= params.start_date && op.date <= params.end_date);
    const prevOperations = allOps.filter((op) => op.date >= prevStartStr && op.date <= prevEndStr);

    let totalIncome = 0;
    let totalExpense = 0;
    let maxExpenseOp = null as AnalyticsSummaryResponse['summary']['max_expense_operation'];
    let maxExpenseAmt = -1;

    for (const op of operations) {
      const amt = Math.abs(parseFloat(op.amount) || 0);
      if (op.type === 'income') {
        totalIncome += amt;
      } else {
        totalExpense += amt;
        if (amt > maxExpenseAmt) {
          maxExpenseAmt = amt;
          maxExpenseOp = op;
        }
      }
    }

    const netFlow = totalIncome - totalExpense;
    const savingsRate = totalIncome > 0 ? (netFlow / totalIncome) * 100 : 0;
    const avgDailyExpense = days > 0 ? totalExpense / days : 0;

    let prevIncome = 0;
    let prevExpense = 0;
    for (const op of prevOperations) {
      const amt = Math.abs(parseFloat(op.amount) || 0);
      if (op.type === 'income') prevIncome += amt;
      else prevExpense += amt;
    }

    const hasPrevPeriod = prevOperations.length > 0;
    const incomeGrowth =
      prevIncome > 0 ? ((totalIncome - prevIncome) / prevIncome) * 100 : totalIncome > 0 ? 100 : 0;
    const expenseGrowth =
      prevExpense > 0 ? ((totalExpense - prevExpense) / prevExpense) * 100 : totalExpense > 0 ? 100 : 0;

    const timelineMap = new Map<string, { income: number; expense: number }>();
    const curr = new Date(start);
    while (curr <= end) {
      timelineMap.set(formatYMD(curr), { income: 0, expense: 0 });
      curr.setDate(curr.getDate() + 1);
    }

    for (const op of operations) {
      const point = timelineMap.get(op.date);
      if (!point) continue;
      const amt = Math.abs(parseFloat(op.amount) || 0);
      if (op.type === 'income') point.income += amt;
      else point.expense += amt;
    }

    const timeline: TimelinePoint[] = Array.from(timelineMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, vals]) => ({
        date,
        income: vals.income.toFixed(2),
        expense: vals.expense.toFixed(2),
      }));

    const expCatMap = new Map<string, { amount: number; count: number }>();
    const incCatMap = new Map<string, { amount: number; count: number }>();

    for (const op of operations) {
      const amt = Math.abs(parseFloat(op.amount) || 0);
      const target = op.type === 'expense' ? expCatMap : incCatMap;
      const existing = target.get(op.category_id) || { amount: 0, count: 0 };
      existing.amount += amt;
      existing.count += 1;
      target.set(op.category_id, existing);
    }

    const toSortedGroups = (m: Map<string, { amount: number; count: number }>): CategoryGroup[] =>
      Array.from(m.entries())
        .sort((a, b) => b[1].amount - a[1].amount)
        .map(([category_id, v]) => ({
          category_id,
          amount: v.amount.toFixed(2),
          count: v.count,
        }));

    return {
      summary: {
        total_income: totalIncome.toFixed(2),
        total_expense: totalExpense.toFixed(2),
        net_flow: netFlow.toFixed(2),
        savings_rate: savingsRate.toFixed(2),
        avg_daily_expense: avgDailyExpense.toFixed(2),
        max_expense_operation: maxExpenseOp,
      },
      comparisons: {
        has_previous_period: hasPrevPeriod,
        income_growth_percent: incomeGrowth.toFixed(2),
        expense_growth_percent: expenseGrowth.toFixed(2),
      },
      timeline,
      expenses_by_category: toSortedGroups(expCatMap),
      incomes_by_category: toSortedGroups(incCatMap),
    };
  },
};
