import { REG, util, MCT_PER_SECOND } from '../agc/cpu.js';
import { IMU } from './imu.js';
import { AGS, agcClock } from './ags.js';
import { RendezvousRadar, coast } from './rr.js';
import { add, sub, mulS, dot, cross, len, unit, mv, tmv, rotateBasis, orthonormalize, RAD } from './math.js';

export const MU_MOON = 4.902778e12;
export const OMEGA = [3.32e-8, 2.6627e-6, -4.52e-8];   // rotación lunar en ejes de plataforma (WM del propio LGC)
const FT = 0.3048, G0 = 9.80665, LBF = 4.4482216;
const RCS_THRUST = 100 * LBF, RCS_FLOW = RCS_THRUST / (280 * G0);
const DPS_MAX = 10500 * LBF, DPS_FTP = 9870 * LBF, APS = 3500 * LBF;
const ARM = 1.68;                           // brazo lateral de los grupos RCS, metros
const PAD = 3.0;                            // del centro de masas a las patas, metros

// [cuadrante, dirección del chorro] por bit de los canales 5 y 6
const JETS5 = ['4U', '4D', '3U', '3D', '2U', '2D', '1U', '1D'];
const JETS6 = ['3A', '4F', '1F', '2A', '2L', '3R', '4R', '1L'];
const QUAD = { 1: [-ARM, ARM], 2: [-ARM, -ARM], 3: [ARM, -ARM], 4: [ARM, ARM] };
const PUSH = { U: [-1, 0, 0], D: [1, 0, 0], F: [0, 0, -1], A: [0, 0, 1], L: [0, 1, 0], R: [0, -1, 0] };
export const JET_NAMES = [...JETS5, ...JETS6];
const JETS = JET_NAMES.map((n) => ({ pos: [0, ...QUAD[n[0]]], f: PUSH[n[1]] }));

/** Estación del centro de masas del CSM acoplado, en metros y en los ejes del módulo lunar. */
const CSM_X = 12.4;
const lerp = (x, x0, x1, a, b) => a + (b - a) * Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));

export class LunarModule {
  constructor(agc, init) {
    this.agc = agc;
    this.t = 0; this.acc = 0;
    this.r = init.r; this.v = init.v; this.body = init.body;
    this.w = init.w || [0, 0, 0];
    this.moonRadius = init.moonRadius; this.omega = init.omega || OMEGA; this.flight = init.flight;
    this.mass = { ...init.mass };            // descDry, descProp, ascDry, ascProp, rcs
    this.staged = !!init.staged; this.docked = init.docked || 0;   // masa del CSM acoplado delante, si la hay
    this.landed = !!init.landed;
    this.touchdown = null; this.contact = this.landed;
    this.imu = new IMU(agc, { pipa: 0.01, bias: init.pipaBias, scale: init.pipaScale });
    this.gimbal = [0, 0];                    // desviación del motor: fy, fz
    this.auto = 0; this.thrust = 0; this.valve = 0; this.engineOn = false; this.manualThrottle = 0;
    this.antenna = 24;
    this.rhc = [0, 0, 0]; this.mode = init.mode || 'hold'; this.armed = !!init.armed;
    this.fired = 0;                          // propulsores usados desde el último fotograma
    this.jetMask = 0; this.jetSince = 0; this.jetOn = new Float64Array(16); this.jetLevel = new Float64Array(16);
    this.tape = { alt: 0, rate: 0 };
    this.rrSteal = false; this.scenario = init.scenario || 'descent';
    this.cyc = 0;
    this.radar = { range: 0, vel: [0, 0, 0], good: false };
    this.accel = [0, 0, 0];
    /** Averías y condiciones que se pueden provocar en cualquier momento. */
    this.fail = { engine: false, power: 1, leak: 0, jet: -1, radar: false, gravity: 1, drift: 0, ...init.fail };
    this.abort = init.abort || ''; this.destroyed = false; this.damaged = false;
    this.warp = 1;
    this.guid = 'pgns'; this.ags = null;     // quién manda: el AGC (PGNS) o el sistema de aborto (AGS)
    agc.onChannel = (c, v) => this.channel(c, v);
    this.rr = new RendezvousRadar(); this.csm = init.csm || null; this.thc = [0, 0, 0];   // radar de encuentro y módulo de mando, en su órbita
    agc.onOptics = (axis, v) => this.rr.drive(axis, v);
    agc.onRadar = (s) => (s < 3 ? this.rr.word(s) : this.radarWord(s));
    this.setSwitches();
  }

