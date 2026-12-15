const http = require('node:http');
const { DatabaseSync } = require('node:sqlite');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const dir = process.env.ACCOUNT_DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(dir, { recursive: true });
const modelService = require('./model-service')(dir);
const db = new DatabaseSync(path.join(dir, 'accounts.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS transactions (
 id TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', type TEXT NOT NULL CHECK(type IN ('收入','支出','转账')),
 amount INTEGER NOT NULL CHECK(amount > 0), date TEXT NOT NULL, account TEXT NOT NULL,
 category TEXT NOT NULL DEFAULT '', subcategory TEXT NOT NULL DEFAULT '', merchant TEXT NOT NULL DEFAULT '',
 to_account TEXT NOT NULL DEFAULT '', tags TEXT NOT NULL DEFAULT '[]', note TEXT NOT NULL DEFAULT ''
); CREATE INDEX IF NOT EXISTS transactions_date ON transactions(date);`);
// Preserve free-form notes in legacy ledgers. Only the user can reliably identify product names.
atomic(() => {
 if (!db.prepare('PRAGMA table_info(transactions)').all().some(c => c.name === 'name')) {
  db.exec("ALTER TABLE transactions ADD COLUMN name TEXT NOT NULL DEFAULT ''");
 }
 if (db.prepare("SELECT 1 FROM transactions WHERE name='' LIMIT 1").get()) {
  const setName = db.prepare('UPDATE transactions SET name=? WHERE id=?');
  for (const row of db.prepare("SELECT id, type, category, subcategory FROM transactions WHERE name=''").all()) {
   setName.run(legacyName(row), row.id);
  }
 }
});
function legacyName(row) {
 return row?.subcategory || row?.category || row?.type;
}
const insert = db.prepare('INSERT INTO transactions (id,type,amount,date,account,category,subcategory,to_account,tags,note,name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
const update = db.prepare('UPDATE transactions SET type=?, amount=?, date=?, account=?, category=?, subcategory=?, to_account=?, tags=?, note=?, name=? WHERE id=?');
function validate(x) {
 if (!x || typeof x !== 'object' || !['收入','支出','转账'].includes(x.type)) throw Error('交易类型无效');
 if (!Number.isSafeInteger(x.amount) || x.amount <= 0 || x.amount > 99999999900) throw Error('金额无效');
 if (typeof x.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x.date) || !Number.isFinite(Date.parse(x.date)) || new Date(x.date).toISOString().slice(0,10) !== x.date) throw Error('日期无效');
 for (const k of ['name','account','category','subcategory','toAccount','note']) if (x[k] != null && (typeof x[k] !== 'string' || x[k].length > 1000)) throw Error('字段无效：'+k);
 const clean = k => (x[k] || '').trim();
 if (!clean('name')) throw Error('请填写交易名称');
 if (x.type !== '转账' && !clean('category')) throw Error('分类不能为空');
 if (!Array.isArray(x.tags) || x.tags.length > 100 || x.tags.some(t => typeof t !== 'string' || t.length > 100)) throw Error('标签无效');
 const id = x.id || randomUUID(); if (typeof id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(id)) throw Error('记录 ID 无效');
 return {id,name:clean('name'),type:x.type,amount:x.amount,date:x.date,account:clean('account'),category:clean('category'),subcategory:clean('subcategory'),toAccount:clean('toAccount'),tags:[...new Set(x.tags.map(t=>t.trim()).filter(Boolean))],note:clean('note')};
}
function values(x){return [x.type,x.amount,x.date,x.account,x.category,x.subcategory,x.toAccount,JSON.stringify(x.tags),x.note,x.name]}
function readAll(){return db.prepare('SELECT * FROM transactions ORDER BY date DESC, rowid DESC').all().map(x=>({id:x.id,name:x.name,type:x.type,amount:x.amount,date:x.date,account:x.account,category:x.category,subcategory:x.subcategory,toAccount:x.to_account,tags:JSON.parse(x.tags),note:x.note}))}
function atomic(fn){db.exec('BEGIN IMMEDIATE');try{fn();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value))}
async function body(req, optional=false){let chunks=[],size=0;for await (const chunk of req){size+=chunk.length;if(size>5*1024*1024)throw Error('请求过大');chunks.push(chunk)}if(optional && size===0)return undefined;try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw Error('JSON 格式无效')}}
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname.startsWith('/api/')){
  if(req.method!=='GET' && req.headers.origin && req.headers.origin!==`http://${req.headers.host}`) return json(res,403,{error:'请求来源无效'});
  if(url.pathname==='/api/model/config'&&req.method==='GET')return json(res,200,modelService.publicConfig());
  if(url.pathname==='/api/model/config'&&req.method==='PUT')return json(res,200,modelService.save(await body(req)));
  if(url.pathname==='/api/model/config'&&req.method==='DELETE')return json(res,200,modelService.clear());
  if(url.pathname==='/api/model/models'&&req.method==='POST')return json(res,200,await modelService.models(await body(req,true)));
  if(url.pathname==='/api/model/test'&&req.method==='POST')return json(res,200,await modelService.test(await body(req,true)));
  if(url.pathname==='/api/model/generate-stream'&&req.method==='POST'){
   const input=await body(req);res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
   const send=value=>{if(!res.destroyed)res.write(JSON.stringify(value)+'\n')};
   send({type:'status',message:'已提交请求，等待模型响应…'});
   try{const drafts=await modelService.generate(input,readAll(),chunk=>send({type:'delta',content:chunk}));send({type:'result',drafts})}catch(e){send({type:'error',message:e.message||'生成失败'})}finally{res.end()}return;
  }
  if(url.pathname==='/api/model/generate'&&req.method==='POST')return json(res,200,await modelService.generate(await body(req), readAll()));
  if(url.pathname==='/api/transactions'&&req.method==='GET')return json(res,200,readAll());
  if(url.pathname==='/api/transactions'&&req.method==='POST'){const input=await body(req);if(!Array.isArray(input)||!input.length||input.length>1000)throw Error('请提供 1 至 1000 条记录');const records=input.map(validate);atomic(()=>records.forEach(x=>insert.run(x.id,...values(x))));return json(res,201,records)}
  if(url.pathname==='/api/restore'&&req.method==='POST'){const input=await body(req);if(!Array.isArray(input)||input.length>10000)throw Error('备份格式无效');const records=input.map(x=>validate(x && !Object.hasOwn(x,'name') ? {...x,name:legacyName(x)} : x));atomic(()=>{db.exec('DELETE FROM transactions');records.forEach(x=>insert.run(x.id,...values(x)))});return json(res,200,{count:records.length})}
  const match=url.pathname.match(/^\/api\/transactions\/([a-zA-Z0-9-]+)$/);
  if(match&&req.method==='PUT'){const x=validate({...await body(req),id:match[1]});const r=update.run(...values(x),x.id);return json(res,r.changes?200:404,r.changes?x:{error:'记录不存在'})}
  if(match&&req.method==='DELETE'){const r=db.prepare('DELETE FROM transactions WHERE id=?').run(match[1]);return json(res,r.changes?200:404,r.changes?{ok:true}:{error:'记录不存在'})}
  return json(res,404,{error:'接口不存在'});
 }
 if(req.method!=='GET')return json(res,405,{error:'不支持的请求'});
 const videos = new Set(['待机 A.mp4','待机 B.mp4','待机 C.mp4','待机 D.mp4','生成中 E.mp4','生成中 F.mp4','生成失败 G.mp4']);
 if (url.pathname.startsWith('/homepage-videos/')) {
  const name = decodeURIComponent(url.pathname.slice('/homepage-videos/'.length));
  if (!videos.has(name)) return json(res,404,{error:'未找到'});
  const videoPath = path.join(__dirname,'dist','homepage-videos',name);
  if (!fs.existsSync(videoPath)) return json(res,404,{error:'未找到'});
  res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':fs.statSync(videoPath).size,'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'});
  return fs.createReadStream(videoPath).pipe(res);
 }
 const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
 if (!(file === 'index.html' || /^assets\/[a-zA-Z0-9_-]+\.(js|css|jpg)$/.test(file))) return json(res,404,{error:'未找到'});
 const fullPath=path.join(__dirname,'dist',file); if(!fs.existsSync(fullPath)) return json(res,404,{error:'前端尚未构建，请运行 npm run build'});
 res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':file.endsWith('.jpg')?'image/jpeg':'text/javascript; charset=utf-8','X-Content-Type-Options':'nosniff'});fs.createReadStream(fullPath).pipe(res);
 }catch(e){json(res,400,{error:e.message||'请求失败'})}});
const port=Number(process.env.PORT||3000);server.listen(port,'127.0.0.1',()=>console.log(`Account 已启动：http://127.0.0.1:${port}`));
