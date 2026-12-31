import { prefs } from './settings.js';
import { app, el, $, num, type, flightData, banner, pretty } from '../app.js';
import { drawBall } from './view.js';
import { VERBS, EXT_VERBS, NOUNS, PROGRAMS, ALARMS, INSTRUCTIONS } from './reference.js';
import { JET_NAMES } from '../sim/lm.js';
import { CSM_JETS } from '../sim/csm.js';

const oct = (v, n = 5) => (v & (n === 6 ? 0o177777 : 0o77777)).toString(8).padStart(n, '0');
const group = (t, ...k) => el('section', { class: 'group', 'data-g': t }, el('h3', {}, t), ...k);
const gauge = (t) => { const b = el('b'), e = el('div', { class: 'gauge' }, el('span', {}, t), b, el('i')); return { e, set(txt, v, warn) { b.textContent = txt; e.style.setProperty('--v', Math.max(0, Math.min(1, v))); e.classList.toggle('warn', !!warn); } }; };
const seg = (opts, on) => { const e = el('div', { class: 'seg', role: 'group' }, ...opts.map(([v, t]) => el('button', { 'data-v': v, onclick: () => on(v) }, t))); return { e, set(v) { for (const b of e.children) b.setAttribute('aria-pressed', b.dataset.v === String(v)); } }; };

/** Con la mano en un mando, el piloto automático del encuentro se aparta: tres segundos, o del todo si «Tripulación automática» está apagada. */
const byHand = (c, on) => { if (on || c.t < (c.hand || 0)) c.hand = app.auto || !c.rdv?.fly ? c.t + 3 : 1e12; };
/** Qué mandos tocan: los del descenso, los de la subida o los de la órbita. */
const phaseOf = (c) => (!c.stage || !c.staged ? 'down' : c.orbit && !c.landed ? 'orbit' : 'up');
/** Palanca de actitud. Si la nave vuela en automático, tocarla pasa a ATT HOLD, como hacía Armstrong. */
export function makeStick(csm, out) {
  const stick = el('div', { class: 'stick', role: 'application', 'aria-label': 'Palanca de actitud: usa las flechas', tabindex: 0 });
  const set = (x, y) => {
    stick.style.setProperty('--x', x * 30 + '%'); stick.style.setProperty('--y', y * 30 + '%');
    if (out) { out(x, y); return; } const c = app.craft, q = (v) => (Math.abs(v) < 0.12 ? 0 : csm ? Math.sign(v) : v * Math.abs(v) * 0.7); if (prefs.invert) y = -y;
    if (c.destroyed) return;
    if (!csm && (x || y) && c.mode === 'auto' && (!c.staged || c.orbit)) c.setMode('hold');
    app.still = false; if (!csm && app.assisted?.()) { app.lean = [x, y]; return; } app.lean = null;
    if (c.orbit) byHand(c, x || y); c.setRHC(q(y), 0, q(x));
  };
  const mv = (e) => { const r = stick.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } set(x, y); };
  stick.onpointerdown = (e) => { stick.setPointerCapture(e.pointerId); mv(e); }; stick.onpointermove = (e) => { if (stick.hasPointerCapture(e.pointerId)) mv(e); };
  stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = () => set(0, 0);
  const arrows = { ArrowUp: [0, -0.7], ArrowDown: [0, 0.7], ArrowLeft: [-0.7, 0], ArrowRight: [0.7, 0] };
  stick.onkeydown = (e) => { if (arrows[e.key]) { e.preventDefault(); set(...arrows[e.key]); } }; stick.onkeyup = () => set(0, 0);
  return stick;
}
/** Palanca de traslación para el acoplamiento: mueve la nave de lado sin girarla. */
export function makeThc() {
  const s = el('div', { class: 'stick', role: 'application', 'aria-label': 'Palanca de traslación: usa las flechas', tabindex: 0 });
  const set = (x, y) => { s.style.setProperty('--x', x * 30 + '%'); s.style.setProperty('--y', y * 30 + '%'); const q = (v) => (Math.abs(v) < 0.35 ? 0 : Math.sign(v)); app.craft.setTHC?.(0, q(x), q(y)); };
  const mv = (e) => { const r = s.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } set(x, y); };
  s.onpointerdown = (e) => { s.setPointerCapture(e.pointerId); mv(e); }; s.onpointermove = (e) => { if (s.hasPointerCapture(e.pointerId)) mv(e); }; s.onpointerup = s.onpointercancel = () => set(0, 0);
  const A = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }; s.onkeydown = (e) => { if (A[e.key]) { e.preventDefault(); set(...A[e.key]); } }; s.onkeyup = () => set(0, 0); return s;
}
/** Palanca de la óptica: mueve el ocular, despacio cerca del centro. */
export function makeEye() {
  const s = el('div', { class: 'stick', role: 'application', 'aria-label': 'Palanca de la óptica: usa las flechas', tabindex: 0 }), set = (x, y) => { s.style.setProperty('--x', x * 30 + '%'); s.style.setProperty('--y', y * 30 + '%'); const q = (v) => v * Math.abs(v) * 1.2, o = app.craft.optics; if (o) o.rate = [q(x), -q(y)]; };
  const mv = (e) => { const r = s.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } set(x, y); };
  s.onpointerdown = (e) => { s.setPointerCapture(e.pointerId); mv(e); }; s.onpointermove = (e) => { if (s.hasPointerCapture(e.pointerId)) mv(e); }; s.onpointerup = s.onpointercancel = () => set(0, 0);
  const A = { ArrowUp: [0, -0.25], ArrowDown: [0, 0.25], ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0] }; s.onkeydown = (e) => { if (A[e.key]) { e.preventDefault(); set(...A[e.key]); } }; s.onkeyup = () => set(0, 0); return s;
}
export const rod = (d) => { const c = app.craft; if (c.landed || c.staged) return; if (c.mode === 'auto') c.setMode('hold'); c.rod(d); };

