'use strict';
/* Run: node tests/telegram.cjs — offline simulated Telegram UI adapter checks. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dist=path.resolve(__dirname,'../docs');
const adapter=fs.readFileSync(path.join(dist,'telegram.js'),'utf8');
const shell=fs.readFileSync(path.join(dist,'index.html'),'utf8');
const storageCode=fs.readFileSync(path.join(dist,'storage.js'),'utf8');
const remindersCode=fs.readFileSync(path.join(dist,'reminders.js'),'utf8');
const quiz=fs.readFileSync(path.join(dist,'app.js'),'utf8');
const bank=JSON.parse(fs.readFileSync(path.join(dist,'questions.json'),'utf8'));
let groups=0;
function check(label,fn){fn();groups++;console.log('PASS',label);}
function fakeTelegram({back=true}={}){
  const calls={ready:0,expand:0,mainHide:0,secondaryHide:0,show:0,hide:0,onClick:0,profileReads:0};
  let backHandler;
  const app={
    ready(){calls.ready++;},expand(){calls.expand++;},
    MainButton:{hide(){calls.mainHide++;}},
    SecondaryButton:{hide(){calls.secondaryHide++;}},
    setHeaderColor(){},setBackgroundColor(){},setBottomBarColor(){},
  };
  if(back)app.BackButton={onClick(fn){calls.onClick++;backHandler=fn;},show(){calls.show++;},hide(){calls.hide++;}};
  for(const prop of ['initData','initDataUnsafe','user','profile']){
    Object.defineProperty(app,prop,{get(){calls.profileReads++;throw new Error('Identity data must not be read');}});
  }
  return {app,calls,back:()=>backHandler?.()};
}
async function harness({hash='',search='',sdk=null,proxy=false}={}){
  const scripts=[],classes=new Set(),events={},kv=new Map();let saved=null;
  const elements={
    main:{innerHTML:'',focus(){}},
    footer:{innerHTML:''},
    feedback:{focus(){},scrollIntoView(){}},
    'telegram-context':{hidden:true,textContent:''},
  };
  const modal=require('./dialog-shim.cjs')(elements);
  const doc={
    getElementById:id=>elements[id]||null,
    documentElement:{classList:{add:c=>classes.add(c)}},
    createElement:tag=>({tag,events:{},addEventListener(event,fn){this.events[event]=fn;}}),
    head:{appendChild(node){scripts.push(node);}},
    addEventListener:(event,fn)=>{events[event]=fn;},
    querySelector:()=>null,querySelectorAll:()=>[],
  };
  const win={location:{search,hash},confirm:()=>{throw Error('Native confirmation is prohibited');},scrollY:0,scrollTo(){}};
  if(sdk)win.Telegram={WebApp:sdk.app};
  if(proxy)win.TelegramWebviewProxy={postEvent(){}};
  const ctx=vm.createContext({document:doc,window:win,navigator:{},console,
    fetch:async()=>({ok:true,json:async()=>bank}),
    localStorage:{getItem:key=>kv.get(key)??null,setItem:(key,v)=>{saved=v;kv.set(key,v);}},
    setInterval:()=>0,
  });
  vm.runInContext(adapter,ctx);vm.runInContext(storageCode,ctx);vm.runInContext(remindersCode,ctx);vm.runInContext(quiz,ctx);
  await new Promise(r=>setImmediate(r));
  const rawClick=(action,value='')=>events.click({target:{closest:()=>({dataset:{action,value},disabled:false})}});
  const respond=()=>{if(modal.dialog.open)rawClick('confirm-accept');};
  return {scripts,classes,elements,win,modal,rawClick,run:input=>{const r=vm.runInContext(input,ctx);respond();return r;},
    click:(action,value='')=>{rawClick(action,value);respond();},
    choose:value=>events.change({target:{matches:()=>true,value:String(value)}}),
    getSaved:()=>saved};
}
(async()=>{
  const plain=await harness();
  check('normal browser makes no Telegram SDK request; ordinary Kid features remain',()=>{
    assert.equal(plain.scripts.length,0);
    assert.equal(plain.win.KidTelegram.isTelegram(),false);
    assert.equal(plain.elements['telegram-context'].hidden,true);
    assert(!plain.classes.has('is-telegram'));
    plain.click('start-mixed');plain.click('begin-mode','practice');
    assert(plain.elements.main.innerHTML.includes('Check answer'));
    assert(plain.elements.footer.innerHTML.includes('device/browser'));
  });
  const native=fakeTelegram();
  const app=await harness({sdk:native});
  check('existing SDK is reused, initialized once, and native bottom buttons hidden',()=>{
    assert.equal(app.scripts.length,0);
    assert.equal(app.win.KidTelegram.isReady(),true);
    assert.equal(native.calls.ready,1);assert.equal(native.calls.expand,1);
    assert.equal(native.calls.mainHide,1);assert.equal(native.calls.secondaryHide,1);
    assert.equal(native.calls.onClick,1);assert.equal(native.calls.profileReads,0);
    assert(app.classes.has('is-telegram'));
    assert(app.elements['telegram-context'].hidden);
    assert(app.elements.footer.innerHTML.includes('may be separate'));
  });
  check('Telegram Back follows app navigation without dropping active progress',()=>{
    app.click('subjects');app.click('subject','Fundamentals & Marketing');
    app.click('course','Introduction to Management');
    native.back();
    assert.equal(app.run('screen'),'courses');
    app.click('course','Introduction to Management');app.click('begin-mode','test');
    app.choose(1);app.click('next');
    assert.equal(app.run('state.session.index'),1);
    native.back();
    assert.equal(app.run('screen'),'home');
    assert.equal(app.run('state.session.index'),1);
    assert.equal(app.run('countAnswers(state.session)'),1);
    assert(app.elements.main.innerHTML.includes('Continue studying'));
    app.click('continue');
    assert.equal(app.run('screen'),'quiz');
    assert(!app.elements.main.innerHTML.includes('id="feedback"'));
    assert.equal(native.calls.ready,1);assert.equal(native.calls.expand,1);
    assert.equal(native.calls.profileReads,0);
    assert(!app.getSaved().includes('initData'));
  });
  const hints=await harness({hash:'#tgWebAppData=DO_NOT_STORE&tgWebAppVersion=8.0'});
  check('Telegram launch parameter triggers only official SDK; asynchronous success is safe',()=>{
    assert.equal(hints.scripts.length,1);
    const script=hints.scripts[0];
    assert.equal(script.src,'https://telegram.org/js/telegram-web-app.js');
    assert.equal(script.async,true);
    assert.equal(script.referrerPolicy,'no-referrer');
    assert.equal(hints.win.KidTelegram.isReady(),false);
    assert(hints.elements['telegram-context'].hidden);
    const sdk=fakeTelegram();
    hints.click('subjects');
    hints.win.Telegram={WebApp:sdk.app};
    script.events.load();script.events.load();
    assert.equal(sdk.calls.ready,1);assert.equal(sdk.calls.expand,1);
    assert.equal(sdk.calls.onClick,1);assert(sdk.calls.show>0);
    assert.equal(hints.win.KidTelegram.isReady(),true);
    sdk.back();assert.equal(hints.run('screen'),'home');
    assert.equal(sdk.calls.profileReads,0);
    assert(!hints.elements.main.innerHTML.includes('DO_NOT_STORE'));
    assert(!hints.elements.footer.innerHTML.includes('DO_NOT_STORE'));
    assert(!(hints.getSaved()||'').includes('DO_NOT_STORE'));
  });
  const failure=await harness({search:'?tgWebAppStartParam=test'});
  check('blocked or offline SDK leaves the ordinary quiz functional',()=>{
    assert.equal(failure.scripts.length,1);
    failure.scripts[0].events.error();
    assert.equal(failure.win.KidTelegram.isReady(),false);
    failure.click('start-mixed');failure.click('begin-mode','practice');
    assert(failure.elements.main.innerHTML.includes('Check answer'));
    failure.choose(failure.run('getQuestion().correct'));
    failure.click('check');
    assert(failure.elements.main.innerHTML.includes('Exactly right!'));
  });
  const proxy=await harness({proxy:true});
  check('native webview proxy is a supported SDK load hint',()=>assert.equal(proxy.scripts[0].src,'https://telegram.org/js/telegram-web-app.js'));
  const old=fakeTelegram({back:false});
  const legacy=await harness({sdk:old});
  check('older SDK without BackButton still permits all in-page navigation',()=>{
    assert.equal(old.calls.ready,1);assert.equal(old.calls.expand,1);
    legacy.click('subjects');legacy.click('home');
    assert.equal(legacy.run('screen'),'home');
    assert.equal(old.calls.profileReads,0);
  });
  const safe=fakeTelegram(),safeHarness=await harness({sdk:safe});
  check('Telegram native back cancels the confirmation without navigating or replacing progress',()=>{
    safeHarness.click('start-mixed');safeHarness.click('begin-mode','practice');
    safeHarness.click('home');safeHarness.click('start-mixed');
    const previous=safeHarness.run('JSON.stringify(state.session)');
    safeHarness.rawClick('begin-mode','test');assert(safeHarness.modal.dialog.open);
    safe.back();assert(!safeHarness.modal.dialog.open);
    assert.equal(safeHarness.run('screen'),'mode-picker');assert.equal(safeHarness.run('JSON.stringify(state.session)'),previous);
  });
  check('Telegram status banner is absent; safe-area styling remains',()=>{
    assert(!shell.includes('id="telegram-context"'));
    for(const h of [app,hints,failure,proxy,legacy,safeHarness]){assert(h.classes.has('is-telegram'));assert(h.elements['telegram-context'].hidden);}
  });
  check('reminder screen opens without reading Telegram signed identity; browser provides bot link',()=>{
    safeHarness.click('home');safeHarness.click('reminders');
    assert.equal(safeHarness.run('screen'),'reminders');
    assert(safeHarness.elements.main.innerHTML.includes('Allow access and check settings'));
    assert.equal(safe.calls.profileReads,0);
    safe.back();assert.equal(safeHarness.run('screen'),'settings');safe.back();assert.equal(safeHarness.run('screen'),'home');
    failure.click('reminders');assert(failure.elements.main.innerHTML.includes('Telegram is not ready'));
  });
  check('redesigned study navigation opens real settings, progress, and subject routes',()=>{
    safeHarness.click('home');assert(safeHarness.elements.main.innerHTML.includes('aria-label="Main navigation"'));
    assert(safeHarness.elements.main.innerHTML.includes('Continue studying'));
    safeHarness.click('settings');assert(safeHarness.elements.main.innerHTML.includes('Study reminders'));assert(safeHarness.elements.main.innerHTML.includes('Export backup'));
    safeHarness.click('progress');assert(safeHarness.elements.main.innerHTML.includes('Progress by subject'));
    safeHarness.click('home');safeHarness.click('subject','Fundamentals & Marketing');assert.equal(safeHarness.run('screen'),'courses');
    safeHarness.click('home');safeHarness.click('continue');assert.equal(safeHarness.run('screen'),'quiz');
    assert(!safeHarness.elements.main.innerHTML.includes('aria-label="Main navigation"'));
  });
  console.log('\n'+groups+' Telegram adapter test groups passed.');
})().catch(err=>{console.error(err);process.exit(1);});
