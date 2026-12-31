'use strict';
/*
 * Offline, no-dependency regression harness for Kid's browser state & render logic.
 * Run: node tests/regression.cjs
 * Uses a minimal DOM/localStorage shim: does not verify CSS layout, actual browser
 * accessibility, touch, focus, or service worker installation/network caching.
 */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dist=path.resolve(__dirname,'../docs');
const code=fs.readFileSync(path.join(dist,'app.js'),'utf8');
const storageCode=fs.readFileSync(path.join(dist,'storage.js'),'utf8');
const data=JSON.parse(fs.readFileSync(path.join(dist,'questions.json'),'utf8'));
const checks=[];
const check=(label,fn)=>{fn();checks.push(label);console.log('PASS',label);};

async function browser(initial=null,readingInitial=null,readingBlocked=false){
  let saved=initial,confirms=[],confirmChoice=true;const handlers={},kv=new Map(initial?[['kid-study-v1',initial]]:[]);
  if(readingInitial!==null)kv.set('kid-reading-size-v1',readingInitial);
  const root={attrs:{},setAttribute(k,v){this.attrs[k]=v}};
  const els={main:{innerHTML:'',focus(){}},footer:{innerHTML:''},feedback:{focus(){},scrollIntoView(){}}};
  const modal=require('./dialog-shim.cjs')(els);
  const context=vm.createContext({
    document:{documentElement:root,getElementById:id=>els[id]||null,querySelectorAll:()=>[],querySelector:()=>null,addEventListener:(event,fn)=>handlers[event]=fn},
    window:{scrollTo(){},scrollY:0,confirm(){throw Error('Native confirmation is prohibited');}},
    localStorage:{getItem:key=>{if(readingBlocked&&key==='kid-reading-size-v1')throw Error('blocked');return kv.get(key)??null;},setItem:(key,value)=>{if(readingBlocked&&key==='kid-reading-size-v1')throw Error('blocked');if(key!=='kid-reading-size-v1')saved=value;kv.set(key,value);}},
    fetch:async()=>({ok:true,json:async()=>data}),navigator:{},setInterval:()=>0,URL,console
  });
  vm.runInContext(storageCode,context);vm.runInContext(code,context);
  await new Promise(r=>setImmediate(r));
  const raw=s=>vm.runInContext(s,context);
  const rawClick=(action,value='')=>handlers.click({target:{closest:()=>({dataset:{action,value},disabled:false})}});
  const respond=()=>{if(modal.dialog.open){confirms.push(els['confirm-message'].textContent);rawClick(confirmChoice?'confirm-accept':'confirm-cancel');}};
  const run=s=>{const result=raw(s);respond();return result;};
  const click=(action,value='')=>{rawClick(action,value);respond();};
  const choose=n=>handlers.change({target:{matches:()=>true,value:String(n)}});
  const has=text=>els.main.innerHTML.includes(text);
  const viewRows=()=>[...els.main.innerHTML.matchAll(/data-action="result-question" data-value="([^"]+)"/g)].map(m=>m[1]);
  const disabled=action=>new RegExp('data-action="'+action+'"[^>]*\\bdisabled\\b').test(els.main.innerHTML);
  return {run,click,raw,rawClick,modal,choose,els,root,has,viewRows,disabled,confirms,readingStored:()=>kv.get('kid-reading-size-v1'),setConfirm:v=>{confirmChoice=v;},state:()=>JSON.parse(saved||'null')};
}

function assertFilterUI(b,{all,incorrect,correct,skipped}){
  for(const [label,count] of Object.entries({All:all,Incorrect:incorrect,Correct:correct,Skipped:skipped})){
    assert(b.has(`aria-label="${label}, ${count} questions"`),`missing ${label} count`);
  }
}
function setupFixture(b,ids){
  // Fixture purposely includes non-adjacent incorrect items, a correct and a skip.
  const fixture=ids.map((id,i)=>({id,selected:i===2?null:(i===1?data.find(q=>q.id===id).correct:(data.find(q=>q.id===id).correct+1)%4)}));
  b.run(`state.lastResult={label:'Regression fixture',mode:'test',rows:${JSON.stringify(fixture)},reason:'finished'};state.resultFilter='all';save();show('result')`);
  return fixture;
}

