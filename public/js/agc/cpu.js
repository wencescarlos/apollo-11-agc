/*
 * CPU del Apollo Guidance Computer (Block II).
 *
 * Reimplementación en JavaScript del comportamiento descrito por agc_engine.c, de
 * Ronald S. Burkey, Mike Stewart y colaboradores (proyecto Virtual AGC, GPL-2.0-or-later).
 * Se comprueba instrucción a instrucción contra ese motor: véase test/.
 *
 * Una llamada a step() equivale a un ciclo de memoria (MCT): 11,71875 microsegundos.
 * Las palabras son de 15 bits en complemento a uno; A, L y Q usan 16 (bit extra de desbordamiento).
 */
export const MCT_PER_SECOND = 1024000 / 12;

export const REG = {
  A: 0, L: 1, Q: 2, EB: 3, FB: 4, Z: 5, BB: 6, ZERO: 7,
  ZRUPT: 0o15, BRUPT: 0o17, CYR: 0o20, SR: 0o21, CYL: 0o22, EDOP: 0o23,
  TIME2: 0o24, TIME1: 0o25, TIME3: 0o26, TIME4: 0o27, TIME5: 0o30, TIME6: 0o31,
  CDUX: 0o32, CDUY: 0o33, CDUZ: 0o34, OPTY: 0o35, OPTX: 0o36,
  PIPAX: 0o37, PIPAY: 0o40, PIPAZ: 0o41, RHCP: 0o42, RHCY: 0o43, RHCR: 0o44,
  INLINK: 0o45, RNRAD: 0o46, GYROCTR: 0o47, CDUXCMD: 0o50, CDUYCMD: 0o51, CDUZCMD: 0o52,
  THRUST: 0o55, ALTM: 0o60,
};
const { A, L, Q, EB, FB, Z, BB, ZERO, ZRUPT, BRUPT, CYR, SR, CYL, EDOP } = REG;
const REG16 = 3;

export const DSKY = {
  AGC_WARN: 1, TEMP: 0o10, KEY_REL: 0o20, VN_FLASH: 0o40, OPER_ERR: 0o100,
  RESTART: 0o200, STBY: 0o400, EL_OFF: 0o1000,
};

const TIMING = [0,0,0,0,1,0,0,0,2,1,1,1,1,1,1,1,1,1,1,1,1,2,1,1,1,1,1,1,1,1,1,1];
const EXTRA_TIMING = [1,1,1,1,5,0,0,0,1,1,1,1,2,2,2,2,2,2,2,2,1,1,1,1,1,0,0,0,2,2,2,2];

// ---- Aritmética en complemento a uno -------------------------------------------------------
const ovf = (v) => { v &= 0o140000; return v === 0o40000 ? 1 : v === 0o100000 ? 0o77776 : 0; };
const oc = (v) => (v & 0o37777) | ((v >> 1) & 0o40000);           // 16 bits -> 15
const se = (w) => (w & 0o77777) | ((w << 1) & 0o100000);          // 15 bits -> 16
const add16 = (a, b) => { let s = a + b; if (s & 0o200000) s = (s + 1) & 0xffff; return s; };
const absSP = (v) => (v & 0o40000 ? 0o77777 & ~v : v);
const agc2cpu = (v) => (v & 0o40000 ? -(0o37777 & ~v) : 0o37777 & v);
const cpu2agc = (v) => (v < 0 ? 0o77777 & ~-v : 0o77777 & v);
const agc2cpu2 = (v) => (v & 0o2000000000 ? -(0o1777777777 & ~v) : 0o1777777777 & v);
const cpu2agc2 = (v) => (v < 0 ? 0o3777777777 & ~(0o1777777777 & -v) : 0o1777777777 & v);

function spToDecent(msb, lsb) {
  if (msb === 0 || msb === 0o77777) {
    let v = se(lsb);
    if (v & 0o100000) v |= ~0xffff;
    return 0o7777777777 & v;
  }
  if ((0o40000 & lsb) !== (0o40000 & msb)) {
    if (lsb === 0 || lsb === 0o77777) lsb = (0o40000 & msb) === 0 ? 0 : 0o77777;
    else {
      const comp = 0o40000 & msb;
      if (comp) { msb = 0o77777 & ~msb; lsb = 0o77777 & ~lsb; }
      msb--;
      lsb = (lsb + 0o40000 + 1) & 0o77777;
      if (comp) { msb = 0o77777 & ~msb; lsb = 0o77777 & ~lsb; }
    }
  }
  let v = (0o3777740000 & (msb << 14)) | (0o37777 & lsb);
  if (0o2000000000 & v) v |= 0o4000000000;
  return v;
}

export class AGC {
  /** @param {Uint8Array} rope imagen de la memoria de cuerda (.bin de yaYUL, 73.728 bytes) */
  constructor(rope) {
    this.fixed = new Uint16Array(0o50 * 0o2000);
    this.erasable = new Uint16Array(8 * 0o400);
    this.io = new Uint16Array(0o1000);
    this.out10 = new Uint16Array(16);
    this.rupt = new Uint8Array(11);
    this.cdux = new Int32Array(3);          // pulsos pendientes hacia el error counter de los CDU
    this.onOptics = null;
    this.onChannel = null;                   // (canal, valor) => void
    this.onRadar = null;                     // (selección 1..7) => cuenta de 15 bits
    this.onSample = null;                    // perfilador: recibe Z una vez cada 997 ciclos
    this.onRestart = null;                   // (causa) => void
    if (rope) this.loadRope(rope);
    this.reset();
  }