// ---- Vuelo -----------------------------------------------------------------------------------
export function flightPanel(root) {
  let u = {}, csm;
  const build = () => {
    const c = app.craft; csm = !c.stage; u = {}; u.phase = phaseOf(c);
    u.ball = el('canvas', { 'aria-label': 'Indicador de actitud' });
    u.thr = gauge('Empuje'); u.fuel = gauge('Combustible'); u.rcs = gauge('RCS'); u.cpu = gauge('Ordenador');
    u.jets = el('div', { class: 'jets' }, ...(csm ? CSM_JETS : JET_NAMES).map((j) => el('span', {}, j)));
    const stick = makeStick(csm);
    u.mode = seg(csm ? [['auto', 'Auto'], ['hold', 'Hold'], ['free', 'Free']] : [['auto', 'Auto'], ['hold', 'Hold'], ['off', 'Off']], (v) => { app.craft.setMode(v); });
    root.replaceChildren(
      group(c.bench ? 'Plataforma' : 'Actitud y sistemas', el('div', { class: 'fly' }, u.ball, el('div', { class: 'gauges' }, ...(c.bench ? [u.cpu.e] : c.apollo ? [u.thr.e, u.fuel.e, u.rcs.e, u.cpu.e] : csm ? [u.rcs.e, u.cpu.e] : [u.thr.e, u.fuel.e, u.rcs.e, u.cpu.e])))),
      ...(c.bench ? [] : [group(csm ? 'Propulsores: P cabeceo, G guiñada, A alabeo' : 'Propulsores de actitud', u.jets)]));
    if (c.bench) { root.append(el('p', { class: 'note' }, 'En el banco no hay nave: la plataforma está quieta y los acelerómetros miden una gravedad terrestre.')); return; }
    if (c.apollo) { u.trace = el('canvas', { id: 'trace', 'aria-label': 'Perfil de altitud' }); }
    const ctl = el('div', { class: 'ctl' });
    ctl.append(el('div', {}, el('p', {}, csm ? 'Control de actitud del CMC' : 'Control PGNS'), u.mode.e));
    if (u.phase === 'orbit' && c.csm) {
      u.radar = seg([['off', 'Off'], ['lgc', 'LGC'], ['auto', 'Auto']], (v) => { const k = app.craft; k.rr.on = v !== 'off'; k.rr.auto = v === 'auto'; if (k.rr.on && k.rdv) k.rdv.rrT = k.t; }); const now = [0, 0, 0], go = (i, v) => { const k = app.craft; if (k.leap || k.destroyed) return; now[i] = v; byHand(k, now.some(Boolean)); k.push(...now); }, hold = (v) => ({ onpointerdown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); go(2, v); }, onpointerup: () => go(2, 0), onpointercancel: () => go(2, 0), onkeydown: (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); go(2, v); } }, onkeyup: () => go(2, 0) }), q = (x) => (Math.abs(x) < 0.35 ? 0 : Math.sign(x));
      const thc = makeStick(false, (x, y) => { thc.style.setProperty('--x', x * 30 + '%'); thc.style.setProperty('--y', y * 30 + '%'); go(1, q(x)); go(0, q(-y)); }); thc.setAttribute('aria-label', 'Palanca de traslación: usa las flechas');
      ctl.append(el('div', {}, el('p', {}, 'Radar de encuentro'), u.radar.e), el('div', { class: 'palanca' }, el('p', {}, 'Palanca de actitud'), stick), el('div', { class: 'palanca' }, el('p', {}, 'Palanca de traslación'), thc), el('div', { class: 'ancho' }, el('p', {}, 'Traslación hacia delante'), el('div', { class: 'pair' }, el('button', { class: 'btn', ...hold(-1) }, 'Frenar'), el('button', { class: 'btn', ...hold(1) }, 'Acelerar'))));
    } else if (!csm) {
      u.arm = el('button', { class: 'btn', onclick: () => { app.craft.arm(!app.craft.armed); if (app.craft.armed) app.craft.stopped = false; } });
      u.stop = el('button', { class: 'btn stop', onclick: () => { app.craft.stopped = true; app.craft.arm(false); } }, 'Parar');
      ctl.append(el('div', {}, el('p', {}, 'Motor'), el('div', { class: 'pair' }, u.arm, u.stop)));
      if (c.scenario === 'descent' && u.phase === 'down') {
        ctl.append(el('div', {}, el('p', {}, 'ROD, velocidad de bajada'), el('div', { class: 'pair' }, el('button', { class: 'btn', onclick: () => rod(1) }, 'Frenar'), el('button', { class: 'btn', onclick: () => rod(-1) }, 'Bajar más'))));
        u.p66 = el('button', { class: 'btn', onclick: () => { $('#auto').checked && $('#auto').click(); app.craft.setMode('hold'); app.craft.rod(1); banner('Mando en ATT HOLD. El ordenador entra en P66 si ya vuela en P64 o P65.'); } }, 'Tomar el control (P66)');
        u.rr = el('input', { type: 'checkbox', onchange: (e) => { app.craft.rrSteal = e.target.checked; } });
        ctl.append(el('div', {}, el('p', {}, 'Volar a mano'), u.p66), el('div', {}, el('p', {}, 'Provocar las alarmas 1202'), el('label', { class: 'switch', style: 'margin:0' }, u.rr, el('span'), 'Dejar encendido el radar de encuentro')));
      }
    }
    if (!u.radar) ctl.append(el('div', { class: 'palanca' }, el('p', {}, 'Palanca de actitud'), stick));
    if (!(c.apollo && (c.phase === 'launch' || c.phase === 'tli'))) root.append(group('Mandos', ctl));
    if (c.apollo) root.append(group('Altitud', u.trace));
    if (!csm && c.scenario === 'descent' && u.phase === 'down') root.append(group('Aborto', abortButtons()));
    if (!csm) { u.trace = el('canvas', { id: 'trace', 'aria-label': 'Perfil de altitud' }); root.append(group('Altitud', u.trace)); }
  };
  return { reset: () => { u = {}; }, show: () => { if (!u.ball) build(); }, update() {
    const c = app.craft; if (!u.ball || !c) return; if (u.phase !== phaseOf(c)) build();
    drawBall(u.ball, c.imu.angles, c.w);
    if (app.samples > 60) { const free = (app.prof.get(-2) || 0) / app.samples; u.cpu.set(num((1 - free) * 100) + ' % ocupado', 1 - free, free < 0.08); }
    if (c.bench) return;
    [...u.jets.children].forEach((s, i) => s.classList.toggle('on', c.jetLevel[i] > 0 || (app.view?.glow?.[i] || 0) > 0.2));
    u.mode.set(c.mode);
    if (c.apollo) {
      const cm = c.stack === 'CM', F = { S1: [c.s1, c.M.s1], S2: [c.s2, c.M.s2], S4: [c.s4, c.M.s4], CSM: [c.sps, c.M.sps], CM: [c.cmrcs, 111] }[c.stack]; u.fuel.set(num(F[0] / F[1] * 100, 1) + ' %', F[0] / F[1]);
      u.thr.set(c.thrust > 1e6 ? num(c.thrust / 9806.65) + ' t' : num(c.thrust / 9806.65, 1) + ' t', c.thrust ? (c.throttle || 1) : 0); u.rcs.set(num(cm ? c.cmrcs : c.smrcs) + ' kg', cm ? c.cmrcs / 111 : c.smrcs / 608); trace(u.trace); return;
    }
    if (!c.stage) { u.rcs.set(num(c.rcs) + ' kg', c.rcs / 500); return; }
    const max = c.staged ? 15569 : 43904; u.thr.set(num(c.thrust / max * 100) + ' %', c.thrust / max);
    const pr = c.staged ? c.mass.ascProp : c.mass.descProp, pm = c.staged ? 2376 : 8248; u.fuel.set(num(pr / pm * 100, 1) + ' %', pr / pm, pr / pm < 0.06);
    u.rcs.set(num(c.mass.rcs) + ' kg', c.mass.rcs / 287);
    if (u.radar) u.radar.set(c.rr.on ? c.rr.auto ? 'auto' : 'lgc' : 'off'); if (u.arm) u.arm.textContent = c.armed ? 'Desarmar' : 'Armar'; if (u.rr) u.rr.checked = c.rrSteal;
    trace(u.trace);
  } };
}
export function abortButtons() {
  const go = (f) => () => { const c = app.craft; if (c.landed || c.staged) return; c[f](); if (!app.speed) app.setSpeed(1); banner(f === 'abortStage' ? 'ABORT STAGE' : 'ABORT: a órbita con el motor de descenso', true); };
  return el('div', {}, el('div', { class: 'abort' }, el('button', { class: 'btn', onclick: go('abortDescent') }, 'ABORT'), el('button', { class: 'btn', onclick: go('abortStage') }, 'ABORT STAGE')),
    el('p', { class: 'note', style: 'margin-top:.7rem' }, 'ABORT vuelve a órbita con el motor de descenso (P70). ABORT STAGE suelta la etapa inferior y sube con el de ascenso (P71). Funcionan una vez encendido el motor.'));
}
function trace(cv) {
  const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
  if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
  const T = app.trail; if (T.length < 2) { g.fillStyle = '#d3d8d4'; g.font = '15px Jost'; g.fillText('El perfil aparecerá al avanzar el vuelo.', 0, 24); return; }
  const t0 = T[0][0], t1 = T.at(-1)[0], top = Math.max(...T.map((p) => p[1])) * 1.05 || 1, X = (t) => 46 + (t - t0) / (t1 - t0) * (w - 52), Y = (a) => h - 22 - a / top * (h - 32);
  g.font = '13px Jost'; g.fillStyle = '#d3d8d4'; g.strokeStyle = '#6d7674'; g.lineWidth = 1;
  const st = [100, 250, 500, 1000, 2500, 5000, 10000, 25000].find((s) => top / s <= 4.5) || 50000;
  for (let a = 0; a < top; a += st) { g.beginPath(); g.moveTo(46, Y(a)); g.lineTo(w, Y(a)); g.stroke(); g.fillText(top > 4000 ? num(a / 1000, st % 1000 ? 1 : 0) + ' km' : num(a) + ' m', 0, Y(a) + 4); }
  const m = [30, 60, 120, 300, 600].find((s) => (t1 - t0) / s <= 6) || 1200;
  for (let t = Math.ceil(t0 / m) * m; t <= t1; t += m) g.fillText(num(t / 60, m % 60 ? 1 : 0) + ' min', Math.min(X(t), w - 42), h - 4);
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); T.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.stroke();
}

