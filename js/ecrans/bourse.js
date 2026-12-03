/* ===================== BOURSE ===================== */

function ordreRow(label, v, sub) {
  const neg = v < -0.5;
  return `<div class="row"><div class="l">${esc(label)}${sub ? `<div class="tiny">${sub}</div>` : ''}</div><div class="r ${neg ? 'down' : ''}">${neg ? 'Vendre ' + eur(-v) : eur(v)}</div></div>`;
}

function scrBourse() {
  const p = S.plan; const k = moisEcran();
  const pv = boursePrevu(p, S.byKey, k); if (!pv) return `<div class="screen">${head('Bourse')}<p class="calm">Aucune projection pour ce mois.</p></div>`;
  const ph = moisCalc(p, k).ph; const saved = S.bourse[k]; const pre = !saved;
  const LG = lignesPlan(p);
  const rp = ordres(p, pv); const rpOf = (x) => ordres(p, x);
  const lignesK = LG.map((l) => ({ l, e: etatLigne(l, k) })).sort((a, b) => (a.e.valeur < 0.5) - (b.e.valeur < 0.5) || b.e.valeur - a.e.valeur);

  /* D'où vient l'argent du mois */
  const srcs = {}; pv.etapes.forEach((e) => { srcs[e.de] = (srcs[e.de] || 0) + e.montant; });
  const deSrc = { attente: 'de ta réserve', provisions: 'de tes provisions', garanti: 'de tes livrets', av: 'de ton assurance-vie', exterieur: 'd’un apport extérieur' };
  const partEp = Math.max(0, rp.total - Object.values(srcs).reduce((a, b) => a + b, 0));
  const morceaux = (partEp > 0.5 ? [`${eur(partEp)} de ton épargne`] : []).concat(Object.keys(srcs).map((d) => `${eur(srcs[d])} ${deSrc[d] || 'd’un transfert'}`));
  const synth = morceaux.length > 1 ? `${eur(rp.total)} à investir : ${morceaux.slice(0, -1).join(', ')} et ${morceaux[morceaux.length - 1]}.` : `${eur(rp.total)} à investir.`;

  /* Versements réalisés */
  const lastRel = lastReleve(S.releves);
  const showCto = UI.bourseVentes || (saved && n0(saved.ctoVente) > 0) || (lastRel && n0(lastRel.comptes.cto) > 0);
  /* Bitcoin : acheté à la main dans « Mes actions ». Le champ reste pour les mois déjà saisis ou un versement prévu par un projet */
  const showBtc = rp.btc > 0 || (saved && n0(saved.btc) > 0);
  const showBtcV = saved && n0(saved.btcVente) > 0;
  const val = (x) => (saved ? n0(saved[x]) : rp[x]);
  const prevu = (x) => (saved ? `Prévu : ${eur(rp[x])}` : '');
  let cmp = '';
  if (saved) {
    const g = bourseGroupes(saved); const tr = g.actions + g.crypto, tp = rp.total;
    cmp = `<div class="summary"><div><b class="${tr >= tp - 0.5 ? 'up' : 'down'}">${eur(tr)}</b><span>Investi ce mois, prévu ${eur(tp)}</span></div><div><b>${eurS(tr - tp)}</b><span>Écart avec le plan</span></div></div>`;
  }

  /* Cumul depuis le début */
  const ms = M.list(p.debut, k); let cumP = 0, cumR = 0, nS = 0;
  ms.forEach((m) => { const x = boursePrevu(p, S.byKey, m); if (x) cumP += rpOf(x).total; const d = S.bourse[m]; if (d) { const g = bourseGroupes(d); cumR += g.actions + g.crypto; nS++; } });
  const hist = Object.keys(S.bourse).sort().reverse().slice(0, 12).map((m) => {
    const g = bourseGroupes(S.bourse[m]); const x = boursePrevu(p, S.byKey, m); const tp = x ? rpOf(x).total : 0; const tr = g.actions + g.crypto;
    return `<div class="row tap" data-act="goMois" data-k="${m}"><div class="l">${mois(m)}</div><div class="r"><div>${eur(tr)}</div><div class="tiny ${tr >= tp - 0.5 ? 'up' : 'down'}">${eurS(tr - tp)} vs plan</div></div></div>`;
  }).join('');

  /* Performance, à chaque relevé */
  const rels = Object.keys(S.releves).filter((x) => x >= p.debut).sort();
  let perf;
  if (!rels.length) perf = '<p class="calm">Premier point à ton prochain relevé.</p>';
  else {
    const pf = perfAt(p, S.bourse, S.releves[rels[rels.length - 1]], S.port.ops);
    const lab = pf.N >= 12 ? 'par an' : `sur ${pf.N} mois`;
    const rr = (g) => (pf.N >= 12 ? g.ra : g.r), rh = (g) => (pf.N >= 12 ? g.rha : g.rh);
    const bloc = (nom, g) => `<div class="goal"><div class="top"><h3>${nom}</h3><span class="r">${eur(g.valeur)}</span></div>
      <div class="tiny"><span class="${g.pv >= 0 ? 'up' : 'down'}">${eurS(g.pv)}</span>, ${pct(rr(g))} ${lab}, hypothèse ${pct(rh(g))}${g.pvTotale !== undefined ? `. Depuis tes premiers achats : ${eurS(g.pvTotale)}` : ''}</div></div>`;
    const tbl = rels.map((x) => { const f = perfAt(p, S.bourse, S.releves[x], S.port.ops); const t = f.total; return `<tr><td>${finMois(x)}</td><td>${eur(t.valeur)}</td><td>${eur(t.hyp)}</td><td class="${t.ecart >= 0 ? 'up' : 'down'}">${eurS(t.ecart)}</td><td>${pct(f.N >= 12 ? t.ra : t.r)}</td></tr>`; }).join('');
    perf = `<p class="tiny sous-titre">Au ${finMois(pf.k)}, d’après ton relevé.</p>
      <div class="group">${bloc('PEA et compte-titres', pf.actions)}${bloc('Crypto', pf.crypto)}${bloc('Total', pf.total)}</div>
      ${pf.manquants ? `<p class="warn">${pf.manquants} mois sans versements saisis : plus-value surestimée.</p>` : ''}
      ${rels.length > 1 ? `<details class="later"><summary>Relevé après relevé</summary><div class="scroll-x"><table class="tbl"><thead><tr><th>Date</th><th>Valeur</th><th>Hypothèse</th><th>Écart</th><th>Rendement</th></tr></thead><tbody>${tbl}</tbody></table></div></details>` : ''}`;
  }

  return `<div class="screen">
    ${head('Bourse')}
    ${stepper(k, esc(ph.nom))}

    <h2>Ordres du mois</h2>
    <p class="tiny sous-titre">${synth}</p>
    <div id="form-bourse"><div class="group">
      ${fNum('sp500', 'S&P 500, PEA', val('sp500'), { pre, hint: prevu('sp500') })}
      ${fNum('em', 'Pays émergents, PEA', val('em'), { pre, hint: prevu('em') })}
      ${LG.filter((l) => (rp['l_' + l.id] > 0 && l.id !== idBtcLie(p)) || (saved && n0(saved['l_' + l.id]) > 0)).map((l) => fNum('l_' + l.id, `${l.nom}, ${nomCompte(l)}`, val('l_' + l.id), { pre, hint: prevu('l_' + l.id) })).join('')}
      ${showBtc ? fNum('btc', 'Bitcoin', val('btc'), { pre, hint: [prevu('btc'), idBtcLie(p) ? `Compté dans ta ligne ${esc((lignesPlan(p).find((l) => l.id === idBtcLie(p)) || {}).nom || '')} de « Mes actions »` : ''].filter(Boolean).join('. ') }) : ''}
      ${showBtcV ? fNum('btcVente', 'Bitcoin vendu', val('btcVente'), { pre }) : ''}
      ${showCto ? fNum('ctoVente', 'Compte-titres vendu', saved ? n0(saved.ctoVente) : 0, { pre }) : ''}
    </div></div>
    ${!showCto ? '<button class="link" data-act="bourseVentes" style="margin-top:10px">Afficher la ligne de vente</button>' : ''}
    <div class="btns"><button class="btn" data-act="saveBourse">Enregistrer les versements</button>${saved ? '<button class="btn danger" data-act="delBourse">Effacer ce mois</button>' : ''}</div>
    ${cmp}

    <h2>Mes actions</h2>
    ${lignesK.length ? `<div class="group">${lignesK.map(({ l, e }) => ligneRow(l, e)).join('')}${lignesK.length > 1 ? totalActions(lignesK) : ''}</div>` : ''}
    <div class="btns"><button class="btn ghost" data-act="opNew">Acheter ou vendre</button>${lignesK.some((x) => x.e.valeur >= 0.5) ? '<button class="btn ghost" data-act="valsEdit">Mettre à jour les valeurs</button>' : ''}</div>

    <h2>Performance</h2>
    ${perf}

    <h2>Depuis le début du plan</h2>
    <div class="summary"><div><b>${eur(cumR)}</b><span>Investi, sur ${nS} mois saisi${nS > 1 ? 's' : ''}</span></div><div><b>${eur(cumP)}</b><span>Prévu jusqu’en ${mois(k)}</span></div></div>
    ${hist ? `<details class="later"><summary>Mois enregistrés</summary><div class="group">${hist}</div></details>` : ''}

    <details class="later"><summary>Réglages bourse</summary>
      <div class="group" id="form-breg">${fNum('peaSp', 'S&P 500 dans le PEA', p.pea.sp500, { pct: true })}${fNum('peaEm', 'Pays émergents dans le PEA', p.pea.emergents, { pct: true })}${fNum('bAvA', 'Investi avant le plan : PEA et compte-titres', p.bourse.investiAvant.actions, { hint: 'Facultatif, pour ta plus-value depuis tes premiers achats.' })}${fNum('bAvC', 'Investi avant le plan : crypto', p.bourse.investiAvant.crypto)}</div>
      <div class="btns"><button class="btn ghost" data-act="saveBourseReg">Enregistrer les réglages bourse</button></div>
    </details>
  </div>
  ${UI.sheet ? sheetBourse(k) : ''}`;
}



Object.assign(ACT, {
  /* Bourse */
  bourseVentes: () => { UI.bourseVentes = true; render(); },
  saveBourseReg: async () => {
    const f = readForm($('#form-breg')); const p = S.plan;
    if (Math.abs(f.peaSp + f.peaEm - 1) > 0.001) return toast('Le PEA doit faire 100 % au total.');
    p.pea = { sp500: f.peaSp, emergents: f.peaEm }; p.bourse = Object.assign({}, p.bourse, { investiAvant: { actions: f.bAvA, crypto: f.bAvC } });
    recompute(); await save('plan', p, 'Réglages bourse enregistrés'); render();
  },
  saveBourse: async () => {
    const k = UI.mois; const f = readForm($('#form-bourse'));
    const data = Object.assign({}, S.bourse[k] || {}, f, { k, savedAt: new Date().toISOString() });
    S.bourse[k] = data;
    if (await save('bourse-' + k, data, `Versements ${deMois(k)} enregistrés`)) render();
  },
  delBourse: async (el) => { if (!armed(el)) return; const k = UI.mois; delete S.bourse[k]; await remove('bourse-' + k, 'Versements effacés'); render(); },

});
