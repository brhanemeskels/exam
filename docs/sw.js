'use strict';
/* Only this installation's static Kid assets may enter its offline cache.
 * URL query/hash values (including Telegram launch data) are never cache keys. */
const SCOPE=new URL(self.registration.scope);
const PREFIX='kid-study:'+encodeURIComponent(SCOPE.pathname)+':';
const CACHE=PREFIX+'pilot-19';
const FILES=['./','./index.html','./styles.css','./app.js','./storage.js','./telegram.js','./reminders.js','./questions.json','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png'];
const OWN=new Set(FILES.map(file=>new URL(file,SCOPE).href));
const SHELL=new URL('./index.html',SCOPE).href;
function canonical(input){
  try{const u=new URL(input);if(u.origin!==SCOPE.origin)return null;u.search='';u.hash='';return OWN.has(u.href)?u.href:null;}catch(_){return null;}
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    // Fetch a coherent pre-cache from the deployment rather than an old HTTP cache.
    await cache.addAll([...OWN].map(url=>new Request(url,{cache:'reload',credentials:'same-origin'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()){
      if(name.startsWith(PREFIX)&&name!==CACHE){await caches.delete(name);continue;}
      // Old builds used shared, unscoped cache names and full incoming request
      // URLs. Purge this app's entries (including old sensitive query keys)
      // without deleting entries outside our explicit asset list.
      if(/^kid-pilot-\d+$/.test(name)){
        try{
          const legacy=await caches.open(name);
          for(const request of await legacy.keys())if(canonical(request.url))await legacy.delete(request);
          if(!(await legacy.keys()).length)await caches.delete(name);
        }catch(_){}
      }
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=canonical(request.url);
  if(!url)return; // External, unrelated same-origin, and non-static requests untouched.
  const respond=async()=>{
    let failure;
    try{
      // The assets are static and need no query strings. Even on a Telegram
      // launch, never use the incoming full URL for the internal cache/network fetch.
      const response=await fetch(url,{credentials:'same-origin',cache:'no-cache'});
      if(response.status<500){
        if(response.ok){
          try{const cache=await caches.open(CACHE);await cache.put(url,response.clone());}catch(_){}
        }
        return response; // 4xx/authorization failures must not be disguised by the cache.
      }
      failure=response;
    }catch(_){}
    try{
      const cache=await caches.open(CACHE);
      const cached=await cache.match(url);
      if(cached)return cached;
      if(request.mode==='navigate'&&(url===SCOPE.href||url===SHELL)){
        const shell=await cache.match(SHELL);if(shell)return shell;
      }
    }catch(_){}
    return failure||Response.error();
  };
  event.respondWith(respond());
});
