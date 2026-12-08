/* ===================== INTERFACE : SOCLE ===================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = (x) => JSON.parse(JSON.stringify(x));
const newId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const eur = (x) => nf0.format(Math.round(n0(x))) + '\u00a0€';
const eurS = (x) => { const r = Math.round(n0(x)); return (r > 0 ? '+' : r < 0 ? '−' : '') + nf0.format(Math.abs(r)) + '\u00a0€'; };
const pct = (x, d = 1) => new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: d }).format(n0(x)).replace('-', '−');
const kEur = (x) => (x >= 1000 ? nf0.format(Math.round(x / 1000)) + '\u00a0k€' : nf0.format(Math.round(x)) + '\u00a0€');
const MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MOIS_L = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const mois = (k) => { if (!M.valid(k)) return '—'; const { y, m } = M.parse(k); return MOIS_C[m - 1] + '\u00a0' + y; };
const moisLong = (k) => { if (!M.valid(k)) return '—'; const { y, m } = M.parse(k); return MOIS_L[m - 1] + '\u00a0' + y; };
const finMois = (k) => { if (!M.valid(k)) return '—'; const { y, m } = M.parse(k); return new Date(y, m, 0).getDate() + '\u00a0' + MOIS_C[m - 1] + '\u00a0' + y; };
const deMois = (k) => { const s = moisLong(k); return (/^[aeiouéâ]/i.test(s) ? 'd’' : 'de\u00a0') + s; };
const deMoisC = (k) => { const s = mois(k); return (/^[aeiouéâ]/i.test(s) ? 'd’' : 'de\u00a0') + s; };
const FMT = { eur, pct, mois, moisLong, finMois, deMois };
const fv = (x) => { const v = n0(x); return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100).replace('.', ','); };
const fp = (x) => String(Math.round(n0(x) * 10000) / 100).replace('.', ',');
const pn = (s) => { const t = String(s == null ? '' : s).replace(/[\s\u00a0\u202f€%]/g, '').replace(',', '.'); const v = parseFloat(t); return isFinite(v) ? v : 0; };
const lbl = (k) => CAT_LABEL_DEFAUT[k] || k;
const today = () => M.now();
const deMoisSeul = (k) => { const s = MOIS_L[M.month(k) - 1]; return (/^[aeiouéâ]/i.test(s) ? 'd’' : 'de\u00a0') + s; };
function nomLigne(id) {
  if (id === 'sp500') return 'S&P 500'; if (id === 'em') return 'émergents'; if (id === 'crypto') return 'bitcoin';
  const l = (S.plan ? lignesPlan(S.plan) : []).find((x) => x.id === id); return l ? l.nom : id;
}
function srcPhrase(de) { return ({ attente: 'de ta réserve à investir', provisions: 'pris sur tes provisions', garanti: 'pris sur tes livrets', av: 'pris sur ton assurance-vie', exterieur: 'd’un apport extérieur' }[de]) || 'd’un transfert'; }
/* ---------- État ---------- */
const S = { ready: false, mode: 'loading', db: null, uid: null, dl: null, plan: null, checklist: { done: {} }, releves: {}, depenses: {}, bourse: {}, sorties: {}, abos: { items: [] }, port: { ops: [], vals: {}, tr: {} }, rows: [], byKey: {}, loadError: '' };
const UI = { tab: 'accueil', planView: 'projection', edit: null, plus: null, mois: null, selK: null, depAll: false, revAll: false, depView: null, bourseVentes: false, portF: 'tout', sheet: null, plusFrom: null };

