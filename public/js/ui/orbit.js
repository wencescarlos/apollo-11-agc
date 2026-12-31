import { add, cross, dot, len, mulS, mv, rotateBasis, sub, unit, I3, RAD } from '../sim/math.js';
import { apsides, coast, hidden, period } from '../sim/rr.js';
import { STAGES, elevation, lead } from '../sim/encounter.js';
import { FLIGHTS } from '../sim/flights.js';
/*
 * Mapa de las dos órbitas. Arriba, la Luna vista desde su norte, con el módulo de mando y el lunar dando vueltas; las alturas, exageradas, porque a
 * escala las dos órbitas irían pegadas al suelo. Abajo, lo que se ve desde el módulo de mando: él quieto y el otro acercándose.
 */
const { sin, cos, atan2, min, max, abs, PI, round, hypot } = Math, WHITE = '#f4f1e6', GREEN = '#7dffa0', AMBER = '#ffbf5e', DIM = 'rgba(244,241,230,.55)';
const LON = { 10: 23.7, 11: 23.5, 12: -23.4, 13: -17.5, 14: -17.5, 15: 3.6, 16: 15.5, 17: 30.8 };
const num = (x, n = 0) => x.toLocaleString('es-ES', { minimumFractionDigits: n, maximumFractionDigits: n }), km = (d) => (d < 1000 ? num(max(0, d)) + ' m' : num(d / 1000, d < 1e5 ? 1 : 0) + ' km');
const clock = (s) => { s = max(0, round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h} h ${m} min` : m >= 10 ? `${m} min` : `${m}:${String(s % 60).padStart(2, '0')}`; };
export const partner = (c) => c?.csm || (c?.stage && c.mate && !c.docked ? c.mate : null);

export class OrbitMap {
  constructor(canvas) { this.cv = canvas; this.trail = []; this.k = 0; this.reset(); }
  reset() { this.trail = []; this.t = null; this.path = null; this.pass = null; }
  /** Se llama siempre, aunque el mapa no se vea: guarda por dónde ha ido la nave. */
  follow(c) { const m = partner(c); if (!m) return; const last = this.trail.at(-1); if (last && c.t < last[0]) this.reset(); if (c.landed || (last && c.t - last[0] < 20)) return; const a = unit(m.r), b = unit(c.r), n = unit(cross(m.r, m.v)), f = cross(n, a); this.trail.push([c.t, atan2(dot(b, f), dot(b, a)) * len(m.r), len(c.r) - len(m.r)]); if (this.trail.length > 700) this.trail.shift(); }
  /** El lugar de alunizaje, en los ejes de la simulación. */
  site(c) { return c.land || c.scenario === 'ascent' ? unit(mv(rotateBasis(I3(), mulS(c.omega, -c.t)), [1, 0, 0])) : null; }

  draw(c, top = 0, foot = 0) {
    const m = partner(c); if (!m) return; const cv = this.cv, d = min(2, devicePixelRatio || 1), W = cv.clientWidth, H0 = cv.clientHeight; let H = H0; if (!W || !H) return; if (cv.width !== round(W * d) || cv.height !== round(H * d)) { cv.width = round(W * d); cv.height = round(H * d); }
    const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#0b0f10'; g.fillRect(0, 0, W, H); g.lineJoin = 'round'; if (H - top > 330) H -= foot; const wide = W > H * 1.25, tall = !wide && H - top > 330, t0 = top; if (tall) top += 62; const F = (n, b) => { g.font = `${b ? '600 ' : ''}${n}px Jost, sans-serif`; };
    const A = { r: c.r, v: c.landed ? cross(c.omega, c.r) : c.v }, B = { r: m.r, v: m.v }, D = len(sub(B.r, A.r)), R = c.moonRadius, rate = dot(sub(B.r, A.r), sub(B.v, A.v)) / D, name = FLIGHTS[c.flight || 11], NC = name?.csm || 'Columbia', NL = name?.lm || 'Eagle';
    // --- La Luna desde el norte
    const n = unit(cross(B.r, B.v)), S = this.site(c), up = S ? unit(sub(S, mulS(n, dot(S, n)))) : unit(this.up ??= B.r), fw = cross(n, up), boxW = wide ? W * 0.52 : W, boxH = wide ? H - top : (H - top) * (tall ? 0.64 : 1), rad = min(boxW, boxH) / 2 - 24, hi = max(150000, len(A.r) - R, len(B.r) - R) * 1.12, moon = rad * 0.7, X0 = boxW / 2 + (wide && foot && boxW > 300 ? 72 : 0), Y0 = top + boxH / 2 + 2;
    const P = (r) => { const h = len(r) - R, q = moon + max(0, h) / hi * (rad - moon), x = dot(r, fw), y = dot(r, up), l = hypot(x, y) || 1; return [X0 + x / l * q, Y0 - y / l * q]; };
    const gr = g.createRadialGradient(X0 - moon * 0.3, Y0 - moon * 0.35, moon * 0.1, X0, Y0, moon); gr.addColorStop(0, '#8d9191'); gr.addColorStop(1, '#4d5252'); g.fillStyle = gr; g.beginPath(); g.arc(X0, Y0, moon, 0, 7); g.fill();
    if (S && moon > 70) { const e = (LON[c.flight || 11] ?? 0) * RAD; g.save(); g.beginPath(); g.arc(X0, Y0, moon, 0, 7); g.clip(); g.translate(X0, Y0); g.rotate(e); g.fillStyle = 'rgba(8,12,13,.5)'; g.fillRect(-moon, 0, moon * 2, moon); g.restore(); F(12); g.fillStyle = DIM; g.textAlign = 'center'; const T = (t, a, k, dy = 0) => g.fillText(t, X0 + sin(e + a) * moon * k, Y0 - cos(e + a) * moon * k + 4 + dy); T('Cara visible', 0, 0.42); T('Cara oculta,', PI, 0.42, -8); T('sin radio', PI, 0.42, 8); }
    const ring = (o, col, dash) => { const ap = apsides(o, R); if (ap[0] < -R * 0.9) return; const Tm = ap[1] < 5e6 ? period(o) : 7000, N = 90, h = Tm / N; let q = o; g.strokeStyle = col; g.lineWidth = 1.6; g.setLineDash(dash); g.beginPath(); for (let i = 0; i <= N; i++) { if (len(q.r) < R) { if (i) break; } const [x, y] = P(q.r); i ? g.lineTo(x, y) : g.moveTo(x, y); q = coast(q, h, h / 2); } g.stroke(); g.setLineDash([]); };
    ring(B, 'rgba(244,241,230,.75)', []); if (!c.landed) ring(A, 'rgba(125,255,160,.8)', [5, 4]);
    const a = P(A.r), b = P(B.r), hid = hidden(A.r, B.r, R - 2000), good = c.rr?.good || c.rr?.lock;
    if (!hid) { g.strokeStyle = good ? AMBER : 'rgba(255,191,94,.28)'; g.lineWidth = good ? 2 : 1; g.setLineDash(good ? [] : [2, 5]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.setLineDash([]); }
    if (S) { const [x, y] = P(mulS(S, R)); g.fillStyle = AMBER; g.beginPath(); g.moveTo(x, y - 1); g.lineTo(x - 5, y + 8); g.lineTo(x + 5, y + 8); g.fill(); }
    const ship = ([x, y], r, v, col, t, side) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill(); g.strokeStyle = '#0b0f10'; g.lineWidth = 1.5; g.stroke(); const w = atan2(-dot(v, up), dot(v, fw)); g.save(); g.translate(x + cos(w) * 13, y + sin(w) * 13); g.rotate(w); g.fillStyle = col; g.beginPath(); g.moveTo(5, 0); g.lineTo(-3, -4); g.lineTo(-3, 4); g.fill(); g.restore(); F(14, 1); const l = hypot(x - X0, y - Y0) || 1, k = side * 19, tx = x + (x - X0) / l * k, ty = y + (y - Y0) / l * k, w2 = g.measureText(t).width / 2 + 3; g.textAlign = 'center'; const cx = max(w2, min(boxW - w2, tx)); g.lineWidth = 4; g.strokeStyle = 'rgba(11,15,16,.85)'; g.strokeText(t, cx, ty + 5); g.fillText(t, cx, ty + 5); };
    const close = hypot(a[0] - b[0], a[1] - b[1]) < 40; ship(b, B.r, B.v, WHITE, NC, close && len(B.r) < len(A.r) ? -1.3 : 1); ship(a, A.r, A.v, GREEN, NL, close && len(B.r) < len(A.r) ? 1 : -1.3);
    // --- Cifras
    const e0 = elevation(A, B), el = abs(e0) > 90 ? Math.sign(e0) * (180 - abs(e0)) : e0, ah = len(B.r) - R, st = c.rdv?.stage, ap = c.landed ? null : apsides(A, R), rows = [['Distancia', km(D)], [rate < 0 ? 'Se acercan a' : 'Se alejan a', num(abs(rate), abs(rate) < 20 ? 1 : 0) + ' m/s'], [NC, `a ${num(ah / 1000)} km de altura, ${num(len(B.v))} m/s`]];
    if (ap && ap[0] > 0) rows.push([NL, `órbita de ${num(ap[0] / 1000)} por ${num(ap[1] / 1000)} km`]);
    if (S && (this.pass === null || abs(c.t - this.passT) > 30)) { this.passT = c.t; const P1 = period(B), q = atan2(dot(unit(B.r), fw), dot(unit(B.r), up)); this.pass = ((2 * PI - q) % (2 * PI)) / (2 * PI) * P1; }
    if (c.landed && S) rows.push(['Pasa por encima', 'dentro de ' + clock(this.pass - (c.t - this.passT))]);
    rows.push(['Radar', c.staged && c.rr?.good ? 'enganchado' : hid ? 'la Luna lo tapa' : D > 741000 ? 'fuera de alcance (740 km)' : c.rr?.on ? c.rr.lock ? 'midiendo la distancia' : 'buscando' : `apagado; está ${num(abs(el))}° ${el > 0 ? 'sobre' : 'bajo'} el horizonte`]);
    const tig = c.rdv?.tig ? c.rdv.tig - (c.agc.erasable[0o24] * 16384 + c.agc.erasable[0o25]) / 100 : 0; if (st) rows.push(['Ahora', STAGES[st] + (tig > 0 ? ', dentro de ' + clock(tig) : '')]);
    // --- Lo que se ve desde el módulo de mando
    const gx = wide ? boxW + 6 : 14, gw = (wide ? W - boxW : W) - 26, gy = wide ? top + 6 + rows.length * 20 + 6 : top + boxH + 8, gh = H - gy - (wide ? 14 : 12); this.rows = rows;
    if (tall) rows.filter(([k]) => k !== NC && k !== NL).concat(rows.filter(([k]) => k === NC)).slice(0, 4).forEach(([k, v], i) => { F(14); const y = t0 + 4 + i * 20; g.textAlign = 'left'; g.fillStyle = DIM; g.fillText(k, 14, y); const kw = g.measureText(k).width; g.fillStyle = WHITE; g.fillText(v, 22 + kw, y, W - 36 - kw); });
    if (!tall) { F(14); rows.forEach(([k, v], i) => { const y = top + 20 + i * 20; if (!wide && i > 2) return; g.textAlign = 'left'; g.fillStyle = DIM; g.fillText(k, gx, y); const kw = g.measureText(k).width; g.fillStyle = WHITE; g.fillText(v, gx + kw + 8, y, gw - kw - 8); }); }
    if (gh > 105 && (wide || tall) && !c.landed) this.relative(g, gx, gy, gw, gh, c, A, B, NC, NL, F);
    else if (c.landed && tall) { F(14); g.textAlign = 'center'; g.fillStyle = DIM; g.fillText(`Una vuelta cada ${num(period(B) / 60)} minutos`, W / 2, gy + 24); }
  }
  /** El módulo de mando quieto en el centro; el lunar, delante a la derecha o detrás a la izquierda. */
  relative(g, x, y, w, h, c, A, B, NC, NL, F) {
    if (!this.path || abs(c.t - this.pathT) > 40 || c.thrust || c.rdv?.null) { this.pathT = c.t; let a = A, b = B; const p = []; for (let i = 0; i <= 90; i++) { const u = unit(b.r), n = unit(cross(b.r, b.v)), f = cross(n, u), q = unit(a.r); if (len(a.r) < c.moonRadius) break; p.push([atan2(dot(q, f), dot(q, u)) * len(b.r), len(a.r) - len(b.r)]); a = coast(a, 60, 30); b = coast(b, 60, 30); } this.path = p; }
    const past = this.trail.filter((q) => q[0] > c.t - 9000), now = this.path[0]; if (!now) return; const near = hypot(...now), all = near < 8000 ? [now, ...past.slice(-6).map((q) => [q[1], q[2]])] : [...past.map((q) => [q[1], q[2]]), ...this.path];
    const xs = all.map((q) => q[0]), ys = all.map((q) => q[1]); let x0 = min(0, ...xs), x1 = max(0, ...xs), y0 = min(0, ...ys), y1 = max(0, ...ys); const sx = max(x1 - x0, 60), sy = max(y1 - y0, sx * 0.05, 20); x0 -= sx * 0.08; x1 += sx * 0.08; y0 -= sy * 0.28; y1 += sy * 0.28; const X = (v) => x + (v - x0) / (x1 - x0) * w, Y = (v) => y + h - (v - y0) / (y1 - y0) * h;
    g.save(); g.fillStyle = '#141a1b'; g.fillRect(x - 6, y, w + 12, h); g.beginPath(); g.rect(x - 6, y, w + 12, h); g.clip(); g.strokeStyle = 'rgba(244,241,230,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x - 6, Y(0)); g.lineTo(x + w + 6, Y(0)); g.stroke();
    const line = (p, col, dash) => { g.strokeStyle = col; g.lineWidth = 2; g.setLineDash(dash); g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1])))); g.stroke(); g.setLineDash([]); }; line([...past.map((q) => [q[1], q[2]]), now], 'rgba(125,255,160,.45)', []); line(this.path, GREEN, [5, 5]);
    const dotAt = (px, py, col, t, dy) => { g.fillStyle = col; g.beginPath(); g.arc(px, py, 5.5, 0, 7); g.fill(); F(13, 1); g.textAlign = px > x + w - 60 ? 'right' : px < x + 60 ? 'left' : 'center'; if (py + dy < y + 28) { g.textAlign = 'right'; g.fillText(t, px - 10, py + 18); return; } g.fillText(t, px + (g.textAlign === 'right' ? 6 : g.textAlign === 'left' ? -4 : 0), max(y + 28, min(y + h - 6, py + dy))); }; const over = now[1] > 0 ? 1 : -1; dotAt(X(0), Y(0), WHITE, NC, over > 0 ? 20 : -11); dotAt(X(now[0]), Y(now[1]), GREEN, NL, over > 0 ? -11 : 21);
    F(12); g.fillStyle = DIM; g.textAlign = 'left'; g.fillText(`Visto desde el ${NC}`, x, y + 15); g.textAlign = 'right'; g.fillText(`${NL}: ${km(abs(now[0]))} ${now[0] < 0 ? 'detrás' : 'delante'}, ${km(abs(now[1]))} ${now[1] < 0 ? 'por debajo' : 'por encima'}`, x + w, y + 15, w * 0.68); g.restore();
  }
}

/** De cerca, señala al módulo de mando sobre la imagen. Su baliza daba un destello por segundo. */
export function beacon(g, view, c, name) {
  const p = view.col?.position; if (!p || !c.mate) return; const D = len(sub(c.mate.r, c.r)), q = view.toScreen(p.x, p.y, p.z); if (!q || D < 25) return; const [x, y] = q;
  if (performance.now() % 1000 < 110) { const r = g.createRadialGradient(x, y, 0, x, y, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.25, 'rgba(255,246,220,.8)'); r.addColorStop(1, 'rgba(255,246,220,0)'); g.fillStyle = r; g.fillRect(x - 16, y - 16, 32, 32); }
  if (D < 70) return; const k = 30; g.strokeStyle = GREEN; g.lineWidth = 1.5; g.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(x + a * k, y + b * (k - 9)); g.lineTo(x + a * k, y + b * k); g.lineTo(x + a * (k - 9), y + b * k); } g.stroke(); g.font = '600 14px Jost, sans-serif'; g.textAlign = 'center'; g.fillStyle = GREEN; g.fillText(`${name}, a ${km(D)}`, x, y + k + 20 > (view.h || 1e4) - 125 ? y - k - 9 : y + k + 20);
}
