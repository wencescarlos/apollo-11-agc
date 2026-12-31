import { buzz } from './settings.js';
import { el, num } from '../app.js';
import { Manual13, Chase, Walker, Ball, gate, H_CSM } from '../sim/stunts.js';
import { makeStick } from './panels.js';
import { makeEms, verdict } from './ems.js';
import { makeDeda, guidSwitch } from './ags.js';
import { dot, unit, len, sub, cross, mulS, add, RAD } from '../sim/math.js';
/*
 * Las nueve maniobras. Cada una tiene: hand (sus mandos), begin, tick, rows (los datos), text (qué hacer) y draw (lo que se pinta sobre la imagen).
 * finish(...) saca la ficha con la nota.
 */
const { PI, sin, cos, abs, max, min, round, hypot, atan2 } = Math, FONT = '600 15px Jost, sans-serif', AMBER = '#ffb347', GREEN = '#8dff7a', YEL = '#ffd166', wrap = (a) => atan2(sin(a), cos(a));
const btn = (t, f, k = '') => el('button', { class: 'btn ' + k, onclick: f }, t);
const press = (on, off) => ({ onpointerdown: (e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); on(); }, onpointerup: off, onpointercancel: off, onkeydown: (e) => { if (e.key === ' ' || e.key === 'Enter') on(); }, onkeyup: off });
const rep = (f) => { let h, n; const off = () => clearInterval(h); return press(() => { off(); n = 0; f(1); h = setInterval(() => f(++n > 12 ? 5 : 1), 110); }, off); };
const stick = (f) => { const s = makeStick(false, (x, y) => { s.style.setProperty('--x', x * 30 + '%'); s.style.setProperty('--y', y * 30 + '%'); const q = (v) => (abs(v) < 0.14 ? 0 : v); f(q(x), q(y)); }); return s; };
const km = (m) => (abs(m) < 950 ? num(m) + ' m' : num(m / 1000, abs(m) < 95000 ? 1 : 0) + ' km'), clock = (s) => `${s < 0 ? '−' : ''}${Math.floor(abs(s) / 60)}:${String(Math.floor(abs(s) % 60)).padStart(2, '0')}`;
const tag = (g, t, x, y, col, al = 'center') => { g.font = FONT; g.textAlign = al; const w = g.measureText(t).width + 14; g.fillStyle = 'rgba(12,14,14,.78)'; g.fillRect(al === 'left' ? x - 7 : x - w / 2, y - 16, w, 22); g.fillStyle = col; g.fillText(t, x, y); };
const V = (v) => [v[1], v[0], -v[2]];
/** Ejes locales de la escena para una posición: arriba, norte y adelante. */
export const local = (r) => { const u = unit(r), a = unit(cross([0, 1, 0], u)).map((x) => -x), n = cross(a, u); return { u, n, a, to: (v) => V([dot(v, u), dot(v, n), dot(v, a)]), from: (p) => add(add(mulS(u, p[1]), mulS(n, p[0])), mulS(a, -p[2])) }; };

// ---- 1. Reentrada a mano ----------------------------------------------------------------------
const entry = {
  begin(c) { c.scs = { stick: 0 }; this.f = c.forecast(); this.n = 0; this.max = 0; this.over = false; },
  hand(A) { return [stick((x) => { if (A.c.scs) A.c.scs.stick = x * abs(x); }), el('small', {}, 'La palanca gira la cápsula. Su panza apunta la sustentación: arriba, llegas más lejos y sufres menos; abajo, te clavas antes. Sigue la aguja naranja, o ve por libre.')]; },
  tick(A, dt) {
    const c = A.c; if (++this.n % 24 === 0 && !c.chute) this.f = c.forecast();
    const h = c.altitude(); if (this.over) return;
    if (c.destroyed) { this.over = true; A.finish({ bad: true, h: 'Cápsula perdida', p: `${num(c.peakG)} g. Con la sustentación hacia abajo, la cápsula se hunde en el aire denso a once kilómetros por segundo.` }); return; }
    if (c.marks.g05 !== undefined && h > 124000 && dot(c.v, c.r) > 0) { this.over = true; A.finish({ bad: true, h: 'Rebote', p: `Has salido otra vez de la atmósfera a ${num(len(c.v))} m/s, en una órbita larga y con agua y oxígeno para muy pocas horas. Pasados los 6 g hay que girar la sustentación hacia abajo.` }); return; }
    if (c.chute) { this.over = true; const m = c.miss(), k = m.km, g = c.peakG, pts = max(0.1, min(10, 10.4 - (k < 5 ? k * 0.08 : 0.4 + Math.log10(k / 5) * 4.2) - max(0, g - 8) * 0.8)); A.finish({ pts, h: 'Paracaídas fuera', p: `A ${num(k, k < 20 ? 1 : 0)} km del portaaviones, con un pico de ${num(g, 1)} g. ${k < 8 ? 'Desde cubierta ya ven los paracaídas.' : k < 60 ? 'Los helicópteros tardan un rato.' : k < 400 ? 'Vais a pasar unas horas en la balsa.' : 'Nadie os esperaba por ahí.'} El Columbia real cayó a unos tres kilómetros.` }); }
  },
  rows(A) { const c = A.c, f = this.f; return [['Altitud', num(c.altitude() / 1000, 1) + ' km'], ['Velocidad', num(len(c.groundAir())) + ' m/s'], ['Aceleración', num(c.gload, 1) + ' g', 0, c.gload > 8], ['Si sigues así', f.skip ? 'rebotas' : (f.long > 0 ? '+' : '−') + num(abs(f.long)) + ' km', 0, f.skip], ['A los lados', f.skip ? '–' : num(abs(f.right)) + ' km ' + (f.right > 0 ? 'dcha.' : 'izda.')], ['Pico', num(c.peakG, 1) + ' g', 1], ['Propulsores', num(c.cmrcs) + ' kg', 1]]; },
  text(A) {
    const c = A.c, f = this.f, h = c.altitude(); if (c.chute) return 'Paracaídas de frenado. El resto es cosa del viento.';
    if (c.marks.g05 === undefined) return 'Aún no hay aire. Deja la sustentación hacia arriba, a 0 grados: así entró siempre el Apolo.';
    const w = this.wanted(A), o = w === null ? null : wrap(w - c.bank); if (o !== null && abs(o) > 0.5 && c.gload < 8.5) return `El ordenador pide ${num(abs(w) / RAD)}°${abs(w) < 0.2 || abs(w) > 2.9 ? '' : w > 0 ? ' a la derecha' : ' a la izquierda'}. Lleva la flecha verde a la aguja naranja.`;
    if (c.gload > 8) return 'Demasiados g. Lleva la sustentación hacia arriba.'; if (o !== null) return `Sigues al ordenador: ${f.skip ? 'aún toca subir; en unos segundos cambiará.' : 'vas bien.'}`; if (f.skip) return 'Si sigues así, rebotas fuera de la atmósfera. Gira hacia abajo, hacia los 180 grados, pero solo unos segundos.';
    if (abs(f.long) > 40) return f.long > 0 ? 'Te pasas del portaaviones. Más de 60 grados de alabeo: menos sustentación hacia arriba.' : 'Te quedas corto. Sustentación hacia arriba, cerca de 0 grados.';
    return abs(f.right) > 15 ? `Alcance bien. Pasa al otro lado: te vas ${f.right > 0 ? 'a la derecha' : 'a la izquierda'}.` : h > 20000 ? 'Muy bien. Alterna izquierda y derecha para no desviarte.' : 'Casi. Aquí la sustentación ya mueve poco.';
  },
  wanted(A) { const c = A.c, e = c.agc.erasable, i = A.app.sym.ROLLC, g = (x) => (x & 0o40000 ? -(0o77777 & ~x) : x); return ['64', '65', '66', '67'].includes(A.app.dsky.read().prog) ? -(g(e[i]) / 16384 + g(e[i + 1]) / 2 ** 28) * 2 * PI : null; },
  draw(A, g, W, H) {
    const c = A.c, r = min(64, H * 0.2), x = W - r - 26, y = H - r - 64, b = c.bank, w = this.wanted(A); g.save(); g.lineWidth = 2; g.fillStyle = 'rgba(16,20,20,.66)'; g.beginPath(); g.arc(x, y, r + 12, 0, 7); g.fill(); g.strokeStyle = '#ffffff88'; g.beginPath(); for (let i = 0; i < 12; i++) { const a = i * PI / 6; g.moveTo(x + sin(a) * r, y - cos(a) * r); g.lineTo(x + sin(a) * (r - (i % 3 ? 5 : 10)), y - cos(a) * (r - (i % 3 ? 5 : 10))); } g.stroke();
    if (w !== null) { g.strokeStyle = AMBER; g.lineWidth = 4; g.beginPath(); g.moveTo(x + sin(w) * r * 0.62, y - cos(w) * r * 0.62); g.lineTo(x + sin(w) * (r + 9), y - cos(w) * (r + 9)); g.stroke(); }
    g.translate(x, y); g.rotate(b); g.fillStyle = '#cfd6d2'; g.beginPath(); g.arc(0, 0, r * 0.4, 0, 7); g.fill(); g.fillStyle = '#58605e'; g.fillRect(-r * 0.18, -r * 0.3, r * 0.14, r * 0.12); g.fillRect(r * 0.04, -r * 0.3, r * 0.14, r * 0.12); g.strokeStyle = g.fillStyle = GREEN; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -r * 0.4); g.lineTo(0, -r * 0.8); g.stroke(); g.beginPath(); g.moveTo(-7, -r * 0.76); g.lineTo(7, -r * 0.76); g.lineTo(0, -r * 0.98); g.fill(); g.restore();
    tag(g, `${num(abs(b) / RAD)}°`, x, y + r + 30 > H - 50 ? y - r - 18 : y + r + 30, '#fff');
    // hacia dónde cae: corto o largo, en escala logarítmica
    const f = this.f, L = W * 0.4, x0 = 16 + L / 2 + 4, y0 = H - 132, k = (v) => max(-1, min(1, Math.sign(v) * Math.log10(1 + abs(v)) / 3.2)); g.strokeStyle = '#ffffffaa'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 - L / 2, y0); g.lineTo(x0 + L / 2, y0); g.moveTo(x0, y0 - 9); g.lineTo(x0, y0 + 9); g.stroke(); const px = x0 + (f.skip ? L / 2 : k(f.long) * L / 2), py = y0 - (f.skip ? 0 : k(f.right) * -16); g.fillStyle = f.skip ? '#ff6b4a' : abs(f.long) < 20 ? GREEN : YEL; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); g.font = '13px Jost'; g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText('corto', x0 - L / 2, y0 - 14); g.textAlign = 'right'; g.fillText('largo', x0 + L / 2, y0 - 14); g.textAlign = 'center'; g.fillText('portaaviones', x0, y0 + 24);
  },
};

