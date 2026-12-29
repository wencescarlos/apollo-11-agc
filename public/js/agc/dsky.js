/** Decodifica los relés del DSKY (canal 10), las luces (canales 11 y 163) y define su teclado. */
const DIGIT = { 0: ' ', 21: '0', 3: '1', 25: '2', 27: '3', 15: '4', 30: '5', 28: '6', 19: '7', 29: '8', 31: '9' };
export const KEYS = {
  0: 16, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9,
  V: 17, R: 18, K: 25, '+': 26, '-': 27, E: 28, C: 30, N: 31,
};
export class Dsky {
  constructor(agc) { this.agc = agc; }
  /** Lee el estado visible directamente de los relés: siempre coherente, incluso al cargar una instantánea. */
  read() {
    const o = this.agc.out10, io = this.agc.io, l = this.agc.dsky163;
    const hi = (r) => DIGIT[(o[r] >> 5) & 31] ?? '?', lo = (r) => DIGIT[o[r] & 31] ?? '?';
    const s = (r) => (o[r] >> 10) & 1;
    const sign = (p, m) => (s(p) ? '+' : s(m) ? '-' : ' ');
    const flashOff = !!(l & 0o40), off = !!(l & 0o1000);
    const blank = (t) => (off ? t.replace(/./g, ' ') : t);
    const p12 = o[12];
    return {
      prog: blank(hi(11) + lo(11)),
      verb: flashOff ? '  ' : blank(hi(10) + lo(10)), noun: flashOff ? '  ' : blank(hi(9) + lo(9)),
      verbRaw: hi(10) + lo(10), nounRaw: hi(9) + lo(9),
      flashing: !!(io[0o11] & 0o40),
      r1: blank(sign(7, 6) + lo(8) + hi(7) + lo(7) + hi(6) + lo(6)),
      r2: blank(sign(5, 4) + hi(5) + lo(5) + hi(4) + lo(4) + hi(3)),
      r3: blank(sign(2, 1) + lo(3) + hi(2) + lo(2) + hi(1) + lo(1)),
      comp: !!(io[0o11] & 2), uplink: !!(io[0o11] & 4), iss: !!(io[0o11] & 1),
      temp: !!(l & 0o10), keyRel: !!(l & 0o20), oprErr: !!(l & 0o100),
      restart: !!(l & 0o200), stby: !!(l & 0o400), agcWarn: !!(l & 1),
      vel: !!(p12 & 4), noAtt: !!(p12 & 8), alt: !!(p12 & 0o20), gimbal: !!(p12 & 0o40),
      tracker: !!(p12 & 0o200), progAlarm: !!(p12 & 0o400),
    };
  }
}
