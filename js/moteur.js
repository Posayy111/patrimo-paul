/* ===================== MOTEUR DE CALCUL ===================== */
const POCHES = ['garanti', 'actions', 'av', 'crypto', 'provisions', 'attente'];
const CATS = ['logement', 'energie', 'alimentation', 'transport', 'necessaires', 'loisirs', 'divers'];
const COMPTES = [
  { k: 'livretA', l: 'Livret A', p: 'garanti' },
  { k: 'lep', l: 'LEP', p: 'garanti' },
  { k: 'ldds', l: 'LDDS', p: 'garanti' },
  { k: 'livretJeune', l: 'Livret Jeune', p: 'garanti' },
  { k: 'pea', l: 'PEA', p: 'actions' },
  { k: 'cto', l: 'Compte-titres', p: 'actions' },
  { k: 'crypto', l: 'Crypto, toutes plateformes', p: 'crypto' },
  { k: 'trEspeces', l: 'TR Espèces : provisions', p: 'provisions' },
  { k: 'trAttente', l: 'TR Espèces : à investir', p: 'attente' },
  { k: 'av', l: 'Assurance-vie', p: 'av' },
  { k: 'courant', l: 'Comptes courants', p: 'courant' },
];
const POCHE_LABEL = {
  garanti: 'Livrets', actions: 'PEA et actions', av: 'Assurance-vie', crypto: 'Crypto',
  provisions: 'Provisions', attente: 'À investir', courant: 'Comptes courants', sortie: 'Dépense', exterieur: 'Apport extérieur',
};
const CAT_LABEL_DEFAUT = {
  logement: 'Logement (loyer et charges)',
  energie: 'Énergie, internet, assurance',
  alimentation: 'Alimentation hors carte restaurant',
  transport: 'Transport',
  necessaires: 'Nécessaires (mutuelle, abonnements, téléphone)',
  loisirs: 'Loisirs et sorties',
  divers: 'Divers',
  salaire: 'Salaire net reçu',
  caf: 'CAF',
  autresRevenus: 'Autres revenus',
  provisionsDep: 'Provisions',
  projets: 'Projets financés par l’épargne',
};

/* ---------- Dates : clés « AAAA-MM » ---------- */
const M = {
  parse(k) { const [y, m] = String(k).split('-').map(Number); return { y, m }; },
  key(y, m) { return y + '-' + String(m).padStart(2, '0'); },
  add(k, n) { const { y, m } = M.parse(k); const t = y * 12 + (m - 1) + n; return M.key(Math.floor(t / 12), (t % 12 + 12) % 12 + 1); },
  diff(a, b) { const A = M.parse(a), B = M.parse(b); return (B.y * 12 + B.m) - (A.y * 12 + A.m); },
  now() { const d = new Date(); return M.key(d.getFullYear(), d.getMonth() + 1); },
  list(a, b) { const out = []; if (!a || !b) return out; for (let k = a; k <= b && out.length < 1200; k = M.add(k, 1)) out.push(k); return out; },
  month(k) { return M.parse(k).m; },
  year(k) { return M.parse(k).y; },
  valid(k) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(k)); },
  clamp(k, a, b) { return k < a ? a : (k > b ? b : k); },
};

const sumBy = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
const n0 = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);

/* ---------- Phases ---------- */
function sortPhases(plan) { plan.phases.sort((a, b) => (a.debut < b.debut ? -1 : a.debut > b.debut ? 1 : 0)); }
function phaseFor(plan, k) { let p = plan.phases[0]; for (const ph of plan.phases) if (ph.debut <= k) p = ph; return p; }
function phaseFin(plan, ph) {
  const i = plan.phases.indexOf(ph);
  return i < plan.phases.length - 1 ? M.add(plan.phases[i + 1].debut, -1) : plan.fin;
}
/* Répartition de l'épargne : doit faire 100 % */
function allocTotal(a) { return n0(a.actions) + n0(a.garanti) + n0(a.crypto) + n0(a.av); }
function phaseCalc(ph, k) {
  const idx = Math.max(0, M.diff(ph.debut, k || ph.debut));
  const salaire = n0(ph.revenus.salaire) * Math.pow(1 + n0(ph.hausse), Math.floor(idx / 12));
  const revenus = salaire + n0(ph.revenus.caf) + n0(ph.revenus.autres);
  const dep = sumBy(CATS, (c) => n0(ph.depenses[c]));
  const vprov = n0(ph.provisions.versement);
  const epargne = revenus - dep - vprov;
  return { salaire, revenus, dep, vprov, epargne, taux: revenus > 0 ? epargne / revenus : 0 };
}