  // ---- Interruptores de cabina (activos a nivel bajo) ----------------------------------------
  setSwitches() {
    const a = this.agc, bit = (ch, n, on) => a.setInput(ch, 1 << (n - 1), on ? 0 : 1 << (n - 1));
    bit(0o30, 1, this.abort === 'descent'); bit(0o30, 4, this.abort === 'stage');
    bit(0o30, 2, !this.staged);
    bit(0o30, 3, this.armed);
    const off = this.crisis?.kind === 'ciegas' && this.guid === 'ags';   // MODE CONTROL PGNS a OFF, como manda el EMP 103A: solo cuenta el del AGS
    bit(0o31, 13, this.mode === 'hold' && !off);
    bit(0o31, 14, this.mode === 'auto' && !off);
    bit(0o32, 9, false); bit(0o32, 10, false);
  }
  setMode(m) { this.mode = m; this.setSwitches(); }
  arm(on) { this.armed = on; this.setSwitches(); }
  /** Botón ABORT: volver a órbita con el motor de descenso (P70). */
  abortDescent() { this.abort = 'descent'; this.mode = 'auto'; this.armed = true; this.stopped = false; if (this.guid === 'ags') this.manualThrottle = 1; this.setSwitches(); }
  /** Botón ABORT STAGE: soltar la etapa de descenso y subir con el motor de ascenso (P71). */
  abortStage() { this.abort = 'stage'; this.mode = 'auto'; this.armed = true; this.stopped = false; if (this.staged) { this.setSwitches(); return; } this.sep = this.t; this.sepState = { r: this.r, v: this.v, body: this.body }; this.stage(); if (this.guid === 'ags') this.ags.start = false; }
  /** Muere el ordenador principal: la pantalla se apaga, los propulsores callan y los relés del motor se quedan donde estaban. */
  killAGC() { if (this.fail.agc) return; this.clock0 = agcClock(this.agc) - this.t; this.fail.agc = true; this.jetMask = 0; this.dark = true; }
  /** Interruptor GUID CONT: PGNS o AGS. Con el AGS no hay mando de gases automático: el piloto lo toma donde estaba. */
  setGuid(g) { if (!this.ags || g === this.guid) return; if (this.crisis && g === 'ags') this.setMode('hold'); this.guid = g; if (this.crisis) this.setSwitches(); if (g === 'ags') { this.ags.start = this.engineOn; if (!this.staged && !this.crisis) { this.manualThrottle = Math.max(this.manualThrottle, Math.min(1, this.auto * 0.075)); this.auto = 0; } } else this.manualThrottle = 0; this.jetMask = 0; this.jetOn.fill(0); }
  /** Microcorte de alimentación: el ordenador rearranca por hardware y debe recuperar el vuelo. */
  powerGlitch() { this.agc.gojam(); }
  setRHC(p, y, r) {
    this.rhc = [p, y, r];
    this.agc.setInput(0o31, 0o40000, p || y || r ? 0 : 0o40000);
  }
  /** Palanca de traslación: +1, 0 o -1 en cada eje de la nave. Sus contactos van a los bits 7 a 12 del canal 31. */
  push(x, y, z) { this.thc = [x, y, z]; let b = 0; this.thc.forEach((k, i) => { if (k) b |= 1 << (6 + 2 * i + (k < 0 ? 1 : 0)); }); this.agc.setInput(0o31, 0o7700, 0o7700 & ~b); }
  /**
   * P64: un toque de palanca en AUTO mueve el lugar de aterrizaje. PITFALL y REDESMON leen el canal 31 y cuentan los toques:
   * medio grado adelante o atrás, dos a los lados, vistos desde la ventanilla.
   */
  nudge(d) { const b = { mas: 2, menos: 1, dcha: 5, izda: 6 }[d]; this.agc.setInput(0o31, 0o40063, 0o40063 & ~(0o40000 | (1 << (b - 1)))); this.nudgeT = this.t + 0.25; (this.nudged ??= {})[d] = (this.nudged[d] || 0) + 1; }
  /** El lugar al que apunta el guiado, en los ejes de la simulación. land: dirección de LAND en la memoria. */
  aim(land) { const e = this.agc.erasable, w = (x) => (x & 0o40000 ? -(0o77777 & ~x) : x); return [0, 2, 4].map((i) => (w(e[land + i]) / 16384 + w(e[land + i + 1]) / 2 ** 28) * 2 ** 24); }
  /** Dónde caerá la nave: el ordenador apunta desde la posición que él cree tener, que no es exactamente la real. */
  where(y) {
    const e = this.agc.erasable, T = (a) => e[a] * 16384 + e[a + 1], L = this.aim(y.LAND), R = this.aim(y.R), lag = (T(20) - T(y.PIPTIME)) / 100;
    if (lag >= 0 && lag < 4) { const b = this.r.map((x, i) => x - this.v[i] * lag - R[i]), k = this.navT === undefined ? 1 : Math.min(1, Math.max(0, this.t - this.navT) * 0.8); this.nav = this.nav ? this.nav.map((x, i) => x + (b[i] - x) * k) : b; this.navT = this.t; }
    return L.map((x, i) => x + (this.nav?.[i] || 0));
  }
  /** Interruptor ENG GMBL: un momento en OFF y de vuelta a ENABLE. Es el bit 9 del canal 32. */
  gmbl() { this.agc.setInput(0o32, 0o400, 0); this.gmblT = this.t + 0.15; }
  /** Interruptor de velocidad de descenso: +1 frena la bajada 1 pie/s, -1 la acelera. */
  rod(d) { if (this.guid === 'ags' && !this.crisis) { this.manualThrottle = Math.max(0, Math.min(0.9, this.manualThrottle + d * 0.012)); return; } this.agc.key2(d > 0 ? 0o40 : 0o100); this.rodUntil = this.t + 0.15; }

