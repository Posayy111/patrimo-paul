/* ===================== DÉPENSES DU MOIS ===================== */
const CATS_AUTO = ['loisirs', 'necessaires'];
function depSaisie(k) { const s = S.depenses[k]; return s ? Object.assign({}, s, { loisirs: sortTotal(k), necessaires: aboTotal(k) }) : null; }
/* Suggestion de budget loisirs : moyenne des derniers mois complets */
function suggestionLoisirs(p, k) {
  if (k < M.add(today(), -1)) return null;
  const ph = phaseFor(p, k); const bud = n0(ph.depenses.loisirs); if (!bud) return null;
  const ms = [];
  for (let m = M.add(today(), -1); ms.length < 3 && m >= p.debut; m = M.add(m, -1)) {
    if (((S.sorties[m] || {}).items || []).length) ms.push(sortTotal(m)); else break;
  }
  if (ms.length < 2) return null;
  const moy = ms.reduce((a, b) => a + b, 0) / ms.length; const cible = Math.max(10, Math.ceil((moy * 1.1) / 10) * 10);
  if (Math.abs(cible - bud) < Math.max(20, bud * 0.15)) return null;
  let garde = null; try { garde = localStorage.getItem('patrimoine-budget-' + ph.id); } catch (e) { /* rien */ }
  if (garde === String(bud)) return null;
  return { ph, bud, moy, cible, n: ms.length };
}
function tableCategories(k) {
  const ms = Object.keys(S.sorties).filter((m) => m <= k && ((S.sorties[m] || {}).items || []).length).sort().slice(-3);
  if (!ms.length) return '';
  const tot = (m, c) => S.sorties[m].items.filter((x) => catS(x.c)[0] === c).reduce((t, x) => t + n0(x.m), 0);
  const cats = CATS_S.filter(([c]) => ms.some((m) => tot(m, c) > 0));
  const rows = cats.map(([c, e, l]) => `<tr><td>${e} ${l}</td>${ms.map((m) => { const v = tot(m, c); return `<td>${v ? eur(v) : '—'}</td>`; }).join('')}</tr>`).join('');
  return `<details class="later"><summary>Par catégorie</summary><div class="scroll-x"><table class="tbl" style="min-width:0"><thead><tr><th></th>${ms.map((m) => `<th>${mois(m)}</th>`).join('')}</tr></thead><tbody>${rows}<tr><td><b>Total</b></td>${ms.map((m) => `<td><b>${eur(sortTotal(m))}</b></td>`).join('')}</tr></tbody></table></div></details>`;
}
function scrDepenses() {
  const p = S.plan; const k = moisEcran();
  const c = moisCalc(p, k); const ph = c.ph; const saved = S.depenses[k]; const pre = !saved;
  const totS = sortTotal(k); const nS = sortItems(k).length; const totA = aboTotal(k); const nA = aboActifs(k).length;
  const val = (x, prevu) => (saved ? n0(saved[x]) : prevu);
  const row = (x, prevu) => fNum(x, lbl(x), val(x, prevu), { pre, hint: saved ? `Prévu : ${eur(prevu)}` : '' });
  const prevus = { salaire: c.salaire, caf: c.caf, autresRevenus: c.autres }; CATS.forEach((x) => { prevus[x] = n0(ph.depenses[x]); });
  const plein = (x) => x === 'salaire' || prevus[x] > 0 || (saved && n0(saved[x]) > 0);
  const revL = ['salaire', 'caf', 'autresRevenus']; const depL = CATS.filter((x) => !CATS_AUTO.includes(x));
  const revV = revL.filter((x) => UI.revAll || plein(x)); const revC = revL.filter((x) => !plein(x)).length;
  const depV = depL.filter((x) => UI.depAll || plein(x)); const depC = depL.filter((x) => !plein(x)).length;
  const s = (n) => (n > 1 ? 's' : '');
  const prevuTxt = (v) => (v > 0 ? `, prévu ${eur(v)}` : '');
  const suivi = (act, emo, titre, sub, tot) => `<div class="row tap" data-act="${act}"><span class="emo" aria-hidden="true">${emo}</span><div class="l"><h3>${titre}</h3><div class="tiny">${sub}</div></div><div class="r">${eur2(tot)}</div></div>`;

  const dispo = provisionsDispo(p, S.releves, S.depenses, k, S.port.ops);
  const provVal = saved ? n0(saved.provisionsDep) : 0;
  const resteTxt = (r) => (r < 0 ? `<span class="down">Au-delà de tes provisions de ${eur(-r)}.</span>` : `Il restera ${eur(r)}.`);
  const provHint = `Disponible : <b>${eur(dispo)}</b>. <span id="prov-reste" data-dispo="${dispo.toFixed(2)}">${resteTxt(dispo - provVal)}</span>`;
  const projetsPrevus = p.evenements.some((e) => e.vers === 'sortie' && M.diff(e.mois, k) >= 0 && M.diff(e.mois, k) < Math.max(1, Math.round(n0(e.nbMois) || 1)));
  const showProjets = projetsPrevus || (saved && n0(saved.projets) > 0);

  let bilan = '';
  if (saved) {
    const b = bilanMois(p, k, depSaisie(k));
    bilan = `<div class="summary"><div><b class="${b.ecart >= 0 ? 'up' : 'down'}">${eur(b.epargne)}</b><span>Épargne réelle, prévu ${eur(b.prevu)}</span></div><div><b>${pct(b.taux, 0)}</b><span>Taux d’épargne, prévu ${pct(c.taux, 0)}</span></div></div>
      <div class="group" style="margin-top:12px">${b.cats.filter((x) => x.prevu > 0 || x.reel > 0).map((x) => {
        const over = x.reel > x.prevu * 1.1 && x.reel - x.prevu > 20; const w = x.prevu > 0 ? Math.min(100, x.reel / x.prevu * 100) : 100;
        return `<div class="cmp"><div class="top"><span>${esc(lblParts(lbl(x.k))[0])}</span><span class="r ${over ? 'down' : ''}">${eur(x.reel)} sur ${eur(x.prevu)}</span></div><div class="track"><span class="${over ? 'over' : ''}" style="width:${w.toFixed(1)}%"></span></div></div>`;
      }).join('')}</div>`;
  }
  const hist = Object.keys(S.depenses).sort().reverse().slice(0, 12).map((m) => {
    const b = bilanMois(p, m, depSaisie(m));
    return `<div class="row tap" data-act="goMois" data-k="${m}"><div class="l">${mois(m)}<div class="tiny">${pct(b.taux, 0)} d’épargne</div></div><div class="r"><div>${eur(b.epargne)}</div><div class="tiny ${b.ecart >= 0 ? 'up' : 'down'}">${eurS(b.ecart)}</div></div></div>`;
  }).join('');

  return `<div class="screen">
    ${head('Budget')}
    ${stepper(k, esc(ph.nom))}
    <div id="form-dep">
      <h2>Revenus</h2>
      <div class="group">${revV.map((x) => row(x, prevus[x])).join('')}</div>
      ${revC ? `<button class="link" data-act="revAll" style="margin-top:10px">${UI.revAll ? 'Masquer les revenus vides' : 'Afficher les autres revenus'}</button>` : ''}
      <h2>Dépenses</h2>
      <div class="group">
        ${suivi('sorties', '🎉', 'Loisirs et sorties', `${nS ? `${nS} dépense${s(nS)} notée${s(nS)}` : 'Aucune dépense notée'}${prevuTxt(prevus.loisirs)}`, totS)}
        ${suivi('abos', '🧾', 'Nécessaires', `${nA ? `${nA} abonnement${s(nA)}` : 'Aucun abonnement'}${prevuTxt(prevus.necessaires)}`, totA)}
        ${depV.map((x) => row(x, prevus[x])).join('')}
      </div>
      ${depC ? `<button class="link" data-act="depAll" style="margin-top:10px">${UI.depAll ? 'Masquer les dépenses vides' : 'Afficher les autres dépenses'}</button>` : ''}
      <h2>Provisions</h2>
      <div class="group">${fNum('provisionsDep', 'Dépensé ce mois', provVal, { pre, sub: 'Cadeaux, vacances, achat exceptionnel', hint: provHint })}${showProjets ? fNum('projets', lbl('projets'), saved ? n0(saved.projets) : 0, { pre }) : ''}</div>
    </div>
    <div class="btns"><button class="btn" data-act="saveDep">Enregistrer le mois</button>${saved ? '<button class="btn danger" data-act="delDep">Effacer ce mois</button>' : ''}</div>
    ${bilan ? `<h2>Bilan du mois</h2>${bilan}` : ''}
    ${hist ? `<details class="later" style="margin-top:18px"><summary>Mois enregistrés</summary><div class="group">${hist}</div></details>` : ''}
  </div>`;
}