/* ---------- Calendrier du mois : la paie d'un mois arrive le mois suivant ---------- */
function calendrier(plan) {
  const c = plan.calendrier || {};
  return { jourPaie: c.jourPaie || 5, decalage: c.decalage == null ? 0 : Math.max(0, Math.round(n0(c.decalage))), jourCaf: c.jourCaf || 5, jourPlans: c.jourPlans || 16, avant: c.avant || { salaire: 0, caf: 0 } };
}
function moisCalc(plan, k) {
  const cal = calendrier(plan); const ph = phaseFor(plan, k); const source = M.add(k, -cal.decalage);
  let salaire, caf, phSrc = null;
  if (source < plan.debut) { salaire = n0(cal.avant.salaire); caf = n0(cal.avant.caf); }
  else {
    phSrc = phaseFor(plan, source); const idx = Math.max(0, M.diff(phSrc.debut, source));
    salaire = n0(phSrc.revenus.salaire) * Math.pow(1 + n0(phSrc.hausse), Math.floor(idx / 12)); caf = n0(phSrc.revenus.caf);
  }
  const autres = n0(ph.revenus.autres); const revenus = salaire + caf + autres;
  const dep = sumBy(CATS, (c) => n0(ph.depenses[c])); const vprov = n0(ph.provisions.versement); const epargne = revenus - dep - vprov;
  return { ph, phSrc, source, salaire, caf, autres, revenus, dep, vprov, epargne, taux: revenus > 0 ? epargne / revenus : 0 };
}

/* ---------- Projection mensuelle ---------- */
function project(plan) {
  const b = {}; POCHES.forEach((p) => { b[p] = n0(plan.soldes[p]); });
  const t = plan.taux, P = plan.plafonds, D = plan.dates, R = plan.regles;
  const rows = [];
  for (const k of M.list(plan.debut, plan.fin)) {
    const { ph, phSrc, ...c } = moisCalc(plan, k);
    const lep = k <= D.finLEP;
    const tg = lep ? n0(t.garantiAvecLEP) : n0(t.garantiSansLEP);
    b.garanti *= Math.pow(1 + tg, 1 / 12);
    b.actions *= Math.pow(1 + n0(t.actions), 1 / 12);
    b.av *= Math.pow(1 + n0(t.av), 1 / 12);
    b.crypto *= Math.pow(1 + n0(t.crypto), 1 / 12);
    b.provisions *= Math.pow(1 + n0(t.provisions), 1 / 12);
    b.attente *= Math.pow(1 + n0(t.attente), 1 / 12);

    const a = ph.alloc;
    if (c.epargne >= 0) {
      b.actions += c.epargne * n0(a.actions); b.garanti += c.epargne * n0(a.garanti);
      b.crypto += c.epargne * n0(a.crypto); b.av += c.epargne * n0(a.av);
    } else b.garanti += c.epargne;
    let vA = c.epargne >= 0 ? c.epargne * n0(a.actions) : 0; let vC = c.epargne >= 0 ? c.epargne * n0(a.crypto) : 0; let evA = 0;

    b.provisions += c.vprov - n0(ph.provisions.depenses);
    if (b.provisions < 0) { b.garanti += b.provisions; b.provisions = 0; }

    const evs = [];
    for (const e of plan.evenements) {
      const nb = Math.max(1, Math.round(n0(e.nbMois) || 1)); const i = M.diff(e.mois, k);
      if (i >= 0 && i < nb) {
        const x = n0(e.montant) / nb;
        if (b[e.de] !== undefined) b[e.de] -= x;
        if (e.vers && e.vers !== 'sortie' && b[e.vers] !== undefined) b[e.vers] += x;
        if (e.de !== 'exterieur') {
          if (e.vers === 'actions') { vA += x; evA += x; } if (e.de === 'actions') vA -= x;
          if (e.vers === 'crypto') vC += x; if (e.de === 'crypto') vC -= x;
        }
        evs.push({ id: e.id, x });
      }
    }

    const plafond = n0(P.livretA) + n0(P.ldds) + (lep ? n0(P.lep) : 0) + (k <= D.finLivretJeune ? n0(P.livretJeune) : 0);
    let debord = 0;
    if (b.garanti > plafond) { debord = b.garanti - plafond; b.av += debord; b.garanti = plafond; }

    let versAV = 0, reeq = 0;
    if (M.month(k) === 12) {
      if (b.provisions > n0(P.provisions)) { versAV = b.provisions - n0(P.provisions); b.provisions = n0(P.provisions); b.av += versAV; }
      if (R.reequilibrageCrypto) {
        const tot = sumBy(POCHES, (p) => b[p]); const max = n0(R.cryptoMax) * tot;
        if (b.crypto > max) { reeq = b.crypto - max; b.crypto = max; b.actions += reeq; vA += reeq; vC -= reeq; }
      }
    }
    const total = sumBy(POCHES, (p) => b[p]);
    rows.push({
      k, phase: ph.id, ...c, ...b, total,
      risque: total > 0 ? (b.actions + b.crypto) / total : 0,
      cryptoPct: total > 0 ? b.crypto / total : 0,
      plafond, debord, versAV, reeq, evs, vA, vC, evA,
    });
  }
  return rows;
}

