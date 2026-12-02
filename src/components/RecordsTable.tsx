import { money, type Transaction } from '../types';
import { sortByDateDesc } from '../lib/ledger';

export default function RecordsTable({
  records,
  onEdit,
  onDelete,
}: {
  records: Transaction[];
  onEdit: (t: Transaction) => void;
  onDelete: (id: string) => void;
}) {
  if (!records.length) {
    return <div className="empty">还没有符合条件的记录，开始记录你的第一笔吧。</div>;
  }
  return (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            <th>日期</th>
            <th>分类 / 商户</th>
            <th>账户</th>
            <th>标签 / 备注</th>
            <th className="num">金额</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {sortByDateDesc(records).map((t) => (
            <tr key={t.id}>
              <td className="date-cell">{t.date}</td>
              <td>
                <b>
                  {t.type === '转账'
                    ? '账户转账'
                    : t.category + (t.subcategory ? ' / ' + t.subcategory : '')}
                </b>
                <br />
                <small>{t.merchant || '—'}</small>
              </td>
              <td>
                {t.account}
                {t.type === '转账' ? ' → ' + t.toAccount : ''}
              </td>
              <td>
                {t.tags.map((tag) => (
                  <span className="tag" key={tag}>
                    {tag}
                  </span>
                ))}{' '}
                <small>{t.note}</small>
              </td>
              <td className={t.type === '收入' ? 'amount-in num' : 'amount-out num'}>
                {t.type === '收入' ? '+' : t.type === '支出' ? '−' : ''}
                {money(t.amount)}
              </td>
              <td>
                <div className="row-actions">
                  <button type="button" className="action" onClick={() => onEdit(t)}>
                    编辑
                  </button>
                  <button type="button" className="action danger" onClick={() => onDelete(t.id)}>
                    删除
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
