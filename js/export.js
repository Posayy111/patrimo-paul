/* ===================== SAUVEGARDE, RESTAURATION, EXPORT EXCEL ===================== */

Object.assign(ACT, {
  exportJson: async () => {
    if (!S.dl && !HORS_CLAUDE) return toast('Téléchargement indisponible dans cet affichage.');
    const data = JSON.stringify({ app: 'mon-patrimoine', version: 1, appVersion: APP_VERSION, exportedAt: new Date().toISOString(), plan: S.plan, checklist: S.checklist, releves: S.releves, depenses: S.depenses, bourse: S.bourse, sorties: S.sorties, abos: S.abos, port: S.port }, null, 1);
    await offer(`sauvegarde-patrimoine-${new Date().toISOString().slice(0, 10)}.json`, data, 'Sauvegarde enregistrée');
  },
  exportXlsx: async (el) => {
    if (!S.dl && !HORS_CLAUDE) return toast('Téléchargement indisponible dans cet affichage.');
    el.disabled = true; const old = el.textContent; el.textContent = 'Préparation du fichier…';
    try { const buf = await buildXlsx(); await offer(`patrimoine-${M.now()}.xlsx`, buf, 'Fichier Excel enregistré'); }
    catch (e) { console.error(e); toast('L’export Excel a échoué : ' + (e.message || 'erreur inconnue')); }
    finally { el.disabled = false; el.textContent = old; }
  },
});