function indexRows(rows) { const m = {}; rows.forEach((r) => { m[r.k] = r; }); return m; }
function startTotal(plan) { return sumBy(POCHES, (p) => n0(plan.soldes[p])); }
function planAt(plan, byKey, k) {
  if (k < plan.debut) { const o = { total: startTotal(plan) }; POCHES.forEach((p) => { o[p] = n0(plan.soldes[p]); }); return o; }
  return byKey[k] || null;
}

/* ---------- Relevés réels ---------- */
function releveParPoche(rel) {
  const o = { garanti: 0, actions: 0, av: 0, crypto: 0, provisions: 0, attente: 0, courant: 0 };
  COMPTES.forEach((c) => { o[c.p] += n0(rel.comptes[c.k]); });
  o.total = sumBy(Object.keys(o), (p) => o[p]);
  o.horsCourant = o.total - o.courant;
  return o;
}
function lastReleve(releves) { const ks = Object.keys(releves).sort(); return ks.length ? releves[ks[ks.length - 1]] : null; }

/* ---------- Projets et objectifs ---------- */
function projets(plan, byKey) {
  const g = {};
  for (const e of plan.evenements) {
    if (e.vers !== 'sortie') continue;
    const nom = e.projet || e.libelle || 'Projet';
    const last = M.add(e.mois, Math.max(1, Math.round(n0(e.nbMois) || 1)) - 1);
    const it = g[nom] || (g[nom] = { nom, montant: 0, debut: e.mois, fin: last, ks: [] });
    it.montant += n0(e.montant);
    if (e.mois < it.debut) it.debut = e.mois; if (last > it.fin) it.fin = last;
    for (let i = 0; i < Math.max(1, Math.round(n0(e.nbMois) || 1)); i++) it.ks.push(M.add(e.mois, i));
  }
  return Object.values(g).map((it) => {
    let statut = 'ok';
    for (const k of it.ks) {
      const r = byKey[k]; if (!r) continue;
      if (r.garanti < 0) statut = 'non';
      else if (statut !== 'non' && k >= plan.urgence.avant && r.garanti < n0(plan.urgence.montant)) statut = 'entame';
    }
    return { ...it, statut };
  }).sort((a, b) => (a.debut < b.debut ? -1 : 1));
}
function besoinsGarantis(plan, apres) {
  const futur = sumBy(plan.evenements.filter((e) => e.vers === 'sortie' && e.de === 'garanti'), (e) => {
    const nb = Math.max(1, Math.round(n0(e.nbMois) || 1)); let s = 0;
    for (let i = 0; i < nb; i++) if (M.add(e.mois, i) >= apres) s += n0(e.montant) / nb;
    return s;
  });
  return { urgence: n0(plan.urgence.montant), projets: futur, total: n0(plan.urgence.montant) + futur };
}

