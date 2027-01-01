import { running } from './sim/emp.js';
import { seismogram } from './ui/seismo.js';
import { SCENARIOS, VOYAGE, FLIGHTS, rename, listing, load, rewind } from './sim/scenarios.js';
import { Dsky, KEYS } from './agc/dsky.js';
import { Downlink } from './agc/telemetry.js';
import { Crew } from './sim/crew.js';
import { RadarPanel } from './ui/rrpanel.js';
import { OrbitMap, partner, beacon } from './ui/orbit.js';
import { STAGES } from './sim/encounter.js';
import { FlightCrew } from './sim/flightcrew.js';
import { R_EARTH } from './sim/earth.js';
import { View, drawBall } from './ui/view.js';
import { Sound } from './ui/sound.js';
import { Voices } from './ui/voices.js';
import { voicesPanel } from './ui/voicespanel.js';
import { len, dot, unit, sub, mulS } from './sim/math.js';
import { NOUNS, PROGRAM_NAMES, ALARMS } from './ui/reference.js';
import { whatPanel } from './ui/whatif.js';
import { saturnPanel } from './ui/saturn.js';
import { programsPanel } from './ui/programs.js';
import { phone, isPhone } from './ui/phone.js';
import { Goals } from './ui/goals.js';
import { rescue, tell } from './sim/rescue.js';
import { local, Acts, walk } from './ui/acts.js';
import { agsPanel } from './ui/ags.js';
import { Crisis } from './ui/crisis.js';
import { Listen } from './ui/listen.js';
import { emsPanel } from './ui/ems.js';
import { prefs, apply as applyPrefs, buzz } from './ui/settings.js';
import { Metric, readout, typesOf, say } from './ui/units.js';
import { makeHome } from './ui/home.js';
import { LAB } from './sim/lab.js';
import { drawTelescope } from './ui/telescope.js';
import { flightPanel, commandsPanel, codePanel, cpuPanel, telemetryPanel, guidePanel, makeStick, makeThc, makeEye, rod } from './ui/panels.js';

export const $ = (s, r = document) => r.querySelector(s);
export const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === 'class' ? (e.className = v) : k.startsWith('on') ? e.addEventListener(k.slice(2), v) : v === true ? e.setAttribute(k, '') : v !== false && v != null && e.setAttribute(k, v);
  e.append(...kids.filter((k) => k != null)); return e;
};
export const num = (v, d = 0) => (Number.isFinite(v) ? (Math.abs(v) < 0.5 / 10 ** d ? 0 : v).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');

export const app = { craft: null, dsky: null, crew: null, id: null, speed: 1, auto: true, trail: [], prof: new Map(), samples: 0, profTime: 0 };
let view = new View($('#view'));
// La escena 3D se carga aparte; si el dispositivo no tiene WebGL, queda la vista sencilla
import('./ui/view3d.js').then(({ View3D }) => { const v = new View3D($('#gl'), $('#view')); v.mode = view.mode; v.az = view.az ?? v.az; v.el = view.el ?? v.el; view = app.view = v; applyPrefs(); wake(); }).catch((e) => { console.warn('Vista 3D no disponible:', e.message); $('#gl').remove(); });
const sound = new Sound();
// Rótulo de quien habla: la frase original y su traducción, por partes si la conversación es larga
// En frases cortas, si la traducción tiene las mismas: así el rótulo no tapa la nave
const short = ([a, b]) => { const cut = (s) => s.split(/(?<=[.?!…]) +/), A = cut(a), B = cut(b); if (A.length !== B.length) return [[a, b]]; const out = []; A.forEach((x, i) => { const l = out.at(-1); if (l && l[0].length + x.length < 58 && l[1].length + B[i].length < 64) { l[0] += ' ' + x; l[1] += ' ' + B[i]; } else out.push([x, B[i]]); }); return out; };
let capT = []; const caption = (v, said) => {
  capT.forEach(clearTimeout); capT = []; app.saying = v && said && app.craft?.stage ? { what: said[1], till: performance.now() + said[0] * 1000, e: el('em') } : null; compare(); const b = $('#vox'); if (!v || !prefs.subs) { b.hidden = true; return; } b.classList.toggle('fic', v[2] === 'f'); const en = v[4].split(' — '), es = v[5] ? v[5].split(' — ') : en.map(() => ''), pair = en.length === es.length, parts = (pair ? en.map((x, i) => [x, es[i]]) : [[v[4], v[5]]]).flatMap(short), tot = parts.reduce((n, x) => n + x[0].length + 8, 0); let at = 0;
  parts.forEach((x, i) => { const show = () => { b.replaceChildren(el('small', {}, v[7]?.[i] || v[3]), el('strong', { lang: x[1] ? 'en' : 'es' }, x[0]), x[1] ? el('span', {}, x[1]) : '', ...(app.saying ? [app.saying.e] : [])); b.hidden = false; }; if (i) capT.push(setTimeout(show, at)); else show(); at += (x[0].length + 8) / tot * v[1] * 1000; });
};
/** Debajo del rótulo, lo mismo en tu nave: se mueve hasta que dicen la cifra, y ahí se queda. */
const big = (v, d = 0) => (Math.abs(v) < 0.5 / 10 ** d ? 0 : v).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
/** En un monitor, los mandos altos de una maniobra pasan a la columna derecha para no encoger la nave. */
const wide = matchMedia('(min-width:1180px)');
function placeHand() {
  const h = $('#hand8'), to = wide.matches && !document.documentElement.classList.contains('phone') && !h.hidden && /\bm[689]\b/.test(h.className) ? $('.right') : $('.hands'); if (h.parentNode === to) return;
  if (to.matches('.right')) to.prepend(h); else to.append(h);
}
function compare() {
  const s = app.saying, c = app.craft; if (!s || !c?.stage || (s.done && s.e.textContent)) return; if (performance.now() >= s.till) s.done = true;
  const f = flightData(c), n = app.nasa, sp = (x, d) => (n ? big(x * FT, x * FT < 10 ? 1 : 0) + ' pies/s' : big(x, d) + ' m/s'), alone = s.what === 'a';
  s.e.textContent = 'Tu nave: ' + [...s.what].map((k) => (k === 'a' ? (alone ? `${big(f.alt)} m, ${big(f.alt * FT)} pies` : n ? big(f.alt * FT) + ' pies' : big(f.alt) + ' m') : k === 'b' ? (f.vv > 0.05 ? 'sube a ' : 'baja a ') + sp(Math.abs(f.vv), 1) : k === 'd' ? 'avanza a ' + sp(f.vh, 1) : k === 'q' ? `queda el ${big(c.mass.descProp / 82.48, 1)} % del combustible` : `${big(Math.hypot(f.vh, f.vv))} m/s, ${big(Math.hypot(f.vh, f.vv) * FT)} pies/s`)).join(', ');
}
const FT = 3.28084; try { app.nasa = localStorage.getItem('unidades') === 'nasa'; } catch { /* */ }
/** Los datos en las unidades de la NASA de 1969, para compararlos con las voces y con el DSKY. */
app.units = (on) => { app.nasa = on ?? !app.nasa; try { localStorage.setItem('unidades', app.nasa ? 'nasa' : 'metro'); } catch { /* */ } wake(); if (app.craft) status(app.dsky.read()); };
const U = { m: [FT, 'pies'], 'm/s': [FT, 'pies/s'], km: [0.539957, 'millas n.'], kg: [2.204623, 'libras'], t: [2204.623, 'libras'] };
const unit1969 = (r) => {
  if (!app.nasa) return r; if (r[0] === 'Altitud' && app.craft.stage) return [r[0], big(Math.max(0, app.craft.altitude()) * FT) + ' pies', r[2], r[3]];
  const m = /^(-?[\d.]+(?:,(\d+))?) (m\/s|km|m|kg|t)(, .*)?$/.exec(r[1]); if (!m) return r; const [k, u] = U[m[3]]; return [r[0], big(+m[1].replace(/\./g, '').replace(',', '.') * k, m[3] === 't' ? 0 : m[2]?.length || 0) + ' ' + u + (m[4] || ''), r[2], r[3]];
};
const voices = app.voices = new Voices(sound, caption); app.sound = sound; voices.bingo = () => banner('Bingo: quedan 20 segundos para posarse o abortar.', true);
/** Luz y tono de la alarma maestra, hasta que alguien la pulsa. */
let maT = 0; const master = (on) => { const c = app.craft, b = $('#ma'); b.hidden = !on; sound.master(!!c?.stage, on); clearTimeout(maT); if (on && app.auto) maT = setTimeout(() => master(false), 3500); };
$('#ma').onclick = () => master(false); app.alarm = () => master(true); app.click = () => { buzz(8); sound.key(); };

// ---- DSKY ------------------------------------------------------------------------------------
const LAMPS = [['uplink', 'UPLINK ACTY'], ['temp', 'TEMP', 1], ['noAtt', 'NO ATT'], ['gimbal', 'GIMBAL LOCK', 1], ['stby', 'STBY'], ['progAlarm', 'PROG', 1], ['keyRel', 'KEY REL'], ['restart', 'RESTART', 1],
  ['oprErr', 'OPR ERR'], ['tracker', 'TRACKER', 1], [null, ''], ['alt', 'ALT', 1], [null, ''], ['vel', 'VEL', 1]];
const lampEls = LAMPS.map(([k, t, y]) => el('div', { class: 'lamp' + (y ? ' y' : '') }, t));
$('#lamps').append(...lampEls);
// Siete segmentos con la inclinación y los cortes del panel electroluminiscente
const SEG = { a: 'M5 0H27L22.5 4.6H8.8Z', b: 'M28 1.2L25.8 23.6 21.6 20.2 23.3 5.6Z', c: 'M25.5 26.4L23.3 48.8 19.3 44.2 21.1 29.4Z', d: 'M-.4 50H21.6L18 45.4H4.7Z', e: 'M1.4 26.4L-.8 48.8 3.7 44.2 5.3 29.4Z', f: 'M3.9 1.2L1.7 23.6 5.8 20.2 7.7 5.6Z', g: 'M2.6 25L6.2 22.7H21.4L24.6 25 21 27.3H5.8Z' };
const MAP = { ' ': '', 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
const NS = 'http://www.w3.org/2000/svg';
export function digits(n, signed) {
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
const regs = ['r1', 'r2', 'r3'].map((r) => el('div', { class: 'reg' }, D[r].svg));
$('#el').append(comp, two('PROG', D.prog), two('VERB', D.verb), two('NOUN', D.noun), ...regs);

const keyEls = {};
const key = (k, label, cls, name) => (keyEls[k] = el('button', { class: cls || '', 'aria-label': name || label, onpointerdown: (e) => { e.preventDefault(); press(k); }, onclick: (e) => { if (e.detail === 0) press(k); } }, label));
$('#keys').append(...[
  [['V', 'VERB', 't off', 'Verbo'], ['+', '+', '', 'Más'], ['7', '7'], ['8', '8'], ['9', '9'], ['C', 'CLR', 't', 'Borrar'], ['E', 'ENTR', 't off', 'Entrar']],
  [['N', 'NOUN', 't off', 'Nombre'], ['-', '−', '', 'Menos'], ['4', '4'], ['5', '5'], ['6', '6'], ['P', 'PRO', 't', 'Proceder'], ['R', 'RSET', 't off', 'Reiniciar']],
  [null, ['0', '0'], ['1', '1'], ['2', '2'], ['3', '3'], ['K', 'KEY REL', 't', 'Liberar teclado'], null],
].flat().map((k) => (k ? key(...k) : el('span'))));

$('#gmbl').onclick = () => { const c = app.craft; if (!c?.gmbl || c.gmblT) return; if (!app.speed) setSpeed(1); c.gmbl(); buzz(8); sound.key(); };
const queue = []; let qWait = 0;
const metric = new Metric();
/** raw: cifras que ya van en las unidades del ordenador. */
export function press(k, raw) {
  if (!app.craft) return;
  const b = keyEls[k]; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 130); buzz(8); sound.key();
  if (app.craft.tecla?.broken === k) { const q = app.craft.tecla; if (!q.hits) banner('La tecla ENTR no hace nada', true); q.hits = (q.hits || 0) + 1; return; }
  if (!raw && prefs.dsky === 'metros') { // en metros, el registro se completa aquí y se convierte al pulsar ENTR
    const m = metric.key(k, app.dsky.read(), app.rom); if (m) { if (m.error) banner(m.error, true); if (m.send) { if (!app.speed) setSpeed(1); queue.push(...m.send); banner(`Al ordenador le llega ${m.value.replace('-', '−')}: ${say(m.value, m.type, true)}.`); } drawDsky(); return; }
  }
  if (k === 'P') { app.craft.agc.pro(true); app.craft.proUntil = app.craft.t + 0.2; } else app.craft.agc.key(KEYS[k]);
}
export function type(s) { if (!app.speed) setSpeed(1); queue.push(...s); hojas.keys(); }
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || home.open) return;
  const k = e.key === 'Enter' ? (e.target.closest?.('button') ? null : 'E') : { p: 'P', r: 'R', k: 'K', c: 'C', v: 'V', n: 'N', e: 'E', Backspace: 'C', '−': '-' }[e.key.length === 1 ? e.key.toLowerCase() : e.key] ?? (/^[0-9+-]$/.test(e.key) ? e.key : null);
  if (k) { e.preventDefault(); if (!e.repeat) press(k); }
});

