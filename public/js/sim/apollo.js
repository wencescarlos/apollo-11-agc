import { MCT_PER_SECOND } from '../agc/cpu.js';
import { CommandModule, SM_JETS, moonPull } from './csm.js';
import { gravity, altitude, surface, density, pressure, sound, geo, MU_EARTH, OMEGA_EARTH, G0 } from './earth.js';
import { EMS } from './ems.js';
import { SaturnV, MASS } from './saturn.js';
import { RAD, add, sub, mulS, dot, cross, len, unit, mv, tmv, rotateBasis, orthonormalize } from './math.js';

/*
 * El Apolo entero alrededor del ordenador de la nave de mando: Saturn V, inyección translunar,
 * acoplamiento, encendidos del SPS y reentrada. Los ejes son X al morro, Y a la derecha, Z a los pies.
 */
const { min, max, abs, sqrt, exp, sin, cos, atan2, hypot, PI } = Math;
export const LM_MASS = 15095, PAD = [28.6082888, -80.6041140];
// Propulsores del módulo de mando: aceleración angular de cada uno, en grados por segundo al cuadrado (canal 5 y canal 6)
const CMJ = [[0, 4.6, 0], [0, -4.6, 0], [0, 4.6, 0], [0, -4.6, 0], [0, 0, 4.6], [0, 0, -4.6], [0, 0, 4.6], [0, 0, -4.6], [4.55, 0, 0], [-4.55, 0, 0], [4.55, 0, 0], [-4.55, 0, 0]].map((v) => mulS(v, RAD));
// Coeficientes del módulo de mando con el escudo por delante (libro de datos del CSM): ángulo de ataque, CN, CA
const AERO = [[0, 0, 0.65], [30, 0.576, 0.62], [60, 0.652, 0.54], [90, 0.543, 0.263], [110, 0.369, -0.188], [125, 0.2225, -0.61], [140, 0.169, -0.98], [150, 0.12, -1.18], [155, 0.096, -1.27], [160, 0.075, -1.35], [165, 0.0526, -1.41], [170, 0.03, -1.46], [175, 0.0115, -1.484], [180, 0, -1.49]];
const aero = (a) => { let i = 1; while (i < AERO.length - 1 && AERO[i][0] < a) i++; const p = AERO[i - 1], q = AERO[i], f = (a - p[0]) / (q[0] - p[0]); return [p[1] + f * (q[1] - p[1]), p[2] + f * (q[2] - p[2])]; };
const S_CM = 12.02, clamp = (x, m) => max(-m, min(m, x));

const KEEP = ['tank', 'phase', 'met', 'pole', 'prime', 'sun', 'moon', 'epoch', 'stack', 'sps', 'smrcs', 'cmrcs', 's1', 's2', 's4', 'lm', 'les', 'inter', 'engines', 'out', 'ignT', 'marks', 'marksT', 'steer', 'target', 'gimbal', 'gcmd', 'trim', 'chute', 'fail', 'scs', 'dark', 'clock0', 'solo', 'abortT', 'fixed', 'peakG', 'aim', 'dvGain', 'lframe', 'docked', 'dockT', 'extracted', 'padr', 'padt', 'at', 'dropped', 'soft', 'splash', 'landed', 'destroyed', 'dead', 'maxQ', 'spsOn', 'throttle', 'thc', 'lem', 'heat', 'alphaTrim', 'uzTrim', 'ullage', 'tliT', 'plane', 'gload', 'ended', 'tower', 'burnDone', 'held', 'homing', 'refArea', 'holdDown', 'ship', 'veh', 'flight', 'scs', 'track'];