/* ---------- Provisions disponibles : dernier relevé, puis versements, dépenses et transferts ---------- */
function provisionsDispo(plan, releves, depenses, k, ops) {
  const ks = Object.keys(releves).filter((x) => x < k).sort();
  const depart = ks.length ? ks[ks.length - 1] : M.add(plan.debut, -1);
  let v = ks.length ? n0(releves[depart].comptes.trEspeces) : n0(plan.soldes.provisions);
  const cap = n0(plan.plafonds.provisions);
  for (const m of M.list(M.add(depart, 1), k)) {
    if (m < plan.debut) continue;
    v += moisCalc(plan, m).vprov;
    for (const e of plan.evenements) {
      const nb = Math.max(1, Math.round(n0(e.nbMois) || 1)); const i = M.diff(e.mois, m);
      if (i >= 0 && i < nb) { const x = n0(e.montant) / nb; if (e.de === 'provisions') v -= x; if (e.vers === 'provisions') v += x; }
    }
    v -= opsProv(ops, m);
    if (m < k) { const d = depenses[m]; if (d) v -= n0(d.provisionsDep); if (M.month(m) === 12 && cap > 0 && v > cap) v = cap; }
  }
  return v;
}

/* ---------- Bilan d'un mois de dépenses ---------- */
function bilanMois(plan, k, saisie) {
  const { ph, ...c } = moisCalc(plan, k);
  const rev = n0(saisie.salaire) + n0(saisie.caf) + n0(saisie.autresRevenus);
  const dep = sumBy(CATS, (x) => n0(saisie[x]));
  const epargne = rev - dep - c.vprov;
  const cats = CATS.map((x) => ({ k: x, reel: n0(saisie[x]), prevu: n0(ph.depenses[x]) }));
  return {
    ph, c, rev, dep, epargne, prevu: c.epargne, ecart: epargne - c.epargne,
    taux: rev > 0 ? epargne / rev : 0, cats,
    provisionsDep: n0(saisie.provisionsDep), provisionsPrevu: n0(ph.provisions.depenses), projets: n0(saisie.projets),
  };
}