// ---- Comandos --------------------------------------------------------------------------------
export function commandsPanel(root) {
  const q = el('input', { class: 'search', type: 'search', placeholder: 'Buscar: altitud, 1202, V82…', 'aria-label': 'Buscar en los comandos', oninput: () => draw() }), out = el('div');
  root.append(el('p', { class: 'note' }, 'El DSKY habla con verbos (qué hacer) y nombres (con qué dato). Toca una secuencia y se tecleará sola.'), el('div', { class: 'tools', style: 'margin-top:.7rem' }, q), out);
  const draw = () => {
    const L = /^l/.test(app.rom) ? 'L' : 'C', s = q.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const ok = (p, e) => (!e[3] || e[3] === L) && (!s || (p + e[0] + ' ' + e[1]).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(s));
    const sec = (t, p, rows) => { const r = rows.filter((e) => ok(p, e)); return r.length ? group(t, el('ul', { class: 'list' }, ...r.map((e) => el('li', {}, el('b', {}, p + e[0]), el('span', {}, e[1]), e[2] ? el('button', { class: 'btn small', onclick: () => type(e[2]) }, pretty(e[2])) : null)))) : null; };
    const k = [sec('Nombres', 'N', NOUNS), sec('Programas', 'P', PROGRAMS[L]), sec('Verbos', 'V', VERBS), sec('Verbos extendidos', 'V', EXT_VERBS), sec('Alarmas de programa', '', Object.entries(ALARMS).sort())].filter(Boolean);
    out.replaceChildren(...(k.length ? k : [el('p', {}, 'Nada coincide con la búsqueda. Prueba con un número o con otra palabra.')]));
  };
  return { reset: draw, show: draw };
}

