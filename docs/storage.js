'use strict';
/* Local-only study storage, schema validation, recovery and portable backups.
 * No Telegram launch data, identity, tokens or network access belongs here. */
(function (win) {
  const LEGACY_KEY='kid-study-v1';
  const FORMAT='kid-study-backup', VERSION=1, MAX_BYTES=2*1024*1024, MAX_ITEMS=5000;
  const THEMES=['Fundamentals & Marketing','HRM & Organizational Behavior','Innovation, Strategy & Projects','Statistics & Research','Operations & Finance'];
  const COURSES=['Introduction to Management','Principles of Marketing','International Marketing','Human Resource Management','Organizational Behavior','Leadership and Change Management','Entrepreneurship','Management Information Systems','Strategic Management','Project Management','Business Research Methods','Statistics for Management I','Statistics for Management II','Operations Management','Financial Management','Operations Research'];
  const MODES=['practice','test','mock'],FILTERS=['all','incorrect','correct','skipped'];
  const customDefaults=()=>({theme:'all',course:'all',difficulty:'all',status:'all',count:'20',mode:'practice'});
  const defaults=()=>({attempts:{},saved:[],session:null,lastResult:null,resultFilter:'all',schedule:{},custom:customDefaults()});
  const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const id=v=>typeof v==='string'&&/^kid-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)&&v.length<=96;
  const num=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  const option=v=>num(v,0,3);
  const bool=v=>typeof v==='boolean';
  const label=v=>typeof v==='string'&&v.trim()&&v.length<=240;
  const epoch=v=>num(v,0,8640000000000000);
  const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const byteLength=s=>{try{return new Blob([s]).size;}catch(_){return s.length*3;}};
  const sizeOK=s=>typeof s==='string'&&byteLength(s)<=MAX_BYTES;
  function normalize(raw,{strict=false}={}){
    const issues=[],out=defaults();
    function issue(path){issues.push(path);}
    function keys(value,allowed,path){for(const k of Object.keys(value))if(!allowed.includes(k))issue(path+'.'+k);}
    function ids(value,path){
      if(!Array.isArray(value)||value.length>MAX_ITEMS){issue(path);return [];}
      const seen=new Set(),result=[];
      for(const v of value){if(!id(v)||seen.has(v)){issue(path+' entry');continue;}seen.add(v);result.push(v);}
      return result;
    }
    function recordMap(value,path,parse){
      if(!obj(value)||Object.keys(value).length>MAX_ITEMS){issue(path);return {};}
      const result={};
      for(const [k,v] of Object.entries(value)){if(!id(k)){issue(path+' entry');continue;}const normalized=parse(v,k);if(normalized!==null)result[k]=normalized;}
      return result;
    }
    if(!obj(raw)){issue('state');raw={};}
    keys(raw,['attempts','saved','session','lastResult','resultFilter','schedule','custom'],'state');
    if(has(raw,'attempts'))out.attempts=recordMap(raw.attempts,'attempts',(a,k)=>{
      if(!obj(a)||!num(a.count,1,1e9)||!num(a.correctCount,0,a.count)||!bool(a.firstCorrect)||!bool(a.lastCorrect)||!option(a.lastSelected)
          ||(a.count===1&&(a.firstCorrect!==a.lastCorrect||a.correctCount!==Number(a.lastCorrect)))
          ||(a.correctCount===0&&(a.firstCorrect||a.lastCorrect))||(a.correctCount===a.count&&(!a.firstCorrect||!a.lastCorrect))){issue('attempts.'+k);return null;}
      keys(a,['count','correctCount','firstCorrect','lastCorrect','lastSelected'],'attempts.'+k);
      return {count:a.count,correctCount:a.correctCount,firstCorrect:a.firstCorrect,lastCorrect:a.lastCorrect,lastSelected:a.lastSelected};
    });
    if(has(raw,'saved'))out.saved=ids(raw.saved,'saved');
    if(has(raw,'resultFilter')){if(FILTERS.includes(raw.resultFilter))out.resultFilter=raw.resultFilter;else issue('resultFilter');}
    if(has(raw,'schedule'))out.schedule=recordMap(raw.schedule,'schedule',(r,k)=>{
      if(!obj(r)||!num(r.stage,0,3)||!epoch(r.dueAt)){issue('schedule.'+k);return null;}
      keys(r,['stage','dueAt'],'schedule.'+k);return {stage:r.stage,dueAt:r.dueAt};
    });
    if(has(raw,'custom')){
      if(!obj(raw.custom))issue('custom');
      else{
        const rules={theme:['all',...THEMES],course:['all',...COURSES],difficulty:['all','Easy','Medium','Hard'],status:['all','unseen','incorrect','saved','due'],count:['10','20','50','100','all'],mode:['practice','test']};
        keys(raw.custom,Object.keys(rules),'custom');
        for(const [k,allowed] of Object.entries(rules))if(has(raw.custom,k)){
          if(allowed.includes(raw.custom[k]))out.custom[k]=raw.custom[k];else issue('custom.'+k);
        }
        if(out.custom.theme!=='all'&&out.custom.course!=='all'){
          const ranges=[[0,3],[3,6],[6,10],[10,13],[13,16]],range=ranges[THEMES.indexOf(out.custom.theme)];
          if(!COURSES.slice(...range).includes(out.custom.course)){issue('custom.course/theme mismatch');out.custom.course='all';}
        }
      }
    }
    function scopedMap(value,allowed,path,predicate){
      return recordMap(value,path,(v,k)=>{if(!allowed.has(k)||!predicate(v)){issue(path+'.'+k);return null;}return v;});
    }
    if(has(raw,'session')&&raw.session!==null){
      const s=raw.session;
      const before=issues.length;
      if(!obj(s)){issue('session');}
      else{
        keys(s,['ids','index','label','mode','answers','checked','flags','finished','deadline','finishReason','uncertain'],'session');
        const qids=ids(s.ids,'session.ids'),allowed=new Set(qids);
        const good=qids.length&&num(s.index,0,qids.length-1)&&label(s.label)&&MODES.includes(s.mode)&&bool(s.finished)&&
          (s.mode==='mock'?(epoch(s.deadline)&&s.deadline>0):s.deadline===null);
        if(!good)issue('session metadata');
        const answers=scopedMap(s.answers,allowed,'session.answers',option);
        const checked=scopedMap(s.checked,allowed,'session.checked',v=>v===true);
        const uncertain=has(s,'uncertain')?scopedMap(s.uncertain,allowed,'session.uncertain',bool):{};
        const flags=ids(s.flags,'session.flags');
        if(flags.some(v=>!allowed.has(v)))issue('session.flags unknown question');
        if(Object.keys(checked).some(k=>!has(answers,k))||(s.mode!=='practice'&&Object.keys(checked).length))issue('session.checked mismatch');
        if(has(s,'finishReason')&&!['finished','time'].includes(s.finishReason))issue('session.finishReason');
        // Never partially repair a live test: doing so could alter scoring or record attempts twice.
        if(good&&issues.length===before){
          out.session={ids:qids,index:s.index,label:s.label,mode:s.mode,answers,checked,flags,finished:s.finished,deadline:s.deadline,uncertain};
          if(has(s,'finishReason'))out.session.finishReason=s.finishReason;
        }
      }
    }
    if(has(raw,'lastResult')&&raw.lastResult!==null){
      const r=raw.lastResult,before=issues.length;
      if(!obj(r)){issue('lastResult');}
      else{
        keys(r,['label','mode','rows','reason'],'lastResult');
        if(!label(r.label)||!MODES.includes(r.mode)||!['finished','time'].includes(r.reason)||!Array.isArray(r.rows)||!r.rows.length||r.rows.length>MAX_ITEMS){issue('lastResult metadata');}
        else{
          const rows=[],seen=new Set();
          for(const row of r.rows){
            if(!obj(row)||!id(row.id)||seen.has(row.id)||(row.selected!==null&&!option(row.selected))||(has(row,'uncertain')&&!bool(row.uncertain))){issue('lastResult row');continue;}
            keys(row,['id','selected','uncertain'],'lastResult row');seen.add(row.id);
            rows.push({id:row.id,selected:row.selected,uncertain:row.uncertain===true});
          }
          // Dropping individual result rows could silently change the denominator.
          if(issues.length===before)out.lastResult={label:r.label,mode:r.mode,rows,reason:r.reason};
        }
      }
    }
    if(strict&&issues.length)throw new Error('Backup contains invalid or unsupported study data ('+issues[0]+').');
    return {state:out,issues};
  }
  function scopedKey(location){
    const p=typeof location?.pathname==='string'?location.pathname:'/';
    // App directory only, not URL query, hash or launch parameters.
    const slash=p.endsWith('/')?p:p.slice(0,p.lastIndexOf('/')+1);
    return 'kid-study-v2:'+encodeURIComponent(slash||'/');
  }
  function create({storage,location,onConflict}={}){
    if(location===undefined)location=win.location;
    if(storage===undefined){try{storage=win.localStorage??(typeof localStorage==='undefined'?undefined:localStorage);}catch(_){storage=null;}}
    const key=scopedKey(location), recoveryKey=key+':recovery';
    let baseline=null,legacyBaseline=null,migrating=false,initialized=false,blocked=false,conflict=false,ok=true,message='';
    function outcome(){return {ok,conflict,message};}
    function fail(msg,c=false){ok=false;conflict=c;message=msg;return outcome();}
    function markConflict(){
      if(conflict)return outcome();
      fail('Kid was changed in another tab. Saving is paused here to avoid replacing newer progress. Reload to open the latest saved progress (unsaved changes in this tab may be lost).',true);
      try{onConflict?.();}catch(_){}
      return outcome();
    }
    const read=k=>{if(!storage)throw new Error('Storage unavailable');return storage.getItem(k);};
    function archive(raw){
      if(!sizeOK(raw))return false;
      try{
        let dest=recoveryKey,previous=read(dest);
        if(previous!==null&&previous!==raw)dest=recoveryKey+':'+Date.now();
        if(previous!==raw)storage.setItem(dest,raw);
        return read(dest)===raw;
      }catch(_){return false;}
    }
    function load(){
      ok=true;message='';conflict=false;blocked=false;initialized=true;migrating=false;legacyBaseline=null;
      let raw,legacy=false;
      try{
        baseline=read(key);raw=baseline;
        if(raw===null){raw=read(LEGACY_KEY);legacy=raw!==null;legacyBaseline=raw;migrating=legacy;}
      }catch(_){return {state:defaults(),...fail('Device storage is unavailable. Your progress will not be saved.')};}
      if(raw===null)return {state:defaults(),...outcome()};
      let parsed=null,invalid=false;
      if(!sizeOK(raw))invalid=true;
      else try{parsed=JSON.parse(raw);}catch(_){invalid=true;}
      const clean=normalize(parsed);
      if(invalid||clean.issues.length){
        const archived=archive(raw);
        if(!archived){
          blocked=true;
          fail('Saved progress was damaged, and an untouched recovery copy could not be stored. Saving is paused to protect that data. Use a local backup if available.');
        }else{
          message='Some saved study data was invalid. Kid recovered the valid parts and kept the original recovery copy on this device. Check your progress before continuing.';
        }
      }else if(legacy){
        // The old key is intentionally retained; the new scope-specific key is
        // written on the next successful save, not destructively migrated.
        message='';
      }
      return {state:clean.state,...outcome()};
    }
    function save(state){
      if(!initialized)load();
      if(conflict||blocked)return outcome();
      let current;
      try{current=read(key);if(migrating&&read(LEGACY_KEY)!==legacyBaseline)return markConflict();}catch(_){return fail('Device storage is unavailable. Your latest progress could not be saved.');}
      if(current!==baseline)return markConflict();
      let clean,raw;
      try{clean=normalize(state,{strict:true}).state;raw=JSON.stringify(clean);}
      catch(_){return fail('Kid could not validate this study state. Your previous saved progress was kept.');}
      if(!sizeOK(raw))return fail('Study data is too large to save safely. Export a backup before changing anything.');
      try{
        storage.setItem(key,raw);
        baseline=raw;migrating=false;legacyBaseline=null;
        // A synchronous write cannot atomically compare-and-swap across tabs;
        // check that the committed value is still ours.
        if(read(key)!==raw)return markConflict();
        ok=true;conflict=false;message='';return outcome();
      }catch(_){return fail('Device storage is unavailable or full. Your latest progress could not be saved.');}
    }
    function exportBackup(state){
      const envelope={format:FORMAT,version:VERSION,exportedAt:new Date().toISOString(),state:normalize(state,{strict:true}).state};
      const raw=JSON.stringify(envelope,null,2);
      if(!sizeOK(raw))throw new Error('The study backup exceeds the 2 MB limit.');
      return raw;
    }
    function parseBackup(text){
      if(!sizeOK(text))throw new Error('Choose a Kid backup file no larger than 2 MB.');
      let data;try{data=JSON.parse(text);}catch(_){throw new Error('This file is not valid JSON.');}
      if(!obj(data)||data.format!==FORMAT||data.version!==VERSION||!obj(data.state)||Object.keys(data).some(k=>!['format','version','exportedAt','state'].includes(k)))
        throw new Error('This is not a supported Kid study backup.');
      if(!['attempts','saved','session','lastResult','resultFilter','schedule','custom'].every(k=>has(data.state,k)))throw new Error('The Kid backup is incomplete.');
      return normalize(data.state,{strict:true}).state;
    }
    try{win.addEventListener?.('storage',event=>{
      if(!initialized||conflict||blocked)return;
      if(event.key===key||event.key===null||(migrating&&event.key===LEGACY_KEY))try{if(read(key)!==baseline||(migrating&&read(LEGACY_KEY)!==legacyBaseline))markConflict();}catch(_){markConflict();}
    });}catch(_){}
    return Object.freeze({key,load,save,status:outcome,exportBackup,parseBackup});
  }
  win.KidStorage=Object.freeze({create,defaults,MAX_BYTES,FORMAT,VERSION});
})(window);
