const {test}=require('node:test');
const assert=require('node:assert/strict');
test('dashboard totals include earlier records and count overlapping labels separately',async()=>{
 const {chartData}=await import('../src/dashboard-data.ts');
 const row=(date,type,amount,category,subcategory,tags=[])=>({id:date+category,date,type,amount,category,subcategory,tags,account:'',toAccount:'',note:''});
 const rows=[row('2026-10-01','收入',10000,'工资',''),row('2026-11-10','支出',1000,'餐饮','咖啡',['淘宝','瑞幸']),row('2026-12-01','支出',2000,'日用品','文具',['淘宝']),row('2026-12-01','收入',500,'工资',''),row('2026-12-02','转账',9000,'','')];
 const now=new Date(2026,11,6);const daily=chartData(rows,'day',0,'balance',[],now);
 assert.equal(daily[0].balance,10000);assert.equal(daily.find(x=>x.start==='2026-11-10').balance,9000);assert.equal(daily.find(x=>x.start==='2026-12-01').balance,7500);assert.equal(daily.at(-1).balance,7500);
 const monthly=chartData(rows,'month',0,'tag',['淘宝','瑞幸'],now);assert.deepEqual(monthly.find(x=>x.start==='2026-11-01').values,[1000,1000]);assert.deepEqual(monthly.find(x=>x.start==='2026-12-01').values,[2000,0]);
 const spending=chartData(rows,'month',0,'expense',[],now);assert.deepEqual(spending.at(-1).values,[2000]);
 const sub=chartData(rows,'month',0,'subcategory',[JSON.stringify(['日用品','文具'])],now);assert.deepEqual(sub.at(-1).values,[2000]);
 const previous=chartData(rows,'day',30,'balance',[],now);assert.equal(previous.at(-1).end,daily[0].start);
});

test('balance periods use calendar months and preserve daily closing totals',async()=>{
 const {chartData,balanceBuckets}=await import('../src/dashboard-data.ts');
 const feb=balanceBuckets(1,new Date(2024,2,31));assert.equal(feb[0].start,'2024-02-29');assert.equal(feb.at(-1).start,'2024-03-31');
 const now=new Date(2026,11,6);const rows=[{date:'2026-08-01',type:'收入',amount:10000},{date:'2026-09-10',type:'支出',amount:1000}];
 for(const months of [1,3,6,12]){const data=chartData(rows,'day',0,'balance',[],now,months);assert.equal(data.at(-1).balance,9000);assert.equal(data.at(-1).start,'2026-12-06');assert.equal(data.find(b=>b.start==='2026-09-10')?.balance,months>=3?9000:undefined);}
});

test('range steps keep historical endpoints and page by the visible length',async()=>{
 const {makeBuckets,ranges,defaultRange}=await import('../src/dashboard-data.ts');
 const now=new Date(2024,2,31);
 assert.deepEqual(defaultRange,{day:30,month:12,year:5});
 for(const grain of Object.keys(ranges)){
  const offset=defaultRange[grain];
  const anchor=makeBuckets(grain,offset,now).at(-1).start;
  for(const count of ranges[grain]){
   const current=makeBuckets(grain,offset,now,count);
   assert.equal(current.length,count);
   assert.equal(current.at(-1).start,anchor);
   assert.equal(makeBuckets(grain,offset+count,now,count).at(-1).end,current[0].start);
  }
 }
 assert.equal(makeBuckets('day',0,now,60)[0].start,'2024-02-01');
 assert.equal(makeBuckets('month',0,now,6)[0].start,'2023-10-01');
 assert.equal(makeBuckets('year',0,now,10)[0].start,'2015-01-01');
});
