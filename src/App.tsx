import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, type ModelConfig } from './api';
import ModelPicker from './ModelPicker';
import { flushSync } from 'react-dom';
import { categories, money, today, toDraft, toTransaction, type Draft, type Transaction, type TransactionType } from './types';
import './style.css';
import EntryHero from './EntryHero';
import TopNav, {type PageKey} from './components/TopNav';
import { Review } from './Review';
import Dashboard from './Dashboard';

function Fields({draft, onChange}: {draft: Draft; onChange: (d: Draft) => void}) {
 const set = (key: keyof Draft, value: string) => onChange({...draft, [key]: value});
 const selectOptions = (values: string[], selected: string) => [...new Set([...values, selected].filter(Boolean))];
 return <div className="fields">
  <div className="field"><label><span className="field-name">类型 *</span><select name="type" value={draft.type} onChange={e => set('type', e.target.value as TransactionType)}><option>支出</option><option>收入</option>{draft.type === '转账' && <option>转账</option>}</select></label></div>
  <div className="field"><label><span className="field-name">金额 *</span><input name="amount" type="number" min="0.01" max="999999999" step="0.01" required placeholder="0.00" value={draft.amount} onChange={e=>set('amount',e.target.value)}/></label></div>
  <div className="field"><label><span className="field-name">日期 *</span><input name="date" type="date" required value={draft.date} onChange={e=>set('date',e.target.value)}/></label></div>
  <div className="field"><label><span className="field-name">交易名称 *</span><input name="name" required maxLength={1000} placeholder="如袜子、午饭" value={draft.name} onChange={e=>set('name',e.target.value)}/></label></div>
  <div className="field"><label><span className="field-name">一级分类{draft.type !== '转账' ? ' *' : ''}</span><select name="category" required={draft.type !== '转账'} value={draft.category} onChange={e=>set('category',e.target.value)}><option value="">请选择</option>{selectOptions(categories,draft.category).map(v=><option key={v}>{v}</option>)}</select></label></div>
  <div className="field"><label><span className="field-name">二级分类</span><input name="subcategory" placeholder="填写二级分类" value={draft.subcategory} onChange={e=>set('subcategory',e.target.value)}/></label></div>
  <div className="field wide"><label><span className="field-name">标签</span><input name="tags" placeholder="多个标签用逗号分隔" value={draft.tags} onChange={e=>set('tags',e.target.value)}/></label></div>
  <div className="field wide"><label><span className="field-name">备注</span><input name="note" placeholder="添加一点细节…" value={draft.note} onChange={e=>set('note',e.target.value)}/></label></div>
 </div>;
}
function Records({records, onEdit, onDelete}: {records: Transaction[]; onEdit: (t: Transaction)=>void; onDelete: (id:string)=>void}) {
 if (!records.length) return <div className="empty">账本暂无记录</div>;
 return <table className="table"><thead><tr><th>日期</th><th>交易名称</th><th>分类</th><th>标签 / 备注</th><th>金额</th><th>操作</th></tr></thead><tbody>{[...records].sort((a,b)=>b.date.localeCompare(a.date)).map(t=><tr key={t.id}><td>{t.date}</td><td><b>{t.name}</b></td><td>{t.type === '转账' ? '账户转账' : t.category + (t.subcategory ? ' / '+t.subcategory : '')}</td><td>{t.tags.map(tag=><span className="tag" key={tag}>{tag}</span>)} <small>{t.note}</small></td><td className={t.type === '收入' ? 'amount-in' : 'amount-out'}>{t.type === '收入' ? '+' : t.type === '支出' ? '−' : ''}{money(t.amount)}</td><td><button className="action" onClick={()=>onEdit(t)}>编辑</button><button className="action" onClick={()=>onDelete(t.id)}>删除</button></td></tr>)}</tbody></table>;
}
function AllRecords({records,onEdit,onDelete,onBackup}:{records:Transaction[];onEdit:(t:Transaction)=>void;onDelete:(id:string)=>void;onBackup:()=>void}) {
 const [page,setPage]=useState(1);const pageSize=50;const pages=Math.max(1,Math.ceil(records.length/pageSize));const current=Math.min(page,pages);
 const sorted=useMemo(()=>[...records].sort((a,b)=>b.date.localeCompare(a.date)),[records]);
 const visible=sorted.slice((current-1)*pageSize,current*pageSize);
 return <><div className="heading"><div><h1>所有记录</h1><p>按日期倒序 · 共 {records.length} 笔</p></div><button className="ghost" onClick={onBackup}>导出备份</button></div><div className="tablebox"><Records records={visible} onEdit={onEdit} onDelete={onDelete}/></div><div className="records-pagination"><span>共 {records.length} 条 · 第 {current} / {pages} 页</span><div><button className="ghost" disabled={current<=1} onClick={()=>setPage(current-1)}>上一页</button><button className="ghost" disabled={current>=pages} onClick={()=>setPage(current+1)}>下一页</button></div></div></>;
}
function Settings({config,onConfig,notify,setError}:{notify:(text:string)=>void;setError:(text:string)=>void;config:ModelConfig;onConfig:(c:ModelConfig)=>void}) {
 const presets=[{name:'OpenAI',url:'https://api.openai.com/v1'},{name:'DeepSeek',url:'https://api.deepseek.com/v1'}];
 const [mode,setMode]=useState<'provider'|'custom'>(!config?.baseURL||presets.some(p=>p.url===config.baseURL)?'provider':'custom');
 const [baseURL,setBaseURL]=useState(config?.baseURL||presets[0].url);const [model,setModel]=useState(config?.model||'');const [apiKey,setApiKey]=useState('');const [clearKey,setClearKey]=useState(false);const [models,setModels]=useState<string[]>([]);const [busy,setBusy]=useState(false);
 const [replacingKey,setReplacingKey] = useState(false);
 const sameService = baseURL.trim().replace(/\/+$/, '') === config.baseURL;
 const keepKey = config.hasKey && sameService && !replacingKey && !clearKey;
 const formValues = {baseURL, model, apiKey: keepKey ? '' : apiKey, clearKey};
 function changeService(url:string) {
  setBaseURL(url);
  setModels([]);
  setModel(url.trim().replace(/\/+$/, '') === config.baseURL ? config.model : '');
 }
 async function loadModels() {
  const ids=[...new Set(await api.models(formValues))].filter(id=>id.trim());
  setModels(ids);
  if (!ids.length) throw Error('服务商没有返回可用模型，请检查服务地址和密钥权限');
  notify('已获取模型列表');
 }
 async function run(action:()=>Promise<void>){setBusy(true);setError('');try{await action()}catch(e){setError(e instanceof Error?e.message:'操作失败')}finally{setBusy(false)}}
 async function save(){const c=await api.saveConfig(formValues);onConfig(c);setReplacingKey(false);setApiKey('');setClearKey(false);return c}
 return <><div className="heading"><div><h1>模型设置</h1></div></div>
 <section className="model-settings" aria-label="模型配置">
 <div className="model-tabs" role="tablist" aria-label="服务类型"><button type="button" role="tab" disabled={busy} aria-selected={mode==='provider'} className={mode==='provider'?'selected':''} onClick={()=>{setMode('provider');changeService(presets[0].url)}}>内置服务商</button><button type="button" role="tab" disabled={busy} aria-selected={mode==='custom'} className={mode==='custom'?'selected':''} onClick={()=>{setMode('custom');setModels([])}}>自定义 API</button></div>
 <p className="model-intro">{mode==='provider'?'从内置目录选择服务商，填写 API 密钥并选择模型。':'连接中转站或自部署服务，填写兼容 OpenAI Chat Completions 的 API 地址和密钥，再获取并选择模型。'}</p>
 <div className="model-form">{mode==='provider'?<div className="model-field model-short"><label htmlFor="provider">提供商</label><select id="provider" disabled={busy} value={baseURL} onChange={e=>{changeService(e.target.value)}}>{presets.map(p=><option key={p.url} value={p.url}>{p.name}</option>)}</select></div>:<><div className="model-field"><label htmlFor="base-url">API 地址</label><input id="base-url" disabled={busy} value={baseURL} onChange={e=>{changeService(e.target.value)}} placeholder="https://gateway.example/v1"/></div><div className="model-field model-short"><label htmlFor="protocol">API 协议</label><select id="protocol" value="chat" disabled><option value="chat">OpenAI Chat Completions</option></select></div></>}
 <div className="model-field">
   {keepKey ? <div className="model-catalog-head"><span>API 密钥已保存</span><button type="button" onClick={()=>setReplacingKey(true)}>更换密钥</button></div>
    : <><label htmlFor="api-key">API 密钥</label><input id="api-key" type="password" autoComplete="off" disabled={clearKey} value={apiKey} onChange={e=>setApiKey(e.target.value)} placeholder={sameService && config.hasKey ? '留空沿用已保存密钥' : '输入此服务的 API 密钥'}/></>}
   {config.hasKey && <label className="model-check"><input type="checkbox" checked={clearKey} onChange={e=>setClearKey(e.target.checked)}/> 保存时清除密钥</label>}
 </div>
 <div className="model-divider"/><div className="model-catalog-head"><label htmlFor="model-id">模型目录</label><button type="button" disabled={busy||!baseURL} onClick={()=>run(loadModels)}>获取可用模型</button></div>
 <ModelPicker models={models} value={model} disabled={busy} onChange={setModel}/>
 <p className="model-privacy">记账内容会发送至所配置的模型服务。测试连接会调用模型，可能产生少量费用。</p>
 <div className="model-actions"><button className="model-secondary" type="button" disabled={busy} onClick={()=>run(async()=>{onConfig(await api.clearConfig());setReplacingKey(false);setBaseURL(presets[0].url);setMode('provider');setModel('');setApiKey('');setClearKey(false);setModels([]);notify('配置已清除')})}>清除配置</button><div><button className="model-secondary" type="button" disabled={busy||!model} onClick={()=>run(async()=>{await api.testModel(formValues);notify('连接成功')})}>测试连接</button><button className="model-primary" type="button" disabled={busy} onClick={()=>run(async()=>{await save();notify('配置已保存')})}>{busy?'处理中…':'保存'}</button></div></div>
 </div></section></>;
}
function transitionEntry(update: () => void) {
 if (!document.startViewTransition) {
   update();
   return;
 }
 document.startViewTransition(() => flushSync(update));
}
type ToastTone = 'success' | 'warning' | 'error';

