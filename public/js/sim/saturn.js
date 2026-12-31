import { LVDC, K } from './lvdc.js';
import { MU_EARTH, OMEGA_EARTH, G0, density, pressure, sound, altitude } from './earth.js';
import { RAD, add, sub, mulS, dot, cross, len, unit, mv, tmv, mm, transpose, rotateBasis, gimbalAngles } from './math.js';
/*
 * Saturn V: etapas y motores, plataforma ST-124, piloto analógico (FCC) y detección de emergencias (EDS),
 * todo a las órdenes del LVDC a través del selector. Ganancias del FCC, según NASSP.
 */
const { min, max, abs, sin, cos, hypot, exp, PI } = Math, clamp = (x, m) => max(-m, min(m, x));
export const MASS = { s1dry: 133602, s1: 2146040, ring: 3982, s2dry: 39869, s2: 443500, s4dry: 13439 + 1800, s4: 107428, cm: 5470, sm: 4267, sps: 18508, lm: 15095 };
// Empujes y consumos coherentes con las constantes de velocidad de escape cargadas en el LVDC
const F1 = 7890000, F1_ISP = 2979.4, J2 = { hi: [1221.1489 * 4175.4524 / 5, 1221.1489 / 5], lo: [950.4154 * 4248.2287 / 4, 950.4154 / 4], first: [900000, 900000 / 4201.34], second: [215.2241 * 4184.41823, 215.2241] };
const BIT = { TLI_INHIBIT: 0 };
/** Ejes de la plataforma del LVDC en inerciales: vertical de la rampa, normal y sentido del lanzamiento, en el instante t. */
export function platformAt(pole, prime, t, lat, lon, az) {
  const th = lon * RAD + OMEGA_EARTH * t, e = cross(pole, prime), eq = add(mulS(prime, cos(th)), mulS(e, sin(th))), up = add(mulS(eq, cos(lat * RAD)), mulS(pole, sin(lat * RAD))), E = unit(cross(pole, up)), N = cross(up, E);
  return [up, sub(mulS(E, cos(az)), mulS(N, sin(az))), add(mulS(E, sin(az)), mulS(N, cos(az)))];
}
const KEEP = ['plat', 'dv', 'cagedAt', 'sic', 'sii', 's4', 'fcc', 'sp', 'burn', 'gimb', 'aps', 'err', 'out', 'log', 'cant', 'auto', 'grr', 'sw', 'ullage', 'vent', 'injDelay', 'cmcGuid', 'drift', 'lvfail', 'needle', 'enabled', 'apsProp', 'sepSense', 'regs', 'lvdcOff'];
export class SaturnV {
  constructor(craft, image, saved) {
    this.c = craft; Object.defineProperty(this, 'c', { enumerable: false });
    Object.assign(this, { plat: null, dv: [0, 0, 0], sic: { on: [0, 0, 0, 0, 0], fail: [0, 0, 0, 0, 0], ecOut: 0, dep: false, depEnable: false }, sii: { on: [0, 0, 0, 0, 0], fail: [0, 0, 0, 0, 0], start: null, lo: false, dep: false, depEnable: false, startReset: true }, s4: { on: false, cmd: null, cut: true, burns: 0, fail: false, outA: false, outB: false, k: 0, second: false },
      fcc: [0, 0, 0], sp: 0, burn: 'S1', gimb: [0, 0], roll: 0, aps: [0, 0, 0], err: [0, 0, 0], out: [], log: [], cant: false, auto: { eng: false, rate: false }, grr: false, sw: 0, ullage: 0, vent: 0, injDelay: false, cmcGuid: false, drift: [0, 0, 0], lvfail: false, needle: [0, 0, 0], enabled: false, apsProp: 287, sepSense: false, regs: {} });
    this.lvdc = new LVDC(this, image); if (saved) { for (const k of KEEP) if (saved[k] !== undefined) this[k] = saved[k]; if (saved.lvdc) this.lvdc.load(saved.lvdc, image.fsp); }
    Object.defineProperty(this, 'image', { value: image, enumerable: false });
  }
  save() { const o = { lvdc: this.lvdc.save() }; for (const k of KEEP) o[k] = this[k]; return JSON.parse(JSON.stringify(o)); }

