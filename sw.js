'use strict';
const CACHE='mi-rodalies-v2.3.9-20261229-preventive-refresh';
const STATIC=['./','./index.html','./styles.css?v=238','./engine.js?v=238-20261229-vigencia-pdf','./reliability.js?v=238-20261229-vigencia-pdf','./app.js?v=238-20261229-vigencia-pdf','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(STATIC)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(x=>x.startsWith('mi-rodalies-')&&x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin)return;
 const isData=/\/data\//.test(u.pathname)||u.pathname.endsWith('.json');
 if(isData){e.respondWith(fetch(r,{cache:'no-store'}));return;}
 e.respondWith(fetch(r,{cache:'no-cache'}).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(r,copy)).catch(()=>{});}return res;}).catch(()=>caches.match(r).then(hit=>hit||(r.mode==='navigate'?caches.match('./index.html'):undefined)).then(hit=>hit||Response.error())));});
