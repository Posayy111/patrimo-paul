/* ===================== MES ACTIONS ===================== */
function normPort(x) { const o = x && Array.isArray(x.ops) ? x : { ops: [] }; o.vals = o.vals || {}; return o; }
const nomCompte = (l) => (l.compte === 'cto' ? 'compte-titres' : l.compte === 'crypto' ? 'crypto' : 'PEA');
const pctS = (x) => (x > 0.0005 ? '+' : '') + pct(x);
function idLigne(nom, LG) {
  let id = nom.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'ligne';
  while (LG.some((x) => x.id === id) || ['sp500', 'em', 'crypto'].includes(id)) id += '2';
  return id;
}
/* Achats du plan (versements du mois) et achats ou ventes hors plan, jusqu'au mois k */
function fluxLigne(id, k) {
  const f = [];
  const lie = idBtcLie(S.plan) === id;
  Object.keys(S.bourse).forEach((m) => { if (m > k) return; const d = S.bourse[m]; const v = n0(d['l_' + id]); if (v) f.push([m, v]); if (lie) { const b = n0(d.btc) - n0(d.btcVente); if (b) f.push([m, b]); } });
  S.port.ops.forEach((o) => { if (o.l === id && o.k <= k) f.push([o.k, (o.t === 'vente' ? -1 : 1) * n0(o.m)]); });
  return f;
}
/* Valeur : dernière valeur saisie, plus les achats et ventes qui ont suivi ; sinon le prix d'achat */
function etatLigne(l, k) {
  const f = fluxLigne(l.id, k);
  const achats = f.reduce((t, x) => t + Math.max(0, x[1]), 0); const investi = f.reduce((t, x) => t + x[1], 0);
  const vals = {};
  Object.keys(S.releves).forEach((m) => { const v = n0((S.releves[m].comptes || {})['l_' + l.id]); if (v > 0) vals[m] = v; });
  Object.assign(vals, S.port.vals[l.id] || {});
  const kv = Object.keys(vals).filter((m) => m <= k).sort().pop() || null;
  const valeur = Math.max(0, kv ? n0(vals[kv]) + f.filter((x) => x[0] > kv).reduce((t, x) => t + x[1], 0) : investi);
  const pv = valeur - investi;
  return { achats, investi, valeur, kv, saisi: kv === k, pv, pct: investi > 0 ? pv / investi : (achats > 0 ? pv / achats : 0) };
}
function ligneRow(l, e) {
  const sold = e.achats > 0 && e.valeur < 0.5;
  const c = nomCompte(l); const cc = c.charAt(0).toUpperCase() + c.slice(1);
  const sub = sold ? `${cc}, vendue` : `${cc}, investi ${eur(e.investi)}${e.kv ? `, valeur au ${finMois(e.kv)}` : ', au prix d’achat'}`;
  const right = sold ? `<div class="${e.pv >= 0 ? 'up' : 'down'}">${eurS(e.pv)}</div>`
    : `<div>${eur(e.valeur)}</div>${e.investi > 0 ? `<div class="tiny ${e.pv >= 0 ? 'up' : 'down'}">${eurS(e.pv)}, ${pctS(e.pct)}</div>` : ''}`;
  return `<div class="row tap" data-act="ligneEdit" data-id="${esc(l.id)}"><div class="l"><h3>${esc(l.nom)}</h3><div class="tiny">${sub}</div></div><div class="r">${right}</div></div>`;
}
function totalActions(list) {
  const V = list.reduce((t, x) => t + x.e.valeur, 0), PV = list.reduce((t, x) => t + x.e.pv, 0);
  return `<div class="row total"><div class="l">Total</div><div class="r"><div>${eur(V)}</div><div class="tiny ${PV >= 0 ? 'up' : 'down'}">${eurS(PV)}</div></div></div>`;
}
function sheetBourse(k) {
  const s = UI.sheet; const LG = lignesPlan(S.plan);
  const top = (t) => `<div class="sheet-bg" data-act="sheetClose"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(t)}"><div class="sheet-h"><b>${esc(t)}</b><button class="x" data-act="sheetClose" aria-label="Fermer">×</button></div>`;
  const comptes = (cur) => ['pea', 'cto', 'crypto'].map((c) => `<button data-act="opCompte" data-c="${c}" aria-pressed="${cur === c}">${({ pea: 'PEA', cto: 'Compte-titres', crypto: 'Crypto' })[c]}</button>`).join('');
  if (s.type === 'vals') {
    const act = LG.map((l) => ({ l, e: etatLigne(l, k) })).filter((x) => x.e.valeur >= 0.5 || x.e.saisi);
    return top(`Valeurs au ${finMois(k)}`) + `<div class="group" id="form-vals">${act.map(({ l, e }) => fNum('v_' + l.id, l.nom, Math.round(e.valeur * 100) / 100, { pre: !e.saisi, hint: e.saisi ? '' : (e.kv ? `Reprise du ${finMois(e.kv)}` : 'Prix d’achat') })).join('')}</div>
      <div class="btns"><button class="btn" data-act="valsSave">Enregistrer</button></div></div>`;
  }
  if (s.type === 'ligne') {
    const l = LG.find((x) => x.id === s.id); if (!l) return '';
    const items = S.port.ops.filter((o) => o.l === l.id).map((o) => ({ k: o.k, n: n0(o.n), html: `<div class="row"><div class="l">${moisLong(o.k)}<div class="tiny">${o.t === 'vente' ? 'Vente' : 'Achat'}${o.prov ? (o.t === 'vente' ? ', remis sur tes provisions' : ', pris sur tes provisions') : ''}</div></div><div class="r">${o.t === 'vente' ? '−' : ''}${eur2(o.m)}<div><button class="link small" data-act="opDel" data-id="${esc(o.id)}">Supprimer</button></div></div></div>` }))
      .concat(Object.keys(S.bourse).filter((m) => n0(S.bourse[m]['l_' + l.id]) > 0).map((m) => ({ k: m, n: 0, html: `<div class="row"><div class="l">${moisLong(m)}<div class="tiny">Achat du plan</div></div><div class="r">${eur2(S.bourse[m]['l_' + l.id])}</div></div>` })))
      .sort((a, b) => (a.k < b.k ? 1 : a.k > b.k ? -1 : b.n - a.n));
    return top(l.nom) + `<div id="form-ligne">
      <input id="l-nom" class="in txt" value="${esc(l.nom)}" aria-label="Nom de l’action" autocomplete="off">
      <div class="days">${comptes(l.compte || 'pea')}</div></div>
      <div class="btns two"><button class="btn ghost" data-act="opNew" data-l="${esc(l.id)}" data-t="achat">Acheter</button><button class="btn ghost" data-act="opNew" data-l="${esc(l.id)}" data-t="vente">Vendre</button></div>
      ${items.length ? `<p class="sort-date">Historique</p><div class="group">${items.map((x) => x.html).join('')}</div>` : ''}
      <div class="btns"><button class="btn" data-act="ligneSave">Enregistrer</button><button class="btn danger" data-act="ligneDel">Supprimer l’action</button></div></div>`;
  }
  const t = s.t || 'achat'; const v = t === 'vente'; const sel = s.l || (LG.length === 1 ? LG[0].id : null);
  const titre = moisLong(k).charAt(0).toUpperCase() + moisLong(k).slice(1);
  return top(titre) + `<div class="days" style="margin-top:0"><button data-act="opType" data-t="achat" aria-pressed="${!v}">Achat</button><button data-act="opType" data-t="vente" aria-pressed="${v}"${LG.length ? '' : ' disabled'}>Vente</button></div>
    <div class="unit" data-u="€" style="margin-top:10px"><input id="o-m" class="in big" inputmode="decimal" autocomplete="off" placeholder="0,00" aria-label="Montant"></div>
    ${LG.length ? `<div class="chips" role="group" aria-label="Action">${LG.map((l) => `<button class="chip-r" data-act="opLigne" data-id="${esc(l.id)}" aria-pressed="${l.id === sel}">${esc(l.nom)}</button>`).join('')}</div>` : ''}
    <div id="o-nouv"${v ? ' hidden' : ''}><input id="o-nom" class="in txt" style="margin-top:10px" autocomplete="off" enterkeyhint="done" placeholder="${LG.length ? 'Ou une nouvelle action' : 'Nom de l’action'}" aria-label="Nouvelle action">
      <div class="days" id="o-compte"${LG.length ? ' hidden' : ''}>${comptes('pea')}</div></div>
    <label class="check" style="margin-top:14px"><input type="checkbox" id="o-prov"${v ? ' checked' : ''}><span id="o-prov-l">${v ? 'Remis sur mes provisions' : 'Pris sur mes provisions'}</span></label>
    <label class="check" id="o-tout-w" style="margin-top:12px"${v ? '' : ' hidden'}><input type="checkbox" id="o-tout"><span>Tout vendu</span></label>
    <div class="btns"><button class="btn" data-act="opSave">Enregistrer</button></div></div>`;
}


