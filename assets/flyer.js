/* Cableado del flyer: elegir días, confirmar, ver dónde es cada festejo y mandar la respuesta a la planilla. */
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
  let panelOpen = false;
  function fit() {
    if (panelOpen) return;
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
  function list(days) { // ['14','18'] -> 'EL 14 Y EL 18' (con espacios que no se cortan)
    const p = days.map((d) => 'EL ' + d);
    return p.length < 2 ? p.join('') : p.slice(0, -1).join(', ') + ' Y ' + p[p.length - 1];
  }

  // ---------- paneles (confirmar y "dónde es") ----------
  const backdrop = $('backdrop');
  const sheet = $('sheet');
  const info = $('info');
  let current = null;
  let openedAt = 0;

  function openPanel(panel) {
    if (current && current !== panel) { // nunca dos paneles a la vez
      current.classList.remove('open');
      current.hidden = true;
    }
    openedAt = Date.now();
    current = panel;
    panelOpen = true;
    backdrop.hidden = false;
    panel.hidden = false;
    panel.scrollTop = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      backdrop.classList.add('open');
      panel.classList.add('open');
    }));
  }
  function closePanel() {
    const panel = current;
    if (!panel) return;
    current = null;
    panel.classList.remove('open');
    backdrop.classList.remove('open');
    panelOpen = false;
    setTimeout(() => {
      if (current === panel) return; // se volvió a abrir mientras cerraba
      panel.hidden = true;
      if (!current) backdrop.hidden = true;
      fit();
    }, 320);
  }
  // un doble toque no debe cerrar el panel que se acaba de abrir
  backdrop.addEventListener('click', () => { if (Date.now() - openedAt > 450) closePanel(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) closePanel(); });

  // ---------- "dónde es" ----------
  const places = cfg.places || {};
  const mapsUrl = (q) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
  const loadCasa = () => { try { return localStorage.getItem('recibida:casa') || ''; } catch (e) { return ''; } };
  const saveCasa = (a) => { try { localStorage.setItem('recibida:casa', a); } catch (e) { /* modo privado */ } };
  let copyText = '';

  function openInfo(e) {
    const p = places[e] || {};
    const m = meta[e] || {};
    let addr = p.addr || '';
    let maps = p.maps || '';
    let note = p.note || '';
    if (p.private) {
      const casa = loadCasa();
      if (casa) { addr = casa; maps = casa; } else note = 'La dirección te aparece acá cuando confirmás el ' + m.day + '.';
    }
    $('i-when').textContent = p.when || '';
    $('i-title').textContent = m.title || '';
    const place = p.private ? '' : (p.place || '');
    $('i-place').textContent = place.toUpperCase() === String(m.title || '').toUpperCase() ? '' : place;
    $('i-place').hidden = !$('i-place').textContent;
    $('i-addr').textContent = addr;
    $('i-addr').hidden = !addr;
    $('i-note').textContent = note;
    $('i-note').hidden = !note;
    const a = $('i-maps');
    a.hidden = !maps;
    if (maps) a.href = mapsUrl(maps);
    const c = $('i-copy');
    c.hidden = !addr;
    c.textContent = 'COPIAR DIRECCIÓN';
    copyText = addr;
    openPanel(info);
  }
  document.querySelectorAll('.info-btn').forEach((b) => b.addEventListener('click', () => openInfo(b.dataset.info)));
  $('i-close').addEventListener('click', closePanel);

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const t = document.createElement('textarea');
      t.value = text;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.append(t);
      t.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      t.remove();
      return ok;
    }
  }
  $('i-copy').addEventListener('click', async () => {
    const ok = await copy(copyText);
    $('i-copy').textContent = ok ? '¡COPIADA!' : copyText;
  });

  // ---------- confirmar ----------
  const form = $('form');
  const done = $('done');
  const err = $('s-error');
  let party = 1;

  function setParty(n) {
    party = Math.max(1, Math.min(10, n));
    $('p-count').textContent = String(party);
    $('p-minus').disabled = party <= 1;
    $('p-plus').disabled = party >= 10;
    // siempre visible en la familiar (así el "+" no se corre de lugar al aparecer)
    $('others-wrap').hidden = !cfg.group || chosen().length === 0;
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
    $('cry').hidden = !none;
  }

  $('cta').addEventListener('click', () => { renderSheet(); openPanel(sheet); });
  // "Listo"/Enter en el teclado solo lo cierra: se envía únicamente con el botón
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); }
  });
  $('close').addEventListener('click', closePanel);
  $('done-close').addEventListener('click', closePanel);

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

  function showDone(name, c, casa) {
    const first = name.split(' ')[0];
    form.hidden = true;
    done.hidden = false;
    const declined = c.length === 0;
    if (!declined) {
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
    $('done-cry').hidden = !declined;
    const showCasa = !!casa && c.includes('e19');
    $('done-casa').hidden = !showCasa;
    if (showCasa) {
      $('done-casa-addr').textContent = casa;
      $('done-casa-maps').href = mapsUrl(casa);
    }
    sheet.scrollTop = 0;
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    err.textContent = '';
    const nameEl = $('f-name');
    const name = nameEl.value.trim().replace(/\s+/g, ' ');
    const c = chosen();
    const many = cfg.group && c.length > 0 && party > 1;
    const others = cfg.group && c.length > 0 ? $('f-others').value.trim() : '';
    nameEl.setAttribute('aria-invalid', name ? 'false' : 'true');
    if (!name) { err.textContent = 'PONÉ TU NOMBRE Y APELLIDO.'; return; }
    if (!cfg.endpoint) { err.textContent = 'TODAVÍA NO SE PUEDE CONFIRMAR POR ACÁ. AVISALE A SANTI POR WHATSAPP.'; return; }

    const payload = {
      v: cfg.v, name,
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
      const t = setTimeout(() => ctl.abort(), 30000);
      const res = await fetch(cfg.endpoint, { method: 'POST', body: JSON.stringify(payload), signal: ctl.signal });
      clearTimeout(t);
      const out = await res.json();
      if (!out || !out.ok) throw new Error((out && out.error) || 'error');
      const casa = typeof out.casa === 'string' ? out.casa.trim() : '';
      if (casa && c.includes('e19')) saveCasa(casa);
      save({ name, sel: c, party: payload.party, others, diet: payload.diet, at: Date.now() });
      showDone(name, c, casa || (c.includes('e19') ? loadCasa() : ''));
    } catch (e) {
      err.textContent = 'NO SE PUDO ENVIAR. PROBÁ DE NUEVO EN UN RATO; SI SIGUE FALLANDO, AVISALE A SANTI POR WHATSAPP.';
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
    $('f-diet').value = prev.diet || '';
    $('f-others').value = prev.others || '';
    party = prev.party || 1;
    if ((prev.sel || []).length) root.classList.add('confirmed');
  }
})();
