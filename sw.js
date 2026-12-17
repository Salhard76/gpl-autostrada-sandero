const CACHE_NAME='gpl-v2-21-2';
const APP_SHELL=['./','index.html','app.js?v=2.21.2','firebase-config.js','area-name-normalization.js?v=2.21.2','manifest.json','icon-192.png','icon-512.png','icon-512-maskable.png','apple-touch-icon.png'];
self.addEventListener('install',event=>event.waitUntil(
  caches.open(CACHE_NAME).then(cache=>cache.addAll(APP_SHELL)).then(()=>self.skipWaiting())
));
self.addEventListener('activate',event=>event.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('gpl-v')&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim())
));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  // Network-first: gli aggiornamenti di HTML/JS/config vengono recuperati appena
  // disponibili. In assenza di rete si usa la copia locale già installata.
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME);
    try{
      const response=await fetch(request);
      if(response&&response.ok)await cache.put(request,response.clone());
      return response;
    }catch(error){
      const cached=await cache.match(request);
      if(cached)return cached;
      // Solo una navigazione HTML può ripiegare sulla shell: restituire index.html
      // a uno script/JSON/css causerebbe errori di parsing fuorvianti.
      if(request.mode==='navigate'){const shell=await cache.match('./');if(shell)return shell;}
      return Response.error();
    }
  })());
});
