/* Version hors connexion : installation, déverrouillage des données, mises à jour. */
{
const $=i=>document.getElementById(i),CD='veille-donnees',ITER=600000;
const pause=n=>new Promise(r=>setTimeout(r,n));
const seul=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform||'');
if(!seul)document.documentElement.classList.add('nav');

/* Petite base du téléphone : garde la clé dérivée du code, jamais le code */
const idb=(m,f)=>new Promise((ok,ko)=>{const o=indexedDB.open('veille',1);o.onupgradeneeded=()=>o.result.createObjectStore('c');o.onerror=()=>ko(o.error);o.onsuccess=()=>{const t=o.result.transaction('c',m),q=f(t.objectStore('c'));t.oncomplete=()=>{o.result.close();ok(q?.result)};t.onerror=()=>{o.result.close();ko(t.error)}}});
const lit=k=>idb('readonly',s=>s.get(k)).catch(()=>null),met=(k,v)=>idb('readwrite',s=>s.put(v,k)).catch(()=>{});

const meta=async()=>{try{const r=await (await caches.open(CD)).match('data/meta.json');return r?await r.json():null}catch{return null}};
const actif=async()=>{ // le service worker doit servir les données avant de lancer l'app
  if(!('serviceWorker'in navigator))throw Error('Ce navigateur ne permet pas l\'usage hors connexion.');
  await navigator.serviceWorker.register('sw.js',{updateViaCache:'none'});
  await navigator.serviceWorker.ready;
  if(!navigator.serviceWorker.controller)await Promise.race([new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true})),pause(4000)]);
  if(!navigator.serviceWorker.controller&&!sessionStorage.getItem('re')){sessionStorage.setItem('re','1');location.reload();await pause(1e5)}
};

const PARTS=['socle','semaine'],version=()=>fetch('version.json?'+Date.now(),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()});
const telecharge=async(v,parts,f)=>{const tot=parts.reduce((a,p)=>a+v[p].taille,0),o={};let n=0;
  for(const p of parts){const r=await fetch(p+'.bin?'+v[p].v,{cache:'no-store'});if(!r.ok)throw Error('Les données n\'ont pas pu être téléchargées. Vérifiez la connexion.');
    const l=r.body.getReader(),m=[];let t=0;for(;;){const{done,value}=await l.read();if(done)break;m.push(value);t+=value.length;n+=value.length;f(Math.min(1,n/tot))}
    const b=new Uint8Array(t);let i=0;for(const x of m){b.set(x,i);i+=x.length}o[p]=b}
  return o};
const o64=x=>Uint8Array.from(atob(x),c=>c.charCodeAt(0));
/* Le code ouvre la clé privée ; elle reste sur le téléphone sans pouvoir en être extraite */
const cle=async code=>{const c=await fetch('cle.json?'+Date.now(),{cache:'no-store'}).then(r=>r.json()),A={name:'AES-GCM',iv:o64(c.iv)};
  const k=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:o64(c.sel),iterations:ITER},await crypto.subtle.importKey('raw',new TextEncoder().encode(code.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[\s-]+/g,'-')),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['decrypt']);
  return crypto.subtle.importKey('pkcs8',await crypto.subtle.decrypt(A,k,o64(c.privee)),{name:'RSA-OAEP',hash:'SHA-256'},false,['decrypt'])};
/* Fichier : clé du fichier (384, chiffrée), vecteur (12), puis gzip chiffré */
const ouvre=async(b,k)=>{const a=await crypto.subtle.importKey('raw',await crypto.subtle.decrypt({name:'RSA-OAEP'},k,b.subarray(0,384)),'AES-GCM',false,['decrypt']);
  const z=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(384,396)},a,b.subarray(396));
  return new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())};
const range=async(v,o,k)=>{
  const u={};for(const p in o)u[p]=await ouvre(o[p],k);   // tout est vérifié avant la première écriture
  const c=await caches.open(CD),av=await meta(),js=x=>new Response(typeof x==='string'?x:JSON.stringify(x),{headers:{'Content-Type':'application/json'}});
  if(u.socle){const d=u.socle,n=new DataView(d.buffer).getUint32(0),h=JSON.parse(new TextDecoder().decode(d.subarray(4,4+n)));let p=4+n;
    for(const[f,t,ty]of h){await c.put(/(operations|pepites)\.json$/.test(f)?f.replace('data/','socle/'):f,new Response(d.slice(p,p+t),{headers:{'Content-Type':ty}}));p+=t}}
  if(u.semaine)await c.put('socle/semaine.json',js(new TextDecoder().decode(u.semaine)));
  const lj=async f=>(await c.match(f)).json(),s=await lj('socle/semaine.json');
  for(const n of['operations','pepites']){const l=s[n],i=new Set(l.map(x=>x.id)),r=[...l,...(await lj(`socle/${n}.json`)).filter(x=>!i.has(x.id))];if(n==='operations')r.sort((x,y)=>(y.a||'').localeCompare(x.a||'')||(y.k||0)-(x.k||0));await c.put(`data/${n}.json`,js(r))}
  await c.put('data/etat.json',js(s.collecte));reprend(s.etat,av?.maj||'');
  await c.put('data/meta.json',js({socle:v.socle.v,semaine:v.semaine.v,date:v.semaine.date,maj:s.maj}));   // en dernier : marque la fin de l'installation
};
/* Vos notes, suppressions et ajouts : la version la plus récente l'emporte, fiche par fiche */
const reprend=(e,depuis)=>{let o={};try{o=JSON.parse(localStorage.getItem('fabrik')||'{}')}catch{}
  for(const t of['ND','RL','AJ']){const l=new Map((o[t]||[]).map(x=>[x.id,x]));for(const x of e[t]||[]){const y=l.get(x.id),d=x.maj||'';if(d<=depuis&&depuis)continue;if(!y||(y.maj||'')<d)l.set(x.id,x)}o[t]=[...l.values()]}
  localStorage.setItem('fabrik',JSON.stringify(o))};

