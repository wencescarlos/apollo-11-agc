import { OMEGA } from '../sim/lm.js';
import { rotateBasis, tmv, unit, dot, cross, mulS, add, sub, len } from '../sim/math.js';

// ---- Modelos de alambre con caras planas ----------------------------------------------------
const box = (x0, x1, y0, y1, z0, z1, c) => {
  const v = (a, b, d) => [a ? x1 : x0, b ? y1 : y0, d ? z1 : z0];
  return [[v(0,0,0),v(0,1,0),v(0,1,1),v(0,0,1)],[v(1,0,0),v(1,0,1),v(1,1,1),v(1,1,0)],[v(0,0,0),v(0,0,1),v(1,0,1),v(1,0,0)],
    [v(0,1,0),v(1,1,0),v(1,1,1),v(0,1,1)],[v(0,0,0),v(1,0,0),v(1,1,0),v(0,1,0)],[v(0,0,1),v(0,1,1),v(1,1,1),v(1,0,1)]].map((p) => ({ p, c }));
};
const frustum = (x0, r0, x1, r1, n, c, ph = 0, caps = true) => {
  const ring = (x, r) => Array.from({ length: n }, (_, i) => { const a = ph + i / n * 2 * Math.PI; return [x, r * Math.sin(a), r * Math.cos(a)]; });
  const a = ring(x0, r0), b = ring(x1, r1), f = [];
  for (let i = 0; i < n; i++) f.push({ p: [a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]], c });
  if (caps) f.push({ p: a, c }, { p: b, c });
  return f;
};
const GOLD = [196, 152, 74], GREY = [172, 176, 174], DARK = [70, 74, 74], BLACK = [40, 43, 44], SILVER = [190, 196, 198];
const at = (faces, dy, dz) => faces.map((f) => ({ c: f.c, p: f.p.map((v) => [v[0], v[1] + dy, v[2] + dz]) }));
function lmModel(staged) {
  const o = staged ? -1.2 : 0, f = [];
  if (!staged) {
    f.push(...frustum(-1.7, 2.05, -0.1, 2.05, 8, GOLD, Math.PI / 8), ...frustum(-2.9, 0.78, -1.7, 0.3, 10, DARK, 0, false));
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a);
      const leg = (x0, r0, x1, r1, w) => ({ c: GOLD, p: [[x0, r0 * s - w * c, r0 * c + w * s], [x0, r0 * s + w * c, r0 * c - w * s], [x1, r1 * s + w * c, r1 * c - w * s], [x1, r1 * s - w * c, r1 * c + w * s]] });
      f.push(leg(-0.2, 2.0, -2.95, 4.1, 0.1), leg(-1.6, 2.0, -2.0, 3.35, 0.08), ...at(frustum(-3.0, 0.47, -2.9, 0.4, 8, GOLD), 4.15 * s, 4.15 * c));
    }
  }
  f.push(...box(o, o + 2.1, -1.15, 1.15, -0.9, 1.1, GREY));                                      // cabina
  f.push(...box(o + 0.1, o + 1.9, -0.9, 0.9, 1.1, 1.75, SILVER), ...box(o + 0.2, o + 1.7, -0.75, 0.75, -1.9, -0.9, DARK));
  f.push(...at(frustum(o + 0.1, 0.65, o + 1.4, 0.65, 8, GREY), -1.6, 0), ...at(frustum(o + 0.1, 0.65, o + 1.4, 0.65, 8, GREY), 1.6, 0));
  for (const s of [-1, 1]) f.push({ c: BLACK, p: [[o + 1.55, s * 0.25, 1.77], [o + 1.55, s * 0.85, 1.77], [o + 0.95, s * 0.35, 1.77]] });
  f.push(...frustum(o + 2.1, 0.45, o + 2.4, 0.4, 8, DARK));
  if (staged) f.push(...frustum(o - 0.7, 0.42, o, 0.15, 8, DARK, 0, false));
  for (const y of [-1, 1]) for (const z of [-1, 1]) f.push(...box(o + 0.75, o + 1.15, y * 1.68 - 0.14, y * 1.68 + 0.14, z * 1.68 - 0.14, z * 1.68 + 0.14, SILVER));
  return f;
}
const csmModel = () => [...frustum(-3.7, 1.95, 3.7, 1.95, 14, SILVER), ...frustum(3.7, 1.95, 7.1, 0.35, 14, GREY), ...frustum(-6.6, 1.25, -3.7, 0.4, 12, DARK, 0, false)];