// ---- Paneles ---------------------------------------------------------------------------------
const panels = { flight: flightPanel, saturn: saturnPanel, prog: programsPanel, ags: agsPanel, ems: emsPanel, what: whatPanel, cmds: commandsPanel, code: codePanel, cpu: cpuPanel, tm: telemetryPanel, vox: voicesPanel, guide: guidePanel };
const live = {}; app.tab = 'flight';
function showTab(t) {
  app.tab = t;
  for (const b of $('#tabs').children) { const on = b.dataset.t === t; b.setAttribute('aria-selected', on); $('#p-' + b.dataset.t).hidden = !on; if (on) { const n = $('#tabs'); n.scrollLeft = b.offsetLeft - n.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2; } }
  live[t] ??= panels[t]($('#p-' + t)); live[t].show?.(); live[t].update?.(true);
}
const hojas = phone({ app, $, el, showTab }); app.hojas = hojas;
$('#tabs').addEventListener('click', (e) => e.target.dataset.t && showTab(e.target.dataset.t));

// ---- Tiempo, vista, tripulación ---------------------------------------------------------------
$('#back').onclick = () => back();
/** Cámara rápida que frena para escuchar: ui/listen.js. */
const ear = new Listen(); app.ear = ear; voices.hold = () => app.speed > 1 && app.listening() && !ear.calm(); app.listening = () => prefs.listen && voices.on && sound.ready;
export function setSpeed(s) { app.speed = s; ear.pick(s, app.listening() && voices.busy()); wake(); $('#speed').classList.remove('oye'); for (const b of $('#speed').children) if (b.dataset.s) b.setAttribute('aria-pressed', +b.dataset.s === s); }
$('#speed').addEventListener('click', (e) => { const s = e.target.dataset.s; if (!s) return; if (+s > 1 && +s === app.speed && app.listening() && voices.busy()) voices.stop(); /* otro toque: saltarse lo que dicen */ setSpeed(+s); });
const CAM0 = { auto: ['outside', 'Vista: exterior'], outside: ['window', 'Vista: ventanilla'], window: ['ground', 'Vista: desde el suelo'], ground: ['auto', 'Vista: automática'] };
const CAM = () => { const c = app.craft; return view.drive ? { auto: ['window', 'Vista: asiento'], window: ['auto', 'Vista: automática'] } : c?.apollo && c.phase !== 'launch' ? { auto: ['outside', 'Vista: exterior'], outside: ['window', c.phase === 'entry' ? 'Vista: ventanilla' : c.target ? 'Vista: punto de mira' : 'Vista: ventanilla'], window: ['auto', 'Vista: automática'], ground: ['auto', 'Vista: automática'] } : c?.apollo ? { ...CAM0, outside: ['window', 'Vista: cámara a bordo'] } : CAM0; };
$('#cam').onclick = () => { wake(); const [m, t] = CAM()[view.mode]; view.mode = m; $('#cam').textContent = t; };
const sndText = () => { $('#snd').textContent = sound.on ? 'Sonido: sí' : 'Sonido: no'; $('#snd').setAttribute('aria-pressed', sound.on); };
$('#snd').onclick = () => { sound.toggle(); if (!sound.on) { voices.stop(); master(false); } sndText(); }; sndText();
$('#auto').onchange = (e) => { app.auto = e.target.checked; app.keepManual = !app.auto; app.craft?.setTHC?.(0, 0, 0); if (app.craft?.stage) app.craft.setRHC(0, 0, 0); clearTimeout(app.nextT); };
// Mandos bajo la imagen cuando vuelas tú
$('#hand').append(makeStick(false), el('div', { class: 'rods' }, el('button', { class: 'btn', ...repeat(() => rod(1)) }, 'Frenar'), el('button', { class: 'btn', ...repeat(() => rod(-1)) }, 'Bajar más')),
  el('div', { class: 'rods' }, el('button', { class: 'btn', id: 'nodrift', onclick: () => { const c = app.craft; if (c.contact || c.landed) { c.stopped = true; c.arm(false); return; } if (c.guid === 'ags') { banner('Con el AGS, la deriva se quita con la palanca'); return; } if (c.mode === 'auto') { c.setMode('hold'); c.rod(1); } app.lean = null; app.still = true; banner('Quitando la deriva. Toca la palanca para volver a llevarla tú.'); } }, 'Quitar deriva'), el('button', { class: 'btn ab', onclick: () => { const c = app.craft; if (!c.landed && !c.staged) { c.abortStage(); banner('ABORT STAGE', true); } } }, 'ABORT STAGE')));
// Mandos del acoplamiento: traslación a la izquierda, actitud a la derecha
$('#hand2').append(el('div', {}, makeThc(), el('small', {}, 'Mover')), el('div', { class: 'rods' }, el('button', { class: 'btn', ...hold([1, 0, 0]) }, 'Avanzar'), el('button', { class: 'btn', ...hold([-1, 0, 0]) }, 'Frenar')), el('div', {}, makeStick(true), el('small', {}, 'Girar')));
$('#hand3').append(el('button', { class: 'btn ab', onclick: () => { const c = app.craft; if (c.abortT == null && c.phase === 'launch' && c.met > -30) c.abortLaunch(); } }, 'ABORTAR'));
function hold(v) { const on = (e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); app.craft.setTHC?.(...v); }, off = () => app.craft.setTHC?.(0, 0, 0); return { onpointerdown: on, onpointerup: off, onpointercancel: off, onkeydown: (e) => { if (e.key === ' ' || e.key === 'Enter') app.craft.setTHC?.(...v); }, onkeyup: off }; }
$('#hand5').append(makeEye(), el('div', { class: 'rods' }, el('button', { class: 'btn go', onclick: () => { app.crew?.sight(); } }, 'MARK'), el('small', {}, 'Lleva la estrella al centro de la cruz del sextante y márcala.')));
$('#hand4').append(makeStick(true), el('div', { class: 'rods' }, el('small', {}, 'La palanca gira el Saturn a medio grado por segundo.'), el('button', { class: 'btn', onclick: () => { app.craft.lv?.manualCutoff(); } }, 'Cortar el motor')));
// Coche lunar: palanca en T, como la de verdad
$('#hand7').append(makeStick(false, (x, y) => { const d = view.drive; if (d) { const q = (v) => (Math.abs(v) < 0.1 ? 0 : v); d.thr = q(-y); d.steer = q(x) * Math.abs(x) ** 0.4; } $('#hand7 .stick').style.setProperty('--x', x * 30 + '%'); $('#hand7 .stick').style.setProperty('--y', y * 30 + '%'); }),
  el('div', { class: 'rods' }, el('button', { class: 'btn', onpointerdown: (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); if (view.drive) view.drive.brake = true; }, onpointerup: () => { if (view.drive) view.drive.brake = false; }, onpointercancel: () => { if (view.drive) view.drive.brake = false; } }, 'Freno'), el('button', { class: 'btn', onclick: () => { view.drive?.reset(); banner('De vuelta junto a la nave'); } }, 'Volver a la nave')));
const goals = (app.goals = new Goals(app)), crisis = (app.crisis = new Crisis(app, { banner: (t, b) => banner(t, b), master: (on) => master(on), sheet: (k) => (k === 'dsky' ? hojas.keys() : hojas.hands()), finish: (o) => crisisCard(o) }));
const acts = (app.acts = new Acts(app, { sound, banner: (t, b) => banner(t, b), master: (on) => master(on), finish: (o) => actCard(o), photo: (cv, o) => actCard({ ...o, cv }),
  flash: (soft) => { const f = $('#flash'); f.hidden = false; f.style.opacity = soft ? 0.7 : 1; setTimeout(() => { f.style.opacity = 0; }, 60); setTimeout(() => { f.hidden = true; }, 500); if (!soft) sound.bang?.(); } }));
/** Lo que dice el narrador al ver la nota. */
const verdict = (bad, pts) => { if (!bad && !pts) return; const [k, n] = bad ? ['bad', 2] : pts >= 7 ? ['good', 3] : ['fair', 2]; const i = k + '_' + 'abc'[Math.floor(Math.random() * n)]; voices.said.delete('g_' + i); setTimeout(() => voices.narr(i), bad ? 2500 : 700); };
/** Ficha de una maniobra: nota, récord y qué hacer después. */
function actCard({ h, p, bad, pts, next, cv, soft }) {
  if (!soft) verdict(bad, pts);
  const r = $('#result'), id = acts.name === 'm4' && app.id !== 'm4' && app.id !== 'm10' ? null : app.id, go = (t, f, k) => el('button', { class: 'btn small' + (k ? ' go' : ''), onclick: () => { r.hidden = true; f(); } }, t); let n = '';
  if (!bad && id) { pts = Math.round((pts || 0) * 10) / 10; const old = mark(id, pts); if (pts && old !== undefined) n = old && pts > old ? ` Mejoras tu ${num(old, 1)}.` : ` Tu mejor nota: ${num(Math.max(old, pts), 1)}.`; }
  const save = async () => { const b = await new Promise((k) => cv.toBlob(k, 'image/jpeg', 0.92)), f = new File([b], 'salida-de-la-tierra.jpg', { type: 'image/jpeg' }); if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = el('a', { href: URL.createObjectURL(b), download: f.name }); a.click(); };
  $('#banner').hidden = true; r.classList.toggle('bad', !!bad); if (cv) cv.className = 'foto'; r.replaceChildren(el('h2', { id: 'rt' }, pts ? `${h}: ${num(pts, 1)} sobre 10` : h), ...(cv ? [cv] : []), el('p', {}, p + n), el('div', {}, ...(next && !bad ? [go(next[1], () => start(next[0]), 1)] : []), ...(cv ? [el('button', { class: 'btn small go', onclick: save }, 'Guardar la foto'), go('Otra foto', () => hojas.hands())] : []), ...(soft ? [go('Otra bola', () => hojas.hands(), 1)] : cv ? [] : id ? [go('Repetir', () => start(id), !next || bad)] : []), ...(cv ? [go('Repetir', () => start(id))] : []), go('Más maniobras', () => { $('#pick').onclick(); pickMode(stunts); }), go('Cerrar', () => {}))); hojas.clear(); r.hidden = false;
}
$('#foot').onclick = () => { acts.open(walk, app.craft, 'm4'); setTimeout(() => hojas.hands(), 60); if (!app.speed) setSpeed(1); wake(); };
/** Subirse al coche. */
function ride() { const c = app.craft; if (!view.surf) { view.eva = true; wake(); setTimeout(ride, 120); return; } view.drive = goals.ride(c, view); view.az = 0; view.el = 0.24; view.zoom = 1; view.mode = 'auto'; view.cy = undefined; $('#cam').textContent = 'Vista: automática'; $('#go').hidden = true; if (!app.speed) setSpeed(1); wake(); banner(`${FLIGHTS[c.flight].crew[0]} al volante. Destino: ${goals.dest[2]}`); }
$('#go').onclick = ride;
// P64: mover el punto de aterrizaje con toques de palanca
$('#lpd').append(...[['mas', '↑', 'Más lejos'], ['izda', '←', 'A la izquierda'], ['dcha', '→', 'A la derecha'], ['menos', '↓', 'Más cerca']].map(([k, t, n]) => el('button', { class: k, 'aria-label': n, onclick: () => { const c = app.craft; if (c.nudgeT) return; app.aim0 = c.aim(app.sym.LAND); c.nudge(k); buzz(8); sound.key(); } }, t)));
let suggested = null;
$('#do').onclick = () => { if (!suggested || !app.crew) return; if (!app.speed) setSpeed(1); app.crew.perform(suggested); suggested = null; };

