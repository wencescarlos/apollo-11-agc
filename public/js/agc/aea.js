/*
 * Ordenador del AGS, el sistema de aborto del módulo lunar: Abort Electronics Assembly, un TRW MARCO 4418 de 4.096 palabras de 18 bits.
 * Sigue el comportamiento de yaAGS (aea_engine.c, Ronald Burkey, GPL-2.0-or-later). Un ciclo de cuenta son 1/1,024 microsegundos.
 */
export const AEA_HZ = 1024000;
export const P = { I2001: 0, I2002: 1, I2004: 2, I2010: 3, I2020: 4, I2040: 5, I2100: 6, I2200: 7, I6001: 8, I6002: 9, I6004: 10, I6010: 11, I6020: 12, I6040: 13, I6100: 14, I6200: 15, DISC: 16 };
const TIME = [0, 0, 73, 70, 13, 13, 13, 0, 10, 10, 10, 70, 10, 10, 10, 70, 10, 10, 10, 10, 13, 13, 13, 13, 16, 16, 16, 13, 0, 16, 0, 0];
const M18 = 0o777777, TOP = 0o400000, sx = (x) => (x & TOP ? x - 0o1000000 : x), B17 = 131072;
/** Registros de salida: dirección, puerto, canal y bits que llegan fuera. */
const OUT = { 0o2001: [0, 0o20, 0o777400], 0o2002: [1, 0o21, 0o777400], 0o2004: [2, 0o22, 0o777400], 0o2010: [3, 0o23, 0o777400], 0o2020: [4, 0o24, 0o777400], 0o2040: [5, 0o25, 0o777400],
  0o6001: [8, 0o30, 0o777400], 0o6002: [9, 0o31, 0o777400], 0o6004: [10, 0o32, 0o777400], 0o6010: [11, 0o33, 0o777770], 0o6020: [12, 0o34, 0o777000] };
/** Señales sueltas, activas a nivel bajo. */
const SET = { 0o2410: 1, 0o2420: 2, 0o2440: 4, 0o2500: 0o10, 0o6401: 0o40, 0o6402: 0o100, 0o6404: 0o200, 0o6410: 0o400, 0o6420: 0o1000, 0o6440: 0o2000 };
const RST = { 0o3010: 1, 0o3040: 6, 0o7001: 0o40, 0o7002: 0o100, 0o7004: 0o200, 0o7010: 0o400, 0o7020: 0o1000, 0o7040: 0o2000 };

