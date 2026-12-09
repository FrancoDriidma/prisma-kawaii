/* Prisma Kawaii: conexión con Firebase, inicio de sesión, descargas y respaldo.
   Se carga antes del script principal y le entrega window.claude.use('db' | 'downloads'),
   la misma forma que usaba la versión anterior, para no tocar el resto de la app. */
(() => {
  const C = window.PRISMA_FIREBASE || {};
  const configurado = !!(C.apiKey && C.projectId && !/PEGA|TU_/i.test(C.apiKey + C.projectId));
  const $ = id => document.getElementById(id);
  let fdb = null, auth = null;

  /* ---------- descargas: un archivo que baja el navegador ---------- */
  const tipos = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', json: 'application/json' };
  function bajar(filename, data) {
    const ext = String(filename).split('.').pop().toLowerCase();
    const blob = data instanceof Blob ? data : new Blob([data], { type: tipos[ext] || 'application/octet-stream' });
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 5000);
  }
  const downloads = { save: async ({ filename, data }) => bajar(filename, data) };

  /* ---------- pantalla de entrada ---------- */
  const css = `#gate{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:24px;background:linear-gradient(160deg,#7b2fd0,#9b56e7 60%,#c13aa8);font-family:Fredoka,system-ui,sans-serif;color:#2a1545;overflow:auto}
#gate[hidden]{display:none}
#gate .gc{width:min(100%,380px);background:#fff;border-radius:28px;padding:28px 22px;display:grid;gap:12px;box-shadow:0 20px 50px #2a154566;text-align:center}
#gate img{width:120px;height:120px;margin:-80px auto 0;border-radius:50%;box-shadow:0 8px 24px #2a154544;background:#fff}
#gate h1{font-family:Pacifico,cursive;font-weight:400;color:#7b2fd0;margin:0;font-size:32px}
#gate p{margin:0;color:#6b5a85;font-size:16px}
#gate label{display:grid;gap:4px;text-align:left;font-weight:600;font-size:15px}
#gate input{height:52px;border-radius:14px;border:2px solid #e6d9fb;background:#f7f1ff;padding:0 14px;font:inherit;font-size:17px;color:#2a1545}
#gate input:focus{outline:3px solid #9b56e7;outline-offset:1px}
#gate button{height:56px;border-radius:99px;border:0;font:inherit;font-weight:700;font-size:18px;cursor:pointer}
#gate .go{background:#c13aa8;color:#fff;box-shadow:0 4px 0 #8a2378}
#gate .go:disabled{opacity:.6}
#gate .lk{background:none;color:#7b2fd0;height:40px;font-size:15px;text-decoration:underline}
#gate .err{color:#c0264b;font-weight:600;min-height:1.3em}
#gate .ok{color:#1f8a6b;font-weight:600}`;
  function gate() {
    if ($('gate')) return $('gate');
    const st = document.createElement('style'); st.textContent = css; document.head.append(st);
    const g = document.createElement('div'); g.id = 'gate'; g.hidden = true;
    g.innerHTML = `<form class="gc" id="gform" novalidate>
      <img src="icons/logo-512.png" alt="Logo de Prisma Kawaii Store">
      <h1>Prisma Kawaii</h1>
      <p id="gmsg">Entra con tu correo y tu clave.</p>
      <label>Correo<input id="gmail" type="email" autocomplete="username" inputmode="email" required></label>
      <label>Clave<input id="gpass" type="password" autocomplete="current-password" required></label>
      <div class="err" id="gerr2" role="alert"></div>
      <button class="go" id="gin" type="submit">Entrar</button>
      <button class="lk" id="gforgot" type="button">Olvidé mi clave</button>
      <button class="lk" id="gout" type="button" hidden>Entrar con otra cuenta</button></form>`;
    document.body.append(g);
    return g;
  }
  const textoError = e => {
    const c = (e && e.code) || '';
    if (/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(c)) return 'Correo o clave incorrectos. Revisa y vuelve a intentar.';
    if (/too-many-requests/.test(c)) return 'Muchos intentos seguidos. Espera unos minutos.';
    if (/network/.test(c)) return 'No hay internet. Conéctate para entrar la primera vez.';
    if (/permission-denied/.test(c)) return 'Esta cuenta no tiene permiso para usar la app. Pídele a Franco que la agregue.';
    return 'No se pudo entrar. Intenta otra vez.';
  };

  /* ---------- la base de datos, después de entrar ---------- */
  let listo;
  const dbListo = new Promise(r => (listo = r));
  function iniciar() {
    if (!configurado || !window.firebase) { listo(null); return; }
    try {
      firebase.initializeApp(C);
      auth = firebase.auth();
      fdb = firebase.firestore();
      fdb.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    } catch (e) { console.error(e); listo(null); return; }
    const g = gate();
    $('gform').addEventListener('submit', async e => {
      e.preventDefault();
      const m = $('gmail').value.trim(), p = $('gpass').value;
      if (!m || !p) { $('gerr2').textContent = 'Escribe tu correo y tu clave.'; return; }
      $('gin').disabled = true; $('gin').textContent = 'Entrando…'; $('gerr2').textContent = '';
      try { await auth.signInWithEmailAndPassword(m, p); }
      catch (x) { $('gerr2').textContent = textoError(x); $('gin').disabled = false; $('gin').textContent = 'Entrar'; }
    });
    $('gforgot').onclick = async () => {
      const m = $('gmail').value.trim();
      if (!m) { $('gerr2').textContent = 'Escribe tu correo arriba y vuelve a tocar "Olvidé mi clave".'; $('gmail').focus(); return; }
      try { await auth.sendPasswordResetEmail(m); $('gerr2').innerHTML = '<span class="ok">Te mandamos un correo para crear una clave nueva.</span>'; }
      catch (x) { $('gerr2').textContent = textoError(x); }
    };
    $('gout').onclick = () => auth.signOut().then(() => location.reload());
    let resuelto = false;
    auth.onAuthStateChanged(async u => {
      if (!u) { window.prismaLock && window.prismaLock.off(); if (resuelto) location.reload(); g.hidden = false; $('gin').disabled = false; $('gin').textContent = 'Entrar'; return; }
      try {
        // Comprueba el permiso; sin internet usa lo guardado en el teléfono.
        await fdb.doc('ajustes/tema').get().catch(e => { if (e && e.code === 'permission-denied') throw e; });
        g.hidden = true; resuelto = true; window.prismaUsuario = u.email || '';
        window.prismaLock && window.prismaLock.start(u);
        listo(fdb); cuenta(); usuario(u);
      } catch (x) {
        g.hidden = false; $('gmsg').textContent = u.email || ''; $('gerr2').textContent = textoError(x);
        $('gin').hidden = true; $('gout').hidden = false;
      }
    });
  }

  window.claude = {
    use: async n => n === 'downloads' ? downloads : n === 'db' ? dbListo : null
  };

  /* ---------- usuario junto al logo y cerrar sesión ---------- */
  const salir = () => auth.signOut().then(() => location.reload());
  window.prismaSalir = salir;
  function usuario(u) {
    const mail = u.email || '', nom = mail.split('@')[0] || 'Usuario';
    const st = document.createElement('style');
    st.textContent = `.uchip{display:inline-flex;align-items:center;gap:6px;margin-top:4px;min-height:32px;padding:2px 12px 2px 4px;border-radius:99px;border:0;background:rgba(255,255,255,.18);color:var(--headink,#fff);font:inherit;font-size:14px;font-weight:600;cursor:pointer;max-width:100%}
.uchip i{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--mint,#8eeacf);color:#2a1545;font-style:normal;font-weight:700;font-size:14px;flex:none}
.uchip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#udlg .acts{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}`;
    document.head.append(st);
    const h1 = document.querySelector('header h1');
    if (h1 && !$('uchip')) {
      const b = document.createElement('button'); b.type = 'button'; b.id = 'uchip'; b.className = 'uchip';
      b.setAttribute('aria-label', 'Cuenta: ' + mail);
      b.innerHTML = '<i></i><span></span>'; b.querySelector('i').textContent = nom[0].toUpperCase(); b.querySelector('span').textContent = nom;
      h1.after(b);
      const d = document.createElement('dialog'); d.id = 'udlg';
      d.innerHTML = '<form method="dialog" style="display:grid;gap:12px"><h3 style="margin:0">Tu cuenta</h3><p style="margin:0">Entraste como <b></b></p><div class="acts"><button class="btn" value="no">Volver</button><button class="btn del" type="button" id="usalir">Cerrar sesión</button></div></form>';
      d.querySelector('b').textContent = mail; document.body.append(d);
      b.onclick = () => d.showModal();
      $('usalir').onclick = salir;
    }
    const nav = document.querySelector('#drawer .dnav, #drawer nav');
    if (nav && !$('dsalir')) {
      const x = document.createElement('button'); x.type = 'button'; x.id = 'dsalir'; x.textContent = 'Cerrar sesión (' + nom + ')';
      x.onclick = salir; nav.append(x);
    }
  }

  /* ---------- en Personalizar: cuenta, respaldo y traspaso de datos ---------- */
  const COLS = ['productos', 'ventas', 'gastos', 'cierres', 'movs', 'pedidos', 'fotos', 'ajustes'];
  function cuenta() {
    const v = $('v-ajustes'); if (!v || $('cuentabox')) return;
    const d = document.createElement('details'); d.className = 'sec'; d.id = 'cuentabox';
    d.innerHTML = `<summary><h2>Cuenta y respaldo</h2></summary>
      <div class="box" style="margin-bottom:60px">
        <p class="note" style="margin:0">Entraste como <b id="cmail"></b>.</p>
        <div class="pacts"><button type="button" class="btn" id="cresp">Descargar respaldo</button>
        <label class="btn" style="display:flex;align-items:center;justify-content:center">Cargar respaldo<input type="file" id="cload" accept=".json,application/json" style="position:absolute;width:1px;height:1px;opacity:0"></label>
        <button type="button" class="btn del" id="csalir">Cerrar sesión</button></div>
        <p class="note" style="margin:8px 0 0"><b>Empezar de cero:</b> borra todos los productos, ventas, gastos, cierres de caja, pedidos, fotos y movimientos. El diseño y la configuración de precios se mantienen.</p>
        <div class="pacts"><button type="button" class="btn del" id="ccero">Borrar todo y empezar de cero</button></div>
        <p class="note" id="cst" style="margin:0" role="status">El respaldo es un archivo con todos tus datos. "Cargar respaldo" sirve para pasar los datos de la app anterior.</p></div>`;
    const ref = $('impbox'); ref ? ref.after(d) : v.append(d);
    $('cmail').textContent = window.prismaUsuario || '';
    if (window.prismaLock) window.prismaLock.caja(d);
    $('csalir').onclick = salir;
    $('cresp').onclick = async () => {
      $('cst').textContent = 'Preparando el respaldo…';
      try {
        const out = { app: 'prisma-kawaii', fecha: new Date().toISOString(), datos: {} };
        for (const c of COLS) { const s = await fdb.collection(c).get(); out.datos[c] = {}; s.forEach(x => out.datos[c][x.id] = x.data()); }
        const f = new Date(), p = n => String(n).padStart(2, '0');
        bajar(`Respaldo Prisma ${f.getFullYear()}-${p(f.getMonth() + 1)}-${p(f.getDate())}.json`, JSON.stringify(out));
        $('cst').textContent = 'Respaldo descargado.';
      } catch (e) { $('cst').textContent = 'No se pudo preparar el respaldo. Revisa la conexión.'; }
    };
    const cd = document.createElement('dialog'); cd.id = 'cerodlg';
    cd.innerHTML = `<form style="display:grid;gap:12px"><h3 style="margin:0">¿Borrar todo?</h3>
      <p style="margin:0">Se borran <b>todos</b> los productos, ventas, gastos, cierres, pedidos, fotos y movimientos, para todos los que usan la app. <b>No se puede deshacer.</b></p>
      <p class="note" style="margin:0">Si quieres guardar una copia, primero toca "Descargar respaldo".</p>
      <label>Escribe la clave de tu cuenta para confirmar<input id="cerotxt" type="password" autocomplete="current-password" style="height:48px;border-radius:12px;border:2px solid var(--line);background:var(--bg);color:var(--ink);padding:0 12px;font-size:17px"></label>
      <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap"><button type="button" class="btn" id="cerono">Cancelar</button><button type="submit" class="btn del" id="cerosi" disabled>Borrar todo</button></div><p class="note" id="ceroerr" style="margin:0;color:var(--warn)" role="alert"></p></form>`;
    document.body.append(cd);
    $('cerotxt').oninput = () => { $('cerosi').disabled = !$('cerotxt').value; $('ceroerr').textContent = ''; };
    $('cerono').onclick = () => cd.close();
    $('ccero').onclick = () => { $('cerotxt').value = ''; $('ceroerr').textContent = ''; $('cerosi').disabled = true; cd.showModal(); };
    cd.querySelector('form').addEventListener('submit', async e => {
      e.preventDefault(); const pw = $('cerotxt').value; if (!pw) return;
      $('cerosi').disabled = true; $('cerosi').textContent = 'Revisando…';
      try { const u = auth.currentUser; await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, pw)); }
      catch (x) { $('ceroerr').textContent = /network/.test(x && x.code || '') ? 'Necesitas internet para borrar.' : 'Clave incorrecta. No se borró nada.'; $('cerosi').textContent = 'Borrar todo'; $('cerosi').disabled = false; $('cerotxt').value = ''; return; }
      $('cerosi').textContent = 'Borrando…';
      try {
        let n = 0;
        for (const c of ['productos', 'ventas', 'gastos', 'cierres', 'movs', 'pedidos', 'fotos']) {
          const sn = await fdb.collection(c).get({ source: 'server' });
          const refs = sn.docs.map(d => d.ref);
          for (let i = 0; i < refs.length; i += 300) { const b = fdb.batch(); refs.slice(i, i + 300).forEach(r => b.delete(r)); await b.commit(); }
          n += refs.length;
        }
        for (const k of ['prisma-cache', 'prisma-outbox', 'prisma-x', 'prisma-items', 'prisma-ventas', 'prisma-fotos', 'prisma-leidas']) try { localStorage.removeItem(k); } catch (x) {}
        cd.close(); $('cst').textContent = `Listo: se borraron ${n} datos. La app quedó en cero.`;
        setTimeout(() => location.reload(), 1500);
      } catch (x) {
        $('cerosi').textContent = 'Borrar todo'; $('cerosi').disabled = false;
        cd.close(); $('cst').textContent = 'No se pudo terminar de borrar. Revisa que tengas internet y vuelve a intentar.';
      }
    });
    $('cload').addEventListener('change', async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      let j; try { j = JSON.parse(await f.text()); } catch (x) { $('cst').textContent = 'Ese archivo no es un respaldo de Prisma.'; return; }
      const datos = j && j.datos; if (!datos || typeof datos !== 'object') { $('cst').textContent = 'Ese archivo no es un respaldo de Prisma.'; return; }
      const ops = [];
      for (const c of COLS) for (const [id, d] of Object.entries(datos[c] || {})) if (id && d && typeof d === 'object' && !id.includes('/')) ops.push([c, id, d]);
      if (!ops.length) { $('cst').textContent = 'El respaldo está vacío.'; return; }
      $('cst').textContent = `Cargando ${ops.length} datos…`;
      try {
        for (let i = 0; i < ops.length; i += 200) {
          const b = fdb.batch();
          for (const [c, id, d] of ops.slice(i, i + 200)) b.set(fdb.collection(c).doc(id), d);
          await b.commit();
          $('cst').textContent = `Cargando… ${Math.min(ops.length, i + 200)} de ${ops.length}`;
        }
        $('cst').textContent = `Listo: se cargaron ${ops.length} datos. La app se actualiza sola.`;
      } catch (x) { $('cst').textContent = 'No se pudo terminar de cargar. Revisa la conexión y vuelve a intentar (no se duplica nada).'; }
    });
  }

  /* ---------- app instalable y sin internet ---------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