  loadRope(bytes) {
    for (let i = 0; i < 0o44; i++) {
      const bank = i < 2 ? i + 2 : i < 4 ? i - 2 : i;
      for (let j = 0; j < 0o2000; j++) {
        const k = 2 * (i * 0o2000 + j);
        this.fixed[bank * 0o2000 + j] = (bytes[k] * 256 + bytes[k + 1]) >> 1;
      }
    }
  }

  reset() {
    this.erasable.fill(0); this.io.fill(0); this.out10.fill(0); this.rupt.fill(0); this.cdux.fill(0);
    this.io[0o30] = 0o37777; this.io[0o31] = this.io[0o32] = this.io[0o33] = 0o77777;
    this.erasable[Z] = 0o4000;
    this.cycle = 0; this.extra = 0; this.intOn = 1; this.pend = 0; this.pendDelay = 0;
    this.extraDelay = 0; this.ch7 = 0; this.index = 0; this.inIsr = 0; this.subst = 0;
    this.downValid = 1; this.downTime = 0; this.downlink = 0;
    this.nightWatch = 0; this.nightTripped = 0; this.ruptLock = 0; this.noRupt = 0;
    this.tcTrap = 0; this.noTC = 0; this.warnFilter = 0; this.genWarn = 0;
    this.restartLight = 0; this.standby = 0; this.sbyPressed = 0; this.sbyStill = 0;
    this.nextZ = 0; this.scaler = 0; this.dskyTimer = 0; this.dskyFlash = 0; this.dsky163 = 0;
    this.tookBZF = 0; this.tookBZMF = 0; this.trap31A = 0; this.trap31B = 0; this.trap32 = 0;
    this.radarGate = 0; this.gyroCount = 0; this.gyro14 = 0; this.gyroTimer = 0;
    this.imuCycle = 0; this.imu14 = 0;
    this.steal = 0; this.stealAcc = 0;       // fracción de ciclos que roban contadores externos
    this.restarts = 0; this.instructions = 0;
  }

  // ---- Memoria ------------------------------------------------------------------------------
  /** Índice lineal: < 2048 borrable, >= 4096 fija (desplazada 4096). */
  loc(a12) {
    if (a12 === 0o67) this.nightWatch = 0;
    if (a12 < 0o1400) return a12;
    if (a12 < 0o2000) return (this.erasable[EB] & 0o3400) | (a12 & 0o377);
    let bank;
    if (a12 < 0o4000) {
      bank = 0o37 & (this.erasable[FB] >> 10);
      if ((bank & 0o30) === 0o30 && (this.ch7 & 0o100)) bank += 0o10;
    } else bank = a12 < 0o6000 ? 2 : 3;
    return 4096 + bank * 0o2000 + (a12 & 0o1777);
  }
  rd(p) { return p < 4096 ? this.erasable[p] : this.fixed[p - 4096]; }
  wr(p, v) {
    if (p >= 4096) return;
    const e = this.erasable;
    if (p < 0o400) {
      if (p >= 0o20 && p <= 0o23) {
        v &= 0o77777;
        if (p === CYR) v = v & 1 ? (v >> 1) | 0o40000 : v >> 1;
        else if (p === SR) v = v & 0o40000 ? (v >> 1) | 0o40000 : v >> 1;
        else if (p === CYL) v = v & 0o40000 ? (v << 1) + 1 : v << 1;
        else v = (v >> 7) & 0o177;
      } else if (p === Z) this.nextZ = v;
      else if (p === ZERO) v = 0;
      e[p] = p >= REG16 ? v & 0o77777 : v & 0xffff;
    } else e[p] = v & 0o77777;
  }

  // ---- Canales de E/S -----------------------------------------------------------------------
  readIO(ch) { return ch === L || ch === Q ? this.erasable[ch] : this.io[ch]; }
  writeIO(ch, v) {
    v &= 0o77777;
    if (ch === L || ch === Q) this.erasable[ch] = v;
    if (ch === 0o10) this.out10[(v >> 11) & 0o17] = v;
    else if ((ch === 0o15 || ch === 0o16) && v === 0o22) this.restartLight = 0;
    else if (ch === 0o33) v = (this.io[ch] & 0o76000) | (v & 0o1777);
    this.io[ch] = v;
  }
  cpuWriteIO(ch, v) {
    if (ch === 0o13) {
      if (v & 0o4000) this.trap31A = 1;
      if (v & 0o10000) this.trap31B = 1;
      if (v & 0o20000) this.trap32 = 1;
      v &= 0o43777;
    }
    if (ch === 0o33) {
      this.io[ch] |= 0o76000;
      if (this.warnFilter > 20000) this.io[ch] &= 0o57777;
      v = this.io[ch];
    } else if (ch === 0o77) v = this.nightTripped ? 0o20 : 0;
    else if (ch === 0o11 && (v & 0o1000)) this.restartLight = 0;
    this.writeIO(ch, v);
    this.emit(ch, v & 0o77777);
    if (ch === 0o34) this.downlink |= 1;
    else if (ch === 0o35) this.downlink |= 2;
    if (this.downlink === 3) {
      this.downValid = 1;
      this.downTime = this.cycle + 1706;      // AGC_PER_SECOND / 50
      this.downlink = 0;
    }
  }
  emit(ch, v) { if (this.onChannel) this.onChannel(ch, v); }

