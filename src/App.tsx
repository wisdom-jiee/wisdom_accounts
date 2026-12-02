import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, type ModelConfig } from './api';
import { categories, defaultAccounts, money, today, toDraft, toTransaction, type Draft, type Transaction, type TransactionType } from './types';
import './style.css';
import { Review } from './Review';

function Fields({draft, onChange, accounts, transferColumn = false}: {transferColumn?: boolean; draft: Draft; onChange: (d: Draft) => void; accounts: string[]}) {
 const set = (key: keyof Draft, value: string) => onChange({...draft, [key]: value});
 const selectOptions = (values: string[], selected: string) => [...new Set([...values, selected].filter(Boolean))];
 return <div className="fields">
  <div className="field"><label><span className="field-name">类型 *</span><select name="type" value={draft.type} onChange={e => set('type', e.target.value as TransactionType)}><option>支出</option><option>收入</option><option>转账</option></select></label></div>
  <div className="field"><label><span className="field-name">金额 *</span><input name="amount" type="number" min="0.01" max="999999999" step="0.01" required placeholder="0.00" value={draft.amount} onChange={e=>set('amount',e.target.value)}/></label></div>
  <div className="field"><label><span className="field-name">日期 *</span><input name="date" type="date" required value={draft.date} onChange={e=>set('date',e.target.value)}/></label></div>
  <div className="field"><label><span className="field-name">账户 *</span><select name="account" required value={draft.account} onChange={e=>set('account',e.target.value)}><option value="">请选择</option>{selectOptions(accounts,draft.account).map(v=><option key={v}>{v}</option>)}</select></label></div>
  <div className="field"><label><span className="field-name">一级分类{draft.type !== '转账' ? ' *' : ''}</span><select name="category" required={draft.type !== '转账'} value={draft.category} onChange={e=>set('category',e.target.value)}><option value="">请选择</option>{selectOptions(categories,draft.category).map(v=><option key={v}>{v}</option>)}</select></label></div>
  <div className="field"><label><span className="field-name">二级分类</span><input name="subcategory" placeholder="填写二级分类" value={draft.subcategory} onChange={e=>set('subcategory',e.target.value)}/></label></div>
  <div className="field"><label><span className="field-name">商户 / 对方</span><input name="merchant" placeholder="例如：瑞幸咖啡" value={draft.merchant} onChange={e=>set('merchant',e.target.value)}/></label></div>
  {draft.type === '转账' ? <div className="field"><label><span className="field-name">转入账户 *</span><select name="toAccount" required value={draft.toAccount} onChange={e=>set('toAccount',e.target.value)}><option value="">请选择</option>{selectOptions(accounts,draft.toAccount).map(v=><option key={v}>{v}</option>)}</select></label></div> : transferColumn ? <div className="unused-account" aria-hidden="true"><span className="field-name">转入账户</span><small>—</small></div> : null}
  <div className="field wide"><label><span className="field-name">标签</span><input name="tags" placeholder="多个标签用逗号分隔" value={draft.tags} onChange={e=>set('tags',e.target.value)}/></label></div>
  <div className="field wide"><label><span className="field-name">备注</span><input name="note" placeholder="添加一点细节…" value={draft.note} onChange={e=>set('note',e.target.value)}/></label></div>
 </div>;
}
function Records({records, onEdit, onDelete}: {records: Transaction[]; onEdit: (t: Transaction)=>void; onDelete: (id:string)=>void}) {
 if (!records.length) return <div className="empty">账本暂无记录</div>;
 return <table className="table"><thead><tr><th>日期</th><th>分类 / 商户</th><th>账户</th><th>标签 / 备注</th><th>金额</th><th>操作</th></tr></thead><tbody>{[...records].sort((a,b)=>b.date.localeCompare(a.date)).map(t=><tr key={t.id}><td>{t.date}</td><td><b>{t.type === '转账' ? '账户转账' : t.category + (t.subcategory ? ' / '+t.subcategory : '')}</b><br/><small>{t.merchant || '—'}</small></td><td>{t.account}{t.type === '转账' ? ' → '+t.toAccount : ''}</td><td>{t.tags.map(tag=><span className="tag" key={tag}>{tag}</span>)} <small>{t.note}</small></td><td className={t.type === '收入' ? 'amount-in' : 'amount-out'}>{t.type === '收入' ? '+' : t.type === '支出' ? '−' : ''}{money(t.amount)}</td><td><button className="action" onClick={()=>onEdit(t)}>编辑</button><button className="action" onClick={()=>onDelete(t.id)}>删除</button></td></tr>)}</tbody></table>;
}
function AllRecords({records,onEdit,onDelete,onBackup}:{records:Transaction[];onEdit:(t:Transaction)=>void;onDelete:(id:string)=>void;onBackup:()=>void}) {
 const [page,setPage]=useState(1);const pageSize=50;const pages=Math.max(1,Math.ceil(records.length/pageSize));const current=Math.min(page,pages);
 const sorted=useMemo(()=>[...records].sort((a,b)=>b.date.localeCompare(a.date)),[records]);
 const visible=sorted.slice((current-1)*pageSize,current*pageSize);
 return <><div className="heading"><div><h1>所有记录</h1><p>按日期倒序 · 共 {records.length} 笔</p></div><button className="ghost" onClick={onBackup}>导出备份</button></div><div className="tablebox"><Records records={visible} onEdit={onEdit} onDelete={onDelete}/></div><div className="records-pagination"><span>共 {records.length} 条 · 第 {current} / {pages} 页</span><div><button className="ghost" disabled={current<=1} onClick={()=>setPage(current-1)}>上一页</button><button className="ghost" disabled={current>=pages} onClick={()=>setPage(current+1)}>下一页</button></div></div></>;
}
function Settings({config,onConfig}:{config:ModelConfig;onConfig:(c:ModelConfig)=>void}) {
 const presets=[{name:'OpenAI',url:'https://api.openai.com/v1'},{name:'DeepSeek',url:'https://api.deepseek.com/v1'}];
 const [mode,setMode]=useState<'provider'|'custom'>(!config?.baseURL||presets.some(p=>p.url===config.baseURL)?'provider':'custom');
 const [baseURL,setBaseURL]=useState(config?.baseURL||presets[0].url);const [model,setModel]=useState(config?.model||'');const [apiKey,setApiKey]=useState('');const [clearKey,setClearKey]=useState(false);const [models,setModels]=useState<string[]>([]);const [status,setStatus]=useState('');const [busy,setBusy]=useState(false);
 const [replacingKey,setReplacingKey] = useState(false);
 const sameService = baseURL.trim().replace(/\/+$/, '') === config.baseURL;
 const keepKey = config.hasKey && sameService && !replacingKey && !clearKey;
 const formValues = {baseURL, model, apiKey: keepKey ? '' : apiKey, clearKey};
 async function run(action:()=>Promise<void>){setBusy(true);setStatus('');try{await action()}catch(e){setStatus(e instanceof Error?e.message:'操作失败')}finally{setBusy(false)}}
 async function save(){const c=await api.saveConfig(formValues);onConfig(c);setReplacingKey(false);setApiKey('');setClearKey(false);return c}
 return <><div className="heading"><div><h1>模型设置</h1></div></div>
 <section className="model-settings" aria-label="模型配置">
 <div className="model-tabs" role="tablist" aria-label="服务类型"><button type="button" role="tab" aria-selected={mode==='provider'} className={mode==='provider'?'selected':''} onClick={()=>{setMode('provider');setBaseURL(presets[0].url);setModels([])}}>内置服务商</button><button type="button" role="tab" aria-selected={mode==='custom'} className={mode==='custom'?'selected':''} onClick={()=>{setMode('custom');setModels([])}}>自定义 API</button></div>
 <p className="model-intro">{mode==='provider'?'从内置目录选择服务商，填写 API 密钥并选择模型。':'连接中转站或自部署服务，填写兼容 OpenAI Chat Completions 的 API 地址和模型。'}</p>
 <div className="model-form">{mode==='provider'?<div className="model-field model-short"><label htmlFor="provider">提供商</label><select id="provider" value={baseURL} onChange={e=>{setBaseURL(e.target.value);setModels([])}}>{presets.map(p=><option key={p.url} value={p.url}>{p.name}</option>)}</select></div>:<><div className="model-field"><label htmlFor="base-url">API 地址</label><input id="base-url" value={baseURL} onChange={e=>{setBaseURL(e.target.value);setModels([])}} placeholder="https://gateway.example/v1"/></div><div className="model-field model-short"><label htmlFor="protocol">API 协议</label><select id="protocol" value="chat" disabled><option value="chat">OpenAI Chat Completions</option></select></div></>}
 <div className="model-field">
   {keepKey ? <div className="model-catalog-head"><span>API 密钥已保存</span><button type="button" onClick={()=>setReplacingKey(true)}>更换密钥</button></div>
    : <><label htmlFor="api-key">API 密钥</label><input id="api-key" type="password" autoComplete="off" disabled={clearKey} value={apiKey} onChange={e=>setApiKey(e.target.value)} placeholder={sameService && config.hasKey ? '留空沿用已保存密钥' : '输入此服务的 API 密钥'}/></>}
   {config.hasKey && <label className="model-check"><input type="checkbox" checked={clearKey} onChange={e=>setClearKey(e.target.checked)}/> 保存时清除密钥</label>}
 </div>
 <div className="model-divider"/><div className="model-catalog-head"><label htmlFor="model-id">模型目录</label><button type="button" disabled={busy||!baseURL} onClick={()=>run(async()=>{setModels(await api.models(formValues));setStatus('已获取模型列表，请选择或输入模型 ID')})}>获取可用模型</button></div>
 <div className="model-field"><input id="model-id" list="model-list" value={model} onChange={e=>setModel(e.target.value)} placeholder="选择或手动输入模型 ID"/><datalist id="model-list">{models.map(m=><option key={m} value={m}/>)}</datalist><p className="model-hint">{models.length?'已获取 '+models.length+' 个模型，也可以手动输入。':'如果无法获取模型列表，仍可直接输入模型 ID。'}</p></div>
 <p className="model-privacy">记账内容会发送至所配置的模型服务。测试连接会调用模型，可能产生少量费用。</p>
 <div className="model-actions"><button className="model-secondary" type="button" disabled={busy} onClick={()=>run(async()=>{onConfig(await api.clearConfig());setReplacingKey(false);setBaseURL(presets[0].url);setMode('provider');setModel('');setApiKey('');setClearKey(false);setModels([]);setStatus('配置已清除')})}>清除配置</button><div><button className="model-secondary" type="button" disabled={busy} onClick={()=>run(async()=>{await api.testModel(formValues);setStatus('连接成功')})}>测试连接</button><button className="model-primary" type="button" disabled={busy} onClick={()=>run(async()=>{await save();setStatus('配置已保存')})}>{busy?'处理中…':'保存'}</button></div></div>{status&&<p className="model-status" role="status">{status}</p>}
 </div></section></>;
}
function App(){
 const [records,setRecords]=useState<Transaction[]>([]);const [drafts,setDrafts]=useState<Draft[]>([]);const [editing,setEditing]=useState<Draft|null>(null);const [page,setPage]=useState<'record'|'review'|'all'|'settings'>('record');const [error,setError]=useState('');const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);
 const [config,setConfig]=useState<ModelConfig|null>(null);const [text,setText]=useState('');const [generating,setGenerating]=useState(false);const [adding,setAdding]=useState(false);
 const [configError,setConfigError] = useState(false);
 const [configAttempt,setConfigAttempt] = useState(0);
 useEffect(()=>{
   let active = true;
   api.config().then(value=>{if(active)setConfig(value)}).catch(()=>{if(active)setConfigError(true)});
   return ()=>{active=false};
 },[configAttempt]);
 const configNotice = configError
   ? <div className="notice" role="alert">模型配置读取失败<button onClick={()=>{setConfigError(false);setConfigAttempt(n=>n+1)}}>重试</button></div>
   : <p role="status">正在读取模型配置…</p>;
 async function generate(){
   if(!config)return;
   if(!config.configured){setError('请先配置模型');setPage('settings');return}
   setGenerating(true); setError(''); setMessage('');
   try {
     const result = await api.generate(text,today(),accounts,categories);
     setDrafts(previous => [...previous, ...result.map(({warnings: _warnings, ...draft}) => draft)]);
     setText(''); setAdding(false);
   } catch(e){setError(e instanceof Error ? e.message : '生成失败')}
   finally {setGenerating(false)}
 }
 const refresh=async()=>setRecords(await api.list());useEffect(()=>{api.list().then(setRecords).catch(e=>setError(`无法连接后端：${e.message}`))},[]);
 const accounts=useMemo(()=>[...new Set([...defaultAccounts,...records.flatMap(t=>[t.account,t.toAccount]).filter(Boolean)])],[records]);
 async function submit(e:FormEvent){e.preventDefault();try{if(!drafts.length)throw new Error('请先添加记录');const values=drafts.map(toTransaction);setBusy(true);await api.create(values);setDrafts([]);setAdding(false);setMessage(`已保存 ${values.length} 条记录`);await refresh()}catch(e){setError(e instanceof Error?e.message:'保存失败')}finally{setBusy(false)}}
 async function saveEdit(e:FormEvent){e.preventDefault();if(!editing)return;try{setBusy(true);await api.update(toTransaction(editing));setEditing(null);await refresh();setMessage('修改已保存')}catch(e){setError(e instanceof Error?e.message:'保存失败')}finally{setBusy(false)}}
 async function remove(id:string){if(!confirm('确定删除这条记录吗？删除后统计会随之更新。'))return;try{await api.remove(id);await refresh();setMessage('记录已删除')}catch(e){setError(e instanceof Error?e.message:'删除失败')}}
 function backup(){const blob=new Blob([JSON.stringify({version:1,records},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`account-backup-${today()}.json`;a.click();URL.revokeObjectURL(url)}
 return <><header><div className="brand"><b aria-hidden="true">账</b><span>个人账本</span></div><nav aria-label="主导航"><button aria-current={page==='record'?'page':undefined} className={page==='record'?'active':''} onClick={()=>setPage('record')}>记一笔</button><button aria-current={page==='review'?'page':undefined} className={page==='review'?'active':''} onClick={()=>setPage('review')}>收支复盘</button><button aria-current={page==='all'?'page':undefined} className={page==='all'?'active':''} onClick={()=>setPage('all')}>所有记录</button><button aria-current={page==='settings'?'page':undefined} className={page==='settings'?'active':''} onClick={()=>setPage('settings')}>模型设置</button></nav></header><main key={page} className={'page-'+page}>{error&&<div className="notice" role="alert">{error} <button onClick={()=>setError('')}>关闭</button></div>}{message&&<div className="notice" role="status">{message} <button onClick={()=>setMessage('')}>关闭</button></div>}{page==='record'?<><div className="heading"><div><h1>记一笔</h1></div><time dateTime={today()}>{new Intl.DateTimeFormat('zh-CN', {year:'numeric',month:'long',day:'numeric',weekday:'long'}).format(new Date())}</time></div>{!drafts.length || adding ? <section className="composer" aria-label="记账输入"><textarea readOnly={generating} id="entry-text" aria-label="记账内容" rows={4} maxLength={10000} value={text} onChange={e=>setText(e.target.value)} placeholder="记下今天的收支，例如：午餐 28 元，微信支付。"/><div className="formfoot">{!config ? configNotice : <span>{!config.configured ? <button type="button" className="action" onClick={()=>setPage('settings')}>配置模型服务 →</button> : '可一次输入多笔，生成后再核对'}</span>}<div>{drafts.length>0&&<button className="action" disabled={generating} onClick={()=>setAdding(false)}>返回草稿</button>}<button type="button" className="primary" disabled={!config||generating||!text.trim()} onClick={generate}>{generating?'正在生成…':'生成草稿'}</button></div></div></section> : <form className="draft-sheet" onSubmit={submit}>
   <div className="draft-heading"><h2>待保存记录 <small>{drafts.length} 笔</small></h2>
     <button type="button" className="action" disabled={busy} onClick={()=>setAdding(true)}>继续添加</button></div>
   <div className="draft-scroll"><div className={'draft-list'+(drafts.some(d=>d.type==='转账')?' has-transfers':'')}>
     {drafts.map(draft=><div className="draft-line" key={draft.id}>
       <Fields draft={draft} accounts={accounts} transferColumn={drafts.some(d=>d.type==='转账')}
         onChange={value=>setDrafts(rows=>rows.map(row=>row.id===draft.id?value:row))}/>
       <button className="remove" type="button" disabled={busy} aria-label={'移除记录：'+(draft.merchant||draft.category||draft.type)} onClick={()=>setDrafts(rows=>rows.filter(row=>row.id!==draft.id))}>×</button>
     </div>)}
   </div></div>
   <div className="draft-foot"><button className="primary" disabled={busy}>{busy?'正在保存…':'保存记录'}</button></div>
 </form>}</>:page==='all'?<AllRecords records={records} onEdit={t=>setEditing(toDraft(t))} onDelete={remove} onBackup={backup}/>:page==='settings'?(config ? <Settings config={config} onConfig={setConfig}/> : <><div className="heading"><h1>模型设置</h1></div>{configNotice}</>):<Review renderRecords={(rows)=><Records records={rows} onEdit={t=>setEditing(toDraft(t))} onDelete={remove}/>} records={records}/>}</main>{editing&&<div className="modal-backdrop" onClick={()=>setEditing(null)}><div className="modal" role="dialog" aria-modal="true" aria-label="编辑记录" onClick={e=>e.stopPropagation()}><h2>编辑记录</h2><form onSubmit={saveEdit}><Fields draft={editing} accounts={accounts} onChange={setEditing}/><div className="formfoot"><button className="ghost" type="button" onClick={()=>setEditing(null)}>取消</button><button className="primary" disabled={busy}>保存修改</button></div></form></div></div>}</>;
}
export default App;
