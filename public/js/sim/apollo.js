import { MCT_PER_SECOND } from '../agc/cpu.js';
import { CommandModule, SM_JETS, moonPull } from './csm.js';
import { gravity, altitude, surface, density, pressure, sound, geo, MU_EARTH, OMEGA_EARTH, G0 } from './earth.js';
import { RAD, add, sub, mulS, dot, cross, len, unit, mv, tmv, rotateBasis, orthonormalize } from './math.js';

/*
 * El Apolo entero alrededor del ordenador de la nave de mando: Saturn V, inyección translunar,
 * acoplamiento, encendidos del SPS y reentrada. Los ejes son X al morro, Y a la derecha, Z a los pies.
 */
const { min, max, abs, sqrt, exp, sin, cos, atan2, hypot, PI } = Math;
export const LM_MASS = 15095, PAD = [28.6082888, -80.6041140];
const ORBIT = 6563400, V_ORBIT = 7793;                    // órbita de aparcamiento: 185 km
const TLI_ENERGY = -1391607 / 2;                          // energía de la inyección translunar real
const S1 = { dry: 133602, prop: 2146040, vac: 7960000, isp: 2979.4 / G0 }, S2 = { dry: 39869, prop: 443500 }, S4 = { dry: 13439 + 1800, prop: 107428 };
// Propulsores del módulo de mando: aceleración angular de cada uno, en grados por segundo al cuadrado (canal 5 y canal 6)
const CMJ = [[0, 4.6, 0], [0, -4.6, 0], [0, 4.6, 0], [0, -4.6, 0], [0, 0, 4.6], [0, 0, -4.6], [0, 0, 4.6], [0, 0, -4.6], [4.55, 0, 0], [-4.55, 0, 0], [4.55, 0, 0], [-4.55, 0, 0]].map((v) => mulS(v, RAD));
// Coeficientes del módulo de mando con el escudo por delante (libro de datos del CSM): ángulo de ataque, CN, CA
const AERO = [[0, 0, 0.65], [30, 0.576, 0.62], [60, 0.652, 0.54], [90, 0.543, 0.263], [110, 0.369, -0.188], [125, 0.2225, -0.61], [140, 0.169, -0.98], [150, 0.12, -1.18], [155, 0.096, -1.27], [160, 0.075, -1.35], [165, 0.0526, -1.41], [170, 0.03, -1.46], [175, 0.0115, -1.484], [180, 0, -1.49]];
const aero = (a) => { let i = 1; while (i < AERO.length - 1 && AERO[i][0] < a) i++; const p = AERO[i - 1], q = AERO[i], f = (a - p[0]) / (q[0] - p[0]); return [p[1] + f * (q[1] - p[1]), p[2] + f * (q[2] - p[2])]; };
// Coeficientes A0 a A6 de POLYNUM, en la memoria borrable de Comanche 055 para el 16 de julio
const POLY = [[0, 6215], [8, 10749], [350, 4456], [486, 12133], [-2657, -7914], [3052, 15384], [-1144, -10442]].map(([h, l]) => h / 16384 + l / 268435456);
const S_CM = 12.02, clamp = (x, m) => max(-m, min(m, x));

const KEEP = ['phase', 'met', 'pole', 'prime', 'sun', 'moon', 'epoch', 'stack', 'sps', 'smrcs', 'cmrcs', 's1', 's2', 's4', 'lm', 'les', 'inter', 'engines', 'out', 'ignT', 'marks', 'marksT', 'steer', 'target', 'gimbal', 'gcmd', 'trim', 'chute', 'fail', 'abortT', 'fixed', 'peakG', 'aim', 'dvGain', 'lframe', 'docked', 'dockT', 'extracted', 'padr', 'padt', 'at', 'dropped', 'soft', 'splash', 'landed', 'destroyed', 'dead', 'maxQ', 'spsOn', 'throttle', 'thc', 'lem', 'heat', 'alphaTrim', 'uzTrim', 'ullage', 'tliT', 'plane', 'gload', 'ended', 'tower', 'burnDone', 'refArea', 'holdDown', 'ship'];

