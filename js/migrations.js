/* ===================== MISES À JOUR DU PLAN AU CHARGEMENT ===================== */

function normalize(p) {
  p.phases = p.phases || []; p.evenements = p.evenements || []; p.jalons = p.jalons || []; p.libelles = p.libelles || {};
  p.pea = p.pea || { sp500: 0.85, emergents: 0.15 }; p.dates = p.dates || {};
  p.regles = p.regles || { cryptoMax: 0.05, reequilibrageCrypto: true, urgenceMois: 4 };
  p.urgence = p.urgence || { montant: 0, avant: p.debut };
  p.bourse = p.bourse || { investiAvant: { actions: 0, crypto: 0 } }; p.bourse.investiAvant = p.bourse.investiAvant || { actions: 0, crypto: 0 };
  p.plafonds = p.plafonds || { livretA: 22950, ldds: 12000, lep: 10000, livretJeune: 1600, provisions: 2500 };
  sortPhases(p);
  let maj = false;
  if (!p.vie) { p.vie = { dates: { depart: '', mariage: '', achat: '' }, liens: {} }; maj = migrerVie2026(p) ? 'vie' : true; }
  p.vie.dates = p.vie.dates || {}; p.vie.liens = p.vie.liens || {};
  if (!p.vie.rev) { if (migrerVie2026b(p)) maj = 'vie'; p.vie.rev = 2; maj = maj || true; }
  p.majs = p.majs || [];
  if (!p.majs.includes(MAJ_BTC)) { migrerBitcoin2026(p); p.majs.push(MAJ_BTC); maj = maj === 'vie' ? maj : 'bitcoin'; }
  return maj;
}