// ---- Suelo: cráteres repartidos por celdas, reproducibles ------------------------------------
const hash = (l, i, j, k) => {
  let h = Math.imul(l * 374761393 + i * 668265263 ^ j * 1274126177, 1103515245) + k * 12345 | 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const SUN = unit([0.19, 0.06, -0.98]);      // 11 grados sobre el horizonte, a la espalda del Eagle
const STARS = Array.from({ length: 260 }, (_, i) => { const a = hash(9, i, 1, 1) * 2 * Math.PI, z = hash(9, i, 2, 2) * 2 - 1, r = Math.sqrt(1 - z * z); return [z, r * Math.cos(a), r * Math.sin(a), hash(9, i, 3, 3)]; });

export class View {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.mode = 'auto'; this.models = {}; }
  fit() {
    const d = Math.min(2, devicePixelRatio || 1), w = this.c.clientWidth, h = this.c.clientHeight;
    if (this.c.width !== Math.round(w * d) || this.c.height !== Math.round(h * d)) { this.c.width = Math.round(w * d); this.c.height = Math.round(h * d); }
    this.g.setTransform(d, 0, 0, d, 0, 0); this.w = w; this.h = h;
  }
  proj(p) { // punto en metros respecto a la nave, ejes locales [arriba, norte, avance]
    const q = sub(p, this.eye), z = dot(q, this.fwd);
    if (z < 0.05) return null;
    const k = this.f / z;
    return [this.w * this.cx + dot(q, this.right) * k, this.h / 2 - dot(q, this.up) * k, z];
  }
  look(eye, fwd, upHint, fov) {
    this.eye = eye; this.fwd = unit(fwd); this.right = unit(cross(this.fwd, upHint)); this.up = cross(this.right, this.fwd);
    this.f = Math.max(this.w, this.h * 1.3) / 2 / Math.tan(fov / 2);
  }

  draw(craft) {
    if (craft.apollo) { this.fit(); const g = this.g, w = this.c.clientWidth, h = this.c.clientHeight; g.clearRect(0, 0, w, h); g.fillStyle = '#d3d8d4'; g.font = '17px Jost, sans-serif'; g.textAlign = 'center'; g.fillText('Esta escena necesita gráficos 3D (WebGL).', w / 2, h / 2); g.fillText('El ordenador y los datos siguen funcionando.', w / 2, h / 2 + 26); g.textAlign = 'left'; return; }
    this.fit();
    const g = this.g;
    g.fillStyle = '#000'; g.fillRect(0, 0, this.w, this.h);
    if (craft.bench) return this.core(craft);
    const R = craft.moonRadius, r = craft.r, u = unit(r), alt0 = len(r) - R;
    // Marco local: u arriba; n y a siguen los ejes Y y Z de la plataforma
    const a = unit(cross([0, 1, 0], u)).map((x) => -x), n = cross(a, u), loc = (v) => [dot(v, u), dot(v, n), dot(v, a)];
    const B = craft.body.map(loc);
    // Los cráteres giran con la Luna: se sitúan en coordenadas fijas a la superficie
    const s = tmv(rotateBasis([[1, 0, 0], [0, 1, 0], [0, 0, 1]], mulS(craft.omega || OMEGA, -craft.t)), u);
    this.gz = R * Math.atan2(s[2], s[0]); this.gy = R * Math.asin(s[1]);
    const window = craft.scenario !== 'csm' && (this.mode === 'window' || (this.mode === 'auto' && !craft.landed && craft.scenario === 'descent' && this.prog === '64'));
    this.window = window;
    const toLocal = (b) => add(add(mulS(B[0], b[0]), mulS(B[1], b[1])), mulS(B[2], b[2]));
    this.cx = window ? 0.5 : this.w < 600 ? 0.62 : 0.57;
    if (window) this.look(toLocal([1.4, -0.55, 1.6]), add(mulS(B[2], 0.80), mulS(B[0], -0.60)), B[0], 1.25);
    else {
      const k = craft.scenario === 'csm' ? 2.1 : 1, dist = 18.5 * k, el = alt0 > 400 ? 0.2 : 0.12;
      const eye = [Math.max(-alt0 + 1.2, dist * el), dist * 0.93, -dist * 0.36];
      this.look(eye, mulS(eye, -1), [1, 0, 0], 0.72);
    }
    for (const s of STARS) { const p = this.dir(loc(s)); if (p) { g.fillStyle = `rgba(255,255,255,${0.15 + 0.6 * s[3] ** 3})`; g.fillRect(p[0], p[1], 1.3, 1.3); } }
    this.ground(R, alt0);
    if (!window) this.model(craft, toLocal);
    else this.frame();
  }
  dir(d) { const z = dot(d, this.fwd); if (z < 0.05) return null; return [this.w * this.cx + dot(d, this.right) / z * this.f, this.h / 2 - dot(d, this.up) / z * this.f]; }

  ground(R, alt) {
    const g = this.g, h = Math.max(0.5, alt + this.eye[0]), dip = Math.acos(R / (R + h));
    this.camH = h;
    const fh = [0, this.fwd[1], this.fwd[2]], fl = Math.hypot(fh[1], fh[2]), pts = [];
    g.fillStyle = '#76746f';
    if (this.fwd[0] < -0.93 || fl < 0.05) { if (this.fwd[0] < 0) g.fillRect(0, 0, this.w, this.h); }
    else {
      const e = mulS(fh, 1 / fl), s = [0, -e[2], e[1]];
      for (let i = -44; i <= 44; i++) {
        const az = i / 44 * 1.5, d = add(add(mulS(e, Math.cos(az) * Math.cos(dip)), mulS(s, Math.sin(az) * Math.cos(dip))), [-Math.sin(dip), 0, 0]);
        const p = this.dir(d); if (p) pts.push(p);
      }
      if (pts.length > 1) {
        const dn = [-dot([1, 0, 0], this.right), dot([1, 0, 0], this.up)], q = 4000 / (Math.hypot(...dn) || 1), A = pts[0], Z = pts[pts.length - 1];
        g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
        g.lineTo(Z[0] + dn[0] * q, Z[1] + dn[1] * q); g.lineTo(A[0] + dn[0] * q, A[1] + dn[1] * q); g.closePath();
        const m = pts[pts.length >> 1], ln = Math.hypot(...dn) || 1, gr = g.createLinearGradient(m[0], m[1], m[0] + dn[0] / ln * this.h * 0.8, m[1] + dn[1] / ln * this.h * 0.8);
        gr.addColorStop(0, '#a29f98'); gr.addColorStop(0.35, '#807d77'); gr.addColorStop(1, '#5f5d59'); g.fillStyle = gr; g.fill();
        g.save(); g.clip(); this.craters(R, alt, h, Math.sqrt(2 * R * h)); g.restore();
        return;
      }
      if (this.fwd[0] < 0) g.fillRect(0, 0, this.w, this.h);
    }
    if (this.fwd[0] < 0) this.craters(R, alt, h, Math.sqrt(2 * R * h));
  }
  craters(R, alt, h, horizon) {
    const g = this.g, list = [];
    const top = Math.floor(Math.log2(Math.max(8, h * 1.6)));
    for (let l = Math.max(1, top - 6); l <= Math.min(16, top + 3); l++) {
      const cell = 2 ** l, reach = Math.min(horizon * 0.98, cell * 11);
      const cy = Math.floor((this.gy + this.eye[1]) / cell), cz = Math.floor((this.gz + this.eye[2]) / cell), n = Math.ceil(reach / cell);
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        if (hash(l, cy + i, cz + j, 0) > 0.42) continue;
        const y = (cy + i + hash(l, cy + i, cz + j, 1)) * cell - this.gy, z = (cz + j + hash(l, cy + i, cz + j, 2)) * cell - this.gz;
        const d2 = y * y + z * z, rad = cell * (0.05 + 0.24 * hash(l, cy + i, cz + j, 3) ** 2);
        const p = this.proj([-alt - d2 / (2 * R), y, z]); if (!p) continue;
        const s = rad * this.f / p[2]; if (s < 0.9 || s > this.w * 1.5) continue;
        if (p[0] < -s * 2 || p[0] > this.w + s * 2 || p[1] < -s * 2 || p[1] > this.h + s * 2) continue;
        list.push([p[2], y, z, d2, rad, s]);
      }
    }
    list.sort((a, b) => b[4] - a[4]);
    for (const [dist, y, z, d2, rad, s] of list.slice(0, 700)) {
      const x = -alt - d2 / (2 * R), m = s < 5 ? 8 : 16, ring = [];
      for (let i = 0; i < m; i++) { const a = i / m * 2 * Math.PI, p = this.proj([x, y + rad * Math.sin(a), z + rad * Math.cos(a)]); if (!p) break; ring.push(p); }
      if (ring.length < m) continue;
      const path = (from, to) => { g.beginPath(); for (let i = from; i <= to; i++) { const q = ring[(i + m) % m]; i === from ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); } };
      const al = Math.min(1, s / 5) * Math.min(1, 1.5 - dist / horizon);
      if (al <= 0) continue;
      path(0, m - 1); g.closePath(); g.fillStyle = `rgba(92,90,85,${0.75 * al})`; g.fill();
      // el Sol entra desde el este (−z): sombra en el borde este, luz en el oeste
      const q = this.proj([x, y, z - rad * 0.15]);
      if (q) { path(m / 4, 3 * m / 4); g.quadraticCurveTo(q[0], q[1], ring[m / 4][0], ring[m / 4][1]); g.fillStyle = `rgba(22,21,20,${0.85 * al})`; g.fill(); }
      path(-m / 4, m / 4); g.strokeStyle = `rgba(205,202,194,${0.8 * al})`; g.lineWidth = Math.max(0.6, Math.min(3, s * 0.07)); g.stroke();
    }
  }
  model(craft, toLocal) {
    const g = this.g, key = craft.scenario === 'csm' ? 'csm' : craft.staged ? 'asc' : 'lm';
    const faces = (this.models[key] ??= key === 'csm' ? csmModel() : lmModel(key === 'asc'));
    const alt = craft.altitude(), up = [1, 0, 0];
    if (key !== 'csm' && alt < 60) { // sombra
      const c = this.proj([-alt - 3, 0, alt * 2 + 3]);
      if (c) { g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.ellipse(c[0], c[1], 3.4 * this.f / c[2], 0.7 * this.f / c[2], 0, 0, 7); g.fill(); }
    }
    if (craft.staged && key === 'asc' && alt < 400) { // la etapa de descenso se queda abajo
      const base = lmModel(false).slice(0, 36), y0 = craft.base ?? (craft.base = [this.gy, this.gz]);
      this.faces(base, (v) => [v[0] - alt, v[1] + y0[0] - this.gy, v[2] + y0[1] - this.gz]);
    }
    if (craft.thrust > 0) {
      const L = (key === 'asc' ? 5 : 7) * (0.35 + craft.thrust / 44000) * (0.93 + 0.1 * Math.random()), x0 = key === 'asc' ? -1.9 : -2.9;
      const a = this.proj(toLocal([x0, 0, 0])), b = this.proj(toLocal([x0 - L, 0, 0]));
      if (a && b) {
        const gr = g.createLinearGradient(a[0], a[1], b[0], b[1]); gr.addColorStop(0, 'rgba(255,236,200,.75)'); gr.addColorStop(0.3, 'rgba(255,190,130,.28)'); gr.addColorStop(1, 'rgba(255,160,100,0)');
        const nx = -(b[1] - a[1]), ny = b[0] - a[0], nl = Math.hypot(nx, ny) || 1, w0 = 0.7 * this.f / a[2], w1 = 2 * this.f / a[2];
        g.fillStyle = gr; g.beginPath(); g.moveTo(a[0] + nx / nl * w0, a[1] + ny / nl * w0); g.lineTo(b[0] + nx / nl * w1, b[1] + ny / nl * w1); g.lineTo(b[0] - nx / nl * w1, b[1] - ny / nl * w1); g.lineTo(a[0] - nx / nl * w0, a[1] - ny / nl * w0); g.fill();
      }
      if (alt < 35 && !craft.landed) { // polvo
        const c = this.proj([-alt - 3, 0, 0]);
        if (c) { const q = (1 - alt / 35) * 0.6; for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(200,196,186,${q * 0.25})`; g.beginPath(); g.ellipse(c[0], c[1], (6 + i * 4 + Math.random() * 2) * this.f / c[2], (0.5 + i * 0.35) * this.f / c[2], 0, 0, 7); g.fill(); } }
      }
    }
    this.faces(faces, toLocal);
    const puff = (p, d, k) => { const a = this.proj(toLocal(p)), b = this.proj(toLocal(add(p, mulS(d, 1.6)))); if (a && b) { g.strokeStyle = `rgba(255,255,255,${0.75 * k})`; g.lineWidth = 0.22 * this.f / a[2]; g.lineCap = 'round'; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } };
    const lvl = craft.jetLevel, o = key === 'asc' ? -0.25 : 0.95;
    if (key !== 'csm') ['4U','4D','3U','3D','2U','2D','1U','1D','3A','4F','1F','2A','2L','3R','4R','1L'].forEach((n, i) => {
      const k = Math.max(lvl[i], (craft.fired >> i) & 1 ? 0.6 : 0, (this.glow?.[i] || 0) * 0.86); (this.glow ??= [])[i] = k;
      if (k > 0.05) { const y = n[0] > 2 ? 1.68 : -1.68, z = n[0] === '1' || n[0] === '4' ? 1.68 : -1.68, d = { U: [1, 0, 0], D: [-1, 0, 0], F: [0, 0, 1], A: [0, 0, -1], L: [0, -1, 0], R: [0, 1, 0] }[n[1]]; puff(add([o, y, z], mulS(d, 0.2)), d, Math.min(1, k * 2)); }
    });
  }
  faces(faces, tf) {
    const g = this.g, L = SUN, out = [];
    for (const f of faces) {
      const w = f.p.map(tf), p = w.map((v) => this.proj(v)); if (p.some((q) => !q)) continue;
      let n = unit(cross(sub(w[1], w[0]), sub(w[2], w[0]))); const c = w.reduce((a, b) => add(a, b)).map((x) => x / w.length);
      if (dot(n, sub(this.eye, c)) < 0) n = mulS(n, -1);
      out.push([p.reduce((s, q) => s + q[2], 0) / p.length, p, f.c, 0.26 + 0.85 * Math.max(0, dot(n, L)) + 0.16 * Math.max(0, -n[0])]);
    }
    out.sort((a, b) => b[0] - a[0]);
    for (const [, p, c, k] of out) {
      g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath();
      g.fillStyle = `rgb(${c.map((x) => Math.min(255, x * k) | 0)})`; g.fill(); g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 0.6; g.stroke();
    }
  }
  frame() { // ventanilla triangular del comandante con la escala LPD
    const g = this.g, { w, h } = this;
    g.fillStyle = '#2c3030'; g.beginPath(); g.rect(0, 0, w, h);
    const cx = w / 2, t = h * 0.03, half = Math.min(w * 0.46, h * 0.95);
    g.moveTo(cx - half, t); g.lineTo(cx - half * 0.1, h * 0.97); g.lineTo(cx + half * 0.32, h * 0.97); g.lineTo(cx + half, t); g.closePath(); g.fill('evenodd');
    g.strokeStyle = '#8b908e'; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.fillStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1; g.font = '11px Jost, sans-serif';
    const y0 = this.lpdY(0); g.beginPath(); g.moveTo(cx, Math.max(t, y0)); g.lineTo(cx, h * 0.95);
    for (let a = 0; a <= 70; a += 2) { const y = this.lpdY(a); if (y < t + 6 || y > h * 0.93) continue; g.moveTo(cx - (a % 10 ? 3 : 8), y); g.lineTo(cx + (a % 10 ? 3 : 8), y); if (a % 10 === 0) g.fillText(a, cx + 11, y + 4); }
    g.stroke();
    if (this.lpd !== null && this.lpd !== undefined) { const y = this.lpdY(this.lpd); g.strokeStyle = '#ffd35c'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 22, y); g.lineTo(cx - 10, y); g.moveTo(cx + 26, y); g.lineTo(cx + 38, y); g.stroke(); }
  }
  /** Ángulo LPD medido desde el eje Z de la nave hacia abajo. */
  lpdY(a) { return this.h / 2 + Math.tan(a * Math.PI / 180 - Math.atan2(0.6, 0.8)) * this.f; }

  /** En el banco de pruebas: los 2.048 registros de ferrita, bit a bit. */
  core(craft) {
    const g = this.g, e = craft.agc.erasable, cols = 128, rows = 16, gap = 5, mw = (this.w - gap * 5) / 4, mh = (this.h - gap * 3 - 20) / 2;
    this.prev ??= new Uint16Array(2048); this.heat ??= new Float32Array(2048);
    g.fillStyle = '#1d2221'; g.fillRect(0, 0, this.w, this.h);
    for (let b = 0; b < 8; b++) {
      const x0 = gap + (b % 4) * (mw + gap), y0 = gap + (b >> 2) * (mh + gap), cw = mw / 32, ch = mh / 8;
      g.fillStyle = '#2b3230'; g.fillRect(x0, y0, mw, mh);
      for (let i = 0; i < 256; i++) {
        const k = b * 256 + i, v = e[k]; if (v !== this.prev[k]) { this.heat[k] = 1; this.prev[k] = v; } else this.heat[k] *= 0.93;
        const t = this.heat[k]; if (!v && t < 0.03) continue;
        g.fillStyle = `rgb(${90 + 165 * t | 0},${120 + 120 * t | 0},${112 + 60 * t | 0})`; g.fillRect(x0 + (i % 32) * cw, y0 + (i >> 5) * ch, Math.max(1, cw - 1), Math.max(1, ch - 1));
      }
    }
    g.fillStyle = '#c9cfcc'; g.font = '13px Jost, sans-serif'; g.fillText('Memoria borrable: 8 bancos de 256 palabras. Brilla lo que cambia.', gap, this.h - 7);
  }
}

/** Indicador de actitud (FDAI): la «bola» girada por los tres cardanes. */
export function drawBall(canvas, angles, rates) {
  const d = Math.min(2, devicePixelRatio || 1), s = canvas.clientWidth; if (!s) return;
  if (canvas.width !== s * d) canvas.width = canvas.height = s * d;
  const g = canvas.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, s, s);
  const c = s / 2, R = s * 0.37, { cos, sin, PI } = Math, { outer: o, inner: i, middle: m } = angles;
  const M = [[cos(i) * cos(m), sin(m), -sin(i) * cos(m)], [-cos(i) * sin(m) * cos(o) + sin(i) * sin(o), cos(m) * cos(o), sin(i) * sin(m) * cos(o) + cos(i) * sin(o)], [cos(i) * sin(m) * sin(o) + sin(i) * cos(o), -cos(m) * sin(o), -sin(i) * sin(m) * sin(o) + cos(i) * cos(o)]];
  const P = (lat, lon) => { const v = [cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon)], b = M.map((r) => dot(r, v)); return [c + b[1] * R, c - b[0] * R, b[2]]; };
  g.fillStyle = '#23282a'; g.beginPath(); g.arc(c, c, s * 0.47, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(c, c, R, 0, 7); g.clip();
  g.fillStyle = '#dfe2dd'; g.fillRect(0, 0, s, s);
  // hemisferio negro: x < 0 de la plataforma
  const nrm = M.map((r) => r[0]), img = 3;
  g.fillStyle = '#26292b';
  for (let y = -R; y < R; y += img) for (let x = -R; x < R; x += img) { const q = R * R - x * x - y * y; if (q < 0) continue; if ((nrm[1] * x - nrm[0] * y + nrm[2] * Math.sqrt(q)) < 0) g.fillRect(c + x, c + y, img + 1, img + 1); }
  const line = (f, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); let pen = false; for (let k = 0; k <= 48; k++) { const p = f(k / 48); if (p[2] > 0) { pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true; } else pen = false; } g.stroke(); };
  for (let a = 0; a < 360; a += 30) line((t) => P((t - 0.5) * PI * 0.94, a * PI / 180), '#8d9291', 0.7);
  for (let a = -60; a <= 60; a += 30) line((t) => P(a * PI / 180, t * 2 * PI), a ? '#8d9291' : '#8d9291', a ? 0.7 : 1.4);
  g.fillStyle = '#c5392b'; for (const z of [1, -1]) for (let r = 0; r < 4; r++) { g.beginPath(); let on = true; for (let k = 0; k < 14; k++) { const p = P(z * (70 + r * 5) * PI / 180, k / 14 * 2 * PI); if (p[2] < 0) on = false; k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } if (on) g.fill(); }
  g.font = `${s * 0.055}px Jost, sans-serif`; g.textAlign = 'center';
  for (let a = 0; a < 360; a += 30) { const p = P(0.06, a * PI / 180); if (p[2] > 0.25) { g.fillStyle = nrmDot(M, a * PI / 180) ? '#26292b' : '#dfe2dd'; g.fillText(a / 10, p[0], p[1]); } }
  g.restore();
  g.strokeStyle = '#f0b13c'; g.lineWidth = 2; g.beginPath(); g.moveTo(c - R * 0.45, c); g.lineTo(c - R * 0.12, c); g.moveTo(c + R * 0.12, c); g.lineTo(c + R * 0.45, c); g.moveTo(c, c - R * 0.12); g.lineTo(c, c + R * 0.12); g.stroke();
  // agujas de velocidad angular: 5 grados por segundo a fondo
  const nd = (v) => Math.max(-1, Math.min(1, v * 180 / PI / 5)) * R * 0.8; g.fillStyle = '#ffffff';
  const tri = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.lineTo(-4, -7); g.lineTo(4, -7); g.fill(); g.restore(); };
  tri(c + nd(rates[2]), c - R - 1, 0); tri(c + R + 1, c - nd(rates[1]), PI / 2); tri(c + nd(rates[0]), c + R + 1, PI);
}
const nrmDot = (M, lon) => Math.sin(lon) > 0;