Object.assign(ACT, {
  /* Mes actions */
  sheetClose: () => { UI.sheet = null; render(); },
  opNew: (el) => { UI.sheet = { type: 'op', l: el.dataset.l || null, t: el.dataset.t || 'achat' }; render(); const i = $('#o-m'); if (i) i.focus(); },
  opType: (el) => {
    const v = el.dataset.t === 'vente'; UI.sheet.t = el.dataset.t;
    $$('[data-act="opType"]').forEach((b) => b.setAttribute('aria-pressed', b === el ? 'true' : 'false'));
    $('#o-nouv').hidden = v; $('#o-tout-w').hidden = !v; $('#o-prov-l').textContent = v ? 'Remis sur mes provisions' : 'Pris sur mes provisions'; $('#o-prov').checked = v;
  },
  opLigne: (el) => {
    $$('[data-act="opLigne"]').forEach((b) => b.setAttribute('aria-pressed', b === el ? 'true' : 'false'));
    const n = $('#o-nom'); if (n) n.value = ''; const c = $('#o-compte'); if (c) c.hidden = true;
  },
  opCompte: (el) => { $$('button', el.parentElement).forEach((b) => b.setAttribute('aria-pressed', b === el ? 'true' : 'false')); },
  opSave: async () => {
    const s = UI.sheet; const k = UI.mois; const t = s.t || 'achat'; const p = S.plan;
    const m = Math.round(pn($('#o-m').value) * 100) / 100; if (m <= 0) return toast('Indique un montant.');
    p.bourse.lignes = lignesPlan(p).slice(); const LG = p.bourse.lignes;
    const nom = t === 'achat' && $('#o-nom') ? $('#o-nom').value.trim() : '';
    let l = null, neuve = false;
    if (nom) {
      l = LG.find((x) => x.nom.toLowerCase() === nom.toLowerCase());
      if (!l) { const cb = $('#o-compte [aria-pressed="true"]'); const cpt = cb ? cb.dataset.c : 'pea'; l = { id: idLigne(nom, LG), nom, poche: cpt === 'crypto' ? 'crypto' : 'actions', compte: cpt }; LG.push(l); neuve = true; }
    } else { const b = $('[data-act="opLigne"][aria-pressed="true"]'); l = b ? LG.find((x) => x.id === b.dataset.id) : null; }
    if (!l) return toast('Choisis une action ou donne un nom.');
    S.port.ops.push({ id: newId('o'), k, l: l.id, t, m, p: l.compte === 'crypto' ? 'crypto' : 'actions', prov: $('#o-prov').checked, n: Date.now() });
    if (t === 'vente' && $('#o-tout').checked) (S.port.vals[l.id] = S.port.vals[l.id] || {})[k] = 0;
    UI.sheet = null; render();
    let ok = true; if (neuve) ok = await save('plan', p); ok = (await save('portefeuille', S.port)) && ok;
    if (ok) toast(`${t === 'vente' ? 'Vente' : 'Achat'} ${l.nom} : ${eur2(m)}`);
  },
  opDel: async (el) => { if (!armed(el)) return; const id = el.dataset.id; S.port.ops = S.port.ops.filter((o) => o.id !== id); render(); await save('portefeuille', S.port, 'Opération supprimée'); },
  valsEdit: () => { UI.sheet = { type: 'vals' }; render(); },
  valsSave: async () => {
    const k = UI.mois; const f = readForm($('#form-vals')); let n = 0;
    lignesPlan(S.plan).forEach((l) => {
      const v = f['v_' + l.id]; if (v === undefined) return; const e = etatLigne(l, k);
      if (e.saisi || Math.abs(v - e.valeur) > 0.005) { (S.port.vals[l.id] = S.port.vals[l.id] || {})[k] = Math.round(v * 100) / 100; n++; }
    });
    UI.sheet = null; render();
    if (n) await save('portefeuille', S.port, `Valeurs au ${finMois(k)} enregistrées`); else toast('Aucune valeur modifiée');
  },
  ligneEdit: (el) => { UI.sheet = { type: 'ligne', id: el.dataset.id }; render(); },
  ligneSave: async () => {
    const l = lignesPlan(S.plan).find((x) => x.id === UI.sheet.id); if (!l) return;
    const nom = $('#l-nom').value.trim(); if (!nom) return toast('Donne un nom à l’action.');
    const cb = $('#form-ligne [data-act="opCompte"][aria-pressed="true"]');
    l.nom = nom; l.compte = cb ? cb.dataset.c : 'pea'; l.poche = l.compte === 'crypto' ? 'crypto' : 'actions';
    S.port.ops.forEach((o) => { if (o.l === l.id) o.p = l.poche; });
    UI.sheet = null; render(); await save('portefeuille', S.port); await save('plan', S.plan, `${nom} enregistrée`);
  },
  ligneDel: async (el) => {
    if (!armed(el)) return; const id = UI.sheet.id; const p = S.plan;
    p.bourse.lignes = lignesPlan(p).filter((x) => x.id !== id); p.evenements.forEach((e) => { if (e.ligne === id) e.ligne = ''; });
    S.port.ops = S.port.ops.filter((o) => o.l !== id); delete S.port.vals[id];
    UI.sheet = null; recompute(); render(); await save('plan', p); await save('portefeuille', S.port, 'Action supprimée');
  },

});
