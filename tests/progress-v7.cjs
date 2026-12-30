'use strict';
/*
 * V7 progress and targeted practice regression checks.
 * Run: node tests/progress-v7.cjs
 * The VM shim exercises application state, commands, and rendered markup.
 * It does not replace real browser and Telegram testing.
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const docs=path.resolve(__dirname,'../docs');
const code=fs.readFileSync(path.join(docs,'app.js'),'utf8');
const data=JSON.parse(fs.readFileSync(path.join(docs,'questions.json'),'utf8'));
const BANK_SIZE=data.length;assert([500,800].includes(BANK_SIZE),'Expected approved baseline or V8 expansion');
const plain=value=>JSON.parse(JSON.stringify(value));
let passed=0;
const check=(label,fn)=>{fn();passed++;console.log('PASS',label);};
async function browser(initial=null,initialKey='kid-study-v1'){
  let confirmChoice=true;const handlers={},confirms=[],saved=new Map();
  if(initial!==null)saved.set(initialKey,initial);
  const els={main:{innerHTML:'',focus(){}},footer:{innerHTML:''},feedback:{focus(){},scrollIntoView(){}}};
  const modal=require('./dialog-shim.cjs')(els);
  const context=vm.createContext({
    document:{getElementById:id=>els[id]||null,querySelectorAll:()=>[],querySelector:()=>null,
      addEventListener:(event,fn)=>handlers[event]=fn},
    window:{location:{pathname:'/exam/'},scrollTo(){},scrollY:0,confirm(){throw Error('Native confirmation is prohibited');}},
    localStorage:{getItem:key=>saved.get(key)??null,setItem:(key,value)=>{saved.set(key,value);}},
    fetch:async()=>({ok:true,json:async()=>data}),navigator:{},setInterval:()=>0,URL,console,
    Blob,TextEncoder,TextDecoder
  });
  const storagePath=path.join(docs,'storage.js');
  if(fs.existsSync(storagePath)) vm.runInContext(fs.readFileSync(storagePath,'utf8'),context);
  vm.runInContext(code,context);
  await new Promise(r=>setImmediate(r));
  const raw=s=>vm.runInContext(s,context);
  const rawClick=(action,value='')=>handlers.click({target:{closest:()=>({dataset:{action,value},disabled:false})}});
  const respond=()=>{if(modal.dialog.open){confirms.push(els['confirm-message'].textContent);rawClick(confirmChoice?'confirm-accept':'confirm-cancel');}};
  const run=s=>{const result=raw(s);respond();return result;};
  const click=(action,value='')=>{rawClick(action,value);respond();};
  const choose=n=>handlers.change({target:{matches:selector=>selector==='input[name="answer"]',value:String(n)}});
  const has=text=>els.main.innerHTML.includes(text);
  const disabled=action=>new RegExp('data-action="'+action+'"[^>]*\\bdisabled\\b').test(els.main.innerHTML);
  return {run,click,raw,rawClick,modal,choose,els,has,disabled,confirms,setConfirm:v=>{confirmChoice=v;},state:()=>plain(run('state')),persisted:key=>saved.get(key)??null};
}
const correct=id=>data.find(q=>q.id===id).correct;
const wrong=id=>(correct(id)+1)%4;
const record=(b,id,n)=>b.run('record('+JSON.stringify(id)+','+n+');save()');
const make=(b,ids,mode='test')=>b.run('makeSession('+JSON.stringify(ids)+',"Fixture",'+JSON.stringify(mode)+')');
(async()=>{
const b=await browser();
const courses=plain(b.run('COURSES.map(c=>({name:c.name,ids:courseQuestions(c)}))'));
const a=courses[0],c=courses[1];
const [a1,a2,a3]=a.ids;const [c1,c2]=c.ids;
check('approved bank size and exactly 16 courses, each item assigned once',()=>{
  assert.equal(data.length,BANK_SIZE);assert.equal(b.run('bank.length'),BANK_SIZE);assert.equal(courses.length,16);
  const ids=courses.flatMap(c=>c.ids);
  assert.equal(ids.length,BANK_SIZE);assert.equal(new Set(ids).size,BANK_SIZE);
  assert(b.run('COURSES.every(c=>courseQuestions(c).length===c.weight*bank.length/100)'));
  assert.deepEqual([...ids].sort(),data.map(q=>q.id).sort());
});
check('empty progress is 0 unique attempted and has no fabricated mastery percentage',()=>{
  assert.equal(b.run('stats().attempted'),0);
  b.click('progress');
  assert(b.has('0/'+BANK_SIZE));assert(b.has('—'));
  assert(!/\b(guaranteed (to )?pass|pass probability|likelihood of passing)\b/i.test(b.els.main.innerHTML));
});
check('retry preserves first accuracy, changes latest; stale IDs are excluded',()=>{
  record(b,a1,wrong(a1));record(b,a1,correct(a1));record(b,a2,correct(a2));
  record(b,a2,wrong(a2));record(b,c1,wrong(c1));
  b.run('state.attempts["kid-removed-bank-id"]={count:999,correctCount:999,firstCorrect:true,lastCorrect:true,lastSelected:0};save()');
  const s=plain(b.run('stats()'));
  assert.equal(s.attempted,3);assert.equal(s.firstCorrect,1);assert.equal(s.correct,1);assert.equal(s.wrong,2);
  const attempt=b.state().attempts[a1];
  assert.equal(attempt.count,2);assert.equal(attempt.firstCorrect,false);assert.equal(attempt.lastCorrect,true);
  assert.equal(b.state().attempts[a2].firstCorrect,true);assert.equal(b.state().attempts[a2].lastCorrect,false);
});
check('test selection does not affect learning stats before submission and unchecked skips are excluded',()=>{
  make(b,[a1,a3,c1,c2]);
  b.choose(correct(a1));b.click('next');b.choose(correct(a3));b.click('next');b.choose(wrong(c1));
  b.click('next');b.click('next');
  assert.equal(b.run('stats().attempted'),3);
  assert.equal(b.state().attempts[a1].count,2);
  assert(!b.has('Correct answer:'));assert(b.has('3/4 answered'));
  b.click('finish-mock');
  assert(b.has('2 correct out of 4 questions'));assert(b.has('1 skipped'));
  assert.equal(b.run('stats().attempted'),4);assert(!b.state().attempts[c2]);
  assert.equal(b.state().attempts[a1].count,3);
  b.run('sessionResult()');
  assert.equal(b.state().attempts[a1].count,3);
});
check('course metrics use true denominators and unique latest/first outcomes, not total retries',()=>{
  const s=plain(b.run('courseStats(COURSES[0])'));
  assert.equal(s.total,a.ids.length);assert.equal(s.attempted,3);assert.equal(s.unseen,s.total-3);
  assert.equal(s.firstCorrect,2);assert.equal(s.correct,2);assert.equal(s.wrong,1);
  assert.equal(s.firstAccuracy,Math.round(2*100/3));assert.equal(s.latestAccuracy,Math.round(2*100/3));
  const other=plain(b.run('courseStats(COURSES[1])'));
  assert.equal(other.attempted,1);assert.equal(other.firstAccuracy,0);assert.equal(other.latestAccuracy,0);
  const empty=plain(b.run('courseStats(COURSES[2])'));
  assert.equal(empty.attempted,0);assert.equal(empty.unseen,empty.total);
  assert.equal(empty.firstAccuracy,null);assert.equal(empty.latestAccuracy,null);
  assert.equal(b.run('COURSES.reduce((n,c)=>n+courseStats(c).total,0)'),BANK_SIZE);
  assert.equal(b.run('COURSES.reduce((n,c)=>n+courseStats(c).attempted,0)'),4);
});
check('course session breakdown is frozen to completed rows; skipped questions count in assigned totals',()=>{
  const breakdown=plain(b.run('sessionBreakdown()'));
  const byName=Object.fromEntries(breakdown.map(row=>[row.name,row]));
  assert.deepEqual([byName[a.name].total,byName[a.name].correct,byName[a.name].incorrect,byName[a.name].skipped],[2,2,0,0]);
  assert.deepEqual([byName[c.name].total,byName[c.name].correct,byName[c.name].incorrect,byName[c.name].skipped],[2,0,1,1]);
  assert.equal(breakdown.reduce((n,r)=>n+r.total,0),4);
  assert(breakdown.every(r=>r.total===r.correct+r.incorrect+r.skipped));
  record(b,a1,wrong(a1));record(b,c2,correct(c2));
  assert.deepEqual(plain(b.run('sessionBreakdown()')),breakdown);
});
check('legacy state reload does not fabricate attempts or infer scores',()=>{
  assert.equal(b.run('stats().attempted'),5);
});
const old=await browser(JSON.stringify({attempts:{[a1]:{count:1,correctCount:0,firstCorrect:false,lastCorrect:false,lastSelected:wrong(a1)}},saved:[a1],session:null,lastResult:null}));
check('old V1 local storage still loads and shows first attempt without fake historical results',()=>{
  assert.equal(old.run('stats().attempted'),1);assert.equal(old.run('stats().wrong'),1);
  assert.equal(old.run('courseStats(COURSES[0]).attempted'),1);
  assert.equal(old.run('courseStats(COURSES[0]).firstAccuracy'),0);
  assert.equal(old.state().lastResult,null);assert.deepEqual(old.state().saved,[a1]);
});
check('recommendation is a practice suggestion, not a pass prediction',()=>{
  const rec=plain(old.run('recommendNext()'));
  assert(['weak','due','unseen','mixed'].includes(rec.type));
  assert.notEqual(rec.type,'weak','single question is not enough evidence for weak classification');
  assert(typeof rec.message==='string'&&rec.message.length>0);
  old.click('progress');
  assert(!/\b(guaranteed (to )?pass|pass probability|likelihood of passing|predicted exam score)\b/i.test(old.els.main.innerHTML));
});
check('enough observations can surface a course to practise; no evidence means no poor score',()=>{
  const w=plain(old.run('recommendNext()'));
  assert.notEqual(w.type,'weak');
  for(const id of a.ids.slice(1,5))record(old,id,wrong(id));
  assert.equal(old.run('courseStats(COURSES[0]).attempted'),5);
  assert.equal(old.run('courseStats(COURSES[0]).firstAccuracy'),0);
  const r=plain(old.run('recommendNext()'));
  assert.equal(r.type,'weak');
  assert.equal(r.course,a.name);
});
const filt=(b,overrides)=>plain(b.run('filterPool({...state.custom,...'+JSON.stringify(overrides)+'})'));
const base={theme:'all',course:'all',difficulty:'all',status:'all',count:'all',mode:'practice'};
check('custom filters form a strict intersection, including legacy course mapping',()=>{
  const f={...base,theme:plain(b.run('COURSES[0].theme')),course:a.name,difficulty:'Hard',status:'unseen'};
  const expected=a.ids.filter(id=>data.find(q=>q.id===id).difficulty==='Hard'&&!b.state().attempts[id]);
  assert.deepEqual(filt(b,f).sort(),expected.sort());
  assert.deepEqual(filt(b,{...base,course:a.name,status:'incorrect'}).sort(),
    a.ids.filter(id=>b.state().attempts[id]&&!b.state().attempts[id].lastCorrect).sort());
  b.run('state.saved='+JSON.stringify([a1,c1])+';save()');
  assert.deepEqual(filt(b,{...base,course:a.name,status:'saved'}),[a1]);
  const legacy=a.ids.find(id=>!data.find(q=>q.id===id).course);
  assert(legacy&&filt(b,{...base,course:a.name}).includes(legacy));
});
check('custom count remains bounded by matching pool and empty pool is zero',()=>{
  const f={...base,course:a.name,status:'saved',count:'100'};
  const pool=filt(b,f);
  assert.equal(pool.length,1);
  assert.equal(b.run('customCount('+JSON.stringify(f)+','+JSON.stringify(pool)+')'),1);
  const empty={...base,course:courses[2].name,status:'saved',count:'20'};
  assert.equal(filt(b,empty).length,0);
  assert.equal(b.run('customCount('+JSON.stringify(empty)+',[])'),0);
});
check('due filter excludes invalid/unseen schedules and future items; ordered by due time',()=>{
  b.run('state.schedule={};state.schedule['+JSON.stringify(a1)+']={stage:1,dueAt:1000};state.schedule['+JSON.stringify(a2)+']={stage:0,dueAt:500};state.schedule['+JSON.stringify(a3)+']={stage:2,dueAt:5000};state.schedule["kid-unknown"]={stage:0,dueAt:1};save()');
  const due=plain(b.run('dueIds(2000)'));
  assert.deepEqual(due,[a2,a1]);
  b.run('state.schedule['+JSON.stringify(a3)+'].dueAt=Date.now()+86400000;save()');
  assert.deepEqual(filt(b,{...base,course:a.name,status:'due'}).sort(),[a1,a2].sort());
});

check('targeted custom practice displays capped size and cannot silently broaden a one-match pool',()=>{
  b.click('progress');b.click('target-unseen',a.name);
  assert.equal(b.state().custom.course,a.name);assert.equal(b.state().custom.status,'unseen');
  b.run("updateCustom('status','saved');updateCustom('count','100');updateCustom('mode','test')");
  assert(b.has('1 available · 1 in your session'));assert(b.has('without adding other questions'));
  b.click('custom-start');assert.deepEqual(b.state().session.ids,[a1]);assert.equal(b.state().session.mode,'test');
  assert(!b.has('Correct answer:'));assert(!b.has('id="timer"'));
});
check('zero-match filters disable Start and preserve an existing unfinished session',()=>{
  const prior=b.state().session;
  b.click('home');b.click('custom-open');
  b.run("updateCustom('theme','all');updateCustom('course',"+JSON.stringify(courses[2].name)+");updateCustom('status','saved')");
  assert(b.has('0 available · 0 in your session'));assert(b.disabled('custom-start'));
  assert(b.has('No questions match these filters'));
  b.click('custom-start');assert.deepEqual(b.state().session,prior);
});
check('due review starts oldest matching questions only and never fills with new items',()=>{
  b.click('home');b.click('start-due','10');
  assert.deepEqual(b.state().session.ids,[a2,a1]);
  assert.equal(b.state().session.mode,'practice');
});
const schedule=await browser();
check('review schedule advances only on due-and-correct answers and resets on uncertainty/mistakes',()=>{
  const id=JSON.stringify(a1),day=86400000,t=5000000000;
  const doRecord=(selected,uncertain,now)=>schedule.run('record('+id+','+selected+','+uncertain+','+now+');save()');
  const expect=(stage,dueAt)=>assert.deepEqual(schedule.state().schedule[a1],{stage,dueAt});
  doRecord(correct(a1),false,t);expect(0,t+day);
  doRecord(correct(a1),false,t+day-1);expect(0,t+day);
  doRecord(correct(a1),false,t+day);expect(1,t+4*day);
  doRecord(correct(a1),false,t+4*day);expect(2,t+11*day);
  doRecord(correct(a1),false,t+11*day);expect(3,t+25*day);
  doRecord(correct(a1),false,t+25*day);expect(3,t+39*day);
  doRecord(correct(a1),true,t+26*day);expect(0,t+27*day);
  assert.equal(schedule.state().attempts[a1].lastCorrect,true);
  doRecord(wrong(a1),false,t+27*day);expect(0,t+28*day);
  assert.equal(schedule.state().attempts[a1].lastCorrect,false);
});
const deferred=await browser();
check('Not sure is optional, commits only at submit and never penalizes a correct answer',()=>{
  make(deferred,[a1,c1],'test');
  deferred.run('setUncertain(true)');
  assert.deepEqual(deferred.state().session.uncertain,{});
  deferred.choose(correct(a1));deferred.run('setUncertain(true)');
  assert.equal(deferred.state().session.uncertain[a1],true);
  assert.equal(deferred.run('stats().attempted'),0);
  deferred.click('next');deferred.choose(wrong(c1));deferred.run('setUncertain(true)');
  deferred.click('clear');
  assert.equal(deferred.state().session.uncertain[c1],undefined);
  deferred.click('next');
  deferred.click('finish-mock');
  assert(deferred.has('1 correct out of 2 questions'));
  assert.equal(deferred.state().lastResult.rows[0].uncertain,true);
  assert.equal(deferred.state().lastResult.rows[1].uncertain,false);
  assert.equal(deferred.state().attempts[a1].lastCorrect,true);
  assert.equal(deferred.state().schedule[a1].stage,0);
  assert.equal(deferred.state().schedule[c1],undefined);
  deferred.click('review-skipped');assert.deepEqual(deferred.state().session.ids,[c1]);
});
const scopeKey='kid-study-v2:'+encodeURIComponent('/exam/');
const migrated=old.persisted(scopeKey);
assert(migrated,'legacy migration must be saved to scoped storage');
const reload=await browser(migrated,scopeKey);
check('legacy attempts immediately become due, persist, and survive new namespace reload',()=>{
  assert.equal(old.state().schedule[a1].stage,0);assert.equal(old.state().schedule[a1].dueAt,0);
  assert.deepEqual(reload.state().schedule[a1],old.state().schedule[a1]);
  assert.deepEqual(reload.state().attempts[a1],old.state().attempts[a1]);
  assert.equal(reload.run('stats().attempted'),5);
});
console.log('\n'+passed+' V7 progress regression groups passed.');
})().catch(e=>{console.error(e);process.exit(1);});
