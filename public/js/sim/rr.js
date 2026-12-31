import { add, sub, mulS, dot, cross, len, unit, mv, RAD } from './math.js';
/*
 * Radar de encuentro (Rendezvous Radar) y órbita del módulo de mando. La antena, delante de la cabina, gira sobre un eje (shaft) y un
 * muñón (trunnion). Con el mando en AUTO TRACK sigue el eco por su cuenta, sin contar con nadie. Con el mando en LGC la gobierna el ordenador: P20 calcula hacia dónde mirar, la lleva allí con pulsos y, cuando el haz da
 * con el transpondedor del Columbia, el radar lo sigue solo. El AGC lee entonces los dos ángulos (contadores 35 y 36), la distancia y la velocidad.
 * Constantes: P20-P25 y CONTROLLED_CONSTANTS del Luminary, y lm_rr.cpp de NASSP para el tiempo de enganche y los topes.
 */
export const MU = 4.902778e12;
const CDU = 32768 / (2 * Math.PI), RATE = 0.1913534, BIT = 2.859024;    // m/s y metros por cuenta
const STEP = 0.000191747598876953125;                                                      // radianes por segundo por pulso: 4,2 grados con los 384
const s15 = (x) => (x & 0o40000 ? x - 0o77777 : x), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), pull = (r) => mulS(r, -MU / len(r) ** 3);
/** Avanza una órbita T segundos, en pasos de h. */
export function coast(o, T, h = 5) {
  let { r, v } = o; const n = Math.max(1, Math.ceil(Math.abs(T) / h)), d = T / n; let a = pull(r);
  for (let i = 0; i < n; i++) { r = add(r, add(mulS(v, d), mulS(a, d * d / 2))); const b = pull(r); v = add(v, mulS(add(a, b), d / 2)); a = b; } return { r, v };
}
/** Punto más bajo y más alto, en metros sobre la superficie. */
export function apsides(o, R) { const v2 = dot(o.v, o.v), a = 1 / (2 / len(o.r) - v2 / MU), h2 = dot(cross(o.r, o.v), cross(o.r, o.v)), e = Math.sqrt(Math.max(0, 1 - h2 / (MU * a))); return [a * (1 - e) - R, a * (1 + e) - R]; }
export const period = (o) => 2 * Math.PI * Math.sqrt((1 / (2 / len(o.r) - dot(o.v, o.v) / MU)) ** 3 / MU);
/** ¿Tapa la Luna la línea que va de a a b? */
export function hidden(a, b, R) { const d = sub(b, a), k = clamp(-dot(a, d) / dot(d, d), 0, 1); return k > 0 && k < 1 && len(add(a, mulS(d, k))) < R; }

