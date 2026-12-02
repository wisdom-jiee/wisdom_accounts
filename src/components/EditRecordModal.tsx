import { useEffect, type FormEvent } from 'react';
import type { Draft } from '../types';
import Fields from './Fields';

export default function EditRecordModal({
  draft,
  accounts,
  busy,
  onChange,
  onClose,
  onSubmit,
}: {
  draft: Draft;
  accounts: string[];
  busy: boolean;
  onChange: (d: Draft) => void;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="编辑记录"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>编辑记录</h2>
          <button type="button" className="icon-button" aria-label="关闭" onClick={onClose}>
            ×
          </button>
        </div>
        <form onSubmit={onSubmit}>
          <Fields draft={draft} accounts={accounts} onChange={onChange} />
          <div className="formfoot">
            <button className="ghost" type="button" onClick={onClose}>
              取消
            </button>
            <button className="primary" disabled={busy}>
              {busy ? '保存中…' : '保存修改'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