/* ---------- Bourse : ordres prévus, versements réels, performance ---------- */
function lignesPlan(plan) { return (plan.bourse && plan.bourse.lignes) || []; }
function idBtcLie(plan) { const c = lignesPlan(plan).filter((l) => l.compte === 'crypto'); return c.length ? c[0].id : null; }
function boursePrevu(plan, byKey, k) {
  const r = byKey[k]; if (!r) return null;
  const act = plan.evenements.filter((e) => (e.vers === 'actions' || e.vers === 'crypto') && e.de !== 'exterieur').map((e) => ({ e, i: M.diff(e.mois, k), nb: Math.max(1, Math.round(n0(e.nbMois) || 1)) })).filter((x) => x.i >= 0 && x.i < x.nb);
  const lignes = {}; let dirSp = 0, dirEm = 0, surLignes = 0;
  act.forEach((x) => {
    if (x.e.vers !== 'actions') return; const v = n0(x.e.montant) / x.nb; const l = x.e.ligne || '';
    if (l === 'sp500') { dirSp += v; surLignes += v; } else if (l === 'em') { dirEm += v; surLignes += v; }
    else if (l) { lignes[l] = (lignes[l] || 0) + v; surLignes += v; }
  });
  /* Le rééquilibrage de décembre reste une hypothèse de projection : jamais d'ordre de vente ni d'achat qui en découle */
  const rq = n0(r.reeq); const base = r.vA - rq - surLignes;
  return {
    actions: r.vA - rq, crypto: r.vC + rq, sp500: base * n0(plan.pea.sp500) + dirSp, em: base * n0(plan.pea.emergents) + dirEm, lignes, btc: r.vC + rq,
    reeq: r.reeq, evenements: r.evA, attente: r.attente, epargne: r.epargne,
    etapes: act.map((x) => ({ libelle: x.e.projet || x.e.libelle, n: x.i + 1, sur: x.nb, montant: n0(x.e.montant) / x.nb, ligne: x.e.vers === 'crypto' ? 'crypto' : (x.e.ligne || ''), de: x.e.de })),
  };
}
function bourseGroupes(d) {
  const cr = new Set((S && S.plan ? lignesPlan(S.plan) : []).filter((l) => l.compte === 'crypto').map((l) => 'l_' + l.id));
  let lgA = 0, lgC = 0; Object.keys(d).filter((x) => x.indexOf('l_') === 0).forEach((x) => { if (cr.has(x)) lgC += n0(d[x]); else lgA += n0(d[x]); });
  return { actions: n0(d.sp500) + n0(d.em) + lgA - n0(d.ctoVente), crypto: n0(d.btc) - n0(d.btcVente) + lgC };
}
/* Achats et ventes hors plan : montant net du mois, et part liée aux provisions */
function opsNet(ops, k, poche) { return (ops || []).reduce((t, o) => t + (o.k === k && (!poche || (o.p || 'actions') === poche) ? (o.t === 'vente' ? -1 : 1) * n0(o.m) : 0), 0); }
function opsProv(ops, k) { return (ops || []).reduce((t, o) => t + (o.k === k && o.prov ? (o.t === 'vente' ? -1 : 1) * n0(o.m) : 0), 0); }
function perfAt(plan, bourse, rel, ops) {
  const start = M.add(plan.debut, -1); if (!rel || rel.k <= start) return null;
  const ms = M.list(plan.debut, rel.k); const N = ms.length;
  const V0a = n0(plan.soldes.actions), V0c = n0(plan.soldes.crypto);
  const ga = Math.pow(1 + n0(plan.taux.actions), 1 / 12), gc = Math.pow(1 + n0(plan.taux.crypto), 1 / 12);
  let Ha = V0a, Hc = V0c, Ca = 0, Cc = 0, Wa = 0, Wc = 0, manquants = 0;
  ms.forEach((m, j) => {
    const d = bourse[m]; if (!d) manquants++;
    const g = d ? bourseGroupes(d) : { actions: 0, crypto: 0 }; g.actions += opsNet(ops, m, 'actions'); g.crypto += opsNet(ops, m, 'crypto');
    Ha = Ha * ga + g.actions * Math.sqrt(ga); Hc = Hc * gc + g.crypto * Math.sqrt(gc);
    const w = (N - j - 0.5) / N; Ca += g.actions; Cc += g.crypto; Wa += g.actions * w; Wc += g.crypto * w;
  });
  const pr = releveParPoche(rel);
  const dietz = (V, V0, C, W) => (V0 + W > 0 ? (V - V0 - C) / (V0 + W) : 0);
  const ann = (R) => (1 + R > 0 ? Math.pow(1 + R, 12 / N) - 1 : -1);
  const grp = (V, V0, C, W, H) => { const r = dietz(V, V0, C, W), rh = dietz(H, V0, C, W); return { valeur: V, investi: V0 + C, verse: C, pv: V - V0 - C, hyp: H, ecart: V - H, r, rh, ra: ann(r), rha: ann(rh) }; };
  const av = plan.bourse && plan.bourse.investiAvant ? plan.bourse.investiAvant : {};
  const A = grp(pr.actions, V0a, Ca, Wa, Ha), Cr = grp(pr.crypto, V0c, Cc, Wc, Hc), T = grp(pr.actions + pr.crypto, V0a + V0c, Ca + Cc, Wa + Wc, Ha + Hc);
  if (n0(av.actions) > 0) A.pvTotale = pr.actions - n0(av.actions) - Ca;
  if (n0(av.crypto) > 0) Cr.pvTotale = pr.crypto - n0(av.crypto) - Cc;
  if (A.pvTotale !== undefined && Cr.pvTotale !== undefined) T.pvTotale = A.pvTotale + Cr.pvTotale;
  return { k: rel.k, N, manquants, actions: A, crypto: Cr, total: T };
}

