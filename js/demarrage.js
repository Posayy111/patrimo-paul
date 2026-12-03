/* ---------- Démarrage ---------- */
async function boot() {
  render();
  await Store.init();
  if (S.mode === 'login') { S.ready = true; render(); return; }
  try {
    const d = await Store.loadAll();
    S.plan = d.plan; S.checklist = d.checklist && d.checklist.done ? d.checklist : { done: {} };
    S.releves = d.releves || {}; S.depenses = d.depenses || {}; S.bourse = d.bourse || {}; S.sorties = d.sorties || {}; S.abos = d.abos && d.abos.items ? d.abos : { items: [] }; S.port = normPort(d.port);
  } catch (e) { S.loadError = (e && (e.message || e.code)) || String(e); console.error(e); }
  if (S.plan) {
    const maj = normalize(S.plan); recompute();
    if (maj) await save('plan', S.plan, ({ vie: 'Plan mis à jour avec tes nouvelles dates de vie', bitcoin: 'Plan mis à jour : bitcoin hors des plans d’épargne' })[maj] || '');
  }
  S.ready = true; render();
}

/* ---------- Écouteurs ---------- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const f = ACT[el.dataset.act]; if (!f) return;
  if (el.tagName === 'A') e.preventDefault();
  Promise.resolve(f(el, e)).catch((err) => { console.error(err); toast('Une erreur est survenue : ' + (err.message || err)); });
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.dataset && t.dataset.jalon) {
    const id = t.dataset.jalon;
    if (t.checked) S.checklist.done[id] = new Date().toISOString().slice(0, 10); else delete S.checklist.done[id];
    const box = t.closest('.jalon'); if (box) box.classList.toggle('done', t.checked);
    await save('checklist', S.checklist, t.checked ? 'Étape cochée' : 'Étape décochée');
  }
  if (t.dataset && t.dataset.restore && t.files && t.files[0]) { const f = t.files[0]; t.value = ''; await restoreFrom(f); }
});
document.addEventListener('input', (e) => {
  if (e.target.closest && e.target.closest('#form-phase')) updatePhaseSummary();
  if (e.target.closest && e.target.closest('#form-vie')) updateVieApercu();
  if (e.target.id === 'o-nom') {
    const has = !!e.target.value.trim(); const c = $('#o-compte'); if (c) c.hidden = !has && lignesPlan(S.plan).length > 0;
    if (has) $$('[data-act="opLigne"]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  }
  if (e.target.name === 'provisionsDep') {
    const el = $('#prov-reste'); if (!el) return; const r = +el.dataset.dispo - pn(e.target.value);
    el.innerHTML = r < 0 ? `<span class="down">Au-delà de tes provisions de ${eur(-r)}.</span>` : `Il restera ${eur(r)}.`;
  }
});
document.addEventListener('focusin', (e) => { const t = e.target; if (t.classList && t.classList.contains('prefilled')) t.classList.remove('prefilled'); });

boot();
