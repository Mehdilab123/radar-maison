"""Envoie les notifications quand maisons.json change, et chaque soir le rappel des visites du lendemain (--rappels).
Lancé par GitHub (.github/workflows/alertes.yml), jamais par la page.

Compare l'ancienne et la nouvelle liste, lit les abonnements chiffrés de la base, et prévient chaque appareil
de ce qui correspond à ses critères. Secret attendu : ALERTES_CLE (voir outils/cles.html).
Rien de personnel n'est écrit dans le journal, qui est public : seulement des nombres.
"""
import base64, datetime, json, os, re, struct, subprocess, sys, time, urllib.error, urllib.parse, urllib.request, zoneinfo
from cryptography.hazmat.primitives import hashes, hmac, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

BASE = 'https://firestore.googleapis.com/v1/projects/radar-maison-81873/databases/(default)/documents/alertes'
SITE = 'https://mehdilab123.github.io/radar-maison/'
C = ec.SECP256R1()
# Seuls les services de notification des navigateurs : une adresse inventée ne reçoit rien.
HOTES = ('fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com')
SUFFIXES = ('.push.apple.com', '.notify.windows.com', '.push.services.mozilla.com')

b64 = lambda b: base64.urlsafe_b64encode(b).rstrip(b'=').decode()
oct_ = lambda s: base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))
brut = lambda k: k.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
hkdf = lambda z, sel, info, n: HKDF(hashes.SHA256(), n, sel, info).derive(z)


def cles(s):
    b = oct_(s.strip())
    if len(b) != 64:
        raise ValueError('ALERTES_CLE : 64 octets attendus')
    return tuple(ec.derive_private_key(int.from_bytes(x, 'big'), C) for x in (b[:32], b[32:]))


def descelle(coffre, t):
    b = oct_(t)
    ep, iv, c = b[:65], b[65:77], b[77:]
    z = coffre.exchange(ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(C, ep))
    return json.loads(AESGCM(hkdf(z, ep, b'radar-alertes', 32)).decrypt(iv, c, None))


def chiffre(texte, p256dh, auth, prive=None, sel=None):
    """Contenu d'un envoi, RFC 8291 et 8188 (aes128gcm)."""
    prive, sel = prive or ec.generate_private_key(C), sel or os.urandom(16)
    ua, moi = oct_(p256dh), brut(prive.public_key())
    z = prive.exchange(ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(C, ua))
    ikm = hkdf(z, oct_(auth), b'WebPush: info\0' + ua + moi, 32)
    cle, nonce = hkdf(ikm, sel, b'Content-Encoding: aes128gcm\0', 16), hkdf(ikm, sel, b'Content-Encoding: nonce\0', 12)
    return sel + struct.pack('!IB', 4096, 65) + moi + AESGCM(cle).encrypt(nonce, texte + b'\2', None)


def jeton(vapid, adresse):
    u = urllib.parse.urlsplit(adresse)
    j = lambda o: b64(json.dumps(o, separators=(',', ':')).encode())
    t = j({'typ': 'JWT', 'alg': 'ES256'}) + '.' + j({'aud': f'{u.scheme}://{u.netloc}', 'exp': int(time.time()) + 12 * 3600, 'sub': SITE})
    r, s = decode_dss_signature(vapid.sign(t.encode(), ec.ECDSA(hashes.SHA256())))
    return f'vapid t={t}.{b64(r.to_bytes(32, "big") + s.to_bytes(32, "big"))}, k={b64(brut(vapid.public_key()))}'


def permis(u):
    p = urllib.parse.urlsplit(u)
    h = p.hostname or ''
    return p.scheme == 'https' and p.port in (None, 443) and (h in HOTES or h.endswith(SUFFIXES))


class SansDetour(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a):
        return None


