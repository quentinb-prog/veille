"""Mise à jour de la semaine : python3 semaine.py <dossier>
Le dossier contient les documents de la base de la page, un fichier .jsonl par collection
(operations, pepites, notes, retraits, ajouts), une ligne {"id":…,"data":{…}} par document, et collecte.json {"date":…,"n":…}.
Écrit docs/semaine.bin et docs/version.json. Aucun secret n'est nécessaire."""
import json,os,sys,datetime
from scelle import scelle,version,A
d=sys.argv[1].rstrip('/')+'/'
def B(n):
    p=d+n+'.jsonl'
    if not os.path.exists(p): return []
    return sorted(({**x['data'],'id':x['id']} for x in map(json.loads,filter(str.strip,open(p,encoding='utf-8')))),key=lambda x:x['id'])
C=json.load(open(d+'collecte.json')); et={'ND':B('notes'),'RL':B('retraits'),'AJ':B('ajouts')}; O=B('operations')
if len(O)<14: sys.exit(f'{len(O)} opérations lues, 14 au moins attendues : lecture incomplète, rien n\'est écrit.')
o={'operations':O,'pepites':B('pepites'),'etat':et,'collecte':{'date':C['date'],'n':C.get('n',0)},'maj':max([x.get('maj') or '' for l in et.values() for x in l]+[''])}
v=scelle(json.dumps(o,ensure_ascii=False,separators=(',',':'),sort_keys=True).encode(),A+'semaine.bin'); v['date']=C['date']; version('semaine',v)
print('OK',len(O),'opérations,',len(et['ND']),'notes,',len(et['RL']),'suppressions,',v)
