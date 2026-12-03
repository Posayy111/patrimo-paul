/* ===================== ACCUEIL ===================== */
function frise(p, tk) {
  const start = p.debut; const lastStart = p.phases[p.phases.length - 1].debut;
  let end = M.add(lastStart, 18); if (end > p.fin) end = p.fin;
  const span = Math.max(1, M.diff(start, end) + 1); const W = 1000;
  const x = (k) => (M.diff(start, k) / span) * W;
  let defs = '', segs = '';
  p.phases.forEach((ph, i) => {
    const finK = phaseFin(p, ph); if (ph.debut > end) return;
    const a = x(ph.debut); const b = Math.min(W, x(M.add(finK, 1)));
    const cur = tk >= ph.debut && tk <= finK; const past = finK < tk;
    const col = cur ? 'var(--accent)' : past ? 'var(--ink-3)' : 'var(--accent-soft)';
    const last = i === p.phases.length - 1;
    if (last) defs += `<linearGradient id="fg"><stop offset="0.55" style="stop-color:${col};stop-opacity:1"/><stop offset="1" style="stop-color:${col};stop-opacity:0"/></linearGradient>`;
    segs += `<rect x="${(a + 2).toFixed(1)}" y="34" width="${Math.max(3, b - a - 4).toFixed(1)}" height="24" rx="6" style="fill:${last ? 'url(#fg)' : col}"><title>${esc(ph.nom)}</title></rect>`;
  });
  let ticks = '';
  for (let y = M.year(start) + 1; y <= M.year(end); y++) {
    const k = M.key(y, 1); if (k > end) break; const xx = x(k);
    ticks += `<line x1="${xx.toFixed(1)}" x2="${xx.toFixed(1)}" y1="62" y2="70" style="stroke:var(--ink-3)" stroke-width="2"/><text x="${xx.toFixed(1)}" y="98" text-anchor="middle" font-size="28" style="fill:var(--ink-3)">${y}</text>`;
  }
  const mk = M.clamp(tk, start, end); const mx = x(mk) + (W / span) / 2;
  const marker = `<path d="M${(mx - 10).toFixed(1)},4 L${(mx + 10).toFixed(1)},4 L${mx.toFixed(1)},20 Z" style="fill:var(--ink)"/><line x1="${mx.toFixed(1)}" x2="${mx.toFixed(1)}" y1="18" y2="62" style="stroke:var(--ink)" stroke-width="3"/>`;
  return `<svg viewBox="0 0 ${W} 104" role="img" aria-label="Frise des phases de vie"><defs>${defs}</defs>${segs}${ticks}${marker}</svg>`;
}