/* Enregistrement d'un fichier : feuille de partage du téléphone, sinon téléchargement */
window.claude={use:async n=>n!=='downloads'?null:{save:async({filename,data})=>{const b=data instanceof Blob?data:new Blob([data]),f=new File([b],filename,{type:b.type||(/xlsx$/.test(filename)?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':/pdf$/.test(filename)?'application/pdf':/csv$/.test(filename)?'text/csv':'application/octet-stream')});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]}))try{return await navigator.share({files:[f]})}catch(e){if(e.name==='AbortError')throw Object.assign(e,{code:'declined'})}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}}};

const jour=d=>new Date(d+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});
const lance=async()=>{const m=await meta();$('verrou').hidden=true;$('appli').hidden=false;$('hcD').textContent=`Version hors connexion, données du ${jour(m.date)}.`;
  const s=document.createElement('script');s.src='app.js';document.body.append(s);
  navigator.storage?.persist?.().catch(()=>{});nouveau(m,false)};
const nouveau=async(m,dit)=>{const b=$('hcB');if(!navigator.onLine){if(dit)$('hcE').textContent='Pas de connexion.';return}
  try{const v=await version(),parts=PARTS.filter(p=>v[p].v!==m[p]);if(!parts.length){if(dit)$('hcE').textContent='Vous avez la dernière version.';return}
    const mo=parts.reduce((a,p)=>a+v[p].taille,0)/1e6;$('maj').hidden=false;$('majT').textContent=`Nouvelles données du ${jour(v.semaine.date)} (${mo<1?'moins de 1':Math.round(mo)} Mo).`;
    $('majB').onclick=async()=>{const x=$('majB');x.disabled=true;try{const d=await telecharge(v,parts,p=>x.textContent=Math.round(p*100)+' %');const k=await lit('cle');x.textContent='Installation';try{await range(v,d,k)}catch{verrou('Le code a changé. Entrez le nouveau.');return}location.reload()}catch{x.disabled=false;x.textContent='Réessayer'}};
  }catch{if(dit)$('hcE').textContent='La vérification a échoué. Réessayez plus tard.'}};

const verrou=t=>{$('verrou').hidden=false;$('appli').hidden=true;$('vI').hidden=seul;$('vA').hidden=ios;$('vS').hidden=!ios;$('vF').hidden=ios&&!seul;if(/CriOS/.test(navigator.userAgent))$('vN').textContent='Dans Chrome, touchez le bouton Partager à droite de l\'adresse';if(t)$('vE').textContent=t};
let inst=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();inst=e;$('vP').hidden=false});
$('vP').onclick=()=>inst?.prompt();
$('hcB').onclick=async()=>{$('hcE').textContent='Vérification.';nouveau(await meta(),true)};
$('vF').addEventListener('submit',async e=>{e.preventDefault();const b=$('vB'),err=$('vE'),pr=$('vG');err.textContent='';b.disabled=true;pr.hidden=false;
  try{b.textContent='Vérification du code';await pause(30);let k;
    try{k=await cle($('vC').value)}catch(x){throw Error(x.name==='OperationError'?'Ce code n\'est pas le bon.':'Pas de connexion. Réessayez.')}
    const v=await version(),d=await telecharge(v,PARTS,p=>{pr.value=p;b.textContent=`Téléchargement, ${Math.round(p*100)} %`});b.textContent='Installation';await pause(30);
    try{await range(v,d,k)}catch(x){throw x.name==='QuotaExceededError'?Error('Il manque de la place sur le téléphone.'):x}
    await met('cle',k);$('vC').value='';await actif();await lance()
  }catch(x){err.textContent=x.message||'L\'installation a échoué. Réessayez.'}
  b.disabled=false;b.textContent='Ouvrir';pr.hidden=true});
(async()=>{if(ios&&!seul){verrou();return}try{if(typeof DecompressionStream==='undefined'||!crypto.subtle)throw Error('Ce navigateur est trop ancien. Il faut iOS 16.4 ou une version récente de Chrome.');const m=await meta();if(m){await actif();await lance()}else{verrou();await actif()}}catch(x){verrou(x.message)}})();
}