// ---- 2. Apolo 13, a ojo -----------------------------------------------------------------------
const mcc = {
  begin(c, A) { this.set = false; this.over = false; c.dark = true; c.r = mulS(unit(c.r), 1.1e8); c.v = mulS(unit(c.v), 1370); c.mass.descProp -= 3900; c.burn = null; c.scenario = 'burn13'; },
  arm(A) { // la dirección del Sol la pone la escena
    const v = A.app.view, S = v.sunDir; if (!S) return; const L = local(A.c.r), s = S(), e = unit(cross(s, [0, 1, 0])), dir = unit(add(e, mulS(cross(e, s), 0.35))); v.earthAt = { dir, size: 2.63 }; A.c.pilot = new Manual13(A.c, L.from(s), L.from(dir)); this.set = true;
  },
  hand(A) { this.go = btn('Encender', () => { const p = A.c.pilot; if (!p) return; if (p.on === null) { p.fire(); A.sound.thud(); } else p.cut(); }, 'go'); return [stick((x, y) => { const p = A.c.pilot; if (p) p.stick = [x, y]; }), el('div', { class: 'rods' }, this.go, el('small', {}, 'Arriba y abajo, cabeceo. A los lados, guiñada. No hay freno: para una deriva, empuja al revés.'))]; },
  tick(A) {
    if (!this.set) { this.arm(A); return; } const c = A.c, p = c.pilot, v = A.app.view, L = local(c.r); v.shot = { dir: L.to(c.body[2]), up: L.to(c.body[0]), fov: 20 }; this.go.textContent = p.on === null ? 'Encender' : p.off === null ? 'Cortar' : 'Motor parado'; this.go.disabled = p.off !== null || p.T < -12; if (this.over) return;
    if (p.on !== null && p.off === null && (p.hot(c) || p.burn > 40)) p.cut(); if (p.on === null && p.T > 60) { this.over = true; A.finish({ bad: true, h: 'Sin encendido', p: 'Ha pasado la hora. Con la trayectoria que lleváis, la nave rebota en la atmósfera y se pierde.' }); return; }
    if (p.off !== null && p.T > p.off + 3) { this.over = true; const r = p.result(c), pts = max(0.1, 10 - abs(p.burn - 14) * 1.1 - max(0, p.worst - 1) * 0.55 - abs(p.on) * 0.12); A.finish(r.ok ? { pts, h: 'Rumbo corregido', p: `${num(p.burn, 1)} segundos de motor y ${num(p.worst, 1)}° de desvío máximo. Entraréis en la atmósfera a ${num(abs(r.gamma), 1)}°, dentro del pasillo. Sin ordenador: a ojo, con un reloj de pulsera y la Tierra en la ventanilla.` } : { bad: true, h: r.gamma > -5.3 ? 'Ángulo demasiado llano' : 'Ángulo demasiado inclinado', p: `${num(p.burn, 1)} segundos de motor y ${num(p.worst, 1)}° de desvío. ${r.gamma > -5.3 ? 'La cápsula rebotaría en la atmósfera.' : 'La cápsula entraría con más g de los que se aguantan.'} Eran 14 segundos, con la Tierra quieta en el centro.` }); }
  },
  rows(A) { const p = A.c.pilot; if (!p?.error) return []; const e = p.error(A.c); return [['Encendido', p.on === null ? (p.T < 0 ? 'faltan ' + clock(-p.T) : 'hace ' + clock(p.T)) : num(p.burn, 1) + ' s', 0, p.on === null && p.T > 2], ['Desvío', num(e.all, 1) + '°', 0, e.all > 3], ['Velocidad ganada', num(len(p.dv), 2) + ' m/s'], ['Giro', num(hypot(p.w[0], p.w[1]) / RAD, 2) + '°/s']]; },
  text(A) { const p = A.c.pilot; if (!p?.error) return ''; const e = p.error(A.c); if (p.off !== null) return 'Motor parado. Houston comprueba la trayectoria.'; if (p.on !== null) return p.burn > 12 ? '¡Prepárate para cortar a los 14!' : 'Swigert cuenta en voz alta. El motor empuja un poco torcido: sujeta la Tierra en el centro.'; return e.all > 1.2 ? 'El ordenador está apagado. Lleva la Tierra al centro de la mira, con la línea de la sombra sobre la raya horizontal.' : p.T < -10 ? 'Ahí. Ahora no dejes que se vaya: toques cortos.' : p.T < 0 ? 'Motor armado. Enciende cuando el reloj llegue a cero.' : '¡Enciende ya!'; },
  draw(A, g, W, H) {
    const p = A.c.pilot; if (!p?.error) return; const x = W / 2, y = H * 0.5, k = H / 2 / Math.tan(10 * RAD) * RAD, r = min(W * 0.4, k * 5); g.save();
    g.fillStyle = '#23282a'; g.beginPath(); g.rect(0, 0, W, H); const w = min(W * 0.96, H * 1.3); g.moveTo(x - w / 2, H * 0.03); g.lineTo(x + w / 2, H * 0.03); g.lineTo(x + w * 0.3, H * 0.985); g.lineTo(x - w * 0.3, H * 0.985); g.closePath(); g.fill('evenodd');
    g.strokeStyle = 'rgba(255,170,80,.9)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); for (let i = -5; i <= 5; i++) { const q = i * k; if (abs(q) > r) continue; g.moveTo(x + q, y - 5); g.lineTo(x + q, y + 5); g.moveTo(x - 5, y + q); g.lineTo(x + 5, y + q); } g.stroke();
    if (p.on !== null) { const t = min(1, p.burn / 14); g.strokeStyle = p.burn > 14.6 ? '#ff6b4a' : GREEN; g.lineWidth = 6; g.beginPath(); g.arc(x, y, r + 9, -PI / 2, -PI / 2 + t * 2 * PI); g.stroke(); g.font = '600 34px Jost'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(num(p.burn, 1), x, y + r + 48 > H - 60 ? y - r - 22 : y + r + 48); }
    g.restore();
  },
};