export class Apollo extends CommandModule {
  constructor(agc, init) {
    super(agc, init);
    Object.assign(this, { apollo: true, met: init.met ?? 0, marks: {}, news: [], fail: { sps: false, leak: false, jet: -1, gravity: 1 }, engines: 0, out: 0, thrust: 0, throttle: 0, gimbal: [0, 0], gcmd: [0, 0], trim: [0, 0], thc: [0, 0, 0],
      gload: 0, peakG: 0, maxQ: 0, heat: 0, target: null, chute: null, splash: null, les: 0, inter: 0, s1: 0, s2: 0, s4: 0, lm: 0, sps: 18508, smrcs: 600, cmrcs: 111, aim: null, ...init });
    for (const k of KEEP) if (init[k] !== undefined) this[k] = init[k];
    agc.onOptics = (axis, v) => { if (this.agc.io[0o12] & 2) this.gcmd[axis] += (v & 0o40000 ? -(v ^ 0o77777) : v) * 85.41 / 3600 * RAD; };
    this.moonRadius = init.moonRadius || 1737400;
  }
  get earth() { return this.phase !== 'burn' && this.phase !== 'redock'; }
  get totalMass() {
    const cm = 5470, sm = 4267 + this.sps + this.smrcs;
    return this.stack === 'CM' ? cm + this.cmrcs + (this.les ? 4170 : 0) : cm + this.cmrcs + sm + (this.les ? 4170 : 0) + (this.lem ? this.lem : 0) + (this.stack === 'S4' || this.stack === 'S2' || this.stack === 'S1' ? this.lm + S4.dry + this.s4 : 0)
      + (this.stack === 'S2' || this.stack === 'S1' ? S2.dry + this.s2 + this.inter : 0) + (this.stack === 'S1' ? S1.dry + this.s1 : 0);
  }
  altitude() { return this.earth ? (this.fixed ? 0 : altitude(this.r, this.pole) - (this.phase === 'launch' && !this.landed && this.abortT == null ? 95 : 0)) : len(this.r) - this.moonRadius; }
  groundVelocity() { return this.earth && (this.altitude() < 90000 || this.phase === 'entry') ? sub(this.v, mulS(cross(this.pole, this.r), OMEGA_EARTH)) : this.v; }
  geo() { return geo(this.r, this.pole, this.prime, this.t); }
  mark(k, text, bad) { if (this.marks[k] === undefined) { this.marks[k] = this.met; if (text) this.news.push([text, bad]); return true; } return false; }

  // ---- Mandos ------------------------------------------------------------------------------
  /** Palanca de traslación: contactos del canal 31, bits 7 a 12. x adelante, y derecha, z abajo. */
  setTHC(x, y, z) {
    this.thc = [x, y, z];
    const b = (x > 0 ? 0o100 : 0) | (x < 0 ? 0o200 : 0) | (y > 0 ? 0o400 : 0) | (y < 0 ? 0o1000 : 0) | (z > 0 ? 0o2000 : 0) | (z < 0 ? 0o4000 : 0);
    this.agc.setInput(0o31, 0o7700, ~b & 0o7700);
  }
  /** Sacudida eléctrica, como los rayos del Apolo 12: el ordenador se rearranca. */
  powerGlitch() { this.agc.gojam?.(0); }
  engineOut() { if (this.phase === 'launch' && !this.fixed && this.engines > 0) { this.out = min(this.out + 1, 4); this.news.push([this.stack === 'S4' ? 'El único motor de la tercera etapa ha fallado' : `Motor ${this.out + 1} parado`, true]); if (this.stack === 'S4') this.dead = true; } }
  /** Giro de la palanca de aborto: la torre de escape, o el módulo de servicio si la torre ya se ha soltado. */
  abortLaunch() {
    if (this.phase !== 'launch' || this.abortT || (this.met < -300)) return;
    this.abortT = this.t; if (this.fixed) { this.padr = this.r.slice(); this.padt = this.t; } this.fixed = false; this.engines = 0; this.thrust = 0;
    this.target = { kind: 'saturn', stack: this.stack, r: this.r, v: this.v, body: this.body, t: this.t };
    if (this.les) { this.stack = 'CM'; this.news.push(['ABORTO: la torre de escape arranca la cápsula', true]); }
    else { this.stack = 'CM'; this.news.push(['ABORTO: cápsula separada', true]); }
    this.agc.setInput(0o30, 2, 0); this.lem = 0; this.w = [0, 0, 0];
  }

