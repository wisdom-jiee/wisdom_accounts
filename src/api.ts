import type { Transaction } from './types';
async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
 const response = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
 const result: unknown = await response.json();
 if (!response.ok) throw new Error(typeof result === 'object' && result !== null && 'error' in result ? String(result.error) : '请求失败');
 return result as T;
}
export const api = {
 list: () => request<Transaction[]>('/api/transactions'),
 create: (records: Transaction[]) => request<Transaction[]>('/api/transactions', 'POST', records),
 update: (record: Transaction) => request<Transaction>(`/api/transactions/${encodeURIComponent(record.id)}`, 'PUT', record),
 remove: (id: string) => request<{ok: boolean}>(`/api/transactions/${encodeURIComponent(id)}`, 'DELETE'),
};