Object.assign(ACT, {
  /* Dépenses */
  depAll: () => { UI.depAll = !UI.depAll; render(); },
  sorties: () => { UI.depView = 'sorties'; UI.sheet = null; render(); window.scrollTo(0, 0); },
  abos: () => { UI.depView = 'abos'; UI.sheet = null; render(); window.scrollTo(0, 0); },
  revAll: () => { UI.revAll = !UI.revAll; render(); },
  budApply: async (el) => {
    const p = S.plan; const v = +el.dataset.v; const i = p.phases.findIndex((x) => x.id === el.dataset.ph); if (i < 0) return;
    const old = n0(p.phases[i].depenses.loisirs); let n = 0;
    p.phases.slice(i).forEach((ph) => { if (n0(ph.depenses.loisirs) === old) { ph.depenses.loisirs = v; n++; } });
    recompute(); render(); await save('plan', p, `Budget loisirs : ${eur(v)}${n > 1 ? ` sur ${n} phases` : ''}`);
  },
  budKeep: (el) => { try { localStorage.setItem('patrimoine-budget-' + el.dataset.ph, el.dataset.v); } catch (e) { /* rien */ } render(); },
  saveDep: async () => {
    const k = UI.mois; const f = readForm($('#form-dep'));
    const prev = S.depenses[k] || {}; const data = Object.assign({}, prev, f, { loisirs: sortTotal(k), necessaires: aboTotal(k), k, savedAt: new Date().toISOString() });
    S.depenses[k] = data;
    if (await save('depenses-' + k, data, `Dépenses ${deMois(k)} enregistrées`)) render();
  },
  delDep: async (el) => { if (!armed(el)) return; const k = UI.mois; delete S.depenses[k]; await remove('depenses-' + k, 'Mois effacé'); render(); },

});
