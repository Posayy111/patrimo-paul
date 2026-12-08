"""Test navigateur (Playwright + Chromium) : restaure une sauvegarde, parcourt les écrans, vérifie les exports.

    python tests/navigateur.py [sauvegarde.json]

Sans argument, prend la sauvegarde la plus récente de donnees/. Les captures vont dans donnees/captures/
(ignoré par git : elles montrent tes chiffres). N'écris ici aucun chiffre ni nom tiré de ton plan : le dépôt est public.
"""
import functools, glob, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAUVEGARDE = sys.argv[1] if len(sys.argv) > 1 else max(glob.glob(os.path.join(RACINE, 'donnees', '*.json')), key=os.path.getmtime)
CAPTURES = os.path.join(RACINE, 'donnees', 'captures'); os.makedirs(CAPTURES, exist_ok=True)

# Serveur local sur un port libre, le temps du test
class Silencieux(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
sys.stdout.reconfigure(encoding='utf-8')
serveur = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Silencieux, directory=RACINE))
threading.Thread(target=serveur.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{serveur.server_port}/'

resultats = []
def check(nom, ok):
    resultats.append(ok); print(('OK     ' if ok else 'ÉCHEC  ') + nom)

def ouvrir(navigateur, **opts):
    ctx = navigateur.new_context(viewport={'width': 390, 'height': 844}, **opts); page = ctx.new_page(); erreurs = []
    page.on('console', lambda m: erreurs.append(m.text) if m.type == 'error' and 'fonts.g' not in m.text else None)
    page.on('pageerror', lambda e: erreurs.append(str(e)))
    page.goto(URL); page.wait_for_selector('#restore-file', state='attached')
    page.set_input_files('#restore-file', SAUVEGARDE); page.wait_for_function('S.plan && S.rows.length > 0'); page.wait_for_timeout(300)
    return ctx, page, erreurs

def ecran(page, js):
    page.evaluate(js + '; render()'); page.wait_for_timeout(80)
    return page.inner_text('body')

with sync_playwright() as pw:
    nav = pw.chromium.launch()
    ctx, page, erreurs = ouvrir(nav)

    # Mise à jour du plan : appliquée une fois, puis plus rien au rechargement
    plan = page.evaluate('S.plan')
    check('repère de mise à jour bitcoin posé', 'bitcoin-2026-12' in plan.get('majs', []))
    check('aucune part crypto à partir de décembre 2026', all(n == 0 for n in page.evaluate("S.plan.phases.filter(p => p.debut >= '2026-12').map(p => p.alloc.crypto)")))
    check('aucun achat ni rééquilibrage crypto prévu à partir de décembre 2026', page.evaluate("S.rows.filter(r => r.k >= '2026-12').every(r => r.vC === 0 && r.reeq === 0)"))
    avant = json.dumps(plan, sort_keys=True)
    page.reload(); page.wait_for_function('S.ready && S.plan'); page.wait_for_timeout(300)
    check('rechargement : plan inchangé', json.dumps(page.evaluate('S.plan'), sort_keys=True) == avant)

    # Tous les écrans s'affichent
    vues = [f"UI.tab='{t}'; UI.plus=null" for t in ['accueil', 'depenses', 'bourse', 'patrimoine', 'plan']]
    vues += [f"UI.tab='depenses'; UI.depView='{v}'" for v in ['sorties', 'abos']] + ["UI.depView=null"]
    vues += [f"UI.tab='plan'; UI.plus=null; UI.planView='{v}'" for v in ['projection', 'budget', 'evenements', 'calendrier']]
    vues += [f"UI.tab='plan'; UI.plus='{s}'" for s in ['menu', 'vie', 'reglages', 'sauvegarde', 'apropos', 'sync']]
    vues += ["UI.tab='plan'; UI.plus=null; UI.planView='budget'; UI.edit={type:'phase', id:S.plan.phases[0].id}", "UI.edit=null"]
    for v in vues:
        check('écran : ' + v, 'Erreur d’affichage' not in ecran(page, v))
    check('Réglages : numéro de version', f"v{page.evaluate('APP_VERSION')}" in ecran(page, "UI.tab='plan'; UI.plus='menu'"))
    t = ecran(page, "UI.plus='apropos'")
    check('À propos : version et nouveautés', 'Nouveautés de la v' in t and 'compte Claude' not in t)
    check('connexion : numéro de version', 'v' + page.evaluate('APP_VERSION') in ecran(page, "S.mode='login'; UI.plus=null"))
    page.evaluate("S.mode='local'")

    # Bourse : champ Bitcoin seulement pour les mois déjà saisis avec du bitcoin ; aucune vente proposée
    mois = page.evaluate("Object.keys(S.bourse).sort().concat(['2026-12', '2027-12', '2028-12'])")
    for k in mois:
        t = ecran(page, f"UI.tab='bourse'; UI.plus=null; UI.mois='{k}'")
        attendu = page.evaluate(f"!!(S.bourse['{k}'] && S.bourse['{k}'].btc > 0) || ordres(S.plan, boursePrevu(S.plan, S.byKey, '{k}')).btc > 0")
        check(f'Bourse {k} : champ Bitcoin {"présent" if attendu else "absent"}, aucune vente', page.evaluate("!!document.querySelector('#f-btc')") == attendu and 'Rééquilibrage' not in t)
    cm = page.evaluate("S.rows.filter(r => r.k >= '2026-12').map(r => ceMois(S.plan, r.k).map(x => x.txt).join(' ')).join(' ')")
    check('Ce mois-ci : aucune vente de bitcoin', 'bitcoin' not in cm.lower())

    # Mes actions : lignes du DCA, fiche d'une action, frais cochés par défaut
    t = ecran(page, "UI.tab='bourse'; UI.plus=null; UI.mois=null; UI.sheet=null")
    check('Mes actions : carte du total et ligne S&P 500', 'latent' in t and 'S&P 500' in page.inner_text('.porte-l'))
    t = ecran(page, "UI.sheet={type:'ligne', id:'sp500'}")
    check('fiche S&P 500 : investi, poids, encadré Trade Republic', all(x in t for x in ['Investi', 'Poids', 'Selon Trade Republic']) and not page.query_selector('#l-nom'))
    ecran(page, "UI.sheet={type:'op', t:'achat'}")
    check('achat : frais de 1 € cochés par défaut', page.evaluate("document.querySelector('#o-fr').checked"))
    ecran(page, "UI.sheet=null")

    # Exports
    with page.expect_download() as d: page.evaluate('ACT.exportJson()')
    j = json.load(open(d.value.path(), encoding='utf-8'))
    check('sauvegarde JSON : appVersion', j.get('appVersion') == page.evaluate('APP_VERSION') and j.get('version') == 1)
    try:
        par = page.evaluate("(async () => { const buf = await buildXlsx(); const wb = XLSX.read(buf, { type: 'array' }); const ws = wb.Sheets['Paramètres']; return [ws.A2.v, ws.B2.v]; })()")
        check('Excel : version dans Paramètres', par == ['Version de l’app', page.evaluate('APP_VERSION')])
    except Exception as e:
        print('       Excel non testé (SheetJS se charge depuis internet) :', str(e).split('\n')[0])
    check('console sans erreur', not erreurs)
    if erreurs: print('      ', erreurs[:5])
    ctx.close()

    # Rendu à 390 px, clair et sombre
    for theme in ('light', 'dark'):
        ctx, page, erreurs = ouvrir(nav, color_scheme=theme)
        for nom, js in [('accueil', "UI.tab='accueil'"), ('bourse', "UI.tab='bourse'"), ('fiche-action', "UI.tab='bourse'; UI.sheet={type:'ligne', id:'sp500'}"), ('achat', "UI.sheet={type:'op', t:'achat'}"), ('sans-fiche', "UI.sheet=null"),('plan', "UI.tab='plan'"), ('reglages', "UI.tab='plan'; UI.plus='menu'"), ('apropos', "UI.tab='plan'; UI.plus='apropos'")]:
            ecran(page, js); page.screenshot(path=os.path.join(CAPTURES, f'{nom}-{theme}.png'), full_page=True)
        check(f'console sans erreur ({theme})', not erreurs); ctx.close()
    nav.close()
serveur.shutdown()
print(f'\n{sum(resultats)}/{len(resultats)} vérifications réussies. Captures : {CAPTURES}')
sys.exit(0 if all(resultats) else 1)