/* ---------- Bloc « Ce mois-ci » : les dates clés du mois ---------- */
function ceMois(p, k) {
  const cal = calendrier(p); const { y, m } = M.parse(k); const last = new Date(y, m, 0).getDate();
  const jl = (j) => (j === 1 ? '1er' : String(Math.min(j, last))) + '\u00a0' + MOIS_C[m - 1];
  const now = new Date(); const curK = M.key(now.getFullYear(), now.getMonth() + 1);
  const jourAuj = curK === k ? now.getDate() : (k < curK ? 99 : 0);
  const L = []; const add = (j, date, txt, go, fait) => L.push({ j, date, txt, go, fait, past: Math.floor(j) < jourAuj });
  const dep = S.depenses[k], bo = S.bourse[k], relK = S.releves[k];
  const c = moisCalc(p, k); const r = S.byKey[k]; const pv = boursePrevu(p, S.byKey, k); const o = pv ? ordres(p, pv) : null;

  p.evenements.forEach((e) => {
    const nb = Math.max(1, Math.round(n0(e.nbMois) || 1)); const i = M.diff(e.mois, k); if (i < 0 || i >= nb) return; const x = n0(e.montant) / nb;
    if (e.vers === 'sortie') add(20, 'Ce mois-ci', `${e.libelle} : ${eur(x)}`);
    else if (e.vers === 'actions' && e.ligne && e.ligne !== 'sp500' && e.ligne !== 'em') add(1.5, 'Dès réception', `Ordre ${nomLigne(e.ligne)} sur le PEA : ${eur(x)}`, { tab: 'bourse', k }, !!(bo && n0(bo['l_' + e.ligne]) > 0));
    else if (e.vers !== 'actions' && e.vers !== 'crypto') add(1, jl(1), `${e.libelle} : ${eur(x)}`);
  });

  if ([1, 4, 7, 10].includes(m) && M.list(M.add(k, -3), M.add(k, 3)).some((x) => x >= p.debut && x <= p.fin && moisCalc(p, x).caf > 0)) {
    add(2, 'Début ' + MOIS_C[m - 1], 'Déclaration trimestrielle CAF');
  }

  const meme = cal.jourCaf === cal.jourPaie; const parts = [];
  if (c.salaire > 0) parts.push('Paie du mois précédent');
  if (c.caf > 0 && meme) parts.push('CAF');
  if (c.autres > 0) parts.push('autres revenus');
  if (parts.length) { const t = parts.length === 1 ? parts[0] : parts.slice(0, -1).join(', ') + ' et ' + parts[parts.length - 1]; add(cal.jourPaie, jl(cal.jourPaie), t.charAt(0).toUpperCase() + t.slice(1), { tab: 'depenses', k }); }
  if (c.caf > 0 && !meme) add(cal.jourCaf, jl(cal.jourCaf), 'CAF du mois précédent', { tab: 'depenses', k });

  if (o && o.plans > 0) {
    const src = {}; pv.etapes.filter((e) => !e.ligne || ['sp500', 'em', 'crypto'].includes(e.ligne)).forEach((e) => { src[e.de] = (src[e.de] || 0) + e.montant; });
    const dont = Object.keys(src).map((d) => `${eur(src[d])} ${srcPhrase(d)}`);
    add(cal.jourPlans, jl(cal.jourPlans), `Plans d’épargne Trade Republic : ${eur(o.plans)}${dont.length ? `, dont ${dont.join(' et ')}` : ''}`, { tab: 'bourse', k }, !!bo);
  }

  add(last, jl(last), `Enregistrer tes dépenses ${deMoisSeul(k)}`, { tab: 'depenses', k }, !!dep);
  add(last + 0.1, jl(last), 'Saisir ton relevé', { tab: 'patrimoine', k }, !!relK);
  if (r && r.versAV > 0.5) add(last + 0.2, jl(last), `Excédent des provisions vers l’assurance-vie : ${eur(r.versAV)}`);
  return L.sort((a, b) => a.j - b.j);
}
function cmRows(list) {
  return list.map((l) => `<div class="row cm${l.fait === true ? ' done' : (l.fait === undefined && l.past ? ' past' : '')}${l.go ? ' tap' : ''}"${l.go ? ` data-act="goto" data-go="${esc(JSON.stringify(l.go))}"` : ''}><div class="cm-d">${esc(l.date)}</div><div class="l">${l.fait === true ? '<span class="cm-ok" aria-label="Fait">✓</span> ' : ''}${esc(l.txt)}</div></div>`).join('');
}
/* Cette semaine : les 7 prochains jours, et ce qui reste à faire du mois passé */
function semaine(p) {
  const now = new Date(); const d = now.getDate(); const tk = today();
  if (tk < p.debut) return ceMois(p, p.debut).slice(0, 5);
  if (tk > p.fin) return [];
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  let L = ceMois(p, tk).filter((l) => (l.j >= d && l.j <= d + 7) || (l.fait === false && l.j < d));
  const nk = M.add(tk, 1); if (d + 7 > last && nk <= p.fin) L = L.concat(ceMois(p, nk).filter((l) => l.j <= d + 7 - last));
  const pk = M.add(tk, -1); if (pk >= p.debut) L = ceMois(p, pk).filter((l) => l.fait === false).concat(L);
  return L;
}
function rappelSorties() {
  let n = 0; Object.values(S.sorties).forEach((s) => (s.items || []).forEach((x) => { if (n0(x.n) > n) n = n0(x.n); }));
  const jours = n ? Math.floor((Date.now() - n) / 864e5) : 0;
  return jours >= 7 ? { j: 0, date: 'Sorties', txt: `Rien de noté depuis ${jours} jours`, go: { tab: 'depenses', view: 'sorties' } } : null;
}