  channel(ch, v) {
    if (ch === 5 || ch === 6) {
      this.flushJets();
      this.jetMask = ch === 5 ? (this.jetMask & 0xff00) | (v & 0xff) : (this.jetMask & 0xff) | ((v & 0xff) << 8);
    } else if (ch === 0o13) {
      if ((v & 0o600) === 0o600) {
        const e = this.agc.erasable, c = (x) => util.cpu2agc(Math.round(x * 42));
        e[REG.RHCP] = c(this.rhc[0]); e[REG.RHCY] = c(this.rhc[1]); e[REG.RHCR] = c(this.rhc[2]);
      }
    } else this.imu.channel(ch, v);
    if (this.onTelemetry && (ch === 0o34 || ch === 0o35)) this.onTelemetry(ch, v);
    if (this.ags) this.ags.downlink(ch, v, this.agc.io[0o13]);
    if (this.onOutput) this.onOutput(ch, v);
  }
  flushJets() {
    const dt = this.agc.cycle - this.jetSince;
    if (dt > 0) for (let i = 0; i < 16; i++) if (this.jetMask & (1 << i)) this.jetOn[i] += dt;
    this.jetSince = this.agc.cycle;
  }

  /** Tiempo de misión, en los capítulos que lo llevan. */
  get met() { return this.met0 + this.t; }
  get totalMass() {
    const m = this.mass;
    return this.docked + m.ascDry + m.ascProp + m.rcs + (this.staged ? 0 : m.descDry + m.descProp);
  }
  inertia(m) {
    if (this.docked) { const l = m - this.docked, I = this.docked && LunarModule.prototype.inertia.call({ staged: this.staged }, l), d = l * this.docked / m * (CSM_X - lerp(l, 7000, 15200, 5.41, 4.75)) ** 2; return [I[0] + 46000, I[1] + 98000 + d, I[2] + 100000 + d]; }   // las dos naves, como un solo cuerpo
    if (this.staged) return [lerp(m, 2300, 4900, 4000, 9000), lerp(m, 2300, 4900, 3400, 4600), lerp(m, 2300, 4900, 5400, 8000)];
    return [lerp(m, 7000, 15200, 17200, 31200), lerp(m, 7000, 15200, 20100, 33900), lerp(m, 7000, 15200, 21700, 32500)];
  }
  /** Metros recorridos sobre la Luna, en los ejes de la plataforma al empezar: a la izquierda y hacia delante. */
  place(r = this.r) { const s = tmv(rotateBasis([[1, 0, 0], [0, 1, 0], [0, 0, 1]], mulS(this.omega, -this.t)), r), l = len(r); return [this.moonRadius * Math.asin(s[1] / l), this.moonRadius * Math.atan2(s[2], s[0])]; }
  /** Altura del terreno bajo un punto, sobre la cota del lugar de alunizaje. */
  relief(r = this.r) {
    if (!this.terrain) return 0; if (r === this.lastR) return this.lastH; const [x, y] = this.place(r), h = this.terrain.height(x - this.land[0], y - this.land[1]);
    if (r === this.r) { this.lastR = r; this.lastH = h; } return h;
  }
  altitude() { return len(this.r) - this.moonRadius - PAD - this.relief(); }
  groundVelocity() { return sub(this.v, cross(this.omega, this.r)); }

