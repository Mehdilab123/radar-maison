#!/usr/bin/env python3
"""Met à jour maisons.json, les données du site.

  python3 maj.py mails FICHIER...   lit des réponses Gmail (get_thread) et ajoute les maisons
  python3 maj.py ids                affiche les annonces à vérifier, par lots de 20 (une ligne par lot)
  python3 maj.py annonces FICHIER...  lit des réponses Imino (getEstatesByIds) : photos, prix, disponibilité
  python3 maj.py apparts FICHIER PRIXMAX  lit une recherche Imino d'appartements et garde les mieux notés, jusqu'à PRIXMAX
                                    (à lancer avant ids ; tout le fichier sert à la médiane au m²)
  python3 maj.py manque             affiche les biens avec trop peu de photos, ou une couverture floue (JSON, une par ligne)
  python3 maj.py photos ID PAGE FICHIER  ajoute les photos de la page de l'agence et leur grande couverture ; FICHIER contient leurs adresses, dans l'ordre de la page
                                    (un fichier vide note seulement que la page a été vue)
  python3 maj.py sanscontact        affiche les agences dont il manque le téléphone et l'e-mail (JSON, une par ligne)
  python3 maj.py contact CLE PAGE TEL MAIL  garde le numéro et l'e-mail publiés sur PAGE, une page du site de l'agence
                                    ("" si rien n'est trouvé ; CLE vient de sanscontact)

Le dépôt est public : ce script ne garde ni trajet, ni budget, ni nom de personne.
"""
import base64, datetime as dt, hashlib, json, os, re, subprocess, sys
from zoneinfo import ZoneInfo
from urllib.parse import urlparse, parse_qs
try:
    from bs4 import BeautifulSoup
except ImportError:
    subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "beautifulsoup4"])
    from bs4 import BeautifulSoup

ICI = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ICI, "maisons.json")
GARDE_JOURS, MAX_IDS = 45, 100
PEU, REVOIR_JOURS, MAX_MANQUE = 6, 7, 5  # moins de 6 photos : on regarde chez l'agence, au plus une fois par semaine
UUID = r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
PRIVE = re.compile(r"trajet|plafond|budget|en pointe|\d+ ?min\b|travail|@|\bgiga\b", re.I)
# Mots à ne jamais publier, gardés ici sous forme d'empreintes.
SECRETS = {'65753f7027d7', '310b08b1afd5', '744bea40aeb7', '2034c7197e52'}


def prive(s):
    return bool(PRIVE.search(s)) or any(hashlib.sha256(w.lower().encode()).hexdigest()[:12] in SECRETS for w in re.findall(r"\w+", s))


PRES = ("BUS_STOP", "TRAM_STOP", "METRO_STATION", "TRAIN_STATION", "SUPERMARKET", "BAKERY", "PHARMACY", "SCHOOL", "CHILDCARE", "PARK", "HOSPITAL")
FICHE = ("Chauffage", "Électricité", "RC", "Précompte", "Année", "Vitrage", "Toiture", "Inondation", "Urbanisme", "Disponibilité")


def charge():
    if os.path.exists(DATA):
        return json.load(open(DATA, encoding="utf-8"))
    return {"maj": "", "mail": "", "maisons": []}


