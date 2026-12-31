import * as T from '../../vendor/three.module.min.js';
import { Kit, box, cyl, ball } from './view3d.js';

/*
 * Después de alunizar: dos astronautas, la bandera, las huellas y, en los tres últimos vuelos, el coche lunar.
 * Todo se mide desde la nave: x a la derecha y z hacia delante, en metros y a ras de suelo.
 */
const { PI, sin, cos, abs } = Math;

function flagTexture() {
  const c = document.createElement('canvas'); c.width = 380; c.height = 200; const g = c.getContext('2d');
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#f1ede2' : '#a8202f'; g.fillRect(0, i * 200 / 13, 380, 200 / 13 + 1); }
  g.fillStyle = '#26315f'; g.fillRect(0, 0, 152, 7 * 200 / 13); g.fillStyle = '#f1ede2';
  for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) { const x = 12.7 * (1 + 2 * k + (r % 2)), y = 10.8 * (r + 1); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, q = i % 2 ? 1.9 : 4.7; g.lineTo(x + cos(a) * q, y + sin(a) * q); } g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
function astronaut(M, mat, salute, sit) {
  const k = new Kit(), W = mat.suit, G = mat.boot;
  for (const s of [-1, 1]) {
    if (sit) { k.rod(W, [s * 0.12, 0.93, 0], [s * 0.14, 0.97, 0.44], 0.125, 10); k.add(W, ball(0.115, 10, 8), [s * 0.14, 0.97, 0.44]); k.rod(W, [s * 0.14, 0.97, 0.44], [s * 0.14, 0.6, 0.62], 0.1, 10); k.add(G, box(0.17, 0.12, 0.32), [s * 0.14, 0.55, 0.68]);
      k.add(W, ball(0.13, 10, 8), [s * 0.25, 1.4, 0]); k.rod(W, [s * 0.25, 1.4, 0], [s * 0.34, 1.14, 0.12], 0.09, 10); k.rod(W, [s * 0.34, 1.14, 0.12], [s * 0.22, 1.08, 0.42], 0.078, 10); k.add(G, ball(0.082, 10, 8), [s * 0.22, 1.08, 0.42]); continue; }
    k.rod(W, [s * 0.13, 0.12, 0], [s * 0.12, 0.52, 0.05], 0.105, 10); k.add(W, ball(0.115, 10, 8), [s * 0.12, 0.52, 0.05]); k.rod(W, [s * 0.12, 0.52, 0.05], [s * 0.11, 0.92, 0], 0.125, 10); k.add(G, box(0.17, 0.12, 0.34), [s * 0.13, 0.06, 0.05]);
    const el = salute && s > 0 ? [0.5, 1.42, 0.16] : [s * 0.4, 1.12, 0.1], ha = salute && s > 0 ? [0.2, 1.68, 0.24] : [s * 0.36, 0.95, 0.33];
    k.add(W, ball(0.13, 10, 8), [s * 0.25, 1.4, 0]); k.rod(W, [s * 0.25, 1.4, 0], el, 0.09, 10); k.add(W, ball(0.092, 10, 8), el); k.rod(W, el, ha, 0.078, 10); k.add(G, ball(0.082, 10, 8), ha);
  }
  k.add(W, ball(0.27, 16, 12), [0, 1.02, 0], [0, 0, 0], [0.92, 0.75, 0.74]); k.add(W, cyl(0.235, 0.235, 0.42, 16), [0, 1.24, 0], [0, 0, 0], [1.05, 1, 0.8]); k.add(W, ball(0.25, 16, 10), [0, 1.43, 0], [0, 0, 0], [1, 0.55, 0.8]);
  k.add(M.white, ball(0.2, 20, 16), [0, 1.68, 0.01]); k.add(mat.visor, ball(0.185, 20, 14), [0, 1.685, 0.045], [0, 0, 0], [0.95, 0.88, 1]);
  k.add(W, box(0.48, 0.66, 0.25), [0, 1.33, -0.3]); k.add(W, box(0.46, 0.2, 0.23), [0, 1.78, -0.29]); k.add(M.alu, box(0.24, 0.17, 0.11), [0, 1.27, 0.24]); k.rod(M.dark, [0.17, 1.86, -0.3], [0.17, 2.12, -0.3], 0.008, 4);
  return k.build();
}
/** El que lleva el jugador: con piernas y brazos sueltos, para que ande. */
function walker(M, mat) {
  const W = mat.suit, G = mat.boot, parts = [], add = (k, p) => { const g = k.build(); g.position.set(...p); parts.push(g); return g; }, t = new Kit();
  t.add(W, ball(0.27, 16, 12), [0, 1.02, 0], [0, 0, 0], [0.92, 0.75, 0.74]); t.add(W, cyl(0.235, 0.235, 0.42, 16), [0, 1.24, 0], [0, 0, 0], [1.05, 1, 0.8]); t.add(W, ball(0.25, 16, 10), [0, 1.43, 0], [0, 0, 0], [1, 0.55, 0.8]); t.add(M.white, ball(0.2, 20, 16), [0, 1.68, 0.01]); t.add(mat.visor, ball(0.185, 20, 14), [0, 1.685, 0.045], [0, 0, 0], [0.95, 0.88, 1]); t.add(W, box(0.48, 0.66, 0.25), [0, 1.33, -0.3]); t.add(W, box(0.46, 0.2, 0.23), [0, 1.78, -0.29]); t.add(M.alu, box(0.24, 0.17, 0.11), [0, 1.27, 0.24]); t.add(mat.red, box(0.5, 0.05, 0.255), [0, 1.62, -0.3]); add(t, [0, 0, 0]);
  for (const s of [-1, 1]) { const k = new Kit(); k.rod(W, [0, 0, 0], [0, -0.4, 0.04], 0.125, 10); k.add(W, ball(0.115, 10, 8), [0, -0.4, 0.04]); k.rod(W, [0, -0.4, 0.04], [0, -0.8, 0], 0.105, 10); k.add(G, box(0.17, 0.12, 0.34), [0, -0.86, 0.05]); add(k, [s * 0.12, 0.92, 0]); }
  for (const s of [-1, 1]) { const k = new Kit(); k.add(W, ball(0.13, 10, 8), [0, 0, 0]); k.rod(W, [0, 0, 0], [s * 0.13, -0.27, 0.06], 0.09, 10); k.add(W, ball(0.092, 10, 8), [s * 0.13, -0.27, 0.06]); k.rod(W, [s * 0.13, -0.27, 0.06], [s * 0.1, -0.44, 0.27], 0.078, 10); k.add(G, ball(0.082, 10, 8), [s * 0.1, -0.44, 0.27]); add(k, [s * 0.25, 1.4, 0]); }
  const g = new T.Group(); g.add(...parts); g.parts = parts; return g;
}
/** Los instrumentos de las estaciones ALSEP, simplificados. */
function gear(k, M, mat) {
  const legs = (o, h, r = 0.22) => { for (const a of [0, 2.1, 4.2]) o.rod(M.alu, [0, h, 0], [sin(a) * r, 0, cos(a) * r], 0.012, 5); return o; }, st = k().add(M.gold, box(0.62, 0.3, 0.68), [0, 0.32, 0]).add(M.white, box(0.72, 0.03, 0.78), [0, 0.62, 0]).rod(M.alu, [0.22, 0.6, 0.2], [0.22, 1.25, 0.2], 0.014, 5).rod(M.white, [0.22, 1.25, 0.2], [0.5, 1.6, 0.35], 0.03, 8);
  for (const [a, b] of [[-0.3, -0.33], [0.3, -0.33], [-0.3, 0.33], [0.3, 0.33]]) st.rod(M.alu, [a, 0.15, b], [a, 0.62, b], 0.01, 4);
  const rtg = k().add(M.dark, cyl(0.16, 0.16, 0.46, 14), [0, 0.32, 0]).add(M.alu, box(0.5, 0.04, 0.5), [0, 0.05, 0]); for (let i = 0; i < 8; i++) rtg.add(M.black, box(0.02, 0.42, 0.15), [sin(i * PI / 4) * 0.23, 0.32, cos(i * PI / 4) * 0.23], [0, i * PI / 4, 0]);
  const mag = legs(k().add(M.gold, box(0.26, 0.2, 0.26), [0, 0.5, 0]), 0.42, 0.3); for (const a of [0.3, 2.4, 4.5]) mag.rod(M.white, [0, 0.55, 0], [sin(a) * 0.85, 0.95, cos(a) * 0.85], 0.012, 5).add(M.white, cyl(0.045, 0.045, 0.16, 10), [sin(a) * 0.85, 0.98, cos(a) * 0.85]);
  const heat = k().add(M.white, box(0.26, 0.24, 0.24), [0, 0.12, 0]); for (const s of [-1.1, 1.1]) heat.rod(M.dark, [s, 0, 0.3], [s, 0.62, 0.3], 0.018, 6).rod(M.gold, [0, 0.06, 0], [s, 0.03, 0.3], 0.008, 4);
  const mortar = k().add(M.gold, box(0.4, 0.3, 0.34), [0, 0.2, 0], [-0.5, 0, 0]); for (const x of [-0.12, -0.04, 0.04, 0.12]) mortar.rod(M.dark, [x, 0.24, 0.05], [x, 0.58, 0.28], 0.032, 8);
  const geo = k(); for (let i = 0; i < 3; i++) geo.rod(M.alu, [i * 1.3 - 1.3, 0, 0], [i * 1.3 - 1.3, 0.45, 0], 0.008, 4).add(mat.red || M.amber, box(0.16, 0.1, 0.005), [i * 1.3 - 1.22, 0.4, 0]); geo.rod(M.dark, [-1.3, 0.012, 0], [1.3, 0.012, 0], 0.008, 4);
  const drop = k().rod(M.alu, [-0.15, 0.02, 0], [0.15, 0.02, 0.04], 0.016, 6).add(M.dark, box(0.05, 0.05, 0.12), [0.15, 0.03, 0.04]).add(M.white, box(0.2, 0.004, 0.035), [0, 0.012, 0.25], [0, 0.4, 0]);
  return { station: st.build(), rtg: rtg.build(), mag: mag.build(), heat: heat.build(), mortar: mortar.build(), geo: geo.build(), drop: drop.build(), ion: legs(k().add(M.white, box(0.24, 0.32, 0.12), [0, 0.52, 0]), 0.4).add(M.gold, box(0.12, 0.12, 0.16), [0.55, 0.06, 0.1]).build(), wind: legs(k().add(M.white, box(0.3, 0.28, 0.26), [0, 0.5, 0]), 0.4).build(), part: legs(k().add(M.gold, box(0.26, 0.2, 0.28), [0, 0.28, 0]).add(M.dark, box(0.18, 0.02, 0.2), [0, 0.39, 0]), 0.2).build(), grav: legs(k().add(M.gold, cyl(0.15, 0.15, 0.36, 16), [0, 0.4, 0]).add(M.white, box(0.5, 0.02, 0.5), [0, 0.68, 0], [0.35, 0, 0]), 0.3).build(), mass: k().add(M.white, box(0.32, 0.34, 0.18), [0, 0.2, 0]).add(M.alu, cyl(0.03, 0.05, 0.14, 8), [0, 0.43, 0]).build(), uv: legs(k().add(M.gold, cyl(0.16, 0.2, 0.55, 18), [0, 1.05, 0], [0.7, 0, 0]), 0.9, 0.42).build(), charge: k().add(M.white, box(0.24, 0.14, 0.24), [0, 0.07, 0]).rod(M.alu, [0, 0.14, 0], [0, 0.95, 0], 0.008, 4).build() };
}
/** Lo que se va dejando por el suelo. */
function props(M, mat) {
  const k = () => new Kit(), seis = k().add(M.gold, box(0.5, 0.3, 0.4), [0, 0.2, 0]).add(M.black, box(0.9, 0.04, 0.55), [-0.72, 0.5, 0], [0, 0, 0.5]).add(M.black, box(0.9, 0.04, 0.55), [0.72, 0.5, 0], [0, 0, -0.5]).rod(M.alu, [0, 0.3, 0.1], [0, 1, 0.1], 0.012, 5).add(mat.dish, cyl(0.09, 0.09, 0.03, 12), [0, 1, 0.1]), L = k().add(M.alu, box(0.66, 0.07, 0.62), [0, 0.38, 0], [0.55, 0, 0]).rod(M.alu, [-0.28, 0, 0.2], [-0.28, 0.25, 0.2], 0.015, 5).rod(M.alu, [0.28, 0, 0.2], [0.28, 0.25, 0.2], 0.015, 5).rod(M.alu, [0, 0, -0.25], [0, 0.5, -0.25], 0.015, 5);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) L.add(mat.glass, cyl(0.036, 0.036, 0.03, 8), [-0.26 + i * 0.104, 0.42 - (j - 2.5) * 0.051, (j - 2.5) * 0.085 + 0.02], [0.55, 0, 0]);
  return { seis: seis.build(), laser: L.build(), ...gear(k, M, mat), foil: k().rod(M.alu, [0, 0, 0], [0, 1.55, 0], 0.014, 6).add(mat.foil, box(0.3, 1.35, 0.008), [0.16, 0.86, 0]).build(), sample: k().add(mat.rock, new T.DodecahedronGeometry(0.17, 0), [0, 0.1, 0], [0.4, 0.7, 0], [1.2, 0.75, 1]).build() };
}
function rover(M, mat) {
  const k = new Kit();
  k.add(M.alu, box(1.25, 0.1, 2.5), [0, 0.52, 0]); k.add(M.gold, box(1.1, 0.24, 0.7), [0, 0.68, 1.02]); k.add(M.white, box(1, 0.5, 0.35), [0, 0.86, -1.15]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { k.add(mat.wire, new T.TorusGeometry(0.33, 0.085, 8, 22), [x * 0.92, 0.41, z * 1.14], [0, PI / 2, 0]); k.add(M.alu, cyl(0.15, 0.15, 0.17, 12), [x * 0.92, 0.41, z * 1.14], [0, 0, PI / 2]); k.add(mat.fender, new T.CylinderGeometry(0.5, 0.5, 0.26, 12, 1, true, -0.95, 1.9), [x * 0.92, 0.41, z * 1.14], [0, 0, PI / 2]); k.rod(M.dark, [x * 0.55, 0.5, z * 0.95], [x * 0.92, 0.41, z * 1.14], 0.03); }
  for (const x of [-0.36, 0.36]) { k.add(mat.suit, box(0.5, 0.05, 0.46), [x, 0.86, -0.18]); k.add(mat.suit, box(0.5, 0.56, 0.05), [x, 1.14, -0.44], [-0.16, 0, 0]); for (const s of [-0.22, 0.22]) k.rod(M.alu, [x + s, 0.55, -0.18], [x + s, 0.86, -0.18], 0.014, 4); }
  k.add(M.dark, box(0.3, 0.26, 0.2), [0, 1.05, 0.5]); k.rod(M.dark, [0, 0.6, 0.55], [0, 0.95, 0.5], 0.03); k.rod(M.alu, [-0.35, 0.75, 1.15], [-0.35, 2.15, 1.15], 0.016, 5); k.add(mat.dish, new T.SphereGeometry(0.62, 20, 6, 0, 2 * PI, 0, 0.82), [-0.35, 1.82, 1.15], [0.5, 0, 0]); k.add(M.gold, box(0.22, 0.2, 0.3), [0.4, 1.12, 1.18]); k.rod(M.alu, [0.4, 0.75, 1.18], [0.4, 1.05, 1.18], 0.02, 5);
  return k.build();
}
export class Surface {
  constructor(H) {
    this.H = H; const M = H.M, S = (o) => new T.MeshStandardMaterial({ roughness: 0.85, envMap: M.white.envMap, envMapIntensity: 0.8, ...o });
    const mat = { suit: S({ color: 0xdedbd2 }), boot: S({ color: 0x8b8f95 }), visor: S({ color: 0xc88a2c, metalness: 0.9, roughness: 0.14, envMapIntensity: 1.8 }), wire: S({ color: 0x9a9c9c, metalness: 0.5, roughness: 0.6 }), fender: S({ color: 0xc07a3a, side: T.DoubleSide }), dish: S({ color: 0xcbb070, metalness: 0.6, roughness: 0.45, side: T.DoubleSide }), red: S({ color: 0xb3261c }), glass: S({ color: 0xbfd8e6, metalness: 0.4, roughness: 0.1 }), foil: S({ color: 0xd9dcdd, metalness: 0.85, roughness: 0.3, side: T.DoubleSide }), rock: S({ color: 0x6d675c, flatShading: true }) };
    this.g = new T.Group(); H.s.add(this.g); this.men = [astronaut(M, mat, true), astronaut(M, mat, false)];
    const f = new T.PlaneGeometry(1.52, 0.91, 40, 12), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.76, y = 0.455 - p.getY(i); p.setZ(i, sin(x * 9 + y * 2) * 0.035 * (0.35 + y) + sin(x * 3.1) * 0.05 * y); } f.computeVertexNormals();
    this.flag = new Kit().rod(M.chrome, [0, 0, 0], [0, 2.35, 0], 0.013, 8).rod(M.chrome, [0, 2.32, 0], [1.53, 2.32, 0], 0.009, 6).add(S({ map: flagTexture(), side: T.DoubleSide }), f, [0.76, 1.86, 0]).build();
    this.car = rover(M, mat); this.riders = [-0.36, 0.36].map((x) => { const r = astronaut(M, mat, false, true); r.position.set(x, -0.04, -0.2); return r; }); H.s.add(this.car, ...this.riders);
    this.items = [...this.men, this.flag, this.car, ...this.riders]; this.g.add(...this.men, this.flag);
    // polvo de las ruedas: sin aire, cada grano cae en parábola
    const N = 260, dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3).fill(-1e5), 3)); this.dust = new T.Points(dg, new T.PointsMaterial({ map: H.tex, color: 0xa39d8f, size: 0.34, transparent: true, opacity: 0.4, depthWrite: false })); this.dust.frustumCulled = false; H.s.add(this.dust); this.grains = Array.from({ length: N }, () => ({ p: [0, -1e5, 0], v: [0, 0, 0], on: false })); this.gi = 0; this.shadows = this.items.map((x) => H.shade(x));
    const q = new T.CircleGeometry(0.5, 10).rotateX(-PI / 2); this.prints = new T.InstancedMesh(q, new T.MeshBasicMaterial({ color: 0x15130f, transparent: true, opacity: 0.42, depthWrite: false }), 260); this.prints.renderOrder = -3; this.prints.frustumCulled = false; this.g.add(this.prints);
    this.me = walker(M, mat); this.me.visible = false; H.s.add(this.me); this.meSh = this.me.parts.map((x) => H.shade(x)); this.kinds = props(M, mat); this.left = [];
    this.stick = new Kit().rod(M.alu, [0, 0, 0], [0, -1.1, 0], 0.012, 6).add(M.alu, box(0.09, 0.07, 0.035), [0.03, -1.1, 0]).build(); this.stick.visible = false; H.s.add(this.stick); this.white = new T.Mesh(ball(0.045, 14, 10), new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0x777777 })); this.white.visible = false; H.s.add(this.white);
    this.steps = new T.InstancedMesh(q, this.prints.material, 380); this.steps.count = 0; this.steps.renderOrder = -3; this.steps.frustumCulled = false; H.s.add(this.steps);
    const m = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), way = [[0, 4.6], [1.2, 6.4], [-1.4, 7.6], [-3.3, 7.9], [-2.4, 9.8], [1.4, 9.2], [3.6, 7.4], [1.8, 5.8], [0.4, 5]], tot = 260; let n = 0;
    for (let lap = 0; lap < 4; lap++) for (let i = 0; i < way.length; i++) { const a = way[i], b = way[(i + 1) % way.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), A = Math.atan2(b[0] - a[0], b[1] - a[1]); for (let d = 0; d < L && n < tot; d += 0.62, n++) { const j = (k) => ((Math.sin(n * 12.9898 + k * 78.233) * 43758.5) % 1) * 0.55, s = n % 2 ? 0.13 : -0.13; m.compose(new T.Vector3(a[0] + (b[0] - a[0]) * d / L + cos(A) * s + j(1), 0.02, a[1] + (b[1] - a[1]) * d / L - sin(A) * s + j(2)), Q.setFromAxisAngle(Y, A + j(3) * 0.4), new T.Vector3(0.14, 1, 0.32)); this.prints.setMatrixAt(n, m); } } this.prints.count = n;
  }
  /** Quita lo que haya puesto el jugador. on: empieza un paseo, sin bandera ni compañero en medio. */
  clear(on) { for (const p of this.left) { this.H.s.remove(p.g, p.s); } this.left = []; this.flagAt = null; this.solo = !!on; this.noFlag = !!on; this.stick.visible = this.white.visible = this.me.visible = false; this.golf = null; this.steps.count = 0; for (const s of this.meSh) s.visible = false; }
  place(kind, x, z, yaw, task) {
    if (kind === 'flag') { this.noFlag = false; this.flagAt = [x, z]; return; } if (kind === 'rock') { const i = this.left.findIndex((p) => p.task && p.x === x && p.z === z); if (i >= 0) { const p = this.left.splice(i, 1)[0]; this.H.s.remove(p.g, p.s); } return; }
    const src = this.kinds[kind]; if (!src) return; const g = src.clone(); g.rotation.y = kind === 'laser' ? 0.6 : yaw; const s = this.H.shade(g); this.H.s.add(g); this.left.push({ g, s, x, z, task });
  }
  tee(p, yaw, field) { this.golf = { p, yaw, field, sw: 0 }; }
  club(sw, yaw) { if (this.golf) Object.assign(this.golf, { sw, yaw }); }
  ball(p) { this.white.visible = true; this.white.position.set(...p); const d = this.white.position.distanceTo(this.H.cam.position); this.white.scale.setScalar(Math.max(1, d / 9)); }
  /** El astronauta del jugador, andando o con el palo. */
  hero(d, gnd, t) {
    const [body, l1, l2, a1, a2] = this.me.parts, G = this.golf; this.me.visible = !!(d?.foot || G) && !(d?.foot && this.H.mode === 'window'); if (!this.me.visible) { for (const s of this.meSh) s.visible = false; this.stick.visible = false; return; }
    let x, z, y, yaw, lean = 0, s = 0, A = 0; if (G) { [x, z] = G.p; yaw = G.yaw + PI / 2; x -= sin(yaw) * 0.72; z -= cos(yaw) * 0.72; y = gnd + G.field(x, z); lean = 0.22; } else { ({ x, z, yaw } = d); y = gnd + d.y; s = sin(d.phase) * Math.min(0.62, 0.2 + abs(d.v) * 0.24) * Math.min(1, abs(d.v) * 3); lean = 0.08 + d.v * 0.09; if (d.air > 0.12) { s *= 0.6; A = -0.5; } }
    this.me.position.set(x, y, z); this.me.rotation.set(lean, yaw, 0, 'YXZ'); l1.rotation.x = s; l2.rotation.x = -s; a1.rotation.x = -s * 0.5 + A; a2.rotation.x = s * 0.5 + A; a1.rotation.z = a2.rotation.z = 0;
    this.stick.visible = !!G; if (G) { const k = G.sw; a1.rotation.x = 0.1; a2.rotation.set(-0.5, 0, -k * 0.7); this.stick.position.set(x + sin(yaw) * 0.42, y + 1.12, z + cos(yaw) * 0.42); this.stick.rotation.set(-0.3, yaw, k, 'YXZ'); }
    this.me.updateMatrixWorld(true); const g = d?.foot ? gnd + d.height(x, z) + 0.02 : y + 0.02; this.me.parts.forEach((p, i) => this.H.project(this.meSh[i], p, g, true));
    if (d?.fresh) { d.fresh = false; const m = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0); d.prints.forEach(([a, b, c], i) => { m.compose(new T.Vector3(a, d.height(a, b) + 0.025, b), Q.setFromAxisAngle(Y, c), new T.Vector3(0.15, 1, 0.33)); this.steps.setMatrixAt(i, m); }); this.steps.count = d.prints.length; this.steps.instanceMatrix.needsUpdate = true; } this.steps.position.y = gnd;
  }
  /** fwd: hacia dónde mira la nave, en horizontal. gnd: altura del suelo. */
  draw(on, craft, fwd, gnd, t, drive, dt) {
    this.g.visible = this.dust.visible = on; this.steps.visible = on; if (!on) { this.me.visible = this.white.visible = this.stick.visible = false; for (const s of this.meSh) s.visible = false; for (const p of this.left) p.g.visible = p.s.visible = false; this.car.visible = this.riders[0].visible = this.riders[1].visible = false; for (const s of this.shadows) s.visible = false; return; }
    this.g.position.set(0, gnd, 0); this.g.rotation.y = Math.atan2(fwd.x, fwd.z);
    const [a, b] = this.men; this.flag.position.set(-3.4, 0, 8); this.flag.rotation.y = PI / 2 + 0.5; a.position.set(-2.5, 0, 7.6); a.rotation.y = -1.2;
    // el otro va y viene a saltos: seis veces menos peso, medio segundo largo en el aire
    const w = t * 0.09, u = [2.2 + cos(w) * 1.9, 7.4 + sin(w * 2) * 1.3], hop = abs(sin(t * 1.9)); b.position.set(u[0], hop * 0.14, u[1]); b.rotation.y = Math.atan2(-sin(w) * 1.9, cos(w * 2) * 2.6); b.rotation.x = 0.1;
    this.car.visible = (craft.flight || 11) >= 15; const car = drive && !drive.foot ? drive : null; this.men[0].visible = !car && !this.solo; this.men[1].visible = !car; this.flag.visible = !this.noFlag; this.prints.visible = !this.solo; for (const r of this.riders) r.visible = !!car; if (this.flagAt) { const A = this.g.rotation.y, [x, z] = this.flagAt; this.flag.position.set(x * cos(A) - z * sin(A), drive?.height ? drive.height(x, z) : 0, x * sin(A) + z * cos(A)); } if (this.solo) { this.men[1].position.x += 9; this.men[1].position.z += 3; } this.hero(drive, gnd, t); for (const p of this.left) { const h = drive?.height || this.golf?.field, y = gnd + (h ? h(p.x, p.z) : 0); p.g.visible = true; p.g.position.set(p.x, y, p.z); p.g.updateMatrixWorld(true); this.H.project(p.s, p.g, y + 0.02, true); }
    const q = car || this.park(this.g.rotation.y), y = gnd + (car ? car.y : 0); this.car.position.set(q.x, y, q.z); this.car.rotation.set(-(q.pitch || 0), q.yaw, -(q.roll || 0), 'YXZ');
    if (car) { this.car.updateMatrixWorld(true); this.riders.forEach((r, i) => { r.position.set(i ? 0.36 : -0.36, -0.04, -0.2).applyMatrix4(this.car.matrixWorld); r.quaternion.copy(this.car.quaternion); }); }
    this.spray(car, gnd, dt || 0); this.g.updateMatrixWorld(true); this.items.forEach((x, i) => this.H.project(this.shadows[i], x, i < 3 ? gnd : gnd + (car ? car.height(q.x, q.z) + 0.02 : 0), x.visible));
  }
  /** Dónde está aparcado el coche, en la escena. */
  park(A) { const [x, z] = [5.2, 5.4]; return { x: x * cos(A) + z * sin(A), z: -x * sin(A) + z * cos(A), yaw: A - 0.7 }; }
  spray(d, gnd, dt) {
    const a = this.dust.geometry.attributes.position;
    if (d && dt > 0 && abs(d.v) > 0.6 && !d.air) for (let i = 0, n = Math.min(8, Math.ceil(dt * 90 * abs(d.v) / 3)); i < n; i++) { const g = this.grains[this.gi++ % this.grains.length], s = Math.random() < 0.5 ? -0.92 : 0.92, b = Math.random() < 0.3 ? 1.1 : -1.2, fx = sin(d.yaw), fz = cos(d.yaw), r = () => Math.random() - 0.5; g.on = true; g.p = [d.x + fx * b + fz * s, gnd + d.y + 0.08, d.z + fz * b - fx * s]; const k = -d.v * (0.25 + Math.random() * 0.5); g.v = [fx * k + r() * 0.7, 0.4 + Math.random() * 0.45 * abs(d.v), fz * k + r() * 0.7]; g.y = g.p[1] - 0.1; }
    this.grains.forEach((g, i) => { if (g.on) { g.v[1] -= 1.62 * dt; for (let j = 0; j < 3; j++) g.p[j] += g.v[j] * dt; if (g.p[1] < g.y || !d) { g.on = false; g.p[1] = -1e5; } } a.setXYZ(i, ...g.p); }); a.needsUpdate = true;
  }
}