  /** Cambia bits de un canal de entrada (30 a 33) desde la nave. */
  setInput(ch, mask, bits) { this.io[ch] = (this.io[ch] & ~mask) | (bits & mask); }

  /** Pulsación de una tecla del DSKY (canal 15 y KEYRUPT1). */
  key(code) { this.writeIO(0o15, code); this.rupt[5] = 1; }
  /** Tecla del DSKY de navegación (CM) o botones MARK / ROD del LM (canal 16 y KEYRUPT2). */
  key2(code) { this.writeIO(0o16, code); if (code) this.rupt[6] = 1; }
  /** PRO no genera interrupción: es un bit de nivel que el programa T4RUPT vigila. */
  pro(down) { this.setInput(0o32, 0o20000, down ? 0 : 0o20000); }
  /** Una palabra del enlace ascendente desde Houston. */
  uplink(word) { this.erasable[REG.INLINK] = word & 0o77777; this.rupt[7] = 1; }

  /** Suma n pulsos a un contador de entrada; cada uno roba un ciclo a la CPU. */
  pulse(reg, n) {
    const e = this.erasable;
    let v = agc2cpu(e[reg]) + n;
    if (v > 16383) v -= 16383; else if (v < -16383) v += 16383;
    e[reg] = cpu2agc(v);
    this.extraDelay += Math.abs(n);
  }
  /** Los contadores CDU usan complemento a dos y dan la vuelta en 32.768. */
  setCDU(reg, v) {
    v &= 0o77777;
    let d = Math.abs(v - this.erasable[reg]);
    if (d > 16384) d = 32768 - d;
    this.erasable[reg] = v;
    this.extraDelay += d;
  }

  pinc(r) {
    const e = this.erasable;
    if (e[r] === 0o37777) { e[r] = 0; return 1; }
    const i = (e[r] + 1) & 0o77777;
    e[r] = i === 0 ? 1 : i;
    return 0;
  }
  dincT6() {
    const e = this.erasable, i = e[REG.TIME6];
    if (i === 0 || i === 0o77777) return 1;
    e[REG.TIME6] = add16(se(i), i & 0o40000 ? 1 : se(0o77776)) & 0o77777;
    return 0;
  }

  updateDsky() {
    const last = this.dsky163, io = this.io;
    let d = last & ~(0o20 | 0o40 | 0o100 | 0o200 | 0o400 | 1 | 0o10);
    if (io[0o13] & 0o1000) d |= 0o600;
    if (this.standby) d |= 0o400;
    if (this.restartLight) d |= 0o200;
    if ((io[0o11] & 0o10) || (io[0o30] & 0o40000)) d |= 0o10;
    d |= io[0o11] & 0o120;
    if (this.warnFilter > 20000) { d |= 1; io[0o33] &= 0o57777; }
    if (this.dskyTimer >= 81920) { this.dskyTimer -= 81920; this.dskyFlash = (this.dskyFlash + 1) & 3; }
    if (!this.standby && this.dskyFlash === 0) {
      if (io[0o11] & 0o40) d |= 0o40;
      d &= ~0o120;
    }
    this.dsky163 = d;
    if (d !== last) this.emit(0o163, d);
  }

  /** GOJAM: rearranque por hardware. La memoria borrable se conserva. */
  gojam() {
    const e = this.erasable;
    this.extraDelay += 2;
    e[Q] = e[Z]; e[Z] = 0o4000;
    this.inIsr = 0; this.intOn = 1;
    this.trap31A = this.trap31B = this.trap32 = 0;
    this.rupt.fill(0, 1);
    for (const ch of [5, 6, 0o10, 0o11, 0o12, 0o13, 0o14]) this.cpuWriteIO(ch, 0);
    this.io[0o33] |= 0o2000;
    this.cpuWriteIO(0o34, 0); this.cpuWriteIO(0o35, 0);
    this.downValid = 0; this.index = 0; this.extra = 0; this.subst = 0;
    this.pend = 0; this.pendDelay = 0; this.tookBZF = 0; this.tookBZMF = 0;
    this.restarts++;
    if (!this.standby) { this.restartLight = 1; this.genWarn = 1; }
  }

