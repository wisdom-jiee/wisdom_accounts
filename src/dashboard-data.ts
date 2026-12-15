import type { Transaction } from './types';
export type Granularity = 'day' | 'month' | 'year';
export type ChartMode = 'balance' | 'expense' | 'tag' | 'category' | 'subcategory';
export type Bucket = { start: string; end: string; label: string; values: number[]; balance: number };
const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const ranges: Record<Granularity, number[]> = {
 day: [7, 14, 30, 60, 90, 180, 365],
 month: [3, 6, 12, 24, 36, 60, 120],
 year: [2, 3, 5, 10, 15, 20],
};
export const defaultRange = {day: 30, month: 12, year: 5};

// Count the offset in days, months or years so resizing keeps the right edge fixed.
export function makeBuckets(grain: Granularity, offset: number, now = new Date(), count = defaultRange[grain]): Bucket[] {
 const anchor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
 if (grain === 'month') anchor.setDate(1);
 if (grain === 'year') { anchor.setMonth(0); anchor.setDate(1); }
 const shift = (date: Date, n: number) => { const d = new Date(date); if(grain==='day') d.setDate(d.getDate()+n); else if(grain==='month') d.setMonth(d.getMonth()+n); else d.setFullYear(d.getFullYear()+n); return d; };
 return Array.from({length:count},(_,i)=>{ const d=shift(anchor, -offset-count+1+i), end=shift(d,1); return {start:dateKey(d),end:dateKey(end),label:grain==='day'?`${d.getMonth()+1}/${d.getDate()}`:grain==='month'?`${d.getFullYear()}/${d.getMonth()+1}`:`${d.getFullYear()}`,values:[],balance:0}; });
}
export function balanceBuckets(months: number, now = new Date()): Bucket[] {
 const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
 const start = new Date(end.getFullYear(), end.getMonth()-months, 1);
 const lastDay = new Date(start.getFullYear(), start.getMonth()+1, 0).getDate();
 start.setDate(Math.min(end.getDate(), lastDay));
 const result: Bucket[] = [];
 for (const d = new Date(start); d <= end; d.setDate(d.getDate()+1)) {
  const next = new Date(d); next.setDate(next.getDate()+1);
  result.push({start:dateKey(d), end:dateKey(next), label:`${d.getMonth()+1}/${d.getDate()}`, values:[], balance:0});
 }
 return result;
}
export function chartData(records: Transaction[], grain: Granularity, offset: number, mode: ChartMode, selected: string[], now = new Date(), balanceMonths?: number, count = defaultRange[grain]): Bucket[] {
 const buckets=mode==='balance' && balanceMonths ? balanceBuckets(balanceMonths,now) : makeBuckets(grain,offset,now,count); let balance=records.filter(r=>r.date<buckets[0].start).reduce((sum,r)=>sum+(r.type==='收入'?r.amount:r.type==='支出'?-r.amount:0),0);
 for(const bucket of buckets){const rows=records.filter(r=>r.date>=bucket.start && r.date<bucket.end);balance+=rows.reduce((sum,r)=>sum+(r.type==='收入'?r.amount:r.type==='支出'?-r.amount:0),0);bucket.balance=balance;const expenses=rows.filter(r=>r.type==='支出');bucket.values=mode==='expense'?[expenses.reduce((sum,r)=>sum+r.amount,0)]:selected.map(key=>expenses.reduce((sum,r)=>sum+((mode==='tag'?r.tags.includes(key):mode==='category'?r.category===key:JSON.stringify([r.category,r.subcategory])===key)?r.amount:0),0));}
 return buckets;
}
