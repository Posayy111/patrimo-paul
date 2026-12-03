/* ===================== CALENDRIER, RYTHME ET RÈGLES ===================== */
const RYTHME = [
  ['Chaque semaine', 'Noter tes sorties.'],
  ['Chaque mois', 'Le 16, tes plans d’épargne Trade Republic. Le dernier jour, enregistrer tes dépenses, saisir tes versements en bourse et ton relevé. Corrigeables jusqu’au 4.'],
  ['Chaque trimestre', 'Déclaration trimestrielle CAF tant que tu perçois la prime d’activité.'],
  ['Chaque printemps', 'Déclaration de revenus : formulaire 3916 pour chaque compte ouvert à l’étranger, 3916-bis pour la crypto, 2086 ou 2074 en cas de vente, case 2OP tant que tu es non imposable.'],
  ['Chaque décembre', 'Verser l’excédent des provisions sur l’assurance-vie, relire les hypothèses du plan.'],
];
const REGLES = [
  'L’argent nécessaire dans moins de 5 ans ne va pas en actions.',
  'La crypto reste sous {crypto} du patrimoine.',
  'Le fonds d’urgence couvre 4 à 6 mois de charges.',
  'Le loyer ne dépasse pas 33 % du salaire.',
  'On ne change pas l’allocation du PEA après une mauvaise année.',
  'Pas de crédit à la consommation ni de leasing : ta capacité d’emprunt vaut plus qu’une voiture.',
  'Ton salaire est ton premier levier, avant tout placement.',
  'On achète quand 15 à 20 % d’apport et 33 % d’endettement maximum le permettent.',
  'Pas de PER tant que tu n’es pas imposé à 30 %.',
  'Jamais d’IBAN, de numéro de compte ni de mot de passe dans cette app.',
];

function viewCalendrier() {
  const p = S.plan; const tk = today();
  const js = (p.jalons || []).slice().sort((a, b) => (a.mois < b.mois ? -1 : a.mois > b.mois ? 1 : 0));
  const years = [...new Set(js.map((j) => M.year(j.mois)))];
  const byYear = years.map((y) => `<p class="year">${y}</p><div class="group">${js.filter((j) => M.year(j.mois) === y).map((j) => jalonHTML(j, tk).replace('</div></div></div>', `</div><button class="del" data-act="delJalon" data-id="${esc(j.id)}">Supprimer</button></div></div>`)).join('')}</div>`).join('');
  const faits = js.filter((j) => S.checklist.done[j.id]).length;
  return `<p class="muted small">${faits} étape${faits > 1 ? 's' : ''} sur ${js.length} cochée${faits > 1 ? 's' : ''}.</p>
    ${byYear || '<p class="calm">Aucune étape pour l’instant.</p>'}
    <h2>Ajouter une étape</h2>
    <div id="form-jalon" class="group">${fMonth('jMois', 'Mois', M.clamp(tk, p.debut, p.fin))}${fAncre('jAncre', '', 'L’étape se décalera avec cette date de vie.')}${fTxt('jTitre', 'Étape', '')}${fTxt('jDetail', 'Détail (facultatif)', '')}</div>
    <div class="btns"><button class="btn ghost" data-act="addJalon">Ajouter l’étape</button></div>
    <h2>Le rythme</h2>
    <div class="group">${RYTHME.map(([t, d]) => `<div class="row"><div class="l"><h3>${t}</h3><div class="small muted">${d}</div></div></div>`).join('')}</div>
    <h2>Tes règles</h2>
    <div class="group pad"><ul class="plain">${REGLES.map((r) => `<li>${r.replace('{crypto}', pct(p.regles.cryptoMax, 0))}</li>`).join('')}</ul></div>`;
}



Object.assign(ACT, {
  addJalon: async () => {
    const f = readForm($('#form-jalon')); if (!f.jTitre) return toast('Écris l’étape à ajouter.'); if (!M.valid(f.jMois)) return toast('Choisis un mois valide.');
    S.plan.jalons.push(ancrer({ id: newId('j'), mois: f.jMois, titre: f.jTitre, detail: f.jDetail || '' }, f.jAncre, f.jMois));
    await save('plan', S.plan, 'Étape ajoutée'); render();
  },
  delJalon: async (el) => { if (!armed(el)) return; const id = el.dataset.id; S.plan.jalons = S.plan.jalons.filter((j) => j.id !== id); delete S.checklist.done[id]; await save('plan', S.plan); await save('checklist', S.checklist, 'Étape supprimée'); render(); },

});
