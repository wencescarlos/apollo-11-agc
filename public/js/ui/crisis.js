import { el, num } from '../app.js';
import { makeStick, rod } from './panels.js';
import { prefs } from './settings.js';
import { needles, ghost, alive, SM_NAMES } from '../sim/crisis.js';
/*
 * Los mandos de los desafíos con programas de emergencia. La historia y las comprobaciones están en sim/crisis.js.
 */
const RAD = 57.29578, KEEP = (f) => { let h; const off = () => clearInterval(h); return { onpointerdown: (e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); off(); f(); h = setInterval(f, 380); }, onpointerup: off, onpointercancel: off, onclick: (e) => { if (e.detail === 0) f(); } }; };
/** Interruptor de varias posiciones. */
const seg = (name, list, get, set) => { const b = list.map(([v, t]) => el('button', { onclick: () => { set(v); draw(); } }, t)), draw = () => list.forEach(([v], i) => b[i].setAttribute('aria-pressed', get() === v)); return { e: el('div', { class: 'llave' }, el('small', {}, name), el('div', { class: 'seg', role: 'group', 'aria-label': name }, ...b)), draw }; };
export class Crisis {
  constructor(app, api) { Object.assign(this, { app, box: document.querySelector('#hand8'), view: document.querySelector('.viewbox'), ui: null }, api); }
  begin(id, c) {
    this.view.classList.remove('noche'); this.ui = null; if (!c.crisis) return; const k = c.crisis.kind;
    this.ui = this[k](); this.box.className = 'hand act crisis ' + k; this.box.replaceChildren(...this.ui.kids); this.box.hidden = false; setTimeout(() => { if (this.app.id === id) this.sheet(k === 'angulo' ? 'dsky' : 'mandos'); }, 180);
  }
  update(c, d) {
    const q = c.crisis, { app } = this; if (!q || !this.ui) return;
    for (const o of q.out.splice(0)) {
      if (o[0] === 'say') { const ear = app.listening(); if (app.speed > 1 && !ear && (o[2] === 2 || /^gfar/.test(o[1]))) app.setSpeed(1); if (app.speed === 1 || (ear && app.speed > 1)) app.voices.talk(o[1], o[2], c); } else if (o[0] === 'sheet') this.sheet(o[1]);
      else if (o[0] === 'wake') { this.view.classList.remove('noche'); app.setSpeed(1); this.master(true); this.sheet('mandos'); } else if (o[0] === 'end') { this.finish(o[1]); }
    }
    const on = !c.landed && !c.staged && !c.destroyed && !c.abort && !(q.over && document.querySelector('#result').hidden === false); if (this.box.hidden === on) this.box.hidden = !on; if (on) this.ui.draw(c, d, q);
  }
  // ---- La brújula loca ----
  angulo() {
    const { app } = this, m = seg('MODE CONTROL', [['off', 'OFF'], ['hold', 'ATT HOLD'], ['auto', 'AUTO']], () => app.craft.mode, (v) => { app.craft.setMode(v); app.click(); }), bar = el('i'), n = el('b'), r = el('b');
    return { kids: [m.e, el('div', { class: 'fantasma', role: 'img', 'aria-label': 'Ángulo que cree ver el ordenador' }, bar, el('s', { style: 'left:77.8%' }), el('s', { style: 'left:94.4%' }), el('span', { style: 'left:77.8%' }, '70°'), el('span', { style: 'left:94.4%' }, '85°')), el('p', { class: 'dosd' }, el('span', {}, 'Tercer ángulo ', n), el('span', {}, 'Giro de la nave ', r))],
      draw: (c) => { m.draw(); const A = ghost(c); bar.style.width = Math.min(100, A / 0.9) + '%'; bar.className = A > 70 ? 'mal' : A > 45 ? 'ojo' : ''; n.textContent = num(A, 1) + '°'; r.textContent = num(Math.hypot(...c.w) * RAD, 1) + '°/s'; } };
  }
  // ---- Alunizar a ciegas ----
  ciegas() {
    const cv = el('canvas', { class: 'cruz', width: 300, height: 300, 'aria-label': 'Cruz: lo que falta para la actitud que pide el ordenador' }), p = el('b'), r = el('b'), b = [el('button', { class: 'btn', ...KEEP(() => rod(1)) }, 'Frenar'), el('button', { class: 'btn', ...KEEP(() => rod(-1)) }, 'Bajar más'), el('button', { class: 'btn ab', onclick: () => { const c = this.app.craft; if (c.landed || c.staged) return; c.setGuid('ags'); c.abortStage(); this.banner('ABORT STAGE', true); } }, 'ABORT STAGE')];
    return { kids: [makeStick(false), cv, el('p', { class: 'dosd' }, el('span', {}, 'Cabeceo ', p), el('span', {}, 'Alabeo ', r)), el('div', { class: 'tres' }, ...b)],
      draw: (c, d) => {
        const n = needles(c), g = cv.getContext('2d'), S = 300, m = S / 2, k = 11, lim = (x) => Math.max(-12.2, Math.min(12.2, x)); b[0].disabled = b[1].disabled = d.prog !== '66';
        const t = (x, y, a) => `${num(x, 0)}° → ${num(y, 0)}°`; p.textContent = n.on ? t(n.ap, n.p) : '–'; r.textContent = n.on ? t(n.ar, n.r) : '–';
        g.fillStyle = '#101514'; g.fillRect(0, 0, S, S); g.strokeStyle = '#4e5a56'; g.lineWidth = 2; for (const R of [1.5, 5, 10]) { g.beginPath(); g.arc(m, m, R * k + 6, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(m, 8); g.lineTo(m, S - 8); g.moveTo(8, m); g.lineTo(S - 8, m); g.stroke();
        if (!n.on) { g.fillStyle = '#aab4af'; g.font = '500 25px Jost,sans-serif'; g.textAlign = 'center'; g.fillText(alive(c) ? 'Sin números hasta' : 'Sin programa,', m, m - 14); g.fillText(alive(c) ? 'el pleno gas' : 'sin números', m, m + 18); return; }
        // La marca es adonde hay que ir: se empuja la palanca hacia ella. Arriba en pantalla es bajar el morro, como con la palanca
        const x = m + lim(n.dr) * k, y = m + lim(n.dp) * k * (prefs.invert ? -1 : 1), e = Math.hypot(n.dp, n.dr), q = e < 1.8 ? '#7dff9b' : e < 6 ? '#ffd166' : '#ff6b57'; g.strokeStyle = q; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x, y + 26); g.moveTo(x - 26, y); g.lineTo(x + 26, y); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(x, y, 15, 0, 7); g.stroke();
      } };
  }
  // ---- Guardia de noche ----
  guardia() {
    const { app } = this, C = () => app.craft, up = seg('UP TLM', [[false, 'BLOCK'], [true, 'ACCEPT']], () => !!C().crisis.accept, (v) => { C().crisis.accept = v; app.click(); }), mode = seg('CMC MODE', [['auto', 'AUTO'], ['hold', 'HOLD'], ['free', 'FREE']], () => C().mode, (v) => { C().setMode(v); app.click(); });
    const bed = el('button', { class: 'btn', onclick: () => { const c = C(), q = c.crisis; if (q.sleep) return; q.sleep = true; this.view.classList.add('noche'); this.banner(alive(c) ? 'Luces apagadas. El vigilante se queda despierto.' : 'Luces apagadas, y nadie vigila.', !alive(c)); app.setSpeed(4); } }, 'Apagar la luz y dormir'), keys = [], rate = [];
    const rows = [['Cabeceo', 1, [0, 2], [3, 1]], ['Guiñada', 2, [4, 6], [7, 5]], ['Alabeo', 0, [12, 8, 14, 10], [13, 9, 15, 11]]], jet = (i) => (keys[i] = el('button', { onclick: () => { C().shut ^= 1 << i; app.click(); } }, SM_NAMES[i]));
    const grid = el('div', { class: 'llaves' }, ...rows.flatMap(([t, w, a, b]) => { const v = el('b'); rate.push([v, w]); return [el('p', {}, t + ' ', v), el('div', { class: 'par' }, el('small', {}, '+'), ...a.map(jet)), el('div', { class: 'par' }, el('small', {}, '−'), ...b.map(jet))]; }));
    const top = el('div', { class: 'dosl' }, up.e, mode.e);
    return { kids: [top, bed, grid], draw: (c, d, q) => {
      up.draw(); mode.draw(); bed.hidden = q.step >= 5 || q.step === 1; grid.hidden = q.step < 6; up.e.hidden = q.step >= 6; keys.forEach((b, i) => b.setAttribute('aria-pressed', !(c.shut & 1 << i)));
      for (const [v, w] of rate) { const x = c.w[w] * RAD; v.textContent = (x > 0.05 ? '+' : x < -0.05 ? '−' : '') + num(Math.abs(x), 1) + '°/s'; v.className = Math.abs(x) > 0.8 ? 'mal' : ''; }
    } };
  }
}
