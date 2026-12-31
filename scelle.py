"""Chiffrement des données : la clé publique suffit pour écrire, le code d'accès est nécessaire pour lire."""
import json,os,base64,gzip,secrets,hashlib
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography.hazmat.primitives import hashes,serialization
R=os.path.dirname(os.path.abspath(__file__))+'/'; A=R+'docs/'
def scelle(clair,sortie):
    pub=serialization.load_der_public_key(base64.b64decode(json.load(open(R+'cle.json'))['publique'])); k=secrets.token_bytes(32); iv=secrets.token_bytes(12)
    b=pub.encrypt(k,padding.OAEP(padding.MGF1(hashes.SHA256()),hashes.SHA256(),None))+iv+AESGCM(k).encrypt(iv,gzip.compress(clair,9,mtime=0),None)
    open(sortie,'wb').write(b); return {'v':hashlib.sha256(clair).hexdigest()[:12],'taille':len(b)}
def version(partie,x):
    p=A+'version.json'; v=json.load(open(p)) if os.path.exists(p) else {}
    v[partie]=x; json.dump(v,open(p,'w')); return v