  /** Divisor de tiempos: llamado cada 312,5 microsegundos. Devuelve la causa de alarma, o ''. */
  scalerTick() {
    const io = this.io, e = this.erasable, rupt = this.rupt;
    let alarm = '';
    let s = ++io[4];
    if (s === 0o40000) { s = io[4] = 0; io[3] = (io[3] + 1) & 0o37777; }
    const s12 = s & 0o7777;
    if (s12 === 0o4000) {
      if (!this.standby) this.nightWatch = 1;
      if (this.sbyPressed && ((io[0o13] & 0o2000) || this.standby)) {
        if (!this.standby) {
          this.standby = 1; this.sbyStill = 1; alarm = 'standby';
          this.dsky163 |= 0o1400; this.emit(0o163, this.dsky163);
        } else if (!this.sbyStill) {
          this.standby = 0; this.dsky163 &= ~0o1400; this.emit(0o163, this.dsky163);
        }
      }
    } else if (s12 === 0) {
      if ((io[0o32] & 0o20000) === 0) this.sbyPressed = 1;
      if (!this.standby && this.nightWatch) { alarm = 'night watchman'; io[0o77] |= 0o20; this.nightTripped = 1; }
      else this.nightTripped = 0;
    } else if ((s & 7) === 0) {
      if ((s & 0o777) === 0o400 && (this.genWarn || (io[0o13] & 0o1000))) {
        this.genWarn = 0;
        this.warnFilter = Math.min(140000, this.warnFilter + 15000);
      } else this.warnFilter = this.warnFilter >= 15 ? this.warnFilter - 15 : 0;
    }
    if (!this.standby) {
      const s9 = s & 0o777, s5 = s & 0o37;
      if (s9 === 0o400) { this.ruptLock = 1; this.noRupt = 1; }
      else if ((this.ruptLock || this.noRupt) && s9 === 0o300) { alarm = 'rupt lock'; io[0o77] |= 0o10; }
      if (s5 === 0o20) { this.tcTrap = 1; this.noTC = 1; }
      else if ((this.tcTrap || this.noTC) && s5 === 0) { alarm = 'tc trap'; io[0o77] |= 4; }
      if (s5 === 0o20) {
        this.extraDelay++;
        if (this.pinc(REG.TIME1)) { this.extraDelay++; this.pinc(REG.TIME2); }
        this.extraDelay++;
        if (this.pinc(REG.TIME3)) rupt[3] = 1;
      } else if (s5 === 0) {
        this.extraDelay++;
        if (this.pinc(REG.TIME5)) rupt[2] = 1;
        if (io[0o13] & 0o10) this.radarGate++;
      } else if (s5 === 0o10) {
        this.extraDelay++;
        if (this.pinc(REG.TIME4)) rupt[4] = 1;
      }
      if ((io[0o13] & 0o40000) && (s & 1)) {
        this.extraDelay++;
        if (this.dincT6()) { rupt[1] = 1; this.cpuWriteIO(0o13, io[0o13] & 0o37777); }
      }
      if (this.trap31A && (io[0o31] & 0o77) !== 0o77) { this.trap31A = 0; rupt[10] = 1; }
      if (this.trap31B && (io[0o31] & 0o7700) !== 0o7700) { this.trap31B = 0; rupt[10] = 1; }
      if (this.trap32 && (io[0o32] & 0o1777) !== 0o1777) { this.trap32 = 0; rupt[10] = 1; }
      if (this.radarGate === 9 && s5 === 0o36) {
        this.radarGate = 0;
        io[0o13] &= ~0o10;
        if (this.onRadar) e[REG.RNRAD] = this.onRadar(io[0o13] & 7) & 0o77777;
        rupt[9] = 1;
      }
    }
    if (alarm) {
      this.gojam();
      this.emit(0o77, io[0o77]);
      if (this.onRestart) this.onRestart(alarm);
    }
    return alarm;
  }

  burst(mask, reg, ch, i) {
    let n = 0;
    if (this.io[0o14] & mask) { n = this.erasable[reg]; this.erasable[reg] = 0; }
    let saved = this.cdux[i];
    saved += n & 0o40000 ? -(n ^ 0o77777) : n;
    const d = Math.min(24, Math.abs(saved));
    if (d) { this.emit(ch, (saved < 0 ? 0o40000 : 0) | d); saved += saved < 0 ? d : -d; }
    this.cdux[i] = saved;
    return saved;
  }

  /** Avanza n ciclos de memoria. */
  run(n) { while (n-- > 0) this.step(); }

