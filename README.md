# Veille

App personnelle hors connexion. Le dossier `docs` est servi par GitHub Pages.

- Les données (`docs/socle.bin`, `docs/semaine.bin`) sont chiffrées. Elles s'ouvrent avec un code d'accès qui n'est écrit nulle part dans ce dépôt.
- `python3 semaine.py <dossier>` écrit la mise à jour de la semaine, sans secret : la clé publique de `cle.json` suffit.
- `python3 construit.py <dossier du site>` refait l'app quand le site change.
- Besoins : `pip install cryptography pillow`.
