'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../docs/reminders.js'),'utf8');
function harness({telegram=true,ready=true,grant=true,signed='signed-test',bad=false,unsupported=false}={}){
 let reads=0,requests=[],permissions=0,schedule=null;
 const app={get initData(){reads++;return signed;}};
 if(!unsupported)app.requestWriteAccess=cb=>{permissions++;cb(grant);};
 const window={KidTelegram:{isTelegram:()=>telegram,isReady:()=>ready},Telegram:{WebApp:app}};
 const ctx=vm.createContext({window,setTimeout,clearTimeout,Intl,fetch:async(url,opts)=>{
   assert.equal(url,'https://kid-dag-reminders.kidstudy.workers.dev/api/kid/reminders');
   assert.equal(opts.credentials,'omit');assert.equal(opts.cache,'no-store');
   const body=JSON.parse(opts.body);requests.push(body);assert.equal(body.initData,'signed-test');
   if(bad)return {ok:false,json:async()=>({ok:false,error:'not for display'})};
   if(body.action==='save')schedule=body.schedule;if(body.action==='delete')schedule=null;
   return {ok:true,json:async()=>({ok:true,schedule,nextAt:schedule?'2027-01-01T19:00:00Z':null})};
 }});
 vm.runInContext(code,ctx);
 return {api:window.KidReminders,controller:window.KidReminders.create(),reads:()=>reads,requests,permissions:()=>permissions};
}
(async()=>{
 const chosen={minuteOfDay:1140,weekdays:[1,3,5],timeZone:'Africa/Addis_Ababa'};
 let h=harness();assert.equal(h.reads(),0);assert.equal(h.requests.length,0);await h.controller.request('save',chosen);assert.equal(h.reads(),0);assert.equal(h.requests.length,0);
 console.log('PASS no identity access or network until explicit agreement');
 h=harness({telegram:false});await h.controller.request('get');assert.equal(h.reads(),0);assert.equal(h.requests.length,0);assert.equal(h.controller.status().error,true);
 console.log('PASS ordinary browser does not request identity or notification permissions');
 h=harness({signed:''});await h.controller.request('get');assert.equal(h.requests.length,0);assert.equal(h.controller.status().loaded,false);
 console.log('PASS missing signed session cannot access service');
 h=harness();await h.controller.request('get');assert.equal(h.controller.status().loaded,true);assert.equal(h.permissions(),0);assert.equal(h.controller.status().schedule,null);
 for(const invalid of [{...chosen,minuteOfDay:1141},{...chosen,weekdays:[]},{...chosen,weekdays:[1,1]},{...chosen,timeZone:'Bad/Zone'}])await h.controller.request('save',invalid);
 assert.equal(h.requests.length,1);assert.equal(h.permissions(),0);assert.equal(h.api.parseTime('24:00'),-1);assert.equal(h.api.formatTime(1140),'19:00');
 console.log('PASS schedule validation, default time and explicit get');
 h=harness({grant:false});await h.controller.request('get');await h.controller.request('save',chosen);assert.equal(h.permissions(),1);assert.equal(h.requests.length,1);assert.equal(h.controller.status().schedule,null);assert.match(h.controller.status().message,/not granted/);
 h=harness({unsupported:true});await h.controller.request('get');await h.controller.request('save',chosen);assert.equal(h.requests.length,1);assert.match(h.controller.status().message,/version/);
 console.log('PASS denied or unsupported SDK permission never saves');
 h=harness({bad:true});await h.controller.request('get');assert.equal(h.controller.status().loaded,false);assert.equal(h.controller.status().error,true);assert.doesNotMatch(h.controller.status().message,/not for display/);
 console.log('PASS backend failure is honest and does not expose server errors');
 h=harness();await h.controller.request('get');await h.controller.request('save',chosen);assert.equal(h.permissions(),1);assert.equal(h.controller.status().schedule.minuteOfDay,1140);assert.equal(h.controller.status().nextAt,'2027-01-01T19:00:00Z');assert.equal(h.requests[1].action,'save');assert(!JSON.stringify(h.controller.status()).includes('signed-test'));await h.controller.request('delete');assert.equal(h.requests[2].action,'delete');assert.equal(h.controller.status().schedule,null);assert.match(h.controller.status().message,/removed/);
 console.log('PASS confirmed save, next time, deletion, no identity stored');
 console.log('7 reminder groups passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
