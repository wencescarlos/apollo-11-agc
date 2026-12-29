/*
 * AGS, el sistema de aborto del módulo lunar: el ordenador AEA con su programa original (Flight Program 6 u 8), los giróscopos y acelerómetros
 * fijos al casco (ASA), el teclado DEDA y la electrónica de propulsores ATCA en modo AGS.
 * El reparto de señales y las ganancias siguen a NASSP (lm_ags.cpp y lmscs.cpp, GPL-2.0-or-later).
 */
import { AEA, P } from '../agc/aea.js';
import { add, sub, mulS, mv, cross, len, dot } from './math.js';
const FT = 0.3048, MU = 4.902778e12, M18 = 0o777777, sx = (v) => (v & 0o400000 ? v - 0o1000000 : v), DEG = 57.29577951;
const GYRO = 65536, ACC = 1 / (0.003125 * FT);       // pulsos por radián y por m/s
/** Constantes que se cargaban antes de cada vuelo: las de los Apolos 11 y 12, bajando y en el despegue. */
const COMMON = { 0o274: -9000, 0o307: 41117, 0o454: 1120, 0o473: -128000, 0o561: 5243, 0o566: 3431, 0o600: -52429, 0o602: 0, 0o616: 0, 0o622: 62, 0o630: 110189, 0o654: -26972, 0o655: 7402, 0o657: 27 };
const PADS = {
  '11d': { 0o224: 94359, 0o225: 90855, 0o226: 109863, 0o227: -85181, 0o465: 312 }, '11a': { 0o224: 94359, 0o225: 91652, 0o226: 91652, 0o227: -85181, 0o465: 512 },
  '12d': { 0o224: 94341, 0o225: 90919, 0o226: 109863, 0o227: -80586, 0o465: 312, 0o655: 5482, 0o657: 34 }, '12a': { 0o224: 94341, 0o225: 91655, 0o226: 91655, 0o227: -78475, 0o465: 550, 0o655: 5482, 0o657: 34 },
};
/** Escala y unidad de cada dirección del DEDA, según la rutina SFTEST del programa: última dirección octal, unidad y valor de la última cifra. */
const UNITS = [[0o172, 'oct'], [0o253, 'ft', 100], [0o257, 'min', 0.1], [0o271, 'fps', 0.1], [0o276, 'min', 0.1], [0o305, 'deg', 0.01], [0o313, 'min', 0.01], [0o337, 'nmi', 0.1], [0o351, 'ft', 100], [0o371, 'fps', 0.1], [0o377, 'min', 0.1], [0o401, 'oct'], [0o405, 'nmi', 0.1], [0o417, 'oct'], [0o503, 'fps', 0.1], [0o537, 'oct'], [0o543, 'acc', 0.001], [0o546, 'dph', 0.01], [0o613, 'oct'], [0o622, 'n', 1], [0o704, 'oct']];
export const unitOf = (a) => UNITS.find((u) => a <= u[0])?.slice(1) || ['no'];
export const fpFor = (flight) => ((flight || 11) >= 15 ? 8 : 6);

