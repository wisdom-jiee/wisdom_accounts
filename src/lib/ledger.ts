import type { Transaction, TransactionType } from '../types';

export type PageKey = 'record' | 'review' | 'all' | 'settings';
export type ReviewPeriod = 'month' | 'last' | 'year' | 'all';

export function groupRecords(
  records: Transaction[],
  key: (t: Transaction) => string | string[],
): [string, number][] {
  const totals = new Map<string, number>();
  for (const t of records) {
    const value = key(t);
    for (const name of Array.isArray(value) ? value : [value]) {
      if (name) totals.set(name, (totals.get(name) || 0) + t.amount);
    }
  }
  return [...totals].sort((a, b) => b[1] - a[1]);
}

function monthPrefix(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function filterReviewRecords(
  records: Transaction[],
  period: ReviewPeriod,
  query: string,
): Transaction[] {
  const now = new Date();
  const currentMonth = monthPrefix(now);
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonth = monthPrefix(lastMonthDate);
  const year = String(now.getFullYear());
  const needle = query.trim().toLowerCase();

  return records.filter((t) => {
    const inPeriod =
      period === 'all' ||
      (period === 'year' && t.date.startsWith(year)) ||
      (period === 'month' && t.date.startsWith(currentMonth)) ||
      (period === 'last' && t.date.startsWith(lastMonth));
    if (!inPeriod) return false;
    if (!needle) return true;
    return [t.type, t.category, t.subcategory, t.account, t.toAccount, t.merchant, t.note, ...t.tags]
      .some((v) => v.toLowerCase().includes(needle));
  });
}

export function summarize(records: Transaction[]): { income: number; expense: number; balance: number } {
  const sum = (type: TransactionType) =>
    records.filter((t) => t.type === type).reduce((n, t) => n + t.amount, 0);
  const income = sum('收入');
  const expense = sum('支出');
  return { income, expense, balance: income - expense };
}

export function sortByDateDesc(records: Transaction[]): Transaction[] {
  return [...records].sort((a, b) => b.date.localeCompare(a.date));
}