export class AEA {
  constructor(rom) {
    this.m = new Int32Array(4096); const n = rom.length >> 2; for (let i = 0; i < n; i++) this.m[i] = (rom[4 * i] | (rom[4 * i + 1] << 8) | (rom[4 * i + 2] << 16)) & M18;
    this.i = new Int32Array(17); this.o = new Int32Array(17); this.o[P.DISC] = M18; this.i[P.I2020] = this.i[P.I2040] = M18;
    Object.assign(this, { pc: 0o6000, a: 0, q: 0, x: 0, ov: 0, halt: 0, cycle: 0, next: AEA_HZ / 50, onOutput: null, faults: 0 });
  }
  /** Acumulador doble de 35 bits: cabe exacto en un número de JavaScript. */
  get aq() { return sx(this.a) * B17 + (this.q & 0o377777); }
  set aq(v) { const h = Math.floor(v / B17); this.q = v - h * B17; this.a = h & M18; if (this.a & TOP) this.q |= TOP; }
  emit(ch, v) { this.onOutput?.(ch, v); }
  output(addr, v) {
    let d = this.o[P.DISC];
    for (let k = 1; k <= 0o200; k <<= 1) if (k & addr) {
      const a = addr & (0o7400 | k), r = OUT[a];
      if (r) { this.o[r[0]] = v & r[2]; this.emit(r[1], v & r[2]); } else if (a in SET) d &= ~SET[a]; else if (a in RST) d |= RST[a];
      else if (a === 0o2200) this.o[P.I2200] = (v & 0o17) << 13; else if (a === 0o2600) this.emit(0o27, this.o[P.I2200]);
      else if (a === 0o6100) { this.o[P.I6100] = v; this.emit(0o36, v); this.i[P.I2020] &= ~0o200000; } else if (a === 0o6200) { this.o[P.I6200] = v; this.i[P.I2020] |= 0o200000; this.emit(0o37, v); }
    }
    if (d !== this.o[P.DISC]) { this.o[P.DISC] = d; this.emit(0o40, d); }
  }
  input(addr) {
    const b = addr & 0o7000, base = b === 0o2000 ? 0 : b === 0o6000 ? 8 : -1; if (base < 0) return 0; let v = 0;
    for (let k = 0; k < 8; k++) if (addr & (1 << k)) { v |= this.i[base + k]; if (base === 8) { if (k === 7) this.i[P.I2020] |= 0o200000; else this.i[base + k] = 0; } }
    this.a = v; return b === 0o2000 && addr & 7 ? 67 : 16;
  }
  /** Una instrucción. Devuelve los ciclos gastados. */
  step() {
    if (this.cycle >= this.next) { this.next += AEA_HZ / 50; if (this.halt) this.halt = 0; else { this.faults++; this.output(0o6410, 0); } } else if (this.halt) { this.cycle += 10; return 10; }
    const w = this.m[this.pc], f = w & 0o7777, at = (w & 0o10000 ? f | this.x : f) & 0o7777, y = this.m[at], op = w >> 13; let t = TIME[op], n = (this.pc + 1) & 0o7777, z = y, i, j, l;
    switch (op << 1) {
      case 0o04: { // DVP
        const D = this.aq; i = sx(y); j = sx(this.a);
        if (i === 0) { this.ov = 1; this.a = this.q = D >= 0 ? 0o377777 : TOP; } else if (i === -j) { if (i < 0) this.ov = 1; this.a = this.q = TOP; } else {
          if (Math.abs(j) >= Math.abs(i)) this.ov = 1;
          if (i === -1 && D === -0o200000) { this.q = 0o177777; this.a = 0o200000; } else { this.q = Number(BigInt.asUintN(18, BigInt(Math.floor(D / i)))); this.a = this.q === 0o377777 ? 0o377777 : Number(BigInt.asUintN(18, BigInt(Math.floor((D + Math.trunc(i / 2)) / i)))); }
        } break; }
      case 0o10: z = this.a; break; case 0o12: z = this.q; break; case 0o14: this.q = y; break;
      case 0o30: z = 0; // falls through
      case 0o20: this.a = y; break;
      case 0o32: z = 0; // falls through
      case 0o22: i = sx(this.a) + sx(y); if (i > 0o377777 || i < -TOP) this.ov = 1; this.a = i & M18; break;
      case 0o34: z = 0; // falls through
      case 0o24: i = sx(this.a) - sx(y); if (i > 0o377777 || i < -TOP) this.ov = 1; this.a = i & M18; break;
      case 0o36: case 0o26: case 0o06:
        if (y === TOP) this.q = 0; else { this.aq = sx(this.a) * sx(y); if (op !== 3 && this.q & 0o200000) this.a = this.a !== M18 ? this.a + 1 : 0; } if (op === 15) z = 0; break;
      case 0o40: n = f; break; case 0o42: if (this.x) { this.x--; n = f; } break; case 0o44: if (this.ov) { this.ov = 0; n = f; } break; case 0o46: if (this.a & TOP) n = f; break;
      case 0o50: this.x = f & 7; break;
      case 0o52: i = f & 0o37; t += 3 * i; l = this.aq; if (i) { // LLS
        const hi = Math.floor(l / 2 ** Math.max(0, 34 - i)); if (i > 34 ? l !== 0 : this.a & TOP ? hi !== -1 && !(i === 34 && l === -1) : hi !== 0) this.ov = 1; } this.aq = wrap35(l * 2 ** i); break;
      case 0o54: i = f & 0o37; t += 3 * i; this.aq = Math.floor(this.aq / 2 ** i); break;
      case 0o56: i = f & 0o37; t += 3 * i; if (i) { const k = i >= 17 ? 0o377777 : 0o377777 & ~((TOP >> i) - 1), b = this.a & k; if (this.a & TOP ? b !== k : b !== 0) this.ov = 1; } this.a = i > 17 ? 0 : (this.a << i) & M18; break;
      case 0o60: this.a = -this.a & M18; break; case 0o62: i = sx(this.a); if (i < 0 && i > -TOP) this.a = -i; break;
      case 0o64: t = this.input(f); break; case 0o66: this.output(f, this.a); break; case 0o70: n = f; this.halt = 1; break; case 0o72: this.q = 0o410000 | n; n = f; break;
      default: this.bad = this.pc;
    }
    if (at < 0o4000) this.m[at] = z & M18;
    this.pc = n; this.cycle += t; return t;
  }
  save() { const mem = []; for (let k = 0; k < 2048; k++) mem.push(this.m[k]); return { mem, i: [...this.i], o: [...this.o], pc: this.pc, a: this.a, q: this.q, x: this.x, ov: this.ov, halt: this.halt, cycle: this.cycle, next: this.next }; }
  load(s) { this.m.set(s.mem, 0); this.i.set(s.i); this.o.set(s.o); for (const k of ['pc', 'a', 'q', 'x', 'ov', 'halt', 'cycle', 'next']) this[k] = s[k]; return this; }
}
/** El desplazamiento puede sacar bits por arriba: quedan los 35 de abajo, como en la máquina. */
const wrap35 = (v) => { const T = 2 ** 35; let r = v % T; if (r < 0) r += T; return r >= T / 2 ? r - T : r; };
