import { useState, type ReactNode } from 'react';
import { money, today, type Transaction, type TransactionType } from './types';
import './review.css';

type Dimension = '分类' | '二级分类' | '账户' | '商户' | '标签' | '日期';
const dimensions: Dimension[] = ['分类', '二级分类', '账户', '商户', '标签', '日期'];
const types: TransactionType[] = ['支出', '收入', '转账'];
const monthOf = (date: Date) => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0');

function keys(t: Transaction, dimension: Dimension, daily: boolean): string[] {
  switch (dimension) {
    case '分类': return [t.type === '转账' ? '账户转账' : t.category || '未分类'];
    case '二级分类': return [t.type === '转账' ? '账户转账' : (t.category || '未分类') + ' / ' + (t.subcategory || '未分子类')];
    case '账户': return [t.type === '转账' ? t.account + ' → ' + t.toAccount : t.account];
    case '商户': return [t.merchant || '未填商户'];
    case '标签': return t.tags.length ? [...new Set(t.tags)] : ['无标签'];
    case '日期': return [daily ? t.date : t.date.slice(0, 7)];
  }
}

export function Review({ records, renderRecords }: {
  records: Transaction[];
  renderRecords: (rows: Transaction[]) => ReactNode;
}) {
  const [period, setPeriod] = useState('month');
  const [type, setType] = useState<TransactionType>('支出');
  const [dimension, setDimension] = useState<Dimension>('分类');
  const [selection, setSelection] = useState('');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(25);
  const current = today();
  const now = new Date();
  const daily = period === 'month' || period === 'last';
  const prefix = period === 'all' ? '' : period === 'year' ? current.slice(0, 4)
    : period === 'last' ? monthOf(new Date(now.getFullYear(), now.getMonth() - 1, 1)) : current.slice(0, 7);
  const scoped = records.filter(t => t.date.startsWith(prefix));
  const sums = { 支出: 0, 收入: 0, 转账: 0 };
  for (const row of scoped) sums[row.type] += row.amount;
  const typed = scoped.filter(t => t.type === type);
  const groups = new Map<string, { count: number; total: number }>();
  for (const row of typed) {
    for (const key of keys(row, dimension, daily)) {
      const bucket = groups.get(key) ?? { count: 0, total: 0 };
      bucket.count++;
      bucket.total += row.amount;
      groups.set(key, bucket);
    }
  }
  const ranked = [...groups].sort(([a, x], [b, y]) =>
    dimension === '日期' ? b.localeCompare(a) : y.total - x.total || a.localeCompare(b, 'zh-CN'));
  const active = groups.has(selection) ? selection : '';
  const needle = query.trim().toLocaleLowerCase();
  const visible = typed.filter(t => (!active || keys(t, dimension, daily).includes(active)) &&
    [t.date, t.category, t.subcategory, t.account, t.toAccount, t.merchant, t.note, ...t.tags]
      .some(value => value.toLocaleLowerCase().includes(needle))).sort((a, b) => b.date.localeCompare(a.date));
  const subtotal = visible.reduce((sum, t) => sum + t.amount, 0);
  function resetDetails() { setSelection(''); setQuery(''); setLimit(25); }
  function selectGroup(key: string) { setSelection(key); setLimit(25); }

  return <section className="review">
    <div className="review-title"><h1>收支复盘</h1>
      <label>统计范围 <select value={period} onChange={e => { setPeriod(e.target.value); resetDetails(); }}>
        <option value="month">本月</option><option value="last">上月</option>
        <option value="year">本年</option><option value="all">全部时间</option>
      </select></label>
    </div>
    <section className="statement" aria-label="期间收支概览">
      <div className="balance"><span>期间结余</span><strong>{money(sums.收入 - sums.支出)}</strong>
        <small>{prefix || '全部时间'} · 共 {scoped.length} 笔记录</small></div>
      {(['收入', '支出'] as const).map(k => <div key={k} className="statement-figure">
        <span>总{k}</span><strong>{money(sums[k])}</strong></div>)}
    </section>
    <div className="review-types" role="group" aria-label="记录类型">{types.map(k =>
      <button key={k} aria-pressed={type === k} onClick={() => { setType(k); resetDetails(); }}>{k}</button>)}</div>
    <div className="review-body">
      <section className="breakdown">
        <div className="review-section-title"><h2>{type}分布</h2>
          <select aria-label="分组方式" value={dimension} onChange={e => { setDimension(e.target.value as Dimension); resetDetails(); }}>
            {dimensions.map(d => <option key={d} value={d}>按{d === '日期' ? daily ? '日' : '月' : d}</option>)}
          </select></div>
        {dimension === '标签' && <p className="review-note">同一笔记录可计入多个标签</p>}
        <button className="group-total" aria-pressed={!active} onClick={() => selectGroup('')}>全部{type}<b>{money(sums[type])}</b></button>
        <div className="rank-list">{ranked.map(([name, group]) => {
          const share = group.total / sums[type] * 100;
          return <button className="rank-item" key={name} aria-pressed={active === name}
            onClick={() => selectGroup(active === name ? '' : name)}>
            <span className="rank-line"><b>{name}</b><strong>{money(group.total)}</strong></span>
            <span className="rank-line rank-meta"><span>{group.count} 笔</span><span>{share.toFixed(1)}%</span></span>
            <span className="rank-track" aria-hidden="true"><i style={{width: share + '%'}}/></span>
          </button>;
        })}</div>
        {!ranked.length && <p className="review-blank">所选期间没有{type}记录</p>}
      </section>
      <section className="detail">
        <div className="review-section-title"><div><h2>{type}明细</h2>
          <p aria-live="polite">{active || '全部' + type} · {visible.length} 笔 · {money(subtotal)}</p></div>
          <input type="search" aria-label="搜索明细" placeholder="搜商户、分类、标签或备注" value={query}
            onChange={e => { setQuery(e.target.value); setLimit(25); }}/></div>
        {visible.length > 0 ? <div className="review-rows" key={[type, dimension, active, period].join('/')} >{renderRecords(visible.slice(0, limit))}</div>
          : <div className="review-blank">{query ? '没有找到匹配记录' : '所选范围内没有' + type + '记录'}
            {query && <button className="action" onClick={() => setQuery('')}>清除搜索</button>}</div>}
        {visible.length > limit && <button className="more-rows" onClick={() => setLimit(n => n + 25)}>再看 {Math.min(25, visible.length - limit)} 笔</button>}
      </section>
    </div>
  </section>;
}
