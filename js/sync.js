/* ---------- Synchronisation Firebase (version hors Claude) ---------- */
const FB_KEY = 'patrimoine-firebase';
const FB_V = '10.12.2';
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Chargement impossible de Firebase. Vérifie ta connexion.')); document.head.appendChild(s); }); }
async function fbInit() {
  let cfg = null; try { cfg = JSON.parse(localStorage.getItem(FB_KEY) || 'null'); } catch (e) { /* rien */ }
  if (!cfg) return false;
  try {
    for (const f of ['app', 'auth', 'firestore']) await loadScript(`https://www.gstatic.com/firebasejs/${FB_V}/firebase-${f}-compat.js`);
    if (!firebase.apps.length) firebase.initializeApp(cfg);
    const user = await new Promise((res) => { const stop = firebase.auth().onAuthStateChanged((u) => { stop(); res(u); }); });
    S.fb = true;
    if (!user) { S.mode = 'login'; return true; }
    S.db = firebase.firestore(); S.uid = user.uid; S.fbUser = user.email; S.mode = 'db'; return true;
  } catch (e) { console.warn(e); S.fbError = e.message || String(e); return false; }
}
function lireConfig(txt) {
  const o = {}; String(txt).replace(/(\w+)\s*:\s*["']([^"']+)["']/g, (m, k, v) => { o[k] = v; return m; });
  return o.apiKey && o.authDomain && o.projectId ? o : null;
}
function scrLogin() {
  return `<div class="screen">${head('Mon patrimoine')}<p>Connecte-toi avec ton compte Google pour retrouver tes données.</p>
    <div class="btns"><button class="btn" data-act="fbLogin">Se connecter avec Google</button><button class="btn ghost" data-act="plus" data-v="sync">Synchronisation</button></div>${pied()}</div>`;
}
function scrSync() {
  const top = `<div class="screen">${back('Retour')}${head('Synchronisation')}`;
  if (S.fb) {
    return top + `<p>${S.mode === 'db' ? `Connecté avec ${esc(S.fbUser || 'ton compte Google')}. Tes données sont synchronisées entre tes appareils.` : 'Firebase est configuré : connecte-toi pour retrouver tes données.'}</p>
      <div class="btns">${S.mode === 'db' ? '<button class="btn ghost" data-act="fbLogout">Se déconnecter</button>' : '<button class="btn" data-act="fbLogin">Se connecter avec Google</button>'}<button class="btn danger" data-act="fbForget">Oublier cette configuration</button></div></div>`;
  }
  return top + `<p class="muted small">Colle le bloc firebaseConfig de ton projet Firebase.</p>
    <textarea id="fb-cfg" class="in" style="min-height:170px" placeholder="const firebaseConfig = { apiKey: …, authDomain: …, projectId: … };"></textarea>
    ${S.fbError ? `<p class="warn">${esc(S.fbError)}</p>` : ''}
    <div class="btns"><button class="btn" data-act="syncSave">Enregistrer et continuer</button></div></div>`;
}


Object.assign(ACT, {
  syncSave: () => {
    const c = lireConfig($('#fb-cfg').value); if (!c) return toast('Bloc incomplet : il faut au moins apiKey, authDomain et projectId.');
    try { localStorage.setItem(FB_KEY, JSON.stringify(c)); } catch (e) { return toast('Stockage de l’appareil indisponible.'); }
    location.reload();
  },
  fbLogin: async () => {
    try { await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()); location.reload(); }
    catch (e) { console.error(e); toast('Connexion impossible : ' + (e.code || e.message)); }
  },
  fbLogout: async () => { try { await firebase.auth().signOut(); } catch (e) { /* rien */ } location.reload(); },
  fbForget: (el) => { if (!armed(el)) return; try { localStorage.removeItem(FB_KEY); } catch (e) { /* rien */ } location.reload(); },
});