  // ---- LVDA: lo que el ordenador puede leer y mandar ------------------------------------------------
  GetStage() { return 10; } SetStage() {} ZeroLVIMUCDUs() {} ReleaseLVIMUCDUs() {} ReleaseLVIMU() {} DriveLVIMUGimbals() {}
  GetGuidanceReferenceRelease() { return this.grr; }
  /** Suelta la plataforma, orientada según el azimut que acaba de calcular el LVDC para esta hora de lanzamiento. */
  GetTheodoliteAlignment(az) { const c = this.c, [la, lo] = c.geo(); this.plat = platformAt(c.pole, c.prime, c.t, c.veh ? la : 28.6082888, lo, az); this.dv = [0, 0, 0]; return this.GetLVIMUAttitude(); }
  lvBody() { const b = this.c.body; return [b[0], mulS(b[1], -1), mulS(b[2], -1)]; }
  GetLVIMUAttitude() { const g = gimbalAngles(mm(this.lvBody(), transpose(this.plat))); return [g.outer, g.inner, g.middle].map((x) => (x < 0 ? x + 2 * PI : x)); }
  ZeroLVIMUPIPACounters() { this.dv = [0, 0, 0]; }
  GetLVIMUPIPARegisters() { return this.dv.slice(); }
  GetLVIMUFailure() { return this.lvfail; }
  GetLiftoff() { return !this.c.fixed; }
  GetSICInboardEngineCutoff() { return this.sic.fail[4] > 0; } GetSIOutboardEngineOut() { return this.sic.fail.slice(0, 4).some(Boolean); }
  GetSIPropellantDepletionEngineCutoff() { return this.sic.dep; } GetSIIPropellantDepletionEngineCutoff() { return this.sii.dep; }
  GetSIIInboardEngineOut() { return this.sii.fail[4] > 0; } GetSIIOutboardEngineOut() { return this.sii.fail.slice(0, 4).some(Boolean); }
  GetSIIEnginesOut() { return this.sii.start !== null && !this.sii.on.some(Boolean); }
  GetSIVBEngineOutA() { return this.s4.outA && this.s4.k < 0.65; } GetSIVBEngineOutB() { return this.s4.outB && this.s4.k < 0.65; }
  GetSIVBO2H2BurnerMalfunction() { return false; }
  /** Señales de la nave de mando: el AGC puede pedir encendido, corte o el gobierno del cohete por el canal 12. */
  GetCMCSIVBTakeover() { return this.cmcGuid && !!(this.c.agc.io[0o12] & 0o400); }
  GetCMCSIVBCutoff() { return this.cmcGuid && !!(this.c.agc.io[0o12] & 0o20000); }
  GetCMCSIVBIgnitionSequenceStart() { return this.cmcGuid && !!(this.c.agc.io[0o12] & 0o10000); }
  GetSCControlPoweredFlight() { return this.lvdc.ModeCode26[K.MC26_Guidance_Reference_Failure] && this.cmcGuid; }
  SCInitiationOfSIISIVBSeparation() { return this.sepCmd > this.c.t; }
  SIVBInjectionDelay() { return this.injDelay; }
  SpacecraftSeparationIndication() { return this.sepSense; }
  SetOutputRegisterBit(i, on) { this.regs[i] = on; if (i === 0 && on) this.c.news.push(['Luz LV GUID: la plataforma del Saturn ha fallado', true]); }
  SetFCCAttitudeError(e) { this.err = [...e]; }
  TLIBegun() {} TLIEnded() {}
  /** Una orden del selector: etapa (0 IU, 1 S-IC, 2 S-II, 3 S-IVB) y canal. */
  SwitchSelector(st, ch) {
    const c = this.c, T = this.lvdc.LVDC_TB_ETime; this.log.push([this.lvdc.timebase, +T.toFixed(1), st, ch, c.met]); if (this.log.length > 40) this.log.shift();
    if (st === 0) switch (ch) {
      case 26: this.sp = 1; break; case 21: this.sp = 2; break; case 22: this.sp = 3; break; case 4: this.sp = 4; break; case 44: this.sp = 5; break; case 5: this.sp = 6; break; case 7: this.sp = 7; break;
      case 83: this.cant = true; break; case 33: this.cant = false; this.burn = 'S2'; break;
      case 31: this.burn = 'S4'; break; case 12: this.burn = 'coast'; break;
      case 38: this.edsCut = true; break; case 35: this.auto.eng = false; break; case 15: case 2: this.auto.rate = false; break; case 16: this.auto.eng = this.auto.rate = false; break;
      case 9: this.s4.outA = true; break; case 11: this.s4.outB = true; break; case 18: this.s4.outA = false; break; case 53: this.s4.outB = false; break;
      case 68: this.enabled = true; break; case 69: this.enabled = false; break;
      case 80: c.mark('sivbalert', 'Luz S-IVB: el LVDC prepara el reencendido'); break;
    } else if (st === 1) switch (ch) {
      case 0: this.auto.eng = this.auto.rate = true; break;
      case 8: case 16: if (this.sic.on[4]) { this.sic.on[4] = 0; this.sic.ecOut = c.met; c.mark('ceco1', 'El LVDC apaga el motor central de la primera etapa'); } break;
      case 9: case 14: this.sic.depEnable = true; break;
      case 15: case 19: if (c.stack === 'S1') { c.drop('S1'); c.stack = 'S2'; this.w0(); c.mark('sep1', 'Primera etapa separada'); } break;
    } else if (st === 2) switch (ch) {
      case 24: this.ullage = c.t + 4; break;
      case 33: this.sii.start = c.t; this.sii.on = this.sii.fail.map((f) => (f ? 0 : 1)); c.mark('ign2', 'Segunda etapa encendida'); break;
      case 15: if (this.sii.on[4]) { this.sii.on[4] = 0; c.mark('ceco2', 'El LVDC apaga el motor central de la segunda etapa'); } break;
      case 56: this.sii.lo = true; break; case 58: this.sii.hiOff = true; break;
      case 42: case 3: this.sii.depEnable = true; break;
      case 18: this.sii.on = [0, 0, 0, 0, 0]; break;
      case 23: if (c.inter) { c.inter = 0; c.drop('ring'); c.mark('ring', 'Anillo entre etapas soltado, 30 segundos después'); } break;
      case 5: if (c.stack === 'S2') { c.drop('S2'); c.stack = 'S4'; c.mark('sep2', 'Segunda etapa separada'); } break;
    } else switch (ch) {
      case 56: this.ullage = c.t + 3.9; break;
      case 42: this.s4u1 = true; break; case 43: this.s4u1 = false; break; case 101: this.s4u2 = true; break; case 102: this.s4u2 = false; break;
      case 9: if (!this.s4.fail) { this.s4.cmd = c.t; this.s4.cut = false; } break;
      case 32: this.s4.second = true; break; case 69: this.s4.burns = 1; break;
      case 12: if (this.s4.on || this.s4.cmd !== null) this.cut4(); break;
      case 26: c.mark('burner', 'Quemador de hidrógeno y oxígeno: vuelve a presurizar los tanques'); break;
      case 17: this.s4.puv = true; break; case 18: this.s4.puv = false; break;
      case 107: case 111: this.ventOn = true; break;
    }
  }
  w0() { this.gimb = [0, 0]; this.roll = 0; }
  cut4() { const c = this.c; if (!this.s4.on && this.s4.cmd === null) return; this.s4.on = false; this.s4.cmd = null; this.s4.cut = true; if (c.phase === 'launch' && !this.s4.second) { if (c.mark('seco', 'Motor apagado. En órbita terrestre')) c.ended = c.met; } else if (c.mark('cut', 'Motor apagado. Camino de la Luna')) c.ended = c.met; }