// ---- 3. La persecución ------------------------------------------------------------------------
const NAMES = { csi: ['CSI', 'redondear tu órbita'], cdh: ['CDH', 'quedar a altura constante'], tpi: ['TPI', 'subir a su encuentro'], mc1: ['primera corrección', 'afinar el encuentro'], mc2: ['segunda corrección', 'afinar el encuentro'] };
const chase = {
  begin(c) { c.dark = false; this.p = c.pilot = new Chase(c); this.dv = [0, 0]; this.plan = null; this.ready = false; this.over = false; this.spent = 0; c.crewDone = {}; this.sync(); },
  hand(A) {
    const nudge = (i, s) => rep((k) => { const q = this.p.stage[0] === 'm' ? 0.05 : 0.1; this.dv[i] = round((this.dv[i] + s * q * k) * 100) / 100; this.plan = null; }), line = (t, i, a, b) => { const v = el('b'); this['v' + i] = v; return el('div', { class: 'dv' }, el('span', {}, t), el('button', { class: 'btn', ...nudge(i, -1), 'aria-label': a }, '−'), v, el('button', { class: 'btn', ...nudge(i, 1), 'aria-label': b }, '+')); };
    this.go = btn('', () => { if (!this.ready) { const p = this.p; this.jump = max(0, p.wait()); this.J0 = this.jump; if (!A.app.speed) A.app.setSpeed(1); return; } this.p.burn(...this.dv, A.c); A.sound.thud(); this.dv = [0, 0]; this.plan = null; this.sync(); }, 'go'); this.card = btn('Copiar la cartilla', () => { this.dv = this.p.chart().map((x) => round(x * 100) / 100); this.plan = null; this.helped = (this.helped || 0) + 1; }); this.solve = el('div', { class: 'solve' }, line('Adelante', 0, 'Menos adelante', 'Más adelante'), line('Arriba', 1, 'Menos arriba', 'Más arriba'), this.card, this.go);
    const T = (v) => press(() => { this.p.thc = v; }, () => { this.p.thc = [0, 0, 0]; }); this.fly = el('div', { class: 'flyby', hidden: true }, el('div', {}, stick((x, y) => { this.p.thc = [this.p.thc[0], abs(x) > 0.35 ? Math.sign(x) : 0, abs(y) > 0.35 ? Math.sign(y) : 0]; }), el('small', {}, 'Mover')), el('div', { class: 'rods' }, el('button', { class: 'btn', ...T([-1, 0, 0]) }, 'Frenar'), el('button', { class: 'btn', ...T([1, 0, 0]) }, 'Acelerar'))); return [this.solve, this.fly];
  },
  sync() { const p = this.p; this.ready = p.wait() < 5; },
  tick(A, dt) {
    const c = A.c, p = this.p, v = A.app.view; if (this.over) { p.thc = [0, 0, 0]; if (v.shot) { const L = local(c.r); v.shot.dir = L.to(c.body[2]); v.shot.up = L.to(c.body[0]); } return; }
    if (this.jump > 0) { const k = min(this.jump, max(2, this.J0 / 110)); p.skip(k, c); c.t += k; this.jump -= k; if (this.jump <= 0.01) { this.jump = 0; this.ready = true; this.plan = null; if (p.stage === 'brake') { A.banner('Fase final: ahora vas a mano'); } A.sound.quindar(); } }
    const br = p.stage === 'brake' && this.ready; this.solve.hidden = br; this.fly.hidden = !br; for (const i of [0, 1]) this['v' + i].textContent = num(this.dv[i], 2) + ' m/s'; for (const b of this.solve.querySelectorAll('.dv button')) b.disabled = !this.ready; this.card.disabled = !this.ready; this.go.textContent = this.jump ? 'Adelantando…' : this.ready ? 'Encender' : p.stage === 'brake' ? 'Adelantar hasta el frenado' : 'Adelantar hasta el encendido'; this.go.disabled = !!this.jump;
    if (br) { const L = local(c.r), q = p.range(); v.shot = { dir: L.to(c.body[2]), up: L.to(c.body[0]), fov: max(7, min(40, 40 * (70 / q.d) ** 0.62)) }; this.b ??= q.d; this.b = min(this.b, q.d); const [a, b] = p.drift(c);
      if (q.d < 9) { this.over = true; A.finish({ bad: true, h: 'Demasiado cerca', p: `Has llegado al Columbia a ${num(-q.v, 1)} m/s. Collins ha tenido que apartarse.` }); }
      else if (q.d < 60 && abs(q.v) < 0.45 && hypot(a, b) < 0.45) { this.over = true; const pts = max(0.1, 10 - max(0, p.used - 32) * 0.16 - (this.helped || 0) * 0.35); this.helped = 0; A.finish({ pts, h: 'Junto al Columbia', p: `A ${num(q.d)} metros y quietos, ${clock(p.t / 60).replace(':', ' h ')} min después de llegar a la órbita. Has gastado ${num(p.used, 1)} m/s; con unos 32 basta. Armstrong y Aldrin tardaron lo mismo.`, next: ['redock', 'Sigue: acoplarse'] }); }
      else if (q.d > this.b + 900 && q.v > 0) { this.over = true; A.finish({ bad: true, h: 'Te has pasado', p: 'El Columbia queda atrás y se aleja. Hay que frenar antes: 9 m/s hasta los 900 metros, 6 hasta los 450, 3 hasta los 180.' }); } } else v.shot = null;
    if (!this.plan && !br) { const T = p.stage === 'csi' ? 7000 : p.stage === 'cdh' ? 7000 : p.stage === 'tpi' ? 3300 : 2400; this.plan = p.predict(...(this.ready ? this.dv : [0, 0]), T); }
  },
  rows(A) {
    const p = this.p, q = p.range(), r = p.rel(), a = p.apsides(); if (p.stage === 'brake' && this.ready) { const [x, y] = p.drift(A.c); return [['Columbia a', km(q.d)], ['Acercamiento', num(-q.v, 1) + ' m/s', 0, -q.v > gate(q.d) * 1.35], ['Cartilla', num(gate(q.d), 1) + ' m/s'], ['Deriva', num(hypot(x, y), 1) + ' m/s', 0, hypot(x, y) > 1], ['Gastado', num(p.used, 1) + ' m/s', 1]]; }
    return [['Columbia a', km(q.d)], ['Por debajo', km(-r.y)], ['Tu órbita', `${num(a[0])} × ${num(a[1])} km`], [this.ready ? 'Toca' : 'Falta', this.ready ? NAMES[p.stage]?.[0] ?? '' : clock(this.jump || p.wait())], ['Gastado', num(p.used, 1) + ' m/s', 1]];
  },
  text(A) {
    const p = this.p, f = this.plan, s = p.stage; if (s === 'brake') return this.ready ? (-p.range().v > gate(p.range().d) * 1.25 ? 'Vas rápido para esa distancia. Mantén «Frenar».' : 'Compara tu acercamiento con la cartilla. Si el Columbia se mueve en la mira, síguelo con la palanca.') : 'La trayectoria está bien. Queda el tramo final.';
    if (!this.ready) return `Siguiente encendido: ${NAMES[s][0]}, para ${NAMES[s][1]}. Vas por debajo del Columbia, y por eso le ganas terreno.`;
    if (s === 'csi') return `CSI. Estás en el punto más alto. Acelera hasta que tu órbita sea redonda: quedaría en ${num(f?.ap[0])} × ${num(f?.ap[1])} km.`; if (s === 'cdh') return `CDH. Un retoque para volar siempre a la misma altura bajo el Columbia: quedaría en ${num(f?.ap[0])} × ${num(f?.ap[1])} km.`;
    return `${NAMES[s][0][0].toUpperCase() + NAMES[s][0].slice(1)}. Ajusta los dos números hasta que la curva pase por el Columbia. Ahora pasaría a ${km(f?.best ?? 0)}.`;
  },
  draw(A, g, W, H) {
    const p = this.p, c = A.c; if (p.stage === 'brake' && this.ready) { const x = W / 2, y = H / 2, r = min(W, H) * 0.3, [a, b] = p.drift(c); g.save(); g.strokeStyle = 'rgba(255,170,80,.85)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke(); const d = p.range().d; if (d > 90) { g.strokeStyle = GREEN; g.strokeRect(x - 15, y - 15, 30, 30); tag(g, 'Columbia, a ' + km(d), x, y + 40, GREEN); } const k = 26, m = hypot(a, b); if (m > 0.15) { g.strokeStyle = m > 1 ? '#ff6b4a' : YEL; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + a * k * min(1, 4 / m), y - b * k * min(1, 4 / m)); g.stroke(); } g.restore(); return; }
    // carta de movimiento relativo: el Columbia, quieto en el centro
    const f = this.plan; if (!f) return; const pts = [p.rel(), ...f.path], near = p.stage === 'tpi' || p.stage[0] === 'm'; let x0 = min(0, ...pts.map((q) => q.x)), x1 = max(0, ...(near ? pts.map((q) => q.x) : [0])); const pad = (x1 - x0) * 0.07; x0 -= pad; x1 += pad + (near ? 0 : (x1 - x0) * 0.05);
    const top = H * 0.36, h = H - top - 62, L = 14, w = W - 28, ylo = min(-1000, ...pts.map((q) => q.y)) * 1.15, yhi = max(-ylo * 0.3, ...pts.map((q) => q.y)), X = (v) => L + (v - x0) / (x1 - x0) * w, Y = (v) => top + 12 + (yhi - v) / (yhi - ylo) * (h - 24);
    g.save(); g.fillStyle = 'rgba(12,16,16,.8)'; g.fillRect(L - 6, top, w + 12, h); g.beginPath(); g.rect(L - 6, top, w + 12, h); g.clip(); g.strokeStyle = '#ffffff44'; g.lineWidth = 1; g.beginPath(); g.moveTo(L, Y(0)); g.lineTo(L + w, Y(0)); g.stroke(); g.strokeStyle = YEL; g.lineWidth = 2.5; g.beginPath(); f.path.forEach((q, i) => (i ? g.lineTo(X(q.x), Y(q.y)) : g.moveTo(X(q.x), Y(q.y)))); g.stroke();
    const me = p.rel(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(0), Y(0), 6, 0, 7); g.fill(); g.fillStyle = GREEN; g.beginPath(); g.arc(X(me.x), Y(me.y), 6, 0, 7); g.fill(); g.font = '600 14px Jost'; g.fillStyle = '#fff'; g.textAlign = X(0) > W - 90 ? 'right' : 'left'; g.fillText('Columbia', X(0) + (X(0) > W - 90 ? 6 : 10), Y(0) - 11); g.fillStyle = GREEN; g.textAlign = X(me.x) > W - 90 ? 'right' : 'left'; g.fillText('Eagle', X(me.x) + (X(me.x) > W - 90 ? -10 : 2), Y(me.y) + 22); if (near && this.ready) { const b = f.path[round(f.at / 15)]; if (b) { g.strokeStyle = f.best < 600 ? GREEN : '#ff6b4a'; g.lineWidth = 2; g.beginPath(); g.arc(X(b.x), Y(b.y), 11, 0, 7); g.stroke(); } } g.restore();
  },
};

// ---- 4. A pie ---------------------------------------------------------------------------------
/** [clase, a la derecha, hacia delante, rótulo, verbo, qué cuenta] en metros desde la nave. */
const SITES = {
  11: [['flag', -7, 17, 'Bandera', 'Plantar', 'Solo entró unos centímetros en el suelo. Aldrin vio cómo la tumbaba el despegue.'], ['foil', 7, 15, 'Lámina de viento solar', 'Desplegar', 'Una hoja de aluminio atrapa partículas del Sol. Se la llevaron enrollada, para analizarla en Suiza.'], ['rock', -9, 19, 'Roca', 'Recoger', 'Basalto oscuro, casi negro.'], ['rock', 11, 21, 'Roca', 'Recoger', 'Una brecha: trozos soldados por un impacto.'], ['seis', -20, 7, 'Sismómetro', 'Colocar', 'Tan sensible que notaba los pasos de los astronautas.'], ['laser', -24, 13, 'Reflector láser', 'Apuntar', 'Todavía devuelve los rayos que se le mandan desde la Tierra.'], ['rock', 24, 6, 'Roca', 'Recoger', 'Otro basalto, lleno de burbujas.'], ['look', 6, -58, 'Cráter Little West', 'Asomarte', 'Armstrong se escapó hasta aquí en los últimos minutos, a unos sesenta metros del módulo.']],
  0: [['flag', -7, 17, 'Bandera', 'Plantar', 'Una varilla la mantiene estirada: aquí no hay viento.'], ['rock', 9, 18, 'Roca', 'Recoger', 'A la bolsa, con su número.'], ['rock', -13, 24, 'Roca', 'Recoger', 'Pesa un sexto de lo que parece.'], ['seis', -34, 40, 'Sismómetro', 'Colocar', 'Escuchará los temblores de la Luna durante años.'], ['laser', -42, 46, 'Reflector láser', 'Apuntar', 'Mirando a la Tierra, que aquí siempre está en el mismo sitio.'], ['rock', 20, 38, 'Roca', 'Recoger', 'Con esta, ya tenéis tarea para los laboratorios.']],
};
export const walk = {
  begin(c, A) { this.w = null; this.near = null; this.over = false; this.tasks = null; },
  hand(A) { this.go = btn('Saltar', () => { const w = this.w; if (!w) return; if (this.near) this.doit(A); else w.hop(); }, 'go'); this.up = btn('Saltar', () => this.w?.hop()); return [stick((x, y) => { const w = this.w; if (w) { w.thr = -y; w.steer = x; } }), el('div', { class: 'rods' }, this.go, this.up)]; },
  doit(A) { const t = this.near; t.done = true; A.app.view.surf.place(t.kind, t.x, t.z, this.w.yaw); A.sound.quindar(); A.banner(`${t.name}. ${t.fact}`); buzz(12); this.near = null; },
  arm(A) {
    const c = A.c, v = A.app.view; if (!v.surf) { v.eva = true; return; } const yaw = v.surf.g.rotation.y, T = (x, z) => [x * cos(yaw) + z * sin(yaw), -x * sin(yaw) + z * cos(yaw)], [x, z] = T(1.2, 11.5); this.w = v.drive = new Walker(v.field(c), x, z, yaw); v.surf.clear(true); v.az = 0; v.el = 0.2; v.zoom = 1; v.mode = 'auto'; v.cy = undefined; this.home = T(0, 4.8);
    this.tasks = (SITES[c.flight || 11] || SITES[0]).map(([kind, a, b, name, verb, fact]) => { const [X, Z] = T(a, b); return { kind, x: X, z: Z, name, verb, fact, done: false }; }); this.next = this.tasks[0]; for (const t of this.tasks) if (t.kind === 'rock') v.surf.place('sample', t.x, t.z, 1, t);
  },
  tick(A) {
    if (!this.w) { this.arm(A); return; } const w = this.w, v = A.app.view, left = this.tasks.filter((t) => !t.done); if (w.thud) { w.thud = false; A.sound.thud?.(0.3); } this.near = left.map((t) => [w.to(t.x, t.z).d, t]).filter(([d, t]) => d < (t.kind === 'look' ? 5 : 2.3)).sort((a, b) => a[0] - b[0])[0]?.[1] || null;
    this.go.textContent = this.near ? this.near.verb : 'Saltar'; this.up.hidden = !this.near; const far = left.map((t) => ({ t, d: w.to(t.x, t.z).d })).sort((a, b) => a.d - b.d); this.next = far[0]?.t || { x: this.home[0], z: this.home[1], name: 'Escalerilla' }; v.dest = [this.next.x, this.next.z, this.next.name]; v.spots = far.slice(1, 4).map(({ t }) => [t.x, t.z]);
    if (!left.length && !this.over && w.to(...this.home).d < 3) { this.over = true; A.finish({ pts: 0, h: 'De vuelta a la escalerilla', p: `${num(w.odo)} metros a saltos en ${clock(w.t)} minutos, con todo plantado y las rocas en la caja. Tu salto más alto, ${num(w.high * 100)} cm con ochenta kilos de traje.${(A.c.flight || 11) === 11 ? ' Armstrong y Aldrin estuvieron fuera dos horas y media.' : ''}` }); }
  },
  rows(A) { const w = this.w; if (!w) return []; const k = w.to(this.next.x, this.next.z), n = this.tasks.filter((t) => t.done).length; return [['Siguiente', km(k.d) + ' ' + '↑↗→↘↓↙←↖'[round(((k.a + 2 * PI) % (2 * PI)) / (PI / 4)) % 8]], ['Hecho', `${n} de ${this.tasks.length}`], ['Paso', num(abs(w.v) * 3.6, 1) + ' km/h'], ['Fuera', clock(w.t)], ['Recorrido', num(w.odo) + ' m', 1]]; },
  text(A) { if (!this.w) return 'Bajando por la escalerilla…'; return this.near ? `${this.near.name}: pulsa «${this.near.verb}».` : this.next.name === 'Escalerilla' ? 'Todo hecho. Vuelve a la escalerilla.' : `Hacia: ${this.next.name}. Palanca arriba para andar. Cuesta arrancar y cuesta parar.`; },
  draw() {},
};

// ---- 5. El golf de Shepard --------------------------------------------------------------------
const golf = {
  begin() { this.b = null; this.phase = 'listo'; this.loft = 45; this.dir = 0; this.pro = false; this.best = 0; this.last = null; this.shots = 0; this.g = 0; },
  hand(A) {
    const row = (t, k, a, b) => { const o = el('b'), i = el('input', { type: 'range', min: a, max: b, step: 1, value: this[k] ?? (k === 'loft' ? 45 : 0), 'aria-label': t, oninput: () => { this[k] = +i.value; o.textContent = num(this[k]) + '°'; } }); o.textContent = num(+i.value) + '°'; return el('label', { class: 'ran' }, el('span', {}, t), i, o); };
    const pro = el('input', { type: 'checkbox', onchange: () => { this.pro = pro.checked; } }); this.go = btn('Preparar el golpe', () => { if (this.phase === 'listo') { this.phase = 'sube'; this.g = 0; this.b = null; } else if (this.phase === 'sube') this.hit(A); }, 'go'); return [el('div', { class: 'tee' }, row('Ángulo', 'loft', 15, 75), row('Dirección', 'dir', -40, 40), el('label', { class: 'switch' }, pro, el('span'), 'Sin traje, como un profesional en la Tierra'), this.go)];
  },
  hit(A) { const p = this.g, fat = p > 0.93, k = fat ? 0.22 : p, v = this.pro ? 14 + 50 * k : 2.2 + 8.6 * k, s = A.app.view.surf, [x, z] = this.tee; this.fat = fat; this.phase = 'vuela'; this.swing = 0; this.shots++; this.b = new Ball(A.app.view.field(A.c), x, z, this.yaw - this.dir * RAD + (this.pro ? 0 : (Math.random() - 0.5) * 0.12), v, fat ? 12 : this.loft); A.sound.thud(); if (fat) A.banner('Más tierra que bola. A Shepard también le pasó'); },
  arm(A) { const v = A.app.view; if (!v.surf) { v.eva = true; return false; } const yaw = v.surf.g.rotation.y, T = (x, z) => [x * cos(yaw) + z * sin(yaw), -x * sin(yaw) + z * cos(yaw)]; this.tee = T(5.5, 9); this.yaw = yaw; this.fld = v.field(A.c); v.surf.clear(true); v.surf.tee(this.tee, yaw, this.fld); return true; },
  tick(A, dt) {
    if (!this.tee || !A.app.view.surf) { if (!this.arm(A)) return; } const v = A.app.view, b = this.b, a = this.yaw - this.dir * RAD, gnd = -A.c.altitude() - 3, [x, z] = this.tee, y = gnd + this.fld(x, z); if (this.phase === 'sube') { this.k = (this.k || 0) + dt / 1.15; if (this.g === 0) this.k = 0.001; this.g = 1 - abs(1 - this.k % 2); if (this.g <= 0) this.g = 0.001; } this.swing = this.phase === 'sube' ? -0.4 - 1.5 * this.g : this.phase === 'vuela' ? min(1.7, (this.swing ?? 0) + dt * 9) : 0; v.surf.club(this.swing, a);
    this.go.textContent = this.phase === 'listo' ? (this.shots ? 'Otra bola' : 'Preparar el golpe') : this.phase === 'sube' ? '¡Golpear!' : 'En vuelo'; this.go.disabled = this.phase === 'vuela';
    let pos = [x - sin(a) * 5.2 + cos(a) * 1.5, y + 1.9, z - cos(a) * 5.2 - sin(a) * 1.5], at = [x + sin(a) * 9, y + 1.5, z + cos(a) * 9];
    if (b) { if (!b.done) b.step(dt); const s = min(1, b.t / 0.9), far = 6 + min(34, b.dist * 0.16), B = [b.x, gnd + b.y, b.z], u = [sin(a) * far, 0, cos(a) * far]; const q = [B[0] - u[0] + cos(a) * far * 0.35, max(gnd + this.fld(B[0] - u[0], B[2] - u[2]) + 1.5, B[1] + 1.2), B[2] - u[2] - sin(a) * far * 0.35]; pos = pos.map((p, i) => p + (q[i] - p) * s * s * (3 - 2 * s)); at = at.map((p, i) => p + (B[i] - p) * min(1, s * 1.6)); v.surf.ball(B); if (b.done && this.phase === 'vuela') this.land(A); } else v.surf.ball([x + cos(a) * 0, y + 0.03, z]);
    v.shot = { pos, at, fov: 50 };
  },
  land(A) { const d = this.b.dist; this.phase = 'listo'; this.last = d; if (!this.pro) this.best = max(this.best, d); const m = `${num(d)} metros en ${num(this.b.t)} segundos, y ${num(this.b.top)} de altura.`; if (this.pro) { A.banner(`${m} En la Tierra, con ese golpe, unos ${num(d / 9)}.`); return; } if (!this.fat || this.shots > 2) A.finish({ pts: max(0.1, min(10, d / 7)), h: d > 37 ? 'Más lejos que Shepard' : d > 22 ? 'Entre sus dos golpes' : 'Un golpe corto', p: `${m} Shepard dijo «millas y millas», pero las fotos lo dejaron en 22 y 37 metros: pegaba con una sola mano, metido en el traje.`, soft: true }); },
  rows() { const b = this.b; return [['Bola', b ? km(b.dist) : '–'], ['Altura', b ? num(max(0, b.y - b.y0)) + ' m' : '–'], ['Tu mejor', this.best ? num(this.best) + ' m' : '–'], ['Shepard', '22 y 37 m']]; },
  text() { return this.phase === 'sube' ? 'Pulsa «¡Golpear!» cerca del final de la barra. Si llegas al rojo, levantarás más tierra que bola.' : this.phase === 'vuela' ? 'Sin aire no hay efecto ni freno: la bola sigue una parábola perfecta.' : 'Un hierro 6 atado al mango de una pala. Elige ángulo y dirección, y prepara el golpe.'; },
  draw(A, g, W, H) {
    if (this.b && A.app.view.toScreen) { g.save(); g.strokeStyle = '#ffffffaa'; g.lineWidth = 2; g.beginPath(); let on = false; const gnd = -A.c.altitude() - 3; for (const [x, y, z] of this.b.trail) { const p = A.app.view.toScreen(x, gnd + y, z); if (!p) { on = false; continue; } on ? g.lineTo(...p) : g.moveTo(...p); on = true; } g.stroke(); const p = A.app.view.toScreen(this.b.x, gnd + this.b.y, this.b.z); if (p) { g.strokeStyle = YEL; g.beginPath(); g.arc(p[0], p[1], 11, 0, 7); g.stroke(); tag(g, km(this.b.dist), p[0], p[1] - 22, YEL); } g.restore(); }
    if (this.phase !== 'sube') return; const w = W * 0.72, x = (W - w) / 2, y = H - 92; g.fillStyle = 'rgba(12,14,14,.8)'; g.fillRect(x - 6, y - 6, w + 12, 30); g.fillStyle = '#3b6f3a'; g.fillRect(x, y, w * 0.93, 18); g.fillStyle = '#c0412f'; g.fillRect(x + w * 0.93, y, w * 0.07, 18); g.fillStyle = '#fff'; g.fillRect(x + w * this.g - 2, y - 5, 5, 28);
  },
};

// ---- 6. El rayo -------------------------------------------------------------------------------
const SW = [['cabin', 'CABIN FAN 1', 'ON', 'OFF'], ['inv1', 'INVERTER 1', 'MNA', 'OFF'], ['inv2', 'INVERTER 2', 'MNB', 'OFF'], ['h2', 'H2 HEATERS', 'AUTO', 'OFF'], ['tlm', 'UP TLM', 'BLOCK', 'ACCEPT'], ['sce', 'SCE', 'NORMAL', 'AUX'], ['sband', 'S BAND PWR AMPL', 'HIGH', 'LOW'], ['pmp', 'PMP', 'NORMAL', 'AUX'], ['fc1', 'FUEL CELL 1', 'ON', 'RESET'], ['fc2', 'FUEL CELL 2', 'ON', 'RESET'], ['fc3', 'FUEL CELL 3', 'ON', 'RESET'], ['waste', 'WASTE H2O DUMP', 'AUTO', 'OFF']];
const bolt = {
  begin() { this.on = {}; this.hit = null; this.sce = null; this.cells = 3; this.wrong = 0; this.over = false; this.two = false; this.told = false; },
  hand(A) { this.b = {}; const p = el('div', { class: 'tablero' }, ...SW.map(([k, t, a, b]) => { const e = el('button', { class: 'tg', 'aria-pressed': false, onclick: () => this.flip(A, k, e) }, el('small', {}, a), el('i'), el('small', {}, b), el('span', {}, t)); this.b[k] = e; return e; })); return [p]; },
  flip(A, k, e) {
    if (this.hit === null || this.over) { A.banner('Todo va bien. No toques nada'); return; } A.sound.key(); const c = A.c, t = c.met; const on = (this.on[k] = !this.on[k]); e.setAttribute('aria-pressed', on);
    if (k === 'sce') { if (on && this.sce === null) { this.sce = t; A.banner('¡Vuelven los datos! Ahora, las tres células de combustible'); A.sound.quindar(); } return; }
    if (k.startsWith('fc')) { if (this.sce === null) { A.banner('Con los datos revueltos no sabéis si hay un cortocircuito. Primero, los instrumentos', true); this.wrong++; this.on[k] = false; e.setAttribute('aria-pressed', false); return; } if (on) { this.cells++; A.banner(`Célula ${k[2]} otra vez en línea`); } else { this.cells--; } return; }
    this.wrong++; A.banner(`${SW.find((x) => x[0] === k)[1]} no arregla nada`, true); setTimeout(() => { this.on[k] = false; e.setAttribute('aria-pressed', false); }, 500);
  },
  tick(A) {
    const c = A.c, t = c.met; if (this.over) return; if (c.abortT != null || c.destroyed) { this.over = true; A.finish({ bad: true, h: 'Aborto', p: 'La torre os ha sacado de allí, pero el cohete estaba sano: el Saturn llevaba su propio ordenador, y los rayos no lo tocaron.' }); return; }
    if (this.hit === null && t > 36.5) { this.hit = t; this.cells = 0; A.flash(); A.master(true); } if (!this.two && t > 52) { this.two = true; A.flash(); }
    if (!this.told && t > 97 && this.sce === null) { this.told = true; A.banner('Houston: «Prueba SCE en auxiliar»'); this.b.sce.classList.add('hint'); }
    if (this.sce !== null && this.cells === 3) { this.over = true; const s = t - this.hit, a = this.sce - this.hit; A.master(false); A.finish({ pts: max(0.1, 10 - max(0, a - 12) * 0.06 - max(0, s - a - 10) * 0.08 - this.wrong * 0.6 - (this.told ? 1.5 : 0)), h: 'Misión salvada', p: `SCE en auxiliar a los ${num(a)} segundos del rayo${this.told ? ', con la ayuda de Houston' : ', antes de que Houston lo dijera'}, y las tres células en línea a los ${num(s)}. ${this.wrong ? `Interruptores equivocados: ${this.wrong}.` : 'Sin tocar nada de más.'} En 1969 lo encontró Alan Bean, que recordaba dónde estaba.` }); return; }
    if (t > 175) { this.over = true; A.finish({ bad: true, h: 'Sin corriente', p: 'Las baterías no aguantan hasta la órbita y Houston cancela la misión. El interruptor era SCE, a AUX; después, las tres células a RESET.' }); }
  },
  rows(A) { const j = this.hit !== null && this.sce === null, r = (a, b, d = 1) => num(a + Math.random() * (b - a), d), k = this.cells, bad = this.hit !== null && k < 3; return [['Bus A', (j ? r(0, 60) : num(k ? 27.6 + k * 0.6 : 24.1, 1)) + ' V', 0, bad], ['Bus B', (j ? r(-20, 90) : num(k ? 27.4 + k * 0.6 : 24, 1)) + ' V', 0, bad], ['Células', j ? r(0, 9, 0) + ' de ' + r(0, 9, 0) : `${k} de 3`, 0, bad], ['Telemetría', j ? '¿#%&?' : 'bien', 0, j], ['Altitud', num(max(0, A.c.altitude()) / 1000, 1) + ' km']]; },
  text(A) { const t = A.c.met; return this.hit === null ? `Llueve sobre Cabo Kennedy. Abre los ojos: el rayo cae a los 36 segundos. Vas por el ${num(max(0, t))}.` : this.sce === null ? (this.told ? 'Houston: SCE a AUX. Está en la segunda fila.' : '¡Rayo! Todas las luces a la vez y datos sin sentido. Un interruptor pasa los instrumentos a su alimentación de reserva. ¿Cuál?') : this.cells < 3 ? 'Instrumentos de vuelta. Las células se desconectaron solas para protegerse: ponlas en RESET, de una en una.' : 'Todo en línea.'; },
  draw(A, g, W, H) { if (this.hit === null || this.over) return; const t = performance.now() / 260 | 0, L = ['FC BUS DISCONNECT', 'MN BUS A UNDERVOLT', 'MN BUS B UNDERVOLT', 'AC BUS 1', 'AC BUS 1 OVERLOAD', 'FUEL CELL 1', 'FUEL CELL 2', 'FUEL CELL 3'], w = min(150, W * 0.36); L.forEach((s, i) => { const n = i > 4 ? this.on['fc' + (i - 4)] : this.cells > 1; if (n) return; g.fillStyle = (i + t) % 7 ? '#d9852c' : '#8d5a24'; g.fillRect(W - w - 10, 186 + i * 19, w, 16); g.fillStyle = '#1a1206'; g.font = '600 11px Jost'; g.textAlign = 'center'; g.fillText(s, W - w / 2 - 10, 198 + i * 19); }); },
};

// ---- 7. La salida de la Tierra ----------------------------------------------------------------
const MID = 0.64, rise = {
  begin(c) { this.lens = 80; this.color = false; this.film = null; this.look = [0.35, 0.1, 0.16]; this.vel = [0, 0]; this.over = false; this.set = false; this.shots = 0; this.t0 = null; },
  hand(A) {
    this.z = btn('Teleobjetivo de 250 mm', () => { this.lens = this.lens === 80 ? 250 : 80; }); this.c2 = btn('Pedir película en color', () => { if (this.color || this.film) return; this.film = 7; A.banner('Anders: «¡Pásame ese rollo en color, rápido!»'); }); this.sh = btn('Disparar', () => { this.fire = true; }, 'go');
    return [stick((x, y) => { this.vel = [x, y]; }), el('div', { class: 'rods foto' }, this.sh, this.z, this.c2, el('div', { class: 'par' }, el('button', { class: 'btn', 'aria-label': 'Girar a la izquierda', ...press(() => { this.tw = -1; }, () => { this.tw = 0; }) }, '⟲'), el('button', { class: 'btn', 'aria-label': 'Girar a la derecha', ...press(() => { this.tw = 1; }, () => { this.tw = 0; }) }, '⟳')))];
  },
  arm(A) { // órbita a 110 km, con la Tierra a punto de asomar
    const c = A.c, R = c.moonRadius, r = R + 110000, e = unit([cos(0.414), -0.01, sin(0.414)]), p = unit(cross(cross(e, [0.05, 1, 0.1]), e)), q = unit(cross(p, e)), w = Math.sqrt(4.9028e12 / r ** 3); this.e = e; let th = PI / 2 + Math.acos(R / r) + 2.4 * RAD; const st = { step: (dt) => { th -= w * dt; const s = sin(th), k = cos(th); c.r = add(mulS(e, r * k), mulS(q, r * s)); c.v = add(mulS(e, r * w * s), mulS(q, -r * w * k)); c.thrust = 0; c.jetLevel.fill(0); } }; c.pilot = st; st.step(0); this.set = true; const L = local(c.r), d = L.to(e); this.yaw = atan2(d[0], d[2]); this.w = w;
  },
  tick(A, dt) {
    if (!this.set) this.arm(A); const v = A.app.view, s = this.look, k = this.lens === 250 ? 0.16 : 0.42, real = A.real; if (this.fire) { this.fire = false; this.shoot(A); return; } s[0] -= this.vel[0] * k * real; s[1] -= this.vel[1] * k * real; s[1] = max(-1.2, min(1, s[1])); s[2] += (this.tw || 0) * 0.35 * real; if (this.film) { this.film -= real; if (this.film <= 0) { this.film = null; this.color = true; A.banner('Rollo en color cargado'); } }
    this.z.textContent = this.lens === 80 ? 'Teleobjetivo de 250 mm' : 'Volver a 80 mm'; this.c2.textContent = this.color ? 'Película en color' : this.film ? 'Cambiando el rollo…' : 'Pedir película en color'; this.c2.disabled = this.color || !!this.film;
    const y = this.yaw + s[0], p = s[1] - 0.345, dir = [sin(y) * cos(p), sin(p), cos(y) * cos(p)], rt = [cos(y), 0, -sin(y)], up0 = cross(dir, rt).map((x) => x), up = up0[1] < 0 ? up0.map((x) => -x) : up0, side = this.side = min(v.w * 0.94, v.h * 0.58); v.shot = { dir, up: add(mulS(up, cos(s[2])), mulS(rt, sin(s[2]))), fov: 2 * Math.atan(Math.tan((this.lens === 250 ? 12.6 : 37.9) * RAD / 2) * v.h / side) / RAD };
  },
  /** Dónde está la Tierra en el fotograma, de −1 a 1, y a qué altura sobre el horizonte. */
  where(A) { const v = A.app.view, c = A.c, L = local(c.r), d = L.to(this.e), p = v.toScreen?.(d[0] * 5000, d[1] * 5000, d[2] * 5000), dip = Math.acos(c.moonRadius / len(c.r)); return { p: p && [(p[0] - v.w / 2) / (this.side / 2), (p[1] - v.h * MID) / (this.side / 2)], up: (Math.asin(d[1]) + dip) / RAD }; },
  shoot(A) {
    const v = A.app.view, q = this.where(A), S = this.side, W = v.w, H = v.h; v.draw(A.c); const src = v.c, k = src.width / W, cv = document.createElement('canvas'); cv.width = cv.height = 900; const g = cv.getContext('2d'); g.drawImage(src, (W - S) / 2 * k, (H * MID - S / 2) * k, S * k, S * k, 0, 0, 900, 900); if (!this.color) { const d = g.getImageData(0, 0, 900, 900), x = d.data; for (let i = 0; i < x.length; i += 4) { const y = max(0, min(255, (x[i] * 0.3 + x[i + 1] * 0.59 + x[i + 2] * 0.11 - 128) * 1.08 + 128)); x[i] = x[i + 1] = x[i + 2] = y; } g.putImageData(d, 0, 0); } this.shots++; A.flash(true); A.sound.key();
    const inn = q.p && max(abs(q.p[0]), abs(q.p[1])) < 0.94, seen = q.up > -0.9, e = q.up; const tilt = abs(this.look[2]) / RAD, low = this.look[1] !== undefined; let n = 0, why = []; if (!inn || !seen) { A.photo(cv, { bad: true, h: 'Solo Luna', p: seen ? 'La Tierra se ha quedado fuera del encuadre.' : 'Todavía no ha salido. Paciencia: asoma por el horizonte, delante de la nave.' }); return; }
    n = 3 + (this.lens === 250 ? 2.5 : 0.5) + (this.color ? 2 : 0) + max(0, 1.5 - tilt * 0.22) + (e > 1 && e < 8 ? 1 : 0.2); if (this.lens !== 250) why.push('con el 250 mm saldría mucho más grande'); if (!this.color) why.push('en color sería otra cosa'); if (tilt > 4) why.push('el horizonte está torcido'); if (e < 1) why.push('aún no había salido entera'); const m = max(abs(q.p[0]), abs(q.p[1])); if (m > 0.75) { n -= 0.6; why.push('la Tierra roza el borde'); }
    A.photo(cv, { pts: min(10, max(0.1, n)), h: n > 9 ? 'Una foto para la historia' : 'La Tierra, desde la Luna', p: why.length ? `Se puede mejorar: ${why.join(', ')}.` : 'A Anders le salió así el 24 de diciembre de 1968, con 1/250 de segundo a f/11.' });
  },
  rows(A) { const q = this.set ? this.where(A) : null; return [['Objetivo', this.lens + ' mm'], ['Película', this.color ? 'color' : 'blanco y negro'], ['Tierra', !q ? '–' : q.up < -1 ? 'bajo el horizonte' : 'a ' + num(max(0, q.up), 1) + '°'], ['Horizonte', num(abs(this.look[2]) / RAD) + '° torcido', 0, abs(this.look[2]) > 0.09]]; },
  text(A) { const q = this.set ? this.where(A) : { up: -9 }; return q.up < -1 ? `Cuarta órbita. La Tierra saldrá por el horizonte en ${num(max(0, (-q.up - 0.95) / (this.w / RAD * 1)))} segundos. Endereza la cámara y prepara el objetivo.` : q.up > 12 ? 'Ya está muy alta: el suelo se queda fuera del teleobjetivo. Repite para verla salir otra vez.' : 'Ahí está. Encuádrala con el horizonte y dispara.'; },
  draw(A, g, W, H) { const S = this.side || 200, x = (W - S) / 2, y = H * MID - S / 2; g.save(); g.fillStyle = 'rgba(8,10,10,.66)'; g.beginPath(); g.rect(0, 0, W, H); g.rect(x, y, S, S); g.fill('evenodd'); g.strokeStyle = '#ffffffcc'; g.lineWidth = 1.5; g.strokeRect(x, y, S, S); g.strokeStyle = '#ffffff55'; g.beginPath(); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const X = W / 2 + a * S / 3, Y = H * MID + b * S / 3; g.moveTo(X - 5, Y); g.lineTo(X + 5, Y); g.moveTo(X, Y - 5); g.lineTo(X, Y + 5); } g.stroke(); g.restore(); },
};

