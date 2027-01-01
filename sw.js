'use strict';
const CACHE='mi-rodalies-v2.3.10-20270101-r3-aviso';
const STATIC=['./','./index.html','./styles.css?v=2310','./engine.js?v=2310-20270101-r3-aviso','./reliability.js?v=2310-20270101-r3-aviso','./app.js?v=2310-20270101-r3-aviso','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(STATIC)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(x=>x.startsWith('mi-rodalies-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin)return;
 const isData=/\/data\//.test(u.pathname)||u.pathname.endsWith('.json');
 if(isData){e.respondWith(fetch(r,{cache:'no-store'}));return;}
 e.respondWith(fetch(r,{cache:'no-cache'}).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy)).catch(()=>{});}return res;}).catch(()=>caches.match(r).then(hit=>hit||(r.mode==='navigate'?caches.match('./index.html'):undefined)).then(hit=>hit||Response.error())));});
