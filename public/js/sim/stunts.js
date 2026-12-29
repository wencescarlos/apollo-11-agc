import { add, sub, mulS, dot, cross, len, unit, mv, tmv, rotateBasis, orthonormalize, RAD } from './math.js';
import { MU_MOON } from './lm.js';
/*
 * Maniobras a mano: el encendido de 14 segundos del Apolo 13, la persecución en órbita lunar, el paseo y el golf.
 * Mientras una de ellas lleva la nave (craft.pilot), el guiado del ordenador no interviene.
 */
const { sin, cos, hypot, abs, max, min, sign, sqrt, PI, acos, atan2 } = Math, clamp = (v, a, b) => max(a, min(b, v));
const pull = (r) => mulS(r, -MU_MOON / len(r) ** 3);
const rnd = (a) => (Math.random() * 2 - 1) * a;

/** Apolo 13, 105:18. Ejes de la nave: X arriba (hacia donde empuja), Z al frente. sun y earth, en los ejes de la simulación. */
export class Manual13 {
  constructor(c, sun, earth) {
    Object.assign(this, { sun: unit(sun), earth: unit(earth), T: -75, stick: [0, 0], on: null, off: null, dv: [0, 0, 0], trace: [], worst: 0, fuel: 0 });
    const x = this.sun, z = unit(sub(this.earth, mulS(x, dot(this.earth, x)))), y = cross(z, x); this.goal = [x, y, z];
    c.body = rotateBasis([x, y, z], [rnd(4) * RAD, (Math.random() < 0.5 ? -1 : 1) * (5 + rnd(1.5)) * RAD, 0]); c.body = rotateBasis(c.body, [(Math.random() < 0.5 ? -1 : 1) * 6 * RAD, 0, 0]);
    this.w = [rnd(0.08) * RAD, rnd(0.08) * RAD, 0]; this.cg = [rnd(0.045), (Math.random() < 0.5 ? -1 : 1) * (0.06 + Math.random() * 0.05)]; // el centro de masas no cae justo bajo la tobera
    this.I = c.inertia(c.totalMass); this.mass = c.totalMass; this.thrust = 0; c.w = [0, 0, 0]; c.engineOn = false;
  }
  /** Error de puntería, en grados: arriba o abajo, a los lados y total. */
  error(c) { const e = mv(c.body, this.goal[2]), x = mv(c.body, this.goal[0]); return { up: Math.asin(clamp(e[0], -1, 1)) / RAD, side: Math.asin(clamp(e[1], -1, 1)) / RAD, roll: Math.asin(clamp(x[1], -1, 1)) / RAD, all: acos(clamp(x[0], -1, 1)) / RAD }; }
  fire() { if (this.on === null) this.on = this.T; } cut() { if (this.on !== null && this.off === null) this.off = this.T; }
  get burn() { return this.on === null ? 0 : (this.off ?? this.T) - this.on; }
  step(dt, c) {
    for (let left = dt; left > 1e-6; left -= 0.02) {
      const h = min(0.02, left); this.T += h; const run = this.on !== null && this.off === null; this.thrust += ((run ? 6100 : 0) - this.thrust) * min(1, h / 0.25); if (this.thrust < 5) this.thrust = 0;
      const J = 445 * 1.68 * 4, e = this.error(c), q = (v) => (abs(v) < 0.15 ? 0 : sign(v)), T = [q(this.stick[0]) * J, q(-this.stick[1]) * J, 0];
      const r = e.roll * 0.12 * RAD - this.w[2] * 1.2; T[2] = abs(r) > 0.01 * RAD ? clamp(r * 40, -1, 1) * J : 0; // el tercer eje lo lleva el otro astronauta
      this.jets = T; T[1] += this.thrust * this.cg[1]; T[2] += this.thrust * this.cg[0]; T[0] += 0;
      this.w = this.w.map((x, i) => x + T[i] / this.I[i] * h); c.body = orthonormalize(rotateBasis(c.body, mulS(this.w, h))); c.w = this.w;
      if (this.thrust) { const a = this.thrust / this.mass * h; this.dv = add(this.dv, mulS(c.body[0], a)); this.fuel += a; this.worst = max(this.worst, e.all); }
      this.trace.push(0); if (this.trace.length > 9) this.trace.length = 0;
    }
    c.thrust = this.thrust; c.jetLevel.fill(0); if (this.jets[1] > 9) c.jetLevel[0] = c.jetLevel[5] = 1; if (this.jets[1] < -9) c.jetLevel[1] = c.jetLevel[4] = 1; if (this.jets[0]) c.jetLevel[this.jets[0] > 0 ? 8 : 9] = 1;
  }
  /** Con 14 segundos rectos, la entrada queda a −6,5 grados. Cuentas de la órbita: 1 m/s de lado a esa distancia mueve el ángulo unos dos grados. */
  result(c) { const nominal = 6100 / this.mass * 13.9, along = dot(this.dv, this.goal[0]), g = -6.5 + (nominal - along) * 1.95; return { gamma: g, along, nominal, off: len(this.dv) > 0.01 ? acos(clamp(along / len(this.dv), -1, 1)) / RAD : 90, ok: g < -5.3 && g > -7.7 }; }
  hot(c) { return max(...this.w.map(abs)) / RAD > 10; }
}

