# Radar maison

Petit site de suivi de maisons et d'appartements à vendre. `index.html` affiche `maisons.json`, que `maj.py` met à jour.
Site : https://mehdilab123.github.io/radar-maison/

## Le site

`index.html`, `style.css`, `photos.js`, `assur.js` et `app.js`, sans étape de construction. Pages : liste, carte, suivi, comparaison, marché, assurances, fiche.
Favoris, statuts, notes, crédit et lieu de travail restent dans le navigateur (`localStorage`), jamais dans ce dépôt. Avec un compte (facultatif), ils sont aussi synchronisés dans une base privée.
Après un changement de `style.css`, `photos.js`, `assur.js` ou `app.js`, augmenter le `?v=` dans `index.html`.
Carte : [Leaflet](https://leafletjs.com) 1.9.4 (licence dans `leaflet/`), fonds © OpenStreetMap.

Recherche d'adresse : [Nominatim](https://operations.osmfoundation.org/policies/nominatim/), une requête par appui sur « Chercher », jamais pendant la frappe ni en lot.
`widget-iphone.js` : widget pour l'app Scriptable, il lit `maisons.json`.

Profil d'acheteur (début de `app.js`) : gardé dans le navigateur, et dans le compte s'il y en a un. Droits d'enregistrement selon la situation, budget possible, aides. Les montants (`BAR`) sont à revoir chaque janvier. Sources : notaire.be, be.brussels, wallonie.be, Banque nationale (NBB_2019_27), Vlaams Woningfonds, Mijn VerbouwPremie, SWCS, fonds.brussels.

Calculs faits dans `app.js`, avec leurs règles en commentaire : score d'inondation (le plus mauvais des scores connus), coût par mois (70 % de la consommation du PEB), repère d'offre, « ma note », marché. Ce sont des repères, pas des expertises.

`relief.js` dessine la maison et ses voisins en 3D et calcule le soleil au jardin, avec le Digitaal Hoogtemodel Vlaanderen II (relevé laser de 2013 à 2015, 1 m) et la photo aérienne de Digitaal Vlaanderen.

`terrain.js` lit, depuis le navigateur, les données ouvertes de la Flandre : adresses et cadastre (Digitaal Vlaanderen), zones inondables 2023 (VMM), bruit 2021 (Departement Omgeving). Les scores P et G ainsi lus restent indicatifs, le rapport officiel fait foi. Les frais d'achat suivent les barèmes des notaires de 2026.

Les numéros et e-mails des agences (`contacts` dans `maisons.json`) sont ceux qu'elles publient sur leur propre site.

## Lire vite

Liste : grandes photos ou version compacte (`DENSE`), par paquets de 24 (`montre`). « Pas encore vues » s'appuie sur `vus`, gardé seulement dans le navigateur.
Fiche : `essentiel` donne quatre réponses en haut (coût, budget, points à surveiller, questions), `sommaire` colle les rubriques en haut de l'écran, `blocControle` met d'abord ce qui demande une action et replie ce que l'annonce ne dit pas.
Suivi : `etape` calcule la prochaine chose à faire d'après le statut, la date de visite et le message envoyé.
Comparateur : seules les lignes qui diffèrent sont montrées. « Plus » regroupe le marché, les assurances, le compte, le profil et les réglages.

## Décider

- **Tri rapide** (`#tri`) : un bien à la fois. Garder met en favori, Écarter pose le statut, Plus tard (`tard`) reste sur l'appareil.
- **Budget travaux** (`travaux.js`) : `propose` lit l'annonce, `calcule` applique les prix et les primes de la région. Prix et primes vérifiés le 25 décembre 2026, à revoir chaque janvier. Choix gardés dans `suivi[id].tr`.
- **Avis à plusieurs** : `suivi[id].avis = {uid: {n, t}}`. Chacun n'écrit que le sien, dans le code (`nuage.js`) et dans les règles.
- **Dossier** (`#dossier=id`) : une feuille A4 pour la banque ou le notaire, enregistrée en PDF par le navigateur. Les revenus n'y sont que si on les ajoute.
- **Photos de visite** (`visites.js`) : IndexedDB, réduites à 1600 px, jamais envoyées.

## Biens ajoutés à la main

`ajout.js` lit le lien et le texte collés d'une annonce trouvée ailleurs, dans le navigateur, sans ouvrir la page. Le bien vit dans le suivi privé (`S[id].v.b`), jamais dans `maisons.json`, et rejoint la liste, la carte, la fiche et le comparateur. Son adresse est cherchée une fois sur Nominatim, à l'enregistrement. Sur Android, l'app installée reçoit aussi « Partager » (`share_target` du manifeste).

## Démarches

`demarches.js` contient les documents attendus selon la région et le type de bien, le brouillon d'offre en français et en néerlandais, et l'ordre d'une tournée (six visites au plus, rendez-vous fixés respectés). Durées : OSRM, avec 25 % et 3 minutes de marge. Règles vérifiées le 25 décembre 2026, à revoir avec les primes. Le brouillon d'offre n'est pas un avis juridique. `papier.js` en fait un vrai fichier PDF, sans bibliothèque et sans marque du site.

« La maison du jour », en tête de Tout et de Maisons (jamais d'Appartements), est celle du widget : la mieux notée du dernier mail. « L'appartement du jour », en tête de Tout et d'Appartements, est le mieux noté des nouveaux du jour, ou à défaut un autre chaque jour parmi les 14 mieux notés. Les deux restent là avec des filtres, et se retirent pendant une recherche. L'app s'ouvre sur Tout, sauf si le profil ne cherche que des appartements. Une page rouverte après 10 minutes reprend les annonces si elles ont changé.

« À faire », en tête du suivi, réunit visites, relances, offres, documents et changements de prix.

## Notifications

1. `alertes.js` abonne l'appareil et chiffre l'abonnement et les critères avec la clé publique `COFFRE`.
2. `nuage.js` dépose le texte chiffré dans `alertes/{uid}_{0 à 7}`. La collection est lisible par tous, son contenu non.
3. Quand `maisons.json` change, `.github/workflows/alertes.yml` lance `outils/alertes.py` : comparaison avec la version précédente, déchiffrement, envoi aux services de notification des navigateurs. Le journal ne contient que des nombres.

Le secret `ALERTES_CLE` du dépôt vient de `outils/cles.html`. En changer rend les anciens abonnements illisibles : il faut alors remplacer `VAPID` et `COFFRE` dans `alertes.js`, et chacun réactive ses notifications. Essai : onglet Actions, Alertes, Run workflow.

Chaque soir vers 18 h (19 h en été), le même script lancé avec `--rappels` prévient des visites du lendemain. Les dates sont dans l'abonnement chiffré.

## Les infos du profil

`INFOS` (`app.js`) liste ce dont les calculs ont besoin, du plus utile au moins utile. Ce qui manque est demandé directement sur la fiche, quatre cases à la fois, et le calcul se refait aussitôt. Dans « Mon profil », ces cases passent en haut. Le prix possible est calculé pour les trois régions (`possible`), et le filtre « Dans mon budget » compare chaque bien au plafond de sa région. Sans réponse, le site prend des valeurs courantes et les affiche comme hypothèses.

## Les photos

`photos.js` : pincer, double toucher, molette ou boutons pour zoomer (jusqu'à 6 fois), glisser pour changer, glisser vers le bas pour fermer, miniatures et vue d'ensemble. `grandes` donne les adresses en grand format que le serveur de l'agence publie ; sinon la photo d'origine reste.
Imino ne donne ses premières photos qu'en vignette de 256 px. `nettes` (dans `maisons.json`) relie chaque vignette à la même photo sur le site de l'agence. `maj.py` le remplit pour Century 21 et à chaque page d'agence lue (`manque`, puis `photos`, 5 biens par jour). Pour les agences qui numérotent leurs photos, le site cherche lui-même à l'ouverture de la fiche et retient le résultat dans le navigateur. Si l'agence ne répond pas, la vignette revient. Rien n'est collecté sur le site d'Imino, ses conditions l'interdisent.

## Les assurances

`assur.js` contient les règles, les prix et les sources, sans accès à la page. `faitsA` (`app.js`) traduit une annonce en faits simples, puis `ASSUR` donne :

- `cout` : fourchette par an. Maison : surface × 1 650 à 2 050 €/m² selon les façades, puis 1,2 à 2,2 ‰, plus le contenu. Appartement : contenu seul, le bâtiment est dans les charges. Solde restant dû : montant, durée, âge (+5,8 % par an), tabac (× 1,47). Le supplément pour un score d'inondation C (× 1,2) ou D (× 1,5) sur le haut de la fourchette est un choix du site.
- `risques` et `niveau` : ce qui peut bloquer, à régler ou inconnu. Sert au contrôle rapide, au filtre et au comparateur.
- `couvertures`, `etapes`, `PIEGES`, `lettre` : guide, liste à cocher et demande de devis en français ou en néerlandais.

L'âge, le tabac, la part assurée et le contenu viennent du profil ; les options et les devis sont dans `assur` (clé `credit`). Tout cela est privé. Les cases cochées vont dans le suivi, donc dans la liste commune.
Prix et règles vérifiés le 24 décembre 2026 (`LE`), à revoir chaque janvier.

## Les appartements

`python3 maj.py apparts FICHIER PRIXMAX` lit une recherche Imino d'appartements, écarte les ventes en viager, les biens vendus sous TVA, les doublons et les annonces sans photo, puis garde les 60 mieux notés (un appartement déjà affiché reste jusqu'à la 120e place).
La note sur 100 est calculée par `note_app` : prix au m² face à la médiane des appartements de la recherche dans la même commune (25), PEB (20), gare ou métro (15), jardin, terrasse ou balcon (12), parking (10), taille (10), étage et ascenseur (8), moins les charges au-delà de 150 € par mois et les soucis signalés. Les points de chaque critère sont gardés dans `det`, et le site les affiche quand on appuie sur la note. Pour les maisons, dont la note vient du mail, le site dit seulement si chaque critère est bien, moyen ou faible : publier les points ferait deviner un trajet privé. Sans charges publiées, `ref` donne la médiane au m² des immeubles de même taille. Elle n'est pas comparable au point près à celle des maisons, qui vient du mail.
La taille de l'immeuble (`imm`) vaut « grand » dès 7 étages, 25 logements ou un concierge, « petit » jusqu'à 3 étages ou 10 logements.
Le précompte est estimé avec les centimes 2026 (`CENT_BXL`, `CENT_FL`), à revoir chaque année.
L'étage, l'ascenseur, les charges et le prix d'un parking en supplément sont lus dans le texte de l'agence par des règles simples : à vérifier.

## Compte et liste commune

`nuage.js` (chargé seulement si on ouvre « Mon compte » ou si on est déjà connecté) utilise Firebase, formule gratuite Spark : connexion Google et Cloud Firestore en Belgique (europe-west1).
Chaque personne a un document privé (`users`) et une liste de suivi (`listes`). Une invitation à usage unique, valable 7 jours, fait entrer quelqu'un dans la liste ; le profil, les revenus et le lieu de travail ne sont jamais partagés.
La fusion se fait champ par champ avec l'état de la dernière synchronisation, donc deux personnes peuvent modifier le même bien, même hors ligne.
La clé `apiKey` de `nuage.js` est un identifiant public, pas un secret : l'accès est décidé par `firestore.rules`, à recopier dans la console Firebase après chaque changement.