export class AGS {
  constructor(rom, fp = 6) {
    this.fp = fp; this.cpu = new AEA(rom); this.cpu.onOutput = (c, v) => this.output(c, v);
    this.deda = { d: Array(9).fill(15), n: 0, err: false, key: '', until: 0 };
    this.att = [0, 0, 0, 0, 0, 0]; this.err = [0, 0, 0]; this.alt = 0; this.rate = 0; this.lateral = 0;
    this.pulse = [0, 0, 0, 0, 0, 0]; this.frac = 0; this.k = 0; this.amp = new Float64Array(8); this.phase = new Float64Array(8); this.jets = new Float64Array(16);
    this.queue = []; this.start = false; this.trim = [0, 0]; this.on = true; this.ms = 0; this.feed = []; this.feedT = 0; this.wasOn = false;
  }
  // ---- Señales de entrada y salida ------------------------------------------------------------
  bit(port, n, on) { if (on) this.cpu.i[port] &= ~(1 << n); else this.cpu.i[port] |= 1 << n; }
  output(ch, v) {
    const c = this.cpu;
    if (ch >= 0o20 && ch <= 0o25) this.att[ch - 0o20] = sx(v) / 131072;
    else if (ch >= 0o30 && ch <= 0o32) this.err[ch - 0o30] = (v & 0o400000 ? -1 : 1) * (v & 0o377777) / 256 * 0.5113269e-3;          // signo y magnitud
    else if (ch === 0o27) { const d = this.deda; if (!d.mute) { if (d.n === 9) d.n = 0; d.d[d.n++] = (v >> 13) & 15; } c.o[P.DISC] |= 0o20; } else if (ch === 0o40 && !(v & 0o10)) {
      const d = this.deda; if (d.err) c.i[P.I2200] = 15 << 13; else { c.i[P.I2200] = d.d[0] << 13; d.d.shift(); d.d.push(15); if (d.n > 0) d.n--; }
      c.o[P.DISC] |= 0o10;
    }
  }
  get engine() { const d = this.cpu.o[P.DISC]; return !(d & 0o2000) && !!(d & 0o1000); }
  get fault() { return !(this.cpu.o[P.DISC] & 0o400); }
  // ---- DEDA -----------------------------------------------------------------------------------
  press(k) {
    const d = this.deda; if (!this.on) return;
    if (k === 'C') { d.d.fill(15); d.n = 0; d.err = false; d.mute = 1; this.hold(13); } else if (k === 'R') { if (d.n === 3) this.hold(10); else d.err = true; } else if (k === 'E') { if (d.n === 9) this.hold(11); else d.err = true; } else if (k === 'H') { if (d.n === 3 || d.n === 9) this.hold(12); else d.err = true; } else if (k === '+' || k === '-') { if (d.n === 3) d.d[d.n++] = k === '+' ? 0 : 1; else d.err = true; } else if (d.n < 3 ? +k <= 7 : d.n > 3 && d.n < 9) d.d[d.n++] = +k; else d.err = true;
  }
  /** Teclea solo, al ritmo de una persona. */
  enter(s) { if (s[0] === 'C') this.feed.length = 0; this.feed.push(...s); }
  type(s, wait) { for (const k of s) { this.press(k); wait('CREH'.includes(k) ? 1200 : 5); } }
  /** El programa solo mira el teclado cada medio segundo: una tecla de función espera a que haya visto la anterior. */
  hold(n) { this.deda.wait = n; }
  send(n) { for (const x of [10, 11, 12, 13]) this.bit(P.I2040, x, x === n); this.deda.until = this.ms + 150; }
  /** Las dos ventanillas del panel: dirección y dato con signo. */
  get shown() { const d = this.deda.d, c = (x) => (x > 9 ? ' ' : String(x)); return { addr: d.slice(0, 3).map(c).join(''), sign: d[3] > 9 ? ' ' : d[3] ? '-' : '+', data: d.slice(4).map(c).join('') }; }
  /** Valor de una celda en unidades reales. scale: posición del punto binario. */
  cell(a, scale) { return sx(this.cpu.m[a]) * 2 ** (scale - 17); }
  vec(a, scale) { return [0, 1, 2].map((i) => this.cell(a + i, scale) * FT); }
  get clock() { return this.cell(0o377, 18); }
  /** Vector de estado propio: posición y velocidad, en metros. */
  get nav() { return { r: this.vec(0o340, 23), v: this.vec(0o360, 13), rc: this.vec(0o344, 23), vc: this.vec(0o364, 13), h: this.cell(0o337, 23) * FT, hdot: this.cell(0o367, 13) * FT }; }
  /** Pericynthion y apocynthion de la órbita actual, en metros sobre el lugar de alunizaje. */
  get orbit() { return { lo: this.cell(0o403, 23) * FT, hi: this.cell(0o315, 23) * FT }; }