// ---- Código ----------------------------------------------------------------------------------
const H = 22, srcCache = {};
export function codePanel(root) {
  let src = null, follow = true, pcLine = -1, hits = [], hit = 0;
  const now = el('p', { class: 'now' }), inner = el('div', { class: 'in' }), paper = el('div', { class: 'paper', tabindex: 0, 'aria-label': 'Listado del programa original' }, inner);
  const sel = el('select', { 'aria-label': 'Módulo', onchange: () => { setFollow(false); go(src.mods[sel.value]); } });
  const q = el('input', { class: 'search', type: 'search', placeholder: 'Buscar etiqueta o texto', 'aria-label': 'Buscar en el código', onkeydown: (e) => { if (e.key === 'Enter') find(); }, oninput: () => { hits = []; } });
  const bF = el('button', { class: 'btn', onclick: () => setFollow(!follow) }), bS = el('button', { class: 'btn', onclick: step }, 'Ejecutar una instrucción');
  const regs = el('div', { class: 'regs' });
  root.append(el('p', { class: 'note' }, 'Código fuente original, sincronizado con la instrucción que se está ejecutando.'), el('div', { class: 'tools', style: 'margin-top:.7rem' }, bF, bS), now, el('div', { class: 'tools' }, sel, q, el('button', { class: 'btn', onclick: find }, 'Buscar')), paper, el('div', { style: 'height:.8rem' }), regs);
  const setFollow = (f) => { follow = f; bF.textContent = f ? 'Dejar de seguir' : 'Seguir la ejecución'; }; setFollow(true);
  const go = (n) => { paper.scrollTop = Math.max(0, n * H - paper.clientHeight / 3); render(); };
  async function step() { const { setSpeed } = await import('../app.js'); setSpeed(0); setFollow(true); const a = app.craft.agc, n = a.instructions; let g = 0; while (a.instructions === n && g++ < 400) a.step(); api.update(true); }
  function find() {
    if (!src || !q.value.trim()) return; setFollow(false);
    if (!hits.length) { const s = q.value.trim().toUpperCase(); const l = src.lines.findIndex((t) => t[1].startsWith(s) && !/[A-Z0-9]/.test(t[1][s.length] || ' ')); hits = []; src.lines.forEach((t, i) => { if (i !== l && t[1].toUpperCase().includes(s)) hits.push(i); }); if (l >= 0) hits.unshift(l); hit = 0; } else hit = (hit + 1) % hits.length;
    now.textContent = hits.length ? `Resultado ${hit + 1} de ${num(hits.length)}. Pulsa Buscar otra vez para el siguiente.` : 'No aparece en este programa.'; if (hits.length) { q.dataset.at = hits[hit]; go(hits[hit]); }
  }
  async function load() {
    const rom = app.rom; if (src?.rom === rom) return; src = null; now.textContent = 'Cargando 60.000 líneas de código…'; inner.replaceChildren();
    try {
      const t = (srcCache[rom] ??= await (await fetch(`data/${rom.replace('nby71', '')}.src.txt`)).text()); if (rom !== app.rom) return;
      const s = { rom, lines: [], at: new Map(), mods: {} };
      for (const l of t.split('\n')) {
        if (l[0] === '@') { s.mods[l.slice(1)] = s.lines.length; s.lines.push([null, l.slice(1).replace(/_/g, ' '), 1]); continue; }
        const i = l.indexOf('\t'), a = l.slice(0, i); if (a) s.at.set(parseInt(a, 16), s.lines.length); s.lines.push([a ? parseInt(a, 16) : null, l.slice(i + 1)]);
      }
      src = s; inner.style.height = s.lines.length * H + 'px'; sel.replaceChildren(...Object.keys(s.mods).map((m) => el('option', { value: m }, m.replace(/_/g, ' ')))); now.textContent = ''; api.update(true);
    } catch { now.textContent = 'No se ha podido cargar el código. Comprueba la conexión y vuelve a abrir esta pestaña.'; }
  }
  const adr = (p) => (p >= 2048 && p < 4096 ? oct(p - 2048 + 0o4000, 4) : `${(p >> 10).toString(8).padStart(2, '0')},${oct((p & 1023) + 0o2000, 4)}`);
  function render() {
    if (!src) return; const a = Math.max(0, Math.floor(paper.scrollTop / H) - 8), b = Math.min(src.lines.length, a + Math.ceil(paper.clientHeight / H) + 18), f = [];
    for (let i = a; i < b; i++) { const [p, t, m] = src.lines[i]; const e = el('div', { class: 'ln' + (m ? ' m' : i === pcLine || (!follow && +q.dataset.at === i) ? ' pc' : (i >> 1) & 1 ? ' g' : ''), style: `top:${i * H}px` }); if (p !== null) e.append(el('em', {}, adr(p))); e.append(t); f.push(e); }
    inner.replaceChildren(...f);
  }
  paper.addEventListener('scroll', render, { passive: true }); paper.addEventListener('pointerdown', () => follow && setFollow(false)); paper.addEventListener('wheel', () => follow && setFollow(false), { passive: true });
  const api = { reset: load, show: load, update(force) {
    const c = app.craft; if (!c) return; const a = c.agc, e = a.erasable, pc = a.loc(e[5] & 0o7777) - 4096;
    regs.replaceChildren(...[['A', oct(e[0], 6)], ['L', oct(e[1])], ['Q', oct(e[2])], ['Z', oct(e[5], 4)], ['Banco fijo', (e[4] >> 10).toString(8)], ['Banco borrable', (e[3] >> 8).toString(8)], ['Interrupción', a.inIsr ? ['', 'T6RUPT', 'T5RUPT', 'T3RUPT', 'T4RUPT', 'KEYRUPT1', 'KEYRUPT2', 'UPRUPT', 'DOWNRUPT', 'RADARUPT', 'RUPT10'][a.rupt[0]] : 'no'], ['Instrucciones', num(a.instructions)]].map(([k, v]) => el('div', {}, k, el('b', {}, v))));
    if (!src) return; const l = src.at.get(pc);
    if (l !== undefined && follow) { pcLine = l; const m = app.map.modules[app.own[pc]]; now.textContent = `Ejecutando ${m?.replace(/_/g, ' ')}`; if (m && sel.value !== m) sel.value = m; const top = l * H; if (force || top < paper.scrollTop + 40 || top > paper.scrollTop + paper.clientHeight - 60) go(l); else render(); }
  } };
  return api;
}

