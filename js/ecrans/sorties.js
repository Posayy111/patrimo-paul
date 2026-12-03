/* ===================== LOISIRS ET SORTIES ===================== */
function scrSorties() {
  const p = S.plan; const k = moisEcran();
  const items = sortItems(k); const tot = sortTotal(k); const bud = n0(moisCalc(p, k).ph.depenses.loisirs);
  let liste = '', cur = '';
  items.forEach((x) => {
    if (x.d !== cur) { if (cur) liste += '</div>'; cur = x.d; liste += `<p class="sort-date">${jourCourt(x.d)}</p><div class="group">`; }
    liste += `<div class="row tap sort" data-act="sortEdit" data-id="${esc(x.id)}"><span class="emo" aria-hidden="true">${catS(x.c)[1]}</span><div class="l">${esc(x.t)}</div><div class="r">${eur2(x.m)}</div></div>`;
  });
  if (cur) liste += '</div>';
  const sg = suggestionLoisirs(p, k);
  const sugg = sg ? `<div class="note">Sur ${sg.n} mois, tu dépenses en moyenne ${eur(sg.moy)} pour ${eur(sg.bud)} prévus.<div class="acts"><button class="link" data-act="budApply" data-v="${sg.cible}" data-ph="${esc(sg.ph.id)}">Passer à ${eur(sg.cible)}</button><button class="link" data-act="budKeep" data-v="${sg.bud}" data-ph="${esc(sg.ph.id)}">Garder ${eur(sg.bud)}</button></div></div>` : '';
  return `<div class="screen">
    ${back('Budget')}
    ${head('Loisirs et sorties')}
    ${stepper(k, `${items.length} dépense${items.length > 1 ? 's' : ''}`)}
    <div class="sort-tot"><div><span>Total du mois</span><b class="num">${eur2(tot)}</b></div></div>
    ${bud > 0 ? `<div class="prog"><span style="width:${Math.min(100, tot / bud * 100).toFixed(1)}%${tot > bud ? ';background:var(--rouge)' : ''}"></span></div><p class="tiny">${tot > bud ? `${eur2(tot - bud)} au-dessus des ${eur(bud)} prévus` : `${eur2(bud - tot)} restants sur ${eur(bud)} prévus`}</p>` : ''}
    ${sugg}
    ${liste || '<p class="calm">Aucune dépense ce mois-ci.</p>'}
    ${tableCategories(k)}
    <div style="height:84px"></div>
  </div>
  <button class="fab" data-act="sortNew" aria-label="Ajouter une dépense">+</button>
  ${UI.sheet ? sheetHTML(k) : ''}`;
}

