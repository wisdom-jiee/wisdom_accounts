import { useEffect, useMemo, useState } from 'react';
import type { Transaction } from '../types';
import { sortByDateDesc } from '../lib/ledger';
import RecordsTable from '../components/RecordsTable';

const PAGE_SIZE = 50;

export default function AllRecordsPage({
  records,
  onEdit,
  onDelete,
  onBackup,
}: {
  records: Transaction[];
  onEdit: (t: Transaction) => void;
  onDelete: (id: string) => void;
  onBackup: () => void;
}) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  const current = Math.min(page, pages);

  useEffect(() => {
    if (page > pages) setPage(pages);
  }, [page, pages]);

  const visible = useMemo(
    () => sortByDateDesc(records).slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    [records, current],
  );

  return (
    <>
      <div className="heading">
        <div>
          <div className="eyebrow">YOUR RECORDS</div>
          <h1>所有记录</h1>
          <p>按日期从近到远，查看每一笔收支。</p>
        </div>
        <button type="button" className="ghost" onClick={onBackup}>
          ↓ 备份数据
        </button>
      </div>
      <div className="tablebox">
        <RecordsTable records={visible} onEdit={onEdit} onDelete={onDelete} />
      </div>
      <div className="records-pagination">
        <span>
          共 {records.length} 条 · 第 {current} / {pages} 页
        </span>
        <div>
          <button type="button" className="ghost" disabled={current <= 1} onClick={() => setPage(current - 1)}>
            上一页
          </button>
          <button type="button" className="ghost" disabled={current >= pages} onClick={() => setPage(current + 1)}>
            下一页
          </button>
        </div>
      </div>
    </>
  );
}