/* ---------- Stockage : espace privé du compte, sinon cet appareil ---------- */
const Q = {};
function queued(id, fn) { const run = () => fn(); const p = (Q[id] || Promise.resolve()).then(run, run); Q[id] = p.catch(() => {}); return p; }
const LS_KEY = 'mon-patrimoine-v1';
/* Hors de Claude (fichier ouvert dans un navigateur) : données dans ce navigateur, téléchargements classiques */
const HORS_CLAUDE = !(window.claude && typeof window.claude.use === 'function');
const Store = {
  async init() {
    const c = window.claude;
    if (c && typeof c.use === 'function') {
      try {
        const [db, user, dl] = await Promise.all([c.use('db'), c.use('user'), c.use('downloads')]);
        S.dl = dl || null;
        if (db && user) { const uid = await user.id(); if (uid) { S.db = db; S.uid = uid; S.mode = 'db'; return; } }
      } catch (e) { console.warn('Capacités indisponibles', e); }
    }
    if (HORS_CLAUDE && await fbInit()) return;
    S.mode = 'local';
  },
  col() { return S.fb ? S.db.collection('users').doc(S.uid).collection('docs') : S.db.collection('data/users/' + S.uid); },
  async loadAll() {
    const res = { plan: null, checklist: { done: {} }, releves: {}, depenses: {}, bourse: {}, sorties: {} };
    if (S.mode === 'db') {
      const snap = await Store.col().get();
      for (const d of snap.docs) {
        const v = clone(d.data() || {});
        if (d.id === 'plan') res.plan = v;
        else if (d.id === 'checklist') res.checklist = v;
        else if (d.id.indexOf('releve-') === 0) res.releves[d.id.slice(7)] = v;
        else if (d.id.indexOf('depenses-') === 0) res.depenses[d.id.slice(9)] = v;
        else if (d.id.indexOf('bourse-') === 0) res.bourse[d.id.slice(7)] = v;
        else if (d.id.indexOf('sorties-') === 0) res.sorties[d.id.slice(8)] = v;
        else if (d.id === 'abonnements') res.abos = v;
        else if (d.id === 'portefeuille') res.port = v;
      }
      return res;
    }
    try { const raw = localStorage.getItem(LS_KEY); if (raw) return Object.assign(res, JSON.parse(raw)); } catch (e) { /* stockage vide ou bloqué */ }
    return res;
  },
  writeLocal() {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ plan: S.plan, checklist: S.checklist, releves: S.releves, depenses: S.depenses, bourse: S.bourse, sorties: S.sorties, abos: S.abos, port: S.port })); }
    catch (e) { throw new Error('Stockage de l’appareil indisponible'); }
  },
  put(id, data) { if (S.mode !== 'db') { Store.writeLocal(); return Promise.resolve(); } return queued(id, () => Store.col().doc(id).set(clone(data))); },
  del(id) { if (S.mode !== 'db') { Store.writeLocal(); return Promise.resolve(); } return queued(id, () => Store.col().doc(id).delete()); },
  async replaceAll() {
    if (S.mode !== 'db') { Store.writeLocal(); return; }
    const snap = await Store.col().get();
    const keep = new Set(['plan', 'checklist'].concat(Object.keys(S.releves).map((k) => 'releve-' + k), Object.keys(S.depenses).map((k) => 'depenses-' + k), Object.keys(S.bourse).map((k) => 'bourse-' + k), Object.keys(S.sorties).map((k) => 'sorties-' + k), ['abonnements', 'portefeuille']));
    await Store.put('plan', S.plan); await Store.put('checklist', S.checklist);
    for (const k of Object.keys(S.releves)) await Store.put('releve-' + k, S.releves[k]);
    for (const k of Object.keys(S.depenses)) await Store.put('depenses-' + k, S.depenses[k]);
    for (const k of Object.keys(S.bourse)) await Store.put('bourse-' + k, S.bourse[k]);
    for (const k of Object.keys(S.sorties)) await Store.put('sorties-' + k, S.sorties[k]);
    await Store.put('abonnements', S.abos); await Store.put('portefeuille', S.port);
    for (const doc of snap.docs) if (!keep.has(doc.id)) await Store.del(doc.id);
  },
};

