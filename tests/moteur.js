// Test rapide du moteur, sans navigateur : charge les scripts d'index.html, restaure une sauvegarde et vérifie les règles.
//   bun tests/moteur.js [sauvegarde.json]
// Sans argument : la sauvegarde la plus récente de donnees/. N'écris ici aucun chiffre ni nom tiré de ton plan : le dépôt est public.
const fs = require('fs'); const path = require('path');
const RACINE = path.join(__dirname, '..');
const sauvegarde = process.argv[2] || fs.readdirSync(path.join(RACINE, 'donnees')).filter((f) => f.endsWith('.json'))
  .map((f) => path.join(RACINE, 'donnees', f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];

/* Charge l'app avec un faux DOM minimal : assez pour calculer et produire le HTML des écrans */
function charger() {
  const html = fs.readFileSync(path.join(RACINE, 'index.html'), 'utf8');
  const src = [...html.matchAll(/<script src="([^"?]+)/g)].map((m) => fs.readFileSync(path.join(RACINE, m[1]), 'utf8')).join('\n;\n');
  const els = {};
  const el = (s) => els[s] || (els[s] = { classList: { add() {}, remove() {}, toggle() {} }, innerHTML: '', hidden: true, textContent: '', dataset: {}, focus() {}, querySelectorAll: () => [], querySelector: () => null });
  const document = { addEventListener() {}, querySelector: el, querySelectorAll: () => [], documentElement: { dataset: {} }, createElement: () => el(Math.random()), head: { appendChild() {} }, body: { appendChild() {} } };
  const mem = {}; const localStorage = { getItem: (k) => mem[k] || null, setItem: (k, v) => { mem[k] = v; }, removeItem: (k) => { delete mem[k]; } };
  const window = { matchMedia: () => ({ matches: false, addEventListener() {} }), scrollTo() {} };
  const code = src.replace(/\nboot\(\);?\s*$/m, '\n') + '\n;return { S, UI, normalize, recompute, render, planVierge, ordres, boursePrevu, ceMois, APP_VERSION };';
  const A = new Function('window', 'document', 'localStorage', 'location', 'setTimeout', code)(window, document, localStorage, {}, () => 0);
  A.vue = () => el('#view').innerHTML; return A;
}

const A = charger(); const S = A.S; const d = JSON.parse(fs.readFileSync(sauvegarde, 'utf8'));
Object.assign(S, { plan: d.plan, checklist: d.checklist, releves: d.releves || {}, depenses: d.depenses || {}, bourse: d.bourse || {}, sorties: d.sorties || {}, abos: d.abos, port: Object.assign({ ops: [], vals: {} }, d.port), mode: 'local', ready: true });
A.normalize(S.plan); A.recompute();

let n = 0, ko = 0; const check = (nom, ok) => { n++; if (!ok) ko++; console.log((ok ? 'OK     ' : 'ÉCHEC  ') + nom); };
const p = S.plan; const des = (r) => r.k >= '2026-12';
check('mise à jour bitcoin appliquée', (p.majs || []).includes('bitcoin-2026-12'));
check('aucune part crypto à partir de décembre 2026', p.phases.filter((x) => x.debut >= '2026-12').every((x) => x.alloc.crypto === 0));
check('rééquilibrage désactivé', p.regles.reequilibrageCrypto === false);
check('aucun achat ni rééquilibrage crypto prévu dès décembre 2026', S.rows.filter(des).every((r) => r.vC === 0 && r.reeq === 0));
const avant = JSON.stringify(p); check('mise à jour idempotente', A.normalize(p) === false && JSON.stringify(p) === avant);
const vierge = A.planVierge('2026-12'); check('plan vierge : aucune mise à jour', A.normalize(vierge) === false);
check('ordres : jamais de vente de bitcoin', S.rows.every((r) => A.ordres(p, A.boursePrevu(p, S.byKey, r.k)).btcVente === undefined));
check('Ce mois-ci : aucune ligne bitcoin dès décembre 2026', S.rows.filter(des).every((r) => !A.ceMois(p, r.k).some((x) => /bitcoin/i.test(x.txt))));

/* Chaque écran produit du HTML sans « Erreur d'affichage » */
const etats = ['accueil', 'depenses', 'bourse', 'patrimoine'].map((tab) => ({ tab }))
  .concat(['sorties', 'abos'].map((depView) => ({ tab: 'depenses', depView })))
  .concat(['projection', 'budget', 'evenements', 'calendrier'].map((planView) => ({ tab: 'plan', planView })))
  .concat(['menu', 'vie', 'reglages', 'sauvegarde', 'apropos', 'sync'].map((plus) => ({ tab: 'plan', plus })));
for (const e of etats) {
  Object.assign(A.UI, { tab: 'accueil', planView: 'projection', edit: null, plus: null, depView: null, sheet: null }, e); A.render();
  check('écran ' + JSON.stringify(e), A.vue().length > 100 && !A.vue().includes('Erreur d’affichage'));
}
console.log(`\n${n - ko}/${n} vérifications réussies (v${A.APP_VERSION})`);
process.exit(ko ? 1 : 0);
