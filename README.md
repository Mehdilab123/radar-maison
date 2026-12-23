# Radar maison

Petit site de suivi de maisons à vendre. `index.html` affiche `maisons.json`, que `maj.py` met à jour.
Site : https://mehdilab123.github.io/radar-maison/

## Le site

`index.html`, `style.css` et `app.js`, sans étape de construction. Pages : liste, carte, suivi, comparaison, fiche.
Favoris, statuts, notes, crédit et lieu de travail restent dans le navigateur (`localStorage`), jamais dans ce dépôt.
Après un changement de `style.css` ou `app.js`, augmenter le `?v=` dans `index.html`.
Carte : [Leaflet](https://leafletjs.com) 1.9.4 (licence dans `leaflet/`), fonds © OpenStreetMap.

Recherche d'adresse : [Nominatim](https://operations.osmfoundation.org/policies/nominatim/), une requête par appui sur « Chercher », jamais pendant la frappe ni en lot.
`widget-iphone.js` : widget pour l'app Scriptable, il lit `maisons.json`.

Profil d'acheteur (début de `app.js`) : gardé dans le navigateur. Droits d'enregistrement selon la situation, budget possible, aides. Les montants (`BAR`) sont à revoir chaque janvier. Sources : notaire.be, be.brussels, wallonie.be, Banque nationale (NBB_2019_27), Vlaams Woningfonds, Mijn VerbouwPremie, SWCS, fonds.brussels.

Calculs faits dans `app.js`, avec leurs règles en commentaire : score d'inondation (le plus mauvais des scores connus), coût par mois (70 % de la consommation du PEB), repère d'offre, « ma note », marché. Ce sont des repères, pas des expertises.

`relief.js` dessine la maison et ses voisins en 3D et calcule le soleil au jardin, avec le Digitaal Hoogtemodel Vlaanderen II (relevé laser de 2013 à 2015, 1 m) et la photo aérienne de Digitaal Vlaanderen.

`terrain.js` lit, depuis le navigateur, les données ouvertes de la Flandre : adresses et cadastre (Digitaal Vlaanderen), zones inondables 2023 (VMM), bruit 2021 (Departement Omgeving). Les scores P et G ainsi lus restent indicatifs, le rapport officiel fait foi. Les frais d'achat suivent les barèmes des notaires de 2026.

Les numéros et e-mails des agences (`contacts` dans `maisons.json`) sont ceux qu'elles publient sur leur propre site.