// ---- CPU -------------------------------------------------------------------------------------
const NICE = { '-2': 'Libre (autocomprobación y espera)', '-1': 'Memoria borrable' };
export function cpuPanel(root) {
  const load = el('div', { class: 'gauges' }), io = el('tbody'), jobs = el('div', { class: 'regs' }), tim = el('div', { class: 'regs' }), look = el('b'), addr = el('input', { class: 'search', placeholder: 'Símbolo, por ejemplo TIME1', 'aria-label': 'Símbolo de memoria borrable', value: 'TIME1' });
  root.append(group('En qué gasta el tiempo', el('p', { class: 'note', style: 'margin-bottom:.6rem' }, 'Muestras tomadas durante los últimos segundos, por módulo del programa.'), load),
    group('Executive: trabajos en marcha', jobs), group('Contadores', tim),
    group('Leer memoria', el('div', { class: 'tools' }, addr), el('p', {}, look)),
    group('Canales de entrada y salida', el('table', {}, io)));
  const CH = [[5, 'Propulsores de cabeceo y guiñada'], [6, 'Propulsores de alabeo'], [0o10, 'Relés del DSKY'], [0o11, 'Luces y motor'], [0o12, 'Plataforma y cardanes del motor'], [0o13, 'Radar, telemetría y alarmas'], [0o14, 'Impulsos de CDU, giróscopos y gases'], [0o15, 'Última tecla'], [0o30, 'Discretos de la nave'], [0o31, 'Palancas y modo'], [0o32, 'Propulsores averiados y PRO'], [0o33, 'Radares']];
  return { update() {
    const c = app.craft; if (!c) return; const a = c.agc, e = a.erasable;
    if (app.samples > 60) load.replaceChildren(...[...app.prof].sort((x, y) => y[1] - x[1]).slice(0, 9).map(([m, n]) => { const g = gauge(NICE[m] || app.map.modules[m].replace(/_/g, ' ').replace(/ AND /g, ' & ').toLowerCase().replace(/^./, (x) => x.toUpperCase())); g.set(num(n / app.samples * 100, 1) + ' %', n / app.samples); return g.e; }));
    const pr = app.sym.PRIORITY ?? 0o167, rows = []; for (let i = 0; i < (/^l/.test(app.rom) ? 8 : 7); i++) { const v = e[pr + i * 12]; rows.push([i ? `Core set ${i}` : 'En ejecución', v === 0o77777 || v === undefined ? 'libre' : 'prior. ' + ((v >> 9) & 0o37).toString(8)]); }
    jobs.replaceChildren(...rows.map(([k, v]) => el('div', {}, k, el('b', {}, v))));
    tim.replaceChildren(...['TIME2', 'TIME1', 'TIME3', 'TIME4', 'TIME5', 'TIME6', 'CDUX', 'CDUY', 'CDUZ', 'PIPAX', 'PIPAY', 'PIPAZ'].map((n, i) => el('div', {}, n, el('b', {}, oct(e[0o24 + (i < 6 ? i : i < 9 ? i : i + 2)])))));
    const s = addr.value.trim().toUpperCase(), v = { TIME1: 0o25, TIME2: 0o24 }[s] ?? app.sym[s]; look.textContent = v === undefined ? 'Ese símbolo no existe en la memoria borrable de este programa.' : `E${v >> 8},${oct((v & 255) + 0o1400, 4)}: ${oct(e[v])} ${oct(e[v + 1])} ${oct(e[v + 2])} en octal`;
    io.replaceChildren(...CH.map(([n, t]) => el('tr', {}, el('td', {}, n.toString(8).padStart(2, '0')), el('td', {}, t), el('td', { class: 'n' }, oct(a.io[n])))));
  } };
}