def ecrit(d):
    limite = (dt.date.today() - dt.timedelta(days=GARDE_JOURS)).isoformat()
    # Les annonces parties gardent une ligne courte, pour la page « marché ».
    for m in d["maisons"]:
        if m["vu"] < limite and m.get("enligne") and m.get("fin"):
            d.setdefault("archives", []).append({k: m[k] for k in ("id", "type", "ville", "ins", "prix", "surface", "enligne", "fin") if m.get(k)})
    d["maisons"] = sorted((m for m in d["maisons"] if m["vu"] >= limite), key=lambda m: (m["vu"], m["score"]), reverse=True)
    for m in d["maisons"]:
        nettes(m)
    if "contacts" in d:
        utiles = {cle(m) for m in d["maisons"]}
        d["contacts"] = {k: c for k, c in sorted(d["contacts"].items()) if k in utiles or "." in k}
    d["maj"] = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    json.dump(d, open(DATA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(sum(not m.get("type") for m in d["maisons"]), "maisons et", sum(bool(m.get("type")) for m in d["maisons"]), "appartements, dernier mail", d["mail"])


def txt(e):
    return re.sub(r"\s+", " ", e.get_text()).strip() if e else ""


def nombre(s):
    m = re.search(r"\d[\d ]*(?:,\d+)?", s or "")
    return float(m.group().replace(" ", "").replace(",", ".")) if m else None


def entier(s):
    n = nombre(s)
    return int(n) if n is not None else None


def prix(s):
    m = re.search(r"(\d{1,3}(?: \d{3})+|\d{5,}) ?€", s or "")
    return int(m.group(1).replace(" ", "")) if m else None


def lien(h):
    u = urlparse(h)
    if u.netloc == "www.google.com" and u.path == "/url":
        h = parse_qs(u.query).get("q", [""])[0]
    return h if h.startswith("https://") else ""


def public(s):
    """Enlève les bouts de phrase qui parlent du trajet, du budget ou d'une personne."""
    bouts = re.split(r"(?<=[;.])\s+(?=[A-ZÀ-Ý])|,\s+|\s*;\s*", s or "")
    s = ", ".join(b.strip(" .;,") for b in bouts if b.strip(" .;,") and not prive(b))
    return s[:1].upper() + s[1:] if s else ""


def lire_mail(corps, jour):
    soupe, tier, out = BeautifulSoup(corps, "html.parser"), "", []
    for el in soupe.find_all(["div", "td"]):
        s = txt(el)
        if el.name == "div":
            if re.fullmatch(r"tier [sabcd]", s, re.I):
                tier = s[-1].upper()
            elif re.fullmatch(r"à négocier", s, re.I):
                tier = "N"
            continue
        h = el.get("height")
        if h not in ("54", "34") or not re.fullmatch(r"\d{1,3}", s) or not tier:
            continue
        tete = el.find_parent("table").parent.find_parent("table")
        cell = tete.parent
        o = {"tier": tier, "score": int(s), "vu": jour, "fiche": {}}
        zone = cell if h == "54" else tete
        for a in zone.find_all("a", href=True):
            u, n = lien(a["href"]), txt(a).lower()
            m = re.search(r"imino\.be/\w+/publication/(" + UUID + ")", u)
            if m:
                o["id"] = m.group(1)
            elif n == "agence" and "google.com/search" not in u:
                o["agence"] = u
        if "id" not in o:
            continue
        if h == "54":
            d = tete.find("td").find_all("div")
            o["ville"], o["adresse"] = txt(d[0]), txt(d[1]) if len(d) > 1 else ""
            for x in [txt(c) for c in cell.find_all("div", recursive=False)]:
                m = re.search(r"Coût total ([\d ]+)€", x)
                if m:
                    o["total"] = int(m.group(1).replace(" ", ""))
                elif "€/m²" in x:
                    o.setdefault("m2", x)
                elif prix(x) and "prix" not in o:
                    o["prix"] = prix(x)
                elif re.match(r"\+ ?\S", x):
                    o["plus"] = public(x[1:])
                elif re.match(r"[−-] ?\S", x):
                    o["moins"] = public(x[1:])
            for td in cell.find_all("td"):
                k = td.find(True, recursive=False)
                kt = txt(k).lower() if k is not None and k.name == "div" else ""
                reste = [txt(c) for c in td.find_all(True, recursive=False)[1:]]
                if kt == "peb":
                    o["peb"] = txt(td.find("td"))
                elif kt in ("surface", "chambres") and reste:
                    o[kt] = entier(reste[0])
                elif kt == "gare" and reste:
                    o["gare"], o["gareNom"] = nombre(reste[0]), reste[1] if len(reste) > 1 else ""
                elif kt == "terrain" and reste and re.search(r"\d", reste[0]):
                    o["terrain"] = reste[0]
            for tr in cell.find_all("tr"):
                c = tr.find_all("td", recursive=False)
                if len(c) == 2 and not tr.find("table"):
                    k = re.sub(r"^[^A-Za-zÀ-ÿ]+", "", txt(c[0]))
                    if k in FICHE and txt(c[1]) and not prive(txt(c[1])):
                        o["fiche"][k] = txt(c[1])
            for sp in cell.find_all("span"):
                m = re.match(r"(✅|❓|❌)?\s*(Jardin|Parking) ?: ?(.*)", txt(sp))
                if m:
                    o[m.group(2).lower()] = {"ok": m.group(1) == "✅", "t": m.group(3)}
        else:
            td = tete.find_all("td", recursive=True)
            td = next((t for t in td if t.find("a", recursive=True) and "padding-left" in (t.get("style") or "")), None)
            if td is None:
                continue
            d = [txt(c) for c in td.find_all("div", recursive=False)]
            o["ville"], o["prix"] = txt(td.find("a")), prix(d[0])
            m = re.search(r"PEB ([A-G]\+*)", d[0]); o["peb"] = m.group(1) if m else ""
            m = re.search(r"(\d+) ch\.", d[0]); o["chambres"] = int(m.group(1)) if m else None
            for x in d[1:]:
                if x.startswith("Chauffage "):
                    for p in x.split(" · "):
                        m = re.match(r"(Chauffage|Électricité|Précompte) (.+)", p)
                        if m:
                            o["fiche"][m.group(1)] = m.group(2)
                elif x.startswith("Trajet "):
                    m = re.search(r"Gare ([\d,]+) km", x); o["gare"] = nombre(m.group(1)) if m else None
                    for n in ("Jardin", "Parking"):
                        m = re.search(n + r" (✅|❓|❌)([^·]*)", x)
                        if m:
                            o[n.lower()] = {"ok": m.group(1) == "✅", "t": m.group(2).strip() or ("confirmé" if m.group(1) == "✅" else "à vérifier")}
                elif x and not x.startswith("Prix cible") and not re.fullmatch(r"(chercher l.agence|agence|portail)", x, re.I):
                    p = x.split(" − ")
                    if len(p) == 2:
                        o["plus"], o["moins"] = public(p[0].lstrip("+ ")), public(p[1])
                    else:
                        o.setdefault("resume", public(x))
        if o.get("ville") and o.get("prix"):
            out.append({k: v for k, v in o.items() if v not in (None, "")})
    return out


def contenu(f):
    d = json.load(open(f, encoding="utf-8"))
    return d.get("result", d) if isinstance(d, dict) else d


def mails(fichiers):
    d = charge()
    par = {m["id"]: m for m in d["maisons"]}
    lus = []
    for f in fichiers:
        msg = contenu(f)["messages"][0]
        if not re.match(r"Radar maison \d", msg.get("subject", "")):
            print("ignoré :", f); continue
        t = dt.datetime.fromisoformat(msg["date"].replace("Z", "+00:00"))
        lus.append((t.date().isoformat(), msg["htmlBody"]))
    for jour, corps in sorted(lus):
        neuves = lire_mail(corps, jour)
        print(jour, len(neuves), "maison(s)")
        for m in neuves:
            v = par.get(m["id"], {})
            if v and v["vu"] > jour:
                continue
            m["premier"] = min(v.get("premier", jour), jour)
            if v.get("prix") and v["prix"] > m["prix"]:
                m["avant"] = v["prix"]
            par[m["id"]] = {**v, **m}
        d["mail"] = max(d["mail"], jour)
    d["maisons"] = list(par.values())
    ecrit(d)


def averifier(d):
    """Les maisons, puis les appartements que la recherche du jour n'a pas rendus."""
    l = [m for m in d["maisons"] if m.get("dispo") != "RETIREE" and not (m.get("type") and m["vu"] == d.get("app"))]
    return [m["id"] for m in sorted(l, key=lambda m: bool(m.get("type")))][:MAX_IDS]


def ids():
    l = averifier(charge())
    for i in range(0, len(l), 20):
        print(json.dumps(l[i:i + 20]))


CUISINE = {"EQUIPPED": "équipée", "SUPER_EQUIPPED": "très équipée", "HYPER_EQUIPPED": "très équipée", "SEMI_EQUIPPED": "semi-équipée", "NOT_EQUIPPED": "non équipée", "INSTALLED": "installée"}


def equipement(e):
    """Les champs de l'annonce que le mail ne reprend pas, en mots courts."""
    a, p, su, re_ = e.get("amenities") or {}, e.get("rooms") or {}, e.get("surface") or {}, e.get("regulation") or {}
    o = {}
    for k, v in (("sdb", p.get("numberOfBathrooms") or p.get("numberOfWashrooms")), ("wc", p.get("numberOfToilets")), ("etages", e.get("numberOfFloors")),
                 ("facades", e.get("numberOfFrontages")), ("annee", e.get("constructionYear")), ("renove", e.get("renovationYear")),
                 ("terrasse", su.get("terrace")), ("jardin", su.get("garden")), ("front", su.get("plotFront"))):
        if isinstance(v, (int, float)) and v > 0:
            o[k] = round(v, 1) if k == "front" else round(v)
    if CUISINE.get(a.get("kitchenType")):
        o["cuisine"] = CUISINE[a["kitchenType"]]
    for k, v in (("cave", a.get("hasCellar")), ("solaire", a.get("hasSolarPanels")), ("clim", a.get("hasAirConditioning")),
                 ("permis", re_.get("buildingPermit")), ("preemption", re_.get("preemptionRight")), ("protege", re_.get("protectedHeritage"))):
        if v is True:
            o[k] = True
    return o


# Ce que le texte de l'annonce affirme, en néerlandais, français ou anglais. Seul le constat est gardé, jamais le texte de l'agence.
DITS = [
    ("Libre à l'acte", r"vrij bij (de )?akte|beschikbaar bij akte|libre à l.acte|available (at|upon) deed|onmiddellijk (vrij|beschikbaar)|libre immédiatement"),
    ("Louée actuellement", r"momenteel verhuurd|thans verhuurd|is verhuurd|actuellement louée?|currently (rented|let)"),
    ("Toit rénové", r"(vernieuwd|nieuw|gerenoveerd|recent)e? dak\b|dak (werd|is|volledig)? ?(recent )?(vernieuwd|gerenoveerd)|toiture (neuve|rénovée|refaite)|new roof"),
    ("Toit isolé", r"dakisolatie|geïsoleerd dak|dak (is |werd )?geïsoleerd|isolatie (van het |in het )?dak|toiture isolée|toit isolé|roof insulation|insulated roof"),
    ("Façade isolée", r"gevelisolatie|geïsoleerde gevel|spouwmuurisolatie|isolation (de )?(la )?façade|façade isolée"),
    ("Chaudière à condensation", r"condensatieketel|condenserende|chaudière (gaz )?à condensation|condensing boiler"),
    ("Chaudière récente", r"(nieuwe|recente|vernieuwde) (gas|verwarmings|condensatie|cv.?)?-?ketel|chaudière (récente|neuve)|new boiler"),
    ("Pompe à chaleur", r"warmtepomp|pompe à chaleur|heat pump"),
    ("Panneaux solaires", r"zonnepane|zonneboiler|panneaux (solaires|photovoltaïques)|solar panel"),
    ("Borne de recharge", r"laadpaal|laadpunt|borne de recharge|charging (point|station)"),
    ("Citerne d'eau de pluie", r"regenwaterput|regenput|citerne d.eau|rainwater"),
    ("Adoucisseur d'eau", r"waterverzachter|adoucisseur"),
    ("Volets", r"rolluik|\bvolets?\b|roller shutter"),
    ("Alarme", r"alarmsysteem|alarminstallatie|système d.alarme|alarm system"),
    ("Grenier aménageable", r"zolder[^.]{0,60}(in te richten|mogelijkheid|inricht|potentieel|omgevormd|uitbreid)|grenier aménageable|convertible attic"),
    ("Buanderie", r"wasplaats|wasruimte|buanderie|laundry room"),
    ("Bureau", r"\b(thuis)?bureau(ruimte)?\b|home office"),
    ("Véranda", r"\bveranda\b|véranda"),
    ("Accès par l'arrière", r"achterom|toegang (langs|via) (de )?achter|achteruitgang|accès (par |à )l.arrière|rear access"),
    ("Rue calme", r"(rustige|verkeersluwe) (straat|buurt|ligging|woonwijk|omgeving|wijk)|rustig gelegen|rue calme|quartier calme|quiet (street|area|neighbou?rhood)"),
    ("À rafraîchir ou rénover", r"te renoveren|op te frissen|opfrissing|renovatieproject|te moderniseren|renoveren naar|à rénover|à rafraîchir|to renovate|in need of renovation"),
    ("Entièrement rénovée", r"(volledig|totaal|grondig|instapklare?)[^.]{0,15}gerenoveerd|entièrement rénovée|fully renovated"),
    ("Prête à habiter", r"instapklaar|instapklare|prête? à emménager|clé sur porte|move-in ready"),
    ("Vente en ligne ou par enchères", r"\bbiddit\b|openbare verkoop|online (bieding|verkoop|biedingen)|vente publique|enchères"),
]
NEGATION = re.compile(r"\b(geen|niet|zonder|pas de|sans|ni|no|not|without)\b[^.,;]{0,25}$", re.I)


def dits_annonce(e):
    import html
    d = e.get("description") or {}
    t = next((d[k] for k in ("nl", "fr", "en") if d.get(k)), "")
    t = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", t)))
    o = []
    for nom, motif in DITS:
        for x in re.finditer(motif, t, re.I):
            if not NEGATION.search(t[:x.start()][-40:]):
                o.append(nom)
                break
    if "Chaudière à condensation" in o and "Chaudière récente" in o:
        o.remove("Chaudière à condensation")
    if "Entièrement rénovée" in o and "À rafraîchir ou rénover" in o:
        o.remove("Entièrement rénovée")
    return o


def fusionne(m, e):
    """Reporte dans m ce que donne une annonce Imino."""
    m["dispo"] = "RETIREE" if e.get("deleted") else e.get("availability") or "AVAILABLE"
    if m["dispo"] in ("RETIREE", "SOLD"):
        m.setdefault("fin", dt.date.today().isoformat())
    else:
        m.pop("fin", None)
    reg, en = e.get("regulation") or {}, e.get("energy") or {}
    ino = {k: reg[c] for k, c in (("p", "floodPlotScore"), ("g", "floodBuildingScore")) if reg.get(c) in ("A", "B", "C", "D")}
    if ino:
        m["inond"] = ino
    if en.get("kwhPerM2PerYear"):
        m["kwh"] = round(en["kwhPerM2PerYear"])
    eq, dits = equipement(e), dits_annonce(e)
    if eq:
        m["eq"] = eq
    if dits:
        m["dits"] = dits
    if e.get("insCode"):
        m["ins"] = e["insCode"]
    if e.get("providerCode"):
        m["source"] = e["providerCode"]
    if e.get("initialFetchTime"):  # première apparition de l'annonce sur Imino
        t = dt.datetime.fromisoformat(e["initialFetchTime"].replace("Z", "+00:00"))
        m["enligne"] = t.astimezone(ZoneInfo("Europe/Brussels")).date().isoformat()
    pres = {x["type"]: int(x["distance"]) for x in e.get("nearestPlaces") or [] if x.get("type") in PRES and x.get("distance") is not None}
    if pres:  # distance en mètres du lieu le plus proche de chaque type
        m["pres"] = pres
    h = [[dt.datetime.fromisoformat(x["from"].replace("Z", "+00:00")).astimezone(ZoneInfo("Europe/Brussels")).date().isoformat(), int(x["price"])]
         for x in e.get("priceHistory") or [] if x.get("price") and x.get("from")]
    if len(h) > 1:
        m["histo"] = sorted(h, key=lambda x: x[0])
    else:
        m.pop("histo", None)
    p = (e.get("price") or {}).get("amount")
    if p and int(p) != m["prix"]:
        if p < m["prix"]:
            m["avant"] = m["prix"]
        m["prix"] = int(p)
    photos = [x["smallUrl"] for x in e.get("pictures") or [] if str(x.get("smallUrl", "")).startswith("https://")]
    if photos:
        m["photos"] = photos[:30]
    s = e.get("surface") or {}
    if s.get("living"):
        m.setdefault("surface", int(s["living"]))
    l = e.get("location") or {}
    if l.get("latitude") and l.get("longitude"):
        m["lat"], m["lng"] = round(l["latitude"], 4), round(l["longitude"], 4)
    a = e.get("address") or {}
    if not m.get("adresse"):
        m["adresse"] = a.get("fullAddress") or " ".join(str(a[k]) for k in ("street", "number", "locationDisplay") if a.get(k))
    rc = (e.get("price") or {}).get("cadastralIncome")
    if rc and not re.search(r"\d", m["fiche"].get("RC", "")):
        m["fiche"]["RC"] = f"{int(rc)} € (non indexé, donnée Imino)"


def annonces(fichiers):
    """Les ids demandés sont ceux de la commande ids. Une annonce absente de la réponse est retirée."""
    d, vus = charge(), {}
    for f in fichiers:
        for e in contenu(f)["estates"]:
            vus[e["id"]] = e
    if not vus:
        sys.exit("aucune annonce dans la réponse, rien n'est changé")
    demandes = averifier(d)
    for m in d["maisons"]:
        e = vus.get(m["id"])
        if e is None:
            if m["id"] in demandes[:20 * len(fichiers)]:
                m["dispo"] = "RETIREE"
                m.setdefault("fin", dt.date.today().isoformat())
            continue
        fusionne(m, e)
    ecrit(d)

# ---------------------------------------------------------------- Appartements
# Le mail ne parle que des maisons. Les appartements viennent d'une recherche Imino, et leur note est calculée ici (note_app).
ENTRE, SORT = 60, 120  # un appartement entre dans le site s'il est parmi les 60 mieux notés, et y reste jusqu'à la 120e place
MOTIFS = {k: re.compile(v, re.I) for k, v in {
    "exclu": r"en viager|\bviager\b|lijfrente|nue.propriété|naakte eigendom|assistentiewoning|service.?flat|résidence.services|erkende assistentie|studentenk(ot|amer)|kot étudiant|handelsruimte|rez commercial|immeuble de rapport|opbrengst(eigendom|gebouw)",
    "tva": r"(soumis|sujet|onderworpen|onder|sous|régime|regime|stelsel|scheme|subject|\+|21 ?%|6 ?%|excl\.?|hors)[^.]{0,30}(\bbtw\b|\bt\.?v\.?a\b|\bvat\b)|(\bbtw\b|\bt\.?v\.?a\b|\bvat\b)[^.]{0,20}(tarief|regime|stelsel|21 ?%|6 ?%|scheme)",
    "lift": r"\blift\b|\bliften\b|ascenseur|elevator",
    "terrasse": r"\bterras(sen|je)?\b|zonneterras|dakterras|\bterrasses?\b|\bterraces?\b",
    "balcon": r"\bbalkon(s|netje)?\b|\bbalcons?\b|\bbalcon(y|ies)\b",
    "jardin": r"(eigen|privé|private|privatieve|privatief)[^.]{0,20}\btuin(tje)?\b|privétuin|stadstuin|jardin (privatif|privé)|jardinet|private garden|appartement met (een )?(ruime |grote |zonnige )?tuin|avec (un )?jardin",
    "commun": r"(gemeenschappelijke|gedeelde|gezamenlijke) (\w+ )?tuin|jardin (commun|partagé)|(shared|communal|common) garden",
    "garage": r"\bgarages?\b|garagebox|autostaanplaats|(auto|parkeer|staan)plaats(en)?|parkeerplaats|\bparkings?\b|\bbox (fermé|de garage)|emplacement (de |pour )(parking|voiture|stationnement)|carport",
}.items()}
OPTION = re.compile(r"optio|supplément|\ben sus\b|en plus\b|non (compris|inclus)|bijkomend|bovenop|mogelijkheid|possibilité (d.|de)|apart (te|aan|bij)|afzonderlijk (te|aan)|extra (te|aan|kost|€)|additional|te koop voor|à acheter|acqu[ée]r|bij te kopen|aankoop|aan te kopen|à louer|te huur", re.I)
COMPRIS = re.compile(r"(?<!niet )inbegrepen|(?<!non )inclus\b|(?<!non )compris\b|(?<!not )included", re.I)
PRIX_G = re.compile(r"(?<![\d.,])([1-6]?\d[ .,]?\d00)(?:[.,]00)? ?(?:€|eur)|€ ?([1-6]?\d[ .,]?\d00)\b", re.I)
RUE = re.compile(r"en rue|in de straat|op straat|voor de deur|openbare?|public|facile|aisé|vlot|gratis|facilité|fietsen|vélos?\b|bicycle|bike|buurt|quartier|nearby|omgeving|à proximité|bezoekers", re.I)
ETAGES = [(0, r"\b(gelijkvloers|rez.de.(chaussée|jardin)|ground floor)(?! ?:)")] + [(n, r"\b(" + x + ")") for n, x in enumerate((
    r"premier étage|eerste verdiep|first floor", r"(deuxième|second) étage|tweede verdiep|second floor", r"troisième étage|derde verdiep|third floor", r"quatrième étage|vierde verdiep|fourth floor", r"cinquième étage|vijfde verdiep|fifth floor",
    r"sixième étage|zesde verdiep|sixth floor", r"septième étage|zevende verdiep|seventh floor", r"huitième étage|achtste verdiep|eighth floor"), 1)]
ETAGES = [(n, re.compile(x, re.I)) for n, x in ETAGES]
RANG = re.compile(r"\b(\d{1,2}) ?(?:er|e|è|ᵉ|ème|ième|eme|ste|de|st|nd|rd|th) (?:étage|verdiep|floor)", re.I)
TRAVAUX_COP = re.compile(r"travaux (de|en|dans la) copropriété|travaux votés|(gestemde|goedgekeurde) werken|werken (werden |zijn )?(gestemd|goedgekeurd)|building works voted", re.I)
MOIS = r"(?:/ ?(?:maand|mois|month|m\b)|par mois|per maand|per month|mensuel\w*|maandelijks\w*|p/m|p\.m)"
MOT_CH = r"(?:charges?\b|syndic\w*|gemeenschappelijke \w*kosten|gemene kosten|gemeenschappelijke lasten|\blasten\b|common (?:charges|costs)|provisions? (?:pour|de) charges)"
SOMME = r"€? ?(\d{2,3})(?:[.,]\d{1,2})? ?(?:€|eur\w*|,-)?"
CHARGES = [re.compile(p, re.I) for p in (MOT_CH + r"[^.€\d]{0,60}" + SOMME + r"[^.\d]{0,15}" + MOIS, r"(?:mensuel\w*|maandelijks\w*)[^.€\d]{0,30}" + MOT_CH + r"[^.€\d]{0,60}" + SOMME, MOT_CH + r" (?:mensuel\w*|communes mensuelles)[^.€\d]{0,40}" + SOMME, r"\bcharges? ?(?:communes |mensuelles? )?(?::|de|=|±|\+/?-)[^.€\d]{0,12}(\d{2,3}) ?/?€")]


def texte(e, langues=("nl", "fr", "en")):
    import html
    d = e.get("description") or {}
    t = next((d[k] for k in langues if d.get(k)), "")
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " . ", t)))


def dit(motif, t, sauf=None):
    """Le premier passage qui affirme le motif, sans négation juste avant."""
    for x in re.finditer(motif, t):
        if not NEGATION.search(t[:x.start()][-30:]) and not (sauf and sauf.search(t[max(0, x.start() - 45):x.end() + 45])):
            return x
    return None


def etage(e, t):
    n = e.get("floorNumber")
    if isinstance(n, int) and 0 <= n <= 40:
        return n
    # Le premier étage cité à côté du mot appartement, sinon rien : un immeuble a plusieurs étages.
    l = [(x, n) for n, r in ETAGES for x in [r.search(t)] if x] + [(x, int(x.group(1))) for x in RANG.finditer(t)]
    l = [(x.start(), n) for x, n in l if n <= 30 and re.search(r"appart|flat|gelegen|situé|located|bevindt|trouve", t[max(0, x.start() - 90):x.end() + 60], re.I)]
    return min(l)[1] if l else None


def charges(e, t):
    c = (e.get("price") or {}).get("charges")
    if isinstance(c, (int, float)) and 20 <= c <= 900:
        return round(c)
    for r in CHARGES:
        x = r.search(t)
        if x and 20 <= int(x.group(1)) <= 900:
            return int(x.group(1))
    if re.search(r"(geen|zonder) (syndic\w*|gemeenschappelijke \w*kosten|maandelijkse lasten)|(pas de|sans|aucunes?) charges? (communes?|de copropriété)", t, re.I):
        return 0
    return None


NOMBRES = {"deux": 2, "twee": 2, "trois": 3, "drie": 3, "quatre": 4, "vier": 4, "cinq": 5, "vijf": 5, "six": 6, "zes": 6, "sept": 7, "zeven": 7, "huit": 8, "acht": 8, "neuf": 9, "negen": 9, "dix": 10, "tien": 10}
_N = r"(\d{1,3}|" + "|".join(NOMBRES) + ")"
IMMEUBLE = r"(?:immeuble|résidence|copropriété|gebouw|residentie|building|residence|co-?ownership|mede-?eigendom|complex\w*|block|blok|slechts|seulement|only)"
UNITES = re.compile(IMMEUBLE + r"[^.\d]{0,45}?\b" + _N + r" ?(?:appartements?|appartementen|apartments|unités|units|wooneenheden|woonunits|entiteiten|logements|lots|flats)\b", re.I)
NIVEAUX = re.compile(IMMEUBLE + r"[^.\d]{0,25}?\b" + _N + r"[- ]?(?:étages|verdiepingen|niveaux|bouwlagen|floors|stor(?:e?y|ies))\b", re.I)
PETIT = re.compile(r"petite (?:co-?propriété|résidence)|petit immeuble|kleine (?:residentie|mede-?eigendom|building)|kleinschalig|small (?:residence|building|co-?ownership)", re.I)
TOUR = re.compile(r"\bconcierge|conci[eë]rge|huisbewaarder|woontoren|torengebouw|hoogbouw|residential tower|immeuble.tour|tour résidentielle|appartementstoren", re.I)
RC_TEXTE = re.compile(r"(?:kadastraal inkomen|revenu cadastral|cadastral income|\bk\.?i\.?\b|\br\.?c\.?\b)[^.\d€]{0,25}€? ?(\d[ .]?\d{3}|\d{3})(?:,\d\d)? ?(?:€|eur)?", re.I)


def immeuble(e, t, et):
    """La taille de l'immeuble, d'après l'étage, le nombre d'étages, de logements, ou un concierge. Rien si l'annonce n'en dit rien."""
    nb = lambda x: NOMBRES.get(x.group(1).lower()) or (int(x.group(1)) if x.group(1).isdigit() else None) if x else None
    u, h = nb(UNITES.search(t)), nb(NIVEAUX.search(t))
    f = e.get("numberOfFloors")
    # Certaines agences y mettent les niveaux de l'appartement : 1 ou 2 ne prouve rien.
    if isinstance(f, int) and 3 <= f <= 40 and f >= (et or 0): h = f
    if h and (h > 40 or h < (et or 0)): h = None
    if u and not 2 <= u <= 400: u = None
    c = bool(dit(TOUR, t))
    haut = max(h or 0, et or 0)
    taille = "grand" if haut >= 7 or (u or 0) >= 25 or c else "petit" if (u or 99) <= 10 or PETIT.search(t) or (h or 99) <= 3 else "moyen" if haut >= 4 or u else None
    o = {k: v for k, v in (("t", taille), ("e", h), ("n", u), ("c", c or None)) if v}
    return o if taille else None


def appart(e):
    """Ce qui distingue un appartement : étage, ascenseur, extérieur, parking, charges."""
    a, su, t = e.get("amenities") or {}, e.get("surface") or {}, texte(e)
    o = {"etage": etage(e, t), "charges": charges(e, t)}
    o["imm"] = immeuble(e, t, o["etage"])
    lift = re.search(MOTIFS["lift"], t)
    o["lift"] = True if a.get("hasElevator") or dit(MOTIFS["lift"], t) else False if lift or a.get("hasElevator") is False else None
    ter, bal, jar = dit(MOTIFS["terrasse"], t), dit(MOTIFS["balcon"], t), dit(MOTIFS["jardin"], t, MOTIFS["commun"])
    m2t = su.get("terrace")
    if m2t or a.get("hasTerrace") or ter:
        o["terrasse"] = {"ok": True, "t": f"terrasse de {round(m2t)} m²" if m2t and m2t >= 1 else "terrasse"}
    elif bal:
        o["terrasse"] = {"ok": True, "t": "balcon"}
    else:
        o["terrasse"] = {"ok": False, "t": "pas de terrasse" if a.get("hasTerrace") is False else "terrasse ou balcon à demander, l'annonce n'en parle pas"}
    if su.get("garden") or jar:
        o["jardin"] = {"ok": True, "t": f"jardin de {round(su['garden'])} m²" if su.get("garden") else "jardin privatif"}
    else:
        com = re.search(MOTIFS["commun"], t)
        o["jardin"] = {"ok": False, "t": "jardin commun" if com else "pas de jardin privatif annoncé"}
    g = (a.get("numberOfGarages") or 0) + (a.get("numberOfOutdoorParkings") or 0)
    tous = [x for x in re.finditer(MOTIFS["garage"], t) if not RUE.search(t[max(0, x.start() - 40):x.end() + 40])]
    p = [x for x in tous if not NEGATION.search(t[:x.start()][-30:])]
    autour = [t[max(0, x.start() - 90):x.end() + 90] for x in p]
    compris = any(COMPRIS.search(z) for z in autour)
    prix_g = next((int(re.sub(r"\D", "", y.group(1) or y.group(2))) for x in p for y in [PRIX_G.search(t[max(0, x.start() - 30):x.end() + 75])] if y), None)
    if p and not compris and (prix_g or any(OPTION.search(z) for z in autour)):
        oblige = any(re.search(r"obligatoire|verplicht|mandatory", z, re.I) for z in autour)
        o["parking"] = {"ok": False, "t": ("en supplément obligatoire, " if oblige else "en supplément, ") + (f"{prix_g // 1000} {prix_g % 1000:03} €" if prix_g else "prix à demander")}
        if prix_g: o["parking"]["eur"] = prix_g
        if oblige: o["parking"]["oblige"] = True
    elif tous and not p:
        o["parking"] = {"ok": False, "t": "pas de parking"}
    elif g or a.get("hasParking") or p:
        o["parking"] = {"ok": True, "t": "garage" if a.get("numberOfGarages") or any(re.match("garage|box", x.group(), re.I) for x in p) else "place de parking"}
    else:
        o["parking"] = {"ok": False, "t": "pas de parking annoncé" if a.get("hasParking") is False else "parking à demander, l'annonce n'en parle pas"}
    if any("déjà" not in t[max(0, x.start() - 60):x.end() + 60] for x in TRAVAUX_COP.finditer(t)): o["cop"] = True
    return {k: v for k, v in o.items() if v is not None}


# Précompte : centimes additionnels communaux 2026. Bruxelles : brochure PRI/OV 2026 de Bruxelles Fiscalité. Flandre : (commune, province), complété par les fiches du mail.
COEFF_RC = 2.3  # indexation du RC pour 2026
CENT_BXL = {"21001": 3850, "21002": 2440, "21003": 3690, "21004": 3457, "21005": 3475, "21006": 3990, "21007": 3990, "21008": 3880, "21009": 3450, "21010": 3990,
            "21011": 3890, "21012": 3890, "21013": 3450, "21014": 4090, "21015": 4191, "21016": 3400, "21017": 3390, "21018": 3175, "21019": 2700}
CENT_FL = {"41002": (944, 148.47), "41048": (940, 148.47), "41082": (755.67, 148.47), "23027": (920, 171.75), "23025": (800, 171.75)}


def multiplicateurs(maisons):
    """Ce que coûte 1 € de RC non indexé par an, par commune."""
    fl = dict(CENT_FL)
    for m in maisons:
        x = re.search(r"centimes [^\d]+?([\d ]+(?:,\d+)?) \+ prov\. (\d+(?:,\d+)?)", (m.get("fiche") or {}).get("Précompte", ""))
        if x and m.get("ins") and not m.get("type"):
            fl[m["ins"]] = tuple(float(v.replace(" ", "").replace(",", ".")) for v in x.groups())
    return {**{k: COEFF_RC * .0125 * (1 + 9.89 + c / 100) for k, c in CENT_BXL.items()}, **{k: COEFF_RC * .0397 * (1 + (c + p) / 100) for k, (c, p) in fl.items()}}


def note_app(m, ecart, ref):
    """Note sur 100 : prix au m² 25, PEB 20, transports 15, extérieur 12, parking 10, taille 10, accès 8, moins les charges au-delà de 150 € par mois et les soucis.
    Le dernier résultat donne les points de chaque critère, que le site affiche quand on appuie sur la note."""
    n, plus, moins, det = 0, [], [], {}

    def pt(k, v):
        det[k] = det.get(k, 0) + v
        return v

    pts = 8 if ecart is None else max(0, min(25, 10 - ecart * 50))
    n += pt("m2", pts)
    if ecart is not None and ecart <= -.1: plus.append(f"{round(-ecart * 100)} % sous le prix médian au m² de la commune")
    if ecart is not None and ecart >= .1: moins.append(f"{round(ecart * 100)} % au-dessus du prix médian au m² de la commune")
    n += pt("peb", {"A": 20, "B": 16, "C": 12, "D": 6}.get(m["peb"][:1], 0))
    if m["peb"][:1] in "AB": plus.append("PEB " + m["peb"])
    if m["peb"][:1] == "D": moins.append("PEB D")
    pr = m.get("pres", {})
    tr, me = pr.get("TRAIN_STATION", 99999), min(pr.get("METRO_STATION", 99999), pr.get("TRAM_STOP", 99999) + 300)
    n += pt("gare", max(15 if tr <= 600 else 12 if tr <= 1200 else 8 if tr <= 2000 else 4 if tr <= 3500 else 0, 13 if me <= 400 else 10 if me <= 800 else 0))
    if tr <= 1000: plus.append(f"gare à {max(50, round(tr / 50) * 50)} m")
    elif pr.get("METRO_STATION", 9999) <= 600: plus.append(f"métro à {max(50, round(pr['METRO_STATION'] / 50) * 50)} m")
    j, x, g = m["jardin"], m["terrasse"], m["parking"]
    n += pt("ext", 12 if j["ok"] else 10 if x["ok"] and x["t"] != "balcon" else 7 if x["ok"] else 0 if x["t"].startswith("pas de") else 3)
    if j["ok"]: plus.append(j["t"])
    if x["ok"]: plus.append(x["t"])
    if not j["ok"] and x["t"].startswith("pas de"): moins.append("ni terrasse ni balcon annoncé")
    n += pt("park", 10 if g["ok"] else 5 if "supplément" in g["t"] else 0 if g["t"].startswith("pas de") else 2)
    if g["ok"]: plus.append(g["t"])
    elif "supplément" in g["t"]: moins.append("parking " + g["t"].replace(", ", " (", 1) + ")")
    elif g["t"].startswith("pas de"): moins.append(g["t"])
    s, c = m.get("surface") or 0, m.get("chambres") or 0
    n += pt("taille", (5 if s >= 110 else 4 if s >= 95 else 2) + (5 if c >= 3 else 3))
    et, li = m.get("etage"), m.get("lift")
    n += pt("acces", 8 if li or et == 0 else 6 if et == 1 else 4 if et == 2 or et is None else 1)
    if li and (et or 0) > 1: plus.append("ascenseur")
    if li is False and (et or 0) > 2: moins.append(f"{et}e étage sans ascenseur")
    ch = m.get("charges")
    if ch == 0: plus.append("pas de charges communes selon l'annonce")
    # Sans charges publiées, on prend la médiane au m² des immeubles de même taille.
    t = (m.get("imm") or {}).get("t")
    est = ch if ch is not None else (ref.get(t or "autre") or 0) * (s or 100)
    n += pt("charges", -max(0, min(12, (est - 150) / 20)))
    if t == "grand":
        g = m["imm"]
        moins.append("grand immeuble" + (f" de {g['e']} étages" if g.get("e") else f" de {g['n']} logements" if g.get("n") else "") + ("" if ch is not None else f", charges estimées à {round(est / 10) * 10} € par mois"))
    if t == "petit": plus.append("petit immeuble")
    if ch and ch >= 200: moins.append(f"charges de {ch} € par mois")
    if m.get("rcx", 0) >= 1500: moins.append(f"RC élevé ({m['rcx']} €)")
    d = m.get("dits", [])
    if "Louée actuellement" in d: n += pt("louee", -6); moins.append("loué actuellement")
    if "À rafraîchir ou rénover" in d: n += pt("renover", -5); moins.append("à rafraîchir ou rénover")
    if m.get("cop"): n += pt("cop", -6); moins.append("travaux de copropriété cités dans l'annonce, montant à vérifier")
    i = max(m.get("inond", {}).values(), default="A")
    if i in "CD": n += pt("inond", -10 if i == "D" else -5); moins.append(f"score d'inondation {i}")
    note = max(0, min(100, round(n)))
    # Points arrondis, avec le prix au m² ajusté pour que la somme donne exactement la note.
    det = {k: round(v) for k, v in det.items()}
    det["m2"] += note - sum(det.values())
    if ch is None and est > 150: det["est"] = round(est / 10) * 10
    return note, plus, moins, det


