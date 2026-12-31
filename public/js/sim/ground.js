/*
 * El suelo donde se posa la nave: los cráteres y las rocas que se ven. Es la misma cuenta que hace la tarjeta gráfica (GROUND_F, en view3d.js),
 * punto por punto, para que un cráter que se ve sea un cráter en el que se cae. Coordenadas: las de lm.place(), en metros.
 */
const fr = (x) => x - Math.floor(x), wrap = (n) => ((n % 256) + 256) % 256, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const H = [0, 0, 0, 0];
/** Cuatro números al azar, siempre los mismos para la misma casilla. */
function h4(x, y, s) {
  let a = fr(x * 0.1031 + s * 0.317), b = fr(y * 0.1030 + s * 0.317), c = fr(x * 0.0973 + s * 0.317), d = fr(y * 0.1099 + s * 0.317);
  const k = a * (d + 33.33) + b * (c + 33.33) + c * (a + 33.33) + d * (b + 33.33); a += k; b += k; c += k; d += k;
  H[0] = fr((a + b) * c); H[1] = fr((a + c) * b); H[2] = fr((a + d) * d); H[3] = fr((b + d) * a); return H;
}
/** Profundidad relativa del cuenco, integrada de su pendiente: t es la distancia al centro entre el radio. */
const BOWL = (() => { const n = 180, h = new Float64Array(n + 1); let v = 0; const g = (t) => (t < 1 ? 0.62 * Math.sin(3.14159 * t ** 1.7) : -0.17 * Math.sin(3.14159 * (t - 1) / 0.8) * (1.8 - t) * 1.2); for (let i = n; i > 0; i--) { h[i] = v; v -= g((i - 0.5) / 100) / 100; } h[0] = v; return h; })();
const bowl = (t) => { if (t >= 1.8) return 0; const u = t * 100, i = u | 0; return BOWL[i] + (BOWL[Math.min(180, i + 1)] - BOWL[i]) * (u - i); };

export class Ground {
  /** cell: paso de la malla de relieve medido en este sitio; los cráteres mucho mayores que él ya vienen en el relieve. */
  constructor(terrain, land) { this.terrain = terrain; this.land = land || [0, 0]; this.extra = null; const L = terrain?.levels, step = L ? L[L.length > 2 ? 2 : L.length - 1].step : 1e9; this.oct = []; for (let l = 2; l < 14; l++) { const c = 0.8 * 2 ** l, w = 1 - smooth(1.5, 4, c / step); if (w > 0.02 && c < 5000) this.oct.push([l, c, w]); } }
  /** Los cráteres que tocan un punto: fn(distancia entre radio, radio en metros, frescura, peso). */
  at(y, z, fn, from = 0) {
    if (this.extra) for (const [a, b, R, f] of this.extra) { const t = Math.hypot(y - a, z - b) / R; if (t < 1.8) fn(t, R, f, 1); }
    for (const [l, c, w] of this.oct) { if (c < from) continue; const p = y / c, q = z / c; for (let j = 0; j < 2; j++) { const a = p + j * 0.5, b = q + j * 0.5, h = h4(wrap(Math.floor(a)), wrap(Math.floor(b)), l + j * 7); if (h[3] >= 0.5) continue;
      const r = 0.05 + 0.21 * h[2] ** 3, k = 1 - 3.5 * r, dx = fr(a) - 0.5 - (h[0] - 0.5) * k, dy = fr(b) - 0.5 - (h[1] - 0.5) * k, t = Math.hypot(dx, dy) / r; if (t < 1.8) fn(t, r * c, (h[3] / 0.5) ** 2, w); } }
  }
  /** Altura fina: cuánto baja o sube el suelo por los cráteres, en metros. */
  fine(y, z) { let h = 0; this.at(y, z, (t, R, f, w) => { h += bowl(t) * R * (0.22 + 0.78 * f) * w; }); return h; }
  height(y, z) { return this.fine(y, z) + (this.terrain ? this.terrain.height(y - this.land[0], z - this.land[1]) : 0); }
  /** Las rocas de una casilla de 9 metros: [y, z, tamaño, giro] o nada. Junto a los cráteres jóvenes y grandes hay muchas más, y mayores. */
  rock(I, J) {
    const u = noise(I, J, 1), y = (I + noise(I, J, 2)) * 9, z = (J + noise(I, J, 3)) * 9; let k = 0; this.at(y, z, (t, R, f) => { if (R > 9 && f > 0.55 && t < 1.7) k = Math.max(k, (f - 0.4) * (t < 1 ? 0.7 : 1 - (t - 1) / 0.9)); }, 25);
    if (u > 0.36 + k) return null; return [y, z, 0.07 + (0.6 + 1.7 * k) * noise(I, J, 4) ** (k > 0.1 ? 3 : 6), noise(I, J, 5) * 6.3];
  }
  /** ¿Se puede posar aquí? Pendiente entre las cuatro patas, bulto o roca bajo la tobera, y el motivo si no se puede. yaw: hacia dónde mira la nave. */
  site(y, z, yaw = 0) {
    const P = 4.6, s = Math.sin(yaw) * P, c = Math.cos(yaw) * P, a = this.height(y + s, z + c), b = this.height(y - s, z - c), d = this.height(y + c, z - s), e = this.height(y - c, z + s), m = this.height(y, z);
    const slope = Math.atan(Math.hypot(a - b, d - e) / (2 * P)) * 57.29578, twist = Math.abs(a + b - d - e) / 2, bump = m - (a + b + d + e) / 4; let rock = 0; const I = Math.floor(y / 9), J = Math.floor(z / 9);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const r = this.rock(I + i, J + j); if (r && Math.hypot(r[0] - y, r[1] - z) < P + 0.9) rock = Math.max(rock, r[2]); }
    const why = slope > 10 || twist > 1.1 ? 'crater' : rock > 0.55 ? 'rock' : bump > 0.6 ? 'bump' : slope > 6 || rock > 0.4 || twist > 0.7 ? 'fair' : 'good';
    return { slope, twist, bump, rock, why, ok: why === 'good' || why === 'fair', cost: slope / 10 + twist + Math.max(0, bump) + rock * 1.2 };
  }
  /** Radio del cráter en el que está un punto, o 0. */
  inside(y, z) { let R = 0; this.at(y, z, (t, r, f) => { if (t < 0.9 && f > 0.15) R = Math.max(R, r); }); return R; }
  /** Un sitio llano y con margen alrededor, el más cercano a donde se va. */
  find(y, z, reach = 260, from = 0, margin = 5) {
    for (let r = from; r <= reach; r += 9) { const n = Math.max(1, Math.round(2 * Math.PI * r / 11)); let best = null; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, Y = y + Math.sin(a) * r, Z = z + Math.cos(a) * r, q = this.site(Y, Z); if (q.why !== 'good') continue; let cost = q.cost; for (let k = 0; k < 4 && cost < 9; k++) { const e = this.site(Y + [margin, -margin, 0, 0][k], Z + [0, 0, margin, -margin][k]); cost += e.ok ? e.cost * 0.3 : 9; } if (cost < 9 && (!best || cost < best.cost)) best = { y: Y, z: Z, cost, r }; } if (best) return best; } return null;
  }
}
const noise = (i, j, k) => { let x = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177) | 0; x = Math.imul(x ^ (x >>> 13), 1274126177); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
export const SITE = { good: 'llano', fair: 'pasable', crater: 'cráter', rock: 'rocas', bump: 'bulto' };
