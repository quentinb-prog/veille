"""Construit l'app à partir du site : python3 construit.py <dossier du site>  → docs/ (sauf semaine.bin, écrit par semaine.py)"""
import json,os,re,shutil,glob,struct,hashlib,sys
from PIL import Image,ImageDraw
from scelle import scelle,version,R,A
S=sys.argv[1].rstrip('/')+'/'
for d in('fonts','vendor','icones'): shutil.rmtree(A+d,ignore_errors=True); os.makedirs(A+d)
# --- page
h=open(S+'index.html').read()
def r(a,b,n=1):
    global h
    assert h.count(a)==n,(h.count(a),a[:80]); h=h.replace(a,b)
h=re.sub(r'<meta name="claude:search"[^>]*>\n?','',h)
r('<meta name="viewport" content="width=device-width,initial-scale=1">','<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="robots" content="noindex,nofollow">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icones/180.png">\n<link rel="icon" href="icones/192.png">\n<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme:light)">\n<meta name="theme-color" content="#0b1b1c" media="(prefers-color-scheme:dark)">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Veille">\n<meta name="apple-mobile-web-app-status-bar-style" content="default">')
IC={'accueil':'M4 11l8-7 8 7v9h-5v-6H9v6H4z','flux':'M4 6h16M4 12h16M4 18h10','pepites':'M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6L12 16.7 6.7 19.6l1.1-6L3.4 9.4l6-.8z','recherche':'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5','tendances':'M4 18l5-6 4 3 7-9M15 6h5v5','base':'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3'}
NOM={'accueil':'Accueil','flux':'Levées','pepites':'Pépites','recherche':'Recherche','tendances':'Tendances','base':'Base'}
nav=re.search(r'<nav aria-label="Vues">.*?</nav>',h)[0]
r(nav,'')
r('<body>','<body>\n'+open(R+'src/verrou.html').read()+'\n<div id="appli" hidden>')
r('<script src="app.js"></script>','<div id="maj" hidden role="status"><span id="majT"></span><button id="majB" class="btn">Télécharger</button></div>\n<p class="wrap hc"><span id="hcD"></span> <button id="hcB" type="button">Vérifier les mises à jour</button> <span id="hcE" role="status"></span><br>Vos notes et suppressions faites ici restent sur ce téléphone.</p>\n<nav aria-label="Vues">'+''.join(f'<a href="#{k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg>{NOM[k]}</a>' for k,d in IC.items())+'</nav>\n</div>\n<script src="mobile.js"></script>')
open(A+'index.html','w').write(h)
# --- code
s=open(S+'app.js').read()
def q(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
q("'https://cdnjs.cloudflare.com/ajax/libs/'+u","'vendor/'+u.split('/').pop()")
q("u('db').then(x=>{if(!x)return loc();","u('db').then(async x=>{if(!x){ET=await fetch('data/etat.json').then(r=>r.json()).catch(()=>null);loc();return place()}")
q("RQ.txt='Résultats trouvés par mots-clés.'","RQ.txt='Résultats trouvés par mots-clés. Le tri par Claude demande la version en ligne.'")
open(A+'app.js','w').write(s)
shutil.copy(R+'src/mobile.js',A); shutil.copy(R+'polices/raleway.woff2',A+'fonts/')
[shutil.copy(p,A+'vendor/') for p in glob.glob(R+'vendor/*')]; shutil.copy(R+'cle.json',A)
# --- icônes
for n,z in((180,.56),(192,.56),(512,.56),('masque',.42)):
    t=512 if n=='masque' else n; g=t*4; im=Image.new('RGB',(g,g),'#004a4b'); k=g*z/26; o=(g-26*k)/2
    pts=[(5,2),(13,2),(22,13),(13,24),(5,24),(14,13)]
    ImageDraw.Draw(im).polygon([(o+(x-.5)*k,o+y*k) for x,y in pts],fill='#d6eb99'); im.resize((t,t),Image.LANCZOS).save(A+f'icones/{n}.png')
json.dump({'name':'Veille Capital Innovation','short_name':'Veille','lang':'fr','id':'./','start_url':'./','scope':'./','display':'standalone','background_color':'#004a4b','theme_color':'#004a4b','icons':[{'src':'icones/192.png','sizes':'192x192','type':'image/png'},{'src':'icones/512.png','sizes':'512x512','type':'image/png'},{'src':'icones/masque.png','sizes':'512x512','type':'image/png','purpose':'maskable'}]},open(A+'manifest.webmanifest','w'),ensure_ascii=False)
# --- socle : fichiers de données du site, sans la base en ligne
F=[('data/'+os.path.basename(p),open(p,'rb').read()) for p in sorted(glob.glob(S+'data/*'))]
ty=lambda n:'image/webp' if n.endswith('webp') else 'application/json'
en=json.dumps([[n,len(b),ty(n)] for n,b in F]).encode()
v=scelle(struct.pack('>I',len(en))+en+b''.join(b for _,b in F),A+'socle.bin'); version('socle',v)
# --- service worker
hors=('index.html','socle.bin','semaine.bin','version.json','cle.json','sw.js','.nojekyll')
co=['./']+sorted(os.path.relpath(p,A) for p in glob.glob(A+'**/*',recursive=True) if os.path.isfile(p) and os.path.basename(p) not in hors)
hv=hashlib.sha256(b''.join(open(A+('index.html' if f=='./' else f),'rb').read() for f in co)+open(R+'src/sw.js','rb').read()).hexdigest()[:10]
open(A+'sw.js','w').write(open(R+'src/sw.js').read().replace('__V__',hv).replace('__F__',json.dumps(co))); open(A+'.nojekyll','w').close()
print('OK socle',v)
