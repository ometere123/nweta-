/* Cache only public assets, never financial pages, API calls, auth or transaction data. */
const CACHE="nweta-public-v1";const PUBLIC=["/offline.html","/icon.svg","/manifest.webmanifest","/images/connection.svg","/images/independence.svg"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(PUBLIC))));
self.addEventListener("activate",e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith("nweta-public-")&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener("message",e=>{if(e.data==="ACTIVATE")self.skipWaiting()});
self.addEventListener("fetch",e=>{const r=e.request,u=new URL(r.url);if(r.method!=="GET"||u.origin!==self.location.origin)return;if(r.mode==="navigate"){e.respondWith(fetch(r).catch(()=>caches.match("/offline.html")));return}if(PUBLIC.includes(u.pathname)||u.pathname.startsWith("/_next/static/"))e.respondWith((async()=>{const cache=await caches.open(CACHE);const hit=await cache.match(r);if(hit)return hit;const res=await fetch(r);if(res.ok&&res.type==="basic")await cache.put(r,res.clone());return res})())});