  // ---- Fuerzas -----------------------------------------------------------------------------
  channel(ch, v) { super.channel(ch, v); if (ch === 0o11) { const on = !!(v & 0o10000); if (on !== this.spsOn) { this.spsOn = on; } } }
  step(dt) {
    this.met += dt;
    if (this.at?.length && this.met > this.at[0][0]) { const [, f] = this.at.shift(); this[f](); if (f === 'powerGlitch') this.news.push(['¡Rayo! El ordenador se rearranca', true]); }
    if (this.destroyed) { this.t += dt; return; }
    if (this.proUntil && this.t > this.proUntil) { this.agc.pro(false); this.proUntil = 0; }
    this.flush();
    const cyc = dt * MCT_PER_SECOND;
    for (let i = 0; i < 16; i++) { const k = min(1, this.jetOn[i] / cyc); this.jetLevel[i] = this.fail.jet === i ? 1 : k; this.jetOn[i] = 0; if (this.jetLevel[i]) this.fired |= 1 << i; }
    const S = this.stack;
    if (this.phase === 'launch' && S !== 'CM') this.stepSaturn(dt);
    else if (this.phase === 'tli') this.stepTLI(dt);
    else if (S === 'CM') this.stepCapsule(dt);
    else this.stepCSM(dt);
    this.gload = len(this.accel) / G0; if (!this.fixed) this.peakG = max(this.peakG, this.gload);
    this.imu.step(this.body, this.accel, dt);
    if (this.target) this.stepTarget(dt);
    this.t += dt;
  }
  g(r) { return this.earth ? mulS(gravity(r, this.pole), this.fail.gravity) : moonPull(r, this.fail.gravity); }
  move(acc, dt) {
    const a0 = add(acc, this.g(this.r)), r1 = add(this.r, add(mulS(this.v, dt), mulS(a0, dt * dt / 2)));
    this.v = add(this.v, mulS(add(a0, add(acc, this.g(r1))), dt / 2)); this.r = r1; this.accel = acc;
  }
  /** Gira el cohete hacia una orientación deseada, con velocidad y aceleración limitadas. */
  point(want, dt, rate = 1.5, acc = 0.8) {
    const e = [0, 0, 0]; for (let i = 0; i < 3; i++) { const c = cross(this.body[i], want[i]); for (let k = 0; k < 3; k++) e[k] += c[k] / 2; }
    let err = mv(this.body, e); if (dot(this.body[0], want[0]) < 0 && len(err) < 0.7) err = add(err, [0, 0.8, 0]);
    for (let i = 0; i < 3; i++) { const w = clamp(err[i] * 0.55, rate * RAD); this.w[i] += clamp(w - this.w[i], acc * RAD * dt); }
    this.body = orthonormalize(rotateBasis(this.body, mulS(this.w, dt)));
  }
  drag(area) {
    const h = altitude(this.r, this.pole), rho = density(h); if (!rho) return [0, 0, 0];
    const va = this.groundAir(), V = len(va), q = 0.5 * rho * V * V, M = V / sound(h); this.q = q; this.mach = M; this.maxQ = max(this.maxQ, q);
    const cd = M < 0.8 ? 0.3 : M < 1.3 ? 0.3 + (M - 0.8) * 0.5 : max(0.25, 0.55 - (M - 1.3) * 0.12);
    return mulS(va, -q * cd * area / (V || 1));
  }
  groundAir() { return sub(this.v, mulS(cross(this.pole, this.r), OMEGA_EARTH)); }