  // ---- Puesta en marcha -----------------------------------------------------------------------
  /**
   * Deja el AGS como lo tenía la tripulación: constantes cargadas, reloj, vector de estado metido por el DEDA (414+20000) y ejes alineados.
   * met: tiempo de misión. csm: { r, v } del Columbia en ese momento, en metros.
   */
  prime(lm, met, csm) {
    const c = this.cpu, m = c.m, put = (a, v, s) => { m[a] = Math.round(v / 2 ** (s - 17)) & M18; }, down = lm.scenario !== 'ascent', n = lm.flight || 11;
    if (this.fp === 6) for (const [a, v] of Object.entries({ ...COMMON, ...PADS[(n > 11 ? '12' : '11') + (down ? 'd' : 'a')] })) m[+a] = v & M18; else m[0o616] = 0;
    const base = this.fp === 8 ? 5697785 : (n > 11 ? (down ? 89000 : 89027) : down ? 88963 : 88999) * 64, rad = lm.moonRadius / FT, off = Math.abs(rad - base) > 700 ? rad - base : 0;
    if (off) for (const a of this.fp === 8 ? [0o224] : [0o224, 0o225, 0o226]) put(a, sx(m[a]) * 64 + off, 23);
    put(0o231, rad, 23); put(0o232, 60000, 23);
    this.k = n === 11 ? (down ? 90 : 120) * 3600 : Math.floor(met / 36000) * 36000;
    const T = 14, fall = (r, v, t) => { const n = Math.max(1, Math.ceil(t / 0.05)), h = -t / n; for (let i = 0; i < n; i++) { const a = (q) => mulS(q, -MU / len(q) ** 3), v1 = add(v, mulS(a(r), h / 2)); r = add(r, mulS(v1, h)); v = add(v1, mulS(a(r), h / 2)); } return [r, v]; };
    const S = [...(lm.landed ? [lm.r, cross(lm.omega, lm.r)] : fall(lm.r, lm.v, T)), ...fall(csm.r, csm.v, T)], t0 = met - this.k - T;
    this.guide(lm);
    for (let i = 0; i < 1000; i++) this.ms1([0, 0, 0], [0, 0, 0]);            // arranque y autocomprobación
    if (lm.landed) m[0o604] = 0o400000;                                        // sobre la superficie
    S.forEach((q, i) => q.forEach((x, k) => put([0o240, 0o260, 0o244, 0o264][i] + k, x / FT, i % 2 ? 13 : 23)));
    const whole = Math.floor(t0 / 2) * 2;                                      // los relojes: parte alta de 2 en 2 s, parte baja a escala 1
    for (const [a, b] of [[0o254, 0o255], [0o272, 0o273]]) { put(a, whole, 18); put(b, t0 - whole, 1); }
    put(0o377, whole, 18); put(0o353, t0 - whole, 1);
    const wait = (ms) => { for (let i = 0; i < ms; i++) this.ms1([0, 0, 0], [0, 0, 0]); };
    this.type('C414+30000E', wait); wait(1500); this.type('C414+20000E', wait); 
    // La carga por el DEDA redondea el tiempo y su predictor de órbitas no sirve cerca del suelo: el último ciclo de navegación se afina con el estado real
    for (let last = m[0o340]; this.ms < T * 1000 + 1000;) {
      wait(1); if (lm.landed || this.ms < 11000 || m[0o340] === last) continue;
      wait(1); fall(lm.r, lm.v, (T * 1000 + 1000 - this.ms) / 1000).forEach((q, i) => q.forEach((x, k) => put([0o340, 0o360][i] + k, x / FT, i ? 13 : 23))); last = m[0o340];
    }
    this.press('C'); this.feedT = this.ms + 900; this.enter('367R'); this.queue = [];           // la tripulación lo deja leyendo la velocidad vertical
    this.align(lm); m[0o400] = 1 << 14; m[0o410] = 0;
    return this;
  }
  /** Copia los ejes del casco en las células de cosenos directores: el resultado exacto de un 400+30000. */
  align(lm) { const m = this.cpu.m, b = lm.body; b[0].forEach((x, i) => { m[A(1, i)] = Math.round(x * 65536) & M18; }); b[1].forEach((x, i) => { m[A(2, i)] = Math.round(x * 65536) & M18; }); b[2].forEach((x, i) => { m[A(3, i)] = Math.round(x * 65536) & M18; }); }
  /** Interruptores que lee el AEA. */
  guide(lm) {
    const ags = lm.guid === 'ags', i = P.I2020;
    this.bit(i, 9, lm.abort === 'stage'); this.bit(i, 10, lm.abort === 'descent');
    this.bit(i, 11, lm.staged && lm.engineOn); this.bit(i, 12, !lm.staged && lm.engineOn);
    this.bit(i, 13, lm.mode === 'auto'); this.bit(i, 14, !ags || (lm.mode === 'hold' && lm.rhc.some((x) => x)));
  }
  /** Un milisegundo: un pulso de giróscopos y acelerómetros y 1.024 ciclos de ordenador. */
  ms1(ang, dv) {
    const c = this.cpu, ports = [P.I6010, P.I6002, P.I6004, P.I6020, P.I6040, P.I6100];
    for (let i = 0; i < 6; i++) { const x = (this.pulse[i] += i < 3 ? ang[i] * GYRO : dv[i - 3] * ACC), n = Math.max(-29, Math.min(29, Math.trunc(x))); this.pulse[i] = x - n; c.i[ports[i]] = (c.i[ports[i]] + (32 + n) * 64) & 0o377700; }
    const end = (this.end ??= c.cycle) + 1024; while (c.cycle < end) c.step(); this.end = end;
    this.ms++; if (this.deda.until && this.ms >= this.deda.until) { for (const x of [10, 11, 12, 13]) this.bit(P.I2040, x, false); this.deda.until = 0; }
    if (this.deda.wait && !this.deda.until && !this.cpu.m[CLEARP]) { this.send(this.deda.wait); this.deda.wait = 0; }
    if (this.feed.length && this.ms >= this.feedT) { const k = this.feed.shift(); this.press(k); this.onKey?.(k); this.feedT = this.ms + ('CREH'.includes(k) ? 900 : 170); }
    if (this.deda.mute) { const q = this.cpu.m[CLEARP]; if (q) this.deda.mute = 2; else if (this.deda.mute === 2) this.deda.mute = 0; }   // tras CLR, la lectura en marcha ya no escribe en la pantalla
    if (this.queue.length && c.i[P.I2020] & 0o200000) { c.i[P.I6200] = this.queue.shift() << 2; c.i[P.I2020] &= ~0o200000; }
  }
  /** Telemetría del AGC que el AGS escucha para copiar su vector de estado (programa R47). */
  downlink(ch, v, c13) { if (ch !== 0o34) return; if (this.queue.length < 3) this.queue.push(((c13 & 0o100) << 9) | (v & 0o77777)); }
  /** Avanza dt segundos. w: giro del casco; f: aceleración medida en ejes del casco. */
  step(lm, w, f, dt) {
    if (!this.on) return;
    this.guide(lm);
    if (!lm.fail.agc) { const a = lm.imu.angles, q = (x) => (Math.round(x * 32768 / (2 * Math.PI)) * 4) & 0o377774, i = this.cpu.i; i[P.I2001] = q(a.inner); i[P.I2002] = q(a.outer); i[P.I2004] = q(a.middle); }
    this.frac += dt * 1000; const n = Math.floor(this.frac + 1e-6); this.frac -= n; if (n <= 0) return;
    const ang = mulS(w, dt / n), dv = mulS(f, dt / n); for (let i = 0; i < n; i++) this.ms1(ang, dv);
    if (this.engine) { this.start = false; this.wasOn = true; }
  }
  // ---- Electrónica de propulsores (ATCA) --------------------------------------------------------
  /** Reparto de los 16 propulsores durante dt. Devuelve la fracción de tiempo abierta de cada uno. */
  atca(lm, dt) {
    const up = lm.staged, w = lm.w, J = this.jets; J.fill(0); if (!this.on) return J;
    const lim = (x, l) => Math.max(-l, Math.min(l, x)), dead = (x, d) => (x > d ? x - d : x < -d ? x + d : 0), k = 7 / 1.62;
    const hand = lm.mode === 'hold' ? [lm.rhc[1], lm.rhc[0], lm.rhc[2]] : [0, 0, 0];                   // giro X, cabeceo Y, alabeo Z
    const V = [0, 1, 2].map((i) => {
      const e = hand[i] ? 0 : lim(this.err[i] * DEG * 0.3 * 1.62, i === 1 ? (up ? 2 : 7.28) : up ? 1 : 3.64), rate = w[i] - hand[i] * 20 / DEG;
      return lim((e - rate * DEG * 0.14 * (up ? 6.05 : 22.5) / k) * k, 12);
    });
    this.trim = [V[1], V[2]];                                                                          // mueven los cardanes del motor de descenso
    const [p, q, r] = V.map((x, i) => 2 * dead(lim((lm.wide ? dead(x, 9.87) : x) * 4.57, 12), i ? 2.63 : 3.59));
    const S = [0, 0, p, -p, r - q, r + q, q - r, -q - r], cyc = dt;
    for (let i = 0; i < 8; i++) {
      const v = Math.min(1, Math.abs(S[i]) / 10); if (Math.abs(S[i]) <= 0.5) { this.phase[i] = 0; continue; }
      // Modulador de pulsos: cuanto mayor es la señal, más largo el pulso y más corta la pausa
      const on = v >= 0.98 ? 1 : 0.013 / Math.max(0.02, 1 - v), off = v >= 0.98 ? 0 : 0.013 / (0.3 * v), T = on + off; let open = 0;
      for (let t = 0; t < cyc - 1e-9; t += 0.002) { if (this.phase[i] % T < on) open += 0.002; this.phase[i] += 0.002; }
      J[AMP[i][S[i] > 0 ? 0 : 1]] = Math.min(1, open / cyc);
    }
    return J;
  }
  save() { return { fp: this.fp, k: this.k, cpu: this.cpu.save(), deda: this.deda, att: this.att, err: this.err, pulse: this.pulse, frac: this.frac, ms: this.ms, end: this.end, start: this.start, on: this.on, wasOn: this.wasOn }; }
  load(s) { const { cpu, ...o } = s; Object.assign(this, JSON.parse(JSON.stringify(o))); this.cpu.load(cpu); return this; }
}
/** Célula de cada coseno director en la memoria. */
const CLEARP = 0o323, CELL = { 1: 0o130, 2: 0o140, 3: 0o134 }, A = (r, i) => CELL[r] + i;
/** Amplificador -> propulsor positivo y negativo, con los números de JET_NAMES de lm.js. */
const AMP = [[14, 15], [13, 12], [10, 11], [9, 8], [0, 1], [2, 3], [4, 5], [6, 7]];

/** Dónde estaba el módulo de mando: órbita circular de 111 km en el plano del descenso, con el adelanto del Apolo 11. */
export function columbia(lm, angle) { const R = lm.moonRadius + 111000, v = Math.sqrt(MU / R), a = angle / DEG; return { r: [R * Math.cos(a), 0, R * Math.sin(a)], v: [-v * Math.sin(a), 0, v * Math.cos(a)] }; }
/** Reloj de misión que lleva el AGC. */
export const agcClock = (agc) => (agc.erasable[0o24] * 16384 + agc.erasable[0o25]) / 100;
