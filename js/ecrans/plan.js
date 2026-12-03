/* ===================== PLAN ===================== */
function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, x)))); const f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }

function chartSVG(p, rows, selK) {
  const W = 1000, H = 540, L = 96, Rm = 18, T = 18, B = 64; const n = rows.length; if (!n) return '';
  const realPts = Object.keys(S.releves).sort().map((k) => ({ k, v: releveParPoche(S.releves[k]).horsCourant }));
  const maxV = Math.max(1, ...rows.map((r) => r.total), ...realPts.map((x) => x.v)) * 1.05;
  const step = niceStep(maxV / 4); const top = Math.ceil(maxV / step) * step;
  const X = (i) => L + (Math.max(0, Math.min(n - 1, i)) / Math.max(1, n - 1)) * (W - L - Rm);
  const Y = (v) => T + (1 - v / top) * (H - T - B);
  const idx = (k) => M.diff(p.debut, k);
  let grid = '';
  for (let v = 0; v <= top + 0.5; v += step) { const y = Y(v).toFixed(1); grid += `<line x1="${L}" x2="${W - Rm}" y1="${y}" y2="${y}" style="stroke:var(--line)" stroke-width="1.5"/><text x="${L - 12}" y="${(+y + 9).toFixed(1)}" text-anchor="end" font-size="26" style="fill:var(--ink-3)">${kEur(v)}</text>`; }
  let acc = rows.map(() => 0); let areas = '';
  POCHES.forEach((po) => {
    const lower = acc.slice(); acc = acc.map((a, i) => a + Math.max(0, rows[i][po]));
    const up = acc.map((a, i) => `${X(i).toFixed(1)},${Y(a).toFixed(1)}`).join(' ');
    const lo = lower.map((a, i) => `${X(i).toFixed(1)},${Y(a).toFixed(1)}`).reverse().join(' ');
    areas += `<polygon points="${up} ${lo}" style="fill:var(--c-${po});opacity:.92"/>`;
  });
  let xt = ''; const y0 = M.year(p.debut), y1 = M.year(p.fin); const every = y1 - y0 > 6 ? 2 : 1;
  for (let y = y0 + 1; y <= y1; y++) { if ((y - y0) % every) continue; const i = idx(M.key(y, 1)); if (i < 0 || i >= n) continue; xt += `<text x="${X(i).toFixed(1)}" y="${H - 22}" text-anchor="middle" font-size="26" style="fill:var(--ink-3)">${y}</text>`; }
  let real = ''; const rp = realPts.filter((x) => idx(x.k) >= -1 && idx(x.k) < n);
  if (rp.length > 1) real += `<polyline points="${rp.map((x) => `${X(idx(x.k)).toFixed(1)},${Y(x.v).toFixed(1)}`).join(' ')}" fill="none" style="stroke:var(--ink)" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/>`;
  real += rp.map((x) => `<circle cx="${X(idx(x.k)).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="9" style="fill:var(--surface);stroke:var(--ink)" stroke-width="4"/>`).join('');
  const sx = X(idx(selK)).toFixed(1);
  const sel = `<line x1="${sx}" x2="${sx}" y1="${T}" y2="${H - B}" style="stroke:var(--ink)" stroke-width="2.5"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Projection du patrimoine, touche pour choisir un mois" data-act="chart" data-l="${L}" data-r="${Rm}" data-n="${n}">${grid}${areas}${real}${sel}${xt}</svg>`;
}

function scrPlan() {
  if (UI.plus === 'sync') return scrSync();
  if (UI.plus === 'reglages') return scrReglages();
  if (UI.plus === 'vie') return scrVie();
  if (UI.plus === 'sauvegarde') return scrSauvegarde();
  if (UI.plus === 'apropos') return scrApropos();
  if (UI.plus) return scrPlanMenu();
  if (UI.edit && UI.edit.type === 'phase') return scrPhaseEdit();
  if (UI.edit && UI.edit.type === 'event') return scrEventEdit();
  const v = UI.planView;
  const seg = `<div class="seg" role="group" aria-label="Vue du plan">${[['projection', 'Projection'], ['budget', 'Phases'], ['evenements', 'Événements'], ['calendrier', 'Calendrier']].map(([kk, l]) => `<button data-act="planView" data-v="${kk}" aria-pressed="${v === kk}">${l}</button>`).join('')}</div>`;
  const body = v === 'budget' ? viewBudget() : v === 'evenements' ? viewEvents() : v === 'calendrier' ? viewCalendrier() : viewProjection();
  return `<div class="screen">${head('Mon plan', '<button class="head-link" data-act="plus" data-v="menu">Réglages</button>')}${seg}${body}</div>`;
}
function scrPlanMenu() {
  const item = (k, t, d) => `<div class="row tap" data-act="plus" data-v="${k}"><div class="l"><h3>${t}</h3><div class="tiny">${d}</div></div></div>`;
  return `<div class="screen">${back('Plan')}${head('Réglages', badge())}
    <div class="group">
      ${item('vie', 'Dates de vie', 'Départ, mariage, achat : le plan suit')}
      ${item('reglages', 'Réglages du plan', 'Soldes de départ, rendements, plafonds, dates clés')}
      ${item('sauvegarde', 'Sauvegarde et export', 'Excel, sauvegarde complète, restauration')}
      ${HORS_CLAUDE ? item('sync', 'Synchronisation', S.fb ? 'Firebase, entre tes appareils' : 'Firebase, à configurer') : ''}
      ${item('apropos', 'À propos', 'Tes données, nouveautés, avertissement')}
    </div>${pied()}</div>`;
}

