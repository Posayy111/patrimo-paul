/* ===================== MES ACTIONS ===================== */
function normPort(x) { const o = x && Array.isArray(x.ops) ? x : { ops: [] }; o.vals = o.vals || {}; o.tr = o.tr || {}; return o; }
const nomCompte = (l) => (l.compte === 'cto' ? 'compte-titres' : l.compte === 'crypto' ? 'crypto' : 'PEA');
const pctS = (x) => (x > 0.0005 ? '+' : '') + pct(x);
const sens = (x) => (x >= 0 ? 'up' : 'down');
/* S&P 500 et Pays émergents : alimentés par les versements du mois, toujours en tête de « Mes actions » */
const LIGNES_DCA = [{ id: 'sp500', nom: 'S&P 500', compte: 'pea', poche: 'actions', dca: true }, { id: 'em', nom: 'Pays émergents', compte: 'pea', poche: 'actions', dca: true }];
function lignesPort(plan) { return LIGNES_DCA.concat(lignesPlan(plan)); }
function idLigne(nom, LG) {
  let id = nom.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'ligne';
  while (LG.some((x) => x.id === id) || ['sp500', 'em', 'crypto'].includes(id)) id += '2';
  return id;
}
/* Versements du plan et achats ou ventes hors plan, jusqu'au mois k */
function fluxLigne(id, k) {
  const f = []; const lie = idBtcLie(S.plan) === id; const dca = LIGNES_DCA.some((x) => x.id === id);
  Object.keys(S.bourse).forEach((m) => {
    if (m > k) return; const d = S.bourse[m];
    const v = n0(dca ? d[id] : d['l_' + id]); if (v) f.push({ k: m, m: v, fr: 0 });
    if (lie && n0(d.btc)) f.push({ k: m, m: n0(d.btc), fr: 0 });
    if (lie && n0(d.btcVente)) f.push({ k: m, m: -n0(d.btcVente), fr: 0 });
  });
  S.port.ops.forEach((o) => { if (o.l === id && o.k <= k) f.push({ k: o.k, m: (o.t === 'vente' ? -1 : 1) * n0(o.m), fr: n0(o.fr) }); });
  return f;
}
/* Valeur : dernière valeur saisie, plus les achats et ventes qui ont suivi ; sinon le prix d'achat */
function etatLigne(l, k) {
  const vals = {};
  Object.keys(S.releves).forEach((m) => { const v = n0((S.releves[m].comptes || {})['l_' + l.id]); if (v > 0) vals[m] = v; });
  Object.assign(vals, S.port.vals[l.id] || {});
  return positionLigne(fluxLigne(l.id, k), vals, S.port.tr[l.id] || {}, k);
}
function lignesMois(k) {
  return lignesPort(S.plan).map((l) => ({ l, e: etatLigne(l, k) })).filter((x) => !x.l.dca || x.e.achats > 0 || x.e.valeur >= 0.5 || x.e.kt)
    .sort((a, b) => (a.e.valeur < 0.5) - (b.e.valeur < 0.5) || b.e.valeur - a.e.valeur);
}
const fq = (q) => String(Math.round(n0(q) * 1e6) / 1e6).replace('.', ',');
const perfTxt = (e) => `${eurS(e.pv)} · ${pctS(e.pct)}`;
function ligneRow(l, e) {
  const sold = e.achats > 0 && e.valeur < 0.5;
  const c = nomCompte(l); const cc = c.charAt(0).toUpperCase() + c.slice(1);
  const sub = sold ? `${cc} · vendue` : `${cc} · investi ${eur(e.investi)}${e.pru ? ` · PRU ${eur2(e.pru)}` : ''}`;
  const right = sold ? `<div class="${sens(e.realise)}">${eurS(e.realise)}</div><div class="tiny">réalisé</div>`
    : `<div>${e.saisi ? '' : '≈ '}${eur(e.valeur)}</div>${e.investi > 0 && e.kv ? `<div class="tiny ${sens(e.pv)}">${perfTxt(e)}</div>` : ''}`;
  return `<div class="row tap" data-act="ligneEdit" data-id="${esc(l.id)}"><div class="l"><h3>${esc(l.nom)}</h3><div class="tiny">${sub}</div></div><div class="r">${right}</div></div>`;
}
/* Chiffres clés : valeur, plus-value latente, investi, réalisé */
function chiffres(cases) { return `<div class="porte-g">${cases.filter(Boolean).map(([t, v, cl]) => `<div><span>${t}</span><b class="${cl || ''}">${v}</b></div>`).join('')}</div>`; }
function vueMesActions(k) {
  const tout = lignesMois(k);
  const comptes = ['pea', 'cto', 'crypto'].filter((c) => tout.some((x) => (x.l.compte || 'pea') === c));
  const f = comptes.includes(UI.portF) ? UI.portF : 'tout';
  const list = tout.filter((x) => f === 'tout' || (x.l.compte || 'pea') === f);
  const sum = (key) => list.reduce((t, x) => t + x.e[key], 0);
  const V = sum('valeur'), I = sum('investi'), R = sum('realise'), PV = V - I;
  const filtres = comptes.length > 1 ? `<div class="chips" role="group" aria-label="Compte">${[['tout', 'Tout']].concat(comptes.map((c) => [c, ({ pea: 'PEA', cto: 'Compte-titres', crypto: 'Crypto' })[c]])).map(([c, t]) => `<button class="chip-r" data-act="portF" data-c="${c}" aria-pressed="${c === f}">${t}</button>`).join('')}</div>` : '';
  const carte = list.length ? `<div class="group pad porte">
      <p class="tiny">Au ${finMois(k)}${list.every((x) => x.e.saisi || x.e.valeur < 0.5) ? '' : ', ≈ : valeur estimée depuis ta dernière saisie'}</p>
      <p class="porte-v num">${eur(V)}</p>
      <p class="${sens(PV)}">${eurS(PV)} · ${pctS(I > 0.005 ? PV / I : 0)} <span class="tiny">latent</span></p>
      ${chiffres([['Investi', eur(I)], Math.abs(R) >= 0.5 && ['Réalisé', eurS(R), sens(R)]])}
    </div>` : '';
  return `<h2>Mes actions</h2>
    ${carte}${filtres}
    ${list.length ? `<div class="group porte-l">${list.map(({ l, e }) => ligneRow(l, e)).join('')}</div>` : ''}
    <div class="btns"><button class="btn ghost" data-act="opNew">Acheter ou vendre</button>${tout.some((x) => x.e.valeur >= 0.5) ? '<button class="btn ghost" data-act="valsEdit">Mettre à jour les valeurs</button>' : ''}</div>`;
}
/* Historique d'une ligne : opérations, versements du plan, chiffres recopiés de Trade Republic */
function histoLigne(l) {
  const lie = idBtcLie(S.plan) === l.id; const it = (k, n, l2, r) => ({ k, n, html: `<div class="row"><div class="l">${moisLong(k)}<div class="tiny">${l2}</div></div><div class="r">${r}</div></div>` });
  const ops = S.port.ops.filter((o) => o.l === l.id).map((o) => it(o.k, n0(o.n), [o.t === 'vente' ? 'Vente' : 'Achat', n0(o.fr) ? `frais ${eur2(o.fr)}` : '', o.prov ? (o.t === 'vente' ? 'remis sur tes provisions' : 'pris sur tes provisions') : ''].filter(Boolean).join(', '),
    `${o.t === 'vente' ? '−' : ''}${eur2(o.m)}<div><button class="link small" data-act="opDel" data-id="${esc(o.id)}">Supprimer</button></div>`));
  const plan = Object.keys(S.bourse).map((m) => { const d = S.bourse[m]; const v = n0(l.dca ? d[l.id] : d['l_' + l.id]) + (lie ? n0(d.btc) - n0(d.btcVente) : 0); return v ? it(m, 0, 'Versement du plan', (v < 0 ? '−' : '') + eur2(Math.abs(v))) : null; }).filter(Boolean);
  const tr = Object.keys(S.port.tr[l.id] || {}).map((m) => { const t = S.port.tr[l.id][m]; return it(m, 1e15, 'Chiffres Trade Republic', `${fq(t.q)} × ${eur2(t.pru)}`); });
  return ops.concat(plan, tr).sort((a, b) => (a.k < b.k ? 1 : a.k > b.k ? -1 : b.n - a.n)).map((x) => x.html).join('');
}
function sheetLigne(l, k) {
  const e = etatLigne(l, k); const totV = lignesMois(k).reduce((t, x) => t + x.e.valeur, 0);
  const c = nomCompte(l); const cc = c.charAt(0).toUpperCase() + c.slice(1); const h = histoLigne(l); const t = (S.port.tr[l.id] || {})[k];
  return `<div class="porte"><p class="tiny">${cc}${e.kv ? `, valeur au ${finMois(e.kv)}` : ', valeur au prix d’achat'}</p>
    <p class="porte-v num">${eur2(e.valeur)}</p>
    ${e.investi > 0 && e.kv ? `<p class="${sens(e.pv)}">${perfTxt(e)} <span class="tiny">latent</span></p>` : ''}
    ${chiffres([['Investi', eur2(e.investi)], ['Réalisé', eurS(e.realise), Math.abs(e.realise) >= 0.5 ? sens(e.realise) : ''], ['Frais payés', eur2(e.frais)], ['Poids', totV > 0 ? pct(e.valeur / totV, 0) : '—'],
      e.q && ['Titres', fq(e.q)], e.pru && ['PRU', eur2(e.pru)]])}</div>
    ${e.trAncien ? `<p class="warn">Titres et PRU au ${finMois(e.kt)} : tu as acheté ou vendu depuis, recopie-les depuis Trade Republic.</p>` : ''}
    <div class="btns two"><button class="btn ghost" data-act="opNew" data-l="${esc(l.id)}" data-t="achat">Acheter</button><button class="btn ghost" data-act="opNew" data-l="${esc(l.id)}" data-t="vente">Vendre</button></div>
    <details class="later"${t ? ' open' : ''}><summary>Selon Trade Republic</summary>
      <div class="group" id="form-tr">${fNum('trQ', 'Nombre de titres', t ? t.q : 0, { unit: 'titres', dec: true, vide: true })}${fNum('trPru', 'Prix d’acquisition moyen', t ? t.pru : 0, { vide: true })}${fNum('trCours', 'Cours', 0, { vide: true, hint: 'Facultatif : la valeur devient titres × cours.' })}</div>
      <p class="tiny">Recopie les chiffres de ta position au ${finMois(k)}, après tes ordres du mois. Ils remplacent l’investi calculé.</p>
      <div class="btns"><button class="btn ghost" data-act="trSave">Enregistrer les chiffres</button>${t ? '<button class="btn danger" data-act="trDel">Effacer les chiffres de ce mois</button>' : ''}</div>
    </details>
    ${h ? `<p class="sort-date">Historique</p><div class="group">${h}</div>` : ''}
    ${l.dca ? '' : `<p class="sort-date">L’action</p><div id="form-ligne">
      <input id="l-nom" class="in txt" value="${esc(l.nom)}" aria-label="Nom de l’action" autocomplete="off">
      <div class="days">${choixComptes(l.compte || 'pea')}</div></div>
      <div class="btns"><button class="btn" data-act="ligneSave">Enregistrer</button><button class="btn danger" data-act="ligneDel">Supprimer l’action</button></div>`}`;
}
const choixComptes = (cur) => ['pea', 'cto', 'crypto'].map((c) => `<button data-act="opCompte" data-c="${c}" aria-pressed="${cur === c}">${({ pea: 'PEA', cto: 'Compte-titres', crypto: 'Crypto' })[c]}</button>`).join('');
function sheetBourse(k) {
  const s = UI.sheet; const LG = lignesPort(S.plan);
  const top = (t) => `<div class="sheet-bg" data-act="sheetClose"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(t)}"><div class="sheet-h"><b>${esc(t)}</b><button class="x" data-act="sheetClose" aria-label="Fermer">×</button></div>`;
  if (s.type === 'vals') {
    const act = LG.map((l) => ({ l, e: etatLigne(l, k) })).filter((x) => x.e.valeur >= 0.5 || x.e.saisi);
    return top(`Valeurs au ${finMois(k)}`) + `<div class="group" id="form-vals">${act.map(({ l, e }) => fNum('v_' + l.id, l.nom, Math.round(e.valeur * 100) / 100, { pre: !e.saisi, hint: e.saisi ? '' : (e.kv ? `Reprise du ${finMois(e.kv)}` : 'Prix d’achat') })).join('')}</div>
      <div class="btns"><button class="btn" data-act="valsSave">Enregistrer</button></div></div>`;
  }
  if (s.type === 'ligne') {
    const l = LG.find((x) => x.id === s.id); if (!l) return '';
    return top(l.nom) + sheetLigne(l, k) + '</div>';
  }
  const t = s.t || 'achat'; const v = t === 'vente'; const sel = s.l || (LG.length === 1 ? LG[0].id : null);
  const titre = moisLong(k).charAt(0).toUpperCase() + moisLong(k).slice(1);
  return top(titre) + `<div class="days" style="margin-top:0"><button data-act="opType" data-t="achat" aria-pressed="${!v}">Achat</button><button data-act="opType" data-t="vente" aria-pressed="${v}"${LG.length ? '' : ' disabled'}>Vente</button></div>
    <div class="unit" data-u="€" style="margin-top:10px"><input id="o-m" class="in big" inputmode="decimal" autocomplete="off" placeholder="0,00" aria-label="Montant"></div>
    ${LG.length ? `<div class="chips" role="group" aria-label="Action">${LG.map((l) => `<button class="chip-r" data-act="opLigne" data-id="${esc(l.id)}" aria-pressed="${l.id === sel}">${esc(l.nom)}</button>`).join('')}</div>` : ''}
    <div id="o-nouv"${v ? ' hidden' : ''}><input id="o-nom" class="in txt" style="margin-top:10px" autocomplete="off" enterkeyhint="done" placeholder="${LG.length ? 'Ou une nouvelle action' : 'Nom de l’action'}" aria-label="Nouvelle action">
      <div class="days" id="o-compte"${LG.length ? ' hidden' : ''}>${choixComptes('pea')}</div></div>
    <label class="check"><input type="checkbox" id="o-fr" checked><span>Frais de ${eur2(FRAIS_ORDRE)}</span></label>
    <label class="check"><input type="checkbox" id="o-prov"${v ? ' checked' : ''}><span id="o-prov-l">${v ? 'Remis sur mes provisions' : 'Pris sur mes provisions'}</span></label>
    <label class="check" id="o-tout-w"${v ? '' : ' hidden'}><input type="checkbox" id="o-tout"><span>Tout vendu</span></label>
    <div class="btns"><button class="btn" data-act="opSave">Enregistrer</button></div></div>`;
}