// ---- 8. Sin ordenador principal ----------------------------------------------------------------
const dead = {
  begin(c) { this.at = c.t + 11; this.t0 = this.tg = this.ta = this.cut = null; this.min = 1e9; this.read = {}; this.over = false; c.solo = false; },
  hand(A) {
    this.sw = guidSwitch(); this.ab = btn('ABORT STAGE', () => { const c = A.c; if (c.staged || c.landed) return; if (!c.dark) { A.banner('Todo va bien. Todavía no'); return; } c.abortStage(); A.sound.bang?.(); A.banner(c.guid === 'ags' ? 'Etapa inferior fuera. Manda el AGS' : 'Etapa inferior fuera, y nadie sujeta la nave: GUID CONT a AGS', c.guid !== 'ags'); }, 'ab');
    this.deda = makeDeda((a) => { this.read[a] = 1; }); return [el('div', { class: 'agsx' }, el('div', { class: 'agst' }, el('div', {}, el('small', {}, 'GUID CONT'), this.sw.e), this.ab), this.deda.e)];
  },
  tick(A) {
    const c = A.c, t = c.t; this.sw.update(); this.deda.update(); this.ab.disabled = c.staged; if (this.over) return;
    if (this.t0 === null && t > this.at) { this.t0 = t; c.killAGC(); c.solo = true; A.master(true); A.flash(true); A.app.voices.stop?.(); A.banner('El ordenador principal ha muerto', true); if (A.app.speed > 1) A.app.setSpeed(1); }
    if (this.t0 === null) return; this.min = min(this.min, c.altitude());
    if (this.tg === null && c.guid === 'ags') { this.tg = t - this.t0; A.master(false); } if (this.ta === null && c.staged) this.ta = t - this.t0;
    if (c.touchdown && t > c.touchdown.t + 2) { this.over = true; A.finish({ bad: true, h: c.destroyed ? 'Nave destruida' : 'En el suelo', p: this.tg === null ? 'Con el ordenador principal muerto nadie sujetaba la nave. GUID CONT a AGS, lo primero.' : this.ta === null ? 'El AGS sujetaba la nave, pero no sabe aterrizar. Había que soltar la etapa inferior y volver a subir.' : 'El motor de ascenso ha llegado tarde. Cada segundo de caída son treinta metros.' }); return; }
    if (this.cut === null && c.staged && c.ags.wasOn && !c.ags.engine && c.altitude() > 12000) { this.cut = t; A.app.setSpeed(1); A.sound.quindar(); A.banner('El AGS ha cortado el motor'); }
    if (this.cut !== null && (this.read[403] || t > this.cut + 60)) {
      this.over = true; const mu = 4.902778e12, r = len(c.r), v = len(c.v), a = 1 / (2 / r - v * v / mu), h = len(cross(c.r, c.v)), e = Math.sqrt(max(0, 1 - h * h / mu / a)), R = c.moonRadius, lo = (a * (1 - e) - R) / 1000, hi = (a * (1 + e) - R) / 1000;
      const pts = max(0.1, min(10, 10 - max(0, this.tg - 4) * 0.2 - max(0, this.ta - 12) * 0.12 - max(0, 1000 - this.min) / 250 - (this.read[403] ? 0 : 1.5))); A.finish(lo < 5 ? { bad: true, h: 'Órbita demasiado baja', p: `El punto más bajo queda a ${num(lo, 1)} km. Las montañas pasan muy cerca.` } : { pts, h: 'De vuelta sin ordenador', p: `Órbita de ${num(lo, 1)} por ${num(hi, 1)} km. AGS a los ${num(this.tg)} segundos, etapa fuera a los ${num(this.ta)} y ${num(this.min)} metros de altura mínima. ${this.read[403] ? 'Y la órbita, comprobada en el DEDA.' : 'Faltó comprobar la órbita en el DEDA.'} Todo lo ha calculado el programa del AGS que voló en el Eagle.` });
    }
  },
  rows(A) { const c = A.c, u = unit(c.r), g = c.groundVelocity(), vv = dot(g, u), vh = len(sub(g, mulS(u, vv))), o = c.ags?.orbit, h = max(0, c.altitude()); return [['Altitud', h > 9999 ? num(h / 1000, 1) + ' km' : num(h) + ' m', 0, this.t0 !== null && !c.staged && h < 900], ['Vertical', num(vv, 1) + ' m/s'], ['Horizontal', num(vh) + ' m/s'], ['Combustible', num(c.staged ? c.mass.ascProp : c.mass.descProp) + ' kg'], ['Inclinación', num(Math.acos(max(-1, min(1, dot(c.body[0], u)))) / RAD) + '°', 1], ['Órbita del AGS', o && o.lo > 0 ? `${num(o.lo / 1000)} × ${num(o.hi / 1000)} km` : 'aún no', 1]]; },
  text(A) {
    const c = A.c, h = c.altitude(); if (this.t0 === null) return 'P64: todo va bien. El ordenador principal baja la nave y el AGS escucha en silencio.'; if (this.over) return '';
    if (this.tg === null) return '¡DSKY apagado! El motor sigue como estaba, pero nadie sujeta la nave. GUID CONT a AGS.'; if (this.ta === null) return 'El AGS sujeta la nave, pero no sabe aterrizar. ABORT STAGE: suelta la etapa inferior y sube.';
    if (this.cut !== null) return 'Motor cortado. ¿Vale esta órbita? Toca «Órbita», o CLR, 403, READ OUT: el punto más bajo, en décimas de milla náutica.'; if (c.groundVelocity && dot(c.groundVelocity(), unit(c.r)) < 0) return 'Motor de ascenso en marcha. Primero frena la caída; después, arriba.';
    return h < 8000 ? 'Sube derecho y luego se tumba para ganar velocidad. En el DEDA, la velocidad a la que subes.' : 'Siete minutos hasta la órbita; puedes acelerar el tiempo. «Falta» dice la velocidad que queda por ganar.';
  },
  draw() {},
};

