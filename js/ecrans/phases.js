/* ===================== PHASES ===================== */
function phaseDraft() {
  const u = UI.edit; if (u.draft) return u.draft;
  const ph = S.plan.phases.find((x) => x.id === u.id); return ph ? clone(ph) : null;
}
function scrPhaseEdit() {
  const d = phaseDraft(); if (!d) { UI.edit = null; return scrPlan(); }
  const sal = n0(d.revenus.salaire);
  const H = {
    salaire: 'Net après impôt, versé sur ton compte.',
    hausse: 'Appliquée chaque année à partir du début de la phase. Repère : 2 à 4 %.',
    logement: sal ? `Repère : 33 % du salaire maximum, soit ${eur(sal / 3)}.` : 'Repère : 33 % du salaire maximum.',
    loisirs: sal ? `Repère : 10 à 20 % du salaire, soit ${eur(sal * 0.1)} à ${eur(sal * 0.2)}.` : '',
    pv: sal ? `Repère : 5 à 10 % du salaire, soit ${eur(sal * 0.05)} à ${eur(sal * 0.1)}. Versé chaque mois sur TR Espèces.` : '',
    pd: 'Ce que tu dépenses en moyenne sur cette poche : vacances, cadeaux, matériel, santé.',
    aActions: 'L’argent sans échéance à moins de 5 ans.',
    aCrypto: `Plafond : ${pct(S.plan.regles.cryptoMax, 0)} du patrimoine, en simple alerte. Ton bitcoin s’achète à la main dans « Mes actions ».`,
    aAv: 'Laisse à 0 % : le surplus des livrets et des provisions y bascule tout seul.',
  };
  const isNew = !!UI.edit.draft;
  return `<div class="screen">
    ${back('Phases')}
    ${head(isNew ? 'Nouvelle phase' : d.nom)}
    <div id="form-phase">
      <div class="group">${fTxt('nom', 'Nom de la phase', d.nom)}${fMonth('debut', 'Début', d.debut, 'La phase dure jusqu’au début de la suivante.')}${fAncre('ancre', d.ancre, 'Si cette date de vie change, la phase se décale avec elle.')}${fTxt('lieu', 'Logement', d.logement || '', 'Par exemple : chez mes parents, studio meublé.')}</div>
      <h2>Revenus mensuels</h2>
      <div class="group">${fNum('salaire', 'Salaire net', d.revenus.salaire, { hint: H.salaire })}${fNum('caf', 'CAF', d.revenus.caf)}${fNum('autres', 'Autres revenus', d.revenus.autres)}${fNum('hausse', 'Hausse annuelle', d.hausse, { pct: true, hint: H.hausse })}</div>
      <h2>Dépenses courantes mensuelles</h2>
      <div class="group">${CATS.map((x) => fNum(x, lbl(x), d.depenses[x], { hint: H[x] || '' })).join('')}</div>
      <h2>Provisions</h2>
      <div class="group">${fNum('pv', 'Versement mensuel', d.provisions.versement, { hint: H.pv })}${fNum('pd', 'Dépenses moyennes par mois', d.provisions.depenses, { hint: H.pd })}</div>
      <h2>Répartition de l’épargne</h2>
      <div class="group">${fNum('aActions', 'PEA et actions', d.alloc.actions, { pct: true, hint: H.aActions })}${fNum('aGaranti', 'Livrets', d.alloc.garanti, { pct: true })}${fNum('aCrypto', 'Crypto', d.alloc.crypto, { pct: true, hint: H.aCrypto })}${fNum('aAv', 'Assurance-vie', d.alloc.av || 0, { pct: true, hint: H.aAv })}</div>
      <div id="alloc-warn"></div>
      <h2>Note</h2>
      <div class="group">${fArea('note', 'Pour te souvenir des hypothèses', d.note || '')}</div>
    </div>
    <div id="ph-sum"></div>
    <div class="btns"><button class="btn" data-act="savePhase">Enregistrer la phase</button>
      ${isNew ? '' : '<button class="btn ghost" data-act="dupPhase">Créer une phase suivante à partir de celle-ci</button>'}
      ${!isNew && S.plan.phases.length > 1 ? '<button class="btn danger" data-act="delPhase">Supprimer la phase</button>' : ''}</div>
  </div>`;
}
function phaseFromForm() {
  const f = readForm($('#form-phase')); const d = phaseDraft();
  const o = clone(d);
  o.nom = f.nom || 'Phase sans nom'; o.debut = f.debut; o.logement = f.lieu; o.note = f.note;
  o.revenus = { salaire: f.salaire, caf: f.caf, autres: f.autres }; o.hausse = f.hausse;
  o.depenses = {}; CATS.forEach((x) => { o.depenses[x] = f[x]; });
  o.provisions = { versement: f.pv, depenses: f.pd };
  o.alloc = { actions: f.aActions, garanti: f.aGaranti, crypto: f.aCrypto, av: f.aAv };
  return ancrer(o, f.ancre, o.debut);
}
function updatePhaseSummary() {
  const box = $('#ph-sum'); if (!box || !$('#form-phase')) return;
  const o = phaseFromForm(); const c = phaseCalc(o, o.debut && M.valid(o.debut) ? o.debut : S.plan.debut);
  const sum = allocTotal(o.alloc);
  box.innerHTML = `<div class="summary"><div><b class="${c.epargne < 0 ? 'down' : ''}">${eur(c.epargne)}</b><span>Épargne par mois</span></div><div><b>${pct(c.taux, 0)}</b><span>Taux d’épargne</span></div></div>`;
  const w = $('#alloc-warn'); if (w) w.innerHTML = Math.abs(sum - 1) > 0.001 ? `<p class="warn">La répartition fait ${pct(sum)} : elle doit faire 100 %.</p>` : '';
}