async function save(id, data, okMsg) {
  try { await Store.put(id, data); if (okMsg) toast(okMsg); return true; }
  catch (e) { console.error(e); toast('Échec de l’enregistrement. Vérifie ta connexion, puis réessaie.'); return false; }
}
async function remove(id, okMsg) {
  try { await Store.del(id); if (okMsg) toast(okMsg); return true; }
  catch (e) { console.error(e); toast('Échec de la suppression. Vérifie ta connexion, puis réessaie.'); return false; }
}

function recompute() { S.rows = project(S.plan); S.byKey = indexRows(S.rows); }

/* ---------- Rendu ---------- */
function render() {
  const v = $('#view'); const tb = $('#tabbar');
  try {
    if (!S.ready) { v.innerHTML = scrLoading(); tb.classList.add('hide'); return; }
    if (S.loadError && !S.plan) { v.innerHTML = scrError(); tb.classList.add('hide'); return; }
    if (S.mode === 'login' || !S.plan) { v.innerHTML = UI.plus === 'sync' ? scrSync() : S.mode === 'login' ? scrLogin() : scrOnboarding(); tb.classList.add('hide'); return; }
    tb.classList.remove('hide');
    const screens = { accueil: scrAccueil, depenses: () => (UI.depView === 'sorties' ? scrSorties() : UI.depView === 'abos' ? scrAbos() : scrDepenses()), bourse: scrBourse, patrimoine: scrPatrimoine, plan: scrPlan };
    v.innerHTML = (screens[UI.tab] || scrAccueil)();
    $$('#tabbar [data-tab]').forEach((b) => { if (b.dataset.tab === UI.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (UI.edit && UI.edit.type === 'phase') updatePhaseSummary();
    if (UI.tab === 'plan' && UI.plus === 'vie') updateVieApercu();
  } catch (e) {
    console.error(e);
    v.innerHTML = `<div class="screen"><h1>Erreur d’affichage</h1><p class="muted">${esc(e.message)}</p><div class="btns"><button class="btn" data-act="tab" data-tab="accueil">Revenir à l’accueil</button></div></div>`;
  }
}
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2800); }

/* ---------- Petits composants ---------- */
function badge() { return S.mode === 'db' ? '<span class="badge"><i></i>Synchronisé</span>' : '<span class="badge local"><i></i>Sur cet appareil</span>'; }
function pied() { return `<p class="tiny version">v${APP_VERSION}</p>`; }
function head(title, right) { return `<div class="head"><h1>${esc(title)}</h1>${right || ''}</div>`; }
function back(label) { return `<button class="back" data-act="back">${esc(label || 'Retour')}</button>`; }
function hint(h) { return h ? `<div class="hint">${h}</div>` : ''; }
function lblParts(label) { const m = /^(.*?)\s*\((.+)\)\s*$/.exec(String(label)); return m ? [m[1], m[2].charAt(0).toUpperCase() + m[2].slice(1)] : [String(label), '']; }
function fNum(name, label, value, o) {
  o = o || {}; const id = 'f-' + name;
  const val = o.vide && !n0(value) ? '' : o.pct ? fp(value) : o.dec ? String(n0(value)).replace('.', ',') : fv(value);
  if (!o.sub) { const [a, b] = lblParts(label); label = a; if (b) o = Object.assign({}, o, { sub: b }); }
  return `<div class="field"><label for="${id}">${esc(label)}${o.sub ? `<span class="sub">${esc(o.sub)}</span>` : ''}</label><div class="unit" data-u="${o.pct ? '%' : (o.unit || '€')}"><input class="in${o.pre ? ' prefilled' : ''}" id="${id}" name="${name}" inputmode="decimal" autocomplete="off" enterkeyhint="next" value="${esc(val)}"${o.pct ? ' data-pct="1"' : ' data-num="1"'}></div>${hint(o.hint)}</div>`;
}
function fTxt(name, label, value, h) { return `<div class="field wide"><label for="f-${name}">${esc(label)}</label><input class="in txt" id="f-${name}" name="${name}" value="${esc(value)}" autocomplete="off" enterkeyhint="next">${hint(h)}</div>`; }
function fMonth(name, label, value, h) { return `<div class="field"><label for="f-${name}">${esc(label)}</label><input class="in txt" type="month" id="f-${name}" name="${name}" value="${esc(value)}">${hint(h)}</div>`; }
function fSel(name, label, value, opts, h) { return `<div class="field"><label for="f-${name}">${esc(label)}</label><select class="in" id="f-${name}" name="${name}">${opts.map(([v, l]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>${hint(h)}</div>`; }
/* Choix « Suit une date de vie » : seulement si au moins une date est fixée */
function fAncre(name, cur, h) {
  const opts = [['', 'Aucune']].concat(VIE.filter((v) => vieDate(S.plan, v.k) || v.k === cur).map((v) => [v.k, v.court]));
  return opts.length > 1 ? fSel(name, 'Suit une date de vie', cur || '', opts, h) : '';
}
function fArea(name, label, value) { return `<div class="field wide"><label for="f-${name}">${esc(label)}</label><textarea class="in" id="f-${name}" name="${name}">${esc(value)}</textarea></div>`; }
function fCheck(name, label, checked, h) { return `<div class="field wide"><label class="check"><input type="checkbox" name="${name}"${checked ? ' checked' : ''}><span>${esc(label)}</span></label>${hint(h)}</div>`; }
function readForm(root) {
  const o = {};
  $$('[name]', root).forEach((el) => {
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.dataset.pct) o[el.name] = pn(el.value) / 100;
    else if (el.dataset.num) o[el.name] = pn(el.value);
    else o[el.name] = String(el.value || '').trim();
  });
  return o;
}
function pocheDot(p) { return `<span class="dot" style="background:var(--c-${p})"></span>`; }
function stackBar(parts) {
  const tot = parts.reduce((s, x) => s + Math.max(0, x.v), 0) || 1;
  return `<div class="stack" role="img" aria-label="Répartition">${parts.filter((x) => x.v > 0).map((x) => `<span style="width:${(x.v / tot * 100).toFixed(2)}%;background:var(--c-${x.p})"></span>`).join('')}</div>`;
}
function legend(parts) {
  const tot = parts.reduce((s, x) => s + Math.max(0, x.v), 0) || 1;
  return `<ul class="legend">${parts.map((x) => `<li>${pocheDot(x.p)}<span>${esc(POCHE_LABEL[x.p])}</span><span class="v">${eur(x.v)}</span><span class="p">${pct(x.v / tot, 0)}</span></li>`).join('')}</ul>`;
}
function armed(el) {
  if (el.dataset.armed === '1') return true;
  el.dataset.armed = '1'; el.dataset.label = el.textContent; el.textContent = 'Toucher à nouveau pour confirmer';
  setTimeout(() => { if (el.isConnected && el.dataset.armed === '1') { el.dataset.armed = ''; el.textContent = el.dataset.label; } }, 4000);
  return false;
}

