'use strict';
/* Optional Telegram reminders: signed launch data stays in memory for each
   explicitly requested API call. Never store it in study state or logs. */
(function(win){
  const endpoint='https://kid-dag-reminders.kidstudy.workers.dev/api/kid/reminders';
  const zone=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';}catch(_){return 'UTC';}};
  const defaultSchedule=()=>({minuteOfDay:1140,weekdays:[0,1,2,3,4,5,6],timeZone:zone()});
  const valid=s=>{
    if(!s||!Number.isInteger(s.minuteOfDay)||s.minuteOfDay<0||s.minuteOfDay>1439||s.minuteOfDay%5||
       !Array.isArray(s.weekdays)||!s.weekdays.length||s.weekdays.some(d=>!Number.isInteger(d)||d<0||d>6)||
       new Set(s.weekdays).size!==s.weekdays.length||typeof s.timeZone!=='string'||s.timeZone.length>100)return false;
    try{new Intl.DateTimeFormat('en',{timeZone:s.timeZone});return true;}catch(_){return false;}
  };
  const parseTime=time=>{const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(time||'');return m?Number(m[1])*60+Number(m[2]):-1;};
  const formatTime=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const available=()=>win.KidTelegram?.isTelegram()===true&&win.KidTelegram?.isReady()===true;
  function identity(){
    if(!available())throw Error('Open Kid through its Telegram bot to use reminders.');
    const app=win.Telegram?.WebApp;
    const initData=app?.initData;
    if(typeof initData!=='string'||!initData)throw Error('Telegram session unavailable. Close and reopen Kid from the bot.');
    return {app,initData};
  }
  async function writeAccess(app){
    if(typeof app.requestWriteAccess!=='function')throw Error('This Telegram version cannot request reminder permission. Update Telegram and try again.');
    const allowed=await new Promise((resolve,reject)=>{
      let done=false;
      const timer=setTimeout(()=>{if(!done){done=true;reject(Error('Telegram permission request timed out. Try again.'));}},60000);
      try{app.requestWriteAccess(granted=>{if(!done){done=true;clearTimeout(timer);resolve(granted===true);}});}
      catch(_){if(!done){done=true;clearTimeout(timer);reject(Error('Telegram could not request permission. Try again.'));}}
    });
    if(!allowed)throw Error('Permission was not granted. No reminder changes were made.');
  }
  function create(){
    let consent=false,schedule=null,nextAt=null,loaded=false,busy=false,message='',error=false;
    let draft=defaultSchedule();
    const status=()=>({consent,schedule,nextAt,loaded,busy,message,error,draft});
    async function request(action,chosen){
      if(busy)return;
      if(action==='get')consent=true;
      if(!consent||!available()){message='Open Kid through its Telegram bot and allow access first.';error=true;return;}
      if(action!=='get'&&!loaded){message='Check your reminder settings first.';error=true;return;}
      if(action==='save'&&!valid(chosen)){message='Choose a valid time in five-minute steps and at least one day.';error=true;return;}
      if(action==='save')draft={...chosen,weekdays:[...chosen.weekdays]};
      busy=true;message='';error=false;
      try{
        const {app,initData}=identity();
        if(action==='save')await writeAccess(app);
        const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',body:JSON.stringify({initData,action,...(action==='save'?{schedule:chosen}:{})})});
        const result=await response.json();
        if(!response.ok||result?.ok!==true)throw Error('Reminder service could not complete the request. Reopen Kid in Telegram and try again.');
        if(result.schedule!==null&&!valid(result.schedule))throw Error('Reminder service returned an unexpected response. Try again.');
        if(action==='save'&&(!result.schedule||result.schedule.minuteOfDay!==chosen.minuteOfDay||result.schedule.timeZone!==chosen.timeZone||JSON.stringify([...result.schedule.weekdays].sort())!==JSON.stringify([...chosen.weekdays].sort())))throw Error('Reminder settings were not confirmed. Check them again.');
        if(action==='delete'&&result.schedule!==null)throw Error('Reminder deletion was not confirmed. Try again.');
        schedule=result.schedule;
        nextAt=typeof result.nextAt==='string'&&Number.isFinite(Date.parse(result.nextAt))?result.nextAt:null;
        loaded=true;draft=schedule?{...schedule,weekdays:[...schedule.weekdays]}:defaultSchedule();
        message=action==='save'?'Study reminders are on.':action==='delete'?'Study reminders are off. Your reminder data was removed.':'';
      }catch(e){error=true;message=e instanceof Error&&e.message&&/^(Open Kid|Telegram session|This Telegram|Telegram permission|Telegram could|Permission was|Reminder service|Reminder settings|Reminder deletion)/.test(e.message)?e.message:'Could not reach the reminder service. Check your connection and try again.';}
      finally{busy=false;}
    }
    return {status,request};
  }
  win.KidReminders=Object.freeze({create,available,valid,parseTime,formatTime});
})(window);
