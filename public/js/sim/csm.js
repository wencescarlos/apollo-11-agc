import { MCT_PER_SECOND, REG } from '../agc/cpu.js';
import { IMU } from './imu.js';
import { Optics } from './optics.js';
import { refsmmat } from './uplink.js';
import { MU_MOON } from './lm.js';
import { add, sub, mulS, dot, cross, len, unit, mv, tmv, rotateBasis, orthonormalize } from './math.js';

const RCS = 445, ARM = 2.1, FLOW = RCS / (280 * 9.80665);
const p = [0, RCS * ARM, 0], y = [0, 0, RCS * ARM], r = [RCS * ARM, 0, 0];
const neg = (v) => mulS(v, -1);
const X = [RCS, 0, 0], Y = [0, RCS, 0], Z = [0, 0, RCS];
// Par y fuerza de cada propulsor, según las tablas PYTABLE y RTABLE de JET_SELECTION_LOGIC.agc:
// canal 5, cabeceo (bits 1 a 4) y guiñada (5 a 8); canal 6, alabeo.
const JETS = [
  ['P+', p, X], ['P-', neg(p), neg(X)], ['P+', p, neg(X)], ['P-', neg(p), X],
  ['G+', y, X], ['G-', neg(y), neg(X)], ['G+', y, neg(X)], ['G-', neg(y), X],
  ['A+', r, Z], ['A-', neg(r), neg(Z)], ['A+', r, neg(Z)], ['A-', neg(r), Z],
  ['A+', r, Y], ['A-', neg(r), neg(Y)], ['A+', r, neg(Y)], ['A-', neg(r), Y],
];
export const SM_JETS = JETS;
export const moonPull = (r, k = 1) => mulS(r, -MU_MOON * k / len(r) ** 3);
export const CSM_JETS = JETS.map((j) => j[0]);