function Toast({tone, text, action, onAction}:{
 tone:ToastTone; text:string; action?:string; onAction?:()=>void;
}) {
 return <div className={'toast toast-'+tone} role={tone==='success'?'status':'alert'}>
   <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
     {tone==='warning' ? <path d="M10.25 4.2a2 2 0 0 1 3.5 0l8 14a2 2 0 0 1-1.75 3H4a2 2 0 0 1-1.75-3z"/> : <circle cx="12" cy="12" r="9.5"/>}
     <path d={tone==='success'?'m7.5 12 3 3 6-6':tone==='warning'?'M12 9v5m0 3v.1':'M12 7.5V13m0 3.5v.1'}/>
   </svg>
   <span>{text}</span>
   {action && <button type="button" onClick={onAction}>{action}</button>}
 </div>
}

function App(){
 const [records,setRecords]=useState<Transaction[]>([]);const [drafts,setDrafts]=useState<Draft[]>([]);const [editing,setEditing]=useState<Draft|null>(null);const [page,setPage]=useState<PageKey>('record');const [busy,setBusy]=useState(false);
 const [error,setNotice]=useState<{text:string; tone:Exclude<ToastTone,'success'>}|null>(null);
 function setError(text:string, tone:'error'|'warning'='error') {
   setNotice(text ? {text,tone} : null);
 }
 const [success,setSuccess]=useState<{text:string}|null>(null);
 function notify(text:string){setSuccess({text})}
 useEffect(()=>{
   if (!success) return;
   const timer = window.setTimeout(()=>setSuccess(null), 3000);
   return ()=>window.clearTimeout(timer);
 },[success]);
 const [config,setConfig]=useState<ModelConfig|null>(null);const [text,setText]=useState('');const [generating,setGenerating]=useState(false);const [adding,setAdding]=useState(false);
 const [failureCount,setFailureCount] = useState(0);
 const [configError,setConfigError] = useState(false);
 const [configAttempt,setConfigAttempt] = useState(0);
 useEffect(()=>{
   let active = true;
   api.config().then(value=>{if(active)setConfig(value)}).catch(()=>{if(active)setConfigError(true)});
   return ()=>{active=false};
 },[configAttempt]);
 const configNotice = configError ? null : <p role="status">正在读取模型配置…</p>;
 async function generate() {
   if (!config || !config.configured) {
     setError(!config ? '记录失败：模型配置暂不可用，请重试' : '记录失败：请先配置模型', 'warning');
     setFailureCount(n=>n+1);
     return;
   }
   setGenerating(true); setError(''); setSuccess(null);
   try {
     const result = await api.generate(text, today(), categories);
     transitionEntry(() => {
       setDrafts(previous => [...previous, ...result.map(({warnings: _warnings, ...draft}) => draft)]);
       setText(''); setAdding(false); setGenerating(false);
     });
   } catch (e) {
     setGenerating(false);
     setError('生成失败：'+(e instanceof Error ? e.message : '请重试'));
     setFailureCount(n=>n+1);
   }
 }
 const refresh=async()=>setRecords(await api.list());useEffect(()=>{api.list().then(setRecords).catch(e=>setError(`无法连接后端：${e.message}`))},[]);
 function showInvalidField(e:FormEvent<HTMLFormElement>) {
   e.preventDefault();
   const field=e.target;
   if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement)) return;
   if (field!==e.currentTarget.querySelector(':invalid')) return;
   field.focus();
   const label=field.labels?.[0]?.querySelector('.field-name')?.textContent?.replace(/\s*\*$/, '');
   setError(label ? label+'：'+field.validationMessage : field.validationMessage, 'warning');
 }
 async function submit(e:FormEvent){e.preventDefault();setError('');try{if(!drafts.length)throw new Error('请先添加记录');const values=drafts.map(toTransaction);setBusy(true);await api.create(values);setDrafts([]);setAdding(false);notify(`已保存 ${values.length} 条记录`);await refresh()}catch(e){setError(e instanceof Error?e.message:'保存失败')}finally{setBusy(false)}}
 async function saveEdit(e:FormEvent){e.preventDefault();if(!editing)return;setError('');try{setBusy(true);await api.update(toTransaction(editing));setEditing(null);await refresh();notify('修改已保存')}catch(e){setError(e instanceof Error?e.message:'保存失败')}finally{setBusy(false)}}
 async function remove(id:string){if(!confirm('确定删除这条记录吗？删除后统计会随之更新。'))return;setError('');try{await api.remove(id);await refresh();notify('记录已删除')}catch(e){setError(e instanceof Error?e.message:'删除失败')}}
 function backup(){const blob=new Blob([JSON.stringify({version:1,records},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`account-backup-${today()}.json`;a.click();URL.revokeObjectURL(url)}
 return <><TopNav page={page} onNavigate={setPage}/>
 <div className="toast-stack">
   {success && <Toast tone="success" text={success.text}/>}
   {error && <Toast {...error} action="关闭" onAction={()=>setError('')}/>}
   {configError && (page==='record'||page==='settings') && <Toast tone="error" text="模型配置读取失败" action="重试"
     onAction={()=>{setConfigError(false);setConfigAttempt(n=>n+1)}}/>}
 </div>
 <main key={page} className={'page-'+page+(page==='record' && (!drafts.length || adding) ? ' showing-hero' : '')}>{page==='record'?<>{!drafts.length || adding ? <EntryHero
   text={text} setText={setText} generating={generating} failureCount={failureCount} onGenerate={generate}
   onReturn={drafts.length ? ()=>setAdding(false) : undefined}
   status={!config ? configNotice : !config.configured ? <button className="action" onClick={()=>setPage('settings')}>配置模型服务 →</button> : null}
 /> : <form className="draft-sheet" onInvalid={showInvalidField} onSubmit={submit}>
   <div className="draft-heading"><h2>待保存记录 <small>{drafts.length} 笔</small></h2>
     <button type="button" className="action" disabled={busy} onClick={()=>setAdding(true)}>继续添加</button></div>
   <div className="draft-scroll"><div className="draft-list">
     {drafts.map(draft=><div className="draft-line" key={draft.id}>
       <Fields draft={draft}
         onChange={value=>setDrafts(rows=>rows.map(row=>row.id===draft.id?value:row))}/>
       <button className="remove" type="button" disabled={busy} aria-label={'移除记录：'+(draft.name||draft.category||draft.type)} onClick={()=>{const removeDraft = () => setDrafts(rows=>rows.filter(row=>row.id!==draft.id)); if (drafts.length === 1) transitionEntry(removeDraft); else removeDraft();}}>×</button>
     </div>)}
   </div></div>
   <div className="draft-foot"><button className="primary" disabled={busy}>{busy?'正在保存…':'保存记录'}</button></div>
 </form>}</>:page==='dashboard'?<Dashboard records={records}/>:page==='all'?<AllRecords records={records} onEdit={t=>setEditing(toDraft(t))} onDelete={remove} onBackup={backup}/>:page==='settings'?(config ? <Settings notify={notify} setError={setError} config={config} onConfig={setConfig}/> : <><div className="heading"><h1>模型设置</h1></div>{configNotice}</>):<Review renderRecords={(rows)=><Records records={rows} onEdit={t=>setEditing(toDraft(t))} onDelete={remove}/>} records={records}/>}</main>{editing&&<div className="modal-backdrop" onClick={()=>setEditing(null)}><div className="modal" role="dialog" aria-modal="true" aria-label="编辑记录" onClick={e=>e.stopPropagation()}><h2>编辑记录</h2><form onInvalid={showInvalidField} onSubmit={saveEdit}><Fields draft={editing} onChange={setEditing}/><div className="formfoot"><button className="ghost" type="button" onClick={()=>setEditing(null)}>取消</button><button className="primary" disabled={busy}>保存修改</button></div></form></div></div>}</>;
}
export default App;
