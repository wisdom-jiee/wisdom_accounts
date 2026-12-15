import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Transaction } from './types';
import { chartData, defaultRange, ranges, type ChartMode, type Granularity } from './dashboard-data';
import './dashboard.css';
const colors=['#087891','#bb7256','#6d7eb3','#a17d36','#6b9877','#a26385','#688ba2','#b29164','#765f99','#507d72'];
const modes: {key:ChartMode;label:string}[]=[{key:'balance',label:'余额变动'},{key:'expense',label:'支出统计'},{key:'tag',label:'按标签'},{key:'category',label:'一级分类'},{key:'subcategory',label:'二级分类'}];
const grains: {key:Granularity;label:string}[]=[{key:'day',label:'按日'},{key:'month',label:'按月'},{key:'year',label:'按年'}];
const format=(n:number)=>'¥'+(n/100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
export default function Dashboard({records}:{records:Transaction[]}) {
 const [balanceMonths,setBalanceMonths]=useState(1); const [categoryOpen,setCategoryOpen]=useState(false); const [mode,setMode]=useState<ChartMode>('balance'); const [grain,setGrain]=useState<Granularity>('day'); const [offset,setOffset]=useState(0); const [selected,setSelected]=useState<Record<string,string[]>>({}); const [hover,setHover]=useState<number|null>(null);
 const [spans,setSpans]=useState(defaultRange);
 const count=spans[grain];
 const steps=ranges[grain];
 const step=steps.indexOf(count);
 function resizeRange(direction:1|-1) {
  const next=steps[step+direction];
  if (!next) return;
  setSpans(previous=>({...previous,[grain]:next}));
  setHover(null);
 }
 const expenses=useMemo(()=>records.filter(r=>r.type==='支出'),[records]);
 const options=useMemo(()=>{if(mode==='tag')return [...new Set(expenses.flatMap(r=>r.tags))].sort((a,b)=>a.localeCompare(b,'zh-CN')).map(label=>({key:label,label})); if(mode==='category') return [...new Set(expenses.map(r=>r.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN')).map(label=>({key:label,label})); if(mode==='subcategory'){const pairs=new Map<string,string>(); expenses.forEach(r=>{if(r.subcategory){const key=JSON.stringify([r.category,r.subcategory]);pairs.set(key,`${r.category} / ${r.subcategory}`)}});return [...pairs].map(([key,label])=>({key,label})).sort((a,b)=>a.label.localeCompare(b.label,'zh-CN'));} return [];},[expenses,mode]);
 const chosen=(selected[mode]||[]).filter(key=>options.some(o=>o.key===key)); const grouped=mode==='tag'||mode==='category'||mode==='subcategory';
 const data=useMemo(()=>chartData(records,grain,offset,mode,chosen,undefined,balanceMonths,count),[records,grain,offset,count,mode,balanceMonths,chosen.join('\u0000')]);
 const vals=mode==='balance'?data.map(d=>d.balance):data.map(d=>d.values.reduce((a,b)=>a+b,0));
 const low=Math.min(0,...vals),high=Math.max(0,...vals); let span=high-low; if(span===0)span=100; const pad=span*.12; const min=low-(mode==='balance'||low<0?pad:0),max=high+(mode==='balance'||high>0?pad:0); const bottom=min===max?-100:min,top=min===max?100:max;
 const chartRef=useRef<HTMLElement>(null);
 const [plotWidth,setPlotWidth]=useState(900);
 useLayoutEffect(()=>{
  const observer=new ResizeObserver(([entry])=>setPlotWidth(Math.round(entry.contentRect.width)));
  observer.observe(chartRef.current!);
  return ()=>observer.disconnect();
 },[]);
 const width=mode==='balance'?900:Math.max(300,Math.min(900,plotWidth));
 const height=Math.min(390,Math.max(260,width*.6)),left=width<500?78:105,right=24,upper=32,lower=60,plotW=width-left-right,plotH=height-upper-lower; const y=(n:number)=>upper+(top-n)/(top-bottom)*plotH;const x=(i:number)=>left+(i+.5)*plotW/data.length;const zero=y(0);
 const tickCount=Math.min(data.length,Math.max(2,Math.floor(plotW/(grain==='month'?76:60))));
 const tickIndexes=new Set(Array.from({length:tickCount},(_,i)=>Math.round(i*(data.length-1)/(tickCount-1))));
 const selectedColors=chosen.map(key=>colors[options.findIndex(o=>o.key===key)%colors.length]);
 function toggle(key:string){setSelected(prev=>{const a=prev[mode]||[];return {...prev,[mode]:a.includes(key)?a.filter(k=>k!==key):[...a,key]}})}
 const label=modes.find(m=>m.key===mode)!.label; const shown=hover===null?null:data[hover]; const activeValue=shown?(mode==='balance'?shown.balance:shown.values.reduce((a,b)=>a+b,0)):0; const activeX=hover===null?0:x(hover); const activeY=y(activeValue); const valueLabel=format(activeValue); const badgeWidth=Math.min(left-12,Math.max(48,valueLabel.length*7+14)); const dateX=Math.max(left,Math.min(width-right-90,activeX-45));
 return <section className="dashboard"><div className="heading dashboard-heading"><h1>数据看板</h1></div><div className="dashboard-layout"><aside className="dashboard-sidebar" aria-label="统计方式"><span className="dashboard-sidebar-title">统计方式</span>{modes.map((item,i)=><div key={item.key}>{i===3&&<button type="button" className="dashboard-nav-group" aria-expanded={categoryOpen} onClick={()=>setCategoryOpen(!categoryOpen)}>按分类 <span aria-hidden="true">{categoryOpen?'−':'+'}</span></button>}{(i<3||categoryOpen)&&<button type="button" className={'dashboard-nav '+(item.key===mode?'is-active ':'')+(i>=3?'is-child':'')} aria-pressed={item.key===mode} onClick={()=>{setMode(item.key);setHover(null)}}>{item.label}</button>}</div>)}</aside><div className="dashboard-main">
 {grouped&&<section className="dashboard-picker"><div className="dashboard-picker-head"><h2>{mode==='tag'?'选择标签':mode==='category'?'选择一级分类':'选择二级分类'}</h2><span>已选 {chosen.length} 项</span></div>{options.length?<div className="dashboard-options">{options.map(o=>{const index=chosen.indexOf(o.key);return <button type="button" key={o.key} aria-pressed={index>=0} className={'dashboard-chip '+(index>=0?'is-selected':'')} onClick={()=>toggle(o.key)}>{index>=0&&<i style={{background:selectedColors[index]}}/>}{o.label}</button>})}</div>:<p className="dashboard-empty-options">暂无可选择的{mode==='tag'?'标签':'分类'}</p>}{mode==='tag'&&<p className="dashboard-note">同一笔支出可计入多个标签，堆叠总额可能大于实际支出。</p>}</section>}
 <section ref={chartRef} className="dashboard-chart"><div className="dashboard-chart-head"><div><h2>{label}</h2><p>{mode==='balance'?'基于已记录收支计算，不代表实际账户余额':mode==='expense'?'每个时段的已记录支出': '已选项目在各时段的支出'}</p></div>
 <div className="dashboard-controls">
  {mode!=='balance' && <div className="dashboard-grains dashboard-range" role="group" aria-label="调整时间范围">
   <button type="button" disabled={step===steps.length-1} onClick={()=>resizeRange(1)}>拉长范围</button>
   <button type="button" disabled={step===0} onClick={()=>resizeRange(-1)}>缩短范围</button>
  </div>}
  <div className="dashboard-grains" role="group" aria-label={mode==='balance'?'时间范围':'统计粒度'}>{mode==='balance'?[1,3,6,12].map(n=><button key={n} type="button" aria-pressed={balanceMonths===n} onClick={()=>{setBalanceMonths(n);setHover(null)}}>{n===12?'近1年':`近${n}月`}</button>):grains.map(g=><button key={g.key} type="button" aria-pressed={grain===g.key} onClick={()=>{setGrain(g.key);setOffset(0);setHover(null)}}>{g.label}</button>)}</div>
 </div></div>
 <div className="dashboard-period"><div>{mode!=='balance'&&<button type="button" aria-label="查看上一段时间" onClick={()=>{setOffset(offset+count);setHover(null)}}>‹</button>}<span>{data[0].start} 至 {data[data.length-1].start}</span>{mode!=='balance'&&<button type="button" aria-label="查看下一段时间" disabled={offset===0} onClick={()=>{setOffset(Math.max(0,offset-count));setHover(null)}}>›</button>}</div><span>{mode==='balance'?'每日累计':grain==='day'?'每天':grain==='month'?'每月':'每年'} · 金额（元）</span></div>
 {grouped&&!chosen.length?<div className="dashboard-chart-empty">{options.length?'选择上方项目，查看支出变化':'记录支出后即可查看变化'}</div>:<div className={mode==='balance'?'dashboard-plot':'dashboard-plot is-scalable'}><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label}图表，${data[0].start}至${data[data.length-1].start}`}>
 <defs><linearGradient id="dashboard-area-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#2c89be" stopOpacity=".23"/><stop offset="100%" stopColor="#2c89be" stopOpacity=".015"/></linearGradient></defs>
 {Array.from({length:5},(_,i)=>{const n=top-(top-bottom)*i/4;return <g key={i}><line x1={left} x2={width-right} y1={y(n)} y2={y(n)} className="dashboard-grid"/><text x={left-12} y={y(n)+4} textAnchor="end" className="dashboard-axis" visibility={shown&&Math.abs(y(n)-activeY)<14?'hidden':'visible'}>{(n/100).toLocaleString('zh-CN',{maximumFractionDigits:1})}</text></g>})}<line x1={left} x2={width-right} y1={zero} y2={zero} className="dashboard-zero"/>
 {mode==='balance'?<><path d={`M ${x(0)} ${upper+plotH} L ${data.map((d,i)=>`${x(i)} ${y(d.balance)}`).join(' L ')} L ${x(data.length-1)} ${upper+plotH} Z`} fill="url(#dashboard-area-fill)"/><polyline points={data.map((d,i)=>`${x(i)},${y(d.balance)}`).join(' ')} className="dashboard-line"/></>:data.map((d,i)=>{let acc=0;return d.values.map((v,j)=>{const before=acc;acc+=v;const a=before,b=acc;return <rect key={j} x={x(i)-Math.min(13,plotW/data.length*.3)} y={Math.min(y(a),y(b))} width={Math.min(26,plotW/data.length*.6)} height={Math.abs(y(a)-y(b))} fill={mode==='expense'?'#0e7490':selectedColors[j]} />})})}
 {shown&&<g pointerEvents="none"><line x1={activeX} x2={activeX} y1={upper} y2={upper+plotH} className="dashboard-guide"/><line x1={left} x2={width-right} y1={activeY} y2={activeY} className="dashboard-guide"/>{mode==='balance'&&<circle cx={activeX} cy={activeY} r="5" className="dashboard-point"/>}<rect x={left-8-badgeWidth} y={activeY-12} width={badgeWidth} height="24" rx="4" className="dashboard-axis-badge"/><text x={left-14} y={activeY+4} textAnchor="end" className="dashboard-axis-badge-text">{valueLabel}</text><rect x={dateX} y={height-30} width="90" height="24" rx="4" className="dashboard-axis-badge"/><text x={dateX+45} y={height-14} textAnchor="middle" className="dashboard-axis-badge-text">{shown.start}</text></g>}
 {data.map((d,i)=><g key={d.start}><rect x={left+i*plotW/data.length} y={upper} width={plotW/data.length} height={plotH} className="dashboard-hit" fill="transparent" onMouseEnter={()=>setHover(i)} onFocus={()=>setHover(i)} onBlur={()=>setHover(null)} onMouseLeave={()=>setHover(null)} tabIndex={0} aria-label={`${d.start} ${mode==='balance'?format(d.balance):d.values.map(format).join('、')}`}/>{(mode==='balance' ? i%Math.ceil(data.length/7)===0||i===data.length-1 : tickIndexes.has(i))&&(!shown||Math.abs(x(i)-activeX)>55)&&<text x={x(i)} y={height-14} textAnchor="middle" className="dashboard-axis">{d.label}</text>}</g>)}</svg>
 <div className="dashboard-readout" aria-live="polite">{shown?<><strong>{shown.start}</strong>{mode==='balance'?<span>累计差额 {format(shown.balance)}</span>:mode==='expense'?<span>支出 {format(shown.values[0])}</span>:chosen.map((key,i)=><span key={key}><i style={{background:selectedColors[i]}}/>{options.find(o=>o.key===key)?.label} {format(shown.values[i])}</span>)}</>:<span className="dashboard-readout-hint">移动指针或使用键盘查看各时段金额</span>}</div></div>}
 {!records.length&&<p className="dashboard-note">暂无收支记录，记录后即可查看变化。</p>}</section></div></div></section>;
}