/* ---------- Mois affiché ---------- */
function defMois() { const p = S.plan; return M.clamp(new Date().getDate() <= 4 ? M.add(today(), -1) : today(), p.debut, p.fin); }
/* Le mois choisi est partagé par Budget, Bourse et Relevé */
function moisEcran(lo, hi) { const p = S.plan; const k = M.clamp(UI.mois || defMois(), lo || p.debut, hi || p.fin); UI.mois = k; return k; }
function stepper(k, sub, lo, label) {
  const p = S.plan; lo = lo || p.debut;
  return `<div class="stepper"><button class="prev" data-act="stepMois" data-d="-1" data-lo="${lo}" aria-label="Mois précédent"${k <= lo ? ' disabled' : ''}></button><div class="cur"><b>${label || moisLong(k)}</b>${sub ? `<span>${sub}</span>` : ''}</div><button class="next" data-act="stepMois" data-d="1" data-lo="${lo}" aria-label="Mois suivant"${k >= p.fin ? ' disabled' : ''}></button></div>`;
}

/* ---------- Écrans de démarrage ---------- */
function scrLoading() { return '<div class="screen"><div class="loading"><div><div class="pulse" aria-hidden="true"></div><p>Chargement de tes données…</p></div></div></div>'; }
function scrError() {
  return `<div class="screen">${head('Mon patrimoine')}<p>Tes données n’ont pas pu être chargées : ${esc(S.loadError)}.</p><p class="muted">Vérifie ta connexion, puis recharge l’app.</p><div class="btns"><button class="btn" data-act="reload">Réessayer</button></div></div>`;
}
function scrOnboarding() {
  const local = S.mode !== 'db';
  return `<div class="screen">${head('Mon patrimoine', badge())}
    <p>${local ? 'Aucun plan sur cet appareil.' : 'Aucun plan enregistré sur ton compte.'}</p>
    ${local ? `<p class="note">${HORS_CLAUDE ? 'Restaure ta dernière sauvegarde pour retrouver tes données dans cette version hors Claude.' : 'Tes données de compte ne sont pas accessibles dans cet affichage. Si tu as déjà un plan, ouvre l’app depuis ton lien claude.ai, connecté à ton compte, plutôt que d’en créer un nouveau ici.'}</p>` : ''}
    <div class="btns"><label class="btn" for="restore-file">Restaurer une sauvegarde</label>
    <input id="restore-file" type="file" accept="application/json,.json" data-restore="1" hidden>
    ${HORS_CLAUDE && !S.fb ? '<button class="btn ghost" data-act="plus" data-v="sync">Synchroniser avec Firebase</button>' : ''}
    <button class="btn ghost" data-act="newPlan">Créer un plan vierge</button></div>
  </div>`;
}

