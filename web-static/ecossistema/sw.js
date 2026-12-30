
const key='avitta-eco-1798631193604', files=["180.png","192.png","512.png","horizon.webp","index.html","manifest.webmanifest","assets/index-BBMua53v.js","assets/index-C8hWUwcv.css","assets/pdf.worker.min-wgc6bjNh.mjs"].map(x=>new URL(x,self.registration.scope).href)
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files.map(x=>new Request(x,{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('avitta-eco-')&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 const r=e.request
 if(r.method!=='GET'||!r.url.startsWith(self.registration.scope))return
 const url=r.mode==='navigate'?new URL('index.html',self.registration.scope).href:r.url
 if(!files.includes(url)&&url!==self.location.href)return
 e.respondWith((async()=>{
 const c=await caches.open(key)
 try{const res=await fetch(r,{cache:'no-store'})
 if(res.ok&&(!url.endsWith('.js')||res.headers.get('content-type')?.includes('javascript'))){
 if(url===self.location.href)await c.put(url,res.clone())
 return res}
 return await c.match(url)||res
 }catch{return await c.match(url)||Response.error()}
 })())
}