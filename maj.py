#!/usr/bin/env python3
"""Met à jour maisons.json, les données du site.

  python3 maj.py mails FICHIER...   lit des réponses Gmail (get_thread) et ajoute les maisons
  python3 maj.py ids                affiche les annonces à vérifier, par lots de 20 (une ligne par lot)
  python3 maj.py annonces FICHIER...  lit des réponses Imino (getEstatesByIds) : photos, prix, disponibilité
  python3 maj.py manque             affiche les maisons avec trop peu de photos (JSON, une par ligne)
  python3 maj.py photos ID PAGE FICHIER  ajoute les photos de la page de l'agence ; FICHIER contient leurs adresses
                                    (un fichier vide note seulement que la page a été vue)
  python3 maj.py sanscontact        affiche les agences dont il manque le téléphone et l'e-mail (JSON, une par ligne)
  python3 maj.py contact CLE PAGE TEL MAIL  garde le numéro et l'e-mail publiés sur PAGE, une page du site de l'agence
                                    ("" si rien n'est trouvé ; CLE vient de sanscontact)

Le dépôt est public : ce script ne garde ni trajet, ni budget, ni nom de personne.
"""
import datetime as dt, hashlib, json, os, re, subprocess, sys
from zoneinfo import ZoneInfo
from urllib.parse import urlparse, parse_qs
try:
    from bs4 import BeautifulSoup
except ImportError:
    subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "beautifulsoup4"])
    from bs4 import BeautifulSoup

ICI = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ICI, "maisons.json")
GARDE_JOURS, MAX_IDS = 45, 60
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
            d.setdefault("archives", []).append({k: m[k] for k in ("id", "ville", "ins", "prix", "surface", "enligne", "fin") if m.get(k)})
    d["maisons"] = sorted((m for m in d["maisons"] if m["vu"] >= limite), key=lambda m: (m["vu"], m["score"]), reverse=True)
    if "contacts" in d:
        utiles = {cle(m) for m in d["maisons"]}
        d["contacts"] = {k: c for k, c in sorted(d["contacts"].items()) if k in utiles or "." in k}
    d["maj"] = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    json.dump(d, open(DATA, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(d["maisons"]), "maisons, dernier mail", d["mail"])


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


def ids():
    l = [m["id"] for m in charge()["maisons"] if m.get("dispo") != "RETIREE"][:MAX_IDS]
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
NEGATION = re.compile(r"\b(geen|niet|zonder|pas de|sans|no|not|without)\b[^.,;]{0,25}$", re.I)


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


def annonces(fichiers):
    """Les ids demandés sont ceux de la commande ids. Une annonce absente de la réponse est retirée."""
    d, vus = charge(), {}
    for f in fichiers:
        for e in contenu(f)["estates"]:
            vus[e["id"]] = e
    if not vus:
        sys.exit("aucune annonce dans la réponse, rien n'est changé")
    demandes = [m["id"] for m in d["maisons"] if m.get("dispo") != "RETIREE"][:MAX_IDS]
    for m in d["maisons"]:
        e = vus.get(m["id"])
        if e is None:
            if m["id"] in demandes[:20 * len(fichiers)]:
                m["dispo"] = "RETIREE"
                m.setdefault("fin", dt.date.today().isoformat())
            continue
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
    ecrit(d)


def manque():
    limite = (dt.date.today() - dt.timedelta(days=REVOIR_JOURS)).isoformat()
    l = [m for m in charge()["maisons"] if m.get("dispo") != "RETIREE" and m.get("source") and len(m.get("photos", [])) < PEU
         and len(m.get("photosAgence", [])) < PEU and m.get("photosVues", "") <= limite]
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
    elif c == "manque": manque()
    elif c == "photos" and len(sys.argv) == 5: photos_agence(*sys.argv[2:])
    elif c == "sanscontact": sanscontact()
    elif c == "contact" and len(sys.argv) == 6: contact(*sys.argv[2:])
    else: sys.exit(__doc__)