  step() {
    const e = this.erasable, io = this.io;
    if (this.downValid && this.cycle >= this.downTime) { this.rupt[8] = 1; this.downValid = 0; }
    if (this.cycle === 0) this.restartLight = 1;
    this.cycle++;
    this.scaler += 3;
    this.dskyTimer += 3;
    this.updateDsky();
    if (this.onSample && this.cycle % 997 === 0) this.onSample(this.erasable[Z] & 0o7777);
    if (this.steal && (this.stealAcc += this.steal) >= 1) { this.stealAcc -= 1; return; }
    if (this.extraDelay) { this.extraDelay--; return; }
    if (this.pend && this.pendDelay > 0) { this.pendDelay--; return; }
    if (io[0o32] & 0o20000) { this.sbyPressed = 0; this.sbyStill = 0; }
    while (this.scaler >= 80) {
      this.scaler -= 80;
      this.scalerTick();
      if (this.extraDelay) { this.extraDelay--; return; }
    }
    if (this.standby) return;

    // Giróscopos: los pulsos de torque salen en ráfagas
    const c14 = io[0o14];
    if ((c14 & 0o1000) && e[REG.GYROCTR]) {
      while (this.gyroCount) {
        const j = Math.min(0o3777, this.gyroCount);
        this.emit(0o177, this.gyro14 | j); this.gyroCount -= j;
      }
      this.gyroCount = e[REG.GYROCTR]; e[REG.GYROCTR] = 0;
      this.gyro14 = (c14 & 0o740) << 6; this.gyroTimer = 160 * 800 - 6;
    }
    this.gyroTimer += 6;
    if (this.gyroTimer >= 128000) {
      this.gyroTimer -= 128000;
      if (this.gyroCount) {
        const j = Math.min(1024, this.gyroCount);
        this.emit(0o177, this.gyro14 | j); this.gyroCount -= j;
      }
    }
    const cd = c14 & 0o70000;
    if (cd) {
      if (this.imu14 === 0) this.imuCycle = this.cycle - 6400;
      if (this.cycle - this.imuCycle >= 6400) {
        this.imuCycle += 6400;
        this.imu14 = this.burst(0o40000, REG.CDUXCMD, 0o174, 0) | this.burst(0o20000, REG.CDUYCMD, 0o175, 1)
          | this.burst(0o10000, REG.CDUZCMD, 0o176, 2);
      }
    }
    // (en el módulo de mando los contadores 35 y 36 son la lectura del sextante: no se tocan)
    if (!this.onOptics && e[REG.OPTX] && (c14 & 0o2000)) { this.emit(0o172, e[REG.OPTX]); e[REG.OPTX] = 0; }
    if (!this.onOptics && e[REG.OPTY] && (c14 & 0o4000)) { this.emit(0o171, e[REG.OPTY]); e[REG.OPTY] = 0; }
    // Mandos de la tobera del SPS (TVCYAW y TVCPITCH): contadores 53 y 54, que yaAGC no saca
    if (this.onOptics && (c14 & 0o6000)) {
      if ((c14 & 0o2000) && e[0o53]) { this.onOptics(0, e[0o53]); e[0o53] = 0; }
      if ((c14 & 0o4000) && e[0o54]) { this.onOptics(1, e[0o54]); e[0o54] = 0; }
    }
    this.execute();
  }

