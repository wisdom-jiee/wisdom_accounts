import type { Transaction, Draft } from './types';
async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
 const response = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
 const result: unknown = await response.json();
 if (!response.ok) throw new Error(typeof result === 'object' && result !== null && 'error' in result ? String(result.error) : '请求失败');
 return result as T;
}
function checkNames<T extends {name:string}>(rows:T[]):T[] {
 if (rows.some(row => typeof row.name !== 'string')) throw new Error('当前服务尚未支持交易名称，请重新运行 start.bat 后刷新页面');
 return rows;
}
export interface ModelConfig { baseURL:string; model:string; hasKey:boolean; configured:boolean }
type ConfigInput = {baseURL:string; model:string; apiKey:string; clearKey:boolean};
export type GeneratedDraft = Draft & { warnings:string[] };
async function generateStream(text:string, today:string, categories:string[], onEvent:(event:{type:string;content?:string;message?:string})=>void):Promise<GeneratedDraft[]> {
 const response=await fetch('/api/model/generate-stream',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,today,categories})});
 if(!response.ok||!response.body)throw new Error('无法连接生成服务');
 const reader=response.body.getReader(), decoder=new TextDecoder();let buffer='', result:GeneratedDraft[]|undefined;
 const processLine=(line:string)=>{if(!line.trim())return;const event=JSON.parse(line);if(event.type==='error')throw new Error(event.message||'生成失败');if(event.type==='result')result=event.drafts;else onEvent(event)};
 try{while(true){const {value,done}=await reader.read();buffer+=decoder.decode(value,{stream:!done});let index;while((index=buffer.indexOf('\n'))!==-1){processLine(buffer.slice(0,index));buffer=buffer.slice(index+1)}if(done)break}if(buffer.trim())processLine(buffer);if(!result)throw new Error('响应中断，请重试');return checkNames(result)}finally{reader.releaseLock()}
}
export const api = {
 generateStream,
 config: () => request<ModelConfig>('/api/model/config'),
 saveConfig: (body: ConfigInput) => request<ModelConfig>('/api/model/config','PUT',body),
 clearConfig: () => request<ModelConfig>('/api/model/config','DELETE'),
 models: (body: ConfigInput) => request<string[]>('/api/model/models','POST',body),
 testModel: (body: ConfigInput) => request<{ok:boolean}>('/api/model/test','POST',body),
 generate: (text:string, today:string, categories:string[]) => request<GeneratedDraft[]>('/api/model/generate','POST',{text,today,categories}),
 list: () => request<Transaction[]>('/api/transactions').then(checkNames),
 create: (records: Transaction[]) => request<Transaction[]>('/api/transactions', 'POST', records),
 update: (record: Transaction) => request<Transaction>(`/api/transactions/${encodeURIComponent(record.id)}`, 'PUT', record),
 remove: (id: string) => request<{ok: boolean}>(`/api/transactions/${encodeURIComponent(id)}`, 'DELETE'),
};
