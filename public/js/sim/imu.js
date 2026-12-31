import { REG } from '../agc/cpu.js';
import { mm, mv, transpose, gimbalAngles, fromGimbals, rotateBasis, I3, orthonormalize } from './math.js';

const CDU_PER_RAD = 32768 / (2 * Math.PI);
const GYRO_PULSE = (2 * Math.PI) / 2097152;        // 0,618 segundos de arco

/** Plataforma inercial: tres cardanes con sus CDU y tres acelerómetros de péndulo (PIPA). */
export class IMU {
  /** fault: averías de los lectores de ángulos (CDU), por eje: X, Y y Z. */
  constructor(agc, { pipa, bias = [0, 0, 0], scale = [1, 1, 1] }) {
    Object.assign(this, { agc, pipa, bias, scale });
    this.platform = I3();                           // ejes de la plataforma en coordenadas inerciales
    this.rem = [0, 0, 0];
    this.angles = { outer: 0, inner: 0, middle: 0 };
    this.on = true;
  }
  channel(ch, v) {
    if (ch === 0o177 && this.on) {                  // torque de giróscopos
      const n = (v & 0o3777) * (v & 0o40000 ? -1 : 1) * GYRO_PULSE;
      const sel = (v >> 12) & 3;                    // 1 = X, 2 = Y, 3 = Z
      if (sel) this.platform = orthonormalize(rotateBasis(this.platform, [sel === 1 ? n : 0, sel === 2 ? n : 0, sel === 3 ? n : 0]));
    } else if (ch >= 0o174 && ch <= 0o176 && (this.agc.io[0o12] & 0o10)) { // alineación gruesa
      const d = (v & 0o777) * (v & 0o40000 ? -1 : 1) * (360 / 8192) * (Math.PI / 180);
      const k = ['outer', 'inner', 'middle'][ch - 0o174];
      this.angles[k] += d;
    }
  }
  /** body: filas = ejes del vehículo en inercial. force: aceleración no gravitatoria, inercial. */
  step(body, force, dt) {
    const agc = this.agc, c12 = agc.io[0o12];
    if (!this.on) return;
    if (c12 & 0o10) {                               // en alineación gruesa la plataforma sigue a los cardanes
      this.platform = mm(transpose(fromGimbals(this.angles.outer, this.angles.inner, this.angles.middle)), body);
    } else this.angles = gimbalAngles(mm(body, transpose(this.platform)));
    if (c12 & 0o20) { agc.erasable[REG.CDUX] = agc.erasable[REG.CDUY] = agc.erasable[REG.CDUZ] = 0; }
    else {
      const A = [this.angles.outer, this.angles.inner, this.angles.middle];
      for (let i = 0; i < 3; i++) {
        const f = this.fault?.[i]; // lector averiado: 0, mudo; otro número, cuentas por segundo que mete él solo
        if (f == null) agc.setCDU(REG.CDUX + i, Math.round(A[i] * CDU_PER_RAD));
        else if (f) { const x = (this.run = (this.run || 0) + f * dt), n = Math.trunc(x); this.run = x - n; if (n) agc.setCDU(REG.CDUX + i, agc.erasable[REG.CDUX + i] + n); }
      }
    }
    const a = mv(this.platform, force);
    for (let i = 0; i < 3; i++) {
      this.rem[i] += (this.bias[i] + a[i] * this.scale[i]) * dt / this.pipa;
      const n = Math.trunc(this.rem[i]);
      if (n) { agc.pulse(REG.PIPAX + i, n); this.rem[i] -= n; }
    }
  }
}