/* ---------- Mes actions : une ligne ----------
   flux : { k, m, fr } (achat m > 0, vente m < 0, fr : frais) ; vals : { mois: valeur en fin de mois } ;
   tr : { mois: { q, pru } } recopiés de Trade Republic : ils remplacent l'investi calculé.
   Une vente retire de l'investi la même part que de la valeur : investi × montant vendu ÷ valeur avant la vente. */
const FRAIS_ORDRE = 1;
function positionLigne(flux, vals, tr, k) {
  const ms = [...new Set(flux.map((x) => x.k).concat(Object.keys(vals), Object.keys(tr)))].filter((m) => m <= k).sort();
  let inv = 0, val = 0, real = 0, achats = 0, frais = 0, kv = null, kt = null;
  ms.forEach((m) => {
    flux.filter((x) => x.k === m).sort((a, b) => b.m - a.m).forEach((x) => {
      const fr = n0(x.fr); frais += fr;
      if (x.m >= 0) { inv += x.m + fr; val += x.m; achats += x.m; return; }
      const v = -x.m; const cout = inv * (val > 0.005 ? Math.min(1, v / val) : 1);
      real += v - fr - cout; inv -= cout; val = Math.max(0, val - v);
    });
    if (tr[m] && n0(tr[m].q) > 0) { inv = n0(tr[m].q) * n0(tr[m].pru); kt = m; }
    if (vals[m] !== undefined) { val = Math.max(0, n0(vals[m])); kv = m; if (val < 0.005) { real -= inv; inv = 0; } }
  });
  const t = kt ? tr[kt] : null; const pv = val - inv;
  return {
    achats, investi: inv, valeur: val, kv, saisi: kv === k, pv, pct: inv > 0.005 ? pv / inv : 0, realise: real, frais,
    q: t ? n0(t.q) : 0, pru: t ? n0(t.pru) : 0, kt, trAncien: !!kt && flux.some((x) => x.k > kt && x.k <= k),
  };
}

