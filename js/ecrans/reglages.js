/* ===================== RÉGLAGES, SAUVEGARDE, À PROPOS ===================== */
function scrReglages() {
  const p = S.plan; const cal = calendrier(p); const uLien = p.vie.liens.urgence;
  return `<div class="screen">${back('Réglages')}${head('Réglages du plan')}
    <div id="form-reg">
      <h2>Période du plan</h2>
      <div class="group">${fMonth('debut', 'Début', p.debut, 'Les soldes de départ sont ceux du jour du début.')}${fMonth('fin', 'Fin de la projection', p.fin)}</div>
      <h2>Calendrier du mois</h2>
      <div class="group">${fNum('cJP', 'Jour de paie', cal.jourPaie, { unit: '\u200b', hint: 'Le jour où ta paie arrive sur ton compte.' })}${fNum('cDec', 'Décalage de la paie', cal.decalage, { unit: 'mois', hint: 'Ta paie d’octobre arrive en novembre : décalage d’un mois. La CAF suit le même décalage.' })}${fNum('cJC', 'Jour de la CAF', cal.jourCaf, { unit: '\u200b' })}${fNum('cJPl', 'Jour des plans d’épargne', cal.jourPlans, { unit: '\u200b', hint: 'Trade Republic propose le 2 ou le 16.' })}${fNum('cAvS', 'Paie encaissée avant ta première paie', cal.avant.salaire, { hint: 'Ce que tu reçois le premier mois du plan, ici ta gratification de septembre.' })}${fNum('cAvC', 'CAF encaissée avant ta première paie', cal.avant.caf)}</div>
      <h2>Soldes de départ</h2>
      <div class="group">${POCHES.map((x) => fNum('s_' + x, POCHE_LABEL[x], p.soldes[x])).join('')}</div>
      <h2>Rendements annuels</h2>
      <div class="group">${fNum('tGA', 'Livrets avec le LEP', p.taux.garantiAvecLEP, { pct: true })}${fNum('tGS', 'Livrets sans le LEP', p.taux.garantiSansLEP, { pct: true })}${fNum('tAct', 'PEA et actions', p.taux.actions, { pct: true, hint: 'Hypothèse prudente pour un ETF actions, nette de frais.' })}${fNum('tAv', 'Fonds euros', p.taux.av, { pct: true })}${fNum('tCry', 'Crypto', p.taux.crypto, { pct: true, hint: 'Laissé à 0 % : aucune projection sérieuse n’est possible.' })}${fNum('tPro', 'Provisions (TR Espèces)', p.taux.provisions || 0, { pct: true })}${fNum('tAtt', 'À investir (TR Espèces)', p.taux.attente || 0, { pct: true, hint: 'Taux après prélèvements sociaux.' })}</div>
      <h2>Plafonds</h2>
      <div class="group">${fNum('pLA', 'Livret A', p.plafonds.livretA)}${fNum('pLD', 'LDDS', p.plafonds.ldds)}${fNum('pLEP', 'LEP', p.plafonds.lep)}${fNum('pLJ', 'Livret Jeune', p.plafonds.livretJeune)}${fNum('pPro', 'Poche provisions', p.plafonds.provisions, { hint: 'Chaque décembre, l’excédent part sur l’assurance-vie.' })}${fNum('rCry', 'Crypto dans le patrimoine', p.regles.cryptoMax, { pct: true, hint: 'Au-dessus, une simple alerte, sans vente.' })}</div>
      <div class="group">${fCheck('rReeq', 'Rééquilibrer la crypto chaque décembre dans la projection', p.regles.reequilibrageCrypto, 'Dans la projection seulement : l’excédent y est reversé sur le PEA, mais l’app ne te propose jamais de vendre.')}</div>
      <h2>Dates clés</h2>
      <div class="group">${fMonth('dLEP', 'Fin du LEP', p.dates.finLEP || '', 'Le plafond des livrets baisse, le surplus part sur le fonds euros.')}${fMonth('dLJ', 'Fin du Livret Jeune', p.dates.finLivretJeune || '')}${fMonth('dNI', 'Fin de la période non imposable', p.dates.finNonImposable || '')}${vieDate(p, 'achat') ? '' : fMonth('dRev', 'Première revue pour un achat', p.dates.revueAchat || '', 'Ou fixe ta date d’achat dans les dates de vie.')}</div>
      <h2>Fonds d’urgence</h2>
      <div class="group">${fNum('uMont', 'Montant visé', p.urgence.montant)}${fMonth('uAv', 'À atteindre avant', p.urgence.avant, uLien && vieDate(p, uLien.ancre) ? esc(`${ecartTxt(uLien.ancre, uLien.ecart).replace(/^./, (c) => c.toUpperCase())}, se décale avec ${vieDef(uLien.ancre).de}.`) : '')}${fNum('uMois', 'Repère en mois de charges', p.regles.urgenceMois, { unit: 'mois' })}</div>
    </div>
    <div class="btns"><button class="btn" data-act="saveReg">Enregistrer les réglages</button></div>
  </div>`;
}