  // ---- Saturn V ----------------------------------------------------------------------------
  stepSaturn(dt) {
    const T = this.met, S = this.stack;
    if (this.fixed) { // sujeto a la rampa: gira con la Tierra
      const w = mulS(this.pole, OMEGA_EARTH), th = mulS(w, dt); this.body = rotateBasis(this.body, mv(this.body, th));
      this.r = add(this.r, cross(th, this.r)); this.v = cross(w, this.r); this.w = mv(this.body, w);
      this.accel = sub(cross(w, this.v), gravity(this.r, this.pole));
      if (T > -8.9) { this.engines = 5; this.throttle = min(1, (T + 8.9) / 6); this.mark('ign', 'Secuencia de encendido'); }
      if (T >= 0) { this.fixed = false; this.padr = this.r.slice(); this.padt = this.t; this.agc.setInput(0o30, 0o20, 0); this.mark('liftoff', 'Despegue. El ordenador entra en P11'); this.launchPlane(); }
      return;
    }
    const m = this.totalMass, h = altitude(this.r, this.pole); let F = 0, mdot = 0;
    if (S === 'S1') {
      const n = max(0, (T > 135.2 ? 4 : 5) - this.out + (T > 135.2 && this.out ? 1 : 0)); this.engines = this.s1 > 0 ? n : 0;
      if (T > 135.2 && !this.out) this.mark('ceco1', 'Motor central de la primera etapa apagado');
      F = S1.vac * this.engines * (1 - 0.127 * pressure(h)); mdot = S1.vac * this.engines / (S1.isp * G0);
      this.s1 -= mdot * dt; if (T > 14) this.mark('tower', 'Torre superada. Giro e inclinación'); if (T > 83) this.mark('maxq', 'Máxima presión dinámica');
      if (this.s1 < 82000 || (this.out && this.s1 < 60000)) { this.mark('oeco1', 'Primera etapa agotada'); this.engines = 0; F = 0; if (this.met > this.marks.oeco1 + 0.8) { this.drop('S1'); this.stack = 'S2'; this.out = 0; this.ignT = T + 1.6; this.mark('sep1', 'Primera etapa separada'); } }
    } else if (S === 'S2') {
      if (T > this.ignT) {
        const t = T - this.ignT, k = this.s2 < 80000 ? 0.80 : 1, n = max(0, (t > 296 && !this.out ? 4 : 5 - this.out)); this.engines = n; this.mark('ign2', 'Segunda etapa encendida');
        if (t > 296 && !this.out) this.mark('ceco2', 'Motor central de la segunda etapa apagado');
        F = 1062000 * n * k * min(1, t / 2); mdot = F / 4150; this.s2 -= mdot * dt;
        if (t > 28 && this.inter) { this.inter = 0; this.drop('ring'); this.mark('ring', 'Anillo entre etapas soltado'); }
        if (t > 34 && this.les) { this.les = 0; this.drop('les'); this.mark('let', 'Torre de escape soltada'); }
        if (this.s2 < 3500) { this.drop('S2'); this.stack = 'S4'; this.out = 0; this.engines = 0; this.ignT = T + 3.5; this.mark('sep2', 'Segunda etapa separada'); }
      } else this.engines = 0;
    } else if (S === 'S4') {
      if (this.ignT && T > this.ignT && !this.dead) { this.engines = 1; this.mark('ign3', 'Tercera etapa encendida'); F = 915000 * min(1, (T - this.ignT) / 2); mdot = F / 4159; this.s4 -= mdot * dt; }
      const up = unit(this.r), vr = dot(this.v, up), vh = len(sub(this.v, mulS(up, vr)));
      if (this.engines && (vh > V_ORBIT + 0.5 || this.s4 < 1000)) { this.ignT = 0; this.engines = 0; this.mark('seco', 'Motor apagado. En órbita terrestre'); this.ended = T; }
    }
    this.thrust = F; this.throttle = F ? 1 : 0;
    this.guide(dt, F / m);
    this.move(mulS(add(mulS(this.body[0], F), this.drag(S === 'S1' ? 79.5 : 60)), 1 / this.totalMass), dt);
    if (h < -50 || (T > 20 && dot(this.v, this.r) < 0 && h < 3000)) { this.destroyed = true; this.touchdown = { t: this.t, vs: -len(this.groundAir()) }; }
  }
  /** Plano de la órbita objetivo: 32,52 grados de inclinación, hacia el sureste del Atlántico. */
  launchPlane() {
    const u = unit(this.r), s = dot(u, this.pole), i = 32.521 * RAD, az = Math.asin(cos(i) / sqrt(1 - s * s)), E = unit(cross(this.pole, u)), N = cross(u, E);
    this.lframe = this.imu.platform.map((v) => v.slice());
    this.plane = cross(u, add(mulS(E, sin(az)), mulS(N, cos(az)))); this.steer = { A: 0, B: 0, tgo: 540, next: 0 };
  }
  guide(dt, a) {
    const T = this.met, S = this.stack;
    if (S === 'S1' || T < (this.marks.ign2 ?? 1e9) + 8) {
      // Primera etapa: el polinomio de cabeceo y el giro que el ordenador lleva en memoria para las agujas de P11
      const x = clamp(T - 11.85, 147.25) * 100 / 16384, z = max(0, x); let p = 0; for (let i = POLY.length - 1; i >= 0; i--) p = p * z + POLY[i];
      const P = p * 32 * 2 * PI, Rl = min(0, -17.94 + max(0, T - 11.85)) * RAD, W = [[sin(P), 0, -cos(P)], [-sin(Rl) * cos(P), -cos(Rl), -sin(Rl) * sin(P)], [-cos(Rl) * cos(P), sin(Rl), -cos(Rl) * sin(P)]];
      this.point(W.map((v) => tmv(this.lframe, v)), dt, 1.6, 1); return;
    }
    const g = this.steer, u = unit(this.r), R = len(this.r), n = this.plane, vr = dot(this.v, u);
    if (T >= g.next && this.engines) {
      g.next = T + 1; // guiado explícito: predice el resto del ascenso e impone altura y velocidad vertical finales
      const th = unit(cross(n, u)), vt = dot(this.v, th), H = 1;
      let m = this.totalMass, s2 = S === 'S2' ? this.s2 - 3500 : 0, s4 = this.s4, dead = 0, gap = 0; const tr = []; let cen = this.met - (this.marks.ign2 ?? 0);
      for (let k = 0; k < 900; k++) { let F, f; if (s2 > 0) { const n2 = cen + k > 296 && !this.out ? 4 : 5 - this.out; F = 1062000 * n2 * (s2 < 76500 ? 0.8 : 1); f = F / 4150; s2 -= f * H; if (s2 <= 0) { m -= S2.dry + 3500; gap = 5; } } else if (gap > 0) { gap--; F = 0; f = 0; } else { F = 915000; f = F / 4159; s4 -= f * H; if (s4 < 500) F = 0; } tr.push(F / m); m -= f * H; }
      let { A, B, tgo } = g; const hT = ORBIT;
      for (let it = 0; it < 6; it++) {
        let v = vt, r = R, w = vr, T2 = 0; const N = min(tr.length - 1, max(3, Math.round(tgo)));
        let b0 = 0, b1 = 0, c0 = 0, c1 = 0, gv = 0, gr = 0;
        // integra con la dirección actual y corrige los dos coeficientes
        for (let k = 0; k < tr.length; k++) { const at = tr[k], ge = MU_EARTH / (r * r) - v * v / r, sr = clamp((A + B * k) + (at ? ge / at : 0), 0.95), ar = at * sr - ge, ah = at * sqrt(1 - sr * sr); v += (ah - v * w / r) * H; r += w * H + ar / 2; w += ar * H; T2 = k + 1; if (v >= V_ORBIT) break; if (k < 1e9) { b0 += at; b1 += at * k; } }
        for (let k = 0, s0 = 0, s1 = 0; k < T2; k++) { s0 += tr[k]; s1 += tr[k] * k; c0 += s0; c1 += s1; }
        tgo = T2; const ev = -w, er = hT - r - 0, det = b0 * c1 - b1 * c0; if (abs(det) < 1e-6) break;
        const dA = (ev * c1 - b1 * er) / det, dB = (b0 * er - ev * c0) / det; A += clamp(dA, 0.3); B += clamp(dB, 0.004);
      }
      if (tgo > 12) Object.assign(g, { A, B, t0: T }); g.tgo = tgo;
    }
    const ge = MU_EARTH / (R * R) - (dot(this.v, unit(cross(n, u))) ** 2) / R, th = unit(cross(n, u)), y = dot(this.r, n), vy = dot(this.v, n), aa = max(a, 4), k = T - (g.t0 ?? T);
    if (this.engines) { const sr = clamp(g.A + g.B * k + ge / aa, 0.9), sn = clamp((-0.0012 * y / 10 - 0.03 * vy) / aa * 3, 0.12); g.dir = unit(add(add(mulS(u, sr), mulS(th, sqrt(max(0.05, 1 - sr * sr - sn * sn)))), mulS(n, sn))); }
    const X = this.ended ? unit(cross(n, u)) : g.dir || this.body[0], Y = unit(cross(X, u)); // cabeza abajo: los pies hacia el cielo
    this.point([X, mulS(Y, -1), cross(X, mulS(Y, -1))], dt, 1);
  }
  drop(kind) { this.dropped = this.dropped || []; const b = this.body; this.dropped.push({ kind, r: this.r.slice(), v: add(this.v, mulS(b[0], kind === 'les' ? 14 : kind === 'S1' ? -7 : -4)), body: b.map((x) => x.slice()), t: this.t }); if (this.dropped.length > 4) this.dropped.shift(); }