Object.assign(ACT, {
  /* Mes actions */
  portF: (el) => { UI.portF = el.dataset.c; render(); },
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
    $('#o-fr').checked = !LIGNES_DCA.some((x) => x.id === el.dataset.id);
  },
  opCompte: (el) => { $$('button', el.parentElement).forEach((b) => b.setAttribute('aria-pressed', b === el ? 'true' : 'false')); },
  opSave: async () => {
    const s = UI.sheet; const k = UI.mois; const t = s.t || 'achat'; const p = S.plan;
    const m = Math.round(pn($('#o-m').value) * 100) / 100; if (m <= 0) return toast('Indique un montant.');
    p.bourse.lignes = lignesPlan(p).slice(); const LG = p.bourse.lignes;
    const nom = t === 'achat' && $('#o-nom') ? $('#o-nom').value.trim() : '';
    let l = null, neuve = false;
    if (nom) {
      l = lignesPort(p).find((x) => x.nom.toLowerCase() === nom.toLowerCase());
      if (!l) { const cb = $('#o-compte [aria-pressed="true"]'); const cpt = cb ? cb.dataset.c : 'pea'; l = { id: idLigne(nom, LG), nom, poche: cpt === 'crypto' ? 'crypto' : 'actions', compte: cpt }; LG.push(l); neuve = true; }
    } else { const b = $('[data-act="opLigne"][aria-pressed="true"]'); l = b ? lignesPort(p).find((x) => x.id === b.dataset.id) : null; }
    if (!l) return toast('Choisis une action ou donne un nom.');
    const fr = $('#o-fr').checked ? FRAIS_ORDRE : 0;
    S.port.ops.push({ id: newId('o'), k, l: l.id, t, m, fr, p: l.compte === 'crypto' ? 'crypto' : 'actions', prov: $('#o-prov').checked, n: Date.now() });
    if (t === 'vente' && $('#o-tout').checked) (S.port.vals[l.id] = S.port.vals[l.id] || {})[k] = 0;
    UI.sheet = null; render();
    let ok = true; if (neuve) ok = await save('plan', p); ok = (await save('portefeuille', S.port)) && ok;
    if (ok) toast(`${t === 'vente' ? 'Vente' : 'Achat'} ${l.nom} : ${eur2(m)}${fr ? ` + ${eur2(fr)} de frais` : ''}`);
  },
  opDel: async (el) => { if (!armed(el)) return; const id = el.dataset.id; S.port.ops = S.port.ops.filter((o) => o.id !== id); render(); await save('portefeuille', S.port, 'Opération supprimée'); },
  valsEdit: () => { UI.sheet = { type: 'vals' }; render(); },
  valsSave: async () => {
    const k = UI.mois; const f = readForm($('#form-vals')); let n = 0;
    lignesPort(S.plan).forEach((l) => {
      const v = f['v_' + l.id]; if (v === undefined) return; const e = etatLigne(l, k);
      if (e.saisi || Math.abs(v - e.valeur) > 0.005) { (S.port.vals[l.id] = S.port.vals[l.id] || {})[k] = Math.round(v * 100) / 100; n++; }
    });
    UI.sheet = null; render();
    if (n) await save('portefeuille', S.port, `Valeurs au ${finMois(k)} enregistrées`); else toast('Aucune valeur modifiée');
  },
  trSave: async () => {
    const id = UI.sheet.id; const k = UI.mois; const f = readForm($('#form-tr'));
    if (f.trQ <= 0 || f.trPru <= 0) return toast('Indique le nombre de titres et le prix d’acquisition moyen.');
    (S.port.tr[id] = S.port.tr[id] || {})[k] = { q: f.trQ, pru: Math.round(f.trPru * 10000) / 10000 };
    if (f.trCours > 0) (S.port.vals[id] = S.port.vals[id] || {})[k] = Math.round(f.trQ * f.trCours * 100) / 100;
    render(); await save('portefeuille', S.port, 'Chiffres Trade Republic enregistrés');
  },
  trDel: async (el) => {
    if (!armed(el)) return; const id = UI.sheet.id; const tr = S.port.tr[id] || {}; delete tr[UI.mois]; if (!Object.keys(tr).length) delete S.port.tr[id];
    render(); await save('portefeuille', S.port, 'Chiffres effacés');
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
    S.port.ops = S.port.ops.filter((o) => o.l !== id); delete S.port.vals[id]; delete S.port.tr[id];
    UI.sheet = null; recompute(); render(); await save('plan', p); await save('portefeuille', S.port, 'Action supprimée');
  },

});
