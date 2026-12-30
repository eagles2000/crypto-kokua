// Crypto Kōkua offline support: pages and lessons work offline; live prices always come from the network.
const CACHE='crypto-kokua-v32';
const SHELL=['./','./index.html','./learn.html','./platforms.html','./markets.html','./tools.html','./news.html','./transparency.html','./services.html','./privacy-checkup.html','./quantum-check.html','./weekly.html','./tide.html','./sleeping-whales.html','./who-pays.html','./exit-planner.html','./top-niches.html','./css/plan.css','./js/plan.js','./js/exit-math.js','./js/qrcode.js','./css/site.css','./js/data.js','./js/site.js','./js/markets.js','./manifest.webmanifest','./icons/icon.svg','./icons/icon-192.png','./icons/icon-512.png','./images/hero-coins.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))));
});