  /** Actuadores que el AGC mueve por contadores de salida. */
  drains() {
    const a = this.agc, e = a.erasable, c14 = a.io[0o14];
    if (c14 & 0o10) {
      const n = util.agc2cpu(e[REG.THRUST]); e[REG.THRUST] = 0; a.io[0o14] &= ~0o10;
      if (this.armed && !this.staged) this.auto = Math.max(0, Math.min(12, this.auto + 0.0035 * n));
    }
    if (c14 & 0o4) {
      const n = e[REG.ALTM]; a.io[0o14] &= ~0o4;
      if (c14 & 2) this.tape.rate = n; else this.tape.alt = n;
    }
  }

  radarFrame() {
    const al = -6 * RAD, be = -this.antenna * RAD, { cos, sin } = Math;
    return [[cos(be), sin(al) * sin(be), -sin(be) * cos(al)], [0, cos(al), sin(al)], [sin(be), -sin(al) * cos(be), cos(be) * cos(al)]];
  }
  stepRadar(dt) {
    const a = this.agc;
    if (a.io[0o12] & 0o10000) this.antenna = Math.max(0, this.antenna - 2.4 * dt);
    const f = this.radarFrame();
    const beam = tmv(f, [-Math.cos(20.38 * RAD), 0, -Math.sin(20.38 * RAD)]);
    const up = unit(this.r), dir = tmv(this.body, beam);
    const c = this.fail.radar ? 0 : -dot(up, dir), alt = this.altitude();
    let far = c > 0.05 ? alt / c : 3e5;
    if (this.terrain && c > 0.05 && alt < 20000 && !this.landed) for (let i = 0; i < 4; i++) { const p = add(this.r, mulS(dir, far)); far += (len(p) - this.moonRadius - this.relief(p)) / c * 0.8; } // dónde toca el haz el terreno
    const range = far / FT;
    const good = !this.staged && range > 10 && range < 50000;
    const vel = mulS(mv(f, mv(this.body, this.groundVelocity())), 1 / FT);
    this.radar = { range, vel, good };
    let on = 0;
    if (good) on |= 0o220;                              // datos de altitud y velocidad válidos
    if (this.antenna === 24) on |= 0o40; else if (this.antenna === 0) on |= 0o100;
    if (good && range < 2500) on |= 0o400;
    a.setInput(0o33, 0o760, ~on & 0o760);
  }
  radarWord(sel) {
    const { range, vel } = this.radar;
    switch (sel) {
      case 4: return Math.trunc(12288 - vel[0] / 0.643966);
      case 5: return Math.trunc(12288 + vel[1] / 1.211975);
      case 6: return Math.trunc(12288 + vel[2] / 0.866807);
      case 7: return Math.min(32767, Math.trunc(range / (range >= 2500 ? 5.395 : 1.079)));
      default: return 0;
    }
  }

