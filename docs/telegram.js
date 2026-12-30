'use strict';
/* Telegram Mini App UI bridge only. No profile, initData, token or Bot API use. */
(function (win,doc) {
  const SDK='https://telegram.org/js/telegram-web-app.js';
  let app=null,requested=false,initialized=false,backAttached=false;
  let backVisible=false,onBack=null;
  const attempt=fn=>{try{return fn();}catch(_){return undefined;}};
  const existing=()=>attempt(()=>win.Telegram?.WebApp);
  // Only inspect launch parameter *names*, never decode or retain their values.
  // A hint is not proof of Telegram identity or authentication.
  const hint=()=>attempt(()=>(
    /(?:^|[?#&])tgWebApp(?:Data|Version|Platform|ThemeParams|StartParam)=/.test(win.location?.hash||'')||
    /(?:^|[?#&])tgWebApp(?:Data|Version|Platform|ThemeParams|StartParam)=/.test(win.location?.search||'')||
    typeof win.TelegramWebviewProxy?.postEvent==='function'||
    typeof win.webkit?.messageHandlers?.telegramWebviewProxy?.postMessage==='function'
  ))===true;
  const available=()=>{const w=existing();return !!(w&&typeof w.ready==='function'&&typeof w.expand==='function');};
  let detected=hint()||available();
  function markContext(){
    const node=doc.getElementById?.('telegram-context');
    if(detected){
      doc.documentElement?.classList?.add('is-telegram');
      if(node){
        node.hidden=false;
        node.textContent=initialized?'Telegram Mini App · Progress stays on this device':'Telegram launch · Progress stays on this device';
      }
    }
  }
  function handleBack(){
    if(backVisible&&typeof onBack==='function')attempt(()=>onBack());
  }
  function updateBack(){
    if(!initialized||!backAttached)return;
    attempt(()=>backVisible?app.BackButton.show():app.BackButton.hide());
  }
  function connect(){
    if(initialized||!available())return;
    app=existing();detected=true;initialized=true;
    // The app renders its own branded buttons and controls. Native bottom
    // buttons are explicitly hidden so they cannot cover the quiz controls.
    attempt(()=>app.MainButton?.hide?.());
    attempt(()=>app.SecondaryButton?.hide?.());
    attempt(()=>app.setHeaderColor?.('#164b48'));
    attempt(()=>app.setBackgroundColor?.('#f4f7f6'));
    attempt(()=>app.setBottomBarColor?.('#f4f7f6'));
    attempt(()=>app.ready());
    attempt(()=>app.expand());
    const back=attempt(()=>app.BackButton);
    if(back&&typeof back.onClick==='function'&&typeof back.show==='function'&&typeof back.hide==='function'){
      try{back.onClick(handleBack);backAttached=true;}catch(_){backAttached=false;}
    }
    markContext();updateBack();
  }
  function start(){
    if(available()){connect();return;}
    if(!detected||requested)return;
    markContext();
    requested=true;
    try{
      const script=doc.createElement('script');
      script.src=SDK;
      script.async=true;
      script.referrerPolicy='no-referrer';
      script.addEventListener('load',connect,{once:true});
      // If the SDK is blocked/offline, ordinary Kid controls still work.
      script.addEventListener('error',markContext,{once:true});
      doc.head.appendChild(script);
    }catch(_){markContext();}
  }
  win.KidTelegram=Object.freeze({
    isTelegram:()=>detected,
    isReady:()=>initialized,
    setBack(visible,handler){backVisible=!!visible;onBack=handler;updateBack();},
  });
  start();
})(window,document);