  execute() {
    const e = this.erasable;
    const curEB = e[EB], curFB = e[FB], curBB = e[BB];
    let acc = e[A];
    const over = ovf(acc) !== 0;
    const pc = e[Z] & 0o7777;
    let w = this.loc(pc);
    const ins = 0o77777 & (this.subst ? e[BRUPT] : oc(add16(se(this.index), se(this.rd(w)))));
    let op = ins >> 9;
    if (this.extra) op |= 0o100;

    if ((!this.inIsr && this.intOn && !this.extra && !this.pend && !over && ins !== 3 && ins !== 4 && ins !== 6)
      || op === 0o107) {
      let hit = 0;
      for (let i = 1; i <= 10; i++) {
        if (this.rupt[i]) { this.rupt[i] = 0; this.rupt[0] = i; this.nextZ = 0o4000 + 4 * i; hit = 1; break; }
      }
      if (!hit && op === 0o107) { this.nextZ = 0; hit = 1; }
      if (hit) {
        e[ZRUPT] = pc + 1; e[BRUPT] = ins;
        this.extra = 0; this.index = 0; this.subst = 0; this.inIsr = 1; this.extraDelay++;
        if (!this.pend) this.finish(curEB, curFB, curBB, 0, 0, 0, 0, 0);
        return;
      }
    }

    if (!this.pend) {
      const t = this.extra ? EXTRA_TIMING[ins >> 10] : TIMING[ins >> 10];
      if (t) { this.pend = 1; this.pendDelay = t - 1; return; }
    } else this.pend = 0;

    this.instructions++;
    this.index = 0; this.subst = 0;
    this.nextZ = 1 + e[Z];
    e[Z] = this.nextZ;

    let tc = 0, trans = 0, bzf = 0, bzmf = 0, keep = 0;
    const a12 = ins & 0o7777, a10 = ins & 0o1777, a9 = ins & 0o777;
    if (this.tookBZF && !(op === 0 && a12 === 6)) trans = 1;
    let v, x, msw, lsw;

    switch (op >> 3) {
      case 0: // TC, y los especiales RELINT, INHINT, EXTEND
        if (a12 === 3) { this.intOn = 1; if (this.tookBZF || this.tookBZMF) trans = 1; }
        else if (a12 === 4) { this.intOn = 0; if (this.tookBZF || this.tookBZMF) trans = 1; }
        else if (a12 === 6) { this.extra = 1; keep = 1; }
        else { if (a12 !== Q) e[Q] = this.nextZ; this.nextZ = a12; tc = 1; }
        break;
      case 1:
        if (op < 0o12) { // CCS
          if (a10 < REG16) {
            v = e[a10]; x = oc(v);
            let m = v & 0o100000 ? 0xffff & ~v : v;
            e[A] = m > 1 ? m - 1 : 0;
          } else {
            w = this.loc(a10); x = this.rd(w) & 0o77777; v = 0;
            const m = x & 0o40000 ? 0o37777 & ~x : x;
            e[A] = m > 1 ? m - 1 : 0;
            this.wr(w, x);
          }
          if (a10 < REG16 && ovf(v) === 1) { /* +desbordamiento: siguiente */ }
          else if (a10 < REG16 && ovf(v) === 0o77776) this.nextZ += 2;
          else if (x === 0) this.nextZ += 1;
          else if (x === 0o77777) this.nextZ += 3;
          else if (x & 0o40000) this.nextZ += 2;
        } else { this.nextZ = a12; tc = 1; } // TCF
        break;
      case 2:
        if (op < 0o22) { // DAS
          if (a10 === L) {
            lsw = add16(e[L], e[L]); msw = add16(acc, acc);
            if ((lsw & 0o140000) === 0o40000) msw = add16(msw, 1);
            else if ((lsw & 0o140000) === 0o100000) msw = add16(msw, 0o177776);
            e[A] = msw; e[L] = se(oc(lsw));
            break;
          }
          w = this.loc(a10);
          lsw = add16(e[L], a10 < REG16 ? e[a10] : se(this.rd(w)));
          msw = add16(acc, a10 < REG16 + 1 ? e[a10 - 1] || 0 : se(this.rd(w - 1)));
          if ((lsw & 0o140000) === 0o40000) msw = add16(msw, 1);
          else if ((lsw & 0o140000) === 0o100000) msw = add16(msw, 0o177776);
          lsw = oc(lsw);
          e[A] = (msw & 0o140000) === 0o100000 ? 0o177776 : (msw & 0o140000) === 0o40000 ? 1 : 0;
          e[L] = 0;
          if (a10 < REG16) e[a10] = se(lsw); else this.wr(w, lsw);
          if (a10 < REG16 + 1) { if (a10 > 0) e[a10 - 1] = msw; } else this.wr(w - 1, oc(msw));
        } else if (op < 0o24) { // LXCH
          if (a10 === L) break;
          if (a10 === ZERO) e[L] = 0;
          else if (a10 < REG16) { x = e[L]; e[L] = e[a10]; e[a10] = x; }
          else { w = this.loc(a10); x = this.rd(w); this.wr(w, oc(e[L])); e[L] = se(x); }
        } else if (op < 0o26) { // INCR
          w = this.loc(a10);
          if (a10 < REG16) e[a10] = add16(1, e[a10]);
          else { v = add16(1, se(this.rd(w))); this.wr(w, oc(v)); this.counterRupt(a10, v); }
        } else { // ADS
          w = this.loc(a10);
          acc = a10 === A ? add16(acc, acc) : add16(acc, a10 < REG16 ? e[a10] : se(this.rd(w)));
          e[A] = acc;
          if (a10 !== A) { if (a10 < REG16) e[a10] = acc; else this.wr(w, oc(acc)); }
        }
        break;
      case 3: // CA
        if (a12 < REG16) e[A] = e[a12];
        else { w = this.loc(a12); x = this.rd(w); e[A] = se(x); this.wr(w, x); }
        break;
      case 4: // CS
        trans = 1;
        if (a12 < REG16) e[A] = ~e[a12];
        else { w = this.loc(a12); x = this.rd(w); e[A] = se(0o77777 & ~x); this.wr(w, x); }
        break;
      case 5:
        if (op < 0o52) { // INDEX, RESUME
          if (a10 === 0o17) this.resume();
          else this.index = a10 < REG16 ? oc(e[a10]) : this.rd(this.loc(a10));
        } else if (op < 0o54) { // DXCH
          trans = 1;
          if (a10 === L) { e[L] = se(oc(e[L])); break; }
          w = this.loc(a10);
          if (a10 < REG16) { x = e[a10]; e[a10] = e[L]; e[L] = x; }
          else { x = se(this.rd(w)); this.wr(w, oc(e[L])); e[L] = x; }
          e[L] = se(oc(e[L]));
          if (a10 < REG16 + 1) { if (a10 > 0) { x = e[a10 - 1]; e[a10 - 1] = e[A]; e[A] = x; } }
          else { x = se(this.rd(w - 1)); this.wr(w - 1, oc(e[A])); e[A] = x; }
        } else if (op < 0o56) { // TS
          trans = 1;
          if (a10 === A) { if (over) this.nextZ += 1; }
          else if (a10 === Z) { this.nextZ = 0o77777 & acc; if (over) e[A] = se(ovf(acc)); }
          else {
            if (a10 < REG16) e[a10] = acc; else this.wr(this.loc(a10), oc(acc));
            if (over) { e[A] = se(ovf(acc)); this.nextZ += 1; }
          }
        } else { // XCH
          trans = 1;
          if (a10 === A) break;
          if (a10 < REG16) { e[A] = e[a10]; e[a10] = acc; break; }
          w = this.loc(a10); e[A] = se(this.rd(w)); this.wr(w, oc(acc));
        }
        break;
      case 6: // AD
        if (a12 === A) acc = add16(acc, acc);
        else if (a12 < REG16) acc = add16(acc, e[a12]);
        else { w = this.loc(a12); x = this.rd(w); acc = add16(acc, se(x)); this.wr(w, x); }
        e[A] = acc;
        break;
      case 7: // MASK
        if (a12 < REG16) e[A] = acc & e[a12];
        else e[A] = se(oc(acc) & this.rd(this.loc(a12)));
        break;
      case 8: { // Instrucciones de E/S
        const reg = a9 === L || a9 === Q;
        switch (op) {
          case 0o100: e[A] = reg ? e[a9] : se(this.io[a9]); break;                                   // READ
          case 0o101: if (reg) e[a9] = acc; else this.cpuWriteIO(a9, oc(acc)); break;                // WRITE
          case 0o102: e[A] = reg ? acc & e[a9] : se(oc(acc) & this.io[a9]); break;                   // RAND
          case 0o103: if (reg) e[A] = e[a9] = acc & e[a9];                                           // WAND
            else { x = oc(acc) & this.io[a9]; this.cpuWriteIO(a9, x); e[A] = se(x); } break;
          case 0o104: e[A] = reg ? acc | e[a9] : se(oc(acc) | this.io[a9]); break;                   // ROR
          case 0o105: if (reg) e[A] = e[a9] = acc | e[a9];                                           // WOR
            else { x = oc(acc) | this.io[a9]; this.cpuWriteIO(a9, x); e[A] = se(x); } break;
          case 0o106: e[A] = reg ? acc ^ e[a9] : se(oc(acc) ^ this.io[a9]); break;                   // RXOR
        }
        break;
      }
      case 9:
        if (op < 0o112) this.divide(a10, acc);
        else if (acc === 0 || acc === 0xffff) { this.nextZ = a12; bzf = 1; } // BZF
        break;
      case 10:
        if (op < 0o122) { // MSU
          w = this.loc(a10);
          let ui, uj;
          if (a10 < REG16) { ui = acc; uj = 0xffff & ~e[a10]; }
          else { ui = oc(acc); uj = 0o77777 & ~this.rd(w); }
          let d = ui + uj + 1;
          if (d & 0o40000) { d |= 0o100000; d--; }
          e[A] = a10 === Q ? 0xffff & d : se(d & 0o77777);
          if (a10 >= 0o20 && a10 <= 0o23) this.wr(w, this.rd(w));
        } else if (op < 0o124) { // QXCH
          if (a10 === Q) break;
          if (a10 === ZERO) e[Q] = 0;
          else if (a10 < REG16) { x = e[Q]; e[Q] = e[a10]; e[a10] = x; }
          else { w = this.loc(a10); x = oc(e[Q]); e[Q] = se(this.rd(w)); this.wr(w, x); }
        } else if (op < 0o126) { // AUG
          w = this.loc(a10);
          x = a10 < REG16 ? e[a10] : se(this.rd(w));
          v = add16(x & 0o100000 ? 0o177776 : 1, x);
          if (a10 < REG16) e[a10] = v; else { this.wr(w, oc(v)); this.counterRupt(a10, v); }
        } else { // DIM
          w = this.loc(a10);
          x = a10 < REG16 ? e[a10] : se(this.rd(w));
          if (x === 0 || x === 0xffff) break;
          v = add16(x & 0o100000 ? 1 : 0o177776, x);
          if (a10 < REG16) e[a10] = v; else this.wr(w, oc(v));
        }
        break;
      case 11: case 12: { // DCA, DCS
        const inv = op >> 3 === 12 ? 0xffff : 0;
        if (a12 === L) {
          if (inv) { e[A] = ~acc; e[L] = ~e[L]; }
          e[L] = se(oc(e[L]));
          break;
        }
        w = this.loc(a12);
        e[L] = (a12 < REG16 ? e[a12] : se(this.rd(w))) ^ inv;
        e[L] = se(oc(e[L]));
        e[A] = (a12 < REG16 + 1 ? e[a12 - 1] || 0 : se(this.rd(w - 1))) ^ inv;
        if (a12 >= 0o20 && a12 <= 0o23) this.wr(w, this.rd(w));
        if (a12 >= 0o21 && a12 <= 0o24) this.wr(w - 1, this.rd(w - 1));
        break;
      }
      case 13: // INDEX extendido
        if (a12 === 0o36) this.resume();
        else { this.index = a12 < REG16 ? oc(e[a12]) : this.rd(this.loc(a12)); keep = 1; }
        break;
      case 14:
        if (op < 0o162) { // SU
          if (a10 === A) acc = 0xffff;
          else if (a10 < REG16) acc = add16(acc, 0xffff & ~e[a10]);
          else { w = this.loc(a10); x = this.rd(w); acc = add16(acc, se(0o77777 & ~x)); this.wr(w, x); }
          e[A] = acc;
        } else if (acc === 0 || (acc & 0o100000)) { this.nextZ = a12; bzmf = 1; } // BZMF
        break;
      case 15: { // MP
        w = this.loc(a12);
        const p = oc(acc), q = a12 < REG16 ? oc(e[a12]) : this.rd(w);
        if (q === 0 || q === 0o77777) msw = lsw = 0;
        else if (p === 0 || p === 0o77777) {
          msw = lsw = (p === 0) === ((q & 0o40000) !== 0) ? 0o77777 : 0;
        } else {
          let d = cpu2agc2(agc2cpu(p) * agc2cpu(q));
          lsw = 0o37777 & d; msw = (d >> 14) & 0o37777;
          if (d & 0o2000000000) { lsw |= 0o40000; msw |= 0o40000; }
        }
        e[A] = se(msw); e[L] = se(lsw);
        break;
      }
    }
    this.finish(curEB, curFB, curBB, keep, tc, trans, bzf, bzmf);
  }

