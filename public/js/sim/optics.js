import { STARS } from './stars.js';
import { mv, tmv, unit, dot } from './math.js';
/*
 * Sextante y telescopio del módulo de mando. El AGC lee los ángulos de eje y muñón en dos contadores (CDUS y CDUT),
 * mueve la óptica con pulsos y anota hora y ángulos cada vez que el astronauta pulsa MARK.
 */
const CDUT = 0o35, CDUS = 0o36, TC = 32768 / 90, SC = 32768 / 360, OFF = 7200, D = 180 / Math.PI;
// De los ejes de la óptica, inclinada 32,5 grados, a los de la nave (NB1NB2 en CSM_GEOMETRY)
const TILT = [[0.843175692, 0, 0.5376381241], [0, 1, 0], [-0.5376381241, 0, 0.843175692]];
const s15 = (x) => (x & 0o40000 ? x - 0o100000 : x);
export class Optics {
  constructor(agc) { this.agc = agc; this.mode = 'zero'; this.rate = [0, 0]; }
  /** Conmutador OPTICS: 'zero' la recoge, 'cmc' la gobierna el ordenador, 'man' el astronauta. */
  set(mode) { this.mode = mode; this.agc.setInput(0o33, 0o30, mode === 'cmc' ? 0o10 : mode === 'zero' ? 0o20 : 0o30); }
  get shaft() { return s15(this.agc.erasable[CDUS]) / SC; }
  get trunnion() { return (s15(this.agc.erasable[CDUT]) + OFF) / TC; }
  put(reg, v) { this.agc.erasable[reg] = Math.round(v) & 0o77777; }
  /** Pulsos de mando del ordenador: cada uno mueve la óptica cuatro cuentas. */
  drive(axis, v) { const n = 4 * (v & 0o40000 ? -(v ^ 0o77777) : v), r = axis ? CDUS : CDUT; this.put(r, s15(this.agc.erasable[r]) + n); }
  /** El astronauta mueve la imagen: grados de eje y de muñón. */
  slew(ds, dt) { if (this.mode !== 'man') this.set('man'); this.fs = (this.fs || 0) + ds * SC; this.ft = (this.ft || 0) + dt * TC; const a = Math.trunc(this.fs), b = Math.trunc(this.ft); this.fs -= a; this.ft -= b; this.put(CDUS, this.agc.erasable[CDUS] + a); this.put(CDUT, Math.max(-OFF, Math.min(75 * TC, s15(this.agc.erasable[CDUT]) + b))); }
  aim(s, t) { this.put(CDUS, (((s + 540) % 360) - 180) * SC); this.put(CDUT, t * TC - OFF); }
  mark(reject) { this.agc.key2(reject ? 0o100 : 0o40); this.release = this.agc.cycle + 9000; }
  tick(dt) { if (this.rate[0] || this.rate[1]) this.slew(this.rate[0] * dt / Math.max(0.05, Math.sin(this.trunnion / D)), this.rate[1] * dt); if (this.release && this.agc.cycle > this.release) { this.agc.key2(0); this.release = 0; } }
}
/** Dirección (ejes de la nave) hacia los ángulos de óptica: eje y muñón, en grados. */
export function angles(nb) { const q = tmv(TILT, unit(nb)); return [Math.atan2(q[1], q[0]) * D, Math.acos(Math.max(-1, Math.min(1, q[2]))) * D]; }
/** Dónde está de verdad una estrella, vista desde la nave. */
export function starDir(c, n) { const s = STARS[n - 1]; return mv(c.body, mv(c.ref, [s[2], s[3], s[4]])); }
/** Estrellas de navegación que se pueden enfocar: dentro del recorrido del sextante y sin la Tierra, la Luna o el Sol delante. */
export function visible(c, max = 48) {
  const up = unit(c.r), R = c.earth === false || !c.apollo ? c.moonRadius : 6378137, lim = -Math.sqrt(1 - (R / Math.max(R, Math.hypot(...c.r))) ** 2);
  return STARS.map((s) => { const dir = starDir(c, s[0]), [a, t] = angles(dir), w = mv(c.ref, [s[2], s[3], s[4]]); return { n: s[0], name: s[1], a, t, ok: t < max && dot(w, up) > lim + 0.05 && !(c.sun && dot(w, unit(c.sun)) > 0.94) }; }).filter((x) => x.ok).sort((x, y) => x.t - y.t);
}
/** Una dirección de la nave, en grados sobre el campo del ocular: hacia fuera (muñón) y hacia un lado (eje). */
export function field(c, nb) {
  const q = tmv(TILT, nb), S = c.optics.shaft / D, T = c.optics.trunnion / D, z = [Math.sin(T) * Math.cos(S), Math.sin(T) * Math.sin(S), Math.cos(T)], x = [Math.cos(T) * Math.cos(S), Math.cos(T) * Math.sin(S), -Math.sin(T)], y = [-Math.sin(S), Math.cos(S), 0], w = dot(q, z);
  const r = Math.acos(Math.max(-1, Math.min(1, w))) * D, a = dot(q, x), b = dot(q, y), h = Math.hypot(a, b) || 1; return [r * a / h, r * b / h, r];
}
/** El borde de la Tierra más cercano a una estrella, visto desde la nave (ejes de la nave), a la altura en que se ve el horizonte luminoso. */
export function horizonDir(c, n, bias = 24000) { const s = STARS[n - 1], w = mv(c.ref, [s[2], s[3], s[4]]), dn = unit(c.r).map((x) => -x), k = dot(w, dn), side = unit(w.map((x, i) => x - k * dn[i])), a = Math.asin((6373338 + bias) / Math.hypot(...c.r)); return mv(c.body, dn.map((x, i) => x * Math.cos(a) + side[i] * Math.sin(a))); }
