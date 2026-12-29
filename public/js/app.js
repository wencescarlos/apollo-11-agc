import { SCENARIOS, load, rewind } from './sim/scenarios.js';
import { Dsky, KEYS } from './agc/dsky.js';
import { Downlink } from './agc/telemetry.js';
import { Crew } from './sim/crew.js';
import { View, drawBall } from './ui/view.js';
import { Sound } from './ui/sound.js';
import { len, dot, unit, sub, mulS } from './sim/math.js';
import { NOUNS, PROGRAM_NAMES, ALARMS } from './ui/reference.js';
import { whatPanel } from './ui/whatif.js';
import { flightPanel, commandsPanel, codePanel, cpuPanel, telemetryPanel, guidePanel, makeStick, rod } from './ui/panels.js';

export const $ = (s, r = document) => r.querySelector(s);
export const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === 'class' ? (e.className = v) : k.startsWith('on') ? e.addEventListener(k.slice(2), v) : v === true ? e.setAttribute(k, '') : v !== false && v != null && e.setAttribute(k, v);
  e.append(...kids.filter((k) => k != null)); return e;
};
export const num = (v, d = 0) => (Number.isFinite(v) ? v.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');

export const app = { craft: null, dsky: null, crew: null, id: null, speed: 1, auto: true, trail: [], prof: new Map(), samples: 0, profTime: 0 };
let view = new View($('#view'));
// La escena 3D se carga aparte; si el dispositivo no tiene WebGL, queda la vista sencilla
import('./ui/view3d.js').then(({ View3D }) => { const v = new View3D($('#gl'), $('#view')); v.mode = view.mode; view = app.view = v; }).catch((e) => { console.warn('Vista 3D no disponible:', e.message); $('#gl').remove(); });
const sound = new Sound();

// ---- DSKY ------------------------------------------------------------------------------------
const LAMPS = [['uplink', 'UPLINK ACTY'], ['temp', 'TEMP', 1], ['noAtt', 'NO ATT'], ['gimbal', 'GIMBAL LOCK', 1], ['stby', 'STBY'], ['progAlarm', 'PROG', 1], ['keyRel', 'KEY REL'], ['restart', 'RESTART', 1],
  ['oprErr', 'OPR ERR'], ['tracker', 'TRACKER', 1], [null, ''], ['alt', 'ALT', 1], [null, ''], ['vel', 'VEL', 1]];
const lampEls = LAMPS.map(([k, t, y]) => el('div', { class: 'lamp' + (y ? ' y' : '') }, t));
$('#lamps').append(...lampEls);
// Siete segmentos con la inclinación y los cortes del panel electroluminiscente
const SEG = { a: 'M5 0H27L22.5 4.6H8.8Z', b: 'M28 1.2L25.8 23.6 21.6 20.2 23.3 5.6Z', c: 'M25.5 26.4L23.3 48.8 19.3 44.2 21.1 29.4Z', d: 'M-.4 50H21.6L18 45.4H4.7Z', e: 'M1.4 26.4L-.8 48.8 3.7 44.2 5.3 29.4Z', f: 'M3.9 1.2L1.7 23.6 5.8 20.2 7.7 5.6Z', g: 'M2.6 25L6.2 22.7H21.4L24.6 25 21 27.3H5.8Z' };
const MAP = { ' ': '', 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
const NS = 'http://www.w3.org/2000/svg';
function digits(n, signed) {
  const svg = document.createElementNS(NS, 'svg'), w = signed ? 30 : 0, cells = [];
  svg.setAttribute('viewBox', `-2 -1 ${w + n * 36 - 4} 52`); svg.setAttribute('aria-hidden', 'true');
  const path = (d, x) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', 's'); if (x) p.setAttribute('transform', `translate(${x})`); svg.append(p); return p; };
  let sg;
  if (signed) sg = { h: path('M2 22.7H21V27.3H2Z'), v: [path('M9.6 12.5H14.2V21.4H9.6Z'), path('M9.6 28.6H14.2V37.5H9.6Z')] };
  for (let i = 0; i < n; i++) { const c = {}; for (const k in SEG) c[k] = path(SEG[k], w + i * 36); cells.push(c); }
  let old = null;
  return { svg, set(t) {
    if (t === old) return false; old = t; let s = t;
    if (signed) { const q = t[0]; sg.h.classList.toggle('on', q !== ' '); sg.v.forEach((v) => v.classList.toggle('on', q === '+')); s = t.slice(1); }
    cells.forEach((c, i) => { const m = MAP[s[i]] ?? ''; for (const k in c) c[k].classList.toggle('on', m.includes(k)); });
    return true;
  } };
}
const D = { prog: digits(2), verb: digits(2), noun: digits(2), r1: digits(5, 1), r2: digits(5, 1), r3: digits(5, 1) };
const comp = el('div', { class: 'comp' }, 'COMP ACTY');
const two = (c, d) => el('div', { class: 'two' }, el('div', { class: 'cap' }, c), d.svg);
$('#el').append(comp, two('PROG', D.prog), two('VERB', D.verb), two('NOUN', D.noun), ...['r1', 'r2', 'r3'].map((r) => el('div', { class: 'reg' }, D[r].svg)));

const keyEls = {};
const key = (k, label, cls, name) => (keyEls[k] = el('button', { class: cls || '', 'aria-label': name || label, onpointerdown: (e) => { e.preventDefault(); press(k); }, onclick: (e) => { if (e.detail === 0) press(k); } }, label));
$('#keys').append(...[
  [['V', 'VERB', 't off', 'Verbo'], ['+', '+', '', 'Más'], ['7', '7'], ['8', '8'], ['9', '9'], ['C', 'CLR', 't', 'Borrar'], ['E', 'ENTR', 't off', 'Entrar']],
  [['N', 'NOUN', 't off', 'Nombre'], ['-', '−', '', 'Menos'], ['4', '4'], ['5', '5'], ['6', '6'], ['P', 'PRO', 't', 'Proceder'], ['R', 'RSET', 't off', 'Reiniciar']],
  [null, ['0', '0'], ['1', '1'], ['2', '2'], ['3', '3'], ['K', 'KEY REL', 't', 'Liberar teclado'], null],
].flat().map((k) => (k ? key(...k) : el('span'))));

const queue = []; let qWait = 0;
export function press(k) {
  if (!app.craft) return;
  const b = keyEls[k]; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 130); navigator.vibrate?.(8); sound.key();
  if (k === 'P') { app.craft.agc.pro(true); app.craft.proUntil = app.craft.t + 0.2; } else app.craft.agc.key(KEYS[k]);
}
export function type(s) { if (!app.speed) setSpeed(1); queue.push(...s); if (innerWidth < 760) $('.dsky').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || $('#missions').open) return;
  const k = e.key === 'Enter' ? (e.target.closest?.('button') ? null : 'E') : { p: 'P', r: 'R', k: 'K', c: 'C', v: 'V', n: 'N', e: 'E', Backspace: 'C', '−': '-' }[e.key.length === 1 ? e.key.toLowerCase() : e.key] ?? (/^[0-9+-]$/.test(e.key) ? e.key : null);
  if (k) { e.preventDefault(); if (!e.repeat) press(k); }
});