  resume() { this.nextZ = this.erasable[ZRUPT] - 1; this.inIsr = 0; this.subst = 1; }

  counterRupt(a, sum) {
    if (ovf(sum) === 0) return;
    if (a === REG.TIME1) this.pinc(REG.TIME2);
    else if (a === REG.TIME5) this.rupt[2] = 1;
    else if (a === REG.TIME3) this.rupt[3] = 1;
    else if (a === REG.TIME4) this.rupt[4] = 1;
  }

  finish(curEB, curFB, curBB, keep, tc, trans, bzf, bzmf) {
    const e = this.erasable;
    e[ZERO] = 0;
    this.ch7 = this.io[7] = this.io[7] & 0o160;
    e[Z] = this.subst ? this.nextZ : this.nextZ & 0o7777;
    if (!keep) this.extra = 0;
    if (curBB !== e[BB]) { e[FB] = e[BB] & 0o76000; e[EB] = (e[BB] & 7) << 8; }
    else if (curEB !== e[EB] || curFB !== e[FB]) e[BB] = (e[FB] & 0o76000) | ((e[EB] & 0o3400) >> 8);
    e[EB] &= 0o3400; e[FB] &= 0o76000; e[BB] &= 0o76007;
    e[L] = se(oc(e[L]));
    if (this.inIsr) this.noRupt = 0; else this.ruptLock = 0;
    if (tc || trans) this.noTC = 0;
    if (!tc) this.tcTrap = 0;
    this.tookBZF = bzf; this.tookBZMF = bzmf;
  }

