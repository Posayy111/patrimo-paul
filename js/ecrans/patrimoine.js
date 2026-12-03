/* ===================== RELEVÉ TRIMESTRIEL ===================== */
function relBornes() { const p = S.plan; return { a: M.add(p.debut, -1), b: p.fin }; }

/* Courbe : tes relevés comparés au plan, depuis le départ */
function courbeSVG(p) {
  const ks = Object.keys(S.releves).sort(); if (!ks.length) return '';
  const start = M.add(p.debut, -1); const lastK = ks[ks.length - 1] > today() ? ks[ks.length - 1] : today();
  const end = M.clamp(M.add(lastK, 2), start, p.fin); const ms = M.list(start, end); const n = ms.length; if (n < 2) return '';
  const planV = ms.map((m) => { const x = planAt(p, S.byKey, m); return x ? x.total : null; });
  const real = ks.filter((m) => m >= start && m <= end).map((m) => ({ i: M.diff(start, m), v: releveParPoche(S.releves[m]).horsCourant }));
  const vals = planV.filter((v) => v != null).concat(real.map((r) => r.v));
  let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.2 || hi * 0.05 || 1; lo = Math.max(0, lo - pad); hi += pad;
  const W = 1000, H = 380, L = 104, R = 24, T = 22, B = 54;
  const X = (i) => L + (i / (n - 1)) * (W - L - R); const Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let grid = '';
  [0, 0.5, 1].forEach((f) => { const v = lo + (hi - lo) * f; const y = Y(v).toFixed(1); grid += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" style="stroke:var(--line)" stroke-width="1.5"/><text x="${L - 12}" y="${(+y + 9).toFixed(1)}" text-anchor="end" font-size="26" style="fill:var(--ink-3)">${kEur(v)}</text>`; });
  const every = n > 9 ? 3 : 1; let xt = '';
  ms.forEach((m, i) => { if (i % every && i !== n - 1) return; xt += `<text x="${X(i).toFixed(1)}" y="${H - 16}" text-anchor="middle" font-size="26" style="fill:var(--ink-3)">${MOIS_C[M.month(m) - 1]}</text>`; });
  const planPts = planV.map((v, i) => (v == null ? null : `${X(i).toFixed(1)},${Y(v).toFixed(1)}`)).filter(Boolean).join(' ');
  const realPts = real.map((r) => `${X(r.i).toFixed(1)},${Y(r.v).toFixed(1)}`).join(' ');
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ton patrimoine réel comparé au plan">${grid}<polyline points="${planPts}" fill="none" style="stroke:var(--ink-3)" stroke-width="3" stroke-dasharray="10 9"/>${real.length > 1 ? `<polyline points="${realPts}" fill="none" style="stroke:var(--accent)" stroke-width="4"/>` : ''}${real.map((r) => `<circle cx="${X(r.i).toFixed(1)}" cy="${Y(r.v).toFixed(1)}" r="9" style="fill:var(--surface);stroke:var(--accent)" stroke-width="4"/>`).join('')}${xt}</svg>`;
  return `<div class="chart" style="margin-top:12px">${svg}</div><p class="tiny" style="margin:6px 2px 0">Trait plein : tes relevés. Pointillés : le plan.</p>`;
}
function scrPatrimoine() {
  const p = S.plan; const { a, b } = relBornes(); const k = moisEcran(a, b);
  const saved = S.releves[k];
  const prevK = Object.keys(S.releves).filter((x) => x < k).sort().pop(); const prev = prevK ? S.releves[prevK] : null;
  const pk = S.byKey[k] || planAt(p, S.byKey, k); const src = saved || prev;
  const fields = COMPTES.map((c) => {
    if (c.k === 'trAttente') return '';
    if (c.k === 'trEspeces') { const t = src ? n0(src.comptes.trEspeces) + n0(src.comptes.trAttente) : 0; return fNum('trTotal', 'TR Espèces', t, { pre: !saved, hint: `Dont ${eur(Math.min(t, Math.max(0, pk ? pk.attente : 0)))} à investir selon le plan, le reste en provisions.` }); }
    const v = saved ? n0(saved.comptes[c.k]) : (prev ? n0(prev.comptes[c.k]) : 0);
    return fNum(c.k, c.l, v, { pre: !saved, hint: saved && prev ? `Relevé précédent : ${eur(prev.comptes[c.k])}` : '' });
  }).join('');

  let bilan = '';
  if (saved) {
    const pr = releveParPoche(saved); const pv = planAt(p, S.byKey, k);
    bilan = `<div class="group" style="margin-top:16px">${POCHES.map((x) => `<div class="row"><div class="l">${pocheDot(x)} ${esc(POCHE_LABEL[x])}</div><div class="r">${eur(pr[x])}<div class="tiny">plan ${pv ? eur(pv[x]) : '—'}</div></div></div>`).join('')}</div>`;
  }
  const ks = Object.keys(S.releves).sort().reverse();
  const hist = ks.map((x) => {
    const pr = releveParPoche(S.releves[x]); const pv = planAt(p, S.byKey, x); const e = pv && pv.total ? (pr.horsCourant - pv.total) / pv.total : 0;
    return `<tr data-act="goMois" data-k="${x}"${x === k ? ' class="sel"' : ''}><td>${finMois(x)}</td><td>${eur(pr.horsCourant)}</td><td>${pv ? eur(pv.total) : '—'}</td><td class="${e >= 0 ? 'up' : 'down'}">${pct(e)}</td></tr>`;
  }).join('');

  return `<div class="screen">
    ${head('Relevé')}
    ${stepper(k, saved ? 'Enregistré' : 'À saisir', a, `Au ${finMois(k)}`)}
    ${saved && saved.note ? `<p class="tiny" style="margin:-6px 0 10px">${esc(saved.note)}</p>` : ''}
    <div id="form-rel"><div class="group">${fields}</div></div>
    <div class="btns"><button class="btn" data-act="saveRel">Enregistrer le relevé</button>${saved ? '<button class="btn danger" data-act="delRel">Effacer ce relevé</button>' : ''}</div>
    ${bilan}
    ${hist ? `<details class="later" style="margin-top:18px"><summary>Historique</summary><div class="scroll-x"><table class="tbl"><thead><tr><th>Date</th><th>Hors comptes courants</th><th>Plan</th><th>Écart</th></tr></thead><tbody>${hist}</tbody></table></div></details>` : ''}
  </div>`;
}


Object.assign(ACT, {
  /* Relevés */
  saveRel: async () => {
    const k = UI.mois; const f = readForm($('#form-rel')); const comptes = {}; COMPTES.forEach((c) => { comptes[c.k] = n0(f[c.k]); });
    const pk = S.byKey[k] || planAt(S.plan, S.byKey, k); const tot = n0(f.trTotal); const att = Math.min(tot, Math.max(0, pk ? pk.attente : 0));
    comptes.trAttente = Math.round(att * 100) / 100; comptes.trEspeces = Math.round((tot - att) * 100) / 100; const old = (S.releves[k] || {}).comptes || {}; Object.keys(old).forEach((x) => { if (x.indexOf('l_') === 0) comptes[x] = old[x]; });
    const data = Object.assign({}, S.releves[k] || {}, { k, comptes, savedAt: new Date().toISOString() });
    S.releves[k] = data;
    if (await save('releve-' + k, data, `Relevé du ${finMois(k)} enregistré`)) render();
  },
  delRel: async (el) => { if (!armed(el)) return; const k = UI.mois; delete S.releves[k]; await remove('releve-' + k, 'Relevé effacé'); render(); },

});
