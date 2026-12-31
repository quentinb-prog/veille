/* Sert l'app et ses données depuis le téléphone. VERSION change à chaque construction. */
const V='coque-__V__',CD='veille-donnees',F=__F__;
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('coque-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url),b=new URL('./',self.location).pathname;if(r.method!=='GET'||u.origin!==location.origin||/\/(version\.json|cle\.json|socle\.bin|semaine\.bin|sw\.js)$/.test(u.pathname))return;
  const p=u.pathname.slice(b.length);
  if(p.startsWith('data/')){e.respondWith(caches.open(CD).then(c=>c.match(b+p)).then(x=>x||new Response('',{status:404})));return}
  const q=r.mode==='navigate'?b:b+p;
  e.respondWith(caches.open(V).then(c=>c.match(q)).then(x=>x||fetch(r)))});
