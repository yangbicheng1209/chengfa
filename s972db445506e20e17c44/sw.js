'use strict';
const scopeURL=new URL(self.registration.scope);
const prefix='listen-'+scopeURL.pathname+'-';
const version='8621fcce7030';
const store=prefix+version;
const core=['./','manifest.webmanifest','touch.png','icon192.png','icon512.png','p.bin'];
const inventory=core.map(p=>new URL(p,scopeURL).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const box=await caches.open(store);
 await box.addAll(inventory.map(u=>new Request(u,{cache:'reload',credentials:'omit'})));
 await self.skipWaiting()
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys()){
  if(name.startsWith(prefix)&&name!==store)await caches.delete(name);
 }
 await self.clients.claim()
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.origin!==scopeURL.origin||!url.pathname.startsWith(scopeURL.pathname))return;
 const name=url.pathname.slice(scopeURL.pathname.length);
 const root=name===''||name==='index.html';
 const key=root?scopeURL.href:new URL(name,scopeURL).href;
 if(!inventory.includes(key))return;
 event.respondWith((async()=>{
  try{const cached=await (await caches.open(store)).match(key);if(cached)return cached}catch{}
  return fetch(req)
 })())
});