// ---- Paneles ---------------------------------------------------------------------------------
const panels = { flight: flightPanel, what: whatPanel, cmds: commandsPanel, code: codePanel, cpu: cpuPanel, tm: telemetryPanel, guide: guidePanel };
const live = {}; app.tab = 'flight';
function showTab(t) {
  app.tab = t;
  for (const b of $('#tabs').children) { const on = b.dataset.t === t; b.setAttribute('aria-selected', on); $('#p-' + b.dataset.t).hidden = !on; if (on) { const n = $('#tabs'); n.scrollLeft = b.offsetLeft - n.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2; } }
  live[t] ??= panels[t]($('#p-' + t)); live[t].show?.(); live[t].update?.(true);
}
$('#tabs').addEventListener('click', (e) => e.target.dataset.t && showTab(e.target.dataset.t));

// ---- Tiempo, vista, tripulación ---------------------------------------------------------------
$('#back').onclick = () => back();
export function setSpeed(s) { app.speed = s; for (const b of $('#speed').children) if (b.dataset.s) b.setAttribute('aria-pressed', +b.dataset.s === s); }
$('#speed').addEventListener('click', (e) => e.target.dataset.s && setSpeed(+e.target.dataset.s));
const CAM = { auto: ['outside', 'Vista: exterior'], outside: ['window', 'Vista: ventanilla'], window: ['ground', 'Vista: desde el suelo'], ground: ['auto', 'Vista: automática'] };
$('#cam').onclick = () => { const [m, t] = CAM[view.mode]; view.mode = m; $('#cam').textContent = t; };
const sndText = () => { $('#snd').textContent = sound.on ? 'Sonido: sí' : 'Sonido: no'; $('#snd').setAttribute('aria-pressed', sound.on); };
$('#snd').onclick = () => { sound.toggle(); sndText(); }; sndText();
$('#auto').onchange = (e) => { app.auto = e.target.checked; app.keepManual = !app.auto; };
// Mandos bajo la imagen cuando vuelas tú
$('#hand').append(makeStick(false), el('div', { class: 'rods' }, el('button', { class: 'btn', onclick: () => rod(1) }, 'Frenar'), el('button', { class: 'btn', onclick: () => rod(-1) }, 'Bajar más')),
  el('div', { class: 'rods' }, el('button', { class: 'btn', onclick: () => { app.craft.stopped = true; app.craft.arm(false); } }, 'Parar motor'), el('button', { class: 'btn ab', onclick: () => { const c = app.craft; if (!c.landed && !c.staged) { c.abortStage(); banner('ABORT STAGE', true); } } }, 'ABORT STAGE')));
