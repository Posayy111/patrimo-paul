/* ===================== NÉCESSAIRES : ABONNEMENTS RÉCURRENTS ===================== */
function scrAbos() {
  const p = S.plan; const k = moisEcran();
  const act = aboActifs(k); const tot = aboTotal(k); const bud = n0(moisCalc(p, k).ph.depenses.necessaires);
  const dus = act.filter((it) => aboMontant(it, k) > 0).sort((a, b) => aboMontant(b, k) - aboMontant(a, k));
  const autres = act.filter((it) => aboMontant(it, k) === 0);
  const ligne = (it, muted) => `<div class="row tap sort${muted ? ' muted' : ''}" data-act="aboEdit" data-id="${esc(it.id)}"><span class="emo" aria-hidden="true">${catA(it.c)[1]}</span><div class="l">${esc(it.t)}${it.freq === 'an' ? `<div class="tiny">Une fois par an, en ${MOIS_L[M.month(it.debut) - 1]}</div>` : (it.fin ? `<div class="tiny">Jusqu’en ${moisLong(it.fin)}</div>` : '')}</div><div class="r">${muted ? '—' : eur2(aboMontant(it, k))}</div></div>`;
  return `<div class="screen">
    ${back('Budget')}
    ${head('Nécessaires')}
    ${stepper(k, `${dus.length} prélèvement${dus.length > 1 ? 's' : ''}`)}
    <div class="sort-tot"><div><span>Total du mois</span><b class="num">${eur2(tot)}</b></div></div>
    ${bud > 0 ? `<div class="prog"><span style="width:${Math.min(100, tot / bud * 100).toFixed(1)}%${tot > bud ? ';background:var(--rouge)' : ''}"></span></div><p class="tiny">${tot > bud ? `${eur2(tot - bud)} au-dessus des ${eur(bud)} prévus` : `${eur2(bud - tot)} restants sur ${eur(bud)} prévus`}</p>` : ''}
    ${dus.length || autres.length ? `<div class="group" style="margin-top:16px">${dus.map((it) => ligne(it, false)).join('')}${autres.map((it) => ligne(it, true)).join('')}</div>` : '<p class="calm">Aucun abonnement. Ajoute ton forfait ou ta mutuelle : ils seront repris chaque mois.</p>'}
    <div style="height:84px"></div>
  </div>
  <button class="fab" data-act="aboNew" aria-label="Ajouter un abonnement">+</button>
  ${UI.sheet ? sheetAbo(k) : ''}`;
}

/* ---------- Catégories, montants dans le temps ---------- */
const CATS_A = [['transport', '🚇', 'Transport'], ['sport', '🏋️', 'Sport'], ['telephone', '📱', 'Téléphone'], ['sante', '🩺', 'Santé'], ['streaming', '🎵', 'Streaming'], ['assurance', '🛡️', 'Assurance'], ['logement', '🏠', 'Logement'], ['autre', '✨', 'Autre']];
const SUGG_A = [['Navigo', 'transport'], ['Salle de sport', 'sport'], ['Forfait mobile', 'telephone'], ['Mutuelle', 'sante'], ['Streaming', 'streaming'], ['Assurance', 'assurance']];
const catA = (c) => CATS_A.find((x) => x[0] === c) || CATS_A[7];
function aboMontant(it, k) {
  if (k < it.debut || (it.fin && k > it.fin)) return 0;
  if (it.freq === 'an' && M.diff(it.debut, k) % 12 !== 0) return 0;
  return aboCourant(it, k);
}
function aboActifs(k) { return ((S.abos && S.abos.items) || []).filter((it) => k >= it.debut && (!it.fin || k <= it.fin)); }
function aboTotal(k) { return Math.round(aboActifs(k).reduce((t, it) => t + aboMontant(it, k), 0) * 100) / 100; }
function aboCourant(it, k) { let m = 0; (it.versions || []).slice().sort((a, b) => (a.from < b.from ? -1 : 1)).forEach((v) => { if (v.from <= k) m = n0(v.m); }); return m; }
function sheetAbo(k) {
  const s = UI.sheet; const it = s.id ? S.abos.items.find((x) => x.id === s.id) : null; const edit = !!it;
  const c = it ? it.c : 'autre'; const freq = it ? it.freq : 'mois';
  return `<div class="sheet-bg" data-act="aboClose"></div>
  <div class="sheet" role="dialog" aria-modal="true" aria-label="${edit ? 'Modifier l’abonnement' : 'Nouvel abonnement'}">
    <div class="sheet-h"><b>${edit ? 'Modifier' : 'Nouvel abonnement'}</b><button class="x" data-act="aboClose" aria-label="Fermer">×</button></div>
    <div class="unit" data-u="€"><input id="a-m" class="in big" inputmode="decimal" autocomplete="off" placeholder="0,00" aria-label="Montant" value="${it ? fr2(aboCourant(it, k)) : ''}"></div>
    <input id="a-t" class="in txt" style="margin-top:10px" autocomplete="off" enterkeyhint="done" placeholder="Nom" aria-label="Nom" value="${it ? esc(it.t) : ''}">
    ${!edit ? `<div class="chips">${SUGG_A.map(([t, cc]) => `<button class="chip-r" data-act="aboSugg" data-t="${t}" data-c="${cc}">${catA(cc)[1]} ${t}</button>`).join('')}</div>` : ''}
    <div class="cats huit" role="group" aria-label="Catégorie">${CATS_A.map(([kk, e, l]) => `<button class="cat" data-act="aboCat" data-c="${kk}" aria-label="${l}" aria-pressed="${kk === c}">${e}</button>`).join('')}</div>
    <div class="days"><button data-act="aboFreq" data-f="mois" aria-pressed="${freq === 'mois'}">Tous les mois</button><button data-act="aboFreq" data-f="an" aria-pressed="${freq === 'an'}">Une fois par an</button></div>
    ${edit ? `<p class="tiny" style="margin:8px 0 0">Un nouveau montant s’applique à partir de ${moisLong(k)}.</p>`
      : `<div class="days"><label for="a-d" class="tiny" style="flex:none">À partir de</label><input id="a-d" class="in txt" type="month" value="${k}"></div>`}
    <div class="btns"><button class="btn" data-act="aboSave">${edit ? 'Enregistrer' : 'Ajouter'}</button>
      ${edit ? `<button class="btn ghost" data-act="aboStop">Arrêter à partir de ${moisLong(k)}</button><button class="btn danger" data-act="aboDel">Supprimer de tous les mois</button>` : ''}</div>
  </div>`;
}