/* ---------- Alertes : les conseils intégrés ---------- */
function alertes(ctx) {
  const { plan, rows, byKey, releves, depenses, today, fmt } = ctx;
  const { eur, pct, mois, moisLong, finMois } = fmt;
  const deMois = fmt.deMois || ((k) => 'de ' + moisLong(k));
  const out = [];
  const R = plan.regles;

  plan.phases.forEach((ph) => {
    if (phaseFin(plan, ph) < today) return;
    const c = phaseCalc(ph, ph.debut);
    if (c.epargne < 0) {
      out.push({ k: ph.debut, n: 'rouge', t: `Budget intenable : ${ph.nom}`, x: `Ce budget laisse un déficit de ${eur(-c.epargne)} par mois, pris sur tes livrets. Réduis une dépense ou revois le logement.`, go: { tab: 'plan', view: 'budget', id: ph.id } });
    } else if (c.revenus > 0 && c.taux < 0.15) {
      out.push({ k: ph.debut, n: 'orange', t: `Taux d’épargne faible : ${ph.nom}`, x: `${pct(c.taux)} de tes revenus. Repère : 15 % minimum, 20 % et plus si possible.`, go: { tab: 'plan', view: 'budget', id: ph.id } });
    }
    const loy = n0(ph.depenses.logement);
    if (loy > 0 && c.salaire > 0 && loy / c.salaire > 1 / 3 + 0.001) {
      out.push({ k: ph.debut, n: 'orange', t: `Loyer à ${pct(loy / c.salaire, 0)} du salaire : ${ph.nom}`, x: `Repère : 33 % maximum. Vise ${eur(c.salaire / 3)} de loyer, ou prévois Visale ou un garant.`, go: { tab: 'plan', view: 'budget', id: ph.id } });
    }
  });

  const phLog = plan.phases.find((ph) => n0(ph.depenses.logement) > 0);
  if (phLog) {
    const c = phaseCalc(phLog, phLog.debut);
    const need = n0(R.urgenceMois) * (c.dep + c.vprov);
    if (n0(plan.urgence.montant) < need * 0.95) {
      out.push({ k: phLog.debut, n: 'orange', t: 'Fonds d’urgence sous-dimensionné', x: `${R.urgenceMois} mois de charges en « ${phLog.nom} » représentent ${eur(need)}. Ta cible est de ${eur(plan.urgence.montant)}.`, go: { tab: 'plus', view: 'reglages' } });
    }
  }
  const ru = byKey[plan.urgence.avant];
  if (ru && ru.garanti < n0(plan.urgence.montant)) {
    out.push({ k: plan.urgence.avant, n: 'rouge', t: 'Fonds d’urgence pas atteint à temps', x: `La projection donne ${eur(ru.garanti)} sur les livrets en ${mois(plan.urgence.avant)}, pour une cible de ${eur(plan.urgence.montant)}.` });
  }
  const neg = rows.find((r) => r.garanti < -1);
  if (neg) {
    out.push({ k: neg.k, n: 'rouge', t: 'Livrets à découvert', x: `La projection passe sous zéro en ${mois(neg.k)}. Un projet n’est pas financé : réduis-le, décale-le ou augmente la part garantie de ton épargne.`, go: { tab: 'plan', view: 'evenements' } });
  }
  projets(plan, byKey).forEach((g) => {
    if (g.statut === 'entame') out.push({ k: g.debut, n: 'orange', t: `${g.nom} entame le fonds d’urgence`, x: `Après ce projet, les livrets passent sous ${eur(plan.urgence.montant)}. Augmente la part garantie avant ${mois(g.debut)}.` });
  });
  if (!R.reequilibrageCrypto) {
    const rc = rows.find((r) => r.cryptoPct > n0(R.cryptoMax) + 0.001);
    if (rc) out.push({ k: rc.k, n: 'info', t: 'Crypto au-dessus de ton plafond dans la projection', x: `Elle dépasse ${pct(R.cryptoMax, 0)} du patrimoine en ${mois(rc.k)}. Simple information : aucune vente n’est prévue.` });
  }

  const rel = lastReleve(releves);
  if (rel) {
    const pr = releveParPoche(rel);
    if (pr.total > 0 && pr.crypto / pr.total > n0(R.cryptoMax) + 0.001) {
      out.push({ n: 'info', t: `Crypto à ${pct(pr.crypto / pr.total)} de ton patrimoine`, x: `Au-dessus de ton plafond de ${pct(R.cryptoMax, 0)}. Simple information : aucune vente n’est prévue.` });
    }
    const pro = n0(rel.comptes.trEspeces), cap = n0(plan.plafonds.provisions);
    if (cap > 0 && pro > cap + 1) out.push({ n: 'orange', t: 'Provisions au-dessus du plafond', x: `${eur(pro)} pour un plafond de ${eur(cap)} : ${eur(pro - cap)} attendent un placement.`, go: { tab: 'bourse' } });
    const pv = planAt(plan, byKey, rel.k);
    if (pv && pv.total > 0) {
      const e = (pr.horsCourant - pv.total) / pv.total;
      if (e < -0.1) out.push({ n: 'orange', t: 'En retard sur ton plan', x: `Au ${finMois(rel.k)}, ton épargne est ${pct(-e, 0)} sous la projection (${eur(pr.horsCourant - pv.total)}). L’onglet Budget montre où part l’écart.`, go: { tab: 'depenses' } });
      else if (e > 0.1) out.push({ n: 'vert', t: 'En avance sur ton plan', x: `Au ${finMois(rel.k)}, ton épargne dépasse la projection de ${pct(e, 0)} (${eur(pr.horsCourant - pv.total)}). Garde le cap.` });
    }
  }

  const bourse = ctx.bourse || {};
  if (rel && rel.k >= plan.debut) {
    const manq = M.list(plan.debut, rel.k).filter((m) => !bourse[m]).length;
    if (manq > 0) out.push({ n: 'info', t: `Versements en bourse à saisir sur ${manq} mois`, x: 'Sans eux, ta plus-value est surestimée.', go: { tab: 'bourse' } });
  }
  if (plan.dates.finNonImposable && today <= plan.dates.finNonImposable) {
    out.push({ k: plan.dates.finNonImposable, n: 'info', t: `Non imposable jusqu’en ${moisLong(plan.dates.finNonImposable)}`, x: 'Purge tes plus-values (compte-titres, crypto) à 17,2 % au lieu de 30 %, et coche la case 2OP.' });
  }

  out.forEach((a) => { a.later = !!(a.k && a.k > M.add(today, 6)); });
  const ordre = { rouge: 0, orange: 1, info: 2, vert: 3 };
  return out.sort((a, b) => ordre[a.n] - ordre[b.n]);
}