/** Del final del despegue lunar al Columbia. Todo en un plano; tiempos y alturas, los del Apolo 11. */
export const H_CSM = 111000;
export class Chase {
  constructor(c, wild = 1) {
    const R = (this.R = c.moonRadius), u = unit(c.r), f = unit(sub(c.v, mulS(u, dot(c.v, u)))); this.n = unit(cross(u, f)); this.t = 0; this.used = 0; this.stage = 'csi'; this.log = []; this.wild = wild;
    const rp = R + 16900, ra = R + 87400 + rnd(3500) * wild, a = (rp + ra) / 2; this.lm = { r: mulS(u, rp), v: mulS(f, sqrt(MU_MOON * (2 / rp - 1 / a))) }; this.tApo = PI * sqrt(a ** 3 / MU_MOON);
    const rc = R + H_CSM, w = sqrt(MU_MOON / rc ** 3); let ph = 0.2; // ventaja del Columbia, para que la fase final empiece hacia las dos horas y media
    for (let k = 0; k < 12; k++) { this.place(ph, rc, w); const g = this.dry(); ph += (g - 9240) * -(sqrt(MU_MOON / (ra) ** 3) - w); } this.place(ph + rnd(0.004) * wild, rc, w);
    c.staged = true; c.landed = false; this.sync(c);
  }
  place(ph, rc, w) { const u = unit(this.lm.r), f = cross(this.n, u), d = add(mulS(u, cos(ph)), mulS(f, sin(ph))); this.csm = { r: mulS(d, rc), v: mulS(cross(this.n, d), w * rc) }; }
  /** Ensayo con encendidos de manual: devuelve la hora a la que el Columbia queda a 26,6 grados sobre el horizonte. */
  dry() { const S = { lm: { ...this.lm }, csm: { ...this.csm } }; Chase.run(S, this.tApo, 10); this.kick(S.lm, this.circle(S.lm), 0); let t = this.tApo; for (; t < 14000; t += 20) { Chase.run(S, 20, 20); if (this.elev(S) > 26.6 && this.rel(S).x < 0) break; } return t; }
  circle(o) { const u = unit(o.r), f = cross(this.n, u); return sqrt(MU_MOON / len(o.r)) - dot(o.v, f); }
  kick(o, fw, up) { const u = unit(o.r), f = cross(this.n, u); o.v = add(o.v, add(mulS(f, fw), mulS(u, up))); }
  static run(S, T, h) { for (const k of ['lm', 'csm']) { let { r, v } = S[k]; for (let left = T; left > 1e-6; left -= h) { const d = min(h, left), a = pull(r), r1 = add(r, add(mulS(v, d), mulS(a, d * d / 2))); v = add(v, mulS(add(a, pull(r1)), d / 2)); r = r1; } S[k] = { r, v }; } }
  /** El Eagle visto desde el Columbia: x por delante, y por encima, en metros. */
  rel(S = this) { const a = unit(S.csm.r), b = unit(S.lm.r), f = cross(this.n, a); return { x: atan2(dot(b, f), dot(b, a)) * len(S.csm.r), y: len(S.lm.r) - len(S.csm.r) }; }
  range(S = this) { const d = sub(S.csm.r, S.lm.r), v = sub(S.csm.v, S.lm.v); return { d: len(d), v: dot(d, v) / (len(d) || 1), los: d }; }
  elev(S = this) { const d = unit(sub(S.csm.r, S.lm.r)), u = unit(S.lm.r), f = cross(this.n, u); return atan2(dot(d, u), dot(d, f)) / RAD; }
  apsides(o = this.lm) { const v2 = dot(o.v, o.v), r = len(o.r), a = 1 / (2 / r - v2 / MU_MOON), h = len(cross(o.r, o.v)), e = sqrt(max(0, 1 - h * h / (MU_MOON * a))); return [(a * (1 - e) - this.R) / 1000, (a * (1 + e) - this.R) / 1000]; }
  /** Camino previsto con este impulso, ahora mismo. */
  predict(fw, up, T) {
    const S = { lm: { ...this.lm }, csm: { ...this.csm } }; this.kick(S.lm, fw, up); const path = [this.rel(S)]; let best = 1e12, at = 0, vmin = 0, lo = 1e12, hi = -1e12, h = T > 6000 ? 30 : 15;
    for (let t = h; t <= T; t += h) { Chase.run(S, h, h); const p = this.rel(S), q = this.range(S); path.push(p); lo = min(lo, p.y); hi = max(hi, p.y); if (q.d < best) { best = q.d; at = t; vmin = len(sub(S.csm.v, S.lm.v)); } } return { path, best, at, v: vmin, ap: this.apsides(S.lm), lo, hi };
  }
  /** Ajuste de la cartilla para el encendido que toca. */
  chart() {
    if (this.stage === 'csi' || this.stage === 'cdh') { const u = unit(this.lm.r); return [this.circle(this.lm), -dot(this.lm.v, u)]; }
    const T = max(500, (this.meet ?? this.t + 2600) - this.t); let x = [this.stage === 'tpi' ? 7 : 0, 0]; const f = (x) => { const S = { lm: { ...this.lm }, csm: { ...this.csm } }; this.kick(S.lm, ...x); Chase.run(S, T, 10); const p = this.rel(S); return [p.x, p.y]; };
    for (let k = 0; k < 6; k++) { const a = f(x), b = f([x[0] + 0.1, x[1]]), c = f([x[0], x[1] + 0.1]), A = (b[0] - a[0]) * 10, B = (c[0] - a[0]) * 10, C = (b[1] - a[1]) * 10, D = (c[1] - a[1]) * 10, q = A * D - B * C; x = [x[0] - (D * a[0] - B * a[1]) / q, x[1] - (A * a[1] - C * a[0]) / q]; } return x;
  }
  burn(fw, up, c) {
    const k = 1 + rnd(0.006) * this.wild; this.kick(this.lm, fw * k, up * k + rnd(0.05) * this.wild); const dv = hypot(fw, up); this.used += dv; this.log.push([this.stage, dv]);
    if (this.stage === 'tpi') this.meet = this.t + 2600; this.stage = { csi: 'cdh', cdh: 'tpi', tpi: 'mc1', mc1: 'mc2', mc2: 'brake' }[this.stage]; this.sync(c); return dv;
  }
  /** Segundos hasta el próximo encendido. */
  wait() {
    if (this.stage === 'csi') return this.tApo - this.t; if (this.stage === 'cdh') return this.tApo + 3500 - this.t; if (this.stage === 'mc1') return this.meet - 1700 - this.t; if (this.stage === 'mc2') return this.meet - 800 - this.t;
    if (this.stage === 'tpi') { if (this.eta && this.eta > this.t) return this.eta - this.t; const S = { lm: { ...this.lm }, csm: { ...this.csm } }; let t = 0; for (; t < 9000; t += 20) { if (this.elev(S) > 26.6 && this.rel(S).x < 0) break; Chase.run(S, 20, 20); } this.eta = this.t + t; return t; }
    const S = { lm: { ...this.lm }, csm: { ...this.csm } }; let t = 0, d = this.range(S).d; for (; t < 1500; t += 5) { Chase.run(S, 5, 5); const e = this.range(S).d; if (e < 1500 || e > d) break; d = e; } return t;
  }
  skip(T, c) { this.t += T; Chase.run(this, T, 5); this.sync(c); }
  thc = [0, 0, 0];
  step(dt, c) {
    if (this.stage === 'brake' && (this.thc[0] || this.thc[1] || this.thc[2])) { const a = 0.34 * dt, b = c.body; const d = add(add(mulS(b[2], this.thc[0] * a), mulS(b[1], this.thc[1] * a)), mulS(b[0], -this.thc[2] * a)); this.lm.v = add(this.lm.v, d); this.used += len(d); }
    this.t += dt; Chase.run(this, dt, 0.5); this.sync(c);
  }
  sync(c) {
    c.r = this.lm.r; c.v = this.lm.v; const z = unit(sub(this.csm.r, this.lm.r)), y = unit(cross(z, unit(this.lm.r))), x = cross(y, z); c.body = [x, y, z]; c.w = [0, 0, 0]; c.thrust = 0; c.jetLevel.fill(0);
    const [f, r, d] = this.thc; if (this.stage === 'brake') { if (f) c.jetLevel[f > 0 ? 8 : 9] = c.jetLevel[f > 0 ? 11 : 10] = 1; if (r) c.jetLevel[r > 0 ? 12 : 13] = 1; if (d) c.jetLevel[d > 0 ? 0 : 1] = 1; }
    c.mate = { r: this.csm.r, v: this.csm.v, body: [mulS(z, -1), y, x] };
  }
  /** Deriva del Columbia sobre las estrellas, en ejes de la nave: a la derecha y hacia arriba, en m/s. */
  drift(c) { const v = mv(c.body, sub(this.csm.v, this.lm.v)); return [v[1], v[0]]; }
}
/** Velocidad de acercamiento de la cartilla de frenado, en m/s, según la distancia en metros. */
export const gate = (d) => (d > 900 ? 9.1 : d > 450 ? 6.1 : d > 180 ? 3 : d > 60 ? 1.5 : 0.4);

