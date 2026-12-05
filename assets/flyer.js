/* Cableado del flyer: elegir días, confirmar y mandar la respuesta a la planilla. */
(() => {
  'use strict';
  const cfg = window.INVITE || {};
  const root = document.documentElement;
  const mode = new URLSearchParams(location.search).get('render'); // '1' | 'og' | null
  if (mode) root.classList.add('render');
  if (mode === 'og') root.classList.add('og');

  const $ = (id) => document.getElementById(id);
  const world = $('world');
  const artboard = $('artboard');

  // ---------- escala: el flyer de 1080×1920 entra entero en la pantalla ----------
  let sheetOpen = false;
  function fit() {
    if (sheetOpen) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const AW = 1080;
    const AH = mode === 'og' ? 1080 : 1920;
    const s = Math.min(W / AW, H / AH);
    const ww = W / s;
    const wh = H / s;
    world.style.width = ww + 'px';
    world.style.height = wh + 'px';
    world.style.transform = 'scale(' + s + ')';
    artboard.style.left = (ww - AW) / 2 + 'px';
    artboard.style.top = (wh - AH) / 2 + 'px';
  }
  let raf = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(fit);
  });
  fit();

  // Sello CONFIRMADO: centrado en el espacio libre entre CARRILLO y la lista de días
  // (si el espacio es chico, como en la invitación con 4 días, se achica para entrar).
  function placeStamp() {
    const stamp = document.querySelector('.stamp');
    const sur = document.querySelector('.surname');
    const rule = document.querySelector('.rule');
    if (!stamp || !sur || !rule) return;
    const top = sur.offsetTop + sur.offsetHeight;
    const bottom = rule.offsetTop;
    const w = stamp.offsetWidth;
    const h = stamp.offsetHeight;
    const a = 9 * Math.PI / 180;
    const rotH = w * Math.sin(a) + h * Math.cos(a);
    const s = Math.max(0.55, Math.min(1, (bottom - top - 24) / rotH));
    stamp.style.setProperty('--ss', s.toFixed(3));
    stamp.style.left = (1080 - w) / 2 + 'px';
    stamp.style.top = (top + (bottom - top - h) / 2) + 'px';
  }

  const reveal = () => {
    root.classList.add('ready');
    if (!mode) placeStamp();
  };
  if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]).then(reveal);
  } else {
    reveal();
  }

  if (mode) return; // imagen estática: nada interactivo

  // ---------- días ----------
  const rows = Array.from(document.querySelectorAll('.event'));
  const order = cfg.events || rows.map((r) => r.dataset.e);
  const meta = {};
  rows.forEach((r) => {
    meta[r.dataset.e] = { day: r.dataset.day, title: r.dataset.title, bow: r.dataset.bow === '1' };
  });
  const sel = new Set();

  function setSel(e, on) {
    const row = rows.find((r) => r.dataset.e === e);
    if (!row) return;
    if (on) sel.add(e); else sel.delete(e);
    row.setAttribute('aria-pressed', on ? 'true' : 'false');
    root.classList.toggle('has-sel', sel.size > 0);
  }
  rows.forEach((r) => r.addEventListener('click', () => {
    setSel(r.dataset.e, !sel.has(r.dataset.e));
    if (navigator.vibrate) navigator.vibrate(8);
  }));

  const chosen = () => order.filter((e) => sel.has(e));
  function list(days) { // ['14','18'] -> 'EL 14 Y EL 18'
    const p = days.map((d) => 'EL ' + d);
    return p.length < 2 ? p.join('') : p.slice(0, -1).join(', ') + ' Y ' + p[p.length - 1];
  }

  // ---------- hoja de confirmación ----------
  const sheet = $('sheet');
  const backdrop = $('backdrop');
  const form = $('form');
  const done = $('done');
  const err = $('s-error');
  let party = 1;

  function setParty(n) {
    party = Math.max(1, Math.min(10, n));
    $('p-count').textContent = String(party);
    $('p-minus').disabled = party <= 1;
    $('p-plus').disabled = party >= 10;
    $('others-wrap').hidden = !cfg.group || party < 2 || chosen().length === 0;
  }
  $('p-minus').addEventListener('click', () => setParty(party - 1));
  $('p-plus').addEventListener('click', () => setParty(party + 1));

  function renderSheet() {
    form.hidden = false;
    done.hidden = true;
    err.textContent = '';
    const c = chosen();
    const none = c.length === 0;
    $('s-title').textContent = none ? '¿NO PODÉS IR?' : 'VOY ' + list(c.map((e) => meta[e].day));
    const ul = $('s-days');
    ul.textContent = '';
    c.forEach((e) => {
      const li = document.createElement('li');
      const b = document.createElement('b');
      b.textContent = meta[e].day;
      const sp = document.createElement('span');
      sp.textContent = meta[e].title;
      li.append(b, sp);
      ul.append(li);
    });
    ul.hidden = none;
    $('s-empty').hidden = !none;
    $('party-wrap').hidden = !cfg.group || none;
    setParty(party);
    $('diet-wrap').hidden = !c.some((e) => e === 'e18' || e === 'e19');
    $('bow-wrap').hidden = !c.some((e) => meta[e].bow);
    $('submit').textContent = none ? 'AVISAR QUE NO VOY' : 'CONFIRMAR →';
  }

  function openSheet() {
    renderSheet();
    sheetOpen = true;
    backdrop.hidden = false;
    sheet.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      backdrop.classList.add('open');
      sheet.classList.add('open');
    }));
  }
  function closeSheet() {
    sheet.classList.remove('open');
    backdrop.classList.remove('open');
    sheetOpen = false;
    setTimeout(() => {
      sheet.hidden = true;
      backdrop.hidden = true;
      fit();
    }, 320);
  }
  $('cta').addEventListener('click', openSheet);
  $('close').addEventListener('click', closeSheet);
  $('done-close').addEventListener('click', closeSheet);
  backdrop.addEventListener('click', closeSheet);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheetOpen) closeSheet(); });

  // ---------- guardar en el teléfono del invitado ----------
  const KEY_STATE = 'recibida:' + cfg.v;
  const save = (st) => { try { localStorage.setItem(KEY_STATE, JSON.stringify(st)); } catch (e) { /* modo privado */ } };
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY_STATE) || 'null'); } catch (e) { return null; } };
  function deviceId() {
    try {
      let id = localStorage.getItem('recibida:id');
      if (!id) {
        id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem('recibida:id', id);
      }
      return id;
    } catch (e) { return ''; }
  }

  function showDone(name, c) {
    const first = name.split(' ')[0];
    form.hidden = true;
    done.hidden = false;
    if (c.length) {
      const many = cfg.group && party > 1;
      $('done-title').textContent = '¡LISTO!';
      $('done-text').textContent = 'Gracias, ' + first + '. ' + (many ? 'Los espero ' : 'Te espero ') +
        list(c.map((e) => meta[e].day)).toLowerCase() + (many ? ' (son ' + party + ').' : '.');
      placeStamp();
      root.classList.add('confirmed');
    } else {
      $('done-title').textContent = 'UNA PENA';
      $('done-text').textContent = 'Gracias por avisar, ' + first + '.';
      root.classList.remove('confirmed');
    }
    sheet.scrollTop = 0;
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    err.textContent = '';
    const nameEl = $('f-name');
    const phoneEl = $('f-phone');
    const name = nameEl.value.trim().replace(/\s+/g, ' ');
    const phone = phoneEl.value.trim();
    const digits = phone.replace(/\D/g, '');
    const c = chosen();
    const many = cfg.group && c.length > 0 && party > 1;
    const others = many ? $('f-others').value.trim() : '';
    nameEl.setAttribute('aria-invalid', name.length < 2 ? 'true' : 'false');
    phoneEl.setAttribute('aria-invalid', digits.length < 8 ? 'true' : 'false');

    let bad = '';
    if (name.length < 2) bad = 'PONÉ TU NOMBRE Y APELLIDO.';
    else if (digits.length < 8) bad = 'PONÉ TU WHATSAPP, CON CÓDIGO DE ÁREA.';
    else if (many && !others) bad = 'CONTAME QUIÉNES VIENEN CON VOS.';
    if (bad) { err.textContent = bad; return; }
    if (!cfg.endpoint) { err.textContent = 'TODAVÍA NO SE PUEDE CONFIRMAR POR ACÁ. AVISALE A SANTI POR WHATSAPP.'; return; }

    const payload = {
      v: cfg.v, name, phone,
      party: many ? party : 1,
      others,
      diet: $('diet-wrap').hidden ? '' : $('f-diet').value.trim(),
      id: deviceId(),
    };
    order.forEach((e) => { payload[e] = sel.has(e) ? 'si' : 'no'; });

    const btn = $('submit');
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'ENVIANDO…';
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 20000);
      const res = await fetch(cfg.endpoint, { method: 'POST', body: JSON.stringify(payload), signal: ctl.signal });
      clearTimeout(t);
      const out = await res.json();
      if (!out || !out.ok) throw new Error((out && out.error) || 'error');
      save({ name, phone, sel: c, party: payload.party, others, diet: payload.diet, at: Date.now() });
      showDone(name, c);
    } catch (e) {
      err.textContent = 'NO SE PUDO ENVIAR. REVISÁ TU CONEXIÓN Y PROBÁ DE NUEVO.';
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  });

  // ---------- si ya había respondido desde este teléfono ----------
  const prev = load();
  if (prev) {
    (prev.sel || []).forEach((e) => { if (order.includes(e)) setSel(e, true); });
    $('f-name').value = prev.name || '';
    $('f-phone').value = prev.phone || '';
    $('f-diet').value = prev.diet || '';
    $('f-others').value = prev.others || '';
    party = prev.party || 1;
    if ((prev.sel || []).length) root.classList.add('confirmed');
  }
})();