  // ---- Inyección translunar ------------------------------------------------------------------
  stepTLI(dt) {
    const u = unit(this.r), V = this.v, E = dot(V, V) / 2 - MU_EARTH / len(this.r); let F = 0;
    if (this.met > this.tliT && !this.ended && !this.dead && this.s4 > 500) {
      this.mark('ign3', 'Tercera etapa encendida: rumbo a la Luna'); this.engines = 1; F = 895000 * min(1, (this.met - this.tliT) / 2); this.s4 -= F / 4159 * dt;
      if (E > TLI_ENERGY) { this.ended = this.met; this.engines = 0; F = 0; this.mark('cut', 'Motor apagado. Camino de la Luna'); }
      if (this.fail.engine) { this.fail.engine = false; this.dead = true; this.ended = this.met; this.news.push(['El motor de la tercera etapa se ha parado', true]); F = 0; this.engines = 0; }
    }
    this.thrust = F; this.throttle = F ? 1 : 0;
    const X = unit(V), Y = unit(cross(u, X)), y = dot(Y, this.body[1]) < 0 ? mulS(Y, -1) : Y; this.point([X, y, cross(X, y)], dt, 0.5, 0.3);
    this.move(mulS(this.body[0], F / this.totalMass), dt);
  }

  // ---- Nave de mando y servicio ----------------------------------------------------------------
  stepCSM(dt) {
    let F = [0, 0, 0], T = [0, 0, 0], used = 0;
    if (this.smrcs > 0) for (let i = 0; i < 16; i++) { const k = this.jetLevel[i]; if (k) { T = add(T, mulS(SM_JETS[i][1], k)); F = add(F, mulS(SM_JETS[i][2], k)); used += k; } }
    this.smrcs = max(0, this.smrcs - used * 0.162 * dt);
    const lever = this.lem ? 6.4 : 2.9, on = this.spsOn && this.sps > 0 && !this.fail.sps;
    this.throttle += ((on ? 1 : 0) - this.throttle) * min(1, dt / (on ? 0.35 : 0.25)); if (this.throttle < 0.004) this.throttle = 0;
    for (let i = 0; i < 2; i++) { const c = this.agc.io[0o12] & 2 ? this.gcmd[i] : 0; if (!(this.agc.io[0o12] & 2)) this.gcmd[i] = 0; this.gimbal[i] += clamp((c - this.gimbal[i]) * 12, 0.3) * dt; this.gimbal[i] = clamp(this.gimbal[i], 4.5 * RAD); }
    this.thrust = 93000 * this.throttle; this.engines = this.throttle ? 1 : 0;
    if (this.thrust) {
      this.mark('sps', 'Motor principal encendido');
      const p = this.gimbal[1] - this.trim[0], y = this.gimbal[0] - this.trim[1]; this.sps = max(0, this.sps - this.thrust / (314.5 * G0) * dt);
      F = add(F, [this.thrust, 0, 0]); T = add(T, [0, -this.thrust * lever * sin(p), -this.thrust * lever * sin(y)]);
    } else if (this.marks.sps !== undefined && !this.spsOn) { if (this.mark('spsoff', 'Motor principal apagado')) this.ended = this.met; }
    const k = this.totalMass / 28800, I = this.lem ? [62000, 1000000 * (0.6 + 0.4 * this.sps / 18508), 1000000 * (0.6 + 0.4 * this.sps / 18508)] : [27000 + 20000 * this.sps / 18508, 77000 + 27000 * this.sps / 18508, 85000 + 23000 * this.sps / 18508];
    const h = I.map((v, i) => v * this.w[i]), n = sub(T, cross(this.w, h));
    this.w = this.w.map((v, i) => v + n[i] / I[i] * dt); this.body = orthonormalize(rotateBasis(this.body, mulS(this.w, dt)));
    this.move(mulS(tmv(this.body, F), 1 / this.totalMass), dt);
    if (!this.earth && this.altitude() < 0) { this.destroyed = true; this.touchdown = { t: this.t, vs: -len(this.v) }; }
  }