def apparts(fichier, prixmax):
    import statistics
    d, jour = charge(), dt.date.today().isoformat()
    es = [e for e in contenu(fichier).get("estates", []) if e.get("estateType") == "APARTMENT" and (e.get("price") or {}).get("amount") and (e.get("surface") or {}).get("living") and not e.get("deleted")]
    if len(es) < 20:
        sys.exit("réponse trop courte, rien n'est changé")
    m2, compte, cand, vus = {}, {}, [], set()
    fr = lambda x: f"{round(x):,}".replace(",", " ")
    mult = multiplicateurs(d["maisons"])
    # Charges médianes au m², par taille d'immeuble, sur toutes les annonces qui les publient
    ch_m2, deja = {}, set()
    for e in es:
        a, c = appart(e), (e.get("insCode"), e["price"]["amount"], round(e["surface"]["living"]))
        if a.get("charges") and c not in deja:
            ch_m2.setdefault((a.get("imm") or {}).get("t", "autre"), []).append(a["charges"] / e["surface"]["living"])
        deja.add(c)
    d["ref"] = ref = {k: round(statistics.median(l), 2) for k, l in ch_m2.items() if len(l) >= 10}
    par = {m["id"]: m for m in d["maisons"]}
    es.sort(key=lambda e: (e["id"] not in par, -len(e.get("pictures") or [])))  # entre deux annonces du même bien : celle déjà connue, puis la mieux illustrée
    for e in es:
        m2.setdefault(e.get("insCode"), []).append(e["price"]["amount"] / e["surface"]["living"])
    for e in es:
        p, s, ch, peb, t = e["price"], e["surface"]["living"], (e.get("rooms") or {}).get("numberOfBedrooms"), (e.get("energy") or {}).get("level", ""), " ".join(texte(e, (k,)) for k in ("nl", "fr", "en"))
        a = e.get("address") or {}
        rue = " ".join(str(a[k]) for k in ("street", "number") if a.get(k))
        jumeau = (e.get("insCode"), int(p["amount"]), round(s))
        non = ("prix" if p["amount"] > prixmax else "indisponible" if e.get("availability") != "AVAILABLE" else "vente particulière" if re.search(MOTIFS["exclu"], t) else "TVA" if p.get("subjectToVat") or p.get("excludingVat") or dit(MOTIFS["tva"], t) else
               "sans position" if not e.get("location") else "surface douteuse" if p["amount"] / s < 700 or s > 400 else "doublon" if (e.get("duplicates") or {}).get("duplicated") or jumeau in vus else "sans photo" if not e.get("pictures") else "")
        if non:
            compte[non] = compte.get(non, 0) + 1
            continue
        vus.add(jumeau)
        v = par.get(e["id"], {})
        m = {**v, "id": e["id"], "type": "appart", "vu": jour, "premier": v.get("premier", jour), "fiche": {}, "ville": ville(e), "prix": v.get("prix", int(p["amount"])), "peb": peb, "surface": round(s)}
        if ch: m["chambres"] = ch
        fusionne(m, e)
        for k in ("etage", "lift", "charges", "terrasse", "jardin", "parking", "cop", "imm", "rcx"): m.pop(k, None)
        m.update(appart(e))
        m["adresse"] = re.sub(r"\s+", " ", f"{rue}, {a['postalCode']} {m['ville'] if (a.get('city') or 'X').isupper() else a['city']}" if rue and a.get("postalCode") else re.sub(r"^Adres: |\s*réf : .*|\s*\(\d{4}\)$", "", m.get("adresse", ""))).replace(" ,", ",").strip()
        m["adresse"] = re.sub(r"(\d{4} .*) \(\d{4}\)$", r"\1", m["adresse"])
        if m.get("pres", {}).get("TRAIN_STATION"): m["gare"] = round(m["pres"]["TRAIN_STATION"] / 1000, 1)
        en, f = e.get("energy") or {}, m["fiche"]
        x = RC_TEXTE.search(t)
        rc, src = (p["cadastralIncome"], "donnée Imino") if p.get("cadastralIncome") else (int(re.sub(r"\D", "", x.group(1))), "selon l'annonce") if x else (None, "")
        if not rc or not 150 <= rc <= 6000: rc = None
        if rc: m["rcx"] = round(rc)
        k = mult.get(e.get("insCode"))
        if k: f["Précompte"] = f"~{fr(rc * k)} €/an (RC {fr(rc)} € × {k:.2f} à {COMMUNES.get(e.get('insCode'), '')}, avant réductions)".replace(".", ",") if rc else f"≈ RC × {k:.2f} par an à {COMMUNES.get(e.get('insCode'), '')}".replace(".", ",")
        chauf = {"GAS": "Gaz", "ELECTRIC": "Électrique", "ELECTRICITY": "Électrique", "FUEL_OIL": "Mazout", "OIL": "Mazout", "HEAT_PUMP": "Pompe à chaleur", "PELLET": "Pellets", "DISTRICT_HEATING": "Réseau de chaleur"}.get(en.get("heatingSource"))
        for k, x in (("Chauffage", chauf), ("Électricité", {True: "Conforme selon l'annonce", False: "Non conforme selon l'annonce"}.get(en.get("hasElectricalInstallationCertificate"))),
                     ("RC", f"{int(rc)} € (non indexé, {src})" if rc else None), ("Année", str(e["constructionYear"]) if e.get("constructionYear") else None),
                     ("Vitrage", {"DOUBLE": "Double vitrage", "TRIPLE": "Triple vitrage", "SINGLE": "Simple vitrage"}.get(en.get("glazing"))), ("Charges", f"{m['charges']} € par mois selon l'annonce" if m.get("charges") else None)):
            if x: f[k] = x
        l = m2[e.get("insCode")]
        med = statistics.median(l) if len(l) >= 8 else None
        eu = m["prix"] / m["surface"]
        ecart = eu / med - 1 if med else None
        m.pop("m2", None)
        if med:
            m["m2"] = f"{fr(eu)} €/m² médiane {fr(med)} € sur {len(l)} appartements semblables de la commune ({ecart * 100:+.1f} %)".replace(".", ",")
        m["score"], plus, moins, m["det"] = note_app(m, ecart, ref)
        m["tier"] = "S" if m["score"] >= 80 else "A" if m["score"] >= 70 else "B" if m["score"] >= 60 else "C" if m["score"] >= 50 else "D"
        m["plus"], m["moins"] = maj1(", ".join(plus)), maj1(", ".join(moins))
        cand.append({k: x for k, x in m.items() if x not in (None, "")})
    cand.sort(key=lambda m: (-m["score"], m["prix"]))
    garde = [m for i, m in enumerate(cand) if i < ENTRE or (i < SORT and m["id"] in par)]
    ici = {m["id"] for m in cand}
    sortis = {m["id"] for m in d["maisons"] if m.get("type") and m["id"] in ici} - {m["id"] for m in garde}
    neufs = sum(m["id"] not in par for m in garde)
    for m in garde: par[m["id"]] = m
    d["maisons"], d["app"] = [m for i, m in par.items() if i not in sortis], jour
    print(len(es), "lus,", len(cand), "retenus,", len(garde), "sur le site, dont", neufs, "nouveaux. Écartés :", compte)
    ecrit(d)


maj1 = lambda s: s[:1].upper() + s[1:]


COMMUNES = {
    "21001": "Anderlecht", "21002": "Auderghem", "21003": "Berchem-Sainte-Agathe", "21004": "Bruxelles", "21005": "Etterbeek", "21006": "Evere", "21007": "Forest", "21008": "Ganshoren",
    "21009": "Ixelles", "21010": "Jette", "21011": "Koekelberg", "21012": "Molenbeek-Saint-Jean", "21013": "Saint-Gilles", "21014": "Saint-Josse-ten-Noode", "21015": "Schaerbeek", "21016": "Uccle",
    "21017": "Watermael-Boitsfort", "21018": "Woluwe-Saint-Lambert", "21019": "Woluwe-Saint-Pierre", "23002": "Asse", "23003": "Beersel", "23016": "Dilbeek", "23023": "Galmaarden", "23024": "Gooik",
    "23025": "Grimbergen", "23027": "Halle", "23039": "Kapelle-op-den-Bos", "23044": "Liedekerke", "23045": "Londerzeel", "23047": "Machelen", "23050": "Meise", "23052": "Merchtem", "23060": "Opwijk",
    "23077": "Sint-Pieters-Leeuw", "23081": "Steenokkerzeel", "23086": "Ternat", "23088": "Vilvoorde", "23094": "Zaventem", "23097": "Roosdaal", "23098": "Drogenbos", "23100": "Linkebeek",
    "23101": "Sint-Genesius-Rode", "23102": "Wemmel", "23104": "Lennik", "23105": "Affligem", "25015": "Braine-le-Château", "25105": "Tubize", "41002": "Aalst", "41011": "Denderleeuw", "41024": "Haaltert",
    "41034": "Lede", "41048": "Ninove", "41082": "Erpe-Mere", "42004": "Buggenhout", "42006": "Dendermonde", "42011": "Lebbeke", "51067": "Enghien"}


def ville(e):
    a = e.get("address") or {}
    q = {"1020": "Laeken", "1120": "Neder-Over-Heembeek", "1130": "Haren"}.get(str(a.get("postalCode") or "")[:4]) if e.get("insCode") == "21004" else None
    v = COMMUNES.get(e.get("insCode")) or (a.get("city") or re.sub(r"^\d{4} ", "", str(a.get("locationDisplay") or "")) or "Appartement").title()
    return f"{v} ({q})" if q else v


def vignettes(m):
    """Les premières photos viennent d'Imino, en petit (256 px de haut) ; les suivantes, de l'agence."""
    l = m.get("photos", [])
    n = next((i for i, u in enumerate(l) if "media.imino.be" not in u), len(l))
    return l[:n], l[n:]


def court(u):
    return u.split("/")[-1].split(".")[0]


