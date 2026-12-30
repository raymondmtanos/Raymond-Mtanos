const C='aurora-v1'
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(C), r=await fetch('./'), html=await r.clone().text()
  await c.put('./',r)
  const assets=[...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map(m=>m[1])
  await c.addAll(assets); self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil(clients.claim()))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return
  e.respondWith(fetch(e.request).then(r=>{const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy));return r})
    .catch(async()=>(await caches.match(e.request,{ignoreVary:true}))||caches.match('./')))
})