function viewProjection() {
  const p = S.plan; const tk = M.clamp(today(), p.debut, p.fin);
  const k = UI.selK || M.clamp(M.key(M.year(tk), 12), p.debut, p.fin); UI.selK = k;
  const r = S.byKey[k]; const ph = phaseFor(p, k); const relHere = S.releves[k];
  const years = []; for (let y = M.year(p.debut); y <= M.year(p.fin); y++) { const kk = M.clamp(M.key(y, 12), p.debut, p.fin); if (!years.includes(kk)) years.push(kk); }
  const tbl = years.map((kk) => { const x = S.byKey[kk]; return `<tr data-act="selK" data-k="${kk}"${kk === k ? ' class="sel"' : ''}><td>${M.month(kk) === 12 ? M.year(kk) : mois(kk)}</td><td>${eur(x.total)}</td><td>${eur(x.garanti)}</td><td>${eur(x.actions)}</td><td>${eur(x.av)}</td><td>${eur(x.crypto)}</td><td>${pct(x.risque, 0)}</td></tr>`; }).join('');
  return `
    <div class="chart">${chartSVG(p, S.rows, k)}</div>
    <p class="tiny" style="margin:8px 2px 0">Cercles : tes relevés.</p>
    <h2>${moisLong(k)}</h2>
    <p class="muted small" style="margin-top:-4px">${esc(ph.nom)}</p>
    <div class="group">
      ${POCHES.map((x) => `<div class="row"><div class="l">${pocheDot(x)} ${esc(POCHE_LABEL[x])}</div><div class="r">${eur(r[x])}</div></div>`).join('')}
      <div class="row total"><div class="l">Total projeté</div><div class="r">${eur(r.total)}</div></div>
      ${relHere ? `<div class="row"><div class="l">Relevé réel, hors comptes courants</div><div class="r">${eur(releveParPoche(relHere).horsCourant)}</div></div>` : ''}
      <div class="row"><div class="l">Part risquée (actions et crypto)</div><div class="r">${pct(r.risque, 0)}</div></div>
      <div class="row"><div class="l">Crypto dans le patrimoine</div><div class="r">${pct(r.cryptoPct)}</div></div>
      <div class="row"><div class="l">Épargne du mois</div><div class="r">${eur(r.epargne)}</div></div>
    </div>
    <h2>Année par année</h2>
    <div class="scroll-x"><table class="tbl"><thead><tr><th>Fin</th><th>Total</th><th>Livrets</th><th>PEA</th><th>Ass.-vie</th><th>Crypto</th><th>Risque</th></tr></thead><tbody>${tbl}</tbody></table></div>
    <p class="tiny" style="margin-top:8px">Hypothèses par an : actions ${pct(p.taux.actions)}, livrets ${pct(p.taux.garantiAvecLEP)} puis ${pct(p.taux.garantiSansLEP)}, fonds euros ${pct(p.taux.av)}, crypto ${pct(p.taux.crypto, 0)}.</p>`;
}

function viewBudget() {
  const p = S.plan; const tk = M.clamp(today(), p.debut, p.fin);
  const ph = phaseFor(p, tk); const i = p.phases.indexOf(ph); const nxt = p.phases[i + 1];
  const nowTxt = today() < p.debut
    ? `Ton plan démarre en ${moisLong(p.debut)} : <b>${esc(p.phases[0].nom)}</b>.`
    : `Tu es en <b>${esc(ph.nom)}</b>${nxt ? `, jusqu’en ${moisLong(phaseFin(p, ph))}. Ensuite : ${esc(nxt.nom)}.` : '.'}`;
  return `<section class="frise" style="margin-top:4px">${frise(p, today() < p.debut ? p.debut : tk)}<p class="now-txt">${nowTxt}</p></section>
    <div class="group" style="margin-top:16px">${p.phases.map((x) => {
      const c = phaseCalc(x, x.debut); const fin = phaseFin(p, x);
      return `<div class="row tap" data-act="editPhase" data-id="${esc(x.id)}"><div class="l"><h3>${esc(x.nom)}</h3><div class="tiny">${mois(x.debut)} à ${mois(fin)}${x.logement ? ', ' + esc(x.logement) : ''}</div></div><div class="r"><div class="${c.epargne < 0 ? 'down' : ''}">${eur(c.epargne)}</div><div class="tiny">${pct(c.taux, 0)} épargné</div></div></div>`;
    }).join('')}</div>
    <div class="btns"><button class="btn ghost" data-act="addPhase">Ajouter une phase</button></div>
    <h2>Dates de vie</h2>
    <div class="group">${VIE.map((v) => { const d = vieDate(p, v.k); return `<div class="row tap" data-act="plus" data-v="vie" data-from="plan"><div class="l">${esc(v.l)}</div><div class="r">${d ? mois(d) : '<span class="tiny">À fixer</span>'}</div></div>`; }).join('')}</div>`;
}


Object.assign(ACT, {
  planView: (el) => { UI.planView = el.dataset.v; UI.edit = null; render(); },
  selK: (el) => { UI.selK = el.dataset.k; render(); },
  chart: (el, e) => {
    const svg = el.closest('svg'); const r = svg.getBoundingClientRect(); if (!r.width) return;
    const L = +svg.dataset.l, Rm = +svg.dataset.r, n = +svg.dataset.n; const vx = ((e.clientX - r.left) / r.width) * 1000;
    const i = Math.round(((vx - L) / (1000 - L - Rm)) * (n - 1));
    UI.selK = M.add(S.plan.debut, Math.max(0, Math.min(n - 1, i))); render();
  },
});