Object.assign(ACT, {
  /* Nécessaires : abonnements */
  aboNew: () => { UI.sheet = { type: 'abo' }; render(); const i = $('#a-m'); if (i) i.focus(); },
  aboEdit: (el) => { UI.sheet = { type: 'abo', id: el.dataset.id }; render(); },
  aboClose: () => { UI.sheet = null; render(); },
  aboCat: (el) => { $$('.cat').forEach((b) => b.setAttribute('aria-pressed', b === el ? 'true' : 'false')); },
  aboFreq: (el) => { $$('[data-act="aboFreq"]').forEach((b) => b.setAttribute('aria-pressed', b === el ? 'true' : 'false')); },
  aboSugg: (el) => { $('#a-t').value = el.dataset.t; $$('.cat').forEach((b) => b.setAttribute('aria-pressed', b.dataset.c === el.dataset.c ? 'true' : 'false')); },
  aboSave: async () => {
    const m = Math.round(pn($('#a-m').value) * 100) / 100; if (m <= 0) return toast('Indique un montant.');
    const cb = $('.cat[aria-pressed="true"]'); const c = cb ? cb.dataset.c : 'autre';
    const fb = $('[data-act="aboFreq"][aria-pressed="true"]'); const freq = fb ? fb.dataset.f : 'mois';
    const t = ($('#a-t').value || '').trim() || catA(c)[2]; const k = UI.mois; const s = UI.sheet;
    if (s.id) {
      const it = S.abos.items.find((x) => x.id === s.id); if (!it) return;
      it.t = t; it.c = c; it.freq = freq;
      if (Math.abs(aboCourant(it, k) - m) > 0.004) { it.versions = (it.versions || []).filter((v) => v.from !== k).concat([{ from: k, m }]).sort((a, b) => (a.from < b.from ? -1 : 1)); }
    } else {
      const d = $('#a-d').value; if (!M.valid(d)) return toast('Choisis un mois de début valide.');
      S.abos.items.push({ id: newId('a'), t, c, freq, debut: d, fin: null, versions: [{ from: d, m }], n: Date.now() });
    }
    UI.sheet = null; render();
    await save('abonnements', S.abos, s.id ? `${t} mis à jour à partir de ${moisLong(k)}` : `${t} ajouté, repris chaque mois`);
  },
  aboStop: async () => {
    const k = UI.mois; const it = S.abos.items.find((x) => x.id === UI.sheet.id); if (!it) return;
    if (M.add(k, -1) < it.debut) S.abos.items = S.abos.items.filter((x) => x.id !== it.id); else it.fin = M.add(k, -1);
    UI.sheet = null; render(); await save('abonnements', S.abos, `${it.t} arrêté à partir de ${moisLong(k)}`);
  },
  aboDel: async (el) => { if (!armed(el)) return; const id = UI.sheet.id; S.abos.items = S.abos.items.filter((x) => x.id !== id); UI.sheet = null; render(); await save('abonnements', S.abos, 'Abonnement supprimé'); },

});