/* ---------- Navigation et actions communes (chaque écran ajoute les siennes à ACT) ---------- */
function go(tab) { UI.tab = tab; UI.edit = null; UI.sheet = null; UI.plus = null; UI.plusFrom = null; UI.depView = null; render(); window.scrollTo(0, 0); }

const ACT = {
  tab: (el) => go(el.dataset.tab),
  reload: () => location.reload(),
  goto: (el) => {
    let g = {}; try { g = JSON.parse(el.dataset.go); } catch (e) { return; }
    UI.edit = null; UI.plus = null; UI.plusFrom = null; UI.sheet = null; UI.depView = g.tab === 'depenses' && g.view ? g.view : null;
    if (g.tab === 'plus') { UI.tab = 'plan'; UI.plus = g.view || 'menu'; } else UI.tab = g.tab;
    if (g.tab === 'plan') { UI.planView = g.view || 'projection'; if (g.id) UI.edit = { type: 'phase', id: g.id }; }
    if (g.k) UI.mois = g.k;
    render(); window.scrollTo(0, 0);
  },
  back: () => {
    if (UI.sheet) UI.sheet = null; else if (UI.depView) UI.depView = null; else if (UI.edit) UI.edit = null;
    else if (UI.plus) { if (UI.plusFrom && UI.plus !== 'menu') UI.plus = null; else UI.plus = UI.plus === 'menu' ? null : 'menu'; UI.plusFrom = null; }
    render(); window.scrollTo(0, 0);
  },
  plus: (el) => { UI.tab = 'plan'; UI.plus = el.dataset.v; UI.plusFrom = el.dataset.from || null; UI.edit = null; render(); window.scrollTo(0, 0); },
  stepMois: (el) => { UI.mois = M.clamp(M.add(UI.mois, +el.dataset.d), el.dataset.lo || S.plan.debut, S.plan.fin); render(); },
  goMois: (el) => { UI.mois = el.dataset.k; render(); window.scrollTo(0, 0); },

};
