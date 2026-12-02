import { useMemo, useState } from 'react';
import { money, type Transaction } from '../types';
import { filterReviewRecords, groupRecords, summarize, type ReviewPeriod } from '../lib/ledger';
import BarPanel from '../components/BarPanel';
import RecordsTable from '../components/RecordsTable';

export default function ReviewPage({
  records,
  onEdit,
  onDelete,
}: {
  records: Transaction[];
  onEdit: (t: Transaction) => void;
  onDelete: (id: string) => void;
}) {
  const [period, setPeriod] = useState<ReviewPeriod>('month');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => filterReviewRecords(records, period, query),
    [records, period, query],
  );
  const { income, expense, balance } = summarize(filtered);
  const expenses = filtered.filter((t) => t.type === '支出');

  return (
    <>
      <div className="heading">
        <div>
          <div className="eyebrow">A CLEARER PICTURE</div>
          <h1>你的收支，一目了然。</h1>
          <p>从不同角度，看看这段时间的生活。</p>
        </div>
        <div className="filters">
          <label className="sr-only" htmlFor="review-period">
            时间范围
          </label>
          <select
            id="review-period"
            value={period}
            onChange={(e) => setPeriod(e.target.value as ReviewPeriod)}
          >
            <option value="month">本月</option>
            <option value="last">上月</option>
            <option value="year">本年</option>
            <option value="all">全部时间</option>
          </select>
          <label className="sr-only" htmlFor="review-query">
            筛选记录
          </label>
          <input
            id="review-query"
            placeholder="筛选分类、商户、账户或标签"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="cards">
        <div className="card highlight">
          <span>结余 · 收入减支出</span>
          <strong>{money(balance)}</strong>
        </div>
        <div className="card">
          <span>总收入</span>
          <strong>{money(income)}</strong>
        </div>
        <div className="card">
          <span>总支出</span>
          <strong>{money(expense)}</strong>
        </div>
      </div>

      <div className="review-grid">
        <BarPanel
          title="支出分类"
          subtitle="钱花在了哪里"
          values={groupRecords(expenses, (t) => t.category + (t.subcategory ? ' / ' + t.subcategory : ''))}
        />
        <BarPanel
          title="支出趋势"
          subtitle="按月查看支出"
          values={groupRecords(expenses, (t) => t.date.slice(0, 7)).sort((a, b) =>
            a[0].localeCompare(b[0]),
          )}
        />
        <BarPanel title="商户排行" subtitle="常去的地方" values={groupRecords(expenses, (t) => t.merchant)} />
        <BarPanel title="账户支出" subtitle="钱从哪里流出" values={groupRecords(expenses, (t) => t.account)} />
        <BarPanel
          title="标签分析"
          subtitle="一笔记录可有多个标签，金额可能重叠"
          values={groupRecords(expenses, (t) => t.tags)}
        />
      </div>

      <section className="panel review-table">
        <h3>当前范围的记录 · {filtered.length} 笔</h3>
        <RecordsTable records={filtered} onEdit={onEdit} onDelete={onDelete} />
      </section>
    </>
  );
}