/** Módulo de mando y servicio: órbita y actitud con los propulsores del módulo de servicio. */
export class CommandModule {
  constructor(agc, init) {
    Object.assign(this, { agc, scenario: init.scenario, bench: !!init.bench, t: 0, acc: 0, r: init.r, v: init.v, body: init.body, w: init.w || [0, 0, 0],
      moonRadius: init.moonRadius || 1737400, rcs: init.rcs ?? 500, dry: init.dry ?? 16200, accel: [0, 0, 0], thrust: 0, landed: false, mode: init.mode || 'auto' });
    this.imu = new IMU(agc, { pipa: init.pipa ?? 0.0585, bias: init.pipaBias, scale: init.pipaScale });
    this.fired = 0;
    this.stuck = -1; this.shut = 0; this.jetMask = 0; this.jetSince = 0; this.jetOn = new Float64Array(16); this.jetLevel = new Float64Array(16);
    this.rhc = [0, 0, 0]; this.optics = new Optics(agc); agc.onOptics = (axis, v) => this.optics.drive(axis, v);
    agc.onChannel = (c, v) => this.channel(c, v);
    agc.onRadar = () => 0;
  }
  /** Ejes de referencia de las estrellas en los de la simulación: los de la plataforma cuando se creó el escenario. */
  get ref() { return (this.refT ??= refsmmat(this.agc, this.flight > 13 ? 987 : 989)); }
  channel(ch, v) {
    if (ch === 5 || ch === 6) {
      this.flush();
      this.jetMask = ch === 5 ? (this.jetMask & 0xff00) | (v & 0xff) : (this.jetMask & 0xff) | ((v & 0xff) << 8);
    } else this.imu.channel(ch, v);
    if (this.onTelemetry && (ch === 0o34 || ch === 0o35)) this.onTelemetry(ch, v);
  }
  flush() {
    const d = this.agc.cycle - this.jetSince;
    if (d > 0) for (let i = 0; i < 16; i++) if (this.jetMask & (1 << i)) this.jetOn[i] += d;
    this.jetSince = this.agc.cycle;
  }
  /** Mando manual: contactos de la palanca, canal 31 bits 1 a 6. */
  setRHC(pt, yw, rl) {
    this.rhc = [pt, yw, rl];
    const b = (pt > 0 ? 1 : 0) | (pt < 0 ? 2 : 0) | (yw > 0 ? 4 : 0) | (yw < 0 ? 8 : 0) | (rl > 0 ? 16 : 0) | (rl < 0 ? 32 : 0);
    this.agc.setInput(0o31, 0o77, ~b & 0o77);
  }
  setMode(m) {
    this.mode = m;
    this.agc.setInput(0o31, 0o30000, m === 'hold' ? 0o20000 : m === 'free' ? 0o10000 : 0o30000);
  }
  get totalMass() { return this.dry + this.rcs; }
  altitude() { return this.bench ? 0 : len(this.r) - this.moonRadius; }
  groundVelocity() { return this.v; }
  step(dt) {
    this.flush(); this.optics.tick(dt);
    const a = this.agc;
    if (this.bench) this.accel = mulS(this.gravity || [9.80665, 0, 0], 1);
    else {
      const cyc = dt * MCT_PER_SECOND;
      let F = [0, 0, 0], T = [0, 0, 0], used = 0;
      for (let i = 0; i < 16; i++) {
        const k = !(this.rcs > 0) || this.shut & 1 << i ? 0 : i === this.stuck ? 1 : Math.min(1, this.jetOn[i] / cyc);   // shut: propulsores apagados con su interruptor; stuck: el que se ha quedado abierto
        this.jetLevel[i] = k; this.jetOn[i] = 0;
        if (k) { this.fired |= 1 << i; T = add(T, mulS(JETS[i][1], k)); F = add(F, mulS(JETS[i][2], k)); used += k; }
      }
      this.rcs = Math.max(0, this.rcs - used * FLOW * dt);
      const I = [27000, 77000, 85000], h = I.map((v, i) => v * this.w[i]), n = sub(T, cross(this.w, h));
      this.w = this.w.map((v, i) => v + n[i] / I[i] * dt);
      this.body = orthonormalize(rotateBasis(this.body, mulS(this.w, dt)));
      const acc = mulS(tmv(this.body, F), 1 / this.totalMass);
      const g = (q) => mulS(q, -MU_MOON / len(q) ** 3);
      const a0 = add(acc, g(this.r)), r1 = add(this.r, add(mulS(this.v, dt), mulS(a0, dt * dt / 2)));
      this.v = add(this.v, mulS(add(a0, add(acc, g(r1))), dt / 2)); this.r = r1;
      this.accel = acc;
    }
    if (this.proUntil && this.t > this.proUntil) { a.pro(false); this.proUntil = 0; }
    this.imu.step(this.body, this.accel, dt);
    this.t += dt;
  }
  advance(s) {
    this.acc += s;
    const h = 0.01;
    while (this.acc >= h) {
      this.acc -= h;
      this.frac = (this.frac || 0) + h * MCT_PER_SECOND;
      const n = Math.floor(this.frac); this.frac -= n;
      if (!this.fail?.agc) this.agc.run(n); this.step(h);
    }
  }
  save() {
    const o = { kind: 'csm', agc: this.agc.save(), imu: { platform: this.imu.platform, rem: this.imu.rem, angles: this.imu.angles, bias: this.imu.bias, scale: this.imu.scale, pipa: this.imu.pipa } };
    for (const k of ['scenario', 'bench', 't', 'r', 'v', 'body', 'w', 'moonRadius', 'rcs', 'dry', 'mode', 'jetMask', 'jetSince', 'frac', 'refT', 'optMode', 'stuck', 'shut', 'crisis', 'flight']) o[k] = this[k]; o.optMode = this.optics.mode;
    return JSON.parse(JSON.stringify(o));
  }
  static restore(agc, s) {
    s = JSON.parse(JSON.stringify(s));
    const c = new CommandModule(agc, { ...s, pipaBias: s.imu.bias, pipaScale: s.imu.scale, pipa: s.imu.pipa });
    const { agc: cpu, imu, kind, ...rest } = s;
    Object.assign(c, rest); Object.assign(c.imu, imu); agc.load(cpu); c.optics.mode = s.optMode || 'zero'; if (!s.bench) c.ref;
    return c;
  }
}
