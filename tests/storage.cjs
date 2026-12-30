'use strict';
/* Run: node tests/storage.cjs. No network and no real browser storage. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(path.resolve(__dirname,'../docs/storage.js'),'utf8');
const legacy='kid-study-v1';
const map=()=>{const data=new Map();return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v))};};
function client(storage,pathname='/exam/index.html'){
  const listeners={};let conflicts=0;
  const window={location:{pathname,search:'?tgWebAppData=SHOULD_NOT_BE_STORED',hash:'#tgWebAppData=SECRET'},addEventListener:(event,fn)=>listeners[event]=fn};
  const ctx=vm.createContext({window,Blob,console});vm.runInContext(code,ctx);
  const api=window.KidStorage;
  return {api,client:api.create({storage,location:window.location,onConflict:()=>{conflicts++;}}),
    notify:key=>listeners.storage?.({key}),conflicts:()=>conflicts};
}
const plain=x=>JSON.parse(JSON.stringify(x));
const goodAttempt={count:1,correctCount:1,firstCorrect:true,lastCorrect:true,lastSelected:2};
const legacyState={attempts:{'kid-001':goodAttempt},saved:['kid-002'],session:{ids:['kid-001'],index:0,label:'Previous V1 course',mode:'practice',answers:{'kid-001':2},checked:{'kid-001':true},flags:[],finished:false,deadline:null},lastResult:null};
let groups=0;
function check(label,fn){fn();groups++;console.log('PASS',label);}
check('legacy V1 loads and migrates to a query-free app-directory key without altering original',()=>{
  const m=map();const raw=JSON.stringify(legacyState);m.setItem(legacy,raw);
  const {client:c}=client(m),loaded=c.load();
  assert.equal(loaded.ok,true);assert.equal(loaded.state.session.answers['kid-001'],2);
  assert.deepEqual(plain(loaded.state.attempts),legacyState.attempts);
  assert.equal(loaded.state.resultFilter,'all');assert.deepEqual(plain(loaded.state.session.uncertain),{});
  assert.equal(c.save(loaded.state).ok,true);assert.equal(m.getItem(legacy),raw);
  assert.equal(c.key,'kid-study-v2:%2Fexam%2F');assert(![...m.data.keys()].join(' ').includes('SHOULD_NOT_BE_STORED'));
  assert.notEqual(client(m,'/other/').client.key,c.key);
});
check('valid JSON with malformed attempt and result rows recovers valid progress and archives original',()=>{
  const m=map(),{client:c}=client(m);
  const raw=JSON.stringify({...legacyState,attempts:{'kid-001':null,'kid-003':goodAttempt},lastResult:{rows:{bad:'x'}}});
  m.setItem(c.key,raw);const loaded=c.load();
  assert.equal(loaded.ok,true);assert.match(loaded.message,/invalid/i);
  assert.deepEqual(plain(loaded.state.attempts),{'kid-003':goodAttempt});
  assert.equal(loaded.state.lastResult,null);assert.deepEqual(plain(loaded.state.saved),['kid-002']);
  assert.equal(m.getItem(c.key),raw);assert.equal(m.getItem(c.key+':recovery'),raw);
  assert.equal(c.save(loaded.state).ok,true);assert.notEqual(m.getItem(c.key),raw);
  assert.equal(m.getItem(c.key+':recovery'),raw);
});
check('bad JSON and a malformed active test never crash or silently change question denominator',()=>{
  const m=map(),{client:c}=client(m);m.setItem(c.key,'{broken');
  let l=c.load();assert.equal(l.ok,true);assert.equal(l.state.session,null);assert(m.getItem(c.key+':recovery'));
  const raw=JSON.stringify({...legacyState,session:{...legacyState.session,ids:['kid-001','not-a-question']}});
  m.setItem(c.key,raw);l=c.load();assert.equal(l.state.session,null);assert.equal(l.state.attempts['kid-001'].count,1);assert.match(l.message,/invalid/i);
});
check('if damaged data cannot be archived, save is blocked and original remains intact',()=>{
  const m=map(),{client:c}=client(m);m.setItem(c.key,'{broken');
  const original=m.setItem;m.setItem=(k,v)=>{if(k.includes(':recovery'))throw new Error('quota');original(k,v);};
  const l=c.load();assert.equal(l.ok,false);assert.match(l.message,/paused/i);
  assert.equal(c.save(l.state).ok,false);assert.equal(m.getItem(c.key),'{broken');
});
check('storage failure is reported; missing storage is not a fatal app exception',()=>{
  const bad={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');}};
  const {client:c}=client(bad);assert.equal(c.load().ok,false);assert.equal(c.save(legacyState).ok,false);
});
check('cross-tab raw comparison and storage-event detection prevent stale overwrites',()=>{
  const m=map(),a=client(m),b=client(m);
  const as=a.client.load().state,bs=b.client.load().state;as.saved.push('kid-001');bs.saved.push('kid-002');
  assert.equal(a.client.save(as).ok,true);
  const blocked=b.client.save(bs);assert.equal(blocked.ok,false);assert.equal(blocked.conflict,true);
  assert.deepEqual(JSON.parse(m.getItem(a.client.key)).saved,['kid-001']);
  assert.equal(b.conflicts(),1);
  const refreshed=b.client.load().state;refreshed.saved.push('kid-002');assert(b.client.save(refreshed).ok);
  a.notify(a.client.key);
  assert.equal(a.client.status().conflict,true);assert.equal(a.conflicts(),1);
  assert.deepEqual(JSON.parse(m.getItem(a.client.key)).saved,['kid-001','kid-002']);
});
check('portable backup validates V7 schedule, custom and confidence metadata',()=>{
  const m=map(),{client:c}=client(m);const s=c.load().state;
  s.schedule['kid-001']={stage:2,dueAt:1700000000000};
  s.custom={theme:'Operations & Finance',course:'Financial Management',difficulty:'Hard',status:'due',count:'10',mode:'test'};
  s.session={ids:['kid-001'],index:0,label:'Custom practice',mode:'test',answers:{'kid-001':2},checked:{},flags:[],finished:false,deadline:null,uncertain:{'kid-001':true}};
  s.lastResult={label:'Practice',mode:'test',reason:'finished',rows:[{id:'kid-002',selected:1,uncertain:true}]};
  const raw=c.exportBackup(s);assert(!raw.includes('SECRET')&&!raw.includes('tgWebAppData'));
  assert.equal(JSON.parse(raw).format,'kid-study-backup');assert.equal(JSON.parse(raw).version,1);
  const imported=c.parseBackup(raw);assert.deepEqual(plain(imported),plain(s));
  assert.equal(m.getItem(c.key),null); // Parse/export alone never overwrite progress.
  assert.equal(c.save(imported).ok,true);
});
check('rejects malformed, oversized, unsupported and invalid backups without modifying storage',()=>{
  const m=map(),{client:c}=client(m);const s=c.load().state;
  s.saved.push('kid-001');assert(c.save(s).ok);const before=m.getItem(c.key);
  const env=JSON.parse(c.exportBackup(s));
  for(const b of ['broken','{}','x'.repeat(2*1024*1024+1),JSON.stringify({...env,version:999}),JSON.stringify({...env,state:{}}),JSON.stringify({...env,state:{...env.state,attempts:{'kid-001':null}}}),JSON.stringify({...env,state:{...env.state,custom:{theme:'bad'}}}),JSON.stringify({...env,state:{...env.state,token:'private'}})]){
    assert.throws(()=>c.parseBackup(b));assert.equal(m.getItem(c.key),before);
  }
  assert.throws(()=>c.exportBackup({...s,token:'private'}));assert.equal(m.getItem(c.key),before);
});
check('legacy migration also avoids silently replacing progress changed by an old tab',()=>{
  const m=map();m.setItem(legacy,JSON.stringify(legacyState));
  const a=client(m),s=a.client.load().state;
  m.setItem(legacy,JSON.stringify({...legacyState,saved:['kid-003']}));
  assert.equal(a.client.save(s).conflict,true);assert.equal(m.getItem(a.client.key),null);
});
console.log(groups+' local storage test groups passed.');