def envoie(vapid, a, msg):
    if not permis(a['e']):
        return 0
    r = urllib.request.Request(a['e'], chiffre(json.dumps(msg, ensure_ascii=False).encode(), a['p'], a['a']), {
        'Authorization': jeton(vapid, a['e']), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', 'TTL': '86400', 'Urgency': 'normal'}, method='POST')
    try:
        with urllib.request.build_opener(SansDetour).open(r, timeout=20) as x:
            return x.status
    except urllib.error.HTTPError as e:
        return e.code
    except OSError:
        return 0


def abonnements():
    suite = ''
    while True:
        with urllib.request.urlopen(f'{BASE}?pageSize=100' + (f'&pageToken={urllib.parse.quote(suite)}' if suite else ''), timeout=30) as x:
            d = json.load(x)
        for o in d.get('documents', []):
            yield o.get('fields', {}).get('c', {}).get('stringValue', '')
        suite = d.get('nextPageToken')
        if not suite:
            return


libre = lambda m: m.get('dispo', 'AVAILABLE') == 'AVAILABLE'
prix = lambda m: m['prix'] + ((m.get('parking') or {}).get('eur') or 0 if (m.get('parking') or {}).get('oblige') else 0)
eur = lambda n: f'{round(n):,}'.replace(',', '\u00a0') + '\u00a0€'


def region(m):
    i = m.get('ins') or ''
    return 'B' if i.startswith('21') else 'W' if i.startswith(('25', '5', '6', '8', '9')) else 'F'


def nouvelles(avant, apres):
    """[genre, bien, ancien prix] : neuf, baisse ou parti."""
    a, r = {m['id']: m for m in avant}, []
    for m in apres:
        v = a.get(m['id'])
        if not v:
            if libre(m):
                r.append(('neuf', m, 0))
        elif libre(m) and m['prix'] < v['prix']:
            r.append(('baisse', m, v['prix']))
        elif libre(v) and not libre(m):
            r.append(('parti', m, 0))
    ici = {m['id'] for m in apres}
    return r + [('parti', m, 0) for m in avant if m['id'] not in ici and libre(m)]


def retient(a, genre, m):
    suivi = m['id'][:8] in a.get('s', [])
    if genre == 'parti':
        return suivi and a.get('suivi', 1)
    if genre == 'baisse' and suivi and a.get('suivi', 1):
        return True
    if not a.get(genre, 1) or m['id'][:8] in a.get('x', []):
        return False
    t, mx = a.get('t'), (a.get('max') or {}).get(region(m))
    return (not t or t == ('appart' if m.get('type') == 'appart' else 'maison')) and (mx is None or prix(m) <= mx) and (m.get('chambres') or 0) >= (a.get('ch') or 0)


def message(l):
    def un(g, m, v):
        q = 'Appartement' if m.get('type') == 'appart' else 'Maison'
        d = ', '.join(filter(None, [eur(m['prix']), f"{m['surface']} m²" if m.get('surface') else '', f"{m['chambres']} ch." if m.get('chambres') else '', f"PEB {m['peb']}" if m.get('peb') else '']))
        return {'neuf': (f"Nouveau : {q.lower()} à {m['ville']}", d), 'baisse': (f"Prix en baisse à {m['ville']}", f"{eur(v)} devient {eur(m['prix'])}"),
                'parti': (f"Plus disponible : {m['ville']}", f"{q} à {eur(m['prix'])}, dans ton suivi")}[g]
    if len(l) == 1:
        t, b = un(*l[0])
        return {'t': t, 'b': b, 'id': l[0][1]['id'] if l[0][0] != 'parti' else '', 'g': 'radar-' + l[0][1]['id'][:8]}
    n = {g: sum(x[0] == g for x in l) for g in ('neuf', 'baisse', 'parti')}
    t = ', '.join(filter(None, [n['neuf'] and f"{n['neuf']} nouveau{'x' if n['neuf'] > 1 else ''}", n['baisse'] and f"{n['baisse']} baisse{'s' if n['baisse'] > 1 else ''} de prix", n['parti'] and f"{n['parti']} parti{'s' if n['parti'] > 1 else ''}"]))
    return {'t': 'Radar maison : ' + t, 'b': '\n'.join(f"{m['ville']}, {eur(m['prix'])}" for _, m, _ in l[:5]) + (f'\net {len(l) - 5} de plus' if len(l) > 5 else ''), 'g': 'radar'}


def rappel(a, demain):
    """Les visites de demain, d'après les critères chiffrés de l'appareil : [date et heure, commune, identifiant]."""
    l = sorted(x for x in a.get('r') or [] if isinstance(x, list) and len(x) == 3 and all(isinstance(y, str) for y in x) and x[0][:10] == demain)
    if not l:
        return None
    if len(l) == 1:
        return {'t': f'Demain à {l[0][0][11:16]} : visite à {l[0][1]}', 'b': 'Questions, documents et mode visite sont prêts dans la fiche.', 'id': l[0][2], 'g': 'visite'}
    return {'t': f'Demain : {len(l)} visites', 'b': '\n'.join(f'{h[11:16]}, {v}' for h, v, _ in l), 'g': 'visite'}


def lis(ref):
    try:
        return json.loads(subprocess.run(['git', 'show', f'{ref}:maisons.json'], capture_output=True, check=True).stdout)['maisons']
    except (subprocess.CalledProcessError, ValueError, KeyError):
        return None


def main():
    if not os.environ.get('ALERTES_CLE'):
        return print('Secret ALERTES_CLE absent : aucun envoi.')
    vapid, coffre = cles(os.environ['ALERTES_CLE'])
    # La clé secrète doit être la jumelle des clés publiques du site, sinon personne ne reçoit rien.
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'alertes.js'), encoding='utf-8') as f:
        site = re.search(r"VAPID='([^']*)',COFFRE='([^']*)'", f.read())
    if not site or list(site.groups()) != [b64(brut(k.public_key())) for k in (vapid, coffre)]:
        sys.exit('ALERTES_CLE ne correspond pas aux clés publiques de alertes.js : aucun envoi.')
    print('Clé secrète et clés du site : elles vont ensemble.')
    essai, rappels, l = '--essai' in sys.argv, '--rappels' in sys.argv, []
    demain = (datetime.datetime.now(zoneinfo.ZoneInfo('Europe/Brussels')) + datetime.timedelta(days=1)).strftime('%Y-%m-%d')
    if not essai and not rappels:
        av = os.environ.get('AVANT', '')
        avant = (lis(av) if av.strip('0') else None) or lis('HEAD~1')
        if avant is None:
            return print('Pas de version précédente à comparer.')
        l = nouvelles(avant, lis('HEAD'))
        if not l:
            return print('Rien de nouveau.')
        # Garde-fou : une liste reconstruite ne doit pas réveiller tout le monde.
        if len(l) > 60:
            return print(f'{len(l)} changements d’un coup : trop pour être vrais, aucun envoi.')
    n = ok = illisibles = 0
    for c in abonnements():
        try:
            a = descelle(coffre, c)
        except Exception:
            illisibles += 1
            continue
        if essai:
            msg = {'t': 'Radar maison', 'b': 'Les alertes arrivent bien sur cet appareil.', 'g': 'essai'}
        elif rappels:
            msg = rappel(a, demain)
        else:
            z = [x for x in l if retient(a, x[0], x[1])]
            msg = z and message(z)
        if not msg:
            continue
        n += 1
        s = envoie(vapid, a, msg)
        ok += s in (200, 201, 202)
        if s not in (200, 201, 202):
            print('Réponse du service de notification :', s)
    print(f'{len(l)} changements, {n} appareils à prévenir, {ok} envois acceptés, {illisibles} abonnements illisibles.')


if __name__ == '__main__':
    main()