Object.assign(ACT, {
  editPhase: (el) => { UI.tab = 'plan'; UI.planView = 'budget'; UI.edit = { type: 'phase', id: el.dataset.id }; render(); window.scrollTo(0, 0); },
  addPhase: () => {
    const last = S.plan.phases[S.plan.phases.length - 1]; const d = clone(last);
    d.id = newId('p'); d.nom = 'Nouvelle phase'; d.debut = M.clamp(M.add(last.debut, 12), S.plan.debut, S.plan.fin); d.note = ''; delete d.ancre; delete d.ecart;
    UI.edit = { type: 'phase', draft: d }; render(); window.scrollTo(0, 0);
  },
  dupPhase: () => {
    const o = phaseFromForm(); o.id = newId('p'); o.nom = o.nom + ' (suite)'; o.debut = M.clamp(M.add(o.debut, 12), S.plan.debut, S.plan.fin); o.note = ''; delete o.ancre; delete o.ecart;
    UI.edit = { type: 'phase', draft: o }; render(); window.scrollTo(0, 0); toast('Nouvelle phase préparée : ajuste-la, puis enregistre.');
  },
  savePhase: async () => {
    const o = phaseFromForm(); const p = S.plan;
    if (!M.valid(o.debut)) return toast('Choisis un mois de début valide.');
    if (o.debut < p.debut || o.debut > p.fin) return toast(`Le début doit être entre ${mois(p.debut)} et ${mois(p.fin)}.`);
    if (p.phases.some((x) => x.id !== o.id && x.debut === o.debut)) return toast('Une autre phase commence déjà ce mois-là.');
    const sum = allocTotal(o.alloc);
    if (Math.abs(sum - 1) > 0.001) return toast(`La répartition de l’épargne fait ${pct(sum)} : ramène-la à 100 %.`);
    const i = p.phases.findIndex((x) => x.id === o.id); if (i >= 0) p.phases[i] = o; else p.phases.push(o);
    sortPhases(p); if (p.phases[0].debut !== p.debut) { p.phases[0].debut = p.debut; toast('La première phase démarre toujours au début du plan.'); }
    recompute(); UI.edit = null;
    if (await save('plan', p, 'Phase enregistrée')) render(); else render();
  },
  delPhase: async (el) => {
    if (!armed(el)) return; const p = S.plan; p.phases = p.phases.filter((x) => x.id !== UI.edit.id);
    sortPhases(p); p.phases[0].debut = p.debut; recompute(); UI.edit = null; await save('plan', p, 'Phase supprimée'); render();
  },
});
