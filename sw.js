const CACHE="pin-v32";
const FILES=["./","./index.html","./app.js?v=35","./manifest.json","./pin-logo.jpg"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("pin-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET"||new URL(event.request.url).origin!==location.origin)return;
  event.respondWith(caches.open(CACHE).then(async cache=>{
    try {
      const response=await fetch(event.request,{cache:"no-store"});
      if(response.ok)cache.put(event.request,response.clone());
      return response;
    } catch(error) {
      const cached=await cache.match(event.request);
      if(cached)return cached;
      throw error;
    }
  }));
});