export type TransactionType = '支出' | '收入' | '转账';
export interface Transaction {
  id: string; name: string; type: TransactionType; amount: number; date: string; account: string;
  category: string; subcategory: string; toAccount: string;
  tags: string[]; note: string;
}
export interface Draft extends Omit<Transaction, 'amount' | 'tags'> { amount: string; tags: string }
export const categories = ['餐饮','居住','交通','购物','生活服务','数字服务','医疗','宠物','娱乐','旅行','服饰','数码','礼物','日用品','工资','奖金','兼职','投资收益','其他'];
export function today(): string { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
export function newDraft(): Draft { return { id: crypto.randomUUID(), name: '', type: '支出', amount: '', date: today(), account: '', category: '', subcategory: '', toAccount: '', tags: '', note: '' }; }
export function toDraft(t: Transaction): Draft { return { ...t, amount: (t.amount / 100).toFixed(2), tags: t.tags.join(', ') }; }
export function toTransaction(d: Draft): Transaction {
 if (!d.name.trim()) throw new Error('请填写交易名称');
 const amount = Math.round(Number(d.amount) * 100);
 if (!d.date || !Number.isSafeInteger(amount) || amount <= 0 || amount > 99999999900) throw new Error('请填写日期和大于零的有效金额');
 if (d.type !== '转账' && !d.category) throw new Error('请选择一级分类');
 return { ...d, name: d.name.trim(), amount, toAccount: d.type === '转账' ? d.toAccount : '', tags: [...new Set(d.tags.split(/[,，]/).map(t => t.trim()).filter(Boolean))] };
}
export const money = (n: number) => '¥' + (n / 100).toLocaleString('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