/** Un astronauta a pie: anda a saltos, con la gravedad de la Luna. Misma interfaz que el coche. */
export class Walker {
  constructor(height, x, z, yaw) { Object.assign(this, { foot: true, height, x, z, yaw, home: [x, z, yaw], v: 0, thr: 0, steer: 0, y: height(x, z), vy: 0, odo: 0, t: 0, phase: 0, pitch: 0, roll: 0, up: 0, prints: [], top: 0, air: 0, high: 0 }); }
  ground(x, z) { return this.height(x, z); }
  hop() { if (this.y <= this.ground(this.x, this.z) + 0.02) { this.vy = 1.45; this.big = true; } }
  step(dt) { for (let left = min(dt, 0.5); left > 1e-6; left -= 0.02) this.sub(min(0.02, left)); }
  sub(dt) {
    this.t += dt; const g = this.ground(this.x, this.z), on = this.y <= g + 0.02, want = this.thr * (this.thr < 0 ? 0.7 : 1.9);
    // con un sexto del peso, agarra poco: tarda en arrancar y en pararse
    if (on) { this.v += clamp(want - this.v, -1.1 * dt, 1.1 * dt); this.yaw -= this.steer * 1.7 * dt; } else this.yaw -= this.steer * 0.7 * dt;
    const s = this.ground(this.x + sin(this.yaw) * 0.6, this.z + cos(this.yaw) * 0.6) - g; if (s > 0.5 && this.v > 0) this.v = min(this.v, 0.5);
    const d = this.v * dt; this.x += sin(this.yaw) * d; this.z += cos(this.yaw) * d; this.odo += abs(d); this.phase += abs(d) * 2.6 / (0.55 + 0.35 * abs(this.v)); this.top = max(this.top, abs(this.v));
    const n = Math.floor(this.phase / PI); if (n !== this.foot0) { this.foot0 = n; if (on && abs(this.v) > 0.1) { const k = n % 2 ? 0.13 : -0.13; this.prints.push([this.x + cos(this.yaw) * k, this.z - sin(this.yaw) * k, this.yaw]); if (this.prints.length > 380) this.prints.shift(); this.fresh = true; if (abs(this.v) > 0.9 && !this.vy) this.vy = 0.28 + abs(this.v) * 0.2; } }
    this.vy -= 1.62 * dt; this.y += this.vy * dt; const g1 = this.ground(this.x, this.z); this.high = max(this.high, this.y - g1); if (this.y <= g1) { if (this.big && this.vy < -0.5) this.thud = true; this.y = g1; this.vy = 0; this.air = 0; this.big = false; } else this.air += dt;
  }
  reset() { const [x, z, yaw] = this.home; Object.assign(this, { x, z, yaw, v: 0, vy: 0 }); this.y = this.ground(x, z); }
  to(x, z) { const dx = x - this.x, dz = z - this.z, a = this.yaw - atan2(dx, dz); return { d: hypot(dx, dz), a: atan2(sin(a), cos(a)) }; }
}