// ---- 9. Reentrada sin ordenador ----------------------------------------------------------------
const blind = {
  begin(c) { this.at = c.t + 9; this.t0 = this.ts = null; this.over = false; this.last = 0; this.gd = 0; c.scs = null; c.solo = false; },
  hand() { this.E = makeEms(); return [this.E.e]; },
  tick(A, dt) {
    const c = A.c, e = c.ems; this.E.update(); if (e && dt > 0) { this.gd += ((e.g - this.last) / dt - this.gd) * min(1, dt / 1.2); this.last = e.g; } if (this.over) return;
    if (this.t0 === null && c.t > this.at) { this.t0 = c.t; c.killAGC(); c.solo = true; A.master(true); A.flash(true); A.banner('El ordenador ha muerto', true); if (A.app.speed > 1) A.app.setSpeed(1); } if (this.t0 === null) return;
    if (this.ts === null && c.scs) { this.ts = c.t - this.t0; A.master(false); }
    const h = c.altitude(); if (c.destroyed) { this.over = true; A.finish({ bad: true, h: 'Cápsula perdida', p: `${num(c.peakG)} g. Con la sustentación hacia abajo, la cápsula se hunde en el aire denso a once kilómetros por segundo.` }); return; }
    if (e?.trace.length && h > 124000 && dot(c.v, c.r) > 0) { this.over = true; A.finish({ bad: true, h: 'Rebote', p: `Fuera de la atmósfera otra vez, a ${num(len(c.v))} m/s. Cuando las g empiezan a caer por encima de 26.000 pies por segundo hay que girar hacia abajo, y pronto: la cápsula tarda nueve segundos en dar media vuelta.` }); return; }
    if (c.chute) { this.over = true; const m = c.miss(), k = m.km, g = c.peakG, pts = max(0.1, min(10, 10.2 - k * 0.012 - max(0, k - 250) * 0.008 - max(0, g - 8) * 0.8 - max(0, (this.ts ?? 60) - 15) * 0.05)); A.finish({ pts, h: 'Paracaídas fuera', p: `A ${num(k, k < 20 ? 1 : 0)} km del portaaviones, con un pico de ${num(g, 1)} g. El EMS cree que faltan ${num(e.miles, 1)} millas. ${this.ts === null ? 'Y sin nadie a los mandos. ' : ''}${k < 60 ? 'Mejor que la media de los pilotos que lo ensayaron.' : k < 200 ? 'En los ensayos de la NASA, la media era fallar por unos 90 km.' : 'El rescate va a tardar.'}` }); }
  },
  rows(A) { const c = A.c, e = c.ems; if (!e) return [['Altitud', num(c.altitude() / 1000, 1) + ' km']]; return [['Aceleración', num(e.g, 1) + ' g', 0, e.g > 8], ['Velocidad', num(e.v / 1000, 1) + ' mil pies/s'], ['Al blanco', num(e.miles) + ' millas', 1], ['Pico', num(c.peakG, 1) + ' g', 1], ['Propulsores', num(c.cmrcs) + ' kg', 1]]; },
  text(A) {
    const c = A.c, e = c.ems; if (this.t0 === null) return 'Últimos segundos en el vacío. El ordenador gobierna y el EMS está ajustado.'; if (c.chute) return 'Paracaídas de frenado. El resto es cosa del viento.'; if (!c.scs) return '¡Pantalla negra! Nadie sujeta la cápsula. SC CONT a SCS.'; if (!e) return '';
    if (!e.on) return 'Sustentación hacia arriba, con la flecha verde en lo alto, y a esperar la luz de 0,05 g.'; if (e.g > 7.5) return 'Demasiadas g. Sustentación hacia arriba.'; const up = abs(c.bank) < 1.2;
    if (e.v > 26000) { if (e.trace.length < 90 && this.gd > 0.02) return e.light > 0 ? 'LIFT UP: el pasillo es bueno. Déjala arriba mientras suben las g.' : 'Déjala arriba mientras suben las g.'; if (this.gd < -0.02 && (e.g < 6 || this.gd < -0.12)) return up ? '¡Las g caen! Gira ya hacia abajo o rebotas: la media vuelta tarda.' : e.g < 2.5 ? 'Sigue abajo hasta que las g dejen de caer.' : 'Bien. Busca unas 3 g y mantenlas.'; return e.g > 4 ? 'Sustentación hacia arriba para no pasar de g, atento a cuando empiecen a caer.' : 'Mantén unas 3 g hasta bajar de 26.000 pies por segundo.'; }
    if (e.v < 4000) return 'Ya no hay velocidad que repartir. Sustentación arriba y a esperar los paracaídas.'; const v = verdict(e); if (!v) return 'Casi sin g. De lado, a 90 grados, hasta que vuelvan.';
    return v.side > 0 ? 'Te pasas: más g. Gira hacia abajo, más de 90 grados.' : v.side < 0 ? 'No llegas: menos g. Gira hacia arriba, menos de 45 grados.' : 'Estás en tu línea. Mantén esas g, unos 60 u 80 grados, y cambia de lado cada medio minuto para no irte de costado.';
  },
  draw() {},
};

