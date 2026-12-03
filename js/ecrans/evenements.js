/* ===================== ÉVÉNEMENTS ET PROJETS ===================== */
function viewEvents() {
  const p = S.plan; const tk = M.clamp(today(), p.debut, p.fin);
  const ev = p.evenements.slice().sort((a, b) => (a.mois < b.mois ? -1 : 1));
  const ln = (id) => (id === 'sp500' ? 'S&P 500' : id === 'em' ? 'émergents' : (lignesPlan(p).find((l) => l.id === id) || { nom: id }).nom);
  const trajet = (e) => (e.vers === 'sortie' ? `payé par : ${POCHE_LABEL[e.de] || e.de}` : `${POCHE_LABEL[e.de] || e.de} vers ${e.vers === 'actions' && e.ligne ? ln(e.ligne) : POCHE_LABEL[e.vers] || e.vers}`);
  const rel = lastReleve(S.releves);
  const bes = besoinsGarantis(p, tk < p.debut ? p.debut : tk);
  const livReels = rel ? releveParPoche(rel).garanti : n0(p.soldes.garanti);
  const prj = projets(p, S.byKey);
  const chipTxt = { ok: 'Financé', entame: 'Entame l’urgence', non: 'Non financé' };
  const ka = vieDate(p, 'achat'); const kaV = ka ? M.add(ka, -1) : '';
  const kr = kaV && S.byKey[kaV] ? kaV : p.dates.revueAchat && S.byKey[p.dates.revueAchat] ? p.dates.revueAchat : p.fin;
  const rr = S.byKey[kr]; const apport = rr ? rr.garanti + rr.av - n0(p.urgence.montant) : 0;
  return `<h2 style="margin-top:4px">Objectifs</h2>
    <div class="group">
      <div class="goal"><div class="top"><h3>Livrets nécessaires</h3><span class="r">${eur(livReels)} sur ${eur(bes.total)}</span></div>
        <div class="prog"><span style="width:${Math.min(100, bes.total ? livReels / bes.total * 100 : 100).toFixed(1)}%"></span></div>
        <div class="tiny">Fonds d’urgence de ${eur(bes.urgence)} et ${eur(bes.projets)} de projets à venir.</div></div>
      ${prj.map((g) => `<div class="goal"><div class="top"><h3>${esc(g.nom)}</h3><span class="chip ${g.statut}">${chipTxt[g.statut]}</span></div><div class="tiny">${eur(g.montant)}, ${g.debut === g.fin ? mois(g.debut) : `${deMoisC(g.debut)} à ${mois(g.fin)}`}</div></div>`).join('')}
      <div class="goal"><div class="top"><h3>${ka ? `Achat ${deMoisC(ka)}` : 'Futur achat'}</h3><span class="r">${eur(Math.max(0, apport))}</span></div>
        <div class="tiny">Livrets et assurance-vie en ${mois(kr)}, hors fonds d’urgence.</div></div>
    </div>
    <h2>Événements</h2>
    ${ev.length ? `<div class="group">${ev.map((e) => `<div class="row tap" data-act="editEvent" data-id="${esc(e.id)}"><div class="l"><h3>${esc(e.libelle)}</h3><div class="tiny">${mois(e.mois)}${n0(e.nbMois) > 1 ? `, sur ${e.nbMois} mois` : ''}, ${esc(trajet(e))}</div></div><div class="r">${eur(e.montant)}</div></div>`).join('')}</div>` : '<p class="calm">Aucun événement prévu.</p>'}
    <div class="btns"><button class="btn ghost" data-act="addEvent">Ajouter un événement</button></div>`;
}
function scrEventEdit() {
  const u = UI.edit; const e = u.draft || clone(S.plan.evenements.find((x) => x.id === u.id) || {});
  if (!e.id) { UI.edit = null; return scrPlan(); }
  const pOpts = POCHES.map((x) => [x, POCHE_LABEL[x]]);
  return `<div class="screen">
    ${back('Événements')}
    ${head(u.draft ? 'Nouvel événement' : 'Modifier l’événement')}
    <div id="form-event"><div class="group">
      ${fTxt('libelle', 'Libellé', e.libelle || '')}
      ${fTxt('projet', 'Projet', e.projet || '', 'Même nom de projet = regroupé dans les objectifs.')}
      ${fMonth('mois', 'Premier mois', e.mois || S.plan.debut)}
      ${fAncre('ancre', e.ancre, 'Si cette date de vie change, l’événement se décale avec elle.')}
      ${fNum('nbMois', 'Étalé sur', e.nbMois || 1, { unit: 'mois' })}
      ${fNum('montant', 'Montant total', e.montant || 0)}
      ${fSel('de', 'Pris sur', e.de || 'garanti', pOpts.concat([['exterieur', 'Apport extérieur, argent reçu']]))}
      ${fSel('vers', 'Destination', e.vers || 'sortie', [['sortie', 'Dépense (sort du patrimoine)']].concat(pOpts))}
      ${fSel('ligne', 'Ligne, si la destination est le PEA', e.ligne || '', [['', 'Répartition S&P 500 et émergents'], ['sp500', 'S&P 500 uniquement'], ['em', 'Émergents uniquement']].concat(lignesPlan(S.plan).filter((l) => l.compte !== 'crypto').map((l) => [l.id, l.nom])))}
    </div></div>
    <div class="btns"><button class="btn" data-act="saveEvent">Enregistrer l’événement</button>${u.draft ? '' : '<button class="btn danger" data-act="delEvent">Supprimer l’événement</button>'}</div>
  </div>`;
}



Object.assign(ACT, {
  editEvent: (el) => { UI.edit = { type: 'event', id: el.dataset.id }; render(); window.scrollTo(0, 0); },
  addEvent: () => { UI.edit = { type: 'event', draft: { id: newId('e'), libelle: '', projet: '', mois: M.clamp(today(), S.plan.debut, S.plan.fin), nbMois: 1, montant: 0, de: 'garanti', vers: 'sortie' } }; render(); window.scrollTo(0, 0); },
  saveEvent: async () => {
    const f = readForm($('#form-event')); const p = S.plan; const id = UI.edit.draft ? UI.edit.draft.id : UI.edit.id;
    if (!f.libelle) return toast('Donne un libellé à l’événement.');
    if (!M.valid(f.mois)) return toast('Choisis un mois valide.');
    if (f.montant <= 0) return toast('Le montant doit être positif.');
    if (f.de === f.vers) return toast('La poche de départ et la destination doivent être différentes.');
    const e = ancrer({ id, libelle: f.libelle, projet: f.projet, mois: f.mois, nbMois: Math.max(1, Math.round(f.nbMois)), montant: f.montant, de: f.de, vers: f.vers, ligne: f.vers === 'actions' ? (f.ligne || '') : '' }, f.ancre, f.mois);
    const i = p.evenements.findIndex((x) => x.id === id); if (i >= 0) p.evenements[i] = e; else p.evenements.push(e);
    recompute(); UI.edit = null; await save('plan', p, 'Événement enregistré'); render();
  },
  delEvent: async (el) => { if (!armed(el)) return; const p = S.plan; p.evenements = p.evenements.filter((x) => x.id !== UI.edit.id); recompute(); UI.edit = null; await save('plan', p, 'Événement supprimé'); render(); },

});
