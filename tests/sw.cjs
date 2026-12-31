'use strict';
/* Isolated service worker test. No network or browser necessary. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(path.resolve(__dirname,'../docs/sw.js'),'utf8');
const scope='https://example.com/exam/';
const version=code.match(/const CACHE=PREFIX\+'(pilot-(?:[789]|10|11|12|13|14|15|16|17|18|19|20))';/)?.[1];assert(version,'Expected versioned protected cache namespace');
const cacheName='kid-study:%2Fexam%2F:'+version;
const response=(status,body)=>({status,ok:status>=200&&status<300,body,clone(){return response(status,body);}});
function harness(){
  const handlers={},buckets=new Map(),calls=[],puts=[],deleted=[];let fetching=async()=>response(200,'network'),skipped=false,claimed=false;
  const getURL=r=>typeof r==='string'?r:r.url;
  const open=async(name)=>{
    if(!buckets.has(name))buckets.set(name,new Map());
    const data=buckets.get(name);
    return {put:async(r,v)=>{puts.push(getURL(r));data.set(getURL(r),v);},match:async(r)=>data.get(getURL(r)),keys:async()=>[...data.keys()].map(url=>({url})),delete:async(r)=>data.delete(getURL(r)),addAll:async(rs)=>{for(const r of rs)data.set(getURL(r),response(200,'precache'));}};
  };
  const caches={open,keys:async()=>[...buckets.keys()],delete:async(name)=>{deleted.push(name);buckets.delete(name);}};
  const self={registration:{scope},addEventListener:(n,fn)=>handlers[n]=fn,skipWaiting:async()=>{skipped=true;},clients:{claim:async()=>{claimed=true;}}};
  const ctx=vm.createContext({URL,Request,Response:{error:()=>response(0,'offline miss')},self,caches,fetch:async(u,o)=>{calls.push({url:getURL(u),options:o});return fetching(u,o);},console});vm.runInContext(code,ctx);
  async function trigger(name){let work;handlers[name]({waitUntil:p=>{work=p;}});await work;}
  async function request(url,{mode='cors',method='GET'}={}){let p;handlers.fetch({request:{url,mode,method},respondWith:value=>{p=value;}});return p?await p:null;}
  return {open,buckets,calls,puts,deleted,trigger,request,fetchWith:fn=>{fetching=fn;},skipped:()=>skipped,claimed:()=>claimed};
}
(async()=>{
  const h=harness();await h.trigger('install');
  let c=await h.open(cacheName);assert(h.skipped());assert(await c.match(scope+'storage.js'));assert(await c.match(scope+'reminders.js'));assert(await c.match(scope+'questions.json'));
  console.log('PASS versioned own-scope pre-cache includes storage module');
  const data=await h.request(scope+'?tgWebAppData=FAKE_SECRET#payload',{mode:'navigate'});
  assert.equal(data.status,200);assert.equal(h.calls.at(-1).url,scope);assert.equal(h.puts.at(-1),scope);
  const query=await h.request(scope+'questions.json?tgWebAppData=FAKE_SECRET');
  assert.equal(query.status,200);assert.equal(h.calls.at(-1).url,scope+'questions.json');
  assert(![...h.buckets.get(cacheName).keys()].some(k=>k.includes('FAKE_SECRET')||k.includes('?')||k.includes('#')));
  console.log('PASS Telegram launch parameters never enter internal fetch/cache keys');
  h.fetchWith(async()=>response(503,'unavailable'));
  const cached=await h.request(scope+'questions.json');assert.equal(cached.status,200);
  assert.equal(cached.body,'network');
  h.fetchWith(async()=>{throw new Error('offline');});
  assert.equal((await h.request(scope+'questions.json')).status,200);
  await c.delete(scope);assert.equal((await h.request(scope,{mode:'navigate'})).status,200);
  console.log('PASS cached static files and app shell recover from 503 and network failure');
  h.fetchWith(async()=>response(404,'missing'));
  assert.equal((await h.request(scope+'questions.json')).status,404);
  h.fetchWith(async()=>response(401,'unauthorized'));
  assert.equal((await h.request(scope,{mode:'navigate'})).status,401);
  console.log('PASS HTTP client/authorization failures not disguised');
  const calls=h.calls.length;
  for(const url of ['https://example.com/other/questions.json','https://example.com/exam/api/private','https://other.com/exam/app.js'])
    assert.equal(await h.request(url),null);
  assert.equal(await h.request(scope+'questions.json',{method:'POST'}),null);
  assert.equal(h.calls.length,calls);
  console.log('PASS unrelated resources and non-GET requests untouched');
  let previous=await h.open('kid-pilot-6');
  await previous.put(scope+'?tgWebAppData=OLD_SECRET',response(200,'legacy'));
  await previous.put('https://example.com/other/app.js',response(200,'other'));
  await h.open('kid-study:%2Fexam%2F:pilot-5');await h.open('kid-study:%2Fother%2F:pilot-6');
  await h.trigger('activate');
  assert(h.claimed());assert.equal(await previous.match(scope+'?tgWebAppData=OLD_SECRET'),undefined);
  assert(await previous.match('https://example.com/other/app.js'));
  assert(h.deleted.includes('kid-study:%2Fexam%2F:pilot-5'));assert(!h.deleted.includes('kid-study:%2Fother%2F:pilot-6'));
  console.log('PASS activation removes old own-scope cache and legacy sensitive keys only');
  console.log('6 service-worker test groups passed.');
})().catch(e=>{console.error(e);process.exit(1);});