  // ---- Acoplamiento ----------------------------------------------------------------------------
  /** Suelta el CSM de la tercera etapa, que se queda con el módulo lunar en la punta. */
  separate() {
    if (this.stack !== 'S4') return; const b = this.body.map((x) => x.slice());
    this.stack = 'CSM'; this.lm = 0; this.target = { kind: 'sivb', r: add(this.r, mulS(b[0], -DOCK_LEN)), v: add(this.v, mulS(b[0], -0.25)), body: b, w: [0, 0, 0], t: this.t };
    this.mark('sep', 'Nave separada de la tercera etapa'); this.marks.sepT = this.t; this.agc.setInput(0o30, 0o10, 0); this.agc.setInput(0o31, 0o40000, 0); // control de actitud al ordenador
  }
  /** Posición de la sonda respecto al cono del módulo lunar, en los ejes del blanco. */
  probe() {
    const T = this.target; if (!T) return null;
    const tip = add(this.r, mulS(this.body[0], PROBE)), port = add(T.r, mulS(T.body[0], T.kind === 'sivb' ? PORT : PORT_LM)), d = mv(T.body, sub(tip, port));
    const rel = sub(this.v, T.v), v = mv(T.body, rel), ang = Math.acos(clamp(-dot(this.body[0], T.body[0]), 1)) / RAD;
    return { d: d[0], off: hypot(d[1], d[2]), y: d[1], z: d[2], v, ang, me: mv(this.body, sub(port, tip)), vm: mv(this.body, mulS(rel, -1)), range: len(sub(tip, port)) };
  }
  stepTarget(dt) {
    const T = this.target; if (T.kind === 'saturn') { const a = this.t - T.t < 0.1 ? [0, 0, 0] : [0, 0, 0]; T.v = add(T.v, mulS(add(this.g(T.r), a), dt)); T.r = add(T.r, mulS(T.v, dt)); return; }
    if (this.docked && !this.extracted && this.t > this.dockT + 14 && T.kind === 'sivb') { // los muelles sueltan el módulo lunar
      this.extracted = true; this.lem = LM_MASS; T.v = add(this.v, mulS(T.body[0], -0.35)); this.mark('extract', 'Módulo lunar extraído'); }
    if (this.docked && !this.extracted) { T.v = this.v.slice(); T.r = add(T.r, mulS(T.v, dt)); return; }
    const a = this.g(T.r), r1 = add(T.r, add(mulS(T.v, dt), mulS(a, dt * dt / 2))); T.v = add(T.v, mulS(add(a, this.g(r1)), dt / 2)); T.r = r1;
    if (this.docked) return;
    const p = this.probe();
    if (p.d < 0.05 && p.d > -1 && p.range < 6) {
      const V = -p.v[0], side = hypot(p.v[1], p.v[2]);
      if (p.off < 0.31 && p.ang < 10 && V < 0.55 && V > 0.02 && side < 0.2) { this.docked = true; this.dockT = this.t; this.dockV = [V, p.off, p.ang]; this.v = T.v.slice(); this.w = [0, 0, 0]; this.ended = this.met; this.mark('dock', 'Captura. ¡Acoplados!'); this.setTHC(0, 0, 0); }
      else if (V > 1.6) { this.destroyed = true; this.touchdown = { t: this.t, vs: -V, hs: side, tilt: p.ang, crash: true }; }
      else if (V > 0) { const n = T.body[0]; this.v = add(this.v, mulS(n, V * 1.35)); this.news.push([p.off >= 0.31 ? 'Rebote: la sonda no ha entrado en el cono' : 'Rebote: demasiado rápido o torcido', true]); }
    }
  }