/* ---------- Plan vierge ---------- */
function planVierge(debut) {
  return {
    version: 1, debut, fin: M.add(debut, 119),
    soldes: { garanti: 0, actions: 0, av: 0, crypto: 0, provisions: 0, attente: 0 },
    taux: { garantiAvecLEP: 0.02, garantiSansLEP: 0.017, actions: 0.065, av: 0.028, crypto: 0, provisions: 0, attente: 0.02 },
    plafonds: { livretA: 22950, ldds: 12000, lep: 10000, livretJeune: 1600, provisions: 2500 },
    dates: { finLEP: M.add(debut, 119), finLivretJeune: M.add(debut, -1), finNonImposable: '', revueAchat: M.add(debut, 60) },
    regles: { cryptoMax: 0.05, reequilibrageCrypto: true, urgenceMois: 4 },
    urgence: { montant: 5000, avant: M.add(debut, 12) },
    pea: { sp500: 0.85, emergents: 0.15 },
    libelles: {},
    phases: [{
      id: 'p1', nom: 'Ma situation actuelle', debut, logement: '', note: '',
      revenus: { salaire: 0, caf: 0, autres: 0 }, hausse: 0,
      depenses: { logement: 0, energie: 0, alimentation: 0, transport: 0, necessaires: 0, loisirs: 0, divers: 0 },
      provisions: { versement: 0, depenses: 0 },
      alloc: { actions: 0.8, garanti: 0.125, crypto: 0.075, av: 0 },
    }],
    evenements: [], jalons: [],
    vie: { dates: { depart: '', mariage: '', achat: '' }, liens: {}, rev: 2 },
    majs: [MAJ_BTC],
  };
}


/* Arrondit chaque ligne à l'euro en gardant un total juste (méthode du plus fort reste) */
function arrondirParts(vals) {
  const fl = vals.map((v) => Math.floor(v)); let reste = Math.round(vals.reduce((a, b) => a + b, 0)) - fl.reduce((a, b) => a + b, 0);
  vals.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (reste > 0) { fl[i]++; reste--; } });
  return fl;
}
function ordres(p, pv) {
  const LG = lignesPlan(p);
  const parts = [pv.sp500, pv.em].concat(LG.map((l) => pv.lignes[l.id] || 0), [Math.max(0, pv.btc)]);
  const ar = parts.every((v) => v >= 0) ? arrondirParts(parts) : parts.map(Math.round);
  const o = { sp500: ar[0], em: ar[1], btc: ar[ar.length - 1], lignes: {} };
  LG.forEach((l, i) => { o.lignes[l.id] = ar[2 + i]; o['l_' + l.id] = ar[2 + i]; });
  o.actions = o.sp500 + o.em + LG.reduce((t, l) => t + o.lignes[l.id], 0); o.crypto = o.btc; o.total = o.actions + o.crypto; o.plans = o.sp500 + o.em + o.btc;
  return o;
}