def nettes(m):
    """m["nettes"] : vignette Imino -> même photo en grand chez l'agence. Century 21 numérote ses photos : -0, -1, -2…"""
    tete, reste = vignettes(m)
    n = {k: v for k, v in m.get("nettes", {}).items() if k in map(court, tete)}
    if tete and reste and reste[0].startswith("https://images.century21.be/"):
        try:
            j = json.loads(base64.b64decode(reste[0].split("/")[-1].split("?")[0] + "=="))
            x = re.fullmatch(r"(.*-)(\d+)(\.\w+)", j["key"])
            if x and int(x[2]) == len(tete):
                for i, u in enumerate(tete):
                    n.setdefault(court(u), "https://images.century21.be/" + base64.b64encode(json.dumps({**j, "key": f"{x[1]}{i}{x[3]}"}, separators=(",", ":")).encode()).decode())
        except (ValueError, KeyError):
            pass
    if n: m["nettes"] = n
    else: m.pop("nettes", None)


def nom_photo(u):
    x = re.search(r"([^/?]+)\.(?:jpe?g|png|webp|avif)", u, re.I)
    return re.sub(r"_\d{3,4}$", "", x[1]) if x else u


def couvertures(m, l):
    """Sur la page de l'agence, les photos juste avant la première déjà connue sont celles des vignettes."""
    tete, reste = vignettes(m)
    connues = {nom_photo(u) for u in reste}
    k = next((i for i, u in enumerate(l) if nom_photo(u) in connues), 0)
    vues, avant = set(), []
    for u in l[:k]:
        if nom_photo(u) not in vues and base(u) == base(l[k]):
            vues.add(nom_photo(u)); avant.append(u)
    if (m.get("source") or "").startswith("era.") and avant:  # ERA répète sa première photo
        avant = [avant[-1]] * len(tete)
    if tete and len(avant) >= len(tete):
        m["nettes"] = dict(zip(map(court, tete), avant[-len(tete):]))


def manque():
    limite = (dt.date.today() - dt.timedelta(days=REVOIR_JOURS)).isoformat()
    l = [m for m in charge()["maisons"] if m.get("dispo") != "RETIREE" and m.get("source") and len(m.get("photos", [])) < PEU
         and len(m.get("photosAgence", [])) < PEU and m.get("photosVues", "") <= limite]
    # Puis les biens dont la couverture n'existe qu'en vignette, les mieux notés d'abord
    l += sorted((m for m in charge()["maisons"] if m.get("dispo") == "AVAILABLE" and m.get("source") and len(vignettes(m)[0]) > len(m.get("nettes", {}))
                 and vignettes(m)[1] and m.get("photosVues", "") <= limite and m["id"] not in {x["id"] for x in l}), key=lambda m: (not m.get("agence"), -m["score"]))
    for m in l[:MAX_MANQUE]:
        print(json.dumps({"id": m["id"], "site": m["source"], "page": m.get("agence", ""), "adresse": m.get("adresse", ""), "ville": m["ville"],
                          "prix": m["prix"], "surface": m.get("surface"), "chambres": m.get("chambres")}, ensure_ascii=False))


def base(u):
    return ".".join((urlparse(u).hostname or "").split(".")[-2:])


def photos_agence(id_, page, fichier):
    """N'accepte que des images servies par le site de l'agence, ou par un hôte de photos déjà utilisé."""
    d = charge()
    m = next((x for x in d["maisons"] if x["id"] == id_), None)
    if m is None or not page.startswith("https://"):
        sys.exit("maison inconnue ou page qui n'est pas en https")
    if m.get("source") and base("https://" + m["source"]) != base(page):
        sys.exit(f"cette page n'est pas sur {m['source']}")
    hotes = {base(u) for x in d["maisons"] for u in x.get("photos", [])} | {base(page)}
    l = []
    for u in re.findall(r"https://[^\s\"'<>()\\]+", open(fichier, encoding="utf-8").read()):
        if u not in l and base(u) in hotes and re.search(r"\.(jpe?g|png|webp|avif)(\?|$)", u, re.I) and not re.search(r"logo|favicon|icon|avatar", u, re.I):
            l.append(u)
    m["photosVues"] = dt.date.today().isoformat()
    m.setdefault("agence", page)
    couvertures(m, l)
    if len(l) > len(m.get("photos", [])):
        m["photosAgence"] = l[:30]
    print(m["ville"], len(l), "photo(s) chez l'agence,", len(m.get("photos", [])), "sur Imino")
    ecrit(d)


RESEAUX = re.compile(r"^(era|century21|weinvest|dewaele)\.")  # un même site, plusieurs bureaux : le contact dépend de la maison


def cle(m):
    s = m.get("source") or ""
    return m["id"] if not s or RESEAUX.match(s) else s


def sanscontact():
    limite = (dt.date.today() - dt.timedelta(days=REVOIR_JOURS)).isoformat()
    d, faits = charge(), set()
    for m in d["maisons"]:
        k, c = cle(m), d.get("contacts", {}).get(cle(m), {})
        if m.get("dispo") == "RETIREE" or not m.get("source") or k in faits or (c.get("tel") and c.get("mail")) or c.get("vu", "") > limite:
            continue
        faits.add(k)
        if len(faits) <= MAX_MANQUE:
            print(json.dumps({"cle": k, "site": m["source"], "page": m.get("agence", ""), "ville": m["ville"]}, ensure_ascii=False))


def contact(k, page, tel, mail):
    """Un numéro belge et une adresse e-mail, rien d'autre : ni nom, ni texte libre."""
    d = charge()
    m = next((x for x in d["maisons"] if cle(x) == k and x.get("source")), None)
    if m is None or not page.startswith("https://") or base(page) != base("https://" + m["source"]):
        sys.exit("clé inconnue, ou page qui n'est pas sur le site de l'agence")
    n = re.sub(r"\D", "", re.sub(r"^\s*(\+|00)32\s*(\(0\))?", "0", tel))
    if tel and not re.fullmatch(r"0[1-9]\d{7,8}", n):
        sys.exit("ce n'est pas un numéro belge")
    if mail and not re.fullmatch(r"[\w.+-]{1,40}@[a-z0-9-]+(\.[a-z0-9-]+)+", mail, re.I):
        sys.exit("ce n'est pas une adresse e-mail")
    if len(n) == 10: n = f"{n[:4]} {n[4:6]} {n[6:8]} {n[8:]}"
    elif n: n = f"{n[:2]} {n[2:5]} {n[5:7]} {n[7:]}" if n[1] in "2349" else f"{n[:3]} {n[3:5]} {n[5:7]} {n[7:]}"
    c = d.setdefault("contacts", {}).setdefault(k, {})
    c.update({x: y for x, y in (("tel", n), ("mail", mail.lower())) if y})
    c["vu"] = dt.date.today().isoformat()
    print(k, c)
    ecrit(d)


if __name__ == "__main__":
    c = sys.argv[1] if len(sys.argv) > 1 else ""
    if c == "mails": mails(sys.argv[2:])
    elif c == "ids": ids()
    elif c == "annonces": annonces(sys.argv[2:])
    elif c == "apparts" and len(sys.argv) == 4: apparts(sys.argv[2], int(sys.argv[3]))
    elif c == "manque": manque()
    elif c == "photos" and len(sys.argv) == 5: photos_agence(*sys.argv[2:])
    elif c == "sanscontact": sanscontact()
    elif c == "contact" and len(sys.argv) == 6: contact(*sys.argv[2:])
    else: sys.exit(__doc__)
