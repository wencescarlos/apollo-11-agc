/*
 * En el teléfono la nave no se va nunca de la pantalla. Lo demás son hojas que suben desde abajo, al alcance del pulgar:
 * DSKY, mandos, datos y el resto de paneles. La página no se desplaza.
 */
const MQ = matchMedia('(max-width: 759px), (max-height: 500px) and (pointer: coarse)'), LAND = matchMedia('(orientation: landscape) and (max-height: 500px)');
export const isPhone = () => MQ.matches;
const I = {
  nave: 'M8 4h8l3 4v5l-3 3H8l-3-3V8zM7 16l-4 5M17 16l4 5M1.5 21h3M19.500 21h3M10 16l-1 3h6l-1-3',
  dsky: 'M4 3h16v18H4zM7 6h10v5H7zM7.500 14.500h.01M12 14.500h.01M16.500 14.500h.01M7.500 18h.01M12 18h.01M16.500 18h.01',
  mandos: 'M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6M12 9v8M5 21v-1a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v1z',
  datos: 'M4 17a8.500 8.500 0 1 1 16 0M12 15l4-5M4 20.500h16',
  mas: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
};
const NAMES = { nave: 'Nave', dsky: 'DSKY', mandos: 'Mandos', datos: 'Datos', mas: 'Más' };
const MORE = { saturn: 'Saturn V', prog: 'Programas', ags: 'AGS', ems: 'EMS', what: '¿Y si…?', cmds: 'Comandos', code: 'Código', cpu: 'CPU', tm: 'Telemetría', vox: 'Voces', guide: 'Guía' };

export function phone({ app, $, el, showTab }) {
  const root = document.documentElement, store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
  const icon = (k) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', I[k]); s.append(p); return s; };
  const bar = $('#bar'), quick = $('#quick'), more = $('#more'), grab = $('#grab'), title = $('#grabt'); let sheet = 'nave', detail = null, before = null;
  bar.append(...Object.keys(NAMES).map((k) => el('button', { 'data-k': k, onclick: () => open(k === sheet && !(k === 'mas' && detail) ? 'nave' : k) }, icon(k), NAMES[k])));
  more.append(...Object.entries(MORE).map(([k, t]) => el('button', { class: 'btn', onclick: () => { detail = k; showTab(k); paint(); } }, t)));

  function paint() {
    root.classList.toggle('phone', MQ.matches); root.classList.toggle('land', MQ.matches && LAND.matches); root.dataset.sheet = sheet; root.dataset.detail = detail || '';
    if (MQ.matches) document.body.append($('#vox')); else $('.viewbox').append($('#vox'));
    $('meta[name=theme-color]').content = MQ.matches ? '#3d4443' : '#4d5453';
    title.textContent = sheet === 'mas' ? (detail ? '‹ ' + MORE[detail] : 'Más') : NAMES[sheet];
    for (const b of bar.children) b.setAttribute('aria-pressed', b.dataset.k === sheet);
    app.inset = MQ.matches ? Math.max(0, parseFloat(getComputedStyle($('header')).paddingTop) - 5) : 0; $('.right').scrollTop = 0;
  }
  function open(k) {
    sheet = k; detail = null; if (k !== 'mas') store('hoja', k); if (MQ.matches && (k === 'datos' || k === 'mandos')) showTab('flight'); paint(); if (k === 'datos') tiles();
  }
  // El asa: tocar el título vuelve atrás; arrastrar arriba agranda la hoja y abajo la encoge o la cierra
  let y0 = null; const tall = (v) => { root.classList.toggle('tall', v); };
  grab.onpointerdown = (e) => { y0 = e.clientY; grab.setPointerCapture(e.pointerId); };
  grab.onpointerup = (e) => { if (y0 == null) return; const d = e.clientY - y0; y0 = null; if (d < -20) tall(true); else if (d > 20) root.classList.contains('tall') ? tall(false) : open('nave'); else if (detail) { detail = null; paint(); } else tall(!root.classList.contains('tall')); };
  grab.onpointercancel = () => { y0 = null; };
  grab.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (detail) { detail = null; paint(); } else tall(!root.classList.contains('tall')); } };

  // ---- Menú rápido de datos: cada casilla se toca para fijarla sobre la imagen de la nave
  let pins = {}; try { pins = JSON.parse(store('datos') || '{}') || {}; } catch { /* vacío */ }
  const pinned = (r) => pins[r[0]] ?? !r[2]; const cells = {}, uni = el('button', { class: 'btn uni', onclick: () => { app.units(); tiles(); } }); let sig = '';
  const toggle = (r) => { pins[r[0]] = !pinned(r); store('datos', JSON.stringify(pins)); tiles(); };
  function tiles() {
    const rows = app.rows || [], s = rows.map((r) => r[0]).join();
    if (s !== sig) { sig = s; quick.replaceChildren(...rows.map((r) => { const b = el('b'), e = el('button', { class: 'dato', onclick: () => toggle(r) }, el('span', {}, r[0]), b); cells[r[0]] = { e, b }; return e; }), uni); } uni.textContent = app.nasa ? 'Ver en metros y kilos' : 'Ver en pies y libras, como hablaban ellos';
    for (const r of rows) { const { e, b } = cells[r[0]]; if (b.textContent !== r[1]) b.textContent = r[1]; e.setAttribute('aria-pressed', pinned(r)); }
  }

  // Si iOS deja una franja sin usar bajo la página, esa franja ya hace de margen inferior
  const asApp = navigator.standalone || matchMedia('(display-mode: standalone)').matches; let hgt = 0, nudged = false; root.classList.toggle('app', !!asApp);
  const fit = () => { const h = document.body.clientHeight; if (h === hgt) return; hgt = h; const full = LAND.matches ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height); const gap = !!asApp && full - h > 20; root.classList.toggle('gap', gap); if (gap && !nudged) { nudged = true; scrollTo(0, 1); requestAnimationFrame(() => scrollTo(0, 0)); } };
  let flying = false;
  const api = {
    open, pinned,
    /** Unas diez veces por segundo. */
    update() {
      if (!MQ.matches) return; fit(); if (sheet === 'datos') tiles();
      const h = [...$('.hands').children].some((x) => !x.hidden && x.id !== 'hand3'); if (h && !flying) { before = sheet; open('mandos'); } else if (!h && flying && sheet === 'mandos' && before) open(before); flying = h;
    },
    /** La tripulación teclea: que se vea el DSKY. */
    /** Los mandos, otra vez a la vista. */
    hands() { if (MQ.matches) { if (sheet !== 'mandos') before = sheet; open('mandos'); } },
    /** Solo la nave, con la vista grande. */
    ship() { if (MQ.matches && sheet !== 'nave') open('nave'); },
    keys() { if (MQ.matches && sheet !== 'dsky') open('dsky'); },
    /** Uno de los paneles de «Más». */
    panel(k) { if (MQ.matches) { sheet = 'mas'; detail = k; showTab(k); paint(); } else showTab(k); },
    /** Un resultado necesita sitio. */
    clear() { if (MQ.matches) open('nave'); },
  };
  for (const m of [MQ, LAND]) m.addEventListener('change', () => { if (MQ.matches) open(sheet); else { paint(); showTab(app.tab); } });
  sheet = store('hoja') in NAMES ? store('hoja') : 'dsky'; if (sheet === 'mandos') sheet = 'dsky'; paint();
  return api;
}