/** Una bola de golf sin aire: parábola limpia, un par de botes cortos en el polvo y se para. */
export class Ball {
  constructor(height, x, z, yaw, speed, loft) { const c = cos(loft * RAD) * speed; Object.assign(this, { height, x, z, y: height(x, z) + 0.05, x0: x, z0: z, vx: sin(yaw) * c, vz: cos(yaw) * c, vy: sin(loft * RAD) * speed, t: 0, top: 0, carry: null, bounces: 0, done: false, y0: height(x, z), trail: [] }); }
  step(dt) {
    for (let left = dt; left > 1e-6 && !this.done; left -= 0.02) {
      const h = min(0.02, left); this.t += h; this.vy -= 1.62 * h; this.x += this.vx * h; this.y += this.vy * h; this.z += this.vz * h; this.top = max(this.top, this.y - this.y0); const g = this.height(this.x, this.z);
      if (this.y <= g) { this.y = g; this.carry ??= this.dist; this.bounces++; const v = hypot(this.vx, this.vz); if (this.bounces > 6 || v < 0.35) { this.done = true; this.y = g + 0.02; } else { this.vy = abs(this.vy) * 0.28; this.vx *= 0.52; this.vz *= 0.52; } }
      if ((this.k = (this.k || 0) + 1) % 5 === 0 && this.trail.length < 2400) this.trail.push([this.x, this.y, this.z]);
    }
  }
  get dist() { return hypot(this.x - this.x0, this.z - this.z0); }
}
