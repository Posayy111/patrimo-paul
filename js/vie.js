/* ---------- Dates de vie : ce qui suit le départ, le mariage et l'achat ---------- */
const VIE = [
  { k: 'depart', l: 'Départ de chez tes parents', court: 'Départ', a: 'au départ', le: 'le départ', de: 'ta date de départ' },
  { k: 'mariage', l: 'Mariage', court: 'Mariage', a: 'au mariage', le: 'le mariage', de: 'ta date de mariage' },
  { k: 'achat', l: 'Achat de ta résidence principale', court: 'Achat', a: 'à l’achat', le: 'l’achat', de: 'ta date d’achat' },
];
const vieDef = (k) => VIE.find((v) => v.k === k);
function vieDate(p, k) { const d = p.vie && p.vie.dates ? p.vie.dates[k] : ''; return M.valid(d) ? d : ''; }
function ecartTxt(ancre, ecart) {
  const v = vieDef(ancre); if (!v) return ''; const n = Math.round(n0(ecart));
  return n === 0 ? v.a : `${Math.abs(n)}\u00a0mois ${n < 0 ? 'avant' : 'après'} ${v.le}`;
}
/* Relie un objet à une date de vie : l'écart en mois est calculé depuis cette date */
function ancrer(o, ancre, k) {
  const d = ancre ? vieDate(S.plan, ancre) : '';
  if (d && M.valid(k)) { o.ancre = ancre; o.ecart = M.diff(d, k); } else { delete o.ancre; delete o.ecart; }
  return o;
}
function liensVie(p) {
  const L = [];
  p.phases.forEach((x) => { if (x.ancre) L.push({ type: 'phase', ref: x, nom: x.nom, ancre: x.ancre, ecart: n0(x.ecart), k: x.debut, set: (k) => { x.debut = k; } }); });
  p.evenements.forEach((x) => { if (x.ancre) L.push({ type: 'evenement', ref: x, nom: x.libelle, ancre: x.ancre, ecart: n0(x.ecart), k: x.mois, set: (k) => { x.mois = k; } }); });
  p.jalons.forEach((x) => { if (x.ancre) L.push({ type: 'etape', ref: x, nom: x.titre, ancre: x.ancre, ecart: n0(x.ecart), k: x.mois, set: (k) => { x.mois = k; } }); });
  const u = p.vie && p.vie.liens && p.vie.liens.urgence;
  if (u && u.ancre) L.push({ type: 'urgence', ref: u, nom: 'Fonds d’urgence atteint', ancre: u.ancre, ecart: n0(u.ecart), k: p.urgence.avant, set: (k) => { p.urgence.avant = k; } });
  return L;
}
/* Nouvelles positions pour des dates données, sans rien modifier */
function planifierVie(p, dates) {
  const lo = M.add(p.debut, 1);
  for (const v of VIE) {
    const d = dates[v.k];
    if (d && (!M.valid(d) || d < lo || d > p.fin)) return { err: `${v.l} : choisis un mois entre ${mois(lo)} et ${mois(p.fin)}.` };
  }
  const moves = liensVie(p).map((x) => ({ ...x, vers: dates[x.ancre] ? M.add(dates[x.ancre], x.ecart) : x.k }));
  const debuts = p.phases.map((ph) => { const m = moves.find((x) => x.ref === ph); return { ph, k: m ? m.vers : ph.debut }; });
  for (const d of debuts) {
    if (!d.ph.ancre) continue;
    if (d.k <= p.debut || d.k > p.fin) return { err: `La phase « ${d.ph.nom} » sortirait du plan, qui va ${deMoisC(p.debut)} à ${mois(p.fin)}.` };
    const autre = debuts.find((x) => x !== d && x.k === d.k);
    if (autre) return { err: `Les phases « ${d.ph.nom} » et « ${autre.ph.nom} » commenceraient toutes les deux en ${moisLong(d.k)}.` };
  }
  return { moves };
}
function appliquerVie(p, dates) {
  const r = planifierVie(p, dates); if (r.err) return r;
  r.moves.forEach((m) => m.set(m.vers));
  p.vie.dates = { depart: dates.depart || '', mariage: dates.mariage || '', achat: dates.achat || '' };
  sortPhases(p); return r;
}