  /** Condiciones de las misiones hipotéticas: se cumplen cuando la nave baja de cierta altura o cada cierto tiempo. */
  hypotheses() {
    const w = this.what; if (!w || this.landed) return;
    if (w.below && !w.done && this.altitude() < w.below) { w.done = true; if (w.fail.agc) this.killAGC(); else Object.assign(this.fail, w.fail); this.news = w.news; }
    if (w.glitch && this.t > (w.next ?? 12) && this.altitude() > 25) { w.next = this.t + w.glitch; this.powerGlitch(); }
  }

  /** Paso de física. */
  step(dt) {
    const a = this.agc, m = this.mass;
    this.flushJets();
    this.hypotheses();
    if (!this.fail.agc) this.drains();
    const byAGS = this.guid === 'ags' && !!this.ags;
    if (byAGS || this.fail.agc) { const J = byAGS ? this.ags.atca(this, dt) : null; for (let i = 0; i < 16; i++) this.jetOn[i] = J ? J[i] * dt * MCT_PER_SECOND : 0; }
    // Motor principal
    const c11 = a.io[0o11];
    const cmd = byAGS ? this.ags.on && (this.ags.engine || this.ags.start) : (c11 & 0o10000) && !(c11 & 0o20000);   // sin AGC, los relés se quedan como estaban
    this.engineOn = !!cmd && this.armed && !this.stopped && (this.staged ? m.ascProp > 0 : m.descProp > 0);
    let target = 0;
    if (this.engineOn) target = this.staged ? APS : Math.min(DPS_FTP, DPS_MAX * Math.min(1, 0.1 + this.manualThrottle + this.auto * 0.075));
    target *= this.fail.power;
    if (this.fail.engine && !this.staged) target = 0;       // la avería es del motor de descenso
    if (!this.armed) this.auto = 0;
    const slew = (this.staged ? 60000 : 40102) * dt;
    // El mando corre a 3.200 pulsos por segundo y el empuje lo sigue con un retardo de 0,075 s. Sin ese retardo, P66 oscila: el Luminary lo compensa
    if (this.staged) this.thrust += Math.max(-slew * 3, Math.min(slew, target - this.thrust));
    else { this.valve = Math.max(this.valve - slew * (target ? 1 : 3), Math.min(this.valve + slew, target)); this.thrust += (this.valve - this.thrust) * (1 - Math.exp(-dt / 0.075)); }
    if (this.thrust < (this.staged || target ? 1 : 60)) this.thrust = 0;
    if (this.staged) m.ascProp = Math.max(0, m.ascProp - this.thrust / (309 * G0) * dt);
    else m.descProp = Math.max(0, m.descProp - this.thrust / ((this.thrust > 28000 ? 303.5 : 299) * G0) * dt);
    // Cardanes del motor de descenso: 0,2 grados por segundo
    const c12 = a.io[0o12], gr = 0.2 * RAD * dt, lim = 6 * RAD;
    if (!this.staged && (this.armed || this.docked)) {
      const [ty, tz] = byAGS ? this.ags.trim : [0, 0], pitch = byAGS ? Math.sign(Math.trunc(ty * 4)) : this.fail.agc ? 0 : ((c12 >> 8) & 1) - ((c12 >> 9) & 1), roll = byAGS ? Math.sign(Math.trunc(tz * 4)) : this.fail.agc ? 0 : ((c12 >> 10) & 1) - ((c12 >> 11) & 1);
      this.gimbal[1] = Math.max(-lim, Math.min(lim, this.gimbal[1] + pitch * gr));
      this.gimbal[0] = Math.max(-lim, Math.min(lim, this.gimbal[0] - roll * gr));
    }
    if (this.fail.leak && !this.staged) m.descProp = Math.max(0, m.descProp - this.fail.leak * dt);
    const mass = this.totalMass;
    const own = mass - this.docked, cg0 = this.staged ? 6.2 : lerp(own, 7000, 15200, 5.41, 4.75), cgx = (cg0 * own + CSM_X * this.docked) / mass;     // estación del centro de masas, metros
    const fy = this.staged ? 0 : this.gimbal[0], fz = this.staged ? 0 : this.gimbal[1];
    let F = [this.thrust, this.thrust * fy, this.thrust * fz];
    const L = cgx - 3.91;
    let T = this.staged ? [0, 0, 0] : [0, L * F[2], -L * F[1]];
    // RCS: fracción del paso que cada propulsor ha estado abierto
    const cyc = dt * MCT_PER_SECOND;
    let used = 0;
    for (let i = 0; i < 16; i++) {
      const k = m.rcs > 0 ? (i === this.fail.jet ? 1 : Math.min(1, this.jetOn[i] / cyc)) : 0;
      this.jetLevel[i] = k; this.jetOn[i] = 0;
      if (!k) continue;
      this.fired |= 1 << i;
      const j = JETS[i], f = mulS(j.f, RCS_THRUST * k);
      F = add(F, f);
      T = add(T, cross([6.45 - cgx, j.pos[1], j.pos[2]], f));
      used += k;
    }
    m.rcs = Math.max(0, m.rcs - used * RCS_FLOW * dt);

    const up = unit(this.r), g = this.fail.gravity * MU_MOON / dot(this.r, this.r);
    let acc = mulS(tmv(this.body, F), 1 / mass);       // aceleración específica, inercial
    let spin = null;
    if (this.landed) {
      if (this.staged && dot(acc, up) > g) { this.landed = false; this.liftoff = this.t; }
      else {
        this.v = cross(this.omega, this.r); this.r = add(this.r, mulS(this.v, dt));
        this.body = orthonormalize(rotateBasis(this.body, mulS(mv(this.body, this.omega), dt)));
        if (this.settle) { const q = this.settle, k = Math.min(q.left, 0.35 * dt); q.left -= k; this.body = rotateBasis(this.body, mulS(mv(this.body, q.axis), k)); if (q.left <= 0) this.settle = null; }
        this.w = [0, 0, 0]; acc = mulS(up, g); spin = mv(this.body, this.omega);
      }
    }
    if (!this.landed) {
      const I = this.inertia(mass), h = [I[0] * this.w[0], I[1] * this.w[1], I[2] * this.w[2]];
      const net = sub(T, cross(this.w, h));
      this.w = [0, 1, 2].map((i) => this.w[i] + net[i] / I[i] * dt);
      this.body = rotateBasis(this.body, mulS(this.w, dt));
      if ((this.cyc++ & 63) === 0) this.body = orthonormalize(this.body);
      const a0 = add(acc, mulS(up, -g));
      const r1 = add(this.r, add(mulS(this.v, dt), mulS(a0, dt * dt / 2)));
      const a1 = add(acc, mulS(r1, -this.fail.gravity * MU_MOON / len(r1) ** 3));
      this.v = add(this.v, mulS(add(a0, a1), dt / 2)); this.r = r1;
      const alt = this.altitude();
      if (alt < 1.7 && !this.staged) this.contact = true;
      if (alt <= 0 && !(this.liftoff && this.t < this.liftoff + 5)) this.touch(up);
    }
    this.accel = acc; if (this.gain) this.gain = add(this.gain, mulS(mv(this.body, acc), dt));
    this.stepRadar(dt);
    if (this.csm) { const o = this.csm, k = -MU_MOON / len(o.r) ** 3; o.v = add(o.v, mulS(o.r, k * dt)); o.r = add(o.r, mulS(o.v, dt)); if (this.mate || (this.cyc & 15) === 0) this.meet(); }
    this.rr.step(this, dt);
    // Fallo del 20 de julio: el radar de encuentro pide 6.400 incrementos por segundo a cada uno de sus dos
    // contadores CDU. Son ciclos que la CPU pierde: un 15 %. Se aplica desde el encendido del motor.
    if (this.engineOn) this.ignited = true;
    if (this.docked) { const b = (this.burn ??= { dv: 0 }); if (this.thrust > 0) { b.on ??= this.t; b.dv += this.thrust / mass * dt; b.off = null; } else if (b.on != null && b.off == null) { b.off = this.t; this.manualThrottle = 0; } }
    a.steal = this.fail.agc ? 0 : this.rrSteal && this.ignited && !this.landed ? 12800 / MCT_PER_SECOND : 0;
    if (this.gmblT && this.t > this.gmblT) { a.setInput(0o32, 0o400, 0o400); this.gmblT = 0; }
    if (this.nudgeT && this.t > this.nudgeT) { a.setInput(0o31, 0o40063, 0o40063); this.nudgeT = 0; }
    if (this.rodUntil && this.t > this.rodUntil) { a.writeIO(0o16, 0); this.rodUntil = 0; }
    if (this.proUntil && this.t > this.proUntil) { a.pro(false); this.proUntil = 0; }
    if (this.fail.drift) this.imu.platform = rotateBasis(this.imu.platform, [0, this.fail.drift * RAD / 60 * dt, 0]);
    if (this.ags) this.ags.step(this, spin || this.w, mv(this.body, acc), dt);
    this.imu.fault = this.fail.cdu; if (!this.fail.agc) this.imu.step(this.body, acc, dt);
    this.t += dt;
  }