const nom = (t) => rename(app.craft?.flight || 11, t);
/** Mantener pulsado repite el toque. */
function repeat(f) { let h; const off = () => clearInterval(h); return { onpointerdown: (e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); off(); f(); h = setInterval(f, 380); }, onpointerup: off, onpointercancel: off, onclick: (e) => { if (e.detail === 0) f(); } }; }
const banner = (t, bad) => { const b = $('#banner'); b.textContent = nom(t); b.classList.toggle('bad', !!bad); b.hidden = false; clearTimeout(banner.t); banner.t = setTimeout(() => (b.hidden = true), 7000); };
export { banner };

// ---- Misiones --------------------------------------------------------------------------------
const item = ([id, s]) => el('button', { class: 'mi', 'data-id': id, type: 'button', onclick: () => home.fly(id) }, el('strong', {}, s.title), el('small', {}, s.when), el('span', {}, s.text));
const all = Object.entries(SCENARIOS).filter(([, s]) => !s.flight && !s.lesson && !s.dare && !s.stunt); const order = VOYAGE.map(([k]) => k), chap = order.map((k) => [k, SCENARIOS[k]]);
const eleven = el('div'), other = el('div'), school = el('div', { hidden: true }), dares = el('div', { hidden: true }), stunts = el('div', { hidden: true }), modes = el('div', { class: 'modos' }), chips = el('div', { class: 'vuelos', role: 'group', 'aria-label': 'Elige el vuelo' });
const mlist = el('div', { id: 'mlist' }); mlist.append(modes, chips, eleven, other, school, dares, stunts);
const pickMode = (w) => { school.hidden = w !== school; dares.hidden = w !== dares; stunts.hidden = w !== stunts; eleven.hidden = other.hidden = true; for (const b of modes.children) b.setAttribute('aria-pressed', b.dataset.m === (w === school ? 't' : w === dares ? 'c' : 'm')); for (const b of chips.children) b.setAttribute('aria-pressed', false); badges(); };
modes.append(el('button', { type: 'button', 'data-m': 't', onclick: () => pickMode(school) }, 'Entrenamiento'), el('button', { type: 'button', 'data-m': 'c', onclick: () => pickMode(dares) }, 'Desafíos'), el('button', { type: 'button', 'data-m': 'm', onclick: () => pickMode(stunts) }, 'Maniobras'));
for (const [box, k, t] of [[school, 'lesson', 'Trece lecciones cortas. Las instrucciones salen bajo la nave. Las seis primeras, mejor en orden; las demás, como quieras.'], [dares, 'dare', 'Cada uno tiene nota sobre 10, y se guarda la mejor. Los cuatro últimos son historias inventadas con programas de emergencia de verdad, los que el MIT dejó escritos y nunca hicieron falta.'], [stunts, 'stunt', 'Diez momentos de los Apolos que dependieron de unas manos. Todos duran pocos minutos.']]) box.append(el('div', { class: 'ficha' }, el('p', {}, t)), ...Object.entries(SCENARIOS).filter(([, s]) => s[k]).flatMap(([i, s]) => [...(s.part ? [el('h3', {}, s.part)] : []), item([i, s])]));
eleven.append(el('button', { class: 'mi tour', type: 'button', onclick: () => home.fly('launch', true) }, el('strong', {}, 'La misión completa'), el('small', {}, 'Nueve capítulos seguidos, de Cabo Kennedy al Pacífico'), el('span', {}, 'Cada fase enlaza con la siguiente. Los días de viaje entre medias se saltan.')),
  el('h3', {}, 'Capítulo a capítulo'), ...chap.map(([k, s], i) => item([k, { ...s, title: `${i + 1}. ${s.title}` }])), el('h3', {}, 'Más escenas de 1969'), ...all.filter(([k]) => !/^(x|bench|tli2|rte)/.test(k) && !order.includes(k)).map(item), el('h3', {}, 'Lo que nunca ocurrió'), ...all.filter(([k]) => /^(x|tli2|rte)/.test(k)).map(item), el('h3', {}, 'Banco de pruebas'), ...all.filter(([k]) => k.startsWith('bench')).map(item));
/** Selector de vuelo: los demás Apolos, con su nave, su tripulación y su software. */
function pickFlight(n) {
  school.hidden = dares.hidden = stunts.hidden = true; for (const b of modes.children) b.setAttribute('aria-pressed', false);
  for (const b of chips.children) b.setAttribute('aria-pressed', +b.dataset.n === n); eleven.hidden = n !== 11; other.hidden = n === 11; if (n === 11) return;
  const F = FLIGHTS[n], list = Object.entries(SCENARIOS).filter(([, s]) => s.flight === n && !s.dare && !s.stunt), legs = list.filter(([k]) => !k.endsWith('final')), soft = (r) => ({ colossus237: 'Colossus 237', colossus249: 'Colossus 249', manche45r2: 'Manche 45', comanche067: 'Comanche 67', manche72r3: 'Manche 72', artemis072: 'Artemis 72', artemis072nby71: 'Artemis 72', luminary116: 'Luminary 116', lm131r1: 'Luminary 131', luminary178: 'Luminary 178', luminary210: 'Luminary 210' })[r];
  const lands = list.some(([k]) => k.endsWith('pdi')); other.replaceChildren(el('div', { class: 'ficha' }, el('h3', {}, `Apolo ${n}, ${F.date}`), el('p', {}, F.crew.slice(0, 2).join(', ') + ' y ' + F.crew[2] + (F.lm ? `, con el ${F.csm} y el ${F.lm}.` : '.')), el('p', {}, `Vuela con ${soft(F.cmc)}${lands ? ' y ' + soft(F.lgc) : ''}, y con los datos de su propio Saturn V.`)),
    ...(legs.length > 2 ? [el('button', { class: 'mi tour', type: 'button', onclick: () => home.fly(legs[0][0], true) }, el('strong', {}, 'Todos sus capítulos seguidos'), el('span', {}, 'Cada fase enlaza con la siguiente.'))] : []), ...list.map(([k, s]) => item([k, { ...s, title: s.title.replace(/^Apolo \d+: ./, (x) => x.slice(-1).toUpperCase()) }])));
}
chips.append(...Object.keys(FLIGHTS).map((n) => el('button', { type: 'button', 'data-n': n, 'aria-label': 'Apolo ' + n, onclick: () => { pickFlight(+n); badges(); } }, n))); pickFlight(11);
const pickFor = (path) => { const s = SCENARIOS[app.id]; if (path === 'entrenamiento' || (!path && s?.lesson)) pickMode(school); else if (path === 'desafios' || (!path && s?.dare)) pickMode(dares); else if (path === 'maniobras' || (!path && s?.stunt)) pickMode(stunts); else pickFlight(s?.flight || 11); badges(); };
$('#pick').onclick = () => home.show('');
// Mapa de la órbita: ocupa el sitio de la nave mientras está abierto
const omap = new OrbitMap($('#map')), radar = new RadarPanel($('#rrp')); let mapOn = false;
app.orbit = (on = !mapOn) => { mapOn = on && !!partner(app.craft); $('#map').hidden = !mapOn; $('#orb').setAttribute('aria-pressed', mapOn); $('#orb').textContent = mapOn ? 'Ver la nave' : 'Órbita'; $('.viewbox').classList.toggle('mapa', mapOn); wake(); };
$('#orb').onclick = () => app.orbit();
/** Conecta una nave (nueva o recuperada) con el DSKY, la telemetría y el perfilador. */
function attach(craft) {
  const { sym, map } = app;
  Object.assign(app, { craft, dsky: new Dsky(craft.agc), crew: craft.stage ? new Crew(craft, null) : craft.bench ? null : new FlightCrew(craft, null), samples: 0, prof: new Map(), lastAct: null });
  if (app.crew) { app.crew.dsky = app.dsky; app.crew.vdg = sym.VDGVERT; app.crew.sym = sym; } omap.reset();
  craft.onTelemetry = (c, v) => app.tm.push(c, v);
  const lab = app.labels, own = app.own, self = map.modules.indexOf('AGC_BLOCK_TWO_SELF_CHECK');
  craft.agc.onSample = (pc) => {
    const p = craft.agc.loc(pc) - 4096; let m = p < 0 ? -1 : own[p];
    if (m === self || (p >= lab.DUMMYJOB && p < lab.NUDIRECT)) m = -2;
    app.prof.set(m, (app.prof.get(m) || 0) + 1); app.samples++;
  };
  craft.agc.onRestart = (why) => { if (why === 'standby') app.rst = craft.agc.restarts; if (why !== 'standby' && !craft.news?.length) banner('El ordenador se ha rearrancado solo y continúa.'); };
  app.fail = craft.agc.erasable[sym.FAILREG];
  app.rst = craft.agc.restarts; voices.reg = sym.FAILREG; voices.sym = sym; voices.reset(craft, app.id, app.altered); master(false); queue.length = 0; view.reset?.(); suggested = null; stepText = null; $('#result').hidden = true;
}
// Puntos de retorno: uno cada 10 segundos de vuelo
const points = [];
function keepPoint() {
  const c = app.craft; if (!app.crew || c.landed || (c.apollo && (c.docked || c.destroyed)) || (points.length && c.t - points.at(-1).t < 10)) return;
  const { done, n68, n68T, alarmT, run } = app.crew; points.push({ t: c.t, snap: c.save(), crew: { done: { ...done }, n68, n68T, alarmT, run: run && JSON.parse(JSON.stringify(run)) }, said: { ...app.said } }); if (points.length > 90) points.shift();
}
export async function back(seconds = 30) {
  if (!points.length || !app.crew) return;
  const end = app.craft.touchdown?.t ?? app.craft.t; while (points.length > 1 && points.at(-1).t > end - seconds) points.pop();
  const p = points.at(-1), craft = await rewind(app.id, p.snap); attach(craft); Object.assign(app.crew, JSON.parse(JSON.stringify(p.crew))); app.said = { ...p.said }; view.goal = goals.ring;
  app.trail = app.trail.filter((x) => x[0] <= p.t); for (const k in live) live[k].reset?.(); showTab(app.tab); setSpeed(1); banner(`De vuelta a ${num(Math.round(end - p.t))} segundos antes.`);
}
const json = async (u) => (await fetch(u)).json();
export async function start(id) {
  $('#mission').textContent = 'Cargando…';
  try {
    const rom = SCENARIOS[id].rom;
    const [craft, sym, map, tm] = await Promise.all([load(id), ...['sym', 'map', 'tm'].map((k) => json(`data/${listing(rom)}.${k}.json`))]);
    const own = new Int16Array(40 * 1024).fill(-1); // dirección -> módulo
    map.runs.forEach(([a, m], i) => own.fill(m, a, map.runs[i + 1]?.[0] ?? own.length));
    Object.assign(app, { id, rom, sym, map, own, labels: Object.fromEntries(map.labels.map(([a, n]) => [n, a])), tm: new Downlink(tm), trail: [], said: {} });
    points.length = 0; app.altered = LAB.active && LAB.touched > 0; home.mark(); attach(craft); $('#back').hidden = !app.crew || !!SCENARIOS[id].rover; app.t0 = craft.t;
    clearTimeout(app.nextT); if (SCENARIOS[id].manual) { app.auto = false; $('#auto').checked = false; } else if (!app.keepManual || SCENARIOS[id].lesson || SCENARIOS[id].dare) { app.auto = prefs.crew || !!(SCENARIOS[id].lesson || SCENARIOS[id].dare); $('#auto').checked = app.auto; }
    $('#mission').textContent = SCENARIOS[id].title; $('#banner').hidden = true;
    $('.crewrow').hidden = !app.crew; $('#cam').hidden = !!craft.bench || id === 'csm'; view.mode = 'auto'; $('#cam').textContent = 'Vista: automática'; view.az = id === 'a13problem' ? 0.5 : id === 'a13pc2' ? 2.6 : id === 'launch' || /launch$/.test(SCENARIOS[id].file) ? 0.4 : 1.02; view.el = SCENARIOS[id].file === 'dock' ? 1.18 : id === 'a13pc2' ? 1.36 : id === 'a13problem' ? 0.42 : 0.2; view.touched = false;
    history.replaceState(null, '', '#' + id); try { localStorage.setItem('mision', id); } catch { /* sin almacenamiento */ }
    for (const k in live) { live[k].reset?.(); }
    app.lean = null; app.still = false; goals.begin(id, craft); view.goal = goals.ring; app.asked = null; app.redes = false; if (id === 't4' || id === 'c5' || id === 'c3') hojas.ship(); if (['t1', 't6', 't8', 't12', 't13'].includes(id)) hojas.keys(); if (id === 't10') setTimeout(() => { if (app.id === id) hojas.panel('ags'); }, 180);
    taught = ''; if ((SCENARIOS[id].stunt || SCENARIOS[id].dare) && !SCENARIOS[id].crisis) voices.narr(id);
    acts.begin(id, craft); if (SCENARIOS[id].stunt) { $('#back').hidden = true; if (craft.stage) app.said = { card: 1, thud: 1, contact: 1, ign: 1, p66: 1, orb: 1, saved: 1, cut: 1 }; if (id === 'm4' || id === 'm5' || id === 'm10') goOut(craft, true); setTimeout(() => { if (app.id === id && acts.a) hojas.hands(); }, 150); }
    crisis.begin(id, craft);
    if (SCENARIOS[id].rover) { app.said = { card: 1, thud: 1, contact: 1, ign: 1, p66: 1 }; goOut(craft, true); ride(); }
    if (SCENARIOS[id].run) app.crew.try(SCENARIOS[id].run); showTab(app.tab); setSpeed(1);
  } catch (e) { $('#mission').textContent = e.message; $('#step').textContent = 'No se ha podido cargar la misión. Comprueba la conexión y elige una misión otra vez.'; }
}

