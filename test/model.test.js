const {test}=require('node:test');const assert=require('node:assert/strict');const http=require('node:http');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
test('model service uses compatible endpoint and validates drafts',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ledger-model-'));let response;let requests=[];
 const server=http.createServer(async(req,res)=>{let data='';for await(const c of req)data+=c;requests.push({url:req.url,body:data});res.setHeader('Content-Type','application/json');if(req.url==='/v1/models')return res.end(JSON.stringify({data:[{id:'mock'}]}));if(JSON.parse(data).stream){res.setHeader('Content-Type','text/event-stream');const content=JSON.stringify(response);for(const part of [content.slice(0,15),content.slice(15)])res.write('data: '+JSON.stringify({choices:[{delta:{content:part}}]})+'\n\n');return res.end('data: [DONE]\n\n')}res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(response)}}]}))});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));try{const service=require('../model-service')(dir);const config=service.save({baseURL:`http://127.0.0.1:${server.address().port}/v1`,model:'mock',apiKey:'secret'});assert.equal(config.hasKey,true);assert.ok(!JSON.stringify(config).includes('secret'));assert.deepEqual(await service.models(),['mock']);
 const item={name:'午饭',type:'支出',amount:'28',date:'',dateStatus:'omitted',category:'餐饮',subcategory:'',tags:[],note:'',warnings:[]};response={records:[item,{...item,amount:'',date:'2026-11-30',dateStatus:'specified'}]};const drafts=await service.generate({text:'昨天午饭28元；还有一笔没说金额',today:'2026-12-01',accounts:['微信'],categories:['餐饮']},[{category:'历史分类',subcategory:'早餐',tags:['外食','瑞幸']}]);assert.equal(drafts.length,2);assert.equal(drafts[0].date,'2026-12-01');assert.equal(drafts[1].amount,'');assert.match(drafts[1].warnings.join(),/必填/);assert.match(requests.at(-1).body,/早餐/);assert.match(requests.at(-1).body,/外食/);assert.match(requests.at(-1).body,/瑞幸/);assert.equal('merchant' in drafts[0],false);response={records:[{...item,dateStatus:'uncertain'}]};const uncertain=await service.generate({text:'前几天买饭',today:'2026-12-01',accounts:[],categories:[]});assert.equal(uncertain[0].date,'');assert.match(uncertain[0].warnings.join(),/日期不明确/);response={records:[item]};const chunks=[];const streamed=await service.generate({text:'午饭28元',today:'2026-12-01',accounts:[],categories:[]},[],part=>chunks.push(part));assert.equal(chunks.length,2);assert.equal(JSON.parse(chunks.join('')).records.length,1);assert.equal(streamed.length,1);
assert.equal(streamed[0].name,'午饭');
const catalogInput={text:'午饭28元',today:'2026-12-01',categories:['餐饮','交通']};
const history=[
 {category:'餐饮',subcategory:'早餐'},
 {category:'餐饮',subcategory:'早餐'},
 {category:'日用品',subcategory:'文具'},
 {category:'日用品',subcategory:'厨房用品'}
];
await service.generate(catalogInput,history);
const prompt=JSON.parse(requests.at(-1).body).messages[0].content;
assert.match(prompt,/"name":"纯棉中筒袜"/);
assert.ok(prompt.includes(JSON.stringify({'餐饮':['早餐'],'交通':[],'日用品':['文具','厨房用品']})));
await service.generate(catalogInput,[...history,{category:'交通',subcategory:'地铁'}],()=>{});
assert.ok(JSON.parse(requests.at(-1).body).messages[0].content.includes('"交通":["地铁"]'));
const args={text:'花了28元',today:'2026-12-01',categories:[]};
response={records:[{...item,name:' '}]};
const [unknown]=await service.generate(args);
assert.equal(unknown.name,'');
assert.match(unknown.warnings.join(),/交易名称/);
response={records:[{...item,name:undefined}]};
await assert.rejects(service.generate(args),/name/);
response={records:[{...item,amount:'-1'}]};await assert.rejects(service.generate({text:'测试',today:'2026-12-01',accounts:[],categories:[]}),/金额无效/);service.clear();assert.equal(service.publicConfig().hasKey,false)}finally{await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true})}
});