/* Mise à jour unique de décembre 2026 : départ en novembre 2029, mariage en novembre 2030, puis le T3 de tes parents, achat en novembre 2032 */
function migrerVie2026(p) {
  const ph = (id) => p.phases.find((x) => x.id === id), ev = (id) => p.evenements.find((x) => x.id === id), jl = (id) => p.jalons.find((x) => x.id === id);
  const p5 = ph('p5'), p6 = ph('p6');
  if (!p5 || !p6 || p6.nom !== 'Marié, T2 partagé') return false;
  const lien = (o, ancre, ecart) => { if (o) { o.ancre = ancre; o.ecart = ecart; } return o; };
  /* Salaires : même progression de 3 % par an que la phase CDI */
  lien(p5, 'depart', 0); p5.revenus.salaire = 2637;
  lien(p6, 'mariage', 0); p6.revenus.salaire = 2716;
  Object.assign(p6, { nom: 'Marié, T3 de mes parents', logement: 'T3 de mes parents', note: 'Montants = ta part. Les revenus de ta femme ne sont pas comptés. Loyer du T3 à fixer avec tes parents : le montant reprend ta part du T2 prévu avant.' });
  if (!ph('p7')) {
    const p7 = clone(p6);
    Object.assign(p7, { id: 'p7', nom: 'Propriétaires', logement: 'Résidence principale', note: 'Montants = ta part. Remplace le loyer par ta part de la mensualité, assurance et taxe foncière comprises. Les autres montants reprennent la phase précédente.' });
    p7.revenus.salaire = 2881; lien(p7, 'achat', 0); p7.debut = '2032-11'; p.phases.push(p7);
  }
  lien(ev('e3'), 'depart', 0);
  lien(ev('e2'), 'mariage', -9); lien(ev('e4'), 'mariage', -5); lien(ev('e5'), 'mariage', 0);
  const e6 = lien(ev('e6'), 'mariage', 1); if (e6) Object.assign(e6, { libelle: 'Installation dans le T3 (ta part)', projet: 'Installation du T3' });
  lien(jl('j22'), 'mariage', -12); lien(jl('j23'), 'depart', -2); lien(jl('j24'), 'depart', -1);
  const j25 = lien(jl('j25'), 'depart', 0); if (j25) j25.detail = 'Préavis d’un mois en zone tendue : tu restes libre pour rejoindre le T3 après le mariage.';
  const j26 = lien(jl('j26'), 'mariage', -2); if (j26) Object.assign(j26, { titre: 'Organiser l’emménagement dans le T3', detail: 'Fixe avec tes parents le loyer ou ta participation, et donne ton préavis pour le studio : un mois en zone tendue.' });
  lien(jl('j27'), 'mariage', 0);
  const j28 = lien(jl('j28'), 'mariage', 1); if (j28) j28.titre = 'Emménager à deux dans le T3';
  const j29 = lien(jl('j29'), 'achat', -60); if (j29) Object.assign(j29, { titre: 'Achat dans 5 ans : commencer à sécuriser l’apport', detail: 'Ce qui servira à l’apport quitte progressivement les actions pour les livrets et le fonds euros.' });
  if (!jl('ja1')) p.jalons.push({ id: 'ja1', mois: '2032-05', ancre: 'achat', ecart: -6, titre: 'Préparer le dossier de prêt', detail: 'Trois derniers relevés sans découvert ni crédit à la consommation, épargne régulière visible. Compare ta banque et au moins un courtier.' });
  if (!jl('ja2')) p.jalons.push({ id: 'ja2', mois: '2032-11', ancre: 'achat', ecart: 0, titre: 'Achat de ta résidence principale', detail: 'Repères : 15 à 20 % d’apport, 33 % d’endettement maximum. Mets ensuite la phase « Propriétaires » à jour avec la mensualité réelle.' });
  p.vie.liens.urgence = { ancre: 'depart', ecart: -1 };
  return !appliquerVie(p, { depart: '2029-11', mariage: '2030-11', achat: '2032-11' }).err;
}
/* Seconde mise à jour de décembre 2026 : pas de studio, déménagement dans le T3 au mariage en novembre 2030, achat en novembre 2033 */
function migrerVie2026b(p) {
  const p5 = p.phases.find((x) => x.id === 'p5');
  if (!p5 || p5.nom !== 'Studio seul' || p5.ancre !== 'depart') return false;
  const ev = (id) => p.evenements.find((x) => x.id === id), jl = (id) => p.jalons.find((x) => x.id === id);
  const lien = (o, ancre, ecart) => { if (o) { o.ancre = ancre; o.ecart = ecart; } return o; };
  p.phases = p.phases.filter((x) => x !== p5);
  p.evenements = p.evenements.filter((x) => x.id !== 'e3');
  p.jalons = p.jalons.filter((x) => x.id !== 'j23' && x.id !== 'j25');
  /* Le déménagement suit le départ, la phase « Marié » et la cérémonie suivent le mariage */
  lien(ev('e6'), 'depart', 1); lien(jl('j28'), 'depart', 1);
  const j26 = lien(jl('j26'), 'depart', -2); if (j26) j26.detail = 'Fixe avec tes parents le loyer ou ta participation, et la date de remise des clés.';
  const p7 = p.phases.find((x) => x.id === 'p7'); if (p7 && n0(p7.revenus.salaire) === 2881) p7.revenus.salaire = 2968;
  return !appliquerVie(p, { depart: '2030-11', mariage: '2030-11', achat: '2033-11' }).err;
}
/* Mise à jour unique de décembre 2026 : le bitcoin sort des plans d'épargne. Le passé ne change pas ;
   à partir de décembre 2026, la part crypto de l'épargne va aux actions, sans rééquilibrage, plafond en simple alerte */
const MAJ_BTC = 'bitcoin-2026-12';
function migrerBitcoin2026(p) {
  const des = '2026-12';
  const libre = (ph) => { ph.alloc.actions = n0(ph.alloc.actions) + n0(ph.alloc.crypto); ph.alloc.crypto = 0; };
  /* La phase en cours en décembre a commencé avant : on la coupe en deux pour garder ses mois passés */
  const cur = phaseFor(p, des);
  if (cur && cur.debut < des && des <= p.fin && n0(cur.alloc.crypto) > 0) {
    const ph = clone(cur); delete ph.ancre; delete ph.ecart;
    Object.assign(ph, { id: newId('p'), nom: cur.nom + ', bitcoin hors plan', debut: des }); p.phases.push(ph);
  }
  p.phases.filter((ph) => ph.debut >= des).forEach(libre);
  p.regles.reequilibrageCrypto = false; p.regles.cryptoMax = 0.15;
  sortPhases(p);
}