(async()=>{
  const b=await browser();
  check('bank has unique IDs and all 16 courses map every item exactly once',()=>{
    assert.equal(b.run('bank.length'),data.length);
    assert.equal(b.run('COURSES.length'),16);
    assert.equal(b.run('new Set(COURSES.flatMap(courseQuestions)).size'),data.length);
    assert.equal(b.run('COURSES.flatMap(courseQuestions).length'),data.length);
  });
  const introCount=b.run('courseQuestions(COURSES[0]).length');
  check('theme and course chooser, both modes and correct count',()=>{
    b.click('subjects');b.click('subject','Fundamentals & Marketing');
    assert(b.has('All theme questions')&&b.has('Introduction to Management'));
    b.click('course','Introduction to Management');
    assert(b.has('Learn mode')&&b.has('Test mode')&&b.has(introCount+' questions'));
    b.click('begin-mode','test');
    assert.equal(b.run('state.session.ids.length'),introCount);
    assert.equal(b.run('state.session.mode'),'test');
  });
  check('Test mode is untimed and reveals no answers until submitting',()=>{
    assert(!b.has('id="timer"')&&!b.has('Check answer')&&!b.has('id="feedback"'));
    const q0=b.run('getQuestion().correct');b.choose(q0);
    assert.equal(b.run('Object.keys(state.attempts).length'),0);
    b.click('flag');assert.equal(b.run('state.session.flags.length'),1);
    b.click('save',b.run('getQuestion().id'));assert.equal(b.run('state.saved.length'),1);
    b.click('next');b.choose((b.run('getQuestion().correct')+1)%4);
    b.click('clear');assert.equal(b.run('countAnswers(state.session)'),1);
    b.click('prev');assert.equal(b.run('state.session.answers[getQuestion().id]'),q0);
    b.click('next');b.click('mock-summary');b.click('jump',String(introCount-1));b.click('next');
    assert(b.has('Test overview')&&b.has('1/'+introCount+' answered'));
  });
  check('submission requires confirmation; skipped item gets correct denominator and explanation',()=>{
    b.setConfirm(false);b.click('finish-mock');assert.equal(b.run('state.session.finished'),false);
    b.setConfirm(true);b.click('finish-mock');assert.equal(b.run('state.session.finished'),true);
    assert(b.has('Test score')&&b.has(Math.round(100/introCount)+'%')&&b.has('1 correct out of '+introCount+' questions')&&b.has((introCount-1)+' skipped'));
    assert.equal(b.run('state.lastResult.rows.filter(r=>r.selected===null).length'),introCount-1);
    assert.equal(b.run('Object.keys(state.attempts).length'),1);
    assertFilterUI(b,{all:introCount,incorrect:0,correct:1,skipped:introCount-1});
    b.click('result-filter','incorrect');
    assert(b.has('No incorrect questions'));
    assert.deepEqual(b.viewRows(),[]);
    b.click('result-filter','skipped');
    const skipped=b.run('state.lastResult.rows.find(r=>r.selected===null).id');
    b.click('result-question',skipped);
    assert(b.has('Not answered')&&b.has('Why the other options are incorrect'));
    assert(b.disabled('correction-prev'));
    assert.equal(b.disabled('correction-next'),introCount===2);
    b.click('result');
    assert.equal(b.viewRows().length,introCount-1);
    assert.equal(b.viewRows()[0],skipped);
  });
  check('Learn mode provides immediate rationale and distractor explanations',()=>{
    b.click('home');b.click('start-mixed');b.click('begin-mode','practice');
    assert(b.has('Check answer')&&!b.has('id="feedback"'));
    const q=b.run('getQuestion().correct');b.choose((q+1)%4);b.click('check');
    assert(b.has('id="feedback"')&&b.has('Not quite')&&b.has('Why the other options are incorrect'));
  });
  const c=await browser(JSON.stringify(b.state()));
  check('saved Learn selection, feedback, progress and bookmark resume on reload',()=>{
    assert(c.has('Continue studying')&&c.has('Learn mode'));
    assert.equal(c.run('state.saved.length'),1);
    c.click('continue');assert(c.has('id="feedback"'));
    assert(c.run('Object.keys(state.attempts).length')>=1);
  });
  check('timed mock remains deferred, overview works and expiration auto-submits',()=>{
    c.click('home');c.click('mock-intro');c.click('start-mock');
    assert(c.has('id="timer"')&&!c.has('id="feedback"'));
    assert.equal(c.run('state.session.mode'),'mock');
    c.choose(c.run('getQuestion().correct'));c.click('flag');c.click('mock-summary');
    assert(c.has('Exam overview')&&c.has('1/20 answered'));
    c.run('state.session.deadline=Date.now()-1000;timerUpdate()');
    assert(c.has('Mock score')&&c.has('Time expired')&&c.has('5%'));
    assertFilterUI(c,{all:20,incorrect:0,correct:1,skipped:19});
  });
  check('full mock follows the 16 course weights and preserves short mock',()=>{
    if(data.length<100){assert.equal(c.run('fullMockReady()'),false);return;}
    assert.equal(c.run('fullMockReady()'),true);
    c.click('home');c.click('mock-intro');
    assert(c.has('100 questions · 150 minutes')&&c.has('20 questions · 30 minutes'));
    c.click('start-full-mock');assert.equal(c.run('state.session.ids.length'),100);
    assert.equal(c.run('new Set(state.session.ids).size'),100);
    assert.equal(c.run('COURSES.every(course=>courseQuestions(course).filter(id=>state.session.ids.includes(id)).length===course.weight)'),true);
    assert.equal(c.run('state.session.mode'),'mock');assert(c.has('id="timer"')&&!c.has('id="feedback"'));
    c.choose(c.run('getQuestion().correct'));c.click('mock-summary');assert(c.has('1/100 answered'));
    c.run('state.session.deadline=Date.now()-1000;timerUpdate()');assert(c.has('1 correct out of 100 questions')&&c.has('99 skipped'));
  });
  const ids=data.slice(0,5).map(q=>q.id);
  const fixture=setupFixture(c,ids);
  check('result filters show correct counts and actual original order',()=>{
    assertFilterUI(c,{all:5,incorrect:3,correct:1,skipped:1});
    assert.deepEqual(c.viewRows(),ids);
    c.click('result-filter','incorrect');
    assert.deepEqual(c.viewRows(),[ids[0],ids[3],ids[4]]);
    assert(c.has('3 of 5 questions shown')&&c.has('4. Incorrect')&&c.has('5. Incorrect'));
  });
  check('correction navigation follows active filter and disables the edges',()=>{
    c.click('result-question',ids[0]);
    assert(c.has('Question 1 of 5')&&c.has('1 of 3 in review'));
    assert(c.disabled('correction-prev')&&!c.disabled('correction-next'));
    c.click('correction-prev');assert.equal(c.run('reviewQuestionId'),ids[0]);
    c.click('correction-next');assert.equal(c.run('reviewQuestionId'),ids[3]);
    assert(c.has('Question 4 of 5')&&c.has('2 of 3 in review'));
    c.click('correction-next');assert.equal(c.run('reviewQuestionId'),ids[4]);
    assert(c.disabled('correction-next')&&!c.disabled('correction-prev'));
    c.click('correction-next');assert.equal(c.run('reviewQuestionId'),ids[4]);
    c.click('correction-prev');assert.equal(c.run('reviewQuestionId'),ids[3]);
    c.click('result');assert.deepEqual(c.viewRows(),[ids[0],ids[3],ids[4]]);
  });
  check('all/correct/skipped filters and Review mistakes keep their intended meaning',()=>{
    c.click('result-filter','correct');assert.deepEqual(c.viewRows(),[ids[1]]);
    c.click('result-question',ids[1]);assert(c.has('Exactly right!'));
    c.click('result');c.click('result-filter','skipped');assert.deepEqual(c.viewRows(),[ids[2]]);
    c.click('result-question',ids[2]);assert(c.has('Not answered'));
    c.click('result');c.click('result-filter','all');assert.deepEqual(c.viewRows(),ids);
    c.click('result-filter','correct');c.click('review-last');
    assert.equal(c.run('state.session.mode'),'practice');
    assert.deepEqual(Array.from(c.run('state.session.ids')).sort(),[ids[0],ids[3],ids[4]].sort());
  });
  const oldQuestion=data[0],oldId=oldQuestion.id;
  const old={attempts:{[oldId]:{count:1,correctCount:1,firstCorrect:true,lastCorrect:true,lastSelected:oldQuestion.correct}},saved:[oldId],session:{ids:[oldId],index:0,label:'Previous V1 course',mode:'practice',answers:{[oldId]:oldQuestion.correct},checked:{[oldId]:true},flags:[],finished:false,deadline:null},lastResult:null};
  const d=await browser(JSON.stringify(old));
  check('V1 stored session without a filter stays compatible and completes',()=>{
    assert(d.has('Previous V1 course'));assert.equal(d.run('state.resultFilter'),'all');
    d.click('continue');assert(d.has('Exactly right!'));
    d.click('next');assert(d.has('Practice score')&&d.has('100%'));
    assertFilterUI(d,{all:1,incorrect:0,correct:1,skipped:0});
    assert.equal(d.run('state.attempts[bank[0].id].count'),1);
    d.click('result-filter','incorrect');
    assert(d.has('There are no questions in this category'));
  });
  const e=await browser(JSON.stringify(d.state()));
  check('selected filter survives reload and a new session resets it to All',()=>{
    e.click('progress');e.click('result');assert(e.has('No incorrect questions'));
    e.click('home');e.run(`makeSession(["${oldId}"],"Single practice");`);
    e.choose(oldQuestion.correct);e.click('check');e.click('next');
    assert.equal(e.run('state.resultFilter'),'all');assert.deepEqual(e.viewRows(),[oldId]);
  });
  const m=await browser(JSON.stringify(old));
  check('new session modal preserves data until explicit action; Escape and cancel keep unfinished work',()=>{
    const before=m.raw('JSON.stringify(state)');
    m.rawClick('start-mixed');m.rawClick('begin-mode','test');
    assert(m.modal.dialog.open);assert.equal(m.els['confirm-title'].textContent,'Start a new session?');
    assert.equal(m.els['confirm-cancel'].textContent,'Keep current session');
    assert.equal(m.raw('JSON.stringify(state)'),before);
    m.rawClick('home');assert.equal(m.raw('screen'),'mode-picker');
    let prevented=false;m.modal.events.cancel({preventDefault(){prevented=true;}});
    assert(prevented&&!m.modal.dialog.open);assert.equal(m.raw('JSON.stringify(state)'),before);
    m.rawClick('begin-mode','test');m.rawClick('confirm-cancel');assert.equal(m.raw('JSON.stringify(state)'),before);
    m.rawClick('begin-mode','test');m.rawClick('confirm-accept');
    assert(!m.modal.dialog.open);assert.equal(m.raw('state.session.mode'),'test');
    assert.equal(m.raw('state.attempts[bank[0].id].count'),1);
    assert(m.raw('state.saved.includes(bank[0].id)'));
  });
  check('unchecked Learn answer requires explicit move-on; cancellation does not change index',()=>{
    m.run('makeSession([bank[0].id,bank[1].id],"Learn fixture")');
    m.choose(0);m.rawClick('next');assert(m.modal.dialog.open);assert.equal(m.raw('state.session.index'),0);
    m.rawClick('confirm-cancel');assert.equal(m.raw('state.session.index'),0);
    m.rawClick('next');m.rawClick('confirm-accept');assert.equal(m.raw('state.session.index'),1);
    assert.equal(m.raw('state.attempts[bank[0].id].count'),1);
  });
  check('unanswered mock submit is explicit; time expiry dismisses stale modal and completes once',()=>{
    m.run('makeSession([bank[0].id,bank[1].id],"Mock fixture","mock")');
    m.rawClick('finish-mock');assert(m.modal.dialog.open);
    m.rawClick('confirm-cancel');assert.equal(m.raw('state.session.finished'),false);
    m.rawClick('finish-mock');m.raw('state.session.deadline=Date.now()-1;timerUpdate()');
    assert(!m.modal.dialog.open);assert.equal(m.raw('state.session.finished'),true);
    assert.equal(m.raw('state.lastResult.reason'),'time');
    const snapshot=m.raw('JSON.stringify(state)');m.rawClick('confirm-accept');
    assert.equal(m.raw('JSON.stringify(state)'),snapshot);
    m.run('makeSession([bank[0].id,bank[1].id],"Mock fixture","mock")');
    m.rawClick('finish-mock');m.rawClick('confirm-accept');assert.equal(m.raw('state.lastResult.reason'),'finished');
  });
  const backup=await browser(JSON.stringify(old));
  backup.rawClick('progress');
  const snapshot=backup.raw('JSON.stringify(state)');
  await backup.raw('importBackup({size:100,text:async()=>store.exportBackup(defaults())})');
  check('backup restore modal requires confirmation; canceled restore leaves current data intact',()=>{
    assert(backup.modal.dialog.open);assert.equal(backup.els['confirm-title'].textContent,'Restore this backup?');
    backup.rawClick('confirm-cancel');assert.equal(backup.raw('JSON.stringify(state)'),snapshot);
    assert(backup.has('Import canceled.'));
  });
  await backup.raw('importBackup({size:100,text:async()=>store.exportBackup(defaults())})');
  check('explicit backup restore updates progress only after confirmation',()=>{
    assert(backup.modal.dialog.open);assert.equal(backup.raw('JSON.stringify(state)'),snapshot);
    backup.rawClick('confirm-accept');assert.equal(backup.raw('Object.keys(state.attempts).length'),0);
    assert(backup.has('Backup restored.'));
  });
  const font=await browser();
  check('global font size reaches 50, 60, 100 and 150; Reset and bounds persist separately',()=>{
    font.click('settings');assert(font.has('Font size'));assert.equal(font.root.attrs['data-reading-size'],'100');
    for(let i=0;i<4;i++)font.click('reading-smaller');assert.equal(font.readingStored(),'60');
    font.click('reading-smaller');font.click('reading-smaller');assert.equal(font.readingStored(),'50');assert(font.disabled('reading-smaller'));
    for(let i=0;i<12;i++)font.click('reading-larger');assert.equal(font.readingStored(),'150');assert(font.disabled('reading-larger'));
    font.click('reading-reset');assert.equal(font.readingStored(),'100');assert.equal(font.root.attrs['data-reading-size'],'100');
  });
  const larger=await browser(null,'120');
  check('global font size survives reload, settings-only controls do not expose answers or mutate study state',()=>{
    assert.equal(larger.root.attrs['data-reading-size'],'120');larger.click('start-mixed');larger.click('begin-mode','test');
    larger.choose(1);const before=larger.run('JSON.stringify(state)');
    assert(!larger.has('reading-controls'));assert(!larger.has('id="feedback"'));
    larger.click('reading-smaller');assert.equal(larger.root.attrs['data-reading-size'],'120');
    larger.click('home');larger.click('settings');larger.click('reading-smaller');
    assert.equal(larger.root.attrs['data-reading-size'],'110');assert.equal(larger.run('JSON.stringify(state)'),before);
    larger.click('home');larger.click('continue');assert(!larger.has('id="feedback"'));assert(!larger.has('reading-controls'));assert.equal(larger.run('JSON.stringify(state)'),before);
  });
  const invalid=await browser(null,'999');
  const blocked=await browser(null,null,true);
  check('invalid or unavailable font preference defaults safely and can be changed in memory',()=>{
    assert.equal(invalid.root.attrs['data-reading-size'],'100');
    blocked.click('settings');blocked.click('reading-larger');assert.equal(blocked.root.attrs['data-reading-size'],'110');assert(blocked.has('Size could not be saved'));
    blocked.click('home');blocked.click('start-mixed');blocked.click('begin-mode','practice');blocked.choose(1);blocked.click('check');assert(blocked.has('id="feedback"'));assert.equal(blocked.run('Object.keys(state.attempts).length'),1);
  });
  check('global font size applies to results and corrections without inline controls or changing scores',()=>{
    const id=data[0].id;
    setupFixture(larger,[id,data[1].id]);const before=larger.run('JSON.stringify(state.lastResult)');
    assert(!larger.has('reading-controls'));assert.equal(larger.root.attrs['data-reading-size'],'110');
    larger.click('result-question',id);assert(larger.has('id="feedback"'));assert(!larger.has('reading-controls'));
    larger.click('home');larger.click('settings');larger.click('reading-reset');
    larger.click('result');assert.equal(larger.root.attrs['data-reading-size'],'100');assert.equal(larger.run('JSON.stringify(state.lastResult)'),before);
  });
  console.log('\n'+checks.length+' regression groups passed.');
})().catch(e=>{console.error(e);process.exit(1);});