let suggested = null;
$('#do').onclick = () => { if (!suggested || !app.crew) return; if (!app.speed) setSpeed(1); app.crew.perform(suggested); suggested = null; };

const banner = (t, bad) => { const b = $('#banner'); b.textContent = t; b.classList.toggle('bad', !!bad); b.hidden = false; clearTimeout(banner.t); banner.t = setTimeout(() => (b.hidden = true), 7000); };
export { banner };

// ---- Misiones --------------------------------------------------------------------------------
const item = ([id, s]) => el('button', { class: 'mi', type: 'button', onclick: () => { $('#missions').close(); scrollTo(0, 0); start(id); } }, el('strong', {}, s.title), el('small', {}, s.when), el('span', {}, s.text));
const all = Object.entries(SCENARIOS); $('#mlist').append(el('h3', {}, 'Como en 1969'), ...all.filter(([k]) => !/^(x|bench)/.test(k)).map(item), el('h3', {}, 'Lo que nunca ocurrió'), ...all.filter(([k]) => k[0] === 'x').map(item), el('h3', {}, 'Banco de pruebas'), ...all.filter(([k]) => k.startsWith('bench')).map(item));
$('#pick').onclick = () => $('#missions').showModal();
/** Conecta una nave (nueva o recuperada) con el DSKY, la telemetría y el perfilador. */
function attach(craft) {
  const { sym, map } = app;
  Object.assign(app, { craft, dsky: new Dsky(craft.agc), crew: craft.stage ? new Crew(craft, null) : null, samples: 0, prof: new Map(), lastAct: null });
  if (app.crew) app.crew.dsky = app.dsky;
  craft.onTelemetry = (c, v) => app.tm.push(c, v);
  const lab = app.labels, own = app.own, self = map.modules.indexOf('AGC_BLOCK_TWO_SELF_CHECK');
  craft.agc.onSample = (pc) => {
    const p = craft.agc.loc(pc) - 4096; let m = p < 0 ? -1 : own[p];
    if (m === self || (p >= lab.DUMMYJOB && p < lab.NUDIRECT)) m = -2;
    app.prof.set(m, (app.prof.get(m) || 0) + 1); app.samples++;
  };
  craft.agc.onRestart = (why) => { if (why !== 'standby') banner('El ordenador se ha rearrancado solo y continúa.'); };
  app.fail = craft.agc.erasable[sym.FAILREG];
  queue.length = 0; view.reset?.(); suggested = null; stepText = null; $('#result').hidden = true;
}
// Puntos de retorno: uno cada 10 segundos de vuelo
const points = [];
function keepPoint() {
  const c = app.craft; if (!c.stage || c.landed || (points.length && c.t - points.at(-1).t < 10)) return;
  const { done, n68, n68T, alarmT } = app.crew; points.push({ t: c.t, snap: c.save(), crew: { done: { ...done }, n68, n68T, alarmT }, said: { ...app.said } }); if (points.length > 90) points.shift();
}
export async function back(seconds = 30) {
  if (!points.length || !app.craft.stage) return;
  const end = app.craft.touchdown?.t ?? app.craft.t; while (points.length > 1 && points.at(-1).t > end - seconds) points.pop();
  const p = points.at(-1), craft = await rewind(app.id, p.snap); attach(craft); Object.assign(app.crew, JSON.parse(JSON.stringify(p.crew))); app.said = { ...p.said };
  app.trail = app.trail.filter((x) => x[0] <= p.t); for (const k in live) live[k].reset?.(); showTab(app.tab); setSpeed(1); banner(`De vuelta a ${num(Math.round(end - p.t))} segundos antes.`);
}
const json = async (u) => (await fetch(u)).json();
export async function start(id) {
  $('#mission').textContent = 'Cargando…';
  try {
    const rom = SCENARIOS[id].rom;
    const [craft, sym, map, tm] = await Promise.all([load(id), json(`data/${rom}.sym.json`), json(`data/${rom}.map.json`), json(`data/${rom}.tm.json`)]);
    const own = new Int16Array(40 * 1024).fill(-1); // dirección -> módulo
    map.runs.forEach(([a, m], i) => own.fill(m, a, map.runs[i + 1]?.[0] ?? own.length));
    Object.assign(app, { id, rom, sym, map, own, labels: Object.fromEntries(map.labels.map(([a, n]) => [n, a])), tm: new Downlink(tm), trail: [], said: {} });
    points.length = 0; attach(craft); $('#back').hidden = !craft.stage;
    if (SCENARIOS[id].manual) { app.auto = false; $('#auto').checked = false; } else if (!app.keepManual) { app.auto = true; $('#auto').checked = true; }
    $('#mission').textContent = SCENARIOS[id].title; $('#banner').hidden = true;
    $('.crewrow').hidden = !app.crew; $('#cam').hidden = !!craft.bench || id === 'csm';
    history.replaceState(null, '', '#' + id);
    for (const k in live) { live[k].reset?.(); }
    showTab(app.tab); setSpeed(1);
  } catch (e) { $('#mission').textContent = e.message; $('#step').textContent = 'No se ha podido cargar la misión. Comprueba la conexión y elige una misión otra vez.'; }
}