/** Apolo 13: cronología oficial del accidente, en segundos desde la explosión (55:54:53). Presiones en psi y tensiones en voltios. */
export const BANG = 55 * 3600 + 54 * 60 + 53;
const P2 = [[-94, 887], [-93, 879], [-87, 875], [-53, 953.8], [-38, 953.8], [-8, 1008.3], [0, 995.7]], VA = [[0, 29.4], [3, 28.5], [16, 29], [170, 28.6], [194, 26.25], [212, 25.5]], VB = [[0, 29.9], [3, 29], [16, 28.8], [160, 28.4], [167, 26.25], [175, 4], [180, 0]];
const TOLD = [[-100, 'Houston pide remover los tanques criogénicos'], [-94, 'Swigert enciende los ventiladores del tanque de oxígeno 2'], [-53, 'La presión del tanque 2 sube sin control. Nadie lo nota todavía'], [0, '¡Explosión! El tanque de oxígeno 2 ha reventado', 1], [8, 'El oxígeno ya no llega a las células 1 y 3', 1], [167, 'El bus principal B se queda sin tensión', 1], [172, 'La célula de combustible 3 ha muerto', 1], [194, 'El bus A también cae: menos de 26,25 voltios', 1], [250, 'El tanque 1 se vacía al espacio. Queda un sitio con oxígeno y corriente: el Aquarius', 1]];
/** Hacia dónde sale el oxígeno, en ejes de la nave. */
const VENT = [0, -0.707, 0.707];
const at = (T, x) => { let i = T.findIndex((q) => q[0] > x); if (i < 0) return T.at(-1)[1]; if (!i) return T[0][1]; const [a, u] = T[i - 1], [b, v] = T[i]; return u + (v - u) * (x - a) / (b - a); };
export class Apollo extends CommandModule {
  constructor(agc, init) {
    super(agc, init);
    Object.assign(this, { apollo: true, met: init.met ?? 0, marks: {}, news: [], fail: { sps: false, leak: false, jet: -1, gravity: 1 }, engines: 0, out: 0, thrust: 0, throttle: 0, gimbal: [0, 0], gcmd: [0, 0], trim: [0, 0], thc: [0, 0, 0],
      gload: 0, peakG: 0, maxQ: 0, heat: 0, target: null, chute: null, splash: null, les: 0, inter: 0, s1: 0, s2: 0, s4: 0, lm: 0, sps: 18508, smrcs: 600, cmrcs: 111, aim: null, ...init });
    for (const k of KEEP) if (init[k] !== undefined) this[k] = init[k];
    agc.onOptics = (axis, v) => { if (!(this.agc.io[0o12] & 0o200)) this.optics.drive(axis, v); else if (this.agc.io[0o12] & 2) this.gcmd[axis] += (v & 0o40000 ? -(v ^ 0o77777) : v) * 85.41 / 3600 * RAD; };
    this.moonRadius = init.moonRadius || 1737400;
  }
  get earth() { return this.phase !== 'burn' && this.phase !== 'redock'; }
  /** Masas del cohete y la nave de este vuelo; sin datos propios, las del Apolo 11. */
  get M() { return this.veh || MASS; }
  get totalMass() {
    const M = this.M, cm = M.cm, sm = M.sm + this.sps + this.smrcs;
    return this.stack === 'CM' ? cm + this.cmrcs + (this.les ? 4170 : 0) : cm + this.cmrcs + sm + (this.les ? 4170 : 0) + (this.lem ? this.lem : 0) + (this.stack === 'S4' || this.stack === 'S2' || this.stack === 'S1' ? this.lm + M.s4dry + this.s4 : 0)
      + (this.stack === 'S2' || this.stack === 'S1' ? M.s2dry + this.s2 + this.inter : 0) + (this.stack === 'S1' ? M.s1dry + this.s1 : 0);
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
  /** Muere el ordenador del Columbia: pantalla negra y ni un propulsor. */
  killAGC() { if (this.fail.agc) return; this.clock0 = ((this.agc.erasable[0o24] & 0o37777) * 16384 + (this.agc.erasable[0o25] & 0o37777)) / 100 - this.t; this.fail.agc = true; this.dark = true; this.jetMask = 0; this.jetOn.fill(0); }
  /** Interruptor SC CONT: CMC (el ordenador) o SCS (la electrónica de reserva, que obedece a la palanca). */
  setSCS(on) { this.scs = on ? { stick: 0 } : null; this.jetMask = 0; this.jetOn.fill(0); }
  /** El motor central de la segunda etapa, como en el Apolo 13. */
  centerOut() { const t = this.lv?.failEngine(true); if (t) { this.out++; this.news.push([t, true]); } }
  engineOut() { if (this.fixed || !this.lv || !this.engines) return; const t = this.lv.failEngine(); if (!t) return; this.out++; this.news.push([t, true]); if (this.stack === 'S4') { this.dead = true; if (this.phase === 'tli') this.ended = this.met; } }
  /** La plataforma ST-124 deja de medir: el LVDC enciende la luz LV GUID y congela la actitud. */
  platformFail() { if (this.lv) this.lv.lvfail = true; }
  /** Interruptor TLI INHIBIT. */
  inhibitTLI(on = true) { if (this.lv) { this.lv.injDelay = on; this.news.push([on ? 'TLI INHIBIT: inyección cancelada' : 'TLI ENABLE: el LVDC puede volver a intentarlo', on]); if (on && this.phase === 'tli' && !this.engines && !this.ended) this.held = this.met; } }
  /** Interruptor S-II/S-IVB LV STAGE: separar ya la segunda etapa, aunque le quede combustible (base de tiempo 4A). */
  stageEarly() { if (this.lv && this.stack === 'S2') { this.lv.sepCmd = this.t + 2; this.news.push(['Separación anticipada: el LVDC salta a la secuencia TB4A', true]); } }
  /** Interruptor LV GUIDANCE del panel: IU (el LVDC) o CMC (el ordenador de la nave). */
  lvGuidance(cmc) { if (!this.lv) return; this.lv.cmcGuid = cmc; this.agc.setInput(0o30, 0o1000, cmc ? 0 : 0o1000); }
  /** Giro de la palanca de aborto: la torre de escape, o el módulo de servicio si la torre ya se ha soltado. */
  abortLaunch(auto) {
    if (this.phase !== 'launch' || this.abortT || (this.met < -300)) return;
    this.abortT = this.t; if (this.fixed) { this.padr = this.r.slice(); this.padt = this.t; } this.fixed = false; this.engines = 0; this.thrust = 0;
    this.target = { kind: 'saturn', stack: this.stack, r: this.r, v: this.v, body: this.body, t: this.t };
    if (this.les) { this.stack = 'CM'; this.news.push(['ABORTO: la torre de escape arranca la cápsula', true]); }
    else { this.stack = 'CM'; this.news.push(['ABORTO: cápsula separada', true]); }
    this.agc.setInput(0o30, 2, 0); this.lem = 0; this.w = [0, 0, 0];
  }

  // ---- Fuerzas -----------------------------------------------------------------------------
  channel(ch, v) {
    super.channel(ch, v);
    if (this.lv) { // agujas de error del AGC: los mismos contadores gobiernan el Saturn cuando se le cede el mando
      const n = this.lv.needle; if (ch >= 0o174 && ch <= 0o176 && (this.agc.io[0o12] & 0o40) && !(this.agc.io[0o12] & 0o10)) { const d = (v & 0o777) * (v & 0o40000 ? -1 : 1), i = ch - 0o174; n[i] = clamp(n[i] + NS[i] * d, 384); } else if (ch === 0o12 && !(v & 0o40)) n.fill(0);
    } if (ch === 0o11) { const on = !!(v & 0o10000); this.spsOn = on; } }
  /** El accidente del Apolo 13: presiones, tensiones, la sacudida y el chorro de oxígeno que empuja la nave. */
  accident(dt) {
    const k = this.tank, x = this.met - BANG, was = x - dt; for (const [t, m, bad] of TOLD) if (was < t && x >= t) this.news.push([m, !!bad]);
    k.o2 = x < 0 ? at(P2, x) : null; k.o1 = x < 0 ? 879 : x < 3 ? 874 : 781.9 * exp(-(x - 3) / 2600); k.a = x < 0 ? 29.4 : at(VA, x); k.b = x < 0 ? 29.9 : at(VB, x); k.cells = x < 172 ? 3 : x < 194 ? 2 : 1;
    if (x >= 0 && !k.bang) { k.bang = this.t; const q = [0.35, -0.55, 0.42].map((v) => v * RAD); this.w = add(this.w, q); this.v = add(this.v, tmv(this.body, mulS(VENT, -0.15))); this.powerGlitch(); }
    if (x >= 300 && !this.ended) this.ended = this.met;
  }
  step(dt) {
    this.met += dt; if (this.tank) this.accident(dt); this.optics.tick(dt);
    if (this.at?.length && this.met > this.at[0][0]) { const [, f] = this.at.shift(); this[f](); if (f === 'powerGlitch') this.news.push(['¡Rayo! El ordenador se rearranca', true]); }
    if (this.destroyed) { this.t += dt; return; }
    if (this.proUntil && this.t > this.proUntil) { this.agc.pro(false); this.proUntil = 0; }
    this.flush();
    const cyc = dt * MCT_PER_SECOND;
    for (let i = 0; i < 16; i++) { const k = min(1, this.jetOn[i] / cyc); this.jetLevel[i] = this.fail.jet === i ? 1 : k; this.jetOn[i] = 0; if (this.jetLevel[i]) this.fired |= 1 << i; }
    const S = this.stack;
    if (this.lv && (S === 'S1' || S === 'S2' || S === 'S4') && this.phase !== 'dock') this.stepSaturn(dt);
    else if (S === 'CM') this.stepCapsule(dt);
    else this.stepCSM(dt);
    this.gload = len(this.accel) / G0; if (!this.fixed) this.peakG = max(this.peakG, this.gload);
    if (!this.fail.agc) this.imu.step(this.body, this.accel, dt);
    if (this.phase === 'entry' && S === 'CM' && !this.chute) { if (this.ems) this.ems.step(this, dt); else if (this.altitude() < 135000 && !this.landed) this.ems = EMS.start(this); }
    if (this.target) this.stepTarget(dt);
    this.t += dt;
  }
  g(r) { return this.earth ? mulS(gravity(r, this.pole), this.fail.gravity) : moonPull(r, this.fail.gravity); }
  move(acc, dt) {
    const a0 = add(acc, this.g(this.r)), r1 = add(this.r, add(mulS(this.v, dt), mulS(a0, dt * dt / 2)));
    this.v = add(this.v, mulS(add(a0, add(acc, this.g(r1))), dt / 2)); this.r = r1; this.accel = acc;
  }
  groundAir() { return sub(this.v, mulS(cross(this.pole, this.r), OMEGA_EARTH)); }

  // ---- Saturn V: lo gobierna el LVDC (saturn.js) ----------------------------------------------------
  stepSaturn(dt) {
    const T = this.met, L = this.lv;
    if (this.fixed) { // sujeto a la rampa: gira con la Tierra
      const w = mulS(this.pole, OMEGA_EARTH), th = mulS(w, dt); this.body = rotateBasis(this.body, mv(this.body, th));
      this.r = add(this.r, cross(th, this.r)); this.v = cross(w, this.r); this.w = mv(this.body, w); this.accel = sub(cross(w, this.v), gravity(this.r, this.pole)); L.step(dt);
      if (T > -8.9) this.mark('ign', 'Secuencia de encendido');
      if (T >= 0) { this.fixed = false; this.padr = this.r.slice(); this.padt = this.t; this.agc.setInput(0o30, 0o20, 0); this.mark('liftoff', 'Despegue. El ordenador entra en P11'); this.lframe = this.imu.platform.map((v) => v.slice()); }
      return;
    }
    const { acc } = L.step(dt); if (this.abortT != null) return; this.move(acc, dt);
    if (this.phase === 'launch') {
      if (T > 13.5) this.mark('tower', 'Giro e inclinación'); if (T > 83) this.mark('maxq', 'Máxima presión dinámica');
      if (this.les && this.stack === 'S2' && this.marks.ign2 !== undefined && T > this.marks.ign2 + 34) { this.les = 0; this.drop('les'); this.mark('let', 'Torre de escape soltada'); }
    }
    const h = altitude(this.r, this.pole); if (h < 60 || (h < 3000 && T > 20 && dot(this.v, this.r) < 0)) { this.destroyed = true; this.touchdown = { t: this.t, vs: -len(this.groundAir()) }; }
  }
  drop(kind) { this.dropped = this.dropped || []; const b = this.body; this.dropped.push({ kind, r: this.r.slice(), v: add(this.v, mulS(b[0], kind === 'les' ? 14 : kind === 'S1' ? -7 : -4)), body: b.map((x) => x.slice()), t: this.t }); if (this.dropped.length > 4) this.dropped.shift(); }

  // ---- Nave de mando y servicio ----------------------------------------------------------------
  stepCSM(dt) {
    let F = [0, 0, 0], T = [0, 0, 0], used = 0;
    if (this.smrcs > 0) for (let i = 0; i < 16; i++) { const k = this.jetLevel[i]; if (k) { T = add(T, mulS(SM_JETS[i][1], k)); F = add(F, mulS(SM_JETS[i][2], k)); used += k; } }
    this.smrcs = max(0, this.smrcs - used * 0.162 * dt);
    if (this.tank?.bang) { const f = mulS(VENT, -95 * exp(-(this.t - this.tank.bang) / 1500)); F = add(F, f); T = add(T, cross(add([-5.6, 0, 0], mulS(VENT, 1.9)), f)); }   // el oxígeno escapa por el sector 4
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
    this.mark('sep', 'Nave separada de la tercera etapa'); this.marks.sepT = this.t; this.agc.setInput(0o30, 0o10, 0); this.agc.setInput(0o31, 0o40000, 0); /* control de actitud al ordenador */ if (this.phase === 'rte') this.agc.setInput(0o30, 4, 0); // motor principal listo
  }
  /** Suelta el módulo de servicio antes de la reentrada: a partir de aquí solo hay cápsula. */
  separateSM() {
    if (this.stack !== 'CSM') return; this.drop('SM'); this.stack = 'CM'; this.phase = 'entry'; this.lem = 0; this.target = null; this.uzTrim ??= 0.335; this.jetMask = 0; this.jetOn.fill(0);
    this.agc.setInput(0o30, 2, 0); this.mark('smsep', 'Módulo de servicio soltado');
  }
  /** Posición de la sonda respecto al cono del módulo lunar, en los ejes del blanco. */
  probe() {
    const T = this.target; if (!T) return null;
    const tip = add(this.r, mulS(this.body[0], PROBE)), port = add(T.r, mulS(T.body[0], T.kind === 'sivb' ? PORT : PORT_LM)), d = mv(T.body, sub(tip, port));
    const rel = sub(this.v, T.v), v = mv(T.body, rel), ang = Math.acos(clamp(-dot(this.body[0], T.body[0]), 1)) / RAD;
    return { d: d[0], off: hypot(d[1], d[2]), y: d[1], z: d[2], v, ang, me: mv(this.body, sub(port, tip)), vm: mv(this.body, mulS(rel, -1)), range: len(sub(tip, port)) };
  }
  stepTarget(dt) {
    const T = this.target; if (this.phase === 'rte' && len(sub(this.r, T.r)) > 4000) { this.target = null; return; } if (T.kind === 'saturn') { const a = this.t - T.t < 0.1 ? [0, 0, 0] : [0, 0, 0]; T.v = add(T.v, mulS(add(this.g(T.r), a), dt)); T.r = add(T.r, mulS(T.v, dt)); return; }
    if (this.docked && !this.extracted && this.t > this.dockT + 14 && T.kind === 'sivb') { // los muelles sueltan el módulo lunar
      this.extracted = true; this.lem = this.M.lm; T.v = add(this.v, mulS(T.body[0], -0.35)); this.mark('extract', 'Módulo lunar extraído'); }
    if (this.docked && !this.extracted) { T.v = this.v.slice(); T.r = add(T.r, mulS(T.v, dt)); return; }
    const a = this.g(T.r), r1 = add(T.r, add(mulS(T.v, dt), mulS(a, dt * dt / 2))); T.v = add(T.v, mulS(add(a, this.g(r1)), dt / 2)); T.r = r1;
    if (this.docked) return;
    const p = this.probe();
    if (p.d < 0.05 && p.d > -1 && p.range < 6) {
      const V = -p.v[0], side = hypot(p.v[1], p.v[2]);
      if (p.off < 0.31 && p.ang < 10 && V < 0.55 && V > 0.02 && side < 0.2) { this.docked = true; this.dockT = this.t; this.dockV = [V, p.off, p.ang]; this.v = T.v.slice(); this.w = [0, 0, 0]; this.ended = this.met; this.mark('dock', 'Captura. ¡Acoplados!'); this.setTHC(0, 0, 0); }
      else if (V > 1.6) { this.destroyed = true; this.touchdown = { t: this.t, vs: -V, hs: side, tilt: p.ang, crash: true }; }
      else if (V > 0) { const n = T.body[0]; this.v = add(this.v, mulS(n, V * 1.35 + 0.05)); this.news.push([p.off >= 0.31 ? 'Rebote: la sonda no ha entrado en el cono' : 'Rebote: demasiado rápido o torcido', true]); }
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
      if (this.abortT != null && (ca > -0.5 || (!this.les && !this.chute && h > 25000))) {
        // sin torre y muy alto, la cápsula entra con la sustentación hacia arriba, como en los abortos de modo II y III: menos g
        const w0 = mulS(va, -1 / (V || 1)), hi = !this.les && h > 25000, side = sub(up, mulS(w0, dot(up, w0))), aim = hi && len(side) > 0.05 ? unit(add(w0, mulS(unit(side), 0.36))) : w0, c = cross(b[0], aim), e = mv(b, c); al[1] += e[1] * 1.2 - this.w[1]; al[2] += e[2] * 1.2 - this.w[2]; }
    }
    if (this.scs && this.cmrcs > 0 && !this.chute && !this.fail.roll) { // SC CONT en SCS: la palanca pide hasta 20 grados por segundo de alabeo y la electrónica amortigua lo demás
      const want = [-this.scs.stick * 20 * RAD, 0, 0]; for (let n = 0; n < 3; n++) { const e = want[n] - this.w[n]; if (abs(e) > (n ? 3 : 1) * RAD) { al[n] += Math.sign(e) * 9.1 * RAD * min(1, abs(e) / (2 * RAD)); this.cmrcs = max(0, this.cmrcs - 0.32 * dt * min(1, abs(e) / (2 * RAD))); this.fired |= 1 << (n ? 2 * n - 2 : 8) + (e < 0 ? 1 : 0); } }
    } else if (!this.scs && this.cmrcs > 0 && !this.chute && !this.fail.roll) for (let i = 0; i < 12; i++) { const j = this.jetLevel[i]; if (j) { for (let n = 0; n < 3; n++) al[n] += CMJ[i][n] * j; this.cmrcs = max(0, this.cmrcs - 0.16 * j * dt); } }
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
  /** Fuerzas del aire en la actitud de equilibrio: resistencia y sustentación por unidad de presión dinámica, en metros cuadrados. */
  get trimAero() { const uz = this.uzTrim ?? 0.33, a = 180 - Math.asin(uz) / RAD, [CN, CA] = aero(a), ca = -sqrt(1 - uz * uz); return { D: S_CM * (CA * ca + CN * uz), L: S_CM * abs(-CA * uz + CN * ca) }; }
  /** Alabeo de la sustentación: 0 grados hacia arriba, 90 a la derecha, 180 hacia abajo. */
  get bank() {
    const f = unit(this.groundAir()), up = unit(this.r), z = this.body[2], uz = dot(z, f), l = sub(z, mulS(f, uz)), rt = unit(cross(f, up)), u = cross(rt, f);
    return atan2(dot(l, rt), dot(l, u));
  }
  /** Dónde caería la cápsula si mantuviera este alabeo: kilómetros de más y a la derecha del blanco, y pico de g. */
  forecast(bank = this.bank) {
    let r = this.r, v = this.v, t = this.t, low = 1e9, peak = 0; const { D, L } = this.trimAero, m = this.totalMass, w = mulS(this.pole, OMEGA_EARTH), r0 = this.r;
    for (let i = 0; i < 1100; i++) {
      const h = altitude(r, this.pole); low = min(low, h); if (h < 7300) break; if (h > 125000 && low < 118000 && dot(v, r) > 0) return { skip: true, peak };
      const dt = h > 100000 ? 2 : 1, acc = (r, v) => { const va = sub(v, cross(w, r)), V = len(va), f = mulS(va, 1 / V), rt = unit(cross(f, r)), u = cross(rt, f), q = 0.5 * density(altitude(r, this.pole)) * V * V / m, a = add(mulS(f, -q * D), mulS(add(mulS(u, cos(bank)), mulS(rt, sin(bank))), q * L)); peak = max(peak, len(a) / G0); return add(a, this.g(r)); };
      const a = acc(r, v), vm = add(v, mulS(a, dt / 2)), rm = add(r, mulS(v, dt / 2)), b = acc(rm, vm); r = add(r, mulS(vm, dt)); v = add(v, mulS(b, dt)); t += dt;
    }
    return { ...this.miss(r, t, r0), peak };
  }
  /** Distancia de un punto al blanco, a lo largo del camino y a la derecha, en kilómetros. */
  miss(r = this.r, t = this.t, from = this.r) {
    const A = geo(r, this.pole, this.prime, t), B = geo(from, this.pole, this.prime, this.t), k = 111.2, c = cos(this.aim[0] * RAD), wr = (x) => ((x + 540) % 360) - 180, y = (A[0] - this.aim[0]) * k, x = wr(A[1] - this.aim[1]) * k * c, hy = (this.aim[0] - B[0]) * k, hx = wr(this.aim[1] - B[1]) * k * c, H = hypot(hx, hy) || 1, a = H < 30 && this.track ? this.track : (this.track = [hx / H, hy / H]);
    return { long: x * a[0] + y * a[1], right: x * a[1] - y * a[0], km: hypot(x, y) };
  }
  advance(s) {
    if (this.pilot) { if (s < 0.2) { this.frac = (this.frac || 0) + s * MCT_PER_SECOND; const n = Math.floor(this.frac); this.frac -= n; if (!this.fail.agc) this.agc.run(n); } this.pilot.step(s, this); this.t += s; this.met += s; return; }
    if (this.landed && !this.destroyed) { // flotando: la mar, y el ordenador sigue en marcha
      this.t += s; this.met += s; { const th = mulS(this.pole, OMEGA_EARTH * s), R = len(this.r); this.body = rotateBasis(this.body, mv(this.body, th)); this.r = mulS(unit(add(this.r, cross(th, this.r))), R); } // gira con la Tierra
      this.v = mulS(cross(this.pole, this.r), OMEGA_EARTH); this.frac = (this.frac || 0) + s * MCT_PER_SECOND; const n = Math.floor(this.frac); this.frac -= n; if (!this.fail.agc) this.agc.run(n);
      if (this.proUntil && this.t > this.proUntil) { this.agc.pro(false); this.proUntil = 0; } this.accel = [0, 0, 0]; return;
    }
    if (this.destroyed) { this.t += s; this.met += s; return; }
    super.advance(s);
  }
  save() {
    const o = super.save(); o.kind = 'apollo'; for (const k of KEEP) if (this[k] !== undefined) o[k] = this[k];
    o.spsOn = this.spsOn; o.dropped = this.dropped; if (this.lv) o.lvs = this.lv.save(); if (this.ems) o.ems = this.ems.save(); return JSON.parse(JSON.stringify(o));
  }
  /** image: datos del LVDC para AS-506 (data/as506.json). */
  attachSaturn(image, saved) { this.lv = new SaturnV(this, image, saved); return this; }
  static restore(agc, s, image) {
    s = JSON.parse(JSON.stringify(s)); const { agc: cpu, imu, kind, lvs, ems, ...rest } = s;
    const c = new Apollo(agc, { ...rest, pipaBias: imu.bias, pipaScale: imu.scale, pipa: imu.pipa }); Object.assign(c, rest); c.fail = { ...{ sps: false, leak: false, jet: -1, gravity: 1 }, ...(rest.fail || {}) }; c.news = []; Object.assign(c.imu, imu); agc.load(cpu); c.optics.mode = s.optMode || 'zero'; if (ems) c.ems = new EMS(ems); if (s.lvs && image) c.attachSaturn(image, s.lvs); return c;
  }
}

export const PROBE = 7.75, PORT = 8.6, PORT_LM = 2.5, DOCK_LEN = 16.85;
export { surface };
const NS = [-1, 1, 1];