  divide(a10, acc) {
    const e = this.erasable;
    let hi = oc(acc), lo = e[L];
    let dividend = spToDecent(hi & 0o77777, lo & 0o77777 );
    const sign = dividend & 0o4000000000;
    lo = (0o37777 & dividend) | (sign ? 0o40000 : 0);
    hi = oc(0xffff & (dividend >> 14));
    const absA = absSP(hi), absL = absSP(lo);
    let div;
    const neg = (absA === 0 && (0o100000 & e[L])) || (absA !== 0 && (0o100000 & e[A]));
    if (a10 === A) { div = e[A]; if ((div & 0o100000) === 0) div = 0xffff & ~div; }
    else if (a10 === L) { div = e[L]; if (neg) div = 0xffff & ~div; div = se(oc(add16(div, 0o40000))); }
    else if (a10 === Z) { div = e[Z]; if (neg) div |= 0o100000; }
    else if (a10 < REG16) div = e[a10];
    else div = se(this.rd(this.loc(a10)));
    const d15 = oc(div), absK = absSP(d15);
    if (absA > absK || (absA === absK && absL !== 0) || ovf(div) !== 0) this.divideOverflow(div);
    else if (absA === 0 && absL === 0) {
      const same = (0o40000 & e[L]) === (0o40000 & d15);
      e[A] = se(same ? (absK === 0 ? 0o37777 : 0) : absK === 0 ? 0o40000 : 0o77777);
    } else if (absA === absK && absL === 0) {
      e[L] = se(hi);
      e[A] = se(hi === d15 ? 0o37777 : 0o40000);
    } else {
      dividend = agc2cpu2(dividend);
      const divisor = agc2cpu(d15);
      const quo = Math.trunc(dividend / divisor), rem = dividend % divisor;
      e[A] = se(cpu2agc(quo));
      e[L] = rem === 0 ? (dividend >= 0 ? 0 : 0xffff) : se(cpu2agc(rem));
    }
  }

  /** Reproduce el algoritmo del hardware cuando el cociente no cabe. */
  divideOverflow(divisor) {
    const e = this.erasable;
    let a = e[A], l = e[L];
    let ds = a & 0o100000;
    if (!ds) a = 0xffff & ~a;
    if (a === 0xffff) ds = l & 0o100000;
    if (ds) l = 0xffff & ~l;
    l = add16(l, 0o40000);
    if (ovf(l) !== 1) a = add16(a, 1);
    let rem = a;
    const vs = divisor & 0o100000;
    if (vs) divisor = 0xffff & ~divisor;
    const qs = l & 0o100000;
    let q = qs | ((l & 0o37777) << 1) | (qs >> 15);
    for (let i = 0; i < 14; i++) {
      q = (q << 1) & 0xffff;
      const rs = rem & 0o100000;
      rem = rs | ((rem & 0o37777) << 1);
      if ((q & 0o100000) === 0) rem |= rs >> 15;
      const sum = add16(rem, divisor);
      if (sum & 0o100000) { q |= 1; rem = sum; }
    }
    a = qs | (q & 0o77777);
    e[A] = ds !== vs ? ~a : a;
    e[L] = ds ? rem : ~rem;
  }

  // ---- Estado completo (instantáneas) -------------------------------------------------------
  save() {
    const s = {};
    for (const k of Object.keys(this)) {
      const v = this[k];
      if (typeof v === 'number') s[k] = v;
      else if (ArrayBuffer.isView(v) && k !== 'fixed') s[k] = Array.from(v);
    }
    return s;
  }
  load(s) {
    for (const k of Object.keys(s)) {
      if (ArrayBuffer.isView(this[k])) this[k].set(s[k]);
      else if (typeof this[k] === 'number') this[k] = s[k];
    }
  }
}
export const util = { agc2cpu, cpu2agc, oc, se };
