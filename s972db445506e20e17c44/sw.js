'use strict';
const scopeURL=new URL(self.registration.scope);
const prefix='listen-'+scopeURL.pathname+'-';
const version='6ac52ef1516f';
const store=prefix+version;
const core=['./','manifest.webmanifest','touch.png','icon192.png','icon512.png','p.bin','y.bin'];
const inventory=core.map(p=>new URL(p,scopeURL).href);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const box=await caches.open(store);
 await Promise.all(inventory.map(async u=>{
  const url=new URL(u);url.searchParams.set('rev',version);
  const res=await fetch(url.href,{cache:'no-store',credentials:'omit'});
  if(!res.ok)throw new Error('missing resource');
  if(u===scopeURL.href&&!(await res.clone().text()).includes("const build='"+version+"'"))throw new Error('old page');
  if(u.endsWith('/y.bin')){
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await res.clone().arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join('');
   if(!digest.startsWith(version))throw Error('old data')
  }
  await box.put(u,res)
 }));
 for(const name of await caches.keys()){
  if(!name.startsWith(prefix)||name===store)continue;
  const prior=await caches.open(name);
  for(const f of ['a.bin','b.bin','c.bin']){
   const path=new URL(f,scopeURL).href;
   const res=await prior.match(path);
   if(res&&res.ok&&!await box.match(path))try{await box.put(path,res)}catch{}
  }
 }
 await self.skipWaiting()
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys()){
  if(name.startsWith(prefix)&&name!==store&&name!==prefix+'6438c6a5160f'){const old=await caches.open(name);const fresh=await caches.open(store);let ok=true;for(const f of ["a.bin","b.bin","c.bin"]){const u=new URL(f,scopeURL).href;if(await old.match(u)&&!await fresh.match(u))ok=false}if(ok)await caches.delete(name)}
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
