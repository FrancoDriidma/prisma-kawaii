/* Bloqueo de la app en este dispositivo: PIN y, si el teléfono lo permite, Face ID o huella.
   Es un candado de pantalla: la sesión sigue abierta, pero nadie ve la app sin el PIN.
   Se guarda solo en este dispositivo (localStorage), por persona. */
(() => {
  const KEY = 'prisma-lock', $ = id => document.getElementById(id);
  const leer = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } };
  const guardar = c => { try { c ? localStorage.setItem(KEY, JSON.stringify(c)) : localStorage.removeItem(KEY); } catch (e) {} };
  let intentoBio = 0, cfg = leer(), email = '', fuera = 0, abierto = false, intentos = 0, pin = '';

  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const azar = n => crypto.getRandomValues(new Uint8Array(n));
  async function hash(p, sal) { return b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sal + ':' + p))); }
  async function bioDisponible() {
    try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; }
  }

  /* Se tapa la app desde el primer momento si este dispositivo tiene bloqueo. */
  const st = document.createElement('style');
  st.textContent = `html.locked body>*:not(#lock){visibility:hidden!important}
#lock{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:24px;background:linear-gradient(160deg,#7b2fd0,#9b56e7 60%,#c13aa8);font-family:Fredoka,system-ui,sans-serif;color:#2a1545;overflow:auto}
#lock[hidden]{display:none}
#lock .lc{width:min(100%,360px);background:#fff;border-radius:28px;padding:24px 20px;display:grid;gap:14px;box-shadow:0 20px 50px #2a154566;text-align:center}
#lock img{width:96px;height:96px;margin:-68px auto 0;border-radius:50%;box-shadow:0 8px 24px #2a154544;background:#fff}
#lock h2{margin:0;font-size:22px}#lock p{margin:0;color:#6b5a85}
#lock .dots{display:flex;justify-content:center;gap:14px;min-height:22px}
#lock .dots i{width:16px;height:16px;border-radius:50%;border:2px solid #9b56e7}#lock .dots i.on{background:#9b56e7}
#lock .dots.mal{animation:sacude .35s}@keyframes sacude{25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}
#lock .lpin{width:100%;height:56px;border-radius:16px;border:2px solid #e6d9fb;background:#f7f1ff;color:#2a1545;font:inherit;font-size:24px;letter-spacing:8px;text-align:center}
#lock .lpin::placeholder{font-size:16px;letter-spacing:0;color:#8a7aa3}#lock .lpin:focus{outline:3px solid #9b56e7;outline-offset:1px}
#lock .pad{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
#lock .pad button{height:64px;border-radius:20px;border:0;background:#f3ebff;color:#2a1545;font:inherit;font-size:28px;font-weight:600;cursor:pointer}
#lock .pad button:active{background:#e2d2fb}#lock .pad .x{font-size:16px;background:none}
#lock .bio{height:52px;border-radius:99px;border:0;background:#c13aa8;color:#fff;font:inherit;font-weight:700;font-size:17px;cursor:pointer}
#lock .lk{background:none;border:0;color:#7b2fd0;font:inherit;font-size:15px;text-decoration:underline;cursor:pointer;min-height:40px}
#lock .err{color:#c0264b;font-weight:600;min-height:1.3em}
@media (prefers-reduced-motion:reduce){#lock .dots.mal{animation:none}}`;
  document.head.append(st);
  if (cfg && cfg.h) document.documentElement.classList.add('locked');

  function pantalla() {
    if ($('lock')) return $('lock');
    const d = document.createElement('div'); d.id = 'lock'; d.hidden = true;
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'App bloqueada');
    d.innerHTML = `<div class="lc"><img src="icons/logo-512.png" alt="">
      <h2 id="lhola">Hola</h2><p id="lsub">Escribe tu PIN para entrar</p>
      <div class="dots" id="ldots" aria-live="polite"></div><div class="err" id="lerr" role="alert"></div>
      <button type="button" class="bio" id="lbio" hidden>Entrar con Face ID o huella</button>
      <p id="lo" hidden>o escribe tu PIN</p>
      <form id="lform" style="width:100%"><input id="lpin" class="lpin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="6" aria-label="PIN" placeholder="Toca aquí para escribir tu PIN"></form>
      <button type="button" class="lk" id="lolv">Olvidé mi PIN</button></div>`;
    document.body.append(d);
    $('lpin').addEventListener('input', () => {
      const i = $('lpin'); i.value = i.value.replace(/\D/g, '').slice(0, cfg.n); pin = i.value;
      puntos(); if (pin.length === cfg.n) probar();
    });
    $('lform').addEventListener('submit', e => { e.preventDefault(); if (pin.length === cfg.n) probar(); });
    $('lbio').onclick = bio;
    $('lolv').onclick = () => {
      $('lerr').textContent = 'Para crear un PIN nuevo tienes que volver a entrar con tu correo y clave.';
      setTimeout(() => { guardar(null); window.prismaSalir ? window.prismaSalir() : location.reload(); }, 1800);
    };
    return d;
  }
  function puntos() { $('ldots').innerHTML = Array.from({ length: cfg.n }, (_, i) => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join(''); }
  async function probar() {
    const ok = (await hash(pin, cfg.s)) === cfg.h;
    if (ok) return abrir();
    intentos++; pin = ''; $('lpin').value = ''; puntos();
    const d = $('ldots'); d.classList.remove('mal'); void d.offsetWidth; d.classList.add('mal');
    if (intentos >= 5) { $('lerr').textContent = 'Demasiados intentos. Vuelve a entrar con tu correo y clave.'; setTimeout(() => { guardar(null); window.prismaSalir ? window.prismaSalir() : location.reload(); }, 1800); return; }
    $('lerr').textContent = `PIN incorrecto. Te quedan ${5 - intentos} intentos.`;
  }
  async function bio() {
    if (!cfg || !cfg.bio) return;
    try {
      await navigator.credentials.get({ publicKey: { challenge: azar(32), allowCredentials: [{ type: 'public-key', id: unb64(cfg.bio), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
      abrir();
    } catch (e) { $('lerr').textContent = e && e.name === 'NotAllowedError' && !intentoBio++ ? '' : 'No se pudo usar Face ID o huella. Toca el botón para intentar de nuevo o escribe tu PIN.'; }
  }
  function abrir() { abierto = false; intentos = 0; pin = ''; $('lpin').value = ''; $('lpin').blur(); $('lock').hidden = true; document.documentElement.classList.remove('locked'); }
  function cerrar() {
    if (!cfg || !cfg.h || (cfg.e && email && cfg.e !== email)) return;
    const d = pantalla(); abierto = true; intentoBio = 0; pin = ''; $('lpin').value = ''; puntos(); $('lerr').textContent = '';
    $('lhola').textContent = 'Hola' + (email ? ', ' + email.split('@')[0] : '');
    document.documentElement.classList.add('locked'); d.hidden = false;
    $('lbio').hidden = $('lo').hidden = !cfg.bio;
    $('lsub').textContent = cfg.bio ? 'Usa Face ID o tu huella para entrar' : 'Escribe tu PIN para entrar';
    // Primero Face ID o huella; si falla o se cancela, queda el PIN.
    if (cfg.bio) setTimeout(bio, 350);
  }

  /* Al volver a la app después de un rato, se bloquea de nuevo. */
  document.addEventListener('visibilitychange', () => {
    if (!cfg || !cfg.h || !email) return;
    if (document.hidden) fuera = Date.now();
    else if (fuera && Date.now() - fuera >= (cfg.min ?? 1) * 60000) cerrar();
  });

  /* Lo usa app.js */
  window.prismaLock = {
    // Sesión iniciada: si hay bloqueo para esta persona, se pide el PIN.
    start(u) { email = (u && u.email || '').toLowerCase(); if (cfg && cfg.h && cfg.e && cfg.e !== email) { guardar(null); cfg = null; } if (cfg && cfg.h) cerrar(); else document.documentElement.classList.remove('locked'); },
    // Sin sesión: se muestra la pantalla de correo y clave, no el PIN.
    off() { document.documentElement.classList.remove('locked'); if ($('lock')) $('lock').hidden = true; },
    // Caja de ajustes en "Cuenta y respaldo".
    caja(cont) {
      const box = document.createElement('div'); box.className = 'box'; box.style.marginBottom = '14px'; box.id = 'lockbox';
      const sm = cont.querySelector('summary'); sm ? sm.after(box) : cont.append(box);
      const dibujar = async () => {
        const hay = !!(cfg && cfg.h), puede = await bioDisponible();
        box.innerHTML = `<h3>Bloqueo con PIN</h3>
          <p class="note" style="margin:0">${hay ? `Este teléfono pide un PIN de ${cfg.n} números${cfg.bio ? ' o Face ID/huella' : ''} para abrir la app.` : 'Pide un PIN para abrir la app en este teléfono, aunque la sesión siga abierta. Cada persona pone el suyo en su teléfono.'}</p>
          <div class="pacts">${hay ? `<button type="button" class="btn" id="lkcambiar">Cambiar PIN</button><button type="button" class="btn del" id="lkquitar">Quitar bloqueo</button>` : `<button type="button" class="btn main" id="lkponer">Poner PIN</button>`}</div>
          ${hay ? `<label style="display:grid;gap:4px">Volver a pedir el PIN<select id="lkmin" style="width:100%;height:44px;border-radius:12px;border:2px solid var(--line);background:var(--bg);color:var(--ink);padding:0 10px;font-size:16px">
              <option value="0">Cada vez que vuelvo a la app</option><option value="1">Después de 1 minuto fuera</option><option value="5">Después de 5 minutos fuera</option><option value="30">Después de 30 minutos fuera</option></select></label>
            ${puede ? `<label class="chk"><input type="checkbox" id="lkbio"${cfg.bio ? ' checked' : ''}> Entrar también con Face ID o huella</label>` : '<p class="note" style="margin:0">Este dispositivo no permite Face ID ni huella desde el navegador. Se usa solo el PIN.</p>'}` : ''}
          <p class="note" id="lkst" style="margin:0" role="status"></p>`;
        if ($('lkmin')) { $('lkmin').value = String(cfg.min ?? 1); $('lkmin').onchange = () => { cfg.min = Number($('lkmin').value); guardar(cfg); $('lkst').textContent = 'Guardado.'; }; }
        if ($('lkponer')) $('lkponer').onclick = () => nuevoPin(dibujar);
        if ($('lkcambiar')) $('lkcambiar').onclick = () => nuevoPin(dibujar);
        if ($('lkquitar')) $('lkquitar').onclick = () => pedirActual(() => { guardar(null); cfg = null; dibujar(); });
        if ($('lkbio')) $('lkbio').onchange = async e => {
          if (!e.target.checked) { cfg.bio = ''; guardar(cfg); $('lkst').textContent = 'Face ID o huella desactivado.'; return; }
          try {
            const c = await navigator.credentials.create({ publicKey: {
              challenge: azar(32), rp: { name: 'Prisma Kawaii' },
              user: { id: azar(16), name: email || 'prisma', displayName: (email || 'Prisma').split('@')[0] },
              pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
              authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
              timeout: 60000, attestation: 'none' } });
            cfg.bio = b64(c.rawId); guardar(cfg); $('lkst').textContent = 'Listo: ya puedes entrar con Face ID o huella.';
          } catch (x) { e.target.checked = false; $('lkst').textContent = 'No se pudo activar. Revisa que el teléfono tenga Face ID o huella configurado.'; }
        };
      };
      dibujar();
    }
  };

  /* Ventana para escribir un PIN nuevo (dos veces) o el actual. */
  function ventana(titulo, texto, alListo) {
    const d = document.createElement('dialog');
    d.innerHTML = `<form style="display:grid;gap:12px"><h3 style="margin:0">${titulo}</h3><p class="note" style="margin:0">${texto}</p>
      <input type="password" inputmode="numeric" autocomplete="off" maxlength="6" pattern="[0-9]*" style="height:56px;border-radius:14px;border:2px solid var(--line);background:var(--bg);color:var(--ink);padding:0 14px;font-size:26px;letter-spacing:10px;text-align:center">
      <p class="note err" style="margin:0;color:var(--warn)" role="alert"></p>
      <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap"><button type="button" class="btn">Cancelar</button><button type="submit" class="btn main">Seguir</button></div></form>`;
    document.body.append(d);
    const inp = d.querySelector('input'), err = d.querySelector('.err');
    inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 6); };
    d.querySelector('button.btn:not(.main)').onclick = () => { d.close(); d.remove(); };
    d.querySelector('form').addEventListener('submit', async e => { e.preventDefault(); const r = await alListo(inp.value); if (r) { err.textContent = r; inp.value = ''; inp.focus(); } else { d.close(); d.remove(); } });
    d.showModal(); inp.focus();
  }
  function nuevoPin(fin) {
    ventana('Nuevo PIN', 'Elige 4 a 6 números fáciles de recordar para ti.', async p => {
      if (!/^\d{4,6}$/.test(p)) return 'El PIN debe tener entre 4 y 6 números.';
      setTimeout(() => ventana('Repite el PIN', 'Escríbelo otra vez para confirmar.', async q => {
        if (q !== p) return 'No coincide. Vuelve a escribirlo.';
        const s = b64(azar(12));
        cfg = { h: await hash(p, s), s, n: p.length, e: email, min: cfg ? cfg.min ?? 1 : 1, bio: cfg ? cfg.bio || '' : '' };
        guardar(cfg); fin(); return '';
      }), 50);
      return '';
    });
  }
  function pedirActual(fin) {
    ventana('Escribe tu PIN', 'Para quitar el bloqueo, confirma tu PIN actual.', async p => {
      if ((await hash(p, cfg.s)) !== cfg.h) return 'PIN incorrecto.';
      fin(); return '';
    });
  }
})();