async function offer(filename, data, okMsg) {
  if (!S.dl) {
    /* Version hors Claude : téléchargement classique par le navigateur */
    try {
      const blob = new Blob([data], { type: filename.endsWith('.json') ? 'application/json' : 'application/octet-stream' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast(okMsg);
    } catch (e) { console.error(e); toast('Téléchargement impossible.'); }
    return;
  }
  try { await S.dl.save({ filename, data }); toast(okMsg); }
  catch (e) {
    const c = e && e.code;
    if (c === 'declined') return;
    if (c === 'rate_limited') return toast('Une demande est déjà ouverte : réessaie dans un instant.');
    toast('Téléchargement indisponible ici. Ouvre l’app depuis ton lien claude.ai.');
  }
}

async function restoreFrom(file) {
  let d; try { d = JSON.parse(await file.text()); } catch (e) { return toast('Ce fichier n’est pas une sauvegarde lisible.'); }
  if (!d || d.app !== 'mon-patrimoine' || !d.plan || !Array.isArray(d.plan.phases) || !d.plan.phases.length) return toast('Ce fichier n’est pas une sauvegarde de Mon patrimoine.');
  S.plan = d.plan; S.checklist = d.checklist && d.checklist.done ? d.checklist : { done: {} }; S.releves = d.releves || {}; S.depenses = d.depenses || {}; S.bourse = d.bourse || {}; S.sorties = d.sorties || {}; S.abos = d.abos && d.abos.items ? d.abos : { items: [] }; S.port = normPort(d.port);
  normalize(S.plan); recompute();
  try { await Store.replaceAll(); toast('Sauvegarde restaurée'); } catch (e) { console.error(e); toast('Restauration incomplète : vérifie ta connexion et recommence.'); }
  UI.tab = 'accueil'; UI.plus = null; UI.edit = null; UI.selK = null; UI.mois = null; render(); window.scrollTo(0, 0);
}

/* ---------- Export Excel ---------- */
let xlsxLoading = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  if (!xlsxLoading) xlsxLoading = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    s.onload = () => (window.XLSX ? res(window.XLSX) : rej(new Error('bibliothèque absente')));
    s.onerror = () => { xlsxLoading = null; rej(new Error('bibliothèque Excel non chargée, vérifie ta connexion')); };
    document.head.appendChild(s);
  });
  return xlsxLoading;
}
function mkSheet(X, aoa, widths, pctCols) {
  const ws = X.utils.aoa_to_sheet(aoa); ws['!cols'] = widths.map((w) => ({ wch: w }));
  const rg = X.utils.decode_range(ws['!ref'] || 'A1');
  for (let r = 1; r <= rg.e.r; r++) for (let c = 0; c <= rg.e.c; c++) {
    const a = X.utils.encode_cell({ r, c }); const cell = ws[a]; if (!cell || typeof cell.v !== 'number') continue;
    cell.z = (pctCols || []).includes(c) ? '0.0%' : '#,##0';
  }
  ws['!freeze'] = { xSplit: 1, ySplit: 1 };
  return ws;
}
async function buildXlsx() {
  const X = await loadXLSX(); const p = S.plan; const wb = X.utils.book_new(); const R = Math.round; const cal = calendrier(p);
  const phaseNom = (id) => (p.phases.find((x) => x.id === id) || {}).nom || '';
  X.utils.book_append_sheet(wb, mkSheet(X, [['Mois', 'Phase', 'Revenus', 'Salaire encaissé', 'CAF encaissée', 'Dépenses courantes', 'Versement provisions', 'Épargne', 'Livrets', 'PEA et actions', 'Assurance-vie', 'Crypto', 'Provisions', 'À investir', 'Total', 'Part risquée']]
    .concat(S.rows.map((r) => [r.k, phaseNom(r.phase), R(r.revenus), R(r.salaire), R(r.caf), R(r.dep), R(r.vprov), R(r.epargne), R(r.garanti), R(r.actions), R(r.av), R(r.crypto), R(r.provisions), R(r.attente), R(r.total), r.risque])),
    [9, 24, 10, 14, 13, 12, 12, 10, 11, 13, 12, 10, 11, 11, 11, 11], [15]), 'Projection');
  const yrs = S.rows.filter((r) => M.month(r.k) === 12 || r.k === p.fin);
  X.utils.book_append_sheet(wb, mkSheet(X, [['Fin', 'Livrets', 'PEA et actions', 'Assurance-vie', 'Crypto', 'Provisions', 'Total', 'Part risquée', 'Part crypto']]
    .concat(yrs.map((r) => [r.k, R(r.garanti), R(r.actions), R(r.av), R(r.crypto), R(r.provisions), R(r.total), r.risque, r.cryptoPct])), [9, 11, 13, 12, 10, 11, 11, 11, 11], [7, 8]), 'Par année');
  const lines = [['Début', (ph) => ph.debut], ['Fin', (ph) => phaseFin(p, ph)], ['Logement', (ph) => ph.logement || ''], ['Salaire net', (ph) => ph.revenus.salaire], ['CAF', (ph) => ph.revenus.caf], ['Autres revenus', (ph) => ph.revenus.autres], ['Hausse annuelle', (ph) => ph.hausse]]
    .concat(CATS.map((c) => [lbl(c), (ph) => ph.depenses[c]]))
    .concat([['Versement provisions', (ph) => ph.provisions.versement], ['Dépenses sur provisions', (ph) => ph.provisions.depenses], ['Épargne mensuelle', (ph) => R(phaseCalc(ph, ph.debut).epargne)], ['Taux d’épargne', (ph) => phaseCalc(ph, ph.debut).taux], ['Part PEA', (ph) => ph.alloc.actions], ['Part livrets', (ph) => ph.alloc.garanti], ['Part crypto', (ph) => ph.alloc.crypto], ['Part assurance-vie', (ph) => ph.alloc.av || 0], ['Note', (ph) => ph.note || '']]);
  const bud = [['Poste'].concat(p.phases.map((ph) => ph.nom))].concat(lines.map(([l, f]) => [l].concat(p.phases.map(f))));
  const wsB = mkSheet(X, bud, [34].concat(p.phases.map(() => 22)), []);
  lines.forEach(([l], i) => { if (/Hausse|Taux|Part/.test(l)) p.phases.forEach((_, j) => { const a = X.utils.encode_cell({ r: i + 1, c: j + 1 }); if (wsB[a]) wsB[a].z = '0.0%'; }); });
  X.utils.book_append_sheet(wb, wsB, 'Budget par phase');
  X.utils.book_append_sheet(wb, mkSheet(X, [['Premier mois', 'Libellé', 'Projet', 'Étalé sur (mois)', 'Montant', 'Pris sur', 'Destination']]
    .concat(p.evenements.map((e) => [e.mois, e.libelle, e.projet || '', e.nbMois || 1, e.montant, POCHE_LABEL[e.de] || e.de, POCHE_LABEL[e.vers] || e.vers])), [12, 44, 20, 14, 10, 14, 16], []), 'Événements');
  const rk = Object.keys(S.releves).sort();
  X.utils.book_append_sheet(wb, mkSheet(X, [['Date'].concat(COMPTES.map((c) => c.l), ['Total', 'Hors comptes courants', 'Plan', 'Écart', 'Écart %'])]
    .concat(rk.map((k) => { const rel = S.releves[k]; const pr = releveParPoche(rel); const pv = planAt(p, S.byKey, k); const pt = pv ? pv.total : 0;
      return [k].concat(COMPTES.map((c) => n0(rel.comptes[c.k])), [R(pr.total), R(pr.horsCourant), R(pt), R(pr.horsCourant - pt), pt ? (pr.horsCourant - pt) / pt : 0]); })),
    [9].concat(COMPTES.map(() => 13), [11, 14, 11, 10, 9]), [COMPTES.length + 5]), 'Relevés');
  const dk = Object.keys(S.depenses).sort(); const dcols = ['salaire', 'caf', 'autresRevenus'].concat(CATS, ['provisionsDep', 'projets']);
  X.utils.book_append_sheet(wb, mkSheet(X, [['Mois', 'Phase'].concat(dcols.map((c) => (c === 'provisionsDep' ? 'Dépensé sur les provisions' : lbl(c))), ['Épargne réelle', 'Épargne prévue', 'Écart', 'Taux d’épargne'])]
    .concat(dk.map((k) => { const s = depSaisie(k); const b = bilanMois(p, k, s); return [k, b.ph.nom].concat(dcols.map((c) => n0(s[c])), [R(b.epargne), R(b.prevu), R(b.ecart), b.taux]); })),
    [9, 22].concat(dcols.map(() => 14), [13, 13, 10, 12]), [dcols.length + 5]), 'Dépenses');
  const LG = lignesPlan(p);
  const bRows = S.rows.filter((r) => r.vA || r.vC || S.bourse[r.k] || S.port.ops.some((o) => o.k === r.k)).map((r) => { const o = boursePrevu(p, S.byKey, r.k); const d = S.bourse[r.k]; const g = d ? bourseGroupes(d) : null;
    const pt = R(o.sp500) + R(o.em) + LG.reduce((t, l) => t + R(o.lignes[l.id] || 0), 0) + R(o.btc);
    return [r.k, R(o.sp500), R(o.em)].concat(LG.map((l) => R(o.lignes[l.id] || 0)), [R(o.btc), pt],
      d ? [n0(d.sp500), n0(d.em)].concat(LG.map((l) => n0(d['l_' + l.id])), [n0(d.btc), n0(d.btcVente), n0(d.ctoVente), R(g.actions + g.crypto), R(g.actions + g.crypto) - pt]) : Array(7 + LG.length).fill(''), [R(opsNet(S.port.ops, r.k)), R(opsProv(S.port.ops, r.k))]); });
  X.utils.book_append_sheet(wb, mkSheet(X, [['Mois', 'Prévu S&P 500', 'Prévu émergents'].concat(LG.map((l) => 'Prévu ' + l.nom), ['Prévu crypto', 'Prévu total', 'Réel S&P 500', 'Réel émergents'], LG.map((l) => 'Réel ' + l.nom), ['Bitcoin acheté', 'Bitcoin vendu', 'Compte-titres vendu', 'Réel net', 'Écart', 'Hors plan', 'Hors plan sur provisions'])].concat(bRows),
    [9, 13, 14].concat(LG.map(() => 13), [12, 11, 12, 13], LG.map(() => 12), [13, 12, 17, 10, 9, 10, 23]), []), 'Bourse');
  const pRows = Object.keys(S.releves).filter((k) => k >= p.debut).sort().map((k) => { const f = perfAt(p, S.bourse, S.releves[k], S.port.ops); const t = f.total;
    const lv = LG.map((l) => etatLigne(l, k));
    return [k, f.N, R(f.actions.valeur), R(f.crypto.valeur), R(t.valeur), R(t.investi), R(t.pv), R(t.hyp), R(t.ecart), t.r, t.rh, f.manquants].concat(...lv.map((x) => [R(x.valeur), R(x.investi), R(x.pv)])); });
  X.utils.book_append_sheet(wb, mkSheet(X, [['Relevé', 'Mois écoulés', 'Valeur PEA et actions', 'Valeur crypto', 'Valeur totale', 'Investi depuis le début', 'Plus-value', 'Valeur selon hypothèses', 'Écart', 'Rendement réel', 'Rendement hypothétique', 'Mois non saisis'].concat(...LG.map((l) => [l.nom + ' : valeur', l.nom + ' : investi', l.nom + ' : plus-value']))].concat(pRows),
    [9, 12, 15, 12, 12, 18, 11, 19, 9, 13, 18, 14].concat(...LG.map(() => [14, 14, 16])), [9, 10]), 'Performance');
  const LP = lignesPort(p); const kP = defMois();
  X.utils.book_append_sheet(wb, mkSheet(X, [['Action', 'Compte', 'Investi', 'Valeur', 'Latent', 'Latent %', 'Réalisé', 'Frais', 'Titres', 'PRU', 'Titres et PRU au', 'Valeur au']].concat(lignesMois(kP).map(({ l, e }) => [l.nom, nomCompte(l), R(e.investi), R(e.valeur), R(e.pv), e.pct, R(e.realise), e.frais, e.q || '', e.pru || '', e.kt || '', e.kv || ''])),
    [18, 14, 11, 11, 11, 10, 11, 8, 9, 11, 16, 10], [5]), 'Positions');
  X.utils.book_append_sheet(wb, mkSheet(X, [['Mois', 'Action', 'Compte', 'Opération', 'Montant', 'Frais', 'Provisions']].concat(S.port.ops.slice().sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : n0(a.n) - n0(b.n))).map((o) => { const l = LP.find((x) => x.id === o.l) || { nom: o.l }; return [o.k, l.nom, nomCompte(l), o.t === 'vente' ? 'Vente' : 'Achat', o.m, n0(o.fr), o.prov ? 'Oui' : 'Non']; })),
    [9, 18, 14, 11, 11, 8, 11], []), 'Mes actions');
  const sRows = []; Object.keys(S.sorties).sort().forEach((kk) => sortItems(kk).slice().reverse().forEach((x) => sRows.push([x.d, x.t, catS(x.c)[2], n0(x.m)])));
  const wsS = mkSheet(X, [['Date', 'Titre', 'Catégorie', 'Montant']].concat(sRows), [12, 34, 12, 10], []);
  sRows.forEach((_, i) => { const a = X.utils.encode_cell({ r: i + 1, c: 3 }); if (wsS[a]) wsS[a].z = '#,##0.00'; });
  X.utils.book_append_sheet(wb, wsS, 'Loisirs et sorties');
  const aRows = ((S.abos && S.abos.items) || []).map((it) => [it.t, catA(it.c)[2], it.freq === 'an' ? 'Annuel' : 'Mensuel', it.debut, it.fin || '', (it.versions || []).map((v) => `${fr2(v.m)} € dès ${v.from}`).join(' ; ')]);
  X.utils.book_append_sheet(wb, mkSheet(X, [['Abonnement', 'Catégorie', 'Fréquence', 'Début', 'Fin', 'Montants']].concat(aRows), [24, 12, 11, 9, 9, 44], []), 'Nécessaires');
  X.utils.book_append_sheet(wb, mkSheet(X, [['Mois', 'Étape', 'Détail', 'Fait le']]
    .concat(p.jalons.slice().sort((a, b) => (a.mois < b.mois ? -1 : 1)).map((j) => [j.mois, j.titre, j.detail || '', S.checklist.done[j.id] || ''])), [9, 52, 70, 12], []), 'Calendrier');
  const par = [['Paramètre', 'Valeur'], ['Version de l’app', APP_VERSION], ['Début du plan', p.debut], ['Fin de la projection', p.fin]]
    .concat(POCHES.map((x) => ['Solde de départ : ' + POCHE_LABEL[x], n0(p.soldes[x])]))
    .concat([['Rendement livrets avec LEP', p.taux.garantiAvecLEP], ['Rendement livrets sans LEP', p.taux.garantiSansLEP], ['Rendement actions', p.taux.actions], ['Rendement fonds euros', p.taux.av], ['Rendement crypto', p.taux.crypto],
      ['Plafond Livret A', p.plafonds.livretA], ['Plafond LDDS', p.plafonds.ldds], ['Plafond LEP', p.plafonds.lep], ['Plafond Livret Jeune', p.plafonds.livretJeune], ['Plafond provisions', p.plafonds.provisions],
      ['Crypto maximum', p.regles.cryptoMax], ['Rééquilibrage crypto en décembre', p.regles.reequilibrageCrypto ? 'oui' : 'non'], ['Fin du LEP', p.dates.finLEP], ['Fin du Livret Jeune', p.dates.finLivretJeune], ['Fin de la période non imposable', p.dates.finNonImposable || ''],
      ...VIE.map((v) => [v.l, vieDate(p, v.k)]),
      ['Fonds d’urgence visé', p.urgence.montant], ['Fonds d’urgence avant', p.urgence.avant], ['PEA : S&P 500', p.pea.sp500], ['PEA : pays émergents', p.pea.emergents], ['Jour de paie', cal.jourPaie], ['Décalage de la paie (mois)', cal.decalage], ['Jour de la CAF', cal.jourCaf], ['Jour des plans d’épargne', cal.jourPlans], ['Paie encaissée avant la première paie', n0(cal.avant.salaire)], ['Exporté le', new Date().toISOString().slice(0, 10)]]);
  const wsP = X.utils.aoa_to_sheet(par); wsP['!cols'] = [{ wch: 36 }, { wch: 16 }];
  par.forEach((row, i) => { if (i && /Rendement|maximum|PEA :/.test(row[0])) { const a = X.utils.encode_cell({ r: i, c: 1 }); if (wsP[a]) wsP[a].z = '0.0%'; } else if (i && typeof row[1] === 'number') { const a = X.utils.encode_cell({ r: i, c: 1 }); if (wsP[a]) wsP[a].z = '#,##0'; } });
  X.utils.book_append_sheet(wb, wsP, 'Paramètres');
  return X.write(wb, { bookType: 'xlsx', type: 'array' });
}