  touch(up) {
    const gv = this.groundVelocity(), vs = dot(gv, up), hs = len(sub(gv, mulS(up, vs)));
    const tilt = Math.acos(Math.min(1, dot(this.body[0], up))) / RAD;
    // Límites del tren: 3 m/s en vertical y 1,2 en horizontal. Bastante más allá, la nave no sobrevive.
    const q = this.soil(up), ok = !this.staged && vs > -3.05 && hs < 1.22 && tilt < 12 && (!q || q.ok);
    const lethal = this.staged || vs < -7 || hs > 5 || tilt > 35 || !!q && q.slope > 24;
    this.touchdown = { t: this.t, vs, hs, tilt, prop: this.mass.descProp, ok, grade: ok ? 'ok' : lethal ? 'destroyed' : 'damaged' }; if (q) Object.assign(this.touchdown, { why: q.why, slope: q.slope, rock: q.rock });
    this.damaged = !ok; this.destroyed = lethal; this.impactV = this.groundVelocity();
    if (lethal) { this.v = cross(this.omega, this.r); this.thrust = 0; this.jetLevel.fill(0); this.radar.good = false; }
    this.landed = true; this.r = mulS(up, this.moonRadius + PAD + this.relief()); this.w = [0, 0, 0];
  }
  /** Hacia dónde mira la nave sobre el suelo, en los ejes de place(). */
  heading() { const u = unit(this.r), a = mulS(unit(cross([0, 1, 0], u)), -1), n = cross(a, u); return { n, a, yaw: Math.atan2(dot(this.body[2], n), dot(this.body[2], a)) }; }
  /** Lo que hay bajo las patas al tocar. Si es una cuesta, la nave se asienta inclinada. */
  soil(up) {
    if (!this.ground || this.smooth || this.staged || !this.land) return null; const [y, z] = this.place(), { n, a, yaw } = this.heading(), q = this.ground.site(y, z, yaw), g = this.ground, s = 4.6;
    const dy = (g.height(y + s, z) - g.height(y - s, z)) / (2 * s), dz = (g.height(y, z + s) - g.height(y, z - s)) / (2 * s), N = unit(sub(up, add(mulS(n, dy), mulS(a, dz)))), ax = cross(up, N); if (len(ax) > 0.02) this.settle = { axis: unit(ax), left: Math.asin(Math.min(1, len(ax))) }; return q;
  }
  /** Separa la etapa de descenso: solo queda el motor de ascenso. */
  stage() { this.staged = true; this.thrust = 0; this.setSwitches(); }