/* ---------- Catégories, saisie rapide ---------- */
const CATS_S = [['resto', '🍔', 'Resto'], ['courses', '🛒', 'Courses'], ['jeux', '🎮', 'Jeux'], ['sport', '⚽', 'Sport'], ['sortie', '🎬', 'Sortie'], ['cadeau', '🎁', 'Cadeau'], ['autre', '✨', 'Autre']];
const catS = (c) => CATS_S.find((x) => x[0] === c) || CATS_S[6];
const nf2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eur2 = (x) => nf2.format(n0(x)) + '\u00a0€';
const fr2 = (x) => n0(x).toFixed(2).replace('.', ',');
const isoDate = (dt) => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
const jourCourt = (d) => { const [, m, j] = d.split('-').map(Number); return j + '\u00a0' + MOIS_C[m - 1]; };
function sortItems(k) { return ((S.sorties[k] && S.sorties[k].items) || []).slice().sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : n0(b.n) - n0(a.n))); }
function sortTotal(k) { return Math.round(((S.sorties[k] && S.sorties[k].items) || []).reduce((t, x) => t + n0(x.m), 0) * 100) / 100; }
function dateDefaut(k) { const t = isoDate(new Date()); if (t.slice(0, 7) === k) return t; const { y, m } = M.parse(k); return k < t.slice(0, 7) ? k + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0') : k + '-01'; }
function recentsS() {
  const vus = new Set(), out = [];
  Object.keys(S.sorties).sort().reverse().forEach((k) => sortItems(k).forEach((x) => { const cle = x.t.toLowerCase(); if (!vus.has(cle) && out.length < 10) { vus.add(cle); out.push(x); } }));
  return out;
}
function sheetHTML(k) {
  const s = UI.sheet; const edit = !!s.id;
  const it = edit ? ((S.sorties[s.mois] || {}).items || []).find((x) => x.id === s.id) : null;
  const c = it ? it.c : 'resto'; const d = it ? it.d : dateDefaut(k);
  const auj = isoDate(new Date()); const hier = isoDate(new Date(Date.now() - 864e5));
  return `<div class="sheet-bg" data-act="sortClose"></div>
  <div class="sheet" role="dialog" aria-modal="true" aria-label="${edit ? 'Modifier la dépense' : 'Nouvelle dépense'}">
    <div class="sheet-h"><b>${edit ? 'Modifier' : 'Nouvelle dépense'}</b><button class="x" data-act="sortClose" aria-label="Fermer">×</button></div>
    <div class="unit" data-u="€"><input id="s-m" class="in big" inputmode="decimal" autocomplete="off" placeholder="0,00" aria-label="Montant" value="${it ? fr2(it.m) : ''}"></div>
    <input id="s-t" class="in txt" style="margin-top:10px" autocomplete="off" enterkeyhint="done" placeholder="Titre" aria-label="Titre" value="${it ? esc(it.t) : ''}">
    ${!edit ? `<div class="chips">${recentsS().map((x) => `<button class="chip-r" data-act="sortRecent" data-t="${esc(x.t)}" data-c="${esc(x.c)}" data-m="${fr2(x.m)}">${catS(x.c)[1]} ${esc(x.t)}</button>`).join('')}</div>` : ''}
    <div class="cats" role="group" aria-label="Catégorie">${CATS_S.map(([kk, e, l]) => `<button class="cat" data-act="sortCat" data-c="${kk}" aria-label="${l}" aria-pressed="${kk === c}">${e}</button>`).join('')}</div>
    <div class="days"><button data-act="sortDay" data-d="${auj}" aria-pressed="${d === auj}">Aujourd’hui</button><button data-act="sortDay" data-d="${hier}" aria-pressed="${d === hier}">Hier</button><input id="s-d" class="in txt" type="date" aria-label="Date" value="${d}"></div>
    <div class="btns"><button class="btn" data-act="sortSave">${edit ? 'Enregistrer' : 'Ajouter'}</button>${edit ? '<button class="btn danger" data-act="sortDel">Supprimer</button>' : ''}</div>
  </div>`;
}


Object.assign(ACT, {
  /* Loisirs et sorties */
  sortNew: () => { UI.sheet = { type: 'sortie' }; render(); const i = $('#s-m'); if (i) i.focus(); },
  sortEdit: (el) => { UI.sheet = { type: 'sortie', id: el.dataset.id, mois: UI.mois }; render(); },
  sortClose: () => { UI.sheet = null; render(); },
  sortCat: (el) => { $$('.cat').forEach((b) => b.setAttribute('aria-pressed', b === el ? 'true' : 'false')); },
  sortDay: (el) => { $('#s-d').value = el.dataset.d; $$('.days button').forEach((b) => b.setAttribute('aria-pressed', b === el ? 'true' : 'false')); },
  sortRecent: (el) => {
    $('#s-t').value = el.dataset.t; $$('.cat').forEach((b) => b.setAttribute('aria-pressed', b.dataset.c === el.dataset.c ? 'true' : 'false'));
    const m = $('#s-m'); if (!pn(m.value)) m.value = el.dataset.m;
  },
  sortSave: async () => {
    const m = Math.round(pn($('#s-m').value) * 100) / 100; if (m <= 0) return toast('Indique un montant.');
    const d = $('#s-d').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return toast('Choisis une date valide.');
    const cb = $('.cat[aria-pressed="true"]'); const c = cb ? cb.dataset.c : 'autre';
    const t = ($('#s-t').value || '').trim() || catS(c)[2];
    const s = UI.sheet; const k2 = d.slice(0, 7); const touches = [];
    const item = { id: s.id || newId('s'), t, m, d, c, n: Date.now() };
    if (s.id && S.sorties[s.mois]) {
      const old = S.sorties[s.mois].items.find((x) => x.id === s.id); if (old) item.n = old.n;
      S.sorties[s.mois].items = S.sorties[s.mois].items.filter((x) => x.id !== s.id); touches.push(s.mois);
    }
    S.sorties[k2] = S.sorties[k2] || { k: k2, items: [] }; S.sorties[k2].items.push(item); if (!touches.includes(k2)) touches.push(k2);
    UI.sheet = null; UI.mois = k2; render();
    let ok = true; for (const kk of touches) ok = (await save('sorties-' + kk, S.sorties[kk])) && ok;
    if (ok) toast(s.id ? 'Dépense modifiée' : `${t} : ${eur2(m)} ajouté`);
  },
  sortDel: async (el) => {
    if (!armed(el)) return; const s = UI.sheet; const doc = S.sorties[s.mois]; if (!doc) return;
    doc.items = doc.items.filter((x) => x.id !== s.id); UI.sheet = null; render(); await save('sorties-' + s.mois, doc, 'Dépense supprimée');
  },

});
