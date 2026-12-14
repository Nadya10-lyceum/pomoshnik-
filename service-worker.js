const CACHE_NAME = "zabota-ryadom-v3";
const FILES_TO_CACHE = [
  "./","./index.html","./style.css","./script.js","./auth.js",
  "./manifest.json","./zabota-icon-192.png","./zabota-icon-512.png"
];
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(FILES_TO_CACHE)));
  self.skipWaiting();
});
self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE_NAME).map(key=>caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;
  event.respondWith(fetch(request).then(response=>{
    if(response&&response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));}
    return response;
  }).catch(()=>caches.match(request).then(cached=>{
    if(cached)return cached;
    if(request.mode==="navigate")return caches.match("./index.html");
    return new Response("Файл пока недоступен без интернета.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
  })));
});