// ---- Telemetría ------------------------------------------------------------------------------
export function telemetryPanel(root) {
  const head = el('p', { class: 'now' }), raw = el('p', { class: 'note', style: 'font-variant-numeric:tabular-nums;word-spacing:.4em' }), body = el('tbody'); let n = -1;
  root.append(el('p', { class: 'note' }, 'Lo que recibía Houston: 100 palabras por segundo que el ordenador elige según la fase del vuelo.'), group('Flujo de palabras', raw), group('Lista descodificada', head, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Variable'), el('th', { class: 'n', style: 'text-align:right' }, 'Valor'), el('th', { style: 'text-align:right' }, 'Octal'))), body)));
  return { reset: () => { n = -1; body.replaceChildren(); }, update(f) {
    const t = app.tm; if (!t) return; raw.textContent = t.recent.slice(-40).map((w) => oct(w)).join(' ');
    const d = t.decode(); if (!d) { head.textContent = t.last ? `Lista ${t.last.id}: formato sin descodificar.` : 'Esperando la palabra de sincronismo…'; return; }
    if (d.n === n && !f) return; n = d.n; head.textContent = `Lista ${d.id}, «${d.title}». Una completa cada dos segundos.`;
    body.replaceChildren(...d.fields.filter((x) => !/^GARBAGE|SPARE/.test(x.name)).map((x) => el('tr', {}, el('td', {}, x.name), el('td', { class: 'n' }, x.value === undefined ? '' : Math.abs(x.value) >= 1000 || x.value === 0 ? num(x.value) : x.value.toLocaleString('es-ES', { maximumSignificantDigits: 5 })), el('td', { class: 'n', style: 'font-weight:400' }, x.raw))));
  } };
}

// ---- Guía ------------------------------------------------------------------------------------
export function guidePanel(root) {
  const d = el('div', { class: 'prose' });
  d.innerHTML = `
<h2>Qué estás viendo</h2>
<p>Un emulador del Apollo Guidance Computer que ejecuta, sin cambiar un bit salvo que tú lo hagas en el laboratorio, los programas que volaron en julio de 1969: Luminary 099 en el módulo lunar y Comanche 055 en el de mando. La nave es un modelo físico: el ordenador lee sus sensores simulados y mueve sus motores. Nada del aterrizaje está grabado.</p>
<h2>Buscar al Columbia</h2><p>Después de abortar o de despegar, el Eagle busca al módulo de mando con el radar de encuentro y los programas originales. Con la tripulación automática lo hace solo; sin ella, el botón de cada paso te dice qué teclear. «Órbita», sobre la imagen, cambia la nave por un mapa: arriba, las dos órbitas con las alturas exageradas; abajo, el Eagle visto desde el Columbia. También funciona durante el descenso, para ver por dónde va Collins.</p><p>El panel del radar imita al de la cabina: NO TRACK está encendida mientras no hay enganche, y la aguja sube cuando el haz encuentra al Columbia. En órbita, Mandos cambia: aparecen el radar (Off, LGC si lo mueve el ordenador, Auto si sigue el eco él solo) y la palanca de traslación. Si apagas la tripulación automática y pulsas «Empezar a frenar», en cuanto tocas la palanca el frenado es tuyo.</p><h2>La wiki y el laboratorio</h2><p>Están en el menú de inicio. La wiki explica qué condiciones miraba el software para alunizar, abortar o volver, y reúne todas sus variables. El laboratorio te deja cambiar esos datos, y hasta las instrucciones, y volar con ellos. Mientras haya algo cambiado verás «Programa modificado» sobre la nave, y esas partidas no cuentan para tus notas.</p><h2>Los demás Apolos</h2><p>En el menú, «Misiones», elige el número de vuelo, del 8 al 17. Cada uno despega con los datos de su propio Saturn V y con el software que llevaba. Los alunizajes del 13 al 17 son una reconstrucción: la memoria del ordenador es la de cada misión, y el descenso empieza a la altura y la velocidad que tuvo cada vuelo; en el 13, a las previstas. El arco desde el encendido lo calcula el propio programa. El relieve de cada lugar es el que han medido las sondas LRO y Kaguya, y el radar del módulo lunar lo nota: Hadley y Taurus-Littrow tienen el detalle más fino. Los Apolos 13 y 14 comparten Fra Mauro. Cada vuelo lleva sus propias voces, aunque menos que el 11.</p><h2>Elegir dónde aterrizar</h2><p>En P64, con el ordenador al mando, salen cuatro flechas sobre la imagen. Cada toque es un golpe de palanca de los de verdad: mueve el punto medio grado adelante o atrás, o dos grados a un lado, y el programa rehace la trayectoria. A 2.000 metros de altura eso son unos 200 metros por toque; más abajo, mucho menos. La marca verde es el punto que tiene ahora el ordenador en la memoria. Si lo mandas a una ladera, aterrizará en la ladera.</p><h2>Pies y metros</h2><p>En Ajustes eliges por separado las unidades de los datos de la nave y las de los ordenadores. En metros, el DSKY y el AGS marcan con una «m» las ventanillas convertidas. También puedes teclear en metros: al pulsar ENTR verás qué cifra le llega al programa original, que sigue trabajando con pies y millas en sus pantallas.</p><p>En 1969 hablaban en pies y pies por segundo, y el DSKY también los usa: un pie son 0,3048 metros. Cada frase con cifras lleva su equivalencia, y debajo, en verde, lo que marca tu nave en el instante en que la dicen. La altura casi coincide, porque la voz se lanza para eso; la velocidad de bajada y el avance son los de tu vuelo, y pueden ser distintos de los de Armstrong. En Datos puedes poner toda la nave en pies y libras.</p><h2>Entrenamiento y desafíos</h2><p>Están en «Misiones», encima de los números de vuelo. Las lecciones van paso a paso y esperan a que hagas cada cosa. Los desafíos tienen nota sobre 10 y se guarda la mejor en este dispositivo. En «Avería sorpresa» el fallo cambia cada vez.</p><h2>El sistema de aborto, AGS</h2><p>El módulo lunar llevaba un segundo ordenador, mucho más pequeño, con sus propios giróscopos y un teclado aparte, el DEDA. Aquí corre su programa original: el Flight Program 6 en los Apolos 11 a 14 y el 8 en los 15 a 17. Del 7, el que llevaron el 13 y el 14, no hay copia. Está en Más, «AGS». Para leer una dirección: <kbd>CLR</kbd>, tres cifras y <kbd>READ OUT</kbd>. Para cambiarla: <kbd>CLR</kbd>, tres cifras, signo, cinco cifras y <kbd>ENTR</kbd>. Mira el teclado cada medio segundo, así que no corras.</p><p>Con GUID CONT en AGS, él mueve los propulsores y corta el motor, pero los gases van a mano y no sabe aterrizar: solo volver a la órbita. Puedes matar el ordenador principal en «¿Y si…?» durante cualquier descenso, o jugar la maniobra «Sin ordenador principal».</p><h2>Reentrada sin ordenador, EMS</h2><p>El módulo de mando no llevaba un segundo ordenador. Llevaba el EMS, un aparato que raya en una cinta las g frente a la velocidad y descuenta las millas, y el SCS, la electrónica que obedece a la palanca. Está en Más, «EMS», durante cualquier reentrada. Las líneas son las de la cinta de la NASA.</p><p>Para bajar solo con eso: SC CONT a SCS, sustentación arriba hasta el pico de g y, en cuanto caigan, media vuelta para no rebotar. Mantén unas 3 g hasta los 26.000 pies por segundo. Después, busca la línea de trazos con las millas que faltan, y cambia de lado cada medio minuto. Fallar por 100 km es normal: en los ensayos de la NASA la media fue de unos 90.</p><h2>Maniobras a mano</h2><p>Nueve momentos que dependieron de unas manos, en «Misiones», junto a los desafíos. En la reentrada, la aguja naranja es el alabeo que pide el programa original; puedes seguirla o llevar la contraria. En el encendido del Apolo 13 el ordenador está apagado de verdad: solo hay mira, reloj y motor. En la persecución, «Copiar la cartilla» pone los números buenos, pero resta un poco de nota. El paseo a pie también sale después de cualquier alunizaje, con el botón «Caminar». Son aproximados el ángulo de entrada del Apolo 13, el tablero del Apolo 12 y el lugar de cada roca.</p><h2>El coche lunar</h2><p>En los Apolos 15, 16 y 17: elige el capítulo del coche, o sal a la superficie después de posarte y pulsa «Conducir». La palanca es como la suya: adelante acelera, atrás frena y a los lados gira. El relieve es el medido desde la órbita; los baches pequeños, las piedras y el gasto de batería son aproximados. El dato «Destino» lleva una flecha con el rumbo.</p><h2>El regreso del Apolo 13</h2><p>Tres capítulos con los números que se leyeron por radio. La explosión sigue la cronología oficial de la NASA: presiones, tensiones y la hora de cada fallo. La caída de presión del tanque 1 y la fuerza del escape son estimaciones, y la frase sobre el gas se dijo trece minutos después del estallido: aquí llega antes. En el encendido, P30 recibe el impulso de Houston y el Luminary 131 lo cumple con las dos naves acopladas. En la reentrada, el Manche 72 parte de la posición real de entrada en la atmósfera.</p><h2>Software de cada vuelo</h2><p> El programa del Apolo 14 no se conserva; vuela el siguiente, con las constantes de 1971.</p><h2>Manejarlo en el teléfono</h2><p>La nave se queda siempre arriba. Abajo eliges qué ver con ella: DSKY, Mandos, Datos o Más; si tocas otra vez el mismo botón, la imagen ocupa casi toda la pantalla. En Datos, toca una casilla para fijarla sobre la nave o quitarla. El asa de la hoja la agranda si tiras hacia arriba y la cierra si tiras hacia abajo. Un dedo sobre la imagen gira la cámara y dos la acercan.</p><p>Para volar tú, apaga «Auto»: cuando toque pilotar, los mandos aparecen solos. Con el teléfono tumbado, la palanca queda bajo un pulgar y los botones bajo el otro, con la nave en medio.</p><div class="install"><h2>Llevarlo en el iPhone como una app</h2>
<p>Abre esta página en Safari, toca Compartir y elige «Añadir a pantalla de inicio». Se abrirá a pantalla completa y funcionará sin conexión.</p></div>
<h2>Cómo hablar con el DSKY</h2>
<p>Se teclea un verbo y un nombre: <kbd>VERB</kbd> <kbd>1</kbd> <kbd>6</kbd> <kbd>NOUN</kbd> <kbd>3</kbd> <kbd>6</kbd> <kbd>ENTR</kbd> significa «vigila el reloj». Los tres registros no llevan coma decimal ni unidades: la tripulación las sabía de memoria. Aquí las tienes debajo de la pantalla.</p>
<p>Si VERB y NOUN parpadean, el ordenador espera respuesta: <kbd>PRO</kbd> para aceptar, <kbd>ENTR</kbd> para repetir o confirmar, <kbd>V34 ENTR</kbd> para terminar. <kbd>KEY REL</kbd> le devuelve la pantalla y <kbd>RSET</kbd> apaga las luces de error. En un teclado físico valen V, N, E, P, R, K, C, los números y los signos.</p>
<h2>El descenso, paso a paso</h2>
<p>P63 frena la nave desde 15 km y 1.700 m/s. El radar de aterrizaje corrige la altitud cuando tecleas V57 ENTR; sin ese paso, el ordenador cree estar unos 700 metros más abajo. A 2.300 metros entra P64, la nave se endereza y el ángulo LPD señala el lugar. P65 baja en vertical. Para volar como Armstrong, pulsa «Tomar el control (P66)» cerca del suelo.</p>
<h2>Los otros dos ordenadores</h2>
<p>La pestaña «Saturn V» sigue al LVDC, el ordenador de IBM que guiaba el cohete: su secuencia de órdenes, su guiado y las órdenes que Houston podía mandarle. «Programas» reúne todo lo que el ordenador del Columbia sabía hacer, también lo que nadie llegó a pedirle. Pulsa «Ver» y la tripulación lo abre y explica cada pantalla.</p>
<p>En los programas de estrellas puedes apagar la tripulación automática, mover el sextante con la palanca y pulsar MARK tú.</p>
<h2>Volar a mano</h2>
<p>A mano, la cámara se pone detrás: palanca arriba es adelante. El círculo del suelo marca dónde vas a tocar si no cambias nada. En verde, la deriva cabe en el tren de aterrizaje. «Bajada pedida» es la velocidad que has encargado al ordenador, y mantener pulsado «Frenar» repite el toque. Con Auto, la tripulación se posa sola. Después, «Salir a la superficie» os deja dar un paseo. Tus mejores notas se guardan en este dispositivo.</p>
<p>En P66, inclina la nave con la palanca para moverte de lado y vuelve a enderezarla para dejar de acelerar: en la Luna nada te frena. «Bajar más» y «Frenar» cambian la velocidad de caída un pie por segundo cada vez. El tren aguanta 3 m/s de caída y 1,2 de lado. Por encima de 7, la nave no sobrevive.</p>
<p>El suelo también cuenta: un cráter o una roca rompen la nave. El círculo dice qué hay donde vas a tocar, y la marca azul señala un claro. «Quitar deriva» la deja quieta. En Ajustes puedes poner la palanca asistida, que elige el rumbo en vez de girar la nave.</p><p>Frena primero el movimiento lateral y baja después: tienes combustible para unos dos minutos y medio.</p>
<p>Arrastra la vista para girar la cámara y pellizca para acercarte. El botón −30 s te devuelve atrás en el tiempo.</p>
<h2>Las alarmas 1201 y 1202</h2>
<p>Con el radar de encuentro mal configurado, sus acopladores pedían 12.800 incrementos de contador por segundo. Cada uno roba un ciclo de memoria: el 15 % del ordenador. Al añadir V16 N68, el Executive se queda sin sitio para trabajos nuevos, da la alarma, borra lo prescindible y retoma la guía donde estaba. En esta simulación ocurre por la misma causa, sin guion.</p>
<h2>La máquina</h2>
<p>2.048 palabras de memoria de ferrita borrable y 36.864 de memoria fija, cosida a mano. Palabras de 15 bits en complemento a uno. Un ciclo de memoria cada 11,72 microsegundos y unas 40.000 sumas por segundo.</p>
<h2>Juego de instrucciones</h2>`;
  const t = el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Instrucción'), el('th', {}, 'Qué hace'), el('th', {}, 'Ciclos'))), el('tbody', {}, ...INSTRUCTIONS.map(([a, b, c, x]) => el('tr', {}, el('td', { style: 'white-space:nowrap;font-weight:500' }, a + (x ? ' *' : '')), el('td', {}, b), el('td', { class: 'n' }, String(c))))));
  const e = el('div', { class: 'prose' });
  e.innerHTML = `<p class="note">Las marcadas con * necesitan EXTEND delante.</p>
<h2>Qué está simplificado</h2>
<p>La Luna solo tiene relieve en los siete lugares de alunizaje. El programa del Saturn que voló en 1969 no se conserva: el que corre aquí es una reconstrucción. En el viaje de vuelta solo cuenta la gravedad de la Tierra. El motor del Eagle empuja sin desalineación y el combustible no chapotea. Los daños de un choque son una estimación sencilla, no un cálculo estructural. El Columbia tiene órbita, plataforma y propulsores, pero no óptica.</p>
<h2>Créditos</h2>
<p>Software de vuelo del MIT Instrumentation Laboratory, cuyo equipo de programación dirigía Margaret Hamilton, transcrito y ensamblado por <a href="https://www.ibiblio.org/apollo/" rel="noopener">Virtual AGC</a>. La memoria borrable inicial y la orientación de la nave proceden de los escenarios de <a href="https://github.com/orbiternassp/NASSP" rel="noopener">NASSP</a>, igual que la reconstrucción de las ecuaciones del LVDC y los datos de AS-506. Gráficos 3D con <a href="https://threejs.org" rel="noopener">three.js</a>. El simulador es código abierto, de <a href="https://github.com/wencescarlos/apollo-11-agc" rel="noopener">wencescarlos en GitHub</a>, con licencia GPL-2.0 o posterior.</p>`;
  root.append(d, el('div', { class: 'scroll' }, t), e);
  return {};
}
