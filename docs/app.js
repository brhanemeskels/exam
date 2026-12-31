'use strict';
const main=document.getElementById('main');
const footer=document.getElementById('footer');
const KEY='kid-study-v1';
const THEMES=['Fundamentals & Marketing','HRM & Organizational Behavior','Innovation, Strategy & Projects','Statistics & Research','Operations & Finance'];
const WEIGHTS=[22,21,22,15,20];
const COURSE_WEIGHTS=[8,7,7,8,7,6,6,4,6,6,7,4,4,8,5,7];
const ABC=['A','B','C','D'];
const RESULT_FILTERS={all:'All',incorrect:'Incorrect',correct:'Correct',skipped:'Skipped'};
const CUSTOM_STATUS={all:'All questions',unseen:'Unseen',incorrect:'Last answer incorrect',saved:'Saved',due:'Due for review'};
const CUSTOM_COUNTS=['10','20','50','100','all'];
const DAYS=[1,3,7,14],DAY_MS=24*60*60*1000;
const defaultCustom=()=>({theme:'all',course:'all',difficulty:'all',status:'all',count:'20',mode:'practice'});
const COURSE_GROUPS=[
 [['Introduction to Management',['001','002']],['Principles of Marketing',['003','004','005']],['International Marketing',['more-01','more-02']]],
 [['Human Resource Management',['006','007','more-13','more-14']],['Organizational Behavior',['008','009']],['Leadership and Change Management',['010','more-03','more-04']]],
 [['Entrepreneurship',['011','more-05']],['Management Information Systems',['015','more-06']],['Strategic Management',['012','013','more-12','more-16']],['Project Management',['014','extra-06','more-07','more-15']]],
 [['Business Research Methods',['016','017','extra-09','more-10','more-11']],['Statistics for Management I',['018','019','extra-07','extra-08']],['Statistics for Management II',['020','extra-10']]],
 [['Operations Management',['021','extra-04','more-08','more-09']],['Financial Management',['022','023','024','extra-01','extra-02','extra-03']],['Operations Research',['extra-05']]]
];
const COURSES=COURSE_GROUPS.flatMap((group,i)=>group.map(([name,ids])=>({name,theme:THEMES[i],ids:ids.map(id=>'kid-'+id)}))).map((c,i)=>({...c,weight:COURSE_WEIGHTS[i]}));
let bank=[],byId=new Map(),screen='home',reviewTab='wrong',reviewQuestionId=null,modeSet='mixed',modeBack='home',courseTheme=THEMES[0],courseBack='subjects',customBack='home',customMessage='',storageOK=true,storageConflict=false,storageMessage='',storageRecoveryMessage='',backupMessage='',tick=null;
const defaults=()=>({attempts:{},saved:[],session:null,lastResult:null,resultFilter:'all',schedule:{},custom:defaultCustom()});
let state=defaults(),store=null;
function applyStorageStatus(result){storageOK=!!result?.ok;storageConflict=!!result?.conflict;storageMessage=result?.message||'';}
try{
  store=window.KidStorage?.create({location:window.location,onConflict:()=>{applyStorageStatus(store.status());renderFooter();}});
  if(store){const loaded=store.load();state={...defaults(),...loaded.state};applyStorageStatus(loaded);if(loaded.ok&&loaded.message)storageRecoveryMessage=loaded.message;}
  else{storageOK=false;storageMessage='Local storage support is unavailable. Reload to try again.';}
}catch(e){storageOK=false;storageMessage='Local storage could not be opened.';}
if(!Object.hasOwn(RESULT_FILTERS,state.resultFilter))state.resultFilter='all';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const attrs=(action,value='')=>`data-action="${esc(action)}" data-value="${esc(value)}"`;
const btn=(label,action,value='',klass='secondary',extra='')=>`<button type="button" class="${klass}" ${attrs(action,value)} ${extra}>${label}</button>`;
const isSaved=id=>state.saved.includes(id);
const save=()=>{if(!store)return false;try{const result=store.save(state);applyStorageStatus(result);return result.ok;}catch(e){storageOK=false;storageMessage='Your changes could not be saved locally.';return false;}};
const stats=()=>{const entries=Object.entries(state.attempts).filter(([id])=>byId.has(id));return {attempted:entries.length,correct:entries.filter(([,a])=>a.lastCorrect).length,wrong:entries.filter(([,a])=>!a.lastCorrect).length,firstCorrect:entries.filter(([,a])=>a.firstCorrect).length,saved:state.saved.filter(id=>byId.has(id)).length};};
const percent=(num,den)=>den?Math.round(num/den*100):0;
const shuffle=a=>{const arr=[...a];for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;};
const qLabel=(id)=>byId.get(id)?.topic||'Management';
const countAnswers=s=>Object.keys(s.answers||{}).filter(id=>s.ids.includes(id)&&Number.isInteger(s.answers[id])).length;
const active=()=>state.session&&!state.session.finished&&state.session.ids.length>0;
const isDeferred=s=>s?.mode==='mock'||s?.mode==='test';
const modeName=s=>s?.mode==='mock'?'Mock exam':s?.mode==='test'?'Test mode':'Learn mode';
const getQuestion=()=>byId.get(state.session?.ids[state.session?.index]);
function updateSchedule(id,isCorrect,uncertain=false,now=Date.now()){
  const existing=state.schedule[id];
  // Epoch intervals are rolling 24-hour periods; only committed answers count.
  if(!isCorrect||uncertain||!existing){state.schedule[id]={stage:0,dueAt:now+DAY_MS};return;}
  if(existing.dueAt>now)return; // early correct: leave the original review date unchanged
  const stage=Math.min(DAYS.length-1,existing.stage+1);
  state.schedule[id]={stage,dueAt:now+DAYS[stage]*DAY_MS};
}
function migrateSchedule(){
  let changed=false;
  for(const id of Object.keys(state.attempts))if(byId.has(id)&&!state.schedule[id]){state.schedule[id]={stage:0,dueAt:0};changed=true;}
  return changed;
}
function dueIds(now=Date.now()){return Object.keys(state.schedule).filter(id=>byId.has(id)&&state.attempts[id]&&state.schedule[id].dueAt<=now).sort((a,b)=>state.schedule[a].dueAt-state.schedule[b].dueAt||a.localeCompare(b));}
const record=(id,selected,uncertain=false,now=Date.now())=>{const q=byId.get(id);if(!q||!Number.isInteger(selected)||selected<0||selected>3)return;const isCorrect=selected===q.correct;let a=state.attempts[id]||{count:0,correctCount:0,firstCorrect:isCorrect};a.count++;a.correctCount+=isCorrect?1:0;a.lastCorrect=isCorrect;a.lastSelected=selected;state.attempts[id]=a;updateSchedule(id,isCorrect,uncertain,now);};
const READING_SIZE_KEY='kid-reading-size-v1';
const READING_SIZES=[90,100,110,120,130];
let readingSize=100,readingPanel=false,readingSizeSaved=true;
try{const stored=Number(localStorage.getItem(READING_SIZE_KEY));if(READING_SIZES.includes(stored))readingSize=stored;}catch(_){readingSizeSaved=false;}
function readingControls(hidden=false){
 return `<div id="reading-controls" class="reading-controls" ${hidden?'hidden':''} role="group" aria-label="Reading text size">${btn('A−','reading-smaller','','secondary',`aria-label="Decrease reading text size" ${readingSize===90?'disabled':''}`)}<span class="reading-value" role="status" aria-live="polite">${readingSize}%</span>${btn('A+','reading-larger','','secondary',`aria-label="Increase reading text size" ${readingSize===130?'disabled':''}`)}${btn('Reset','reading-reset','','quiet','aria-label="Reset reading text size to 100 percent"')}${readingSizeSaved?'':'<small class="reading-unsaved" role="status">Size could not be saved on this device.</small>'}</div>`;
}
function readingToggle(){return btn('Aa','reading-toggle','','secondary reading-toggle',`aria-label="Reading text size" aria-expanded="${readingPanel}" aria-controls="reading-controls"`);}
function adjustReading(delta){
 const i=READING_SIZES.indexOf(readingSize);
 readingSize=delta===0?100:READING_SIZES[Math.max(0,Math.min(READING_SIZES.length-1,i+delta))];
 try{localStorage.setItem(READING_SIZE_KEY,String(readingSize));readingSizeSaved=true;}catch(_){readingSizeSaved=false;}
 preserveScroll(render);
 const action=delta===0?'reading-reset':delta>0?'reading-larger':'reading-smaller';
 const control=document.querySelector(`button[data-action="${action}"]`);
 (control?.disabled?document.querySelector('button[data-action="reading-reset"]'):control)?.focus({preventScroll:true});
}
const telegramContext=()=>window.KidTelegram?.isTelegram()===true;
const remindersController=window.KidReminders?.create();
const storageNote=()=>telegramContext()?'Progress is stored locally in this Telegram webview and may be separate from your regular browser.':'Progress is stored on this device/browser.';
const renderFooter=()=>{footer.innerHTML=`<p><strong>Kid</strong> · ${storageNote()}</p>${storageRecoveryMessage&&storageRecoveryMessage!==storageMessage?`<p class="notice" role="status">${esc(storageRecoveryMessage)}</p>`:''}${storageMessage||!storageOK?`<p class="error" role="status">${esc(storageMessage||'Browser storage is unavailable. Progress may be lost when you leave.')}${storageConflict?' Unsaved work in this tab may be lost on reload. Export a backup from My progress before reloading if needed.':''}</p>${storageConflict?btn('Reload latest progress','reload-storage','','secondary wide'):''}`:''}<p>${bank.length} original practice questions, not official exam papers. ${['home','progress','settings','about','reminders'].includes(screen)?'':btn('About Kid','about','','quiet','style="min-height:44px;padding:0 3px;font-size:.79rem;text-decoration:underline"')}</p>`;};
const preserveScroll=fn=>{const y=window.scrollY;fn();window.scrollTo(0,y);};
function show(next,focus=true){if(screen!==next)readingPanel=false;screen=next;render();if(focus){window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});}}
// In-app confirmation: actions only run after the learner explicitly accepts.
let pendingConfirm=null;
const confirmDialog=document.getElementById('kid-confirm');
function askConfirm(title,message,acceptLabel,onAccept,onCancel=null,cancelLabel='Cancel'){
  if(pendingConfirm||!confirmDialog)return;
  const cancel=document.getElementById('confirm-cancel'),accept=document.getElementById('confirm-accept');
  document.getElementById('confirm-title').textContent=title;
  document.getElementById('confirm-message').textContent=message;
  accept.textContent=acceptLabel;cancel.textContent=cancelLabel;
  pendingConfirm={onAccept,onCancel,returnFocus:document.activeElement};
  try{confirmDialog.showModal();cancel.focus();window.KidTelegram?.setBack(true,telegramBack);}
  catch(e){pendingConfirm=null;onCancel?.();}
}
function resolveConfirm(accepted=false){
  if(!pendingConfirm)return;
  const current=pendingConfirm;pendingConfirm=null;
  if(confirmDialog.open)confirmDialog.close();
  window.KidTelegram?.setBack(screen!=='home',telegramBack);
  if(current.returnFocus?.isConnected)current.returnFocus.focus({preventScroll:true});
  if(accepted)current.onAccept();else current.onCancel?.();
}
confirmDialog?.addEventListener('cancel',e=>{e.preventDefault();resolveConfirm(false);});
confirmDialog?.addEventListener('close',()=>{if(!confirmDialog.open&&pendingConfirm)resolveConfirm(false);});
function makeSession(ids,label,mode='practice',approved=false){
  ids=[...new Set(ids.filter(id=>byId.has(id)))];if(!ids.length)return;
  if(active()&&!approved){const previous=state.session;askConfirm('Start a new session?','Your past attempts and saved questions will be kept. Your unfinished session will be replaced.','Start new session',()=>{if(state.session===previous)makeSession(ids,label,mode,true);},null,'Keep current session');return;}
  const seconds=90*ids.length;
  state.session={ids,index:0,label,mode,answers:{},checked:{},flags:[],uncertain:{},finished:false,deadline:mode==='mock'?Date.now()+seconds*1000:null};
  save();show('quiz');
}
function selectTheme(theme,back){if(!THEMES.includes(theme))return;courseTheme=theme;courseBack=back;show('courses');}
function courseQuestions(course){return bank.filter(q=>q.theme===course.theme&&(q.course?q.course===course.name:course.ids.includes(q.id))).map(q=>q.id);}
function fullMockReady(){return COURSES.every(c=>courseQuestions(c).length>=c.weight);}
function chooseMode(set,back){
  if(set!=='mixed'&&!THEMES.includes(set)&&!COURSES.some(c=>c.name===set))return;
  modeSet=set;modeBack=back;show('mode-picker');
}
function modeIds(){const course=COURSES.find(c=>c.name===modeSet);return modeSet==='mixed'?bank.map(q=>q.id):course?courseQuestions(course):bank.filter(q=>q.theme===modeSet).map(q=>q.id);}
function startChosenMode(mode){
  const source=modeSet==='mixed'?'Mixed practice':modeSet;
  const ids=shuffle(modeIds());
  makeSession(modeSet==='mixed'?ids.slice(0,20):ids,source,mode);
}
function startMock(){
  let chosen=[];const size=Math.min(20,bank.length);
  const quota=[4,4,4,3,5];
  THEMES.forEach((theme,i)=>chosen.push(...shuffle(bank.filter(q=>q.theme===theme).map(q=>q.id)).slice(0,quota[i])));
  chosen=chosen.slice(0,size);if(chosen.length<size){chosen.push(...shuffle(bank.filter(q=>!chosen.includes(q.id)).map(q=>q.id)).slice(0,size-chosen.length));}
  makeSession(shuffle(chosen),'Short mixed mock','mock');
}
function normalizeCustom(filters){
  const f={...defaultCustom(),...filters};
  if(f.theme!=='all'&&!THEMES.includes(f.theme))f.theme='all';
  const c=COURSES.find(course=>course.name===f.course);
  if(f.course!=='all'&&(!c||(f.theme!=='all'&&c.theme!==f.theme)))f.course='all';
  if(!['all','Easy','Medium','Hard'].includes(f.difficulty))f.difficulty='all';
  if(!Object.hasOwn(CUSTOM_STATUS,f.status))f.status='all';
  if(!CUSTOM_COUNTS.includes(f.count))f.count='20';
  if(!['practice','test'].includes(f.mode))f.mode='practice';
  return f;
}
function filterPool(filters=state.custom,now=Date.now()){
  const f=normalizeCustom(filters);
  // Invalid externally supplied filters should not silently broaden a practice set.
  if(['theme','course','difficulty','status'].some(k=>Object.hasOwn(filters,k)&&filters[k]!==f[k]))return [];
  const course=f.course==='all'?null:COURSES.find(c=>c.name===f.course);
  const courseIds=course?new Set(courseQuestions(course)):null;
  const saved=new Set(state.saved);
  const due=f.status==='due'?new Set(dueIds(now)):null;
  return bank.filter(q=>(f.theme==='all'||q.theme===f.theme)&&(!courseIds||courseIds.has(q.id))&&(f.difficulty==='all'||q.difficulty===f.difficulty)&&(
    f.status==='all'||(f.status==='unseen'&&!state.attempts[q.id])||(f.status==='incorrect'&&state.attempts[q.id]?.lastCorrect===false)||(f.status==='saved'&&saved.has(q.id))||(f.status==='due'&&due.has(q.id))
  )).map(q=>q.id);
}
function customCount(filters=state.custom,pool=filterPool(filters)){return filters.count==='all'?pool.length:Math.min(Number(filters.count)||20,pool.length);}
function updateCustom(key,value){
  if(!Object.hasOwn(defaultCustom(),key))return;
  const next=normalizeCustom({...state.custom,[key]:value});
  customMessage=key==='theme'&&state.custom.course!=='all'&&next.course==='all'?'The previous course is not in this theme, so Course was reset to All courses.':'';
  state.custom=next;save();preserveScroll(render);
  document.getElementById('custom-'+key)?.focus({preventScroll:true});
}
function openCustom(back='home',courseName=null,status=null){
  customBack=back;customMessage='';
  if(courseName){const course=COURSES.find(c=>c.name===courseName);if(!course)return;state.custom=normalizeCustom({...defaultCustom(),theme:course.theme,course:course.name,status:status||'all',count:'10'});save();}
  show('custom');
}
function startCustom(){
  const f=state.custom,pool=filterPool(f),n=customCount(f,pool);
  if(!n)return;
  const ids=f.status==='due'?dueIds().filter(id=>pool.includes(id)).slice(0,n):shuffle(pool).slice(0,n);
  const group=f.course!=='all'?f.course:f.theme!=='all'?f.theme:'Mixed topics';
  makeSession(ids,'Custom · '+group+' · '+CUSTOM_STATUS[f.status],f.mode);
}
function startDue(n){const ids=dueIds().slice(0,n);if(ids.length)makeSession(ids,'Due review','practice');}
function startFullMock(){
  if(!fullMockReady())return;
  const ids=COURSES.flatMap(c=>shuffle(courseQuestions(c)).slice(0,c.weight));
  makeSession(shuffle(ids),'Full blueprint practice mock','mock');
}
function toggleSave(id){if(!byId.has(id))return;state.saved=isSaved(id)?state.saved.filter(i=>i!==id):[...state.saved,id];save();preserveScroll(render);}
function sessionResult(reason='finished'){
  const s=state.session;if(!s||s.finished)return;
  if(isDeferred(s)){for(const id of s.ids)if(Number.isInteger(s.answers[id]))record(id,s.answers[id],!!s.uncertain?.[id]);}
  s.finished=true;s.finishReason=reason;
  const rows=s.ids.map(id=>{const selected=s.mode==='practice'&&!s.checked[id]?null:Number.isInteger(s.answers[id])?s.answers[id]:null;return {id,selected,uncertain:selected!==null&&!!s.uncertain?.[id]};});
  state.lastResult={label:s.label,mode:s.mode,rows,reason};
  state.resultFilter='all';reviewQuestionId=null;save();
}
function finish(reason='finished'){sessionResult(reason);show('result');}
function choose(id,n){
  const s=state.session;if(!s||s.finished||s.checked[id]||s.ids[s.index]!==id||!Number.isInteger(n)||n<0||n>3)return;
  if(s.mode==='mock'&&s.deadline<=Date.now()){finish('time');return;}
  s.uncertain=s.uncertain||{};
  if(s.answers[id]!==n)delete s.uncertain[id];
  s.answers[id]=n;save();
  const confidence=document.getElementById('answer-uncertain');if(confidence){confidence.disabled=false;confidence.checked=!!s.uncertain[id];}
  document.querySelectorAll('.option').forEach(el=>el.classList.toggle('selected',Number(el.dataset.index)===n));
  const submit=document.getElementById('check');if(submit)submit.disabled=false;
  const clear=document.querySelector('button[data-action="clear"]');if(clear)clear.disabled=false;
  renderFooter();
}
function checkAnswer(){
  const s=state.session,q=getQuestion();if(!s||!q||s.mode!=='practice'||s.finished||s.checked[q.id]||!Number.isInteger(s.answers[q.id]))return;
  s.checked[q.id]=true;record(q.id,s.answers[q.id],!!s.uncertain?.[q.id]);save();render();
  document.getElementById('feedback')?.scrollIntoView({block:'nearest',behavior:'auto'});
  document.getElementById('feedback')?.focus({preventScroll:true});
}
function nextQuestion(approved=false){const s=state.session,q=getQuestion();if(!s||s.finished)return;if(s.mode==='mock'&&s.deadline<=Date.now()){finish('time');return;}if(s.mode==='practice'&&q&&!s.checked[q.id]&&Number.isInteger(s.answers[q.id])&&!approved){askConfirm('Move to the next question?','This answer has not been checked and will not count toward your progress.','Move on',()=>{if(state.session===s&&getQuestion()===q)nextQuestion(true);},null,'Keep answering');return;}if(s.index<s.ids.length-1){s.index++;save();show('quiz');}else if(isDeferred(s)){show('mock-summary');}else finish();}
function prevQuestion(){const s=state.session;if(!s||!s.index)return;s.index--;save();show('quiz');}
function jump(index){const s=state.session;if(!s||!isDeferred(s)||!Number.isInteger(index)||index<0||index>=s.ids.length)return;s.index=index;save();show('quiz');}
function toggleFlag(){const s=state.session,q=getQuestion();if(!s||!q||!isDeferred(s))return;s.flags=s.flags.includes(q.id)?s.flags.filter(x=>x!==q.id):[...s.flags,q.id];save();preserveScroll(render);}
function clearAnswer(){const s=state.session,q=getQuestion();if(!s||!q||!isDeferred(s)||s.finished)return;delete s.answers[q.id];if(s.uncertain)delete s.uncertain[q.id];save();preserveScroll(render);}
function setUncertain(value){
  const s=state.session,q=getQuestion();
  if(!active()||!q||s.checked[q.id]||!Number.isInteger(s.answers[q.id]))return;
  if(s.mode==='mock'&&s.deadline<=Date.now()){finish('time');return;}
  s.uncertain=s.uncertain||{};if(value)s.uncertain[q.id]=true;else delete s.uncertain[q.id];
  save();renderFooter();
}
function formatClock(ms){const sec=Math.max(0,Math.ceil(ms/1000));return [Math.floor(sec/60),sec%60].map(n=>String(n).padStart(2,'0')).join(':');}
function timerUpdate(){
  if(!active()||state.session.mode!=='mock')return;const left=state.session.deadline-Date.now();
  if(left<=0){if(pendingConfirm)resolveConfirm(false);sessionResult('time');if(['quiz','mock-summary','result','result-question'].includes(screen))show('result');else render();return;}
  const t=document.getElementById('timer');if(t){t.textContent=formatClock(left);t.classList.toggle('urgent',left<=60000);}
}
function pageTitle(title,sub,back='home'){return `<div class="page-title">${btn('Back',''+back,'','back')}<h1>${title}</h1><p>${sub}</p></div>`;}
function statsCards(){const s=stats();return `<div class="stats"><div class="stat"><strong>${s.attempted}/${bank.length}</strong><span>Questions tried</span></div><div class="stat"><strong>${s.attempted?percent(s.firstCorrect,s.attempted)+'%':'—'}</strong><span>First-attempt accuracy</span></div><div class="stat"><strong>${s.wrong}</strong><span>Mistakes to review</span></div></div>`;}
function action(icon,title,detail,action,value='',count=''){return `<button class="action-card" ${attrs(action,value)}><span class="action-icon" aria-hidden="true">${icon}</span><span class="action-copy"><strong>${title}</strong>${detail?`<span>${detail}</span>`:''}</span>${count!==''?`<span class="action-count">${count}</span>`:''}</button>`;}
function dueCard(){
  const count=dueIds().length;
  return `<section class="card due-card"><div><h2>Due review · ${count}</h2><p>${count?'Revisit your oldest due questions before learning more.':'No questions due now. Try new questions or keep studying.'}</p></div><div class="due-actions">${count?btn('Start '+Math.min(10,count)+' due questions','start-due','10','primary'):btn('Custom practice','custom-open','','secondary')}${count>10?btn('Start '+Math.min(20,count)+' due questions','start-due','20','secondary'):''}</div><p class="notice">Simple review schedule, not an adaptive model or a guarantee of exam success.</p></section>`;
}
function home(){
  const s=state.session;
  const continuation=active()?`<section class="focus-card"><div class="focus-copy"><span class="label">Continue studying</span><h2>${esc(s.label)}</h2><p>${modeName(s)} · Question ${s.index+1} of ${s.ids.length}</p></div><div class="progress-track" role="progressbar" aria-label="Question position" aria-valuemin="0" aria-valuemax="${s.ids.length}" aria-valuenow="${s.index+1}"><span style="width:${percent(s.index+1,s.ids.length)}%"></span></div>${btn('Continue <span aria-hidden="true">→</span>','continue','','primary wide')}</section>`:`<section class="focus-card"><h1>Ready to study?</h1>${btn('Start mixed practice <span aria-hidden="true">→</span>','start-mixed','','primary wide')}</section>`;
  return `<div class="page study-home">${continuation}<section><div class="section-heading"><h2>Subjects</h2></div><div class="subj subject-list">${subjectCards(true)}</div></section><section><div class="section-heading"><h2>Practice & review</h2></div><div class="actions">${action('☷','Custom practice','','custom-open')}${action('◷',fullMockReady()?'Mock exams':'Short mock exam',fullMockReady()?'20 or 100 questions · timed':'20 questions · 30 minutes','mock-intro')}${action('↻','Review mistakes','','review','wrong',stats().wrong)}${action('☆','Saved questions','','review','saved',stats().saved)}</div></section>${dueIds().length?dueCard():''}</div>`;
}
function settings(){return `<div class="page">${pageTitle('Settings','Manage your study tools and local data.')}<section class="card reading-settings"><h2>Reading text size</h2>${readingControls()}</section><section class="actions">${action('◷','Study reminders','Optional Telegram messages','reminders')}${action('ⓘ','About Kid','Question bank, privacy and references','about')}</section>${backupCard()}</div>`;}
function bottomNav(){const tab=screen==='progress'?'progress':['settings','reminders','about'].includes(screen)?'settings':'home';
  const items=[['home','Study','<path d="M3 5c4-2 6-1 9 1v15c-3-2-5-3-9-1zM21 5c-4-2-6-1-9 1v15c3-2 5-3 9-1z"/>'],['progress','Progress','<path d="M5 19v-6M12 19V8M19 19V4"/>'],['settings','Settings','<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>']];
  return `<nav class="bottom-nav" aria-label="Main navigation">${items.map(([id,label,icon])=>btn(`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icon}</svg><span>${label}</span>`,id,'','nav-tab',tab===id?'aria-current="page"':'')).join('')}</nav>`;
}
function reminders(){
  const r=remindersController?.status();
  const title=pageTitle('Study reminders','Choose when Kid should send you a study reminder in Telegram.','settings');
  const privacy='<p>Reminders are optional. With your permission, Kid sends your signed Telegram session to the reminder service to verify your account. The server stores your Telegram chat ID and chosen schedule only; study answers and progress stay on this device. Turning reminders off deletes the stored reminder data.</p>';
  if(!telegramContext())return `<div class="page">${title}<section class="card custom-form">${privacy}<p>Reminders work through Telegram messages, not browser notifications.</p><a class="primary wide" href="https://t.me/KidExamBot" target="_blank" rel="noopener noreferrer">Open @KidExamBot</a></section></div>`;
  if(!r||!window.KidReminders.available())return `<div class="page">${title}<section class="card custom-form">${privacy}<p role="status">Telegram is not ready for reminders. Close and reopen Kid using @KidExamBot, or update Telegram.</p>${btn('Try again','reminders','','secondary wide')}</section></div>`;
  const status=r.message?`<p class="${r.error?'error':'notice'}" role="status">${esc(r.message)}</p>`:'';
  if(!r.loaded)return `<div class="page">${title}<section class="card custom-form">${privacy}${status}${btn(r.busy?'Checking…':'Allow access and check settings','reminders-get','','primary wide',r.busy?'disabled':'')}</section></div>`;
  const d=r.draft;const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];const next=r.nextAt?new Date(r.nextAt).toLocaleString(undefined,{timeZone:r.schedule?.timeZone||d.timeZone}):'';
  return `<div class="page">${title}<section class="card custom-form">${privacy}
    <p class="notice" role="status">${r.schedule?'Reminders on'+(next?' · Next: '+esc(next)+' ('+esc(r.schedule.timeZone)+')':''):'Reminders off'}</p>
    ${status}<div class="field"><label for="reminder-time">Reminder time (5-minute steps)</label><input id="reminder-time" type="time" step="300" required value="${window.KidReminders.formatTime(d.minuteOfDay)}" ${r.busy?'disabled':''}></div>
    <fieldset class="reminder-days"><legend>Reminder days</legend>${days.map((day,i)=>`<label><input type="checkbox" name="reminder-day" value="${i}" ${d.weekdays.includes(i)?'checked':''} ${r.busy?'disabled':''}> ${day}</label>`).join('')}</fieldset>
    <p>Time zone: <strong>${esc(d.timeZone)}</strong></p>
    ${btn(r.busy?'Please wait…':r.schedule?'Save reminder changes':'Turn on reminders','reminders-save','','primary wide',r.busy?'disabled':'')}
    ${r.schedule?btn('Turn off and delete reminder data','reminders-delete','','secondary wide',r.busy?'disabled':''):''}
    </section></div>`;
}
async function reminderAction(action){
  if(screen!=='reminders'||!remindersController)return;
  const r=remindersController.status();
  let chosen;
  if(action==='save')chosen={minuteOfDay:window.KidReminders.parseTime(document.getElementById('reminder-time')?.value),weekdays:Array.from(document.querySelectorAll('input[name="reminder-day"]:checked')).map(el=>Number(el.value)),timeZone:r.draft.timeZone};
  const work=remindersController.request(action,chosen);
  render();await work;
  if(screen==='reminders')render();
}
function subjectCards(compact=false){return THEMES.map((t,i)=>{const qs=bank.filter(q=>q.theme===t);const tried=qs.filter(q=>state.attempts[q.id]).length;return `<button class="subject-card" ${attrs('subject',t)} ${qs.length?'':'disabled'}><span><strong>${esc(t)}</strong>${compact?'':`<small>${WEIGHTS[i]}% of 2015 blueprint</small>`}</span><span class="action-count" aria-label="${tried} of ${qs.length} questions tried">${tried}/${qs.length}</span>${!compact||tried?`<span class="small-track" aria-hidden="true"><i style="width:${percent(tried,qs.length)}%"></i></span>`:''}</button>`;}).join('');}
function subjects(){return `<div class="page">${pageTitle('Choose a subject','Choose a theme, then a course.')}<div class="subj">${subjectCards()}</div><div class="notice">2015 E.C. reference weights. Current official exam distribution is not confirmed.</div></div>`;}
function courses(){
  const theme=courseTheme,themeQuestions=bank.filter(q=>q.theme===theme),total=themeQuestions.length,seen=themeQuestions.filter(q=>state.attempts[q.id]).length;
  const cs=COURSES.filter(c=>c.theme===theme).map(c=>({c,ids:courseQuestions(c)})).filter(x=>x.ids.length);
  const label=n=>n+' question'+(n===1?'':'s');
  return `<div class="page">${pageTitle(esc(theme),'Study the entire theme or focus on one course.',courseBack)}
  <button class="action-card" ${attrs('whole-theme',theme)}><span class="action-icon" aria-hidden="true">▤</span><span class="action-copy"><strong>All theme questions</strong><span>${label(total)} across all courses · ${seen} tried</span></span><span class="action-count">${total}</span></button>
  <section><div class="section-heading"><h2>Choose a course</h2><p>${cs.length} available</p></div><div class="subj">${cs.map(({c,ids})=>{const tried=ids.filter(id=>state.attempts[id]).length;return `<button class="subject-card" ${attrs('course',c.name)}><span><strong>${esc(c.name)}</strong><small>${label(ids.length)} · ${tried} tried</small></span><span class="action-count">${tried}/${ids.length}</span><span class="small-track" aria-hidden="true"><i style="width:${percent(tried,ids.length)}%"></i></span></button>`;}).join('')}</div></section>
  <div class="notice">Original practice questions, not official exam papers.</div></div>`;
}
function modePicker(){
  const mixed=modeSet==='mixed',total=modeIds().length,n=mixed?Math.min(20,total):total;
  const title=mixed?'Mixed practice':esc(modeSet),setLabel=mixed?'Mixed themes':THEMES.includes(modeSet)?'All questions in this theme':'All questions in this course';
  return `<div class="page">${pageTitle(title,'Choose how to study.',modeBack)}
  <div class="mode-set"><span class="chip">${n} question${n===1?'':'s'} · ${setLabel}</span><p>Both modes are untimed.</p></div>
  <section class="mode-choices" aria-label="Choose study mode">
    <button class="mode-card" ${attrs('begin-mode','practice')}><span class="mode-card-top"><span class="action-icon" aria-hidden="true">✓</span><span class="mode-pill">After each question</span></span><strong>Learn mode</strong><span class="mode-desc">Check answers as you go, with explanations for every choice.</span><span class="mode-start">Start learning</span></button>
    <button class="mode-card" ${attrs('begin-mode','test')}><span class="mode-card-top"><span class="action-icon test-symbol" aria-hidden="true">▤</span><span class="mode-pill">After all questions</span></span><strong>Test mode</strong><span class="mode-desc">See your score and explanations after submitting the full set.</span><span class="mode-start">Start test</span></button>
  </section><div class="notice">In Test mode, skip, revisit or change answers before submitting.</div></div>`;
}
function customOption(value,label,selected){return `<option value="${esc(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`;}
function customField(key,label,items){return `<div class="field"><label for="custom-${key}">${label}</label><select id="custom-${key}" name="${key}" data-custom="${key}">${items.map(([value,text])=>customOption(value,text,state.custom[key])).join('')}</select></div>`;}
function custom(){
  const f=state.custom,pool=filterPool(f),n=customCount(f,pool);
  const group=f.course!=='all'?f.course:f.theme!=='all'?f.theme:'All courses';
  const courses=COURSES.filter(c=>f.theme==='all'||c.theme===f.theme);
  return `<div class="page">${pageTitle('Custom practice','Build a set from the exact questions you want to study.',customBack)}
  <section class="card custom-form"><div class="custom-fields">
  ${customField('theme','Theme',[['all','All themes'],...THEMES.map(v=>[v,v])])}
  ${customField('course','Course',[['all','All courses'],...courses.map(c=>[c.name,c.name])])}
  ${customField('difficulty','Difficulty (editorial)',[['all','All levels'],['Easy','Easy'],['Medium','Medium'],['Hard','Hard']])}
  ${customField('status','Question status',Object.entries(CUSTOM_STATUS))}
  ${customField('count','Number of questions',CUSTOM_COUNTS.map(v=>[v,v==='all'?'All matching':v]))}
  ${customField('mode','Study mode',[['practice','Learn · feedback after each'],['test','Test · feedback at end']])}
  </div><div class="custom-summary" role="status"><strong>${pool.length} available · ${n} in your session</strong><p>${esc(group)} · ${esc(f.difficulty==='all'?'All levels':f.difficulty)} · ${esc(CUSTOM_STATUS[f.status])} · ${f.mode==='practice'?'Learn':'Test'}</p>${customMessage?`<p>${esc(customMessage)}</p>`:''}${!n?'<p>No questions match these filters. Change a filter or reset to find more.</p>':f.count!=='all'&&Number(f.count)>pool.length?`<p>Only ${pool.length} match your filters; your requested ${esc(f.count)} is capped to ${n} without adding other questions.</p>`:''}</div>
  <div class="custom-actions">${btn('Start '+n+' question'+(n===1?'':'s'),'custom-start','','primary',!n?'disabled':'')}${btn('Reset filters','custom-reset','','secondary')}</div><p class="notice">Filter choices stay on this device. Due queues are oldest first; other sets are sampled without duplicates. Both modes are untimed.</p></section></div>`;
}
function mockIntro(){
  const n=Math.min(bank.length,20),ready=fullMockReady();
  return `<div class="page">${pageTitle(ready?'Choose a mock exam':'Short mock exam','Test what you know without seeing corrections until submission.')}
  <section class="card page"><div><span class="chip">Short practice</span><h2 style="margin-top:12px">${n} questions · ${n*1.5} minutes</h2><p style="margin-top:8px">A quick timed test across the five themes.</p></div>${btn('Start short mock','start-mock','','primary wide')}</section>
  ${ready?`<section class="card page"><div><span class="chip">Full practice</span><h2 style="margin-top:12px">100 questions · 150 minutes (practice timer)</h2><p style="margin-top:8px">A timed practice mock using the 2015 E.C. reference blueprint's course weights. Each attempt samples a fresh set from the bank.</p></div>${btn('Start full mock','start-full-mock','','primary wide')}</section>`:''}
  <div class="notice">These are original practice questions, not official examination papers. You can answer, skip, flag and revisit questions. The timer continues if you leave or refresh; scores and explanations appear after submission.</div></div>`;
}
function questionOptions(q,selected,reveal){return q.options.map((o,i)=>{const correct=reveal&&i===q.correct,incorrect=reveal&&i===selected&&i!==q.correct;const classes=['option',i===selected?'selected':'',reveal?'result':'',correct?'correct':'',incorrect?'incorrect':''].filter(Boolean).join(' ');const tag=correct?(i===selected?'Correct · yours':'Correct answer'):incorrect?'Your answer':'';return `<label class="${classes}" data-index="${i}">${reveal?'':`<input type="radio" name="answer" value="${i}" ${i===selected?'checked':''} aria-label="${ABC[i]}. ${esc(o)}">`}<span class="letter" aria-hidden="true">${ABC[i]}</span><span class="option-text">${esc(o)}</span>${tag?`<span class="choice-tag">${tag}</span>`:''}</label>`;}).join('');}
function referenceLink(q){try{const url=new URL(q.reference);if(url.protocol==='https:'&&['openstax.org','ocw.mit.edu','open.umn.edu','staging.open.umn.edu','www.open.edu','open.oregonstate.education','opentextbc.ca','www.gutenberg.org','www.saylor.org','learn.saylor.org','courses.lumenlearning.com','pressbooks.bccampus.ca','ecampusontario.pressbooks.pub','open.lib.umn.edu','opentextbook.site','usq.pressbooks.pub','www.wto.org','www.trade.gov','www.ocw.mit.edu','pressbooks.senecapolytechnic.ca'].includes(url.hostname))return `<p class="notice">Related reading (general reference): <a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">Study resource</a> · Original Kid question, not an official exam item.</p>`;}catch(e){}return ''; }
function feedback(q,selected,uncertain=false){const correct=selected===q.correct;const heading=correct?'Exactly right!':selected===null?'Not answered':'Not quite — keep learning';return `<section id="feedback" class="feedback" aria-live="polite" tabindex="-1"><div class="feedback-banner ${correct?'':'wrong'}"><span class="feedback-icon" aria-hidden="true">${correct?'✓':'!'}</span><div><strong>${heading}</strong><p>Correct answer: ${ABC[q.correct]}. ${esc(q.options[q.correct])}</p>${uncertain?'<p class="confidence-tag">Marked not sure before submitting.</p>':''}</div></div><div class="card explanation"><h2>Why this answer is correct</h2><p>${esc(q.explanation)}</p><div class="reasons"><h3>Why the other options are incorrect</h3>${q.reasons.map((why,i)=>i===q.correct?'':`<div class="reason"><span class="reason-letter">${ABC[i]}</span><div><strong>${esc(q.options[i])}</strong><p>${esc(why)}</p></div></div>`).join('')}</div>${referenceLink(q)}</div></section>`;}
function questionCard(q,selected,reveal){return `<section class="question-card"><div class="q-top"><span class="chip">${esc(q.topic)}</span><span class="chip difficulty">${esc(q.difficulty)}</span>${btn(isSaved(q.id)?'★ Saved':'☆ Save','save',q.id,'bookmark',`aria-pressed="${isSaved(q.id)}" aria-label="${isSaved(q.id)?'Remove bookmark':'Bookmark question'}"`)}${readingToggle()}</div>${readingControls(!readingPanel)}<h2 class="question" id="question">${esc(q.question)}</h2><fieldset class="options" aria-labelledby="question" ${reveal?'disabled':''}>${questionOptions(q,selected,reveal)}</fieldset></section>`;}
function confidenceInput(selected,uncertain){return `<label class="confidence-row"><input id="answer-uncertain" name="confidence" type="checkbox" ${uncertain?'checked':''} ${selected===null?'disabled':''}><span>Not sure about my answer <small>(optional · no score penalty)</small></span></label>`;}
function quiz(){const s=state.session,q=getQuestion();if(!s||!q||s.finished)return home();const selected=Number.isInteger(s.answers[q.id])?s.answers[q.id]:null;const reveal=s.mode==='practice'&&!!s.checked[q.id];const mock=s.mode==='mock',deferred=isDeferred(s);const last=s.index===s.ids.length-1;let actions='';
  if(deferred){actions=`${btn('Previous','prev','','secondary',s.index===0?'disabled':'')}${btn(last?'Review & finish':'Next question','next','','primary')}`;}
  else if(reveal){actions=`${btn('Previous','prev','','secondary',s.index===0?'disabled':'')}${btn(last?'View results':'Next question','next','','primary')}`;}
  else{actions=`${btn('Skip','next','','secondary')}${btn('Check answer','check','','primary',`id="check" ${selected===null?'disabled':''}`)}`;}
  return `<div class="page"><section class="study-head"><div class="study-meta">${btn('Save & exit','home','','back')}<span>${modeName(s)}</span>${mock?`<span id="timer" class="timer" aria-label="Time remaining">${formatClock(s.deadline-Date.now())}</span>`:'<span></span>'}</div><div class="study-meta"><span>${esc(s.label)}</span><span>Question ${s.index+1} of ${s.ids.length}</span></div><div class="progress-track" role="progressbar" aria-label="Question position" aria-valuemin="0" aria-valuemax="${s.ids.length}" aria-valuenow="${s.index+1}"><span style="width:${percent(s.index+1,s.ids.length)}%"></span></div></section>${questionCard(q,selected,reveal)}${reveal?'':confidenceInput(selected,!!s.uncertain?.[q.id])}${deferred?`<div class="mini-actions">${btn(s.flags.includes(q.id)?'⚑ Flagged':'⚐ Flag question','flag','','secondary',`aria-pressed="${s.flags.includes(q.id)}"`)}${btn('Overview','mock-summary','','quiet')}${btn('Clear answer','clear','','quiet',selected===null?'disabled':'')}</div>`:''}${reveal?feedback(q,selected,!!s.uncertain?.[q.id]):''}<div class="actions-bottom">${actions}</div>${!reveal&&!deferred&&s.index>0?btn('Previous question','prev','','quiet'):''}${deferred?`<p class="notice">Answers stay hidden until you submit the ${mock?'exam':'test'}.</p>`:''}</div>`;
}
function mockSummary(){const s=state.session;if(!active()||!isDeferred(s))return home();const n=countAnswers(s),remaining=s.ids.length-n,mock=s.mode==='mock';return `<div class="page">${pageTitle(mock?'Exam overview':'Test overview','Review unanswered and flagged questions before submitting.','continue')}<div class="card"><div class="study-meta"><span>${n}/${s.ids.length} answered</span>${mock?`<span id="timer" class="timer" aria-label="Time remaining">${formatClock(s.deadline-Date.now())}</span>`:'<span class="chip">Untimed</span>'}</div><div class="navigator">${s.ids.map((id,i)=>btn(String(i+1),'jump',i,`nav-number ${Number.isInteger(s.answers[id])?'answered':''} ${i===s.index?'current':''} ${s.flags.includes(id)?'flagged':''}`,`aria-label="Question ${i+1}, ${Number.isInteger(s.answers[id])?'answered':'unanswered'}${s.flags.includes(id)?', flagged':''}"`)).join('')}</div><p class="notice">${remaining?remaining+' unanswered question'+(remaining===1?'':'s')+'.':'All questions answered.'} Flagged: ${s.flags.length}. Filled tiles are answered; dashed borders are flagged.</p></div>${btn(mock?'Submit mock exam':'Submit test','finish-mock','','primary wide')}${btn(mock?'Continue exam':'Continue test','continue','','secondary wide')}</div>`;}
function resultRows(){
  return (state.lastResult?.rows||[]).map((row,index)=>{
    const q=byId.get(row.id);
    return {...row,index,status:row.selected===null?'skipped':row.selected===q?.correct?'correct':'incorrect'};
  }).filter(row=>byId.has(row.id));
}
function filteredResults(rows=resultRows()){return state.resultFilter==='all'?rows:rows.filter(row=>row.status===state.resultFilter);}
function setResultFilter(value){
  if(!Object.hasOwn(RESULT_FILTERS,value))return;
  state.resultFilter=value;save();preserveScroll(render);
  document.querySelector('button[data-action="result-filter"][aria-pressed="true"]')?.focus({preventScroll:true});
}
function openCorrection(id){
  if(!filteredResults().some(row=>row.id===id))return;
  reviewQuestionId=id;show('result-question');
}
function moveCorrection(delta){
  const rows=filteredResults(),index=rows.findIndex(row=>row.id===reviewQuestionId),next=index+delta;
  if(index===-1||next<0||next>=rows.length)return;
  openCorrection(rows[next].id);
}
function resultFilters(rows){
  return `<div class="result-filters" role="group" aria-label="Filter review answers">${Object.entries(RESULT_FILTERS).map(([key,label])=>{
    const count=key==='all'?rows.length:rows.filter(row=>row.status===key).length;
    return btn(`${label} <span class="filter-count">${count}</span>`,'result-filter',key,'filter-chip',`aria-pressed="${state.resultFilter===key}" aria-label="${label}, ${count} questions"`);
  }).join('')}</div>`;
}
function questionCourse(id){const q=byId.get(id);return q?.course||COURSES.find(c=>c.ids.includes(id))?.name||'Other';}
function sessionBreakdown(rows=resultRows()){
  const groups=new Map();
  for(const row of rows){const name=questionCourse(row.id);const g=groups.get(name)||{name,total:0,correct:0,incorrect:0,skipped:0};g.total++;const status=row.status|| (row.selected===null?'skipped':row.selected===byId.get(row.id)?.correct?'correct':'incorrect');if(status==='correct'||status==='incorrect'||status==='skipped')g[status]++;groups.set(name,g);}
  return [...groups.values()].sort((a,b)=>COURSES.findIndex(c=>c.name===a.name)-COURSES.findIndex(c=>c.name===b.name));
}
function sessionCourseResults(rows){return `<section class="card course-result-list"><h2>Results by course</h2>${sessionBreakdown(rows).map(c=>`<div class="course-breakdown-row"><strong>${esc(c.name)}</strong><p>${c.correct}/${c.total} correct · ${c.incorrect} incorrect · ${c.skipped} skipped</p></div>`).join('')}</section>`;}
function result(){
  const r=state.lastResult;if(!r)return `<div class="page">${pageTitle('Session results','No completed session yet.')}${btn('Start practice','start-mixed','','primary')}</div>`;
  const rows=resultRows(),filtered=filteredResults(rows);
  const correct=rows.filter(row=>row.status==='correct').length,answered=rows.filter(row=>row.status!=='skipped').length;
  const miss=rows.filter(row=>row.status==='incorrect').length;
  const label=r.mode==='mock'?'Mock score':r.mode==='test'?'Test score':'Practice score';
  return `<div class="page">${pageTitle('Your results',esc(r.label))}<section class="card result-hero"><span class="label">${label}</span><div class="result-score">${percent(correct,r.rows.length)}%</div><p>${correct} correct out of ${r.rows.length} questions</p><span class="result-meta">${answered} answered · ${miss} incorrect · ${r.rows.length-answered} skipped</span>${r.reason==='time'?'<p class="notice">Time expired. Your exam was submitted automatically.</p>':''}</section><div class="actions">${btn('Review mistakes','review-last','','primary',!miss?'disabled':'')}${btn('Retry skipped','review-skipped','','secondary',answered===r.rows.length?'disabled':'')}${btn('Back to home','home','','secondary')}</div>${sessionCourseResults(rows)}<section class="result-review"><div class="section-heading"><h2>Review answers</h2>${readingToggle()}</div>${readingControls(!readingPanel)}${resultFilters(rows)}<p class="filter-summary" role="status">${filtered.length} of ${rows.length} questions shown</p>${filtered.length?`<div class="result-list">${filtered.map(row=>{const q=byId.get(row.id);return `<button class="result-row" ${attrs('result-question',row.id)}><span class="result-tag ${row.status==='incorrect'?'wrong':row.status==='skipped'?'skipped':''}">${row.index+1}. ${RESULT_FILTERS[row.status]}${row.uncertain?' · Not sure':''}</span><strong>${esc(q.question)}</strong></button>`;}).join('')}</div>`:`<div class="card empty"><h2>No ${state.resultFilter==='all'?'':RESULT_FILTERS[state.resultFilter].toLowerCase()+' '}questions</h2><p>There are no questions in this category for the current session.</p>${btn('Show all questions','result-filter','all','secondary wide')}</div>`}</section></div>`;
}
function reviewIds(){return reviewTab==='saved'?state.saved.filter(id=>byId.has(id)):bank.filter(q=>state.attempts[q.id]&&!state.attempts[q.id].lastCorrect).map(q=>q.id);}
function review(){let ids=reviewIds();return `<div class="page">${pageTitle('Review & revise','Turn difficult questions into familiar concepts.')}<div class="review-tabs">${btn('Mistakes ('+stats().wrong+')','review','wrong','secondary',`aria-pressed="${reviewTab==='wrong'}"`)}${btn('Saved ('+stats().saved+')','review','saved','secondary',`aria-pressed="${reviewTab==='saved'}"`)}</div>${ids.length?`<div class="card"><h2>${ids.length} question${ids.length===1?'':'s'} to review</h2><p style="margin:8px 0 16px">Try these again without seeing the answer first.</p>${btn('Start review','start-review','','primary wide')}</div><div class="result-list">${ids.map((id,i)=>`<button class="result-row" ${attrs('single',id)}><span class="result-tag ${reviewTab==='wrong'?'wrong':'skipped'}">${i+1}. ${esc(qLabel(id))}</span><strong>${esc(byId.get(id).question)}</strong></button>`).join('')}</div>`:`<section class="card empty"><span class="action-icon" style="margin:auto" aria-hidden="true">${reviewTab==='saved'?'☆':'✓'}</span><h2>${reviewTab==='saved'?'No saved questions yet':'No mistakes to review'}</h2><p>${reviewTab==='saved'?'Use Save on a question to come back to it later.':'Incorrect answers appear here after a practice session or mock exam.'}</p>${btn('Start practice','start-mixed','','primary')}</section>`}</div>`;}
function resultQuestion(){
  const rows=filteredResults(),position=rows.findIndex(row=>row.id===reviewQuestionId),row=rows[position],q=byId.get(reviewQuestionId);
  if(!q||!row)return result();
  return `<div class="page"><section class="study-head"><div class="study-meta">${btn('Back to results','result','','back')}<span>Review · ${RESULT_FILTERS[state.resultFilter]}</span></div><div class="study-meta"><span>Question ${row.index+1} of ${state.lastResult.rows.length}</span><span>${position+1} of ${rows.length} in review</span></div><div class="progress-track" role="progressbar" aria-label="Review position" aria-valuemin="0" aria-valuemax="${rows.length}" aria-valuenow="${position+1}"><span style="width:${percent(position+1,rows.length)}%"></span></div></section>${questionCard(q,row.selected,true)}${feedback(q,row.selected,!!row.uncertain)}<div class="actions-bottom correction-nav">${btn('Previous question','correction-prev','','secondary',position===0?'disabled':'')}${btn('Next question','correction-next','','primary',position===rows.length-1?'disabled':'')}</div>${btn('Back to results','result','','quiet wide')}</div>`;
}
function courseStats(course){
  const ids=courseQuestions(course),attempted=ids.filter(id=>state.attempts[id]),correct=attempted.filter(id=>state.attempts[id].lastCorrect).length,firstCorrect=attempted.filter(id=>state.attempts[id].firstCorrect).length;
  const dueSet=new Set(dueIds());
  return {total:ids.length,attempted:attempted.length,unseen:ids.length-attempted.length,wrong:attempted.length-correct,due:ids.filter(id=>dueSet.has(id)).length,correct,firstCorrect,firstAccuracy:attempted.length?percent(firstCorrect,attempted.length):null,latestAccuracy:attempted.length?percent(correct,attempted.length):null};
}
function recommendNext(){
  const courses=COURSES.map(c=>({course:c.name,...courseStats(c)}));
  const weak=courses.filter(c=>c.attempted>=5&&c.latestAccuracy<70&&c.wrong).sort((a,b)=>a.latestAccuracy-b.latestAccuracy||b.attempted-a.attempted);
  if(weak.length)return {type:'weak',course:weak[0].course,message:'Revisit mistakes in '+weak[0].course+' ('+weak[0].latestAccuracy+'% latest accuracy over '+weak[0].attempted+' distinct questions).'};
  if(dueIds().length)return {type:'due',message:'Revisit your oldest due questions to refresh what you have learned.'};
  const unseen=courses.filter(c=>c.unseen).sort((a,b)=>a.attempted/a.total-b.attempted/b.total||b.unseen-a.unseen);
  if(unseen.length)return {type:'unseen',course:unseen[0].course,message:'Try new questions in '+unseen[0].course+' to broaden your practice.'};
  return {type:'mixed',message:'All questions have been tried. Choose a mixed review or a mock exam.'};
}
function nextStep(){const r=recommendNext();return `<section class="card next-step"><h2>Suggested next step</h2><p>${esc(r.message)}</p>${r.type==='weak'?btn('Review this course','target-incorrect',r.course,'primary wide'):r.type==='unseen'?btn('Try unseen questions','target-unseen',r.course,'primary wide'):r.type==='due'?btn('Start due review','start-due','10','primary wide'):btn('Custom practice','custom-open','','primary wide')}<p class="notice">Weak-course suggestions use at least 5 distinct attempted questions and below 70% latest accuracy. This is a study heuristic, not an exam-readiness prediction.</p></section>`;}
function metric(value,label){return `<div><strong>${value}</strong><span>${label}</span></div>`;}
function courseProgress(){return `<section><div class="section-heading"><h2>Progress by course</h2></div><div class="course-progress-grid">${COURSES.map(c=>{const v=courseStats(c);return `<article class="card course-progress-card"><h3>${esc(c.name)}</h3><div class="course-metrics">${metric(v.attempted+'/'+v.total,'Unique tried')}${metric(v.firstAccuracy===null?'—':v.firstAccuracy+'%','First accuracy')}${metric(v.latestAccuracy===null?'—':v.latestAccuracy+'%','Latest accuracy')}${metric(v.wrong,'Mistakes')}${metric(v.unseen,'Unseen')}${metric(v.due,'Due')}</div><div class="course-actions">${btn('Try unseen','target-unseen',c.name,'secondary',`aria-label="Try unseen questions in ${esc(c.name)}" ${!v.unseen?'disabled':''}`)}${btn('Review mistakes','target-incorrect',c.name,'secondary',`aria-label="Review mistakes in ${esc(c.name)}" ${!v.wrong?'disabled':''}`)}</div></article>`;}).join('')}</div><p class="notice">Unique tried is one count per question. First and latest accuracy use only attempted questions, with skipped questions excluded. Percentages describe past study, not predicted performance.</p></section>`;}
function backupCard(){return `<section class="card backup-card"><h2>Keep a study backup</h2><p>Export a local JSON backup to keep progress when changing browser or device. Import replaces this device’s study data only after confirmation.</p><div class="backup-actions">${btn('Export backup','backup-export','','secondary')}${btn('Import backup','backup-import','','secondary',storageConflict?'disabled':'')}</div><input id="backup-file" type="file" accept=".json,application/json" aria-label="Choose Kid backup file" hidden><p role="status">${esc(backupMessage)}</p></section>`;}
function exportBackup(){
  try{const text=store?.exportBackup(state);if(!text)throw Error('Backup is unavailable.');const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='kid-study-backup.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);backupMessage='Backup download requested.';}
  catch(e){backupMessage='Backup could not be exported.';}preserveScroll(render);
}
async function importBackup(file){
  if(!file)return;
  try{
    if(file.size>2*1024*1024)throw Error('Backup is larger than 2 MB.');
    const next=store.parseBackup(await file.text());
    const ids=[...Object.keys(next.attempts),...next.saved,...Object.keys(next.schedule),...(next.session?.ids||[]),...(next.lastResult?.rows||[]).map(row=>row.id)];
    if(ids.some(id=>!byId.has(id)))throw Error('Backup contains questions missing from this version of Kid.');
    askConfirm('Restore this backup?','This will replace the study progress on this device. Export your current progress first if you want to keep it.','Restore backup',()=>{
      try{const result=store.save(next);applyStorageStatus(result);if(!result.ok)throw Error(result.message||'Storage rejected the import.');
        state={...defaults(),...next};state.custom=normalizeCustom(state.custom);if(migrateSchedule())save();
        storageRecoveryMessage='';backupMessage='Backup restored.';show('progress');
      }catch(e){backupMessage='Import failed: '+(e?.message||'Invalid backup.');preserveScroll(render);}
    },()=>{backupMessage='Import canceled.';preserveScroll(render);});
  }catch(e){backupMessage='Import failed: '+(e?.message||'Invalid backup.');preserveScroll(render);}
}
function progress(){const s=stats(),totalAttempts=Object.entries(state.attempts).filter(([id])=>byId.has(id)).reduce((n,[,a])=>n+a.count,0);return `<div class="page">${pageTitle('My progress','You don’t need to study everything at once. Each attempt is a step forward.')}${statsCards()}${nextStep()}<section class="card"><h2>${s.correct} questions currently correct</h2><p style="margin-top:8px">Across ${totalAttempts} total answers, including retries. First-attempt accuracy reflects your original answer for each question.</p></section><section><div class="section-heading"><h2>Progress by subject</h2></div><div class="subj">${subjectCards()}</div></section>${courseProgress()}${backupCard()}${state.lastResult?btn('View last session results','result','','secondary wide'):''}${btn('Review mistakes','review','wrong','primary wide')}</div>`;}
function about(){return `<div class="page">${pageTitle('About Kid','A mobile-first practice space for Management students.')}<section class="card page"><h2>Question bank</h2><p>These ${bank.length} questions are original practice items prepared to teach Management concepts. They are not official past exam papers. Questions are organized by five reference themes and 16 courses rather than exam year.</p><div class="notice">The 2015 E.C. Management reference blueprint provides a starting point. The ${bank.length} questions have internal checks but not independent instructor validation; the latest official blueprint has not been confirmed. Difficulty labels are editorial, not calibrated exam difficulty.</div><div class="blueprint-list">${THEMES.map((t,i)=>`<div><span>${esc(t)}</span><strong>${WEIGHTS[i]}%</strong></div>`).join('')}</div><p><a href="https://www.studocu.com/row/document/addis-ababa-university/business-administration/ministry-of-education-test-blueprint-for-ba-in-management-2015-ec/154283791" target="_blank" rel="noopener noreferrer">2015 E.C. reference blueprint reproduction</a></p><h2>Study references</h2><ul class="about-list"><li><a href="https://openstax.org/books/principles-management/pages/preface" target="_blank" rel="noopener noreferrer">OpenStax: Principles of Management</a></li><li><a href="https://openstax.org/books/principles-marketing/pages/preface" target="_blank" rel="noopener noreferrer">OpenStax: Principles of Marketing</a></li><li><a href="https://openstax.org/books/organizational-behavior/pages/preface" target="_blank" rel="noopener noreferrer">OpenStax: Organizational Behavior</a></li><li><a href="https://openstax.org/books/introductory-business-statistics-2e/pages/1-introduction" target="_blank" rel="noopener noreferrer">OpenStax: Introductory Business Statistics</a></li><li><a href="https://openstax.org/books/principles-finance/pages/preface" target="_blank" rel="noopener noreferrer">OpenStax: Principles of Finance</a></li></ul><h2>Due review schedule</h2><p>Committed correct answers become due in 1 day, then after due-and-correct repetitions in 3, 7 and 14 days. Wrong or Not sure answers reset the next review to 1 day. Early correct answers keep the previous due time. Days are rolling 24-hour intervals; existing attempts are due immediately when first migrated. This is a simple heuristic, not a validated prediction of exam readiness.</p><h2>Your data</h2><p>Kid stores study progress and bookmarks locally. No login or personal details are required. ${telegramContext()?'Progress in Telegram may be separate from your regular browser. Kid does not read or use your Telegram profile for authentication or progress. ':''}Clearing browser data or switching devices may remove or hide your progress.</p><p>Optional Telegram study reminders require your consent. If enabled, the reminder service stores your chat ID and schedule, not your answers. Turn reminders off in Study reminders to delete the stored reminder data.</p><p>Kid uses cookie-free Cloudflare Web Analytics to measure aggregate visits, page views and website performance. It does not collect your study answers, bookmarks or Telegram profile. <a href="https://developers.cloudflare.com/speed/observatory/rum-beacon/" target="_blank" rel="noopener noreferrer">Learn about Cloudflare Web Analytics</a>.</p></section></div>`;}
// The Telegram header Back button follows the same safe in-page routes.
function telegramBack(){
  if(pendingConfirm){resolveConfirm(false);return;}
  if(screen==='home')return;
  if(screen==='quiz'){save();show('home');return;}
  if(screen==='mock-summary'){if(active())show('quiz');else show(state.lastResult?'result':'home');return;}
  if(screen==='mode-picker'){show(modeBack);return;}
  if(screen==='courses'){show(courseBack);return;}
  if(screen==='custom'){show(customBack);return;}
  if(screen==='result-question'){show('result');return;}
  if(screen==='reminders'||screen==='about'){show('settings');return;}
  show('home');
}
function render(){main.setAttribute?.('data-reading-size',String(readingSize));const views={home,subjects,courses,custom,quiz,'mode-picker':modePicker,'mock-intro':mockIntro,'mock-summary':mockSummary,result,review,'result-question':resultQuestion,progress,about,reminders,settings};main.innerHTML=(views[screen]||home)()+(['home','progress','settings','about','reminders'].includes(screen)?bottomNav():'');renderFooter();window.KidTelegram?.setBack(screen!=='home',telegramBack);}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-action]');if(!b||b.disabled)return;const action=b.dataset.action,v=b.dataset.value;
  if(action==='confirm-cancel'||action==='confirm-accept'){resolveConfirm(action==='confirm-accept');return;}
  if(pendingConfirm)return;
  if(['home','subjects','courses','custom','mock-intro','mock-summary','result','progress','about','reminders','settings'].includes(action)){show(action);return;}
  switch(action){
    case 'reading-toggle':readingPanel=!readingPanel;preserveScroll(render);document.querySelector('button[data-action="reading-toggle"]')?.focus({preventScroll:true});break;
    case 'reading-smaller':adjustReading(-1);break;
    case 'reading-larger':adjustReading(1);break;
    case 'reading-reset':adjustReading(0);break;
    case 'reminders-get':reminderAction('get');break;
    case 'reminders-save':reminderAction('save');break;
    case 'reminders-delete':askConfirm('Turn off reminders?','Your Telegram reminder schedule and chat ID will be removed from the reminder service. Your study progress will stay on this device.','Turn off',()=>reminderAction('delete'));break;
    case 'continue': if(active()){if(state.session.mode==='mock'&&state.session.deadline<=Date.now())finish('time');else show('quiz');}else show(state.lastResult?'result':'home');break;
    case 'start-mixed': chooseMode('mixed','home');break;
    case 'custom-open':openCustom(screen==='progress'?'progress':'home');break;
    case 'custom-start':startCustom();break;
    case 'custom-reset':state.custom=defaultCustom();customMessage='';save();show('custom');break;
    case 'target-unseen':openCustom('progress',v,'unseen');break;
    case 'target-incorrect':openCustom('progress',v,'incorrect');break;
    case 'start-due':startDue(v==='20'?20:10);break;
    case 'backup-export':exportBackup();break;
    case 'backup-import':document.getElementById('backup-file')?.click();break;
    case 'reload-storage':window.location.reload();break;
    case 'subject':selectTheme(v,screen==='progress'?'progress':'subjects');break;
    case 'whole-theme':case 'course':chooseMode(v,'courses');break;
    case 'begin-mode':if(v==='practice'||v==='test')startChosenMode(v);break;
    case 'start-mock':startMock();break;case 'start-full-mock':startFullMock();break;
    case 'save':toggleSave(v);break;case 'check':checkAnswer();break;case 'next':nextQuestion();break;case 'prev':prevQuestion();break;
    case 'flag':toggleFlag();break;case 'jump':jump(Number(v));break;case 'clear':clearAnswer();break;
    case 'finish-mock':{
      const s=state.session;
      if(!active()||!isDeferred(s))break;
      const remaining=s.ids.length-countAnswers(s);
      if(s.mode==='mock'&&s.deadline<=Date.now()){finish('time');break;}
      if(s.mode==='test'){
        askConfirm('Submit your test?',remaining?`You have ${remaining} unanswered question${remaining===1?'':'s'}. After submitting, you will see your score and corrections.`:'After submitting, you will see your score and corrections.','Submit test',()=>{if(state.session===s&&active())finish();},null,'Keep answering');
      }else if(!remaining)finish();else askConfirm('Submit your mock exam?',`You have ${remaining} unanswered question${remaining===1?'':'s'}. After submitting, you will see your score and corrections.`,'Submit exam',()=>{if(state.session===s&&active())finish(s.deadline<=Date.now()?'time':undefined);},null,'Keep answering');
      break;
    }
    case 'review':reviewTab=v==='saved'?'saved':'wrong';show('review');break;
    case 'start-review':makeSession(shuffle(reviewIds()),reviewTab==='saved'?'Saved questions':'Review mistakes');break;
    case 'single':makeSession([v],'Quick review');break;
    case 'review-last':{const ids=state.lastResult?.rows.filter(r=>Number.isInteger(r.selected)&&byId.get(r.id)?.correct!==r.selected).map(r=>r.id)||[];makeSession(shuffle(ids),'Review session mistakes');break;}
    case 'review-skipped':{const ids=state.lastResult?.rows.filter(r=>r.selected===null).map(r=>r.id)||[];makeSession(shuffle(ids),'Retry skipped questions');break;}
    case 'result-filter':setResultFilter(v);break;
    case 'result-question':openCorrection(v);break;
    case 'correction-prev':moveCorrection(-1);break;
    case 'correction-next':moveCorrection(1);break;
  }
});
document.addEventListener('change',e=>{
  if(pendingConfirm)return;
  const el=e.target;
  if(el.dataset?.custom){updateCustom(el.dataset.custom,el.value);return;}
  if(el.name==='confidence'){setUncertain(el.checked);return;}
  if(el.id==='backup-file'){importBackup(el.files?.[0]);return;}
  if(el.matches('input[name="answer"]')){const q=getQuestion();if(q)choose(q.id,Number(el.value));}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)timerUpdate();});