function alertsHTML(list) {
  const lab = (g) => ({ depenses: 'Ouvrir le budget', bourse: 'Ouvrir la page Bourse', patrimoine: 'Saisir le relevé', plan: g.view === 'evenements' ? 'Voir les événements' : 'Modifier ce budget', plus: 'Ouvrir les réglages' }[g.tab] || 'Ouvrir');
  const une = (a) => `<div class="alert ${a.n}"><h3>${esc(a.t)}</h3>${a.x ? `<p>${esc(a.x)}</p>` : ''}${a.go ? `<button class="link" data-act="goto" data-go="${esc(JSON.stringify(a.go))}">${lab(a.go)}</button>` : ''}</div>`;
  const now = list.filter((a) => !a.later), tard = list.filter((a) => a.later);
  let h = now.length ? `<div class="alerts">${now.map(une).join('')}</div>` : `<p class="calm">${tard.length ? 'Rien d’urgent ce mois-ci.' : 'Rien à signaler : ton plan tient la route.'}</p>`;
  if (tard.length) h += `<details class="later"><summary>Pour plus tard (${tard.length})</summary><div class="alerts">${tard.map(une).join('')}</div></details>`;
  return h;
}

function jalonHTML(j, tk, court) {
  const done = !!S.checklist.done[j.id]; const late = !done && j.mois < tk;
  return `<div class="jalon${done ? ' done' : ''}"><input type="checkbox" data-jalon="${esc(j.id)}" aria-label="Fait"${done ? ' checked' : ''}><div><div class="t">${esc(j.titre)}</div>${j.detail && !court ? `<div class="d">${esc(j.detail)}</div>` : ''}<div class="m${late ? ' late' : ''}">${late ? 'En retard, prévu en ' : ''}${mois(j.mois)}${j.ancre && !court ? `, ${esc(ecartTxt(j.ancre, j.ecart))}` : ''}</div></div></div>`;
}

function scrAccueil() {
  const p = S.plan;
  const rel = lastReleve(S.releves);
  let amt, when, delta = '', parts;
  if (rel) {
    const pr = releveParPoche(rel); amt = pr.total; when = `Patrimoine au ${finMois(rel.k)}`;
    const pv = planAt(p, S.byKey, rel.k);
    if (pv) { const e = pr.horsCourant - pv.total; delta = `<p class="delta ${e >= 0 ? 'up' : 'down'}">${eurS(e)}${pv.total ? ` (${pct(e / pv.total)})` : ''} par rapport au plan, hors comptes courants</p>`; }
    parts = ['garanti', 'actions', 'av', 'crypto', 'provisions', 'attente', 'courant'].map((x) => ({ p: x, v: pr[x] }));
  } else { amt = startTotal(p); when = 'Soldes de départ du plan'; parts = POCHES.map((x) => ({ p: x, v: n0(p.soldes[x]) })); }
  const al = alertes({ plan: p, rows: S.rows, byKey: S.byKey, releves: S.releves, depenses: S.depenses, bourse: S.bourse, today: today(), fmt: FMT });
  const sem = semaine(p); const rap = rappelSorties(); if (rap) sem.unshift(rap);
  const due = (p.jalons || []).filter((j) => !S.checklist.done[j.id] && j.mois <= today()).sort((a, b) => (a.mois < b.mois ? -1 : 1)).slice(0, 5);
  return `<div class="screen">
    ${head('Mon patrimoine', badge())}
    <section class="hero"><p class="when">${when}</p><p class="amount num">${nf0.format(Math.round(amt))}<small>€</small></p>${delta}</section>
    ${courbeSVG(p)}

    <h2>Répartition</h2>
    ${stackBar(parts)}${legend(parts)}

    <h2>Cette semaine</h2>
    ${sem.length ? `<div class="group">${cmRows(sem)}</div>` : ''}
    ${due.length ? `<div class="group"${sem.length ? ' style="margin-top:12px"' : ''}>${due.map((j) => jalonHTML(j, today(), true)).join('')}</div>` : ''}
    ${!sem.length && !due.length ? '<p class="calm">Rien de prévu cette semaine.</p>' : ''}
    <div class="btns"><button class="btn ghost" data-act="goto" data-go="${esc(JSON.stringify({ tab: 'plan', view: 'calendrier' }))}">Voir le calendrier</button></div>

    <h2>À surveiller</h2>
    ${alertsHTML(al)}
  </div>`;
}
