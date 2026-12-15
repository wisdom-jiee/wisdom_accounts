const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

test('saved configuration survives restart and temporary model requests', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-config-'));
  let providerError;
  const provider = http.createServer(async (req, res) => {
    const saved = req.headers.authorization === 'Bearer saved-key';
    res.setHeader('Content-Type', 'application/json');
    if (req.url.endsWith('/models')) {
      return res.end(JSON.stringify({ data: [{ id: saved ? 'saved-model' : 'trial-model' }] }));
    }
    let text = '';
    for await (const chunk of req) text += chunk;
    if (!saved || JSON.parse(text).model !== 'saved-model') {
      res.writeHead(401).end(JSON.stringify({error: {message: 'invalid'}}));
      return;
    }
    if (providerError) {
      res.writeHead(429).end(JSON.stringify({error:providerError}));
      return;
    }
    const row = {type:'支出', name:'午饭', amount:'28', date:'', dateStatus:'omitted', account:'现金',
      toAccount:'', category:'餐饮', subcategory:'', tags:[], note:'', warnings:[]};
    res.end(JSON.stringify({choices:[{message:{content:JSON.stringify({records:[row]})}}]}));
  });
  provider.listen(0, '127.0.0.1');
  await once(provider, 'listening');
  let child, origin;
  async function start() {
    child = spawn(process.execPath, ['server.js'], {cwd:path.join(__dirname,'..'),
      env:{...process.env, ACCOUNT_DATA_DIR:dir, PORT:'32185'}, stdio:['ignore','pipe','pipe']});
    await Promise.race([once(child.stdout,'data'), once(child,'exit').then(()=>{throw Error('server exited')})]);
    origin = 'http://127.0.0.1:32185/api/model/';
  }
  async function stop() {
    if (!child || child.exitCode !== null) return;
    const exited = once(child,'exit');
    child.kill();
    await exited;
  }
  const call = (name, method='GET', input) => fetch(origin+name, {
    method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(input)
  });
  try {
    await start();
    const baseURL = 'http://127.0.0.1:'+provider.address().port+'/v1';
    const saved = {baseURL, model:'saved-model', apiKey:'saved-key'};
    assert.equal((await call('config','PUT',saved)).status,200);
    const trial = {...saved, model:'trial-model', apiKey:'trial-key'};
    assert.deepEqual(await (await call('models','POST',trial)).json(), ['trial-model']);
    assert.equal((await call('test','POST',trial)).ok,false);
    assert.deepEqual(await (await call('models','POST')).json(), ['saved-model']);
    await stop();
    await start();
    const expected = {baseURL, model:'saved-model', hasKey:true, configured:true};
    assert.deepEqual(await (await call('config')).json(),expected);
    const args = {text:'午餐28元',today:'2026-12-01',accounts:['现金'],categories:['餐饮']};
    const drafts = await (await call('generate','POST',args)).json();
    assert.equal(drafts[0].amount,'28');
    providerError = {message:'Upstream rate limit exceeded, please retry later'};
    assert.match((await (await call('generate','POST',args)).json()).error, /上游服务限流/);
    providerError = {code:'insufficient_quota'};
    const stream = await call('generate-stream','POST',args);
    const last = JSON.parse((await stream.text()).trim().split('\n').at(-1));
    assert.equal(last.type,'error');
    assert.match(last.message,/额度不足/);
  } finally {
    await stop();
    provider.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
});
