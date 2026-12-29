/*
 * Relieve real alrededor de cada lugar de alunizaje, medido por el altímetro láser LOLA y las cámaras de la LRO.
 * Tres mallas anidadas: 2 km por punto en toda la aproximación, 125 o 250 m cerca y 16 m en Hadley y Taurus-Littrow.
 * x: a la izquierda-norte del rumbo; y: hacia delante. Las alturas van referidas al lugar de alunizaje.
 */
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export class Terrain {
  constructor(buf) {
    const b = new Uint8Array(buf), d = new DataView(b.buffer, b.byteOffset, b.byteLength), n = d.getUint16(4, true); let o = 6; this.levels = [];
    for (let i = 0; i < n; i++) {
      const w = d.getUint16(o, true), h = d.getUint16(o + 2, true), [step, x0, y0, q] = [4, 8, 12, 16].map((k) => d.getFloat32(o + k, true)), m = w * h, H = new Float32Array(m), S = new Uint8Array(m), I = new Int32Array(m); o += 20;
      for (let k = 0; k < m; k++) { // predictor plano: izquierda + arriba - diagonal
        const z = b[o + k] | b[o + m + k] << 8, r = z & 1 ? -(z + 1) / 2 : z / 2, c = k % w, L = c ? 1 : 0, U = k >= w ? w : 0;
        I[k] = r + (L ? I[k - 1] : 0) + (U ? I[k - w] : 0) - (L && U ? I[k - w - 1] : 0); H[k] = I[k] * q;
        S[k] = b[o + 2 * m + k] + (L ? S[k - 1] : 0) + (U ? S[k - w] : 0) - (L && U ? S[k - w - 1] : 0);
      }
      o += 3 * m; this.levels.push({ w, h, step, x0, y0, H, S, half: [w * step / 2, h * step / 2] });
    }
  }
  sample(l, x, y) { const { w, h, H } = l, u = Math.max(0, Math.min(w - 1.001, (x - l.x0) / l.step)), v = Math.max(0, Math.min(h - 1.001, (y - l.y0) / l.step)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * w + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + w] * (1 - a) + H[k + w + 1] * a) * b; }
  /** Altura del suelo en metros sobre la cota del lugar de alunizaje. */
  height(x, y) {
    let v = 0; for (let i = 0; i < this.levels.length; i++) { const l = this.levels[i]; if (!i) { v = this.sample(l, x, y); continue; } const e = 1 - smooth(0.8, 0.97, Math.max(Math.abs(x) / l.half[0], Math.abs(y) / l.half[1])); if (e > 0) v += (this.sample(l, x, y) - v) * e; }
    return v;
  }
}
export async function unpack(buf) { return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(); }