export class RendezvousRadar {
  constructor() { Object.assign(this, { on: false, auto: false, s: 0, t: 0, ct: 0, cs: 0, lock: false, since: 0, good: false, range: 0, rate: 0, off: 180, fail: false }); }
  /** Dirección a la que mira la antena, en los ejes de la nave. */
  static dir(t, s) { return [Math.sin(s) * Math.cos(t), -Math.sin(t), Math.cos(s) * Math.cos(t)]; }
  /** Pulsos del ordenador al contador de error de cada eje: 0 muñón, 1 eje. */
  drive(axis, v) { const k = axis ? 'cs' : 'ct'; this[k] = clamp(this[k] + s15(v), -384, 384); }
  step(c, dt) {
    const a = c.agc, c12 = a.io[0o12], m = c.csm;
    if (!this.on || !m) { if (this.was) { a.setInput(0o33, 0o16, 0o16); this.was = false; } this.lock = this.good = false; return; }
    this.was = true; if (!(c12 & 2)) this.ct = this.cs = 0;
    // Los giróscopos de la antena la mantienen quieta respecto a las estrellas aunque la nave gire
    const w = c.w; this.s -= w[1] * dt; this.t -= (Math.cos(this.s) * w[0] - Math.sin(this.s) * w[2]) * dt;
    const d = sub(m.r, c.r), D = len(d), los = mv(c.body, mulS(d, 1 / D)), u = RendezvousRadar.dir(this.t, this.s); this.off = Math.acos(clamp(dot(u, los), -1, 1)) / RAD;
    if ((this.n = (this.n || 0) + 1) % 25 === 1) this.clear = !hidden(c.r, m.r, c.moonRadius - 500);
    const seen = !this.fail && this.clear && D > 24 && D < 741000;
    const track = this.auto || !!(c12 & 0o20000); this.lock = track && seen && this.off < (this.lock ? 3.5 : 1.8);
    if (this.lock) {                                                          // seguimiento automático: la antena persigue el eco
      const T = Math.asin(clamp(-los[1], -1, 1)), S = Math.atan2(los[0], los[2]), second = Math.cos(this.t) < 0, t1 = second ? (T > 0 ? Math.PI - T : -Math.PI - T) : T, s1 = second ? S + (S > 0 ? -Math.PI : Math.PI) : S, k = Math.min(1, dt * 2.5), q = (x) => Math.atan2(Math.sin(x), Math.cos(x));
      this.t += q(t1 - this.t) * k; this.s += q(s1 - this.s) * k; this.since += dt;
    } else if (this.auto) { this.since = 0; const k = 7 * RAD * dt; this.t -= clamp(this.t, -k, k); this.s -= clamp(this.s, -k, k); // sin el ordenador: antena al frente, y que la nave apunte
    } else { this.since = 0; this.t += this.ct * STEP * dt; this.s += this.cs * STEP * dt; }
    this.t = clamp(this.t, -250 * RAD, 70 * RAD); this.s = clamp(this.s, -148 * RAD, 68 * RAD);
    this.good = this.lock && this.since > 12; if (this.lock) { this.range = D; this.rate = dot(d, sub(m.v, c.v)) / D; }
    this.low = D < 93700; a.setInput(0o33, 0o16, (this.auto ? 0o2 : 0) | (this.low ? 0 : 0o4) | (this.good ? 0 : 0o10));
// Los contadores suben o bajan como mucho 6.400 veces por segundo; cada pulso le quita un ciclo al ordenador
    if (c12 & 1) a.erasable[0o35] = a.erasable[0o36] = 0; else for (const [reg, x] of [[0o35, this.t], [0o36, this.s]]) { const now = a.erasable[reg]; let e = (Math.round(x * CDU) - now) % 32768; if (e > 16384) e -= 32768; else if (e < -16384) e += 32768; const m = Math.ceil(6400 * dt); a.setCDU(reg, now + clamp(e, -m, m)); }
  }
  /** Aguja de intensidad de señal, de 0 a 1: baja con la distancia y al apartarse del eje del haz. Calibrada como en lm_rr.cpp de NASSP. */
  signal(c) {
    if (!this.on || this.fail || !c.csm || this.clear === false) return 0; const D = len(sub(c.csm.r, c.r)), w = 0.24 * 1585 * (0.0305 / (4 * Math.PI * D)) ** 2, dBm = 10 * Math.log10(w) + 30 - Math.min(50, 3 * (this.off / 1.75) ** 2);
    return dBm > -122 ? Math.min(1, 0.231 + (dBm + 122) / 97 * 0.769) : Math.max(0, 0.231 * (1 + (dBm + 122) / 18));
  }
  /** Palabra que pide el ordenador: 1 distancia, 2 velocidad. */
  word(sel) { return sel === 1 ? Math.min(32767, Math.round(this.range / (this.low ? BIT : BIT * 8))) : sel === 2 ? clamp(Math.round(17000 - this.rate / RATE), 0, 32767) : 0; }
}

// ---- El vector de estado del módulo de mando en la memoria del AGC ----------------------------
const w = (x) => (x & 0o40000 ? -(0o77777 & ~x) : x);
export const dp = (e, a) => w(e[a]) / 16384 + w(e[a + 1]) / 2 ** 28;
export const clock = (e) => (e[0o24] * 16384 + e[0o25]) / 100;
const put = (e, a, x) => { const n = Math.round(Math.abs(x) * 2 ** 28), hi = Math.floor(n / 16384), lo = n % 16384, f = (q) => (x < 0 ? ~q & 0o77777 : q); e[a] = f(hi); e[a + 1] = f(lo); };
const vec = (e, a, k) => [0, 2, 4].map((i) => dp(e, a + i) * k);
const POS = 2 ** 27, VEL = 3200;
/** De los ejes de referencia del AGC a los de la simulación, por la plataforma tal como se alineó. */
const frame = (e, y) => [0, 6, 12].map((i) => vec(e, y.REFSMMAT + i, 2));
/** Dónde cree el ordenador que está una de las dos naves ('CSM' o 'LEM'), ahora. */
export function believed(agc, y, who = 'CSM') {
  const e = agc.erasable, M = frame(e, y), b = y['RRECT' + who], tet = dp(e, b + 12) * 2 ** 28 / 100;                // órbita de referencia más su desviación (método de Encke)
  return coast({ r: mv(M, add(vec(e, b + 26, POS), vec(e, b + 14, 2 ** 18))), v: mv(M, add(vec(e, b + 32, VEL), vec(e, b + 20, 50))) }, clock(e) - tet);
}
/** Lo que hacía Houston por radio con P27: escribir la órbita del módulo de mando en la memoria. */
export function uplink(agc, y, o, who = 'CSM') {
  const e = agc.erasable, M = frame(e, y), T = (x) => [0, 1, 2].map((i) => M[0][i] * x[0] + M[1][i] * x[1] + M[2][i] * x[2]), r = T(o.r), v = T(o.v), b = y['RRECT' + who];
  for (let i = 0; i < 3; i++) { put(e, b + 2 * i, r[i] / POS); put(e, b + 6 + 2 * i, v[i] / VEL); }
  put(e, b + 12, clock(e) * 100 / 2 ** 28); for (let i = b + 14; i < b + 26; i++) e[i] = 0;                       // sin desviaciones respecto a la órbita
  for (let i = 0; i < 3; i++) { put(e, b + 26 + 2 * i, r[i] / POS); put(e, b + 32 + 2 * i, v[i] / VEL); } for (let i = b + 38; i < b + 42; i++) e[i] = 0;
}
