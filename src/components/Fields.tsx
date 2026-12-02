import { categories, type Draft, type TransactionType } from '../types';

export default function Fields({
  draft,
  onChange,
  accounts,
}: {
  draft: Draft;
  onChange: (d: Draft) => void;
  accounts: string[];
}) {
  const set = (key: keyof Draft, value: string) => onChange({ ...draft, [key]: value });
  const selectOptions = (values: string[], selected: string) =>
    [...new Set([...values, selected].filter(Boolean))];
  const id = (name: string) => `${draft.id}-${name}`;

  return (
    <div className="fields">
      <div className="field">
        <label htmlFor={id('type')}>
          类型 <span className="required">*</span>
        </label>
        <select
          id={id('type')}
          name="type"
          value={draft.type}
          onChange={(e) => set('type', e.target.value as TransactionType)}
        >
          <option>支出</option>
          <option>收入</option>
          <option>转账</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor={id('amount')}>
          金额 <span className="required">*</span>
        </label>
        <input
          id={id('amount')}
          name="amount"
          type="number"
          inputMode="decimal"
          min="0.01"
          max="999999999"
          step="0.01"
          required
          placeholder="0.00"
          value={draft.amount}
          onChange={(e) => set('amount', e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor={id('date')}>
          日期 <span className="required">*</span>
        </label>
        <input
          id={id('date')}
          name="date"
          type="date"
          required
          value={draft.date}
          onChange={(e) => set('date', e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor={id('account')}>
          账户 <span className="required">*</span>
        </label>
        <select
          id={id('account')}
          name="account"
          required
          value={draft.account}
          onChange={(e) => set('account', e.target.value)}
        >
          <option value="">请选择</option>
          {selectOptions(accounts, draft.account).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={id('category')}>
          一级分类 {draft.type !== '转账' && <span className="required">*</span>}
        </label>
        <select
          id={id('category')}
          name="category"
          value={draft.category}
          onChange={(e) => set('category', e.target.value)}
        >
          <option value="">请选择</option>
          {selectOptions(categories, draft.category).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={id('subcategory')}>二级分类</label>
        <input
          id={id('subcategory')}
          name="subcategory"
          placeholder="填写二级分类"
          value={draft.subcategory}
          onChange={(e) => set('subcategory', e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor={id('merchant')}>商户 / 对方</label>
        <input
          id={id('merchant')}
          name="merchant"
          placeholder="例如：瑞幸咖啡"
          value={draft.merchant}
          onChange={(e) => set('merchant', e.target.value)}
        />
      </div>
      {draft.type === '转账' && (
        <div className="field">
          <label htmlFor={id('toAccount')}>
            转入账户 <span className="required">*</span>
          </label>
          <select
            id={id('toAccount')}
            name="toAccount"
            value={draft.toAccount}
            onChange={(e) => set('toAccount', e.target.value)}
          >
            <option value="">请选择</option>
            {selectOptions(accounts, draft.toAccount).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
      )}
      <div className="field wide">
        <label htmlFor={id('tags')}>标签</label>
        <input
          id={id('tags')}
          name="tags"
          placeholder="多个标签用逗号分隔"
          value={draft.tags}
          onChange={(e) => set('tags', e.target.value)}
        />
      </div>
      <div className="field wide">
        <label htmlFor={id('note')}>备注</label>
        <input
          id={id('note')}
          name="note"
          placeholder="添加一点细节…"
          value={draft.note}
          onChange={(e) => set('note', e.target.value)}
        />
      </div>
    </div>
  );
}