  // ---- Física --------------------------------------------------------------------------------------
  /** Masa, centro de masas (en metros desde la base) e inercia, según lo que queda en cada tanque. */
  inertia() {
    const c = this.c, P = []; const tank = (m, full, a, b) => m > 0 && P.push([m, a + (b - a) * m / full / 2, (b - a) * m / full]);
    const M = c.M; if (c.stack === 'S1') { P.push([M.s1dry, 15, 42]); tank(c.s1 * 0.299, M.s1 * 0.299, 6, 17); tank(c.s1 * 0.701, M.s1 * 0.701, 19, 37); }
    if (c.stack === 'S1' || c.stack === 'S2') { P.push([M.s2dry + c.inter, 57, 25]); tank(c.s2 * 0.84, M.s2 * 0.84, 48.5, 54); tank(c.s2 * 0.16, M.s2 * 0.16, 54, 70.5); }
    P.push([M.s4dry, 82, 14]); tank(c.s4 * 0.83, M.s4 * 0.83, 76, 80); tank(c.s4 * 0.17, M.s4 * 0.17, 80, 88); P.push([c.lm, 91, 5], [M.cm + 111 + M.sm + c.sps + c.smrcs, 98.5, 10]); if (c.les) P.push([4170, 110, 8]);
    let m = 0, s = 0; for (const [q, x] of P) { m += q; s += q * x; } const cg = s / m; let I = 0; for (const [q, x, L] of P) I += q * ((x - cg) ** 2 + L * L / 12);
    return { m, cg, I, Ir: c.stack === 'S1' ? m * 11 : c.stack === 'S2' ? m * 10 : m * 4.6 };
  }
  step(dt) {
    const c = this.c, L = this.lvdc; if (!this.lvdcOff) { if (c.fixed && !this.grr) { L.R_L = len(c.r); L.PHIP = Math.asin(dot(c.r, c.pole) / L.R_L); /* latitud geocéntrica de la rampa */ if (c.met > -17) this.grr = true; } L.ReadyToLaunch = true; L.TimeStep(dt); }
    const S = c.stack, h = altitude(c.r, c.pole), pr = pressure(h); let F = 0, mdot = 0, Fg = 0, station = 0, yawT = 0, pitT = 0;
    // motores
    if (S === 'S1') {
      const e = this.sic; if (c.met > -8.9 && c.met < 0) e.on = e.on.map((_, i) => (e.fail[i] ? 0 : 1)); const k = c.met < 0 ? clamp((c.met + 8.9) / 6, 1) : 1, one = F1 * (1 - 0.127 * pr) * k; c.throttle = k;
      if (e.depEnable && c.s1 < 82000 && !e.dep) { e.on = [0, 0, 0, 0, 0]; e.dep = true; c.mark('oeco1', 'Primera etapa agotada'); }
      const n = e.on.reduce((a, b) => a + b, 0); F = one * n; mdot = F1 / F1_ISP * n * k; Fg = one * (n - e.on[4]); c.engines = n;
      // un motor lateral parado deja un par que el piloto tiene que compensar
      const q = [[1, 1], [1, -1], [-1, -1], [-1, 1]]; q.forEach(([y, z], i) => { if (!e.on[i] && !e.dep) { pitT += one * 4.6 * 0.707 * -z; yawT += one * 4.6 * 0.707 * y; } }); if (c.met < -0.1) pitT = yawT = 0;
      if (!c.fixed) c.s1 = max(0, c.s1 - mdot * dt);
    } else if (S === 'S2') {
      const e = this.sii, up = e.start === null ? 0 : clamp((c.t - e.start - 1) / 2.5, 1), n = e.on.reduce((a, b) => a + b, 0), J = e.lo ? J2.lo : J2.hi, k = max(0, up);
      if (c.s2 < 2500 && n && !e.dep) { e.on = [0, 0, 0, 0, 0]; e.dep = true; c.mark('sii', 'Segunda etapa agotada'); }
      F = J[0] * n * k; mdot = J[1] * n * k; Fg = J[0] * (n - e.on[4]) * k; c.engines = n; c.throttle = k; c.s2 = max(0, c.s2 - mdot * dt); station = 46;
      [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([y, z], i) => { if (e.fail[i] && n && !e.dep) { pitT += J[0] * k * 2.7 * 0.707 * -z; yawT += J[0] * k * 2.7 * 0.707 * y; } });
      if (this.ullage > c.t) F += 400000;
    } else {
      const e = this.s4, J = e.second ? J2.second : J2.first, lead = e.second ? 8 : 3; station = 75;
      if (e.cmd !== null && !e.on && c.t > e.cmd + lead) { e.on = true; c.mark(e.second ? 'reign' : 'ign3', e.second ? 'Tercera etapa encendida: rumbo a la Luna' : 'Tercera etapa encendida'); }
      e.k += ((e.on && c.s4 > 300 ? 1 : 0) - e.k) * min(1, dt / (e.on ? 0.55 : 0.12)); if (e.k < 0.002) e.k = 0; if (e.on && c.s4 <= 300) this.cut4();
      F = J[0] * e.k; mdot = J[1] * e.k; Fg = F; c.engines = e.on ? 1 : 0; c.throttle = e.k; c.s4 = max(0, c.s4 - mdot * dt); c.thrustEng = F;
      if (this.ullage > c.t) F += 30200; if (this.s4u1) F += 320; if (this.s4u2) F += 320;
      if (L.LVDC_Timebase === 5 && !e.on) { const i = L.VTIM.findIndex((x) => L.LVDC_TB_ETime < x); F += (L.VENTA[i < 0 ? 6 : i] || 0) * c.totalMass; } // purga continua del hidrógeno
    }
    c.thrust = S === 'S4' ? c.thrustEng || 0 : F;
    const { m, cg, I, Ir } = this.inertia(), P = this.gains(), w = [c.w[0], -c.w[1], -c.w[2]], B = this.lvBody();
    // piloto analógico: error de actitud y velocidad de giro, hacia el ángulo de las toberas
    let err = this.err, sc = false; if ((this.enabled && this.GetCMCSIVBTakeover()) || this.GetSCControlPoweredFlight()) { sc = true; const n = this.needle; err = [clamp(n[0] * RAD / 22.8, 3.5 * RAD), clamp(n[1] * RAD / 22.8, 2.5 * RAD), clamp(n[2] * RAD / 22.8, 2.5 * RAD)]; } this.sc = sc;
    if (L.ModeCode26[K.MC26_Guidance_Reference_Failure] && !sc) err = [0, 0, 0];
    const T = [0, 0, 0]; let side = [0, 0]; const lever = cg - station;
    const bc = [P[2] * err[0] - P[3] * w[0], P[0] * err[1] - P[1] * w[1], P[0] * err[2] - P[1] * w[2]];
    if (Fg > 1e4) {
      const lim = (S === 'S4' ? 7 : 5.15) * RAD, sl = min(1, dt * 14); this.gimb[0] += (clamp(bc[1], lim) - this.gimb[0]) * sl; this.gimb[1] += (clamp(bc[2], lim) - this.gimb[1]) * sl; this.roll += (clamp(bc[0], lim) - this.roll) * sl;
      T[1] += Fg * lever * sin(this.gimb[0]) + pitT; T[2] += Fg * lever * sin(this.gimb[1]) + yawT; side = [Fg * sin(this.gimb[1]) * -1, Fg * sin(this.gimb[0])]; if (S !== 'S4') T[0] += Fg * (S === 'S1' ? 4.6 : 2.7) * sin(this.roll);
    }
    if (S === 'S4') { // propulsores auxiliares: alabeo siempre; cabeceo y guiñada solo sin el motor
      const j = (e) => (abs(e) > 1 * RAD ? Math.sign(e) : 0), coast = Fg <= 1e4; this.aps = [j(err[0] * 1 - w[0] * 5), coast ? j(err[1] - w[1] * 5) : 0, coast ? j(err[2] - w[2] * 5) : 0]; if (this.apsProp <= 0 || this.fixedAps) this.aps = [0, 0, 0];
      T[0] += this.aps[0] * 667 * 2 * 3.3; T[1] += this.aps[1] * 667 * lever; T[2] += this.aps[2] * 667 * lever; this.apsProp = max(0, this.apsProp - (abs(this.aps[0]) * 2 + abs(this.aps[1]) + abs(this.aps[2])) * 0.24 * dt);
    }
    // aire: resistencia y momento desestabilizador
    let A = [0, 0, 0]; const va = c.groundAir(), V = len(va), rho = density(h);
    if (rho && V > 1 && !c.fixed) { const q = 0.5 * rho * V * V, M = V / sound(h), a = mv(B, mulS(va, 1 / V)), cd = M < 0.8 ? 0.3 : M < 1.3 ? 0.3 + (M - 0.8) * 0.5 : max(0.25, 0.55 - (M - 1.3) * 0.12), Ar = S === 'S1' ? 79.5 : 60; c.q = q; c.mach = M; c.maxQ = max(c.maxQ, q); c.alphaT = Math.acos(clamp(a[0], 1)) / RAD;
      A = mulS(va, -q * cd * Ar / V); if (h < 60000) { const N = q * Ar * 3.6, y = -N * a[1], z = -N * a[2], arm = 47 - cg; A = add(A, tmv(B, [0, y, z])); T[1] += -z * arm; T[2] += y * arm; } } else c.q = 0;
    if (c.fixed) { if (this.plat) { const d = mv(this.plat, c.accel); for (let i = 0; i < 3; i++) this.dv[i] += d[i] * dt; } return { fixed: true }; }
    const Id = [Ir, I, I], hv = Id.map((x, i) => x * w[i]), nT = sub(T, cross(w, hv)), wn = w.map((x, i) => clamp(x + nT[i] / Id[i] * dt, 1)); c.w = [wn[0], -wn[1], -wn[2]]; c.body = rotateBasis(c.body, mulS(c.w, dt));
    const acc = mulS(add(add(mulS(B[0], F), add(mulS(B[1], side[0]), mulS(B[2], side[1]))), A), 1 / m); this.cgNow = cg;
    if (this.plat) { const d = mv(this.plat, acc); for (let i = 0; i < 3; i++) this.dv[i] += d[i] * dt; if (this.drift.some(Boolean)) this.plat = rotateBasis(this.plat, mulS(this.drift, dt * RAD / 60)); }
    this.eds(w, dt); return { acc };
  }
  /** Ganancias a0 y a1 del FCC, según la etapa y el último punto de conmutación. */
  gains() {
    const s = this.sp; if (this.burn === 'S1') return s >= 2 ? [0.32, 0.30, 0.32, 0.30] : s === 1 ? [0.45, 0.44, 0.45, 0.44] : [0.9, 0.69, 0.9, 0.69];
    if (this.burn === 'S2') return s === 4 ? [0.44, 0.74, 0.44, 0.74] : s === 3 ? [0.65, 1.1, 0.65, 1.1] : [1.12, 1.9, 1.12, 1.9];
    return this.burn === 'S4' ? [0.81, s >= 6 ? 0.7 : 0.97, 1, 5] : [1, 5, 1, 5];
  }
  /** Sistema de detección de emergencias: aborta solo con dos motores parados o un giro excesivo. */
  eds(w, dt) {
    const c = this.c; if (c.stack !== 'S1' || c.abortT != null || c.met < 0.5) return; const r = w.map((x) => abs(x) / RAD), out = this.sic.fail.filter(Boolean).length;
    if (this.auto.eng && out >= 2) { this.edsT = (this.edsT || 0) + dt; if (this.edsT > 0.15) this.trip('dos motores parados'); } else if (this.auto.rate && (r[1] > 4 || r[2] > 4 || r[0] > 20)) this.trip('giro excesivo');
  }
  trip(why) { this.c.edsAbort = why; this.c.news.push([`EDS: aborto automático por ${why}`, true]); this.c.abortLaunch(true); }

  // ---- Acciones desde fuera ---------------------------------------------------------------------------
  failEngine(central) {
    const c = this.c, S = c.stack; if (central && S === 'S2' && this.sii.on[4]) { this.sii.on[4] = 0; this.sii.fail[4] = 1; return 'El motor central de la segunda etapa se ha parado antes de tiempo'; } if (S === 'S4') { if (!this.s4.on) return false; this.s4.on = false; this.s4.fail = true; this.s4.cmd = null; return 'El único motor de la tercera etapa ha fallado'; }
    const e = S === 'S1' ? this.sic : this.sii, i = [1, 2, 3, 0].find((k) => e.on[k]); if (i === undefined) return false; e.on[i] = 0; e.fail[i] = 1; return `Motor ${i + 1} parado`;
  }
  /** La tripulación corta el motor de la tercera etapa a mano. */
  manualCutoff() { if (this.c.stack === 'S4') this.cut4(); }
  /** Órdenes desde Houston por radio (DCS), tal como las aceptaba el programa. */
  dcs(name, ...a) { const ok = this.lvdc[name](...a); this.c.news.push([ok ? 'El LVDC acepta la orden de Houston' : 'El LVDC rechaza la orden: no es el momento', !ok]); return ok; }
}
export { K, BIT };