// ---- Bucle -----------------------------------------------------------------------------------
const hms = (t) => `${String(Math.floor(t / 3600)).padStart(3, '0')}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(Math.floor(t) % 60).padStart(2, '0')}`;
export const agcTime = (agc) => ((agc.erasable[0o24] & 0o37777) * 16384 + (agc.erasable[0o25] & 0o37777)) / 100;
app.metres = () => prefs.dsky === 'metros';
/** Palanca asistida: solo en los descensos con el ordenador vivo, y nunca en lecciones ni desafíos. */
app.assisted = () => { const c = app.craft, s = SCENARIOS[app.id]; return !!(prefs.asist && !app.auto && c?.stage && c.scenario === 'descent' && !c.staged && !c.landed && c.guid === 'pgns' && !c.fail.agc && !s.lesson && !s.dare); };
let last = 0, frame = 0, stepText = null, still = 30, size = 0;
/*
 * Ritmo. Si va lento, prueba un segundo con poca resolución: si mejora, baja un escalón de nitidez; si no mejora, es que el
 * teléfono limita las imágenes (el modo de bajo consumo de iOS deja 30) y no hay nada que bajar.
 */
const pace = { avg: 16, next: 4000, test: null, cap: false };
function tune(now, gap) {
  if (gap > 250 || ear.rate > 4 || !view.pr) { pace.next = Math.max(pace.next, now + 1500); return; }
  pace.avg += (gap - pace.avg) * 0.05; if (pace.cap || now < pace.next) return;
  if (pace.test) { const { avg, pr } = pace.test; pace.test = null; if (pace.avg > avg * 0.85) { pace.cap = true; view.pr = pr; } else view.pr = Math.max(1, pr - 0.5); pace.next = now + 3000; }
  else if (pace.avg > 24 && view.pr > 1) { pace.test = { avg: pace.avg, pr: view.pr }; view.pr = 1; pace.next = now + 1200; }
}
app.pace = pace; const wake = () => { still = 30; };
function crewStep(dt) {
  const { crew, craft } = app;
  if (queue.length && (qWait -= dt) <= 0) { press(queue.shift(), true); qWait = 0.3; }
  if (!crew) return;
  if (!app.auto) { crew.manual?.(dt); if (!queue.length) crew.houston?.(dt); }
  if (!app.auto && craft.stage && (app.still || (app.lean && app.assisted()))) { const v = crew.help(dt, ...(app.still ? [0, 0] : app.lean)); if (app.still && v < 0.25 && len(craft.w) < 0.01) { app.stillT = (app.stillT || 0) + dt; if (app.stillT > 1.5) { app.still = false; craft.setRHC(0, 0, 0); } } else app.stillT = 0; }
  if (app.auto && !queue.length) { const a = crew.tick(dt); if (a) { app.lastAct = { ...a, t: craft.t }; if (a.keys) [...a.keys].forEach((k, i) => setTimeout(() => { sound.key(); keyEls[k].classList.add('hit'); setTimeout(() => keyEls[k].classList.remove('hit'), 130); }, i * 350 / Math.max(1, app.speed))); } }
  else if (crew.queue.length) { crew.wait -= dt; if (crew.wait <= 0) { crew.type(crew.queue.shift()); crew.sent = craft.t; crew.wait = crew.radio ? craft.crisis ? 0.09 : 0.14 : 0.35; } }
}
function tick(now) {
  requestAnimationFrame(tick);
  const gap = now - last, real = Math.min(0.1, gap / 1000); last = now;
  const { craft } = app; if (!craft || home.open) return;
  if (app.speed) {
    const hear = app.speed > 1 && app.listening(), rate = hear ? ear.step(real, app.speed, voices.busy()) : (ear.rate = app.speed), b = $('#speed'), slow = hear && rate < app.speed * 0.97; if (b.classList.contains('oye') !== slow) b.classList.toggle('oye', slow); if (slow) b.style.setProperty('--r', Math.round(Math.log(rate) / Math.log(app.speed) * 100) + '%');
    let left = real * rate; const t0 = performance.now();
    if (view.drive) view.drive.step(Math.min(left, 0.5)); const adv = left;
    while (left > 0.001 && performance.now() - t0 < 26) { const d = Math.min(0.05, left); craft.advance(d); if (!craft.destroyed) { if (!acts.a || acts.name === 'm1' || acts.name === 'm6') crewStep(d); if (!acts.a) keepPoint(); } left -= d; } acts.tick(real, adv);
  } else if (acts.name === 'm7') { acts.tick(real, 0); wake(); }
  omap.follow(craft);
  // Fase final del encuentro: se mira por la ventanilla, como el comandante
  if (!acts.a && craft.stage) { const s = craft.rdv, on = craft.mate && s && (s.fly || s.stage === 'done') && view.mode === 'auto'; if (on) { const L = local(craft.r), D = len(sub(craft.mate.r, craft.r)); view.shot = { dir: L.to(D < 150 ? sub(craft.body[2], mulS(craft.body[0], 0.2)) : craft.body[2]), up: L.to(craft.body[0]), fov: Math.max(7, Math.min(46, 46 * (60 / D) ** 0.6)) }; view.mine = true; } else if (view.mine) { view.shot = null; view.mine = false; } }
  frame++; view.manual = !app.auto; view.inset = app.inset;
  sound.update(craft, !app.speed);
  drawDsky();
  const d = app.dsky.read(); view.prog = d.prog;
  view.lpd = d.prog === '64' && d.nounRaw === '64' && /^\d\d$/.test(d.r1.slice(4)) ? +d.r1.slice(4) : null;
  tune(now, gap);
  // En pausa solo se redibuja si algo cambia, y en pantallas de 120 Hz una de cada dos: menos calor y más batería
  placeHand();
  const cv = $('#view'), sz = cv.clientWidth * 4096 + cv.clientHeight; if (sz !== size) { size = sz; wake(); } if (app.speed || view.moved > now - 400) wake(); else if (still > 0) still--;
  if (still > 0 && (pace.avg > 11 || frame % 2 === 0)) { if (mapOn) { if (frame % 4 === 0) omap.draw(craft, isPhone() ? (document.documentElement.classList.contains('land') ? 44 : (app.inset || 0) + 48) : 18, (isPhone() ? 58 : 0) + ($('#rrp').hidden || document.documentElement.classList.contains('land') ? 0 : 64)); } else { view.draw(craft); if (view.mine && view.shot) beacon(view.o ? view.o.g : view.g, view, craft, FLIGHTS[craft.flight || 11].csm); } craft.fired = 0; if (!mapOn && acts.a && $('#result').hidden) acts.a.draw(acts, view.o ? view.o.g : view.g, view.w, view.h); scope(craft); }
  if (craft.apollo && craft.landed && craft.splash) { rescue(craft, voices.busy()); sound.chop(view.earthView?.spl?.near || 0); }
  { const hear = app.speed > 1 && app.listening(); voices.lead = hear ? ear.lead() : 0; if (frame % (hear && ear.rate > 2 ? 2 : 6) === 0) voices.update(craft, d, hear ? 1 : app.speed); }
  if (frame % 6 === 0) { status(d); events(d); if (craft.agc.restarts > app.rst && !craft.destroyed) master(true); app.rst = craft.agc.restarts; if (craft.destroyed && !$('#ma').hidden) master(false); }
  if (frame % (app.tab === 'flight' ? 3 : 12) === 0) live[app.tab]?.update?.();
}
/** El ocular tapa la escena mientras la tripulación usa la óptica. */
const SIGHT = ['51', '52', '23'], sighting = () => { const c = app.craft; if (!app.crew?.run || !c.optics || c.destroyed) return false; const p = app.dsky.read(); return SIGHT.includes(p.prog) && (c.optics.mode !== 'zero') && (['92', '87'].includes(p.nounRaw) || ['51', '59'].includes(p.verbRaw) || (p.verbRaw === '50' && p.r1.trim().slice(-2) === '16')); };
function scope(c) {
  const cv = $('#eye'), on = sighting() && view.mode === 'auto'; cv.hidden = !on; $('#read').hidden = on; if (!on) return; const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); c.stars = { target: c.pickStar?.[0] || app.crew.run.star }; drawTelescope(g, w, h, c);
}
const OFF = { prog: '  ', verb: '  ', noun: '  ', r1: '      ', r2: '      ', r3: '      ' }; // sin corriente
function drawDsky() {
  let d = app.craft.destroyed || app.craft.dark ? OFF : app.dsky.read(); const met = prefs.dsky === 'metros' && d !== OFF; if (met) d = metric.show(d, app.rom, queue.length > 0); regs.forEach((r, i) => r.classList.toggle('met', met && d.met[i]));
  LAMPS.forEach(([k], i) => k && lampEls[i].classList.toggle('on', !!d[k]));
  comp.classList.toggle('on', !!d.comp);
  let moved = false; for (const k in D) moved = D[k].set(d[k]) || moved;
  if (moved) sound.relay();
}
/** Datos que no caben siempre sobre la imagen: el tercer valor los deja sin fijar de entrada. */
function extras(c, f, d) {
  const x = [], up = unit(c.r), t = c.thrust, add = (a, b) => x.push([a, b, 1]);
  if (c.stage && !c.landed) { add('Inclinación', num(Math.acos(Math.max(-1, Math.min(1, dot(c.body[0], up)))) * 57.29578, 1) + '°'); if (!c.staged && c.scenario === 'descent') { const s = c.mass.descProp / Math.max(3, t / 2980) - 20; add('Hasta bingo', t > 1000 ? s > 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : 'pasado' : '–'); } }
  if (c.stage || c.apollo) add('Empuje', t > 1e6 ? num(t / 9806.65) + ' t' : num(t / 9806.65, 1) + ' t');
  const r = c.stage ? c.mass.rcs : c.apollo ? (c.stack === 'CM' ? c.cmrcs : c.smrcs) : c.rcs; if (Number.isFinite(r)) add('Propulsores', num(r) + ' kg');
  if (c.link) add('Antena', c.link);
  add('Giro', num(len(c.w) * 57.29578, 1) + '°/s'); add('Programa', 'P' + (d.prog.trim() || '–'));
  if (app.samples > 60) add('Ordenador', num((1 - (app.prof.get(-2) || 0) / app.samples) * 100) + ' %');
  return x;
}
export function flightData(c) {
  const up = unit(c.r), gv = c.groundVelocity(), vv = dot(gv, up);
  return { alt: c.altitude(), vv, vh: len(sub(gv, mulS(up, vv))) };
}
function status(d) {
  const { craft, crew, rom } = app, L = /^l/.test(rom) ? 'L' : 'C', ck = acts.a?.clock?.(acts);
  $('#get').textContent = craft.apollo && craft.phase === 'launch' ? (craft.met < 0 ? '−' + hms(Math.ceil(-craft.met)).slice(4) : hms(craft.met)) : hms(ck ?? (craft.fail?.agc ? craft.clock0 + craft.t : agcTime(craft.agc))); $('#get').nextElementSibling.textContent = craft.apollo && craft.phase === 'launch' && craft.met < 0 ? 'para el despegue' : 'de misión';
  if (craft.bench) { $('#read').replaceChildren(); app.rows = extras(craft, null, d); }
  else {
    const f = flightData(craft), h = Math.max(0, f.alt);
    const p = craft.apollo && craft.probe && craft.target?.kind !== 'saturn' && craft.target ? craft.probe() : null;
    const rows = craft.apollo && (craft.phase === 'dock' || craft.phase === 'redock') ? (p && !craft.docked ? [['Blanco a', num(Math.max(0, p.d), 1) + ' m'], ['Acercamiento', num(-p.v[0], 2) + ' m/s'], ['Desvío', num(p.off, 2) + ' m'], ['Ángulo', num(p.ang, 1) + '°']] : [['Altitud', num(h / 1000) + ' km'], ['Velocidad', num(len(craft.v)) + ' m/s']]) : [['Altitud', h > 9999 ? num(h / 1000, 1) + ' km' : num(h) + ' m'], ['Horizontal', num(f.vh, f.vh < 20 ? 1 : 0) + ' m/s'], ['Vertical', num(f.vv, 1) + ' m/s']];
    if (craft.apollo && craft.earth && craft.phase !== 'dock' && !(craft.phase === 'rte' && !craft.thrust && !craft.homing)) { rows[1] = [craft.phase === 'launch' && craft.abortT == null ? 'Vel. inercial' : 'Velocidad', num(len(craft.phase === 'entry' || craft.abortT != null ? craft.groundAir() : craft.v)) + ' m/s']; rows.push(['Aceleración', num(craft.landed && !craft.destroyed ? 1 : craft.gload, 1) + ' g']); } else if (craft.apollo && craft.phase === 'burn') { rows[1] = ['Velocidad', num(len(craft.v)) + ' m/s']; rows.push(['Combustible', num(craft.sps) + ' kg']); }
    if (craft.stage) rows.push(['Combustible', num(craft.staged ? craft.mass.ascProp : craft.mass.descProp) + ' kg']);
    if (craft.tank) { const k = craft.tank; rows.splice(0, 9, ['Oxígeno 1', num(k.o1 ?? 0) + ' psi'], ['Oxígeno 2', k.o2 == null ? 'sin lectura' : num(k.o2) + ' psi'], ['Bus A', num(k.a ?? 0, 1) + ' V'], ['Bus B', num(k.b ?? 0, 1) + ' V'], ['Células', `${k.cells ?? 3} de 3`]); }
    if (!app.auto && craft.stage && craft.scenario === 'descent' && !craft.landed && !craft.staged && !craft.docked) {
      if (d.prog === '66') { const e = craft.agc.erasable, a = app.sym.VDGVERT, q = (x) => (x & 0o40000 ? -(0o77777 & ~x) : x), v = (q(e[a]) + q(e[a + 1]) / 16384) * 12800 / 16384; rows.splice(3, 0, ['Bajada pedida', num(v, 1) + ' m/s']); app.asked = v; } else app.asked = null;
      if (h < 1500 && craft.thrust > 1000) { const s = craft.mass.descProp / Math.max(3, craft.thrust / 2980); rows.find((r) => r[0] === 'Combustible')[1] += ', ' + Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'); if (s < 60) rows.find((r) => r[0] === 'Combustible')[3] = 1; }
      if (h < 60) { if (f.vh > 1.22) rows[1][3] = 1; if (f.vv < -3.05) rows[2][3] = 1; }
    }
    if (view.drive && !view.drive.foot) { const q = view.drive, T = goals.dest, k = q.to(T[0], T[1]), H0 = q.to(0, 0), m = (x) => (x < 1000 ? num(x) + ' m' : num(x / 1000, 1) + ' km'); rows.splice(0, 9, ['Velocidad', num(Math.abs(q.v) * 3.6, 1) + ' km/h'], ['Destino', m(k.d) + ' ' + '↑↗→↘↓↙←↖'[Math.round(((k.a + 2 * Math.PI) % (2 * Math.PI)) / (Math.PI / 4)) % 8]], ['A la nave', m(H0.d)], ['Cuesta', num(q.pitch * 57.3) + '°'], ['Recorrido', num(q.odo / 1000, 2) + ' km', 1], ['Batería', num(q.bat, 1) + ' %', 1], ['Más rápido', num(q.top * 3.6, 1) + ' km/h', 1]); app.rows = rows; } else
    app.rows = (acts.a ? acts.a.rows(acts) : [...rows, ...extras(craft, f, d)]).map(unit1969); compare();
    $('#read').innerHTML = app.rows.filter(hojas.pinned).map(([a, b, , bad]) => `<span>${a}</span><b${bad ? ' class="bad"' : ''}>${b}</b>`).join('');
    if (frame % 30 === 0 && (!craft.landed || !app.trail.length)) app.trail.push([craft.t, f.alt, f.vh]);
  }
  $('#hand5').hidden = app.auto || !sighting(); $('#hand4').hidden = !(!app.auto && craft.lv?.cmcGuid && craft.stack !== 'CM' && !craft.ended && crew?.done.v46); $('#hand2').hidden = app.auto || !craft.apollo || !(craft.phase === 'dock' || craft.phase === 'redock') || craft.stack !== 'CSM' || craft.docked || craft.destroyed; $('#hand3').hidden = !(craft.apollo && craft.phase === 'launch' && craft.abortT == null && !craft.ended && !craft.destroyed);
  const red = !!(craft.stage && !craft.dark && craft.guid === 'pgns' && craft.scenario === 'descent' && !craft.landed && !craft.staged && craft.mode === 'auto' && d.prog === '64' && craft.agc.erasable[app.sym.FLAGWRD6] & 0o40); app.redes = red; $('#lpd').hidden = !red; view.aimAt = red ? craft.where(app.sym) : null; if (red && app.aim0) { const q = Math.hypot(...craft.aim(app.sym.LAND).map((x, i) => x - app.aim0[i])); if (q > 40) { app.aim0 = null; banner(`El punto se ha movido ${num(Math.round(q / 10) * 10)} m`); } } else app.aim0 = null;
  { const R = $('.read').getBoundingClientRect(), Q = $('.viewbox').getBoundingClientRect(); view.hud = R.width ? [R.right - Q.left + 8, R.bottom - Q.top] : null; }
  radar.update(craft, !!(craft.rr?.on && craft.rdv && craft.staged && !craft.landed && !craft.destroyed && !craft.fail?.agc && !acts.a && $('#result').hidden && craft.rdv.stage !== 'done'), unit1969);
  $('#orb').hidden = !partner(craft) || (red && !mapOn) || (!mapOn && !app.auto && craft.scenario === 'descent' && !craft.staged && craft.altitude() < 400) || craft.dark && !craft.guid || !!view.drive || !!view.eva; if (mapOn && $('#orb').hidden) app.orbit(false); $('#gmbl').hidden = !(craft.tecla && running(craft.agc.erasable)); $('#cam').hidden = !!craft.tecla || mapOn || red || !!craft.bench || app.id === 'csm' || !!acts.a; $('.crewrow').hidden = !app.crew || !!view.drive || !!acts.a; if (acts.a) for (const h of ['#hand', '#hand2', '#hand4', '#hand5']) $(h).hidden = true; document.documentElement.classList.toggle('lesson', !!goals.text());
  $('.viewbox').classList.toggle('rayo', acts.name === 'm6');
  $('#hand7').hidden = !view.drive || !!view.drive.foot; $('#go').hidden = !(view.eva && !view.drive && !acts.a && craft.flight >= 15); $('#foot').hidden = !(view.eva && !view.drive && !acts.a && craft.stage && craft.landed);
  if (view.drive && !view.drive.foot) { view.dest = goals.dest; const got = goals.arrived(); if (got) { sound.quindar(); banner(`${got[2]}. ${got[3]}`); if (goals.at >= goals.list.length) { mark(app.id.replace(/(pdi|final)$/, 'rover'), 0); } } }
  crisis.update(craft, d); const ls = goals.update(craft, d); teach(ls); if (ls) { sound.quindar(); if (ls === 'fin') setTimeout(() => lessonCard(craft), craft.landed ? 1500 : 400); else banner('Bien hecho'); }
  $('#hand').hidden = app.auto || !!acts.a || !!craft.crisis || !craft.stage || craft.scenario !== 'descent' || craft.landed || craft.staged || !(craft.guid === 'ags' || (!craft.dark && ['64', '65', '66', '67'].includes(d.prog)));
  if (!$('#hand').hidden) { const t = craft.contact ? 'Parar motor' : 'Quitar deriva', b = $('#nodrift'); if (b.textContent !== t) b.textContent = t; b.setAttribute('aria-pressed', !!app.still); } view.hints = prefs.sitios;
  hojas.update();
  const noun = NOUNS.find((n) => n[0] === d.nounRaw && (!n[3] || n[3] === L));
  const pn = PROGRAM_NAMES(rom)[d.prog];
  let m = pn ? `P${d.prog}: ${pn}.` : '';
  if (d.nounRaw === '09' && /\d{5}/.test(d.r1)) { const c = d.r1.trim().slice(-4); m += ` Alarma ${c}: ${ALARMS[c] || (c === '0000' ? 'ninguna' : 'consulta la lista de alarmas')}.`; } else if (d.verbRaw !== '88') { const v = prefs.words && readout(rom, d, app.nasa); if (v) m += ` ${v}.`; else if (noun) m += ` N${d.nounRaw}: ${noun[1]}.`; }
  if (craft.destroyed) m = 'Sin alimentación.'; if (craft.dark) m = craft.fail?.agc ? 'El ordenador principal no responde.' : 'Ordenador apagado, para ahorrar corriente.';
  if ($('#meaning').textContent !== m) $('#meaning').textContent = m;
  // consejo de la tripulación
  let t = '', act = null;
  if (crew) {
    act = crew.queue.length || queue.length ? null : crew.next();
    if (act && !act.keys && !act.do) t = act.text; else if (app.auto) t = app.lastAct && craft.t - app.lastAct.t < 9 ? app.lastAct.text : act ? act.text : idle(d, craft);
    else t = act ? act.text : idle(d, craft);
  } else t = craft.bench ? 'Banco de pruebas. Prueba V35 ENTR para encender todas las lámparas, o V16 N36 ENTR para ver el reloj.' : 'Collins espera en órbita. Prueba V37 E 00 E y después V16 N20 ENTR, o mueve la nave con la palanca.';
  if (craft.rec) t = tell(craft.rec);
  if (acts.a) { t = acts.a.text(acts); act = null; } else if (view.drive) t = `Destino: ${goals.dest[2]}. Palanca arriba para avanzar y a los lados para girar. Frena antes de las curvas.`; const lt = goals.text(d); if (lt) t = lt;
  t = nom(t); if (t !== stepText) { $('#step').textContent = t; stepText = t; }
  suggested = act; const b = $('#do'); b.hidden = app.auto || !act || (!act.keys && !act.do) || (!!goals.lesson && (app.id !== 't13' || act.do === 'mark'));
  if (!b.hidden) { const k = act.keys ? 'Teclear ' + pretty(act.keys) : { stageabort: 'ABORT STAGE', guid: 'GUID CONT a AGS', scs: 'SC CONT a SCS', agsabort: 'ABORT', auto: 'Poner AUTO', arm: 'Armar motor', stop: 'Apagar motor', sep: 'Separar la nave', smsep: 'Soltar el módulo de servicio', optman: 'Óptica en manual', mark: 'Centrar y marcar', radio: 'Aceptar las órdenes', mark0: 'Calibrar y marcar', lvguid: 'LV GUIDANCE a CMC', cut: 'Cortar el motor', stage2: 'Soltar la segunda etapa', abort: 'ABORTAR', stage: 'Separar etapa', drop: 'Soltar etapa de descenso', rr: 'Encender el radar', plan: 'Copiar las horas', leap: 'Adelantar hasta entonces', burn: '¡Encender!', brake: 'Empezar a frenar', start: 'START' }[act.do]; if (b.textContent !== k) b.textContent = k; }
}
export const pretty = (s) => s.replace(/[A-Z]\d*/g, (w) => ({ E: ' ENTR ', P: 'PRO ', R: 'RSET ', K: 'KEY REL ', C: 'CLR ' }[w[0]] ?? w[0]) + w.slice(1) + ' ').replace(/\s+/g, ' ').trim();
function idle(d, c) {
  if (c.destroyed && c.end) return 'Señal perdida, a su hora. Los sismómetros toman el relevo.'; if (c.destroyed) return 'Señal perdida. Retrocede 30 segundos y prueba otra cosa.';
  if (app.crew?.run) return d.prog === '20' ? 'P20: la nave apunta al Eagle y sigue su órbita. Espera marcas o distancias por radio.' : d.comp || !d.flashing ? 'El ordenador está calculando. Algunas cuentas le llevan más de un minuto.' : '';
  if (c.tank) { const x = c.met - 201293; return x < 0 ? 'Todo en orden, camino de la Luna. Swigert remueve los tanques de oxígeno, como cada día.' : x < 120 ? 'Los propulsores disparan solos: el ordenador corrige el empuje del oxígeno que escapa por el costado.' : 'Dos células de combustible sin oxígeno. Mira los buses A y B en los datos.'; }
  if (c.docked && c.stage) return c.burn?.off != null ? 'El motor ha cumplido. Ahora toca ahorrar agua y corriente durante tres días.' : 'El Aquarius espera la hora del encendido. Puedes acelerar el tiempo.';
  if (c.phase === 'coast') return 'En caída libre. Elige un programa en la pestaña Programas.';
  if (!c.apollo && !c.stage) return 'Collins espera en órbita. Elige un programa en la pestaña Programas, o mueve la nave con la palanca.';
  if (c.apollo) return apolloIdle(d, c);
  if (c.end) return c.leap ? 'El Falcon cae sin motor. El tiempo corre deprisa hasta el final.' : c.end.cut != null ? 'Ordenador en P00, sin nada que hacer. La órbita ya corta el suelo.' : d.prog === '27' ? 'P27: cada pulsación llega por radio. Mira la luz UPLINK ACTY.' : 'Nadie a bordo. Houston teclea desde la Tierra.';
  if (c.stage && c.guid === 'ags' && !c.landed) return c.orbit ? 'El AGS ha cortado el motor: estáis en órbita. Collins puede ir a buscaros.' : c.staged ? 'El AGS guía la etapa de ascenso con su propio programa hasta una órbita de 18 km.' : c.abort ? 'El AGS os lleva a la órbita con el motor de descenso, a pleno gas.' : c.mode === 'hold' ? 'El AGS mantiene la actitud. La palanca gira la nave; con «Frenar» y «Bajar más» mueves los gases.' : 'El AGS mantiene la nave quieta. No sabe aterrizar: vuela a mano o aborta.';
  if (c.leap) return 'Las dos naves siguen sus órbitas. El tiempo corre deprisa hasta el próximo paso.'; if (c.rdv?.stage === 'done') return 'Junto al Columbia. Solo queda acoplarse.'; if (app.crew?.chasing) return 'El ordenador trabaja en el encuentro con el Columbia.';
  if (c.staged && c.abort) return c.orbit ? 'El Eagle ha vuelto a la órbita. Collins puede ir a buscarlo.' : 'P71: el programa de aborto lleva la etapa de ascenso de vuelta a la órbita.';
  if (d.prog === '70') return 'P70: aborto con el motor de descenso a pleno gas. Si se agota, ABORT STAGE.';
  if (c.landed && c.touchdown) return c.touchdown.ok ? 'El Eagle está en la superficie.' : 'La nave está dañada, pero el ordenador sigue en marcha.';
  if (c.scenario === 'ascent') return c.landed ? 'Cuenta atrás para el despegue. El ordenador encenderá el motor a la hora fijada.' : c.thrust ? 'P12 guía el ascenso. La nave se inclina para ganar velocidad horizontal.' : 'Motor apagado. La etapa de ascenso está en órbita.';
  if (d.prog === '66' && app.auto) return c.mode === 'auto' ? 'P66: el ordenador frena la deriva y la tripulación elige la bajada con el interruptor ROD.' : 'P66: el comandante quita la deriva con la palanca y baja a toques de ROD. Desactiva Auto para llevarla tú.';
  return { 63: c.thrust > 5000 ? 'P63: el motor frena la nave. El ordenador decide el empuje y la actitud cada dos segundos.' : 'P63: cuenta atrás para el encendido. El ordenador apagará la pantalla unos segundos antes.',
    64: 'P64: la nave se endereza y la tripulación ve el lugar. El ángulo LPD señala en la ventanilla dónde vais a caer.', 65: 'P65: descenso vertical automático, a tres pies por segundo.',
    66: 'P66: tú mandas en la actitud con la palanca y en la bajada con el interruptor ROD.' }[d.prog] || '';
}
function apolloIdle(d, c) {
  const h = c.altitude();
  if (c.abortT != null) return c.landed ? c.rec ? tell(c.rec) : 'La cápsula flota en el mar. Tripulación a salvo.' : c.les ? 'La torre de escape tira de la cápsula con 65 toneladas de empuje.' : c.chute ? 'Paracaídas abiertos.' : 'La cápsula cae. Los paracaídas se abren solos a 7.300 metros.';
  if (c.phase === 'launch') return c.fixed ? 'P02: el girocompás mantiene la plataforma alineada mientras la Tierra gira.' : c.ended ? 'En órbita. El ordenador ha medido la subida entera con sus acelerómetros.' : { S1: 'Primera etapa: cinco motores F-1. En pantalla, N62: velocidad en pies por segundo, velocidad vertical y altura en décimas de milla.', S2: c.inter ? c.marks.ign2 !== undefined ? `El anillo entre etapas sigue puesto a propósito. Se suelta 30 segundos después de separar la primera etapa, cuando la segunda ya vuela derecha y no puede golpear los motores.${c.marks.sep1 !== undefined ? ` Faltan ${Math.max(0, Math.ceil(c.marks.sep1 + 30 - c.met))}.` : ''}` : 'Primera etapa fuera. Encienden los cinco motores J-2.' : 'Segunda etapa: cinco motores J-2 de hidrógeno. El guiado del cohete busca la órbita; el ordenador vigila.', S4: 'Tercera etapa: un solo J-2 hasta la órbita de 185 km.' }[c.stack];
  if (c.lv?.sc && c.engines) return 'El ordenador de la nave gobierna el Saturn V.'; if (c.phase === 'tli' && c.held && !c.ended) return 'Inyección cancelada. El LVDC vuelve a la base de tiempo 5.';
  if (c.phase === 'tli') return c.ended ? c.dead ? 'Sin velocidad suficiente: la nave volverá a caer hacia la Tierra.' : 'Velocidad de escape casi exacta. La Luna está a tres días.' : c.engines ? 'La tercera etapa empuja. De 28.000 a 39.000 km/h.' : 'Cuenta atrás para el segundo encendido de la tercera etapa.';
  if (c.phase === 'dock' || c.phase === 'redock') return c.extracted ? 'Módulo lunar extraído. El tren completo sigue hacia la Luna.' : c.docked ? 'Doce pestillos cerrados. Las dos naves son una.' : '';
  if (c.phase === 'rte') return c.homing ? 'P62: a la espera.' : c.ended ? 'Ya caéis hacia la Tierra.' : c.thrust ? 'P40: el motor principal os da la vuelta. En R1, el tiempo que falta; en R2, la velocidad por ganar.' : d.prog === '37' ? 'P37: el ordenador integra la órbita de vuelta. Tarda un par de minutos: es su cálculo más pesado.' : 'P40: cuenta atrás para el encendido.';
  if (c.phase === 'burn') return c.ended ? 'Maniobra terminada.' : c.thrust ? 'P40: el autopiloto mueve la tobera para apuntar el empuje. En R1, el tiempo que falta; en R2, la velocidad por ganar.' : c.met > c.ignT + 2 ? 'El motor no responde. No hay repuesto.' : 'P40: cuenta atrás para el encendido.';
  if (c.phase === 'entry' && c.fail.agc && !c.chute && !c.landed) return c.scs ? 'Sin ordenador. La cinta del EMS lleva la cuenta de las g, la velocidad y las millas. Ábrela en «EMS».' : 'Nadie gobierna la cápsula. Pasa SC CONT a SCS.';
  if (c.phase === 'entry') return c.landed ? c.rec ? tell(c.rec) : 'Amerizaje.' : c.chute ? c.chute.mt ? 'Tres paracaídas principales: 32 km/h.' : 'Paracaídas de frenado.' : ({ 63: 'P63: el escudo por delante, a la espera de las primeras 0,05 g.', 64: 'P64: el ordenador gira la cápsula para mantener la deceleración.', 65: 'P65: subida controlada para alargar el alcance.', 66: 'P66: fase balística.', 67: h > 20000 ? 'P67: guiado final. En R1, el alabeo que pide; en R2 y R3, el error lateral y de alcance.' : 'P67: guiado terminado. N67 da la distancia al objetivo, la latitud y la longitud.' }[d.prog] || '');
  return '';
}
const nextOf = (id) => { const f = SCENARIOS[id].flight; if (f) { const k = Object.keys(SCENARIOS).filter((x) => SCENARIOS[x].flight === f && !SCENARIOS[x].dare && !SCENARIOS[x].stunt && !x.endsWith('final') && x !== 'a13pdi'), i = k.indexOf(id.replace('final', 'pdi')), n = i < 0 ? null : k[i + 1]; return n ? [n, 'Siguiente capítulo de esta misión.'] : null; } if (id === 'xinhibit') return ['tli2', 'El LVDC ya ha calculado la siguiente ventana. Vuelta y media después, otra vez sobre el Pacífico.']; if (id === 'tli2') return VOYAGE[2]; if (id === 'rte') return ['rteentry', 'Trece horas de caída libre después. Houston ha corregido la posición por radio, con P27.']; const i = VOYAGE.findIndex(([k]) => k === id || (k === 'pdi' && ['p64', 'final', 'early', 'alarm'].includes(id))); return i >= 0 ? VOYAGE[i + 1] : null; };
function events(d) {
  const { craft: c, said, sym } = app;
  const once = (k, t, bad) => { if (!said[k]) { said[k] = 1; banner(t, bad); sound.quindar(); } };
  if (c.apollo) {
    while (c.news.length) { const [t, bad] = c.news.shift(); banner(t, bad); if (!bad) sound.quindar(); }
    const loud = c.stack + (c.les ? 'l' : '') + (c.dropped?.length || 0) + (c.docked ? 'd' : '') + (c.extracted ? 'e' : ''); if (said.loud && said.loud !== loud) c.docked && !said.dk ? (said.dk = 1, sound.thud()) : sound.bang(); said.loud = loud;
    if (c.destroyed && !said.boom) { said.boom = 1; sound.crash(); setSpeed(1); }
    if (c.landed && !c.destroyed && !said.thud) { said.thud = 1; sound.thud(); setSpeed(1); }
    const w = { launch: 60, tli: 12, dock: 40, redock: 6, burn: 34, rte: 34, entry: 8, coast: 1 }[c.phase];
    if ((c.destroyed && c.t > (c.touchdown?.t ?? 0) + 4) || (c.ended && c.met > c.ended + w) || (c.held && c.met > c.held + 45) || (c.abortT != null && c.landed && c.t > c.touchdown.t + 5) || (c.phase === 'burn' && c.fail.sps && c.met > c.ignT + 240)) result(c);
  }
  if (c.docked && c.stage) { if (c.burn?.on != null) once('ign', 'Encendido: el Aquarius empuja a las dos naves'); if (c.burn?.off != null) once('cut', 'Corte automático del motor'); if (c.crewOver && c.t > c.crewOver + 12) result(c); }
  else if (c.stage) {
    if (c.thrust > 1000 && !c.landed) once('ign', c.staged ? 'Despegue desde la Base Tranquilidad' : 'Encendido del motor de descenso');
    if (c.contact && !c.staged && c.scenario !== 'ascent' && !c.landed) once('contact', 'Luz de contacto');
    if (c.news) { banner(c.news, true); c.news = null; }
    if (c.end) { if (d.prog === '27') once('e27', 'Houston escribe P99 en la memoria del ordenador'); if (d.prog === '99') once('e99', 'P99 en marcha: un programa llegado por radio'); if (c.end.on != null) once('eon', 'Encendido: cuatro propulsores frenan la nave'); if (c.end.cut != null) once('ecut', 'Corte automático'); if (c.leap) once('eleap', 'Veintitantos minutos de caída'); if (said.eleap && !c.leap && !c.landed && c.altitude() < 60000) once('elow', 'Últimos segundos'); }
    if (c.sep) once('sep' + c.sep, 'Etapa de descenso separada. Motor de ascenso.');
    if (c.destroyed && !said.boom) { said.boom = 1; sound.crash(); setSpeed(1); }
    if (c.touchdown && c.landed && !c.destroyed && !said.thud) { said.thud = 1; sound.thud(); if (app.speed > 1) setSpeed(1); }
    if (c.touchdown && c.landed && c.t > c.touchdown.t + (c.destroyed ? 4 : 5)) result(c);
    if (c.sep && !c.end && !c.landed && c.thrust === 0 && c.altitude() > 15000 && c.t > c.sep + 60) { c.orbit = true; if (!said.saved) { said.saved = 1; result(c); } }
    if (c.rdv) { c.rdv.t0clock ??= agcTime(c.agc); if (c.rr.good) once('rrgood', 'Radar enganchado al Columbia'); if (c.rdv.stage !== said.rdv) { said.rdv = c.rdv.stage; if (STAGES[c.rdv.stage] && c.rdv.stage !== 'search') banner(STAGES[c.rdv.stage]); if (c.rdv.stage === 'brake' || c.rdv.stage === 'done') sound.quindar(); } if (c.rdv.stage === 'done' && !said.met) { said.met = 1; app.orbit(false); setSpeed(1); said.card = 0; setTimeout(() => { if (app.craft === c) result(c); }, 6000); } }
    if (c.guid === 'ags' && c.abort === 'descent' && !c.staged && !c.landed && c.ags.wasOn && !c.ags.engine && c.altitude() > 12000) { c.orbit = true; if (!said.saved) { said.saved = 1; result(c); } }
    if (c.scenario === 'ascent' && !c.landed && c.liftoff && c.thrust === 0 && c.t > c.liftoff + 60) { c.orbit = true; once('orb', 'En órbita lunar, camino del Columbia'); if (c.t > c.liftoff + 60 && ++said.orbN > 40) result(c); said.orbN ||= 1; }
    for (const p of ['64', '65', '66']) if (d.prog === p && !c.landed) once('p' + p, { 64: 'P64: lugar de alunizaje a la vista', 65: 'P65: descenso vertical', 66: 'P66: mando semimanual' }[p]);
    const f = c.agc.erasable[sym.FAILREG]; if (f !== app.fail) { app.fail = f; const k = (f & 0o3777).toString(8).padStart(4, '0'); if (f) banner(`Alarma de programa ${k}. ${ALARMS[k] || ''}`, true); }
  }
}
// Mejores notas y misiones acabadas, en este dispositivo
app.forget = () => { best = {}; try { localStorage.removeItem('marcas'); } catch { /* */ } badges(); };
let best = {}; try { best = JSON.parse(localStorage.getItem('marcas') || '{}') || {}; } catch { /* sin almacenamiento */ }
const mark = (id, n) => { const old = best[id]; if (app.altered) return old; // con el programa modificado no hay récord
  if (old === undefined || n > old) { best[id] = n; try { localStorage.setItem('marcas', JSON.stringify(best)); } catch { /* sin almacenamiento */ } } return old; };
const badges = () => { for (const b of mlist.querySelectorAll('.mi[data-id]')) { const v = best[b.dataset.id]; let s = b.querySelector('.hecho'); if (v === undefined) { s?.remove(); continue; } if (!s) b.prepend(s = el('i', { class: 'hecho' })); s.textContent = v ? 'Tu mejor nota: ' + num(v, 1) : 'Completada'; } };
/** La instructora lee el paso en curso, una vez. Tocar el texto lo repite. */
let taught = ''; const teach = (ls, again) => { const L = goals.lesson; if (!L || home.open) return; const k = goals.over ? (ls === 'fin' ? 'fin' : taught.split('_')[1]) : goals.step + 1, key = `${app.id}_${k}`; if (key === taught && !again) return; taught = key; voices.lesson(key); };
$('#step').onclick = () => { if (goals.lesson && !goals.over) teach(null, true); };
/** Final de una lección: qué se ha aprendido y la siguiente. */
function lessonCard(c) {
  const id = app.id, L = goals.lesson, r = $('#result'), nx = 't' + (+id.slice(1) + 1), go = (t, f, k) => el('button', { class: 'btn small' + (k ? ' go' : ''), onclick: () => { r.hidden = true; f(); } }, t); if (!L || r.dataset.for === id + c.t) return; app.said.card = 1; mark(id, 0);
  r.classList.remove('bad'); r.replaceChildren(el('h2', { id: 'rt' }, 'Lección superada'), el('p', {}, L.end), el('div', {}, ...(SCENARIOS[nx] ? [go('Sigue: ' + SCENARIOS[nx].title.replace(/^\d+\. /, ''), () => start(nx), 1)] : [go('Aterriza de verdad', () => start('final'), 1), go('Desafíos', () => { $('#pick').onclick(); pickMode(dares); })]), go('Repetir', () => start(id)), go('Cerrar', () => {}))); hojas.clear(); r.hidden = false; $('#banner').hidden = true;
}
/** Final de un desafío con programa de emergencia. */
function crisisCard({ h, p, pts, bad }) {
  const r = $('#result'), id = app.id, nx = { c8: 'c9', c10: 'c9', c9: 'c11', c11: 'c8' }[id], go = (t, f, k) => el('button', { class: 'btn small' + (k ? ' go' : ''), onclick: () => { r.hidden = true; f(); } }, t); app.said.card = 1; pts = Math.round(pts * 10) / 10;
  if (bad) p += ' Desafío fallado.'; else { const old = mark(id, pts); if (old !== undefined) p += old && pts > old ? ` Mejoras tu ${num(old, 1)}.` : ` Tu mejor nota: ${num(Math.max(old, pts), 1)}.`; }
  $('#banner').hidden = true; r.classList.toggle('bad', bad); r.replaceChildren(el('h2', { id: 'rt' }, bad ? h : `${h}: ${num(pts, 1)} sobre 10`), el('p', {}, p), el('div', {}, ...(bad ? [go('Repetir', () => start(id), 1)] : [go('Sigue: ' + SCENARIOS[nx].title, () => start(nx), 1), go('Repetir', () => start(id))]), go('Qué hay de verdad', () => home.show('wiki', 'houston')), go('Más desafíos', () => { $('#pick').onclick(); pickMode(dares); }), go('Cerrar', () => {}))); hojas.clear(); r.hidden = false;
}
/** Los primeros pasos, con la voz de aquel día si la hay. */
function goOut(c, quiet) {
  c.stopped = true; c.arm(false); $('#result').hidden = true; clearTimeout(app.nextT); view.eva = true; view.mode = 'auto'; $('#cam').textContent = 'Vista: automática'; view.touched = true; view.zoom = 1.05; const f = c.body[2], up = unit(c.r), n = unit([-(up[1] * up[0]), 1 - up[1] * up[1], -(up[1] * up[2])]), a = [n[1] * up[2] - n[2] * up[1], n[2] * up[0] - n[0] * up[2], n[0] * up[1] - n[1] * up[0]].map((x) => -x);
  view.az = Math.atan2(dot(f, n), dot(f, a)) + 2.25; view.el = 0.13; if (!app.speed) setSpeed(1); wake(); const F = c.flight || 11, id = { 11: 'paso', 14: 'a14paso', 15: 'a15paso' }[F]; if (id && sound.on && !quiet && !voices.fic) setTimeout(() => voices.solo(id), 900);
  if (!quiet) banner(`${F === 13 ? 'Lovell y Haise' : F === 11 ? 'Armstrong y Aldrin' : FLIGHTS[F].crew[0] + ' y ' + FLIGHTS[F].crew[2]} en la superficie`);
}
function result(c) {
  if (acts.a || SCENARIOS[app.id].stunt || app.said.card || (goals.lesson && (goals.over || (c.landed && !c.damaged && !c.destroyed)))) return; app.said.card = 1;
  const T = c.touchdown, r = $('#result'), sp = (v) => num(Math.abs(v), 1) + ' m/s';
  let h, p, bad = false, pts = 0, pic = null;
  if (c.apollo) [h, p, bad] = apolloResult(c, T, sp);
  else if (c.end) [h, p, pic] = endResult(c, T);
  else if (c.docked) { const b = c.burn, ft = b.dv / 0.3048; h = 'Rumbo al Pacífico'; p = `${num(b.off - b.on)} segundos de motor y ${num(ft, 1)} pies por segundo, contando los propulsores de menos. Houston pedía 861,5 en 264 segundos. El regreso se acorta unas diez horas, y los víveres llegan.`; }
  else if (c.rdv?.stage === 'done') { const b = c.rdv, s = b.end - b.t0clock; h = 'Junto al Columbia'; p = `A ${num(len(sub(c.csm.r, c.r)))} metros y quietos, ${Math.floor(s / 3600)} h ${Math.floor(s / 60) % 60} min después de empezar a buscarlo. ${b.burns.length} encendidos calculados por el ordenador original y ${num(b.used)} m/s gastados. Armstrong y Aldrin tardaron unas tres horas y media.`; }
  else if (c.scenario === 'ascent' && c.orbit) { h = 'En órbita lunar'; p = `El Eagle vuela a ${num(c.altitude() / 1000, 1)} km de altura y ${num(len(c.v))} m/s. Ahora toca alcanzar al Columbia.`; }
  else if (c.orbit) { h = 'De vuelta en órbita'; p = `El Eagle se ha salvado a ${num(c.altitude() / 1000, 1)} km de altura, con ${c.guid === 'ags' ? 'el sistema de aborto AGS, que nunca hizo falta' : 'un programa de aborto que nunca se usó'} en una misión.${app.crew?.chasing ? ' Ahora, a buscar al Columbia con el radar.' : ' Con el ordenador principal muerto, será el Columbia quien venga.'}`; }
  else if (c.destroyed) { bad = true; h = 'Nave destruida'; p = `Impacto a ${sp(T.vs)} de caída y ${sp(T.hs)} de lado, con ${num(T.tilt)}° de inclinación. El ordenador se ha quedado sin corriente.`; }
  else if (c.damaged) { bad = true; h = 'Aterrizaje duro'; p = `${sp(T.vs)} de caída, ${sp(T.hs)} de lado y ${num(T.tilt)}° de inclinación. El tren ha cedido, pero estáis vivos y el ordenador funciona.`; }
  else { const n = Math.max(1, 10 - Math.max(0, -T.vs - 0.9) * 2.2 - T.hs * 2.5 - T.tilt * 0.12); pts = Math.round(n * 10) / 10; h = `Alunizaje: ${num(n, 1)} sobre 10`; p = `${sp(T.vs)} de caída, ${sp(T.hs)} de lado y ${num(T.tilt, 1)}° de inclinación. Quedan ${num(T.prop)} kg de combustible.${c.flight && c.flight !== 11 ? '' : ' Armstrong tocó con unos 350.'}`; }
  if (goals.dare) verdict(bad, bad ? 0 : goals.dare.note(c, T, goals.ring)[0]);
  if (goals.dare) { if (bad) p += ' Desafío fallado.'; else { const [n, t] = goals.dare.note(c, T, goals.ring); pts = Math.max(0.1, Math.round(Math.min(10, n) * 10) / 10); h = `Desafío: ${num(pts, 1)} sobre 10`; p = t; } }
  if (!bad) { const old = mark(app.id, pts); if (pts && old !== undefined) p += old && pts > old ? ` Mejoras tu ${num(old, 1)}.` : ` Tu mejor nota: ${num(Math.max(old, pts), 1)}.`; }
  const out = c.stage && c.landed && !bad && c.scenario === 'descent';
  const go = (t, f) => el('button', { class: 'btn small', onclick: () => { r.hidden = true; f(); } }, t);
  $('#banner').hidden = true; r.classList.toggle('bad', bad); const nx = !bad && !(c.orbit && (c.scenario === 'descent' || c.rdv?.stage === 'done')) && !goals.dare && !goals.lesson && nextOf(app.id); r.replaceChildren(el('h2', { id: 'rt' }, nom(h)), ...(pic ? [pic] : []), el('p', {}, nom(p)), ...(nx ? [el('p', { class: 'nx' }, nx[1])] : []), el('div', {}, ...(nx ? [el('button', { class: 'btn small go', onclick: () => { r.hidden = true; start(nx[0]); } }, 'Sigue: ' + SCENARIOS[nx[0]].title)] : []), ...(out ? [el('button', { class: 'btn small go', onclick: () => goOut(c) }, 'Salir a la superficie')] : []), ...(app.crew?.chasing && c.rdv?.stage !== 'done' && !goals.dare ? [el('button', { class: 'btn small go', onclick: () => { r.hidden = true; if (!app.auto) { app.auto = true; $('#auto').checked = true; } app.orbit(true); if (app.speed < 4) setSpeed(4); } }, 'Buscar al Columbia')] : []), ...(c.rdv?.stage === 'done' && (c.flight || 11) === 11 ? [el('button', { class: 'btn small go', onclick: () => { r.hidden = true; start('redock'); } }, 'Sigue: acoplarse')] : []), ...(app.id === 'ascent' && c.orbit && c.rdv?.stage !== 'done' ? [go('Persigue tú al Columbia', () => start('m3'))] : []), ...(app.id === 'entry' && !bad ? [go('Hazla a mano', () => start('m1'))] : []), ...(c.orbit || (c.apollo && !bad) ? [] : [go('Retroceder 30 s', () => back())]), go('Repetir', () => start(app.id)), go('Otra misión', () => home.show('misiones')), go(c.rec && !c.rec.done ? 'Ver el rescate' : 'Cerrar', () => { clearTimeout(app.nextT); }))); hojas.clear(); r.hidden = false; clearTimeout(app.nextT);
  if (nx && app.tour && app.auto) app.nextT = setTimeout(() => { if (!r.hidden) { r.hidden = true; start(nx[0]); } }, 12000);
}
/** El módulo lunar, estrellado a propósito. */
function endResult(c, T) {
  const q = c.place(), km = len([q[0] - (c.land?.[0] || 0), q[1] - (c.land?.[1] || 0), 0]) / 1000, b = c.end;
  return ['Impacto en la Luna', `${num(Math.hypot(T.vs, T.hs))} m/s, con ${num(Math.atan2(-T.vs, T.hs) * 57.29578, 1)}° de inclinación, a ${num(km)} km de los instrumentos del Apolo 15. ${b.cut ? `${num(b.cut - b.on)} segundos de empuje, con un programa que llegó por radio. ` : ''}En la realidad fueron 83 segundos, 1.700 m/s, 3,2° y 93 km. El sismograma es una recreación.`, seismogram(km)];
}
function apolloResult(c, T, sp) {
  const o = () => { const mu = c.earth ? 3.986004418e14 : 4.9028e12, R = c.earth ? R_EARTH : c.moonRadius, E = dot(c.v, c.v) / 2 - mu / len(c.r), H = Math.hypot(c.r[1] * c.v[2] - c.r[2] * c.v[1], c.r[2] * c.v[0] - c.r[0] * c.v[2], c.r[0] * c.v[1] - c.r[1] * c.v[0]), a = -mu / 2 / E, e = Math.sqrt(Math.max(0, 1 - H * H / mu / a)); return [(a * (1 + e) - R) / 1000, (a * (1 - e) - R) / 1000]; };
  if (c.destroyed) return T?.crash ? ['Choque', `Contacto a ${sp(T.vs)}. Las dos naves se han roto.`, true] : ['Nave perdida', c.gload > 26 ? `La cápsula se ha roto a ${num(c.gload)} g.` : `Impacto a ${sp(T.vs)}.`, true];
  if (c.abortT != null) return ['Tripulación a salvo', `La cápsula ha caído al mar a ${sp(T.vs)}, después de soportar ${num(c.peakG, 1)} g. No habrá Luna, pero volvéis a casa. Este aborto nunca se usó en una misión.`, false];
  if (c.phase === 'launch') { if (c.dead) return ['Sin órbita', 'La tercera etapa no ha dado la velocidad necesaria.', true]; const [a, p] = o(); return ['En órbita terrestre', `${num(a, 1)} por ${num(p, 1)} km. El ordenador, midiendo solo con sus acelerómetros, lo ha calculado casi igual. El Apolo ${c.flight || 11} real quedó en ${FLIGHTS[c.flight || 11].orbit}.${c.lv?.cmcGuid ? ' Y lo has subido a mano, con el ordenador de la nave gobernando el Saturn.' : c.stack === 'S4' && c.lv?.lvdc.ModeCode26[16] ? ' Con la tercera etapa casi vacía, ya no se puede ir a la Luna.' : ''}`]; }
  if (c.phase === 'tli' && c.held && !c.ended) return ['Salida cancelada', 'El LVDC ha saltado a la secuencia 6C: motores de asiento parados, válvulas cerradas y vuelta a la base de tiempo 5. La nave sigue en órbita, intacta.'];
  if (c.phase === 'tli') return c.dead ? ['Inyección fallida', `La velocidad se ha quedado en ${num(len(c.v))} m/s. Tocará volver.`, true] : ['Camino de la Luna', `${num(len(c.v))} m/s tras ${num(c.marks.cut - c.marks.reign)} segundos de encendido.${c.flight ? '' : ' El real duró 347 y llegó a 10.834 m/s.'}`];
  if (c.phase === 'dock' || c.phase === 'redock') { const [v, off, ang] = c.dockV; return ['Acoplados', `Contacto a ${num(v, 2)} m/s, ${num(off * 100)} cm de desvío y ${num(ang, 1)}° de ángulo.`]; }
  if (c.tank) return ['El Odyssey se muere', `Queda una célula de combustible de tres y el oxígeno se escapa. El ordenador se ha rearrancado y ha mantenido la nave quieta gastando ${num(520 - c.smrcs)} kg de propulsores. Toca apagarlo todo y pasar al Aquarius.`];
  if (c.phase === 'rte') return ['De vuelta a casa', `${num(c.marks.spsoff - c.marks.sps)} segundos de motor. El ordenador ha elegido el rumbo, la hora y el lugar del amerizaje sin ayuda de la Tierra. Quedan ${num(c.sps)} kg de combustible.`];
  if (c.phase === 'burn') { if (c.fail.sps || !c.ended) return ['Sin motor', c.lem ? 'La Luna queda atrás. La trayectoria os devolverá hacia la Tierra sin haber entrado en órbita.' : 'Seguís en órbita lunar, sin forma de volver con el motor principal.', true]; if (c.lem || SCENARIOS[app.id].loi) { const [a, p] = o(); return ['En órbita lunar', `${num(a)} por ${num(p)} km.${c.flight ? '' : ' El Apolo 11 real quedó en 314 por 111.'}`]; } return ['Rumbo a la Tierra', `El motor ha dado ${num(c.marks.spsoff - c.marks.sps)} segundos de empuje y ya vais a ${num(len(c.v))} m/s. La gravedad lunar no puede reteneros.`]; }
  const [la, lo] = c.splash, km = Math.hypot((la - c.aim[0]) * 111.2, (lo - c.aim[1]) * 109); return ['Amerizaje', `A ${num(km, km < 20 ? 1 : 0)} km del ${c.fail.agc ? 'blanco, sin ordenador: con el EMS y la palanca' : 'punto que el ordenador llevaba grabado'}, a ${sp(T.vs)} y con un pico de ${num(c.peakG, 1)} g. ${c.fail.roll || c.fail.chute ? 'Con una avería de las serias.' : c.flight === 13 ? 'Los tres estáis en casa.' : c.marks.smsep !== undefined ? 'Sin Luna, pero en casa, con un programa que ninguna tripulación necesitó.' : c.flight ? 'La misión ha terminado.' : 'La misión ha terminado: ocho días, tres horas y dieciocho minutos.'}`];
}
setInterval(() => { app.prof = new Map(); app.samples = 0; }, 6000);
requestAnimationFrame((t) => { last = t; tick(t); });
// Menú de inicio. Un enlace directo a una misión lo salta
LAB.load();
const home = makeHome({ app, $, el, num, titles: (id) => SCENARIOS[id]?.title || '', start, setSpeed, sound, banner, missions: { root: mlist, pick: pickFor }, last: () => { try { const id = localStorage.getItem('mision'); return SCENARIOS[id] ? id : null; } catch { return null; } } });
$('#lab-on').onclick = () => home.show('lab'); app.home = home;
if (SCENARIOS[location.hash.slice(1)]) start(location.hash.slice(1)); else if (!home.route()) { history.replaceState(null, '', '#inicio'); home.route(); }
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) (async () => {
  const sw = navigator.serviceWorker, had = !!sw.controller; let used = false, going = false; addEventListener('pointerdown', () => { used = true; }, { once: true, capture: true });
  sw.addEventListener('controllerchange', () => { if (had && !going) { going = true; location.reload(); } });
  const r = await sw.register('sw.js', { updateViaCache: 'none' }), go = () => r.waiting?.postMessage('ya');
  // Si aún no has tocado nada, se actualiza sola; si estás volando, lo decides tú
  const offer = () => { if (!r.waiting || !had) return; if (!used && performance.now() < 30000) go(); else $('#upd').hidden = false; }; $('#upd').onclick = go; offer(); if (had) r.update().catch(() => {});
  r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', offer)); document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
})().catch(() => {});
// La pantalla no se apaga mientras corre la simulación
let lock = null; const awake = async () => { const want = prefs.awake && app.speed > 0 && !document.hidden; if (want && !lock) { lock = 'pide'; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { lock = null; } } else if (!want && lock?.release) lock.release(); };
if (navigator.wakeLock) { setInterval(awake, 5000); document.addEventListener('visibilitychange', awake); }
window.__app = app; app.press = press; app.type = type; app.start = start; app.setSpeed = setSpeed; app.view = view; app.wake = wake; app.refresh = () => { if (app.craft) { status(app.dsky.read()); drawDsky(); } }; applyPrefs(); app.back = back; app.sound = sound; app.voices = voices; app.master = master;