function validate(q){return q&&typeof q.id==='string'&&THEMES.includes(q.theme)&&typeof q.topic==='string'&&typeof q.question==='string'&&Array.isArray(q.options)&&q.options.length===4&&q.options.every(x=>typeof x==='string')&&Number.isInteger(q.correct)&&q.correct>=0&&q.correct<4&&typeof q.explanation==='string'&&Array.isArray(q.reasons)&&q.reasons.length===4&&q.reasons.every(x=>typeof x==='string')&&typeof q.difficulty==='string';}
(async function init(){try{const res=await fetch('./questions.json');if(!res.ok)throw Error('Could not load question bank');const data=await res.json();if(!Array.isArray(data))throw Error('Question file is invalid');bank=data.filter(validate);if(!bank.length)throw Error('Question bank is empty');byId=new Map(bank.map(q=>[q.id,q]));bank=[...byId.values()];if(state.session){const s=state.session;if(!Array.isArray(s.ids)||!s.ids.length||s.ids.some(id=>!byId.has(id))||!Number.isInteger(s.index)||s.index<0||s.index>=s.ids.length||!s.answers||!s.checked||!Array.isArray(s.flags)){state.session=null;save();}}
if(state.lastResult?.rows?.some(row=>!byId.has(row.id))){state.lastResult=null;save();}
state.custom=normalizeCustom(state.custom);if(migrateSchedule())save();
if(active()&&state.session.mode==='mock'&&state.session.deadline<=Date.now())sessionResult('time');render();tick=setInterval(timerUpdate,500);
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').catch(()=>{});}
}catch(e){main.innerHTML='<div class="card load-error"><h2>Kid could not open the question bank.</h2><p>Check your connection and try again.</p><button class="primary" data-action="reload-storage">Try again</button></div>';renderFooter();}})();
