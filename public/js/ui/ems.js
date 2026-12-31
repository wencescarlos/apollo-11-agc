import { app, el, num, banner } from '../app.js';
import { prefs } from './settings.js';
import { makeStick } from './panels.js';
/*
 * El panel del EMS: la cinta con las g frente a la velocidad, el contador de millas, las luces del pasillo y el indicador de sustentación.
 * El dibujo de la cinta es el patrón de vuelo de la NASA (img/ems.png, redibujado por NASSP): 0,06 puntos por pie/s y 28 por g, de 37.000 a 4.000 pies/s.
 */
const { min, max, abs, sin, cos, PI, round } = Math, PX = 1983 / 33000, GY = 28, X0 = 8, tape = new Image(); tape.src = 'img/ems.png';
const xOf = (v) => X0 + (37000 - v) * PX, yOf = (g) => 1 + g * GY;
const fit = (cv) => { const d = min(3, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return null; if (cv.width !== round(w * d) || cv.height !== round(h * d)) { cv.width = round(w * d); cv.height = round(h * d); } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return [g, w, h]; };
export function drawTape(cv, e) {
  const F = fit(cv); if (!F) return; const [g, w, h] = F, k = h / 292, pen = w * 0.36, sx = pen - xOf(e.v) * k; g.fillStyle = '#fbf2d5'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; if (tape.complete && tape.naturalWidth) g.drawImage(tape, sx, 0, 2006 * k, h);
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); const P = [...e.trace, ...(e.on ? [[e.v, e.g]] : [])]; if (P.length > 1) { g.strokeStyle = '#c22f1b'; g.lineWidth = 2.6; g.lineJoin = 'round'; g.beginPath(); P.forEach(([v, a], i) => g[i ? 'lineTo' : 'moveTo'](sx + xOf(v) * k, yOf(min(9.6, a)) * k)); g.stroke(); }
  const y = yOf(min(9.6, e.g)) * k; g.strokeStyle = '#1b2322aa'; g.lineWidth = 1; g.beginPath(); g.moveTo(pen, 0); g.lineTo(pen, h); g.stroke(); g.fillStyle = '#c22f1b'; g.beginPath(); g.arc(pen, y, 5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
  g.font = '600 13px Jost, sans-serif'; const t = num(e.g, 1) + ' g', tw = g.measureText(t).width + 10, ty = min(h - 26, max(16, y)); g.fillStyle = '#1b2322'; g.fillRect(pen - tw - 9, ty - 10, tw, 20); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(t, pen - tw / 2 - 9, ty + 5); g.restore();
}
function drawRsi(cv, bank) {
  const F = fit(cv); if (!F) return; const [g, w, h] = F, r = min(w, h) / 2 - 3, x = w / 2, y = h / 2; g.clearRect(0, 0, w, h); g.fillStyle = '#12181a'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#d8dedb'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i * PI / 12, l = i % 6 ? (i % 3 ? 5 : 8) : 12; g.moveTo(x + sin(a) * r * 0.97, y - cos(a) * r * 0.97); g.lineTo(x + sin(a) * (r * 0.97 - l), y - cos(a) * (r * 0.97 - l)); } g.stroke();
  g.font = '600 11px Jost, sans-serif'; g.fillStyle = '#d8dedb'; g.textAlign = 'center'; g.fillText('ARRIBA', x, y - r * 0.56); g.fillText('ABAJO', x, y + r * 0.68); g.save(); g.translate(x, y); g.rotate(bank); g.fillStyle = '#8dff7a'; g.beginPath(); g.moveTo(0, -r * 0.8); g.lineTo(r * 0.24, r * 0.42); g.lineTo(0, r * 0.26); g.lineTo(-r * 0.24, r * 0.42); g.fill(); g.restore();
}
/** Con lo que marca el aparato y nada más: qué dicen las líneas de trazos. */
export const verdict = (e) => { if (!e.on || e.g < 0.6 || e.v < 5000) return null; const p = e.potential, q = p / max(1, e.miles); return { p, side: q > 1.08 ? 1 : q < 0.92 ? -1 : 0 }; };
export const scSwitch = () => { const b = [['cmc', 'CMC'], ['scs', 'SCS']].map(([v, t]) => el('button', { 'data-v': v, onclick: () => { const c = app.craft; if (!c?.apollo || c.chute) return; const on = v === 'scs'; if (on === !!c.scs) return; c.setSCS(on); app.click?.(); banner(on ? 'SC CONT a SCS: manda tu palanca' : c.fail.agc ? 'SC CONT a CMC: ahí no hay nadie' : 'SC CONT a CMC: manda el ordenador', !on && c.fail.agc); } }, t)), e = el('div', { class: 'seg', role: 'group', 'aria-label': 'SC CONT, quién gobierna la cápsula' }, ...b); return { e, update() { const on = app.craft?.scs ? 'scs' : 'cmc'; for (const x of b) x.setAttribute('aria-pressed', x.dataset.v === on); } }; };
export function makeEms() {
  const cv = el('canvas', { class: 'cinta', role: 'img', 'aria-label': 'Cinta del EMS: g hacia abajo, velocidad en miles de pies por segundo' }), rsi = el('canvas', { class: 'rsi', role: 'img', 'aria-label': 'Hacia dónde apunta la sustentación' }), L = ['.05 G', 'LIFT UP', 'LIFT DOWN'].map((t) => el('i', {}, t)), mi = el('b'), say = el('p', { class: 'dice', 'aria-live': 'off' }), sw = scSwitch();
  const ml = el('small', {}, 'millas al blanco'), km = () => prefs.dsky === 'metros';
  const stick = makeStick(false, (x, y) => { stick.style.setProperty('--x', x * 30 + '%'); stick.style.setProperty('--y', '0%'); const c = app.craft; if (c?.scs) c.scs.stick = abs(x) < 0.12 ? 0 : x * abs(x); else if (abs(x) > 0.3 && c?.apollo) say.textContent = c.fail.agc ? 'La palanca no hace nada: SC CONT sigue en CMC, y el ordenador está muerto. Pásalo a SCS.' : 'La palanca no hace nada: manda el ordenador. Para girar tú, SC CONT a SCS.'; });
  let held = false; stick.addEventListener('pointerdown', () => { held = true; }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(k, () => setTimeout(() => { held = false; }, 2500));
  const e = el('div', { class: 'ems' }, el('div', { class: 'caja' }, cv, el('div', { class: 'luces' }, ...L, el('span', { class: 'millas' }, ml, mi)), say), el('div', { class: 'abajo' }, el('div', {}, stick, el('small', {}, 'Alabeo')), el('div', { class: 'sc' }, el('small', {}, 'SC CONT'), sw.e), el('div', {}, rsi, el('small', {}, 'Sustentación'))));
  return { e, update() {
    const c = app.craft, m = c?.ems; if (!m) return; drawTape(cv, m); drawRsi(rsi, c.bank); sw.update(); L[0].classList.toggle('on', m.on); L[1].classList.toggle('on', m.light > 0); L[2].classList.toggle('on', m.light < 0); mi.textContent = num(m.miles * (km() ? 1.852 : 1), 1); const lab = km() ? 'km al blanco' : 'millas al blanco'; if (ml.textContent !== lab) ml.textContent = lab;
    const v = verdict(m), t = !m.on ? `Ajustado con la cartilla: ${km() ? `${num(m.v0 * 0.3048)} m/s y ${num(m.miles0 * 1.852)} km` : `${num(m.v0)} pies/s y ${num(m.miles0)} millas`}. Arranca solo con las primeras 0,05 g.` : !v ? (m.v < 5000 ? 'Ya no queda velocidad que repartir.' : 'La raya roja es la tuya. Hacia abajo, más g.') : m.v > 26000 ? (km() ? 'Por encima de 7.900 m/s lo' : 'Por encima de 26.000 pies/s lo') + ' primero es no rebotar: busca unas 3 g.' : `Si mantienes estas g, ${v.p > 2000 ? km() ? 'más de 3.700' : 'más de 2.000' : num(v.p * (km() ? 1.852 : 1))} ${km() ? 'km' : 'millas'}. Faltan ${num(m.miles * (km() ? 1.852 : 1))}: ${v.side > 0 ? 'te pasas' : v.side < 0 ? 'no llegas' : 'clavado'}.`; if (say.textContent !== t && !(held && !c.scs)) say.textContent = t;
  } };
}
export function emsPanel(root) {
  const E = makeEms(), none = el('p', { class: 'note' }, 'El EMS se enciende en la reentrada, a 135 km de altura. Elige una reentrada, o la maniobra «Reentrada sin ordenador».'), all = el('div', {}, el('p', { class: 'note', style: 'margin-bottom:.7rem' }, 'El vigilante de la reentrada. No sabe nada del ordenador: mide las g, resta velocidad y millas, y lo raya en una cinta. Si el ordenador se equivocaba o moría, la tripulación bajaba con esto y la palanca.'), E.e,
    el('p', { class: 'note', style: 'margin-top:.8rem' }, 'Las curvas finas marcan lo deprisa que pueden cambiar las g: si tu raya cae más empinada que ellas, te pasarás de 10 g; si sube más empinada que las del principio, rebotas. Las de trazos son millas, en centenares: 1,5 son 150. Cuando tu raya cruza la línea con las millas que te faltan, mantén esas g.'));
  root.append(none, all); return { update() { const on = !!app.craft?.ems; none.hidden = on; all.hidden = !on; if (on) E.update(); } };
}