mcc.clock = (A) => 105 * 3600 + 18 * 60 + 28 + (A.c.pilot?.T ?? -75); chase.clock = function () { return 124 * 3600 + 29 * 60 + 17 + this.p.t; }; walk.clock = (A) => ((A.c.flight || 11) === 11 ? 109 * 3600 + 30 * 60 + (A.app.view.drive?.t || 0) : null); golf.clock = (A) => 135 * 3600 + 8 * 60 + (A.c.t % 3600); rise.clock = function (A) { return 75 * 3600 + 47 * 60 + 50 + (A.c.t - (this.t0 ??= A.c.t)); };
export const ACTS = { m1: entry, m2: mcc, m3: chase, m4: walk, m5: golf, m6: bolt, m7: rise, m8: dead, m9: blind };
export class Acts {
  constructor(app, api) { Object.assign(this, api, { app, a: null, box: document.querySelector('#hand8') }); }
  get c() { return this.app.craft; }
  get name() { return Object.keys(ACTS).find((k) => ACTS[k] === this.a) || null; }
  begin(id, c) { this.stop(); const a = ACTS[id]; if (a) this.open(a, c, id); }
  open(a, c, id) { this.a = a; a.begin(c, this); this.box.className = 'hand act ' + id; this.box.replaceChildren(...a.hand(this)); this.box.hidden = false; }
  stop() { const v = this.app.view; if (this.a === golf) golf.tee = null; this.a = null; this.box.hidden = true; if (v) { v.shot = v.earthAt = v.spots = null; v.surf?.clear?.(); } }
  tick(real, dt) { this.real = real; this.a?.tick(this, dt); }
}