  // ---- Cápsula: reentrada y aborto ----------------------------------------------------------------
  stepCapsule(dt) {
    const h = altitude(this.r, this.pole), rho = density(h), va = this.groundAir(), V = len(va), up = unit(this.r), q = 0.5 * rho * V * V, m = this.totalMass, b = this.body, at = this.abortT !== undefined && this.abortT !== null ? this.t - this.abortT : null;
    this.q = q; this.mach = V / sound(h); let F = [0, 0, 0]; const al = [0, 0, 0];
    const air = V > 0.01 ? mv(b, mulS(va, 1 / V)) : [1, 0, 0];
    this.thrust = 0;
    if (this.les) { // torre de escape: motor principal de sólido y motor de cabeceo
      const on = at < 3.2 ? 1 : at < 8 ? exp(-(at - 3.2) * 1.4) : 0; this.thrust = 654000 * on * (0.75 + 0.25 * min(1, at / 0.2)); F = add(F, mulS(b[0], this.thrust));
      this.w[1] += ((at < 1.2 ? 0.16 : 0) - this.w[1]) * dt * 2; F = add(F, mulS(va, -q * 4.5 * 0.45 / (V || 1)));
      if (at > 14 && (h < 7500 || at > 40)) { this.les = 0; this.drop('les'); this.mark('letjet', 'Torre de escape soltada'); }
    } else if (!this.chute || this.chute.main < 0.05) {
      const ca = clamp(air[0], 1), a = Math.acos(ca) / RAD, [CN, CA] = aero(a), s = hypot(air[1], air[2]) || 1;
      // CA y CN en ejes de la nave: el aire viene de cara al vector velocidad
      const f = [-CA * q * S_CM, -CN * q * S_CM * air[1] / s, -CN * q * S_CM * air[2] / s]; F = add(F, tmv(b, f));
      const k = min(6.5, q * S_CM * 3.9 * 0.075 / 6800), uz = this.uzTrim ?? 0.33, d = min(1.6, q / 9000), back = ca > -0.6 ? 0.5 : 1; // momento restaurador hacia el ángulo de equilibrio
      al[1] += -k * back * (air[2] - uz) * -1 * (ca < 0 ? 1 : -1) - d * this.w[1] * 0.35; al[2] += -k * back * air[1] * (ca < 0 ? 1 : -1) - d * this.w[2] * 0.35;
      if (this.abortT != null && ca > -0.5) { const c = cross(b[0], mulS(va, -1 / (V || 1))), e = mv(b, c); al[1] += e[1] * 1.2 - this.w[1]; al[2] += e[2] * 1.2 - this.w[2]; }
    }
    if (this.cmrcs > 0 && !this.chute && !this.fail.roll) for (let i = 0; i < 12; i++) { const j = this.jetLevel[i]; if (j) { for (let n = 0; n < 3; n++) al[n] += CMJ[i][n] * j; this.cmrcs = max(0, this.cmrcs - 0.16 * j * dt); } }
    // paracaídas
    if (!this.les && h < 7300 && dot(va, up) < 0 && !this.chute && this.phase !== 'none') { this.chute = { t: this.t, drogue: 0, main: 0 }; this.mark('drogue', 'Paracaídas de frenado'); }
    if (this.chute && !this.fail.chutes) {
      const c = this.chute; if (!c.mt) c.drogue = min(1, (this.t - c.t) / 2); if (h < 3260 && !c.mt) { c.mt = this.t; this.mark('mains', 'Tres paracaídas principales'); }
      if (c.mt) { const x = this.t - c.mt, open = this.fail.chute ? 0.6667 : 1; c.drogue = 0; c.main = (x < 6 ? 0.09 * min(1, x / 2) : min(1, 0.09 + (x - 6) / 5)) * open; }
      F = add(F, mulS(va, -q * (c.drogue * 24 + c.main * 1010) / (V || 1)));
      const c2 = cross(b[0], up), e = mv(b, c2), kk = c.drogue || c.main ? 1.6 : 0; al[1] += e[1] * kk - this.w[1] * 1.2; al[2] += e[2] * kk - this.w[2] * 1.2; al[0] -= this.w[0] * 0.5;
    }
    this.w = this.w.map((x, i) => clamp(x + al[i] * dt, 3)); this.body = orthonormalize(rotateBasis(b, mulS(this.w, dt)));
    this.heat = 1.7e-4 * sqrt(rho) * V ** 3 / 1e6 * 1.0;          // flujo de calor aproximado, en unidades de brillo
    this.move(mulS(F, 1 / m), dt); this.cd = len(F);
    if (V > 9000 && h < 121900) this.mark('ei', 'Interfaz de entrada: 122 km');
    if (this.gload > 0.05 && h < 121900 && h > 30000) this.mark('g05', 'Primeras 0,05 g'); if (this.heat > 0.55 && h > 40000) this.mark('black', 'Corte de comunicaciones: plasma');
    if (this.gload > 26) { this.destroyed = true; this.touchdown = { t: this.t, vs: -V }; }
    if (h <= 0) { this.landed = true; this.thrust = 0; const vs = dot(va, up); this.touchdown = { t: this.t, vs, hs: sqrt(max(0, V * V - vs * vs)) }; this.splash = this.geo(); this.mark('splash', 'Amerizaje'); if (vs < -16) this.destroyed = true; else { this.ended = this.met; this.fixedSea = true; this.chute = { cut: true }; } }
  }
  advance(s) {
    if (this.landed && !this.destroyed) { // flotando: la mar, y el ordenador sigue en marcha
      this.t += s; this.met += s; { const th = mulS(this.pole, OMEGA_EARTH * s), R = len(this.r); this.body = rotateBasis(this.body, mv(this.body, th)); this.r = mulS(unit(add(this.r, cross(th, this.r))), R); } // gira con la Tierra
      this.v = mulS(cross(this.pole, this.r), OMEGA_EARTH); this.frac = (this.frac || 0) + s * MCT_PER_SECOND; const n = Math.floor(this.frac); this.frac -= n; this.agc.run(n);
      if (this.proUntil && this.t > this.proUntil) { this.agc.pro(false); this.proUntil = 0; } this.accel = [0, 0, 0]; return;
    }
    if (this.destroyed) { this.t += s; this.met += s; return; }
    super.advance(s);
  }
  save() {
    const o = super.save(); o.kind = 'apollo'; for (const k of KEEP) if (this[k] !== undefined) o[k] = this[k];
    o.spsOn = this.spsOn; o.dropped = this.dropped; return JSON.parse(JSON.stringify(o));
  }
  static restore(agc, s) {
    s = JSON.parse(JSON.stringify(s)); const { agc: cpu, imu, kind, ...rest } = s;
    const c = new Apollo(agc, { ...rest, pipaBias: imu.bias, pipaScale: imu.scale, pipa: imu.pipa }); Object.assign(c, rest); c.fail = { ...{ sps: false, leak: false, jet: -1, gravity: 1 }, ...(rest.fail || {}) }; c.news = []; Object.assign(c.imu, imu); agc.load(cpu); return c;
  }
}

export const PROBE = 7.75, PORT = 8.6, PORT_LM = 2.5, DOCK_LEN = 16.85;
export { surface };
