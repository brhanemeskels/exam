'use strict';
const main=document.getElementById('main');
const footer=document.getElementById('footer');
const KEY='kid-study-v1';
const THEMES=['Fundamentals & Marketing','HRM & Organizational Behavior','Innovation, Strategy & Projects','Statistics & Research','Operations & Finance'];
const WEIGHTS=[22,21,22,15,20];
const COURSE_WEIGHTS=[8,7,7,8,7,6,6,4,6,6,7,4,4,8,5,7];
const ABC=['A','B','C','D'];
const RESULT_FILTERS={all:'All',incorrect:'Incorrect',correct:'Correct',skipped:'Skipped'};
const COURSE_GROUPS=[
 [['Introduction to Management',['001','002']],['Principles of Marketing',['003','004','005']],['International Marketing',['more-01','more-02']]],
 [['Human Resource Management',['006','007','more-13','more-14']],['Organizational Behavior',['008','009']],['Leadership and Change Management',['010','more-03','more-04']]],
 [['Entrepreneurship',['011','more-05']],['Management Information Systems',['015','more-06']],['Strategic Management',['012','013','more-12','more-16']],['Project Management',['014','extra-06','more-07','more-15']]],
 [['Business Research Methods',['016','017','extra-09','more-10','more-11']],['Statistics for Management I',['018','019','extra-07','extra-08']],['Statistics for Management II',['020','extra-10']]],
 [['Operations Management',['021','extra-04','more-08','more-09']],['Financial Management',['022','023','024','extra-01','extra-02','extra-03']],['Operations Research',['extra-05']]]
];
const COURSES=COURSE_GROUPS.flatMap((group,i)=>group.map(([name,ids])=>({name,theme:THEMES[i],ids:ids.map(id=>'kid-'+id)}))).map((c,i)=>({...c,weight:COURSE_WEIGHTS[i]}));
let bank=[],byId=new Map(),screen='home',reviewTab='wrong',reviewQuestionId=null,modeSet='mixed',modeBack='home',courseTheme=THEMES[0],courseBack='subjects',storageOK=true,tick=null;
const defaults=()=>({attempts:{},saved:[],session:null,lastResult:null,resultFilter:'all'});
let state=defaults();
try{const raw=localStorage.getItem(KEY);if(raw){const parsed=JSON.parse(raw);if(parsed&&typeof parsed==='object')state={...defaults(),...parsed,attempts:parsed.attempts||{},saved:Array.isArray(parsed.saved)?parsed.saved:[]};}}
catch(e){storageOK=false;}
if(!Object.hasOwn(RESULT_FILTERS,state.resultFilter))state.resultFilter='all';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const attrs=(action,value='')=>`data-action="${esc(action)}" data-value="${esc(value)}"`;
const btn=(label,action,value='',klass='secondary',extra='')=>`<button type="button" class="${klass}" ${attrs(action,value)} ${extra}>${label}</button>`;
const isSaved=id=>state.saved.includes(id);
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state));storageOK=true;}catch(e){storageOK=false;}};
const stats=()=>{const entries=Object.entries(state.attempts).filter(([id])=>byId.has(id));return {attempted:entries.length,correct:entries.filter(([,a])=>a.lastCorrect).length,wrong:entries.filter(([,a])=>!a.lastCorrect).length,firstCorrect:entries.filter(([,a])=>a.firstCorrect).length,saved:state.saved.filter(id=>byId.has(id)).length};};
const percent=(num,den)=>den?Math.round(num/den*100):0;
const shuffle=a=>{const arr=[...a];for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;};
const qLabel=(id)=>byId.get(id)?.topic||'Management';
const countAnswers=s=>Object.keys(s.answers||{}).filter(id=>s.ids.includes(id)&&Number.isInteger(s.answers[id])).length;
const active=()=>state.session&&!state.session.finished&&state.session.ids.length>0;
const isDeferred=s=>s?.mode==='mock'||s?.mode==='test';
const modeName=s=>s?.mode==='mock'?'Mock exam':s?.mode==='test'?'Test mode':'Learn mode';
const getQuestion=()=>byId.get(state.session?.ids[state.session?.index]);
const record=(id,selected)=>{const q=byId.get(id);if(!q||!Number.isInteger(selected))return;const isCorrect=selected===q.correct;let a=state.attempts[id]||{count:0,correctCount:0,firstCorrect:isCorrect};a.count++;a.correctCount+=isCorrect?1:0;a.lastCorrect=isCorrect;a.lastSelected=selected;state.attempts[id]=a;};
const telegramContext=()=>window.KidTelegram?.isTelegram()===true;
const storageNote=()=>telegramContext()?'Progress is stored locally in this Telegram webview and may be separate from your regular browser.':'Progress is stored on this device/browser.';
const renderFooter=()=>{footer.innerHTML=`<p><strong>Kid · Study prototype</strong> · ${storageNote()}</p>${!storageOK?'<p class="error">Browser storage is unavailable. Progress may be lost when you leave.</p>':''}<p>Original practice questions, not official past exam papers. ${btn('About this bank','about','','quiet','style="min-height:44px;padding:0 3px;font-size:.79rem;text-decoration:underline"')}</p>`;};
const preserveScroll=fn=>{const y=window.scrollY;fn();window.scrollTo(0,y);};
function show(next,focus=true){screen=next;render();if(focus){window.scrollTo({top:0,behavior:'instant'});main.focus({preventScroll:true});}}
function makeSession(ids,label,mode='practice'){
  ids=ids.filter(id=>byId.has(id));if(!ids.length)return;
  if(active()&&!window.confirm('Start a new session? Your past attempts and saved questions will be kept, but the current session will be replaced.'))return;
  const seconds=90*ids.length;
  state.session={ids,index:0,label,mode,answers:{},checked:{},flags:[],finished:false,deadline:mode==='mock'?Date.now()+seconds*1000:null};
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
function startFullMock(){
  if(!fullMockReady())return;
  const ids=COURSES.flatMap(c=>shuffle(courseQuestions(c)).slice(0,c.weight));
  makeSession(shuffle(ids),'Full blueprint practice mock','mock');
}
function toggleSave(id){if(!byId.has(id))return;state.saved=isSaved(id)?state.saved.filter(i=>i!==id):[...state.saved,id];save();preserveScroll(render);}
function sessionResult(reason='finished'){
  const s=state.session;if(!s||s.finished)return;
  if(isDeferred(s)){for(const id of s.ids)if(Number.isInteger(s.answers[id]))record(id,s.answers[id]);}
  s.finished=true;s.finishReason=reason;
  const rows=s.ids.map(id=>({id,selected:s.mode==='practice'&&!s.checked[id]?null:Number.isInteger(s.answers[id])?s.answers[id]:null}));
  state.lastResult={label:s.label,mode:s.mode,rows,reason};
  state.resultFilter='all';reviewQuestionId=null;save();
}
function finish(reason='finished'){sessionResult(reason);show('result');}
function choose(id,n){
  const s=state.session;if(!s||s.finished||s.checked[id]||s.ids[s.index]!==id||!Number.isInteger(n)||n<0||n>3)return;
  if(s.mode==='mock'&&s.deadline<=Date.now()){finish('time');return;}
  s.answers[id]=n;save();
  document.querySelectorAll('.option').forEach(el=>el.classList.toggle('selected',Number(el.dataset.index)===n));
  const submit=document.getElementById('check');if(submit)submit.disabled=false;
  const clear=document.querySelector('button[data-action="clear"]');if(clear)clear.disabled=false;
  renderFooter();
}
function checkAnswer(){
  const s=state.session,q=getQuestion();if(!s||!q||s.mode!=='practice'||s.finished||s.checked[q.id]||!Number.isInteger(s.answers[q.id]))return;
  s.checked[q.id]=true;record(q.id,s.answers[q.id]);save();render();
  document.getElementById('feedback')?.scrollIntoView({block:'nearest',behavior:'auto'});
  document.getElementById('feedback')?.focus({preventScroll:true});
}
function nextQuestion(){const s=state.session,q=getQuestion();if(!s||s.finished)return;if(s.mode==='mock'&&s.deadline<=Date.now()){finish('time');return;}if(s.mode==='practice'&&q&&!s.checked[q.id]&&Number.isInteger(s.answers[q.id])&&!window.confirm('Move on without checking this answer? It will not be counted.'))return;if(s.index<s.ids.length-1){s.index++;save();show('quiz');}else if(isDeferred(s)){show('mock-summary');}else finish();}
function prevQuestion(){const s=state.session;if(!s||!s.index)return;s.index--;save();show('quiz');}
function jump(index){const s=state.session;if(!s||!isDeferred(s)||!Number.isInteger(index)||index<0||index>=s.ids.length)return;s.index=index;save();show('quiz');}
function toggleFlag(){const s=state.session,q=getQuestion();if(!s||!q||!isDeferred(s))return;s.flags=s.flags.includes(q.id)?s.flags.filter(x=>x!==q.id):[...s.flags,q.id];save();preserveScroll(render);}
function clearAnswer(){const s=state.session,q=getQuestion();if(!s||!q||!isDeferred(s)||s.finished)return;delete s.answers[q.id];save();preserveScroll(render);}
function formatClock(ms){const sec=Math.max(0,Math.ceil(ms/1000));return [Math.floor(sec/60),sec%60].map(n=>String(n).padStart(2,'0')).join(':');}
function timerUpdate(){
  if(!active()||state.session.mode!=='mock')return;const left=state.session.deadline-Date.now();
  if(left<=0){sessionResult('time');if(['quiz','mock-summary','result','result-question'].includes(screen))show('result');else render();return;}
  const t=document.getElementById('timer');if(t){t.textContent=formatClock(left);t.classList.toggle('urgent',left<=60000);}
}
function pageTitle(title,sub,back='home'){return `<div class="page-title">${btn('Back',''+back,'','back')}<h1>${title}</h1><p>${sub}</p></div>`;}
function statsCards(){const s=stats();return `<div class="stats"><div class="stat"><strong>${s.attempted}/${bank.length}</strong><span>Questions tried</span></div><div class="stat"><strong>${s.attempted?percent(s.firstCorrect,s.attempted)+'%':'—'}</strong><span>First-attempt accuracy</span></div><div class="stat"><strong>${s.wrong}</strong><span>Mistakes to review</span></div></div>`;}
function action(icon,title,detail,action,value='',count=''){return `<button class="action-card" ${attrs(action,value)}><span class="action-icon" aria-hidden="true">${icon}</span><span class="action-copy"><strong>${title}</strong><span>${detail}</span></span>${count!==''?`<span class="action-count">${count}</span>`:''}</button>`;}
function home(){
  const s=state.session;
  const continuation=active()? `<p>${esc(s.label)} · ${modeName(s)} · Question ${s.index+1} of ${s.ids.length}</p>${btn('Continue studying','continue','','primary wide')}`:`<p>Choose to learn with feedback after each question or take a test with feedback at the end.</p>${btn('Start mixed practice','start-mixed','','primary wide')}`;
  return `<div class="page"><section class="hero"><p class="label">Your learning companion</p><h1>Small steps.<br>Big confidence.</h1>${continuation}</section><section aria-label="Your progress"><div class="section-heading"><h2>Your progress</h2><p>On this device</p></div>${statsCards()}</section><section><div class="section-heading"><h2>Study your way</h2></div><div class="actions">${action('▤','Practice by subject','Choose from five themes','subjects')}${action('◷',fullMockReady()?'Mock exams':'Short mock exam',fullMockReady()?'20 or 100 questions · timed':'20 questions · 30 minutes','mock-intro')}${action('↻','Review mistakes','Learn from what you missed','review','wrong',stats().wrong)}${action('☆','Saved questions','Revisit tricky concepts','review','saved',stats().saved)}</div></section><div class="notice">${bank.length} original practice questions across 16 BA Management courses.</div></div>`;
}
function subjectCards(){return THEMES.map((t,i)=>{const qs=bank.filter(q=>q.theme===t);const tried=qs.filter(q=>state.attempts[q.id]).length;return `<button class="subject-card" ${attrs('subject',t)} ${qs.length?'':'disabled'}><span><strong>${esc(t)}</strong><small>${qs.length} practice questions · ${WEIGHTS[i]}% of 2015 blueprint</small></span><span class="action-count">${tried}/${qs.length}</span><span class="small-track" aria-hidden="true"><i style="width:${percent(tried,qs.length)}%"></i></span></button>`;}).join('');}
function subjects(){return `<div class="page">${pageTitle('Choose a subject','Choose a theme, then choose when you want to see your answers. Your progress is kept as you study.')}<div class="subj">${subjectCards()}</div><div class="notice">Weights follow a 2015 E.C. reference blueprint, not a verified current official exam distribution. Use the latest official guidance from your institution to confirm current exam coverage.</div></div>`;}
function courses(){
  const theme=courseTheme,themeQuestions=bank.filter(q=>q.theme===theme),total=themeQuestions.length,seen=themeQuestions.filter(q=>state.attempts[q.id]).length;
  const cs=COURSES.filter(c=>c.theme===theme).map(c=>({c,ids:courseQuestions(c)})).filter(x=>x.ids.length);
  const label=n=>n+' question'+(n===1?'':'s');
  return `<div class="page">${pageTitle(esc(theme),'Study the entire theme or focus on one course.',courseBack)}
  <button class="action-card" ${attrs('whole-theme',theme)}><span class="action-icon" aria-hidden="true">▤</span><span class="action-copy"><strong>All theme questions</strong><span>${label(total)} across all courses · ${seen} tried</span></span><span class="action-count">${total}</span></button>
  <section><div class="section-heading"><h2>Choose a course</h2><p>${cs.length} available</p></div><div class="subj">${cs.map(({c,ids})=>{const tried=ids.filter(id=>state.attempts[id]).length;return `<button class="subject-card" ${attrs('course',c.name)}><span><strong>${esc(c.name)}</strong><small>${label(ids.length)} · ${tried} tried</small></span><span class="action-count">${tried}/${ids.length}</span><span class="small-track" aria-hidden="true"><i style="width:${percent(tried,ids.length)}%"></i></span></button>`;}).join('')}</div></section>
  <div class="notice">The question bank is for practice, not an official examination paper.</div></div>`;
}
function modePicker(){
  const mixed=modeSet==='mixed',total=modeIds().length,n=mixed?Math.min(20,total):total;
  const title=mixed?'Mixed practice':esc(modeSet),setLabel=mixed?'Mixed themes':THEMES.includes(modeSet)?'All questions in this theme':'All questions in this course';
  return `<div class="page">${pageTitle(title,'Choose when you want to see your answers.',modeBack)}
  <div class="mode-set"><span class="chip">${n} question${n===1?'':'s'} · ${setLabel}</span><p>Both modes are untimed. Your progress is saved on this device.</p></div>
  <section class="mode-choices" aria-label="Choose study mode">
    <button class="mode-card" ${attrs('begin-mode','practice')}><span class="mode-card-top"><span class="action-icon" aria-hidden="true">✓</span><span class="mode-pill">After each question</span></span><strong>Learn mode</strong><span class="mode-desc">Check each answer as you go. See the correct answer and why every other option is wrong immediately.</span><span class="mode-start">Start learning</span></button>
    <button class="mode-card" ${attrs('begin-mode','test')}><span class="mode-card-top"><span class="action-icon test-symbol" aria-hidden="true">▤</span><span class="mode-pill">After all questions</span></span><strong>Test mode</strong><span class="mode-desc">Answer the full set without seeing corrections. Submit when ready to see your total score and review every answer.</span><span class="mode-start">Start test</span></button>
  </section><div class="notice">You can skip, revisit and change answers during Test mode. Explanations stay hidden until you submit. A timed mock exam is available separately.</div></div>`;
}
function mockIntro(){
  const n=Math.min(bank.length,20),ready=fullMockReady();
  return `<div class="page">${pageTitle(ready?'Choose a mock exam':'Short mock exam','Test what you know without seeing corrections until submission.')}
  <section class="card page"><div><span class="chip">Short practice</span><h2 style="margin-top:12px">${n} questions · ${n*1.5} minutes</h2><p style="margin-top:8px">A quick timed test across the five themes.</p></div>${btn('Start short mock','start-mock','','primary wide')}</section>
  ${ready?`<section class="card page"><div><span class="chip">Full practice</span><h2 style="margin-top:12px">100 questions · 150 minutes</h2><p style="margin-top:8px">A timed practice mock using the 2015 E.C. reference blueprint's course weights. Each attempt samples a fresh set from the bank.</p></div>${btn('Start full mock','start-full-mock','','primary wide')}</section>`:''}
  <div class="notice">These are original practice questions, not official examination papers. You can answer, skip, flag and revisit questions. The timer continues if you leave or refresh; scores and explanations appear after submission.</div></div>`;
}
function questionOptions(q,selected,reveal){return q.options.map((o,i)=>{const correct=reveal&&i===q.correct,incorrect=reveal&&i===selected&&i!==q.correct;const classes=['option',i===selected?'selected':'',reveal?'result':'',correct?'correct':'',incorrect?'incorrect':''].filter(Boolean).join(' ');const tag=correct?(i===selected?'Correct · yours':'Correct answer'):incorrect?'Your answer':'';return `<label class="${classes}" data-index="${i}">${reveal?'':`<input type="radio" name="answer" value="${i}" ${i===selected?'checked':''} aria-label="${ABC[i]}. ${esc(o)}">`}<span class="letter" aria-hidden="true">${ABC[i]}</span><span class="option-text">${esc(o)}</span>${tag?`<span class="choice-tag">${tag}</span>`:''}</label>`;}).join('');}
function referenceLink(q){try{const url=new URL(q.reference);if(url.protocol==='https:'&&['openstax.org','ocw.mit.edu','open.umn.edu','staging.open.umn.edu','www.open.edu','open.oregonstate.education','opentextbc.ca','www.gutenberg.org','www.saylor.org','learn.saylor.org','courses.lumenlearning.com','pressbooks.bccampus.ca','ecampusontario.pressbooks.pub','open.lib.umn.edu','opentextbook.site'].includes(url.hostname))return `<p class="notice">Concept reference: <a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">Study resource</a> · Original Kid question, not an official exam item.</p>`;}catch(e){}return ''; }
function feedback(q,selected){const correct=selected===q.correct;const heading=correct?'Exactly right!':selected===null?'Not answered':'Not quite — keep learning';return `<section id="feedback" class="feedback" aria-live="polite" tabindex="-1"><div class="feedback-banner ${correct?'':'wrong'}"><span class="feedback-icon" aria-hidden="true">${correct?'✓':'!'}</span><div><strong>${heading}</strong><p>Correct answer: ${ABC[q.correct]}. ${esc(q.options[q.correct])}</p></div></div><div class="card explanation"><h2>Why this answer is correct</h2><p>${esc(q.explanation)}</p><div class="reasons"><h3>Why the other options are incorrect</h3>${q.reasons.map((why,i)=>i===q.correct?'':`<div class="reason"><span class="reason-letter">${ABC[i]}</span><div><strong>${esc(q.options[i])}</strong><p>${esc(why)}</p></div></div>`).join('')}</div>${referenceLink(q)}</div></section>`;}
function questionCard(q,selected,reveal){return `<section class="question-card"><div class="q-top"><span class="chip">${esc(q.topic)}</span><span class="chip difficulty">${esc(q.difficulty)}</span>${btn(isSaved(q.id)?'★ Saved':'☆ Save','save',q.id,'bookmark',`aria-pressed="${isSaved(q.id)}" aria-label="${isSaved(q.id)?'Remove bookmark':'Bookmark question'}"`)}</div><h2 class="question" id="question">${esc(q.question)}</h2><fieldset class="options" aria-labelledby="question" ${reveal?'disabled':''}>${questionOptions(q,selected,reveal)}</fieldset></section>`;}
function quiz(){const s=state.session,q=getQuestion();if(!s||!q||s.finished)return home();const selected=Number.isInteger(s.answers[q.id])?s.answers[q.id]:null;const reveal=s.mode==='practice'&&!!s.checked[q.id];const mock=s.mode==='mock',deferred=isDeferred(s);const last=s.index===s.ids.length-1;let actions='';
  if(deferred){actions=`${btn('Previous','prev','','secondary',s.index===0?'disabled':'')}${btn(last?'Review & finish':'Next question','next','','primary')}`;}
  else if(reveal){actions=`${btn('Previous','prev','','secondary',s.index===0?'disabled':'')}${btn(last?'View results':'Next question','next','','primary')}`;}
  else{actions=`${btn('Skip','next','','secondary')}${btn('Check answer','check','','primary',`id="check" ${selected===null?'disabled':''}`)}`;}
  return `<div class="page"><section class="study-head"><div class="study-meta">${btn('Save & exit','home','','back')}<span>${modeName(s)}</span>${mock?`<span id="timer" class="timer" aria-label="Time remaining">${formatClock(s.deadline-Date.now())}</span>`:'<span></span>'}</div><div class="study-meta"><span>${esc(s.label)}</span><span>Question ${s.index+1} of ${s.ids.length}</span></div><div class="progress-track" role="progressbar" aria-label="Question position" aria-valuemin="0" aria-valuemax="${s.ids.length}" aria-valuenow="${s.index+1}"><span style="width:${percent(s.index+1,s.ids.length)}%"></span></div></section>${questionCard(q,selected,reveal)}${deferred?`<div class="mini-actions">${btn(s.flags.includes(q.id)?'⚑ Flagged':'⚐ Flag question','flag','','secondary',`aria-pressed="${s.flags.includes(q.id)}"`)}${btn('Overview','mock-summary','','quiet')}${btn('Clear answer','clear','','quiet',selected===null?'disabled':'')}</div>`:''}${reveal?feedback(q,selected):''}<div class="actions-bottom">${actions}</div>${!reveal&&!deferred&&s.index>0?btn('Previous question','prev','','quiet'):''}${deferred?`<p class="notice">Answers stay hidden until you submit the ${mock?'exam':'test'}.</p>`:''}</div>`;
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
function result(){
  const r=state.lastResult;if(!r)return `<div class="page">${pageTitle('Session results','No completed session yet.')}${btn('Start practice','start-mixed','','primary')}</div>`;
  const rows=resultRows(),filtered=filteredResults(rows);
  const correct=rows.filter(row=>row.status==='correct').length,answered=rows.filter(row=>row.status!=='skipped').length;
  const miss=rows.filter(row=>row.status==='incorrect').length;
  const label=r.mode==='mock'?'Mock score':r.mode==='test'?'Test score':'Practice score';
  return `<div class="page">${pageTitle('Your results',esc(r.label))}<section class="card result-hero"><span class="label">${label}</span><div class="result-score">${percent(correct,r.rows.length)}%</div><p>${correct} correct out of ${r.rows.length} questions</p><span class="result-meta">${answered} answered · ${miss} incorrect · ${r.rows.length-answered} skipped</span>${r.reason==='time'?'<p class="notice">Time expired. Your exam was submitted automatically.</p>':''}</section><div class="actions">${btn('Review mistakes','review-last','','primary',!miss?'disabled':'')}${btn('Back to home','home','','secondary')}</div><section class="result-review"><div class="section-heading"><h2>Review answers</h2></div>${resultFilters(rows)}<p class="filter-summary" role="status">${filtered.length} of ${rows.length} questions shown</p>${filtered.length?`<div class="result-list">${filtered.map(row=>{const q=byId.get(row.id);return `<button class="result-row" ${attrs('result-question',row.id)}><span class="result-tag ${row.status==='incorrect'?'wrong':row.status==='skipped'?'skipped':''}">${row.index+1}. ${RESULT_FILTERS[row.status]}</span><strong>${esc(q.question)}</strong></button>`;}).join('')}</div>`:`<div class="card empty"><h2>No ${state.resultFilter==='all'?'':RESULT_FILTERS[state.resultFilter].toLowerCase()+' '}questions</h2><p>There are no questions in this category for the current session.</p>${btn('Show all questions','result-filter','all','secondary wide')}</div>`}</section></div>`;
}
function reviewIds(){return reviewTab==='saved'?state.saved.filter(id=>byId.has(id)):bank.filter(q=>state.attempts[q.id]&&!state.attempts[q.id].lastCorrect).map(q=>q.id);}
function review(){let ids=reviewIds();return `<div class="page">${pageTitle('Review & revise','Turn difficult questions into familiar concepts.')}<div class="review-tabs">${btn('Mistakes ('+stats().wrong+')','review','wrong','secondary',`aria-pressed="${reviewTab==='wrong'}"`)}${btn('Saved ('+stats().saved+')','review','saved','secondary',`aria-pressed="${reviewTab==='saved'}"`)}</div>${ids.length?`<div class="card"><h2>${ids.length} question${ids.length===1?'':'s'} to review</h2><p style="margin:8px 0 16px">Try these again without seeing the answer first.</p>${btn('Start review','start-review','','primary wide')}</div><div class="result-list">${ids.map((id,i)=>`<button class="result-row" ${attrs('single',id)}><span class="result-tag ${reviewTab==='wrong'?'wrong':'skipped'}">${i+1}. ${esc(qLabel(id))}</span><strong>${esc(byId.get(id).question)}</strong></button>`).join('')}</div>`:`<section class="card empty"><span class="action-icon" style="margin:auto" aria-hidden="true">${reviewTab==='saved'?'☆':'✓'}</span><h2>${reviewTab==='saved'?'No saved questions yet':'No mistakes to review'}</h2><p>${reviewTab==='saved'?'Use Save on a question to come back to it later.':'Incorrect answers appear here after a practice session or mock exam.'}</p>${btn('Start practice','start-mixed','','primary')}</section>`}</div>`;}
function resultQuestion(){
  const rows=filteredResults(),position=rows.findIndex(row=>row.id===reviewQuestionId),row=rows[position],q=byId.get(reviewQuestionId);
  if(!q||!row)return result();
  return `<div class="page"><section class="study-head"><div class="study-meta">${btn('Back to results','result','','back')}<span>Review · ${RESULT_FILTERS[state.resultFilter]}</span></div><div class="study-meta"><span>Question ${row.index+1} of ${state.lastResult.rows.length}</span><span>${position+1} of ${rows.length} in review</span></div><div class="progress-track" role="progressbar" aria-label="Review position" aria-valuemin="0" aria-valuemax="${rows.length}" aria-valuenow="${position+1}"><span style="width:${percent(position+1,rows.length)}%"></span></div></section>${questionCard(q,row.selected,true)}${feedback(q,row.selected)}<div class="actions-bottom correction-nav">${btn('Previous question','correction-prev','','secondary',position===0?'disabled':'')}${btn('Next question','correction-next','','primary',position===rows.length-1?'disabled':'')}</div>${btn('Back to results','result','','quiet wide')}</div>`;
}
function progress(){const s=stats(),totalAttempts=Object.entries(state.attempts).filter(([id])=>byId.has(id)).reduce((n,[,a])=>n+a.count,0);return `<div class="page">${pageTitle('My progress','You don’t need to study everything at once. Each attempt is a step forward.')}${statsCards()}<section class="card"><h2>${s.correct} questions currently correct</h2><p style="margin-top:8px">Across ${totalAttempts} total answers, including retries. First-attempt accuracy reflects your original answer for each question.</p></section><section><div class="section-heading"><h2>Progress by subject</h2></div><div class="subj">${subjectCards()}</div></section>${state.lastResult?btn('View last session results','result','','secondary wide'):''}${btn('Review mistakes','review','wrong','primary wide')}</div>`;}
function about(){return `<div class="page">${pageTitle('About Kid','A mobile-first practice space for Management students.')}<section class="card page"><h2>Question bank</h2><p>These ${bank.length} questions are original practice items prepared to teach Management concepts. They are not official past exam papers. Questions are organized by five reference themes and 16 courses rather than exam year.</p><div class="notice">The 2015 E.C. Management reference blueprint provides a starting point. The latest official blueprint and the accuracy of the full future bank still need independent review.</div><div class="blueprint-list">${THEMES.map((t,i)=>`<div><span>${esc(t)}</span><strong>${WEIGHTS[i]}%</strong></div>`).join('')}</div><p><a href="https://www.studocu.com/row/document/addis-ababa-university/business-administration/ministry-of-education-test-blueprint-for-ba-in-management-2015-ec/154283791" target="_blank" rel="noopener noreferrer">2015 E.C. reference blueprint reproduction</a></p><h2>Study references</h2><ul class="about-list"><li><a href="https://openstax.org/books/principles-management/pages/preface" target="_blank" rel="noopener noreferrer">OpenStax: Principles of Management</a></li><li><a href="https://openstax.org/books/principles-marketing/pages/preface" target="_blank" rel="noopener noreferrer">OpenStax: Principles of Marketing</a></li><li><a href="https://openstax.org/books/organizational-behavior/pages/preface" target="_blank" rel="noopener noreferrer">OpenStax: Organizational Behavior</a></li><li><a href="https://openstax.org/books/introductory-business-statistics-2e/pages/1-introduction" target="_blank" rel="noopener noreferrer">OpenStax: Introductory Business Statistics</a></li><li><a href="https://openstax.org/books/principles-finance/pages/preface" target="_blank" rel="noopener noreferrer">OpenStax: Principles of Finance</a></li></ul><h2>Your data</h2><p>Kid stores study progress and bookmarks locally. No login or personal details are required. ${telegramContext()?'Progress in Telegram may be separate from your regular browser. Kid does not read or use your Telegram profile for authentication or progress. ':''}Clearing browser data or switching devices may remove or hide your progress.</p></section></div>`;}
// The Telegram header Back button follows the same safe in-page routes.
function telegramBack(){
  if(screen==='home')return;
  if(screen==='quiz'){save();show('home');return;}
  if(screen==='mock-summary'){if(active())show('quiz');else show(state.lastResult?'result':'home');return;}
  if(screen==='mode-picker'){show(modeBack);return;}
  if(screen==='courses'){show(courseBack);return;}
  if(screen==='result-question'){show('result');return;}
  show('home');
}
function render(){const views={home,subjects,courses,quiz,'mode-picker':modePicker,'mock-intro':mockIntro,'mock-summary':mockSummary,result,review,'result-question':resultQuestion,progress,about};main.innerHTML=(views[screen]||home)();renderFooter();window.KidTelegram?.setBack(screen!=='home',telegramBack);}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-action]');if(!b||b.disabled)return;const action=b.dataset.action,v=b.dataset.value;
  if(['home','subjects','courses','mock-intro','mock-summary','result','progress','about'].includes(action)){show(action);return;}
  switch(action){
    case 'continue': if(active()){if(state.session.mode==='mock'&&state.session.deadline<=Date.now())finish('time');else show('quiz');}else show(state.lastResult?'result':'home');break;
    case 'start-mixed': chooseMode('mixed','home');break;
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
        if(window.confirm(remaining?`Submit your test with ${remaining} unanswered question${remaining===1?'':'s'}? You will see your score and corrections.`:'Submit your test? You will see your score and corrections.'))finish();
      }else if(!remaining||window.confirm('Submit with unanswered questions?'))finish();
      break;
    }
    case 'review':reviewTab=v==='saved'?'saved':'wrong';show('review');break;
    case 'start-review':makeSession(shuffle(reviewIds()),reviewTab==='saved'?'Saved questions':'Review mistakes');break;
    case 'single':makeSession([v],'Quick review');break;
    case 'review-last':{const ids=state.lastResult?.rows.filter(r=>Number.isInteger(r.selected)&&byId.get(r.id)?.correct!==r.selected).map(r=>r.id)||[];makeSession(shuffle(ids),'Review session mistakes');break;}
    case 'result-filter':setResultFilter(v);break;
    case 'result-question':openCorrection(v);break;
    case 'correction-prev':moveCorrection(-1);break;
    case 'correction-next':moveCorrection(1);break;
  }
});
document.addEventListener('change',e=>{if(e.target.matches('input[name="answer"]')){const q=getQuestion();if(q)choose(q.id,Number(e.target.value));}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)timerUpdate();});
function validate(q){return q&&typeof q.id==='string'&&THEMES.includes(q.theme)&&typeof q.topic==='string'&&typeof q.question==='string'&&Array.isArray(q.options)&&q.options.length===4&&q.options.every(x=>typeof x==='string')&&Number.isInteger(q.correct)&&q.correct>=0&&q.correct<4&&typeof q.explanation==='string'&&Array.isArray(q.reasons)&&q.reasons.length===4&&q.reasons.every(x=>typeof x==='string')&&typeof q.difficulty==='string';}
(async function init(){try{const res=await fetch('./questions.json');if(!res.ok)throw Error('Could not load question bank');const data=await res.json();if(!Array.isArray(data))throw Error('Question file is invalid');bank=data.filter(validate);if(!bank.length)throw Error('Question bank is empty');byId=new Map(bank.map(q=>[q.id,q]));bank=[...byId.values()];if(state.session){const s=state.session;if(!Array.isArray(s.ids)||!s.ids.length||s.ids.some(id=>!byId.has(id))||!Number.isInteger(s.index)||s.index<0||s.index>=s.ids.length||!s.answers||!s.checked||!Array.isArray(s.flags)){state.session=null;save();}}
if(state.lastResult?.rows?.some(row=>!byId.has(row.id))){state.lastResult=null;save();}
if(active()&&state.session.mode==='mock'&&state.session.deadline<=Date.now())sessionResult('time');render();tick=setInterval(timerUpdate,500);
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').catch(()=>{});}
}catch(e){main.innerHTML='<div class="card load-error"><h2>Kid could not open the question bank.</h2><p>Check your connection and try again.</p><button class="primary" onclick="location.reload()">Try again</button></div>';renderFooter();}})();
