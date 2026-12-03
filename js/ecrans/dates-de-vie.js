/* ---------- Écran des dates de vie ---------- */
const TYPE_VIE = { phase: 'Phase', evenement: 'Événement', etape: 'Étape', urgence: 'Fonds d’urgence' };
function vieSuivants(p, k) {
  const L = liensVie(p).filter((x) => x.ancre === k); const parts = [];
  L.filter((x) => x.type === 'phase').forEach((x) => parts.push(`la phase « ${x.nom} »`));
  const ne = L.filter((x) => x.type === 'evenement').length, nj = L.filter((x) => x.type === 'etape').length;
  if (ne) parts.push(`${ne} événement${ne > 1 ? 's' : ''}`);
  if (nj) parts.push(`${nj} étape${nj > 1 ? 's' : ''}`);
  if (L.some((x) => x.type === 'urgence')) parts.push('l’échéance du fonds d’urgence');
  if (!parts.length) return 'Rien ne suit cette date pour l’instant.';
  return 'Suivent : ' + (parts.length === 1 ? parts[0] : parts.slice(0, -1).join(', ') + ' et ' + parts[parts.length - 1]) + '.';
}
function scrVie() {
  const p = S.plan;
  return `<div class="screen">${back(UI.plusFrom === 'plan' ? 'Phases' : 'Réglages')}${head('Dates de vie')}
    <p class="muted small">Change une date : les phases, les événements et les étapes qui la suivent se décalent avec elle, et la projection se met à jour.</p>
    <div id="form-vie" class="group">${VIE.map((v) => fMonth('v_' + v.k, v.l, vieDate(p, v.k), esc(vieSuivants(p, v.k)))).join('')}</div>
    <div id="vie-apercu"></div>
    <div class="btns"><button class="btn" data-act="saveVie">Enregistrer les dates</button></div>
    <p class="tiny" style="margin-top:12px">Les montants des phases ne bougent pas : si une phase avance ou recule de plusieurs années, revois son salaire et son loyer.</p>
  </div>`;
}
function vieForm() { const f = readForm($('#form-vie')); const d = {}; VIE.forEach((v) => { d[v.k] = f['v_' + v.k] || ''; }); return d; }
function updateVieApercu() {
  const box = $('#vie-apercu'); if (!box || !$('#form-vie')) return;
  const r = planifierVie(S.plan, vieForm());
  if (r.err) { box.innerHTML = `<p class="warn">${esc(r.err)}</p>`; return; }
  const mv = r.moves.filter((m) => m.vers !== m.k).sort((a, b) => (a.vers < b.vers ? -1 : a.vers > b.vers ? 1 : 0));
  box.innerHTML = mv.length ? `<h2>Ce qui va bouger</h2><div class="group">${mv.map((m) => `<div class="row"><div class="l"><h3>${esc(m.nom)}</h3><div class="tiny">${TYPE_VIE[m.type]}, ${esc(ecartTxt(m.ancre, m.ecart))}</div></div><div class="r"><div>${mois(m.vers)}</div><div class="tiny">au lieu ${deMoisC(m.k)}</div></div></div>`).join('')}</div>` : '';
}


Object.assign(ACT, {
  saveVie: async () => {
    const r = appliquerVie(S.plan, vieForm()); if (r.err) return toast(r.err);
    const n = r.moves.filter((m) => m.vers !== m.k).length;
    recompute(); UI.selK = null; render();
    await save('plan', S.plan, n ? `Dates enregistrées : ${n} élément${n > 1 ? 's' : ''} décalé${n > 1 ? 's' : ''}` : 'Dates enregistrées');
  },

});