function scrSauvegarde() {
  const dlOk = !!S.dl || HORS_CLAUDE;
  return `<div class="screen">${back('Réglages')}${head('Sauvegarde')}
    <h2>Export Excel</h2>
    <p class="muted small">Toutes tes données dans un classeur.</p>
    <div class="btns"><button class="btn" data-act="exportXlsx"${dlOk ? '' : ' disabled'}>Exporter en Excel</button></div>
    <h2>Sauvegarde complète</h2>
    <p class="muted small">Un fichier avec toutes tes données, à faire après chaque relevé, et avant de passer d’une version de l’app à l’autre.</p>
    <div class="btns"><button class="btn ghost" data-act="exportJson"${dlOk ? '' : ' disabled'}>Télécharger la sauvegarde</button></div>
    ${dlOk ? '' : '<p class="warn">Les téléchargements ne sont pas disponibles dans cet affichage. Ouvre l’app depuis ton lien claude.ai.</p>'}
    <h2>Restaurer</h2>
    <p class="muted small">Remplace toutes les données actuelles par celles d’une sauvegarde.</p>
    <label class="btn danger" for="restore-file">Choisir un fichier de sauvegarde</label>
    <input id="restore-file" type="file" accept="application/json,.json" data-restore="1" hidden>
  </div>`;
}

function scrApropos() {
  const where = S.mode === 'db' && S.fb
    ? `Tes données sont enregistrées dans ton projet Firebase, rattachées à ton compte Google${S.fbUser ? ` (${esc(S.fbUser)})` : ''}. Elles sont synchronisées entre tous les appareils où tu te connectes.`
    : S.mode === 'db'
      ? 'Tes données sont enregistrées dans ton espace privé, rattaché à ton compte Claude. Même si tu partageais le lien de l’app, tes chiffres resteraient visibles de toi seul.'
      : HORS_CLAUDE
        ? 'Tes données sont enregistrées dans ce navigateur uniquement. Pour les retrouver sur tes autres appareils, configure la synchronisation (Réglages > Synchronisation), et garde une sauvegarde à jour.'
        : 'Tes données sont enregistrées dans ce navigateur uniquement. Pour les retrouver sur tous tes appareils, ouvre l’app depuis ton lien claude.ai en étant connecté à ton compte.';
  return `<div class="screen">${back('Réglages')}${head('À propos')}
    <h2>Tes données</h2><p>${where}</p>
    <h2>Nouveautés de la v${APP_VERSION}</h2><p class="tiny sous-titre">${moisLong(APP_DATE).replace(/^./, (c) => c.toUpperCase())}</p>
    <div class="group pad"><ul class="plain">${NOUVEAUTES.map((x) => `<li>${x}</li>`).join('')}</ul></div>
    <h2>Avertissement</h2><p class="muted">Outil indicatif et pédagogique. Il ne constitue ni un conseil en investissement, ni un conseil fiscal ou juridique. Les taux, plafonds et règles fiscales évoluent : vérifie-les chaque année.</p>
    ${pied()}
  </div>`;
}


Object.assign(ACT, {
  /* Réglages */
  saveReg: async () => {
    const f = readForm($('#form-reg')); const p = S.plan;
    if (!M.valid(f.debut) || !M.valid(f.fin) || f.fin <= f.debut) return toast('Vérifie les dates de début et de fin du plan.');
    if (M.diff(f.debut, f.fin) > 360) return toast('La projection est limitée à 30 ans.');
    for (const [k, l] of [['dLEP', 'fin du LEP'], ['dLJ', 'fin du Livret Jeune'], ['uAv', 'fonds d’urgence']]) if (f[k] && !M.valid(f[k])) return toast(`Date invalide : ${l}.`);
    if (f.cDec < 0 || f.cDec > 3) return toast('Le décalage de la paie doit être compris entre 0 et 3 mois.');
    if ([f.cJP, f.cJC, f.cJPl].some((j) => j < 1 || j > 31)) return toast('Les jours du calendrier doivent être compris entre 1 et 31.');
    p.debut = f.debut; p.fin = f.fin;
    POCHES.forEach((x) => { p.soldes[x] = f['s_' + x]; });
    p.taux = { garantiAvecLEP: f.tGA, garantiSansLEP: f.tGS, actions: f.tAct, av: f.tAv, crypto: f.tCry, provisions: f.tPro, attente: f.tAtt };
    p.plafonds = { livretA: f.pLA, ldds: f.pLD, lep: f.pLEP, livretJeune: f.pLJ, provisions: f.pPro };
    p.regles = { cryptoMax: f.rCry, reequilibrageCrypto: f.rReeq, urgenceMois: f.uMois };
    p.dates = { finLEP: f.dLEP || p.fin, finLivretJeune: f.dLJ || M.add(p.debut, -1), finNonImposable: f.dNI, revueAchat: f.dRev !== undefined ? f.dRev : (p.dates.revueAchat || '') };
    p.urgence = { montant: f.uMont, avant: f.uAv || p.debut };
    const uL = p.vie.liens.urgence; if (uL && vieDate(p, uL.ancre)) uL.ecart = M.diff(vieDate(p, uL.ancre), p.urgence.avant);
    p.calendrier = { jourPaie: Math.round(f.cJP), decalage: Math.round(f.cDec), jourCaf: Math.round(f.cJC), jourPlans: Math.round(f.cJPl), avant: { salaire: f.cAvS, caf: f.cAvC } };
    sortPhases(p); p.phases[0].debut = p.debut; UI.selK = null; UI.mois = null;
    recompute(); await save('plan', p, 'Réglages enregistrés'); render();
  },

  newPlan: async () => { S.plan = planVierge(M.now()); normalize(S.plan); recompute(); await save('plan', S.plan, 'Plan créé : commence par les réglages.'); UI.tab = 'plan'; UI.plus = 'reglages'; render(); },
});