  /** De cerca, el módulo de mando se ve: apunta su morro hacia el Eagle. */
  meet() { const o = this.csm, d = sub(o.r, this.r); if (len(d) > 12000) { this.mate = null; return; } const z = unit(d), y = unit(cross(z, unit(this.r))), x = cross(y, z); this.mate = { r: o.r, v: o.v, body: [mulS(z, -1), y, x] }; }
  /** Salto de una espera en órbita: las dos naves recorren su órbita y el reloj del ordenador se adelanta lo mismo. El programa no corre mientras tanto. */
  hop(T) {
    T = Math.round(T * 100) / 100; const e = this.agc.erasable, n = e[0o24] * 16384 + e[0o25] + Math.round(T * 100); e[0o24] = Math.floor(n / 16384) & 0o37777; e[0o25] = n % 16384;
    Object.assign(this, coast(this, T)); if (this.csm) this.csm = coast(this.csm, T); this.t += T; this.leap -= T; if (this.leap < 0.02) { this.leap = 0; } this.jetLevel.fill(0); this.w = [0, 0, 0]; this.fired = 0;
  }
  /** Avanza el conjunto AGC + nave dt segundos, en pasos de 10 ms. */
  advance(seconds) {
    if (this.pilot) { if (!this.dark && seconds < 0.2) { this.frac = (this.frac || 0) + seconds * MCT_PER_SECOND; const n = Math.floor(this.frac); this.frac -= n; this.agc.run(n); } this.pilot.step(seconds, this); this.t += seconds; return; }
    if (this.leap > 0) { this.hop(Math.min(this.leap, Math.max(1, this.leap0 / 80))); return; }
    this.acc += seconds;
    const h = 0.01;
    while (this.acc >= h) {
      this.acc -= h;
      if (this.destroyed) { this.t += h; continue; }   // sin corriente no hay ordenador
      this.frac = (this.frac || 0) + h * MCT_PER_SECOND;
      const n = Math.floor(this.frac); this.frac -= n;
      if (!this.fail.agc) this.agc.run(n);
      this.step(h);
    }
  }
  save() {
    const o = { agc: this.agc.save(), imu: { platform: this.imu.platform, rem: this.imu.rem, angles: this.imu.angles, bias: this.imu.bias, scale: this.imu.scale } };
    for (const k of ['t', 'r', 'v', 'body', 'w', 'moonRadius', 'mass', 'staged', 'landed', 'contact', 'touchdown', 'gimbal', 'auto', 'thrust', 'manualThrottle',
      'antenna', 'mode', 'armed', 'jetMask', 'jetSince', 'tape', 'rrSteal', 'frac', 'stopped', 'scenario', 'orbit', 'ignited', 'what', 'noV57', 'fail', 'abort', 'destroyed', 'damaged', 'liftoff', 'sep', 'sepState', 'impactV', 'proUntil', 'rodUntil', 'omega', 'flight', 'land', 'docked', 'met0', 'burn', 'valve', 'guid', 'dark', 'clock0', 'solo', 'rdv', 'leap', 'leap0', 'gain', 'end', 'smooth', 'pits', 'settle', 'alone', 'tecla', 'crisis']) o[k] = this[k];
    o.csm = this.csm; o.rr = { ...this.rr }; o.thc = this.thc;
    if (this.ags) o.ags = this.ags.save();
    return JSON.parse(JSON.stringify(o));
  }
  /** rom: programa del AGS, si la instantánea lo lleva encendido. */
  static restore(agc, s, rom) {
    s = JSON.parse(JSON.stringify(s));
    const lm = new LunarModule(agc, { ...s, pipaBias: s.imu.bias, pipaScale: s.imu.scale });
    const { agc: cpu, imu, ags, rr, ...rest } = s; if (rr) Object.assign(lm.rr, rr);
    Object.assign(lm, rest); if (rest.valve === undefined) lm.valve = lm.thrust; Object.assign(lm.imu, imu);
    agc.load(cpu);
    if (ags && rom) lm.ags = new AGS(rom, ags.fp).load(ags);
    agc.setInput(0o30, 0o20, 0);   // mando de gases en automático: sin esta señal, P66 no hace caso al interruptor ROD
    return lm;
  }
}