// ---- Bucle -----------------------------------------------------------------------------------
const hms = (t) => `${String(Math.floor(t / 3600)).padStart(3, '0')}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(Math.floor(t) % 60).padStart(2, '0')}`;
export const agcTime = (agc) => ((agc.erasable[0o24] & 0o37777) * 16384 + (agc.erasable[0o25] & 0o37777)) / 100;
let last = 0, frame = 0, stepText = null, slow = 0;
function crewStep(dt) {
  const { crew, craft } = app;
  if (queue.length && (qWait -= dt) <= 0) { press(queue.shift()); qWait = 0.3; }
  if (!crew) return;
  if (app.auto && !queue.length) { const a = crew.tick(dt); if (a) { app.lastAct = { ...a, t: craft.t }; if (a.keys) [...a.keys].forEach((k, i) => setTimeout(() => { sound.key(); keyEls[k].classList.add('hit'); setTimeout(() => keyEls[k].classList.remove('hit'), 130); }, i * 350 / Math.max(1, app.speed))); } }
  else if (crew.queue.length) { crew.wait -= dt; if (crew.wait <= 0) { crew.type(crew.queue.shift()); crew.wait = 0.35; } }
}
function tick(now) {
  requestAnimationFrame(tick);
  const gap = now - last, real = Math.min(0.1, gap / 1000); last = now;
  const { craft } = app; if (!craft) return;
  if (app.speed) {
    let left = real * app.speed; const t0 = performance.now();
    while (left > 0.001 && performance.now() - t0 < 26) { const d = Math.min(0.05, left); craft.advance(d); if (!craft.destroyed) { crewStep(d); keepPoint(); } left -= d; }
  }
  frame++;
  sound.update(craft, !app.speed);
  drawDsky();
  const d = app.dsky.read(); view.prog = d.prog;
  view.lpd = d.prog === '64' && d.nounRaw === '64' && /^\d\d$/.test(d.r1.slice(4)) ? +d.r1.slice(4) : null;
  // a 60 imágenes por segundo si el dispositivo puede; si no, menos resolución y la mitad de imágenes
  slow += ((gap > 24 ? 1 : 0) - slow) * 0.02;
  if (view.pr > 1 && slow > 0.6 && app.speed < 16) { view.pr = Math.max(1, view.pr - 0.5); slow = 0; }
  if (slow < 0.5 || frame % 2 === 0 || app.speed === 0) { view.draw(craft); craft.fired = 0; }
  if (frame % 6 === 0) { status(d); events(d); }
  if (frame % (app.tab === 'flight' ? 3 : 12) === 0) live[app.tab]?.update?.();
}
const OFF = { prog: '  ', verb: '  ', noun: '  ', r1: '      ', r2: '      ', r3: '      ' }; // sin corriente
function drawDsky() {
  const d = app.craft.destroyed ? OFF : app.dsky.read();
  LAMPS.forEach(([k], i) => k && lampEls[i].classList.toggle('on', !!d[k]));
  comp.classList.toggle('on', !!d.comp);
  let moved = false; for (const k in D) moved = D[k].set(d[k]) || moved;
  if (moved) sound.relay();
}
export function flightData(c) {
  const up = unit(c.r), gv = c.groundVelocity(), vv = dot(gv, up);
  return { alt: c.altitude(), vv, vh: len(sub(gv, mulS(up, vv))) };
}
function status(d) {
  const { craft, crew, rom } = app, L = rom === 'luminary099' ? 'L' : 'C';
  $('#get').textContent = hms(agcTime(craft.agc));
  if (craft.bench) $('#read').replaceChildren();
  else {
    const f = flightData(craft), h = Math.max(0, f.alt);
    const rows = [['Altitud', h > 9999 ? num(h / 1000, 1) + ' km' : num(h) + ' m'], ['Horizontal', num(f.vh, f.vh < 20 ? 1 : 0) + ' m/s'], ['Vertical', num(f.vv, 1) + ' m/s']];
    if (craft.stage) rows.push(['Combustible', num(craft.staged ? craft.mass.ascProp : craft.mass.descProp) + ' kg']);
    $('#read').innerHTML = rows.map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('');
    if (frame % 30 === 0 && (!craft.landed || !app.trail.length)) app.trail.push([craft.t, f.alt, f.vh]);
  }
  $('#hand').hidden = app.auto || !craft.stage || craft.scenario !== 'descent' || craft.landed || craft.staged || !['64', '65', '66', '67'].includes(d.prog);
  const noun = NOUNS.find((n) => n[0] === d.nounRaw && (!n[3] || n[3] === L));
  const pn = PROGRAM_NAMES(rom)[d.prog];
  let m = pn ? `P${d.prog}: ${pn}.` : '';
  if (d.nounRaw === '09' && /\d{5}/.test(d.r1)) { const c = d.r1.trim().slice(-4); m += ` Alarma ${c}: ${ALARMS[c] || (c === '0000' ? 'ninguna' : 'consulta la lista de alarmas')}.`; } else if (noun && d.verbRaw !== '88') m += ` N${d.nounRaw}: ${noun[1]}.`;
  if (craft.destroyed) m = 'Sin alimentación.';
  if ($('#meaning').textContent !== m) $('#meaning').textContent = m;
  // consejo de la tripulación
  let t = '', act = null;
  if (crew) {
    act = crew.queue.length || queue.length ? null : crew.next();
    if (app.auto) t = app.lastAct && craft.t - app.lastAct.t < 9 ? app.lastAct.text : act ? act.text : idle(d, craft);
    else t = act ? act.text : idle(d, craft);
  } else t = craft.bench ? 'Banco de pruebas. Prueba V35 ENTR para encender todas las lámparas, o V16 N36 ENTR para ver el reloj.' : 'Collins espera en órbita. Prueba V37 E 00 E y después V16 N20 ENTR, o mueve la nave con la palanca.';
  if (t !== stepText) { $('#step').textContent = t; stepText = t; }
  suggested = act; const b = $('#do'); b.hidden = app.auto || !act || (!act.keys && !act.do);
  if (!b.hidden) { const k = act.keys ? 'Teclear ' + pretty(act.keys) : { stageabort: 'ABORT STAGE', auto: 'Poner AUTO', arm: 'Armar motor', stop: 'Apagar motor', stage: 'Separar etapa' }[act.do]; if (b.textContent !== k) b.textContent = k; }
}
export const pretty = (s) => s.replace(/[A-Z]\d*/g, (w) => ({ E: ' ENTR ', P: 'PRO ', R: 'RSET ', K: 'KEY REL ', C: 'CLR ' }[w[0]] ?? w[0]) + w.slice(1) + ' ').replace(/\s+/g, ' ').trim();
function idle(d, c) {
  if (c.destroyed) return 'Señal perdida. Retrocede 30 segundos y prueba otra cosa.';
  if (c.staged && c.abort) return c.orbit ? 'El Eagle ha vuelto a la órbita. Collins puede ir a buscarlo.' : 'P71: el programa de aborto lleva la etapa de ascenso de vuelta a la órbita.';
  if (d.prog === '70') return 'P70: aborto con el motor de descenso a pleno gas. Si se agota, ABORT STAGE.';
  if (c.landed && c.touchdown) return c.touchdown.ok ? 'El Eagle está en la superficie.' : 'La nave está dañada, pero el ordenador sigue en marcha.';
  if (c.scenario === 'ascent') return c.landed ? 'Cuenta atrás para el despegue. El ordenador encenderá el motor a la hora fijada.' : c.thrust ? 'P12 guía el ascenso. La nave se inclina para ganar velocidad horizontal.' : 'Motor apagado. La etapa de ascenso está en órbita.';
  return { 63: c.thrust > 5000 ? 'P63: el motor frena la nave. El ordenador decide el empuje y la actitud cada dos segundos.' : 'P63: cuenta atrás para el encendido. El ordenador apagará la pantalla unos segundos antes.',
    64: 'P64: la nave se endereza y la tripulación ve el lugar. El ángulo LPD señala en la ventanilla dónde vais a caer.', 65: 'P65: descenso vertical automático, a tres pies por segundo.',
    66: 'P66: tú mandas en la actitud con la palanca y en la bajada con el interruptor ROD.' }[d.prog] || '';
}
function events(d) {
  const { craft: c, said, sym } = app;
  const once = (k, t, bad) => { if (!said[k]) { said[k] = 1; banner(t, bad); sound.quindar(); } };
  if (c.stage) {
    if (c.thrust > 1000 && !c.landed) once('ign', c.staged ? 'Despegue desde la Base Tranquilidad' : 'Encendido del motor de descenso');
    if (c.contact && !c.staged && c.scenario !== 'ascent' && !c.landed) once('contact', 'Luz de contacto');
    if (c.news) { banner(c.news, true); sound.alarm(); c.news = null; }
    if (c.sep) once('sep' + c.sep, 'Etapa de descenso separada. Motor de ascenso.');
    if (c.destroyed && !said.boom) { said.boom = 1; sound.crash(); setSpeed(1); }
    if (c.touchdown && c.landed && !c.destroyed && !said.thud) { said.thud = 1; sound.thud(); if (app.speed > 1) setSpeed(1); }
    if (c.touchdown && c.landed && c.t > c.touchdown.t + (c.destroyed ? 4 : 5)) result(c);
    if (c.sep && !c.landed && c.thrust === 0 && c.altitude() > 15000 && c.t > c.sep + 60) { c.orbit = true; if (!said.saved) { said.saved = 1; result(c); } }
    if (c.scenario === 'ascent' && !c.landed && c.liftoff && c.thrust === 0 && c.t > c.liftoff + 60) { c.orbit = true; once('orb', 'En órbita lunar, camino del Columbia'); }
    for (const p of ['64', '65', '66']) if (d.prog === p && !c.landed) once('p' + p, { 64: 'P64: lugar de alunizaje a la vista', 65: 'P65: descenso vertical', 66: 'P66: mando semimanual' }[p]);
    const f = c.agc.erasable[sym.FAILREG]; if (f !== app.fail) { app.fail = f; const k = (f & 0o3777).toString(8).padStart(4, '0'); if (f) sound.alarm(); if (f) banner(`Alarma de programa ${k}. ${ALARMS[k] || ''}`, true); }
  }
}
function result(c) {
  if (app.said.card) return; app.said.card = 1;
  const T = c.touchdown, r = $('#result'), sp = (v) => num(Math.abs(v), 1) + ' m/s';
  let h, p, bad = false;
  if (c.orbit) { h = 'De vuelta en órbita'; p = `El Eagle se ha salvado a ${num(c.altitude() / 1000, 1)} km de altura, con un programa de aborto que nunca se usó en una misión.`; }
  else if (c.destroyed) { bad = true; h = 'Nave destruida'; p = `Impacto a ${sp(T.vs)} de caída y ${sp(T.hs)} de lado, con ${num(T.tilt)}° de inclinación. El ordenador se ha quedado sin corriente.`; }
  else if (c.damaged) { bad = true; h = 'Aterrizaje duro'; p = `${sp(T.vs)} de caída, ${sp(T.hs)} de lado y ${num(T.tilt)}° de inclinación. El tren ha cedido, pero estáis vivos y el ordenador funciona.`; }
  else { const n = Math.max(1, 10 - Math.max(0, -T.vs - 0.9) * 2.2 - T.hs * 2.5 - T.tilt * 0.12); h = `Alunizaje: ${num(n, 1)} sobre 10`; p = `${sp(T.vs)} de caída, ${sp(T.hs)} de lado y ${num(T.tilt, 1)}° de inclinación. Quedan ${num(T.prop)} kg de combustible. Armstrong tocó con unos 350.`; }
  const go = (t, f) => el('button', { class: 'btn small', onclick: () => { r.hidden = true; f(); } }, t);
  $('#banner').hidden = true; r.classList.toggle('bad', bad); r.replaceChildren(el('h2', { id: 'rt' }, h), el('p', {}, p), el('div', {}, ...(c.orbit ? [] : [go('Retroceder 30 s', () => back())]), go('Repetir', () => start(app.id)), go('Otra misión', () => $('#missions').showModal()), go('Cerrar', () => {}))); r.hidden = false;
}
setInterval(() => { app.prof = new Map(); app.samples = 0; }, 6000);
requestAnimationFrame((t) => { last = t; tick(t); });
start(SCENARIOS[location.hash.slice(1)] ? location.hash.slice(1) : 'pdi');
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__app = app; app.press = press; app.type = type; app.start = start; app.setSpeed = setSpeed; app.view = view; app.back = back; app.sound = sound;
