/*
 * EMS, el monitor de reentrada del módulo de mando. No es un ordenador: un acelerómetro, un integrador de velocidad, un contador de millas y una cinta
 * que corre con la velocidad perdida mientras una aguja raya las g. No sabe nada del AGC. Umbrales y constantes, los de NASSP (scs.cpp) y la NASA TN D-7859.
 */
import { density, altitude, OMEGA_EARTH, G0 } from './earth.js';
import { add, mulS, cross, dot, len, unit, sub } from './math.js';
export const FT = 0.3048, NMI = 1852;
const RES = 0.948, MILES = 0.000162, V4 = 4000, R4 = 17.4;          // del empuje medido a velocidad perdida; millas por pie/s y segundo; lo que falta a 4.000 pies/s
/** Millas que quedan si se mantienen estas g: las líneas de trazos de la cinta, con 1,5 = 150 millas. */
export const potential = (v, g) => MILES * Math.max(0, v * v - V4 * V4) / (2 * RES * Math.max(0.05, g) * G0 / FT) + R4 * Math.min(1, v / V4);
/** Las g constantes que llevan justo al blanco. */
export const needed = (v, miles) => MILES * Math.max(0, v * v - V4 * V4) / (2 * RES * G0 / FT * Math.max(3, miles - R4));

export class EMS {
  constructor(s) { Object.assign(this, { v: 37000, miles: 0, g: 0, on: false, trip: 0, ten: 10, light: 0, seen: false, trace: [], v0: 0, miles0: 0, x: 0 }, s && JSON.parse(JSON.stringify(s))); }
  /** Lo que Houston leía por radio antes de cada reentrada: velocidad y millas al blanco cuando el aire llegue a 0,05 g. */
  static pad(c) {
    let r = c.r, v = c.v, t = 0; const w = mulS(c.pole, OMEGA_EARTH), area = c.trimAero, k = Math.hypot(area.D, area.L) / c.totalMass, dt = 0.5;
    for (; t < 3000; t += dt) { const va = sub(v, cross(w, r)); if (0.5 * density(altitude(r, c.pole)) * dot(va, va) * k > 0.05 * G0) break; const a = c.g(r), v1 = add(v, mulS(a, dt / 2)); r = add(r, mulS(v1, dt)); v = add(v1, mulS(c.g(r), dt / 2)); }
    return { v: len(v) / FT, miles: angle(r, target(c, c.t + t + 430)) * 6378 / 1.852, t };
  }
  static start(c) { const p = EMS.pad(c), e = new EMS(); e.v = e.v0 = p.v; e.miles = e.miles0 = p.miles; return e; }
  /** c.accel es lo que nota la nave; el EMS solo mide el eje largo. */
  step(c, dt) {
    const a = dot(c.accel, c.body[0]); this.g = Math.max(0, a / G0);
    if (!this.on) { this.trip = this.g >= 0.05 ? this.trip + dt : 0; if (this.trip > 1) { this.on = true; this.ten = 10; this.seen = false; } } else {
      if (this.g < 0.02) { this.on = false; this.trip = 0; }                                          // otra vez fuera del aire: la cinta espera
      const dv = RES * Math.max(0, a) * dt / FT; this.v = Math.max(0, this.v - dv); this.miles -= MILES * (this.v + dv / 2) * dt;
      if (!this.seen) { this.ten -= dt; if (this.ten <= 0) { this.seen = true; this.light = this.g > 0.262 ? 1 : -1; } } else if (this.g > 2) this.light = 0;
    }
    if ((this.x += dt) > 0.25) { this.x = 0; const l = this.trace.at(-1); if (this.on && (!l || Math.abs(l[0] - this.v) > 25 || Math.abs(l[1] - this.g) > 0.03)) this.trace.push([Math.round(this.v), Math.round(this.g * 100) / 100]); }
  }
  /** Millas si se mantienen las g de ahora. */
  get potential() { return potential(this.v, this.g); }
  save() { return { ...this }; }
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), lim = (x, a, b) => Math.max(a, Math.min(b, x));
/** Un piloto que solo mira el EMS: frena a 3 g constantes hasta bajar de la velocidad orbital, luego busca las g de su línea de millas y cambia de lado. */
export class EmsPilot {
  constructor() { this.side = 1; this.g = 0; this.gd = 0; this.t = null; this.rev = 0; }
  stick(c) {
    const e = c.ems; if (!e) return 0; const dt = this.t === null ? 0 : c.t - this.t; this.t = c.t; if (dt > 0) { this.gd += ((e.g - this.g) / dt - this.gd) * Math.min(1, dt / 1.5); this.g = e.g; } let want = 0;
    if (e.on && (e.v < e.v0 - 1500 || this.gd < 0) && e.g > 0.3 && e.v > 3500) { const n = lim(needed(e.v, e.miles), e.v > 26000 ? 2.8 : 0.8, 6); want = Math.acos(lim(0.2 + (e.g - n) * 0.4 + this.gd * 6.5, -1, 1)); if (c.t - this.rev > 25) { this.side = -this.side; this.rev = c.t; } }
    return lim(wrap(this.side * want - c.bank) * 3, -1, 1);
  }
}
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b)))));
/** El blanco, en los ejes de la simulación, a una hora dada. */
export function target(c, t) { const [la, lo] = c.aim.map((x) => x * Math.PI / 180), e = cross(c.pole, c.prime), h = lo + OMEGA_EARTH * t, g = Math.atan(Math.tan(la) * 0.993306); return add(add(mulS(c.prime, Math.cos(g) * Math.cos(h)), mulS(e, Math.cos(g) * Math.sin(h))), mulS(c.pole, Math.sin(g))); }
export const togo = (c, t) => angle(c.r, target(c, t)) * 6378 / 1.852;
