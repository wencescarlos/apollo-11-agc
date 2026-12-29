import { STARS } from '../sim/stars.js';
import { field, starDir } from '../sim/optics.js';
import { mv, unit } from '../sim/math.js';
/* Los dos oculares de la óptica del Apolo: el telescopio, con 60 grados de campo, y el sextante, con 1,8 y 28 aumentos. */
let dust = null;
export function drawTelescope(g, W, H, c) {
  const run = c.stars?.target, R = Math.min(W * 0.62, H * 0.94) / 2, X = W * 0.36, Y = H / 2, r = Math.min(W * 0.27, H * 0.42) / 2, x2 = W - r - W * 0.025, y2 = H * 0.55;
  if (!dust) { let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; dust = Array.from({ length: 700 }, () => { const z = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), q * Math.sin(a), z, rnd() ** 3]; }); }
  g.save(); g.fillStyle = '#0c0e0f'; g.fillRect(0, 0, W, H);
  const eye = (cx, cy, rad, fov, small) => {
    g.save(); g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.clip(); g.fillStyle = '#000'; g.fillRect(cx - rad, cy - rad, 2 * rad, 2 * rad); const k = rad / (fov / 2), put = (dir) => { const [u, v, a] = field(c, dir); return [cx + v * k, cy - u * k, a]; };
    // la Tierra o la Luna, como un disco
    const D = Math.hypot(...c.r), body = c.apollo && c.earth ? 6378137 : c.moonRadius, half = Math.asin(Math.min(1, body / D)) * 57.296, [bx, by, ba] = put(mv(c.body, unit(c.r).map((v) => -v)));
    if (ba < half + fov) { const q = g.createRadialGradient(bx, by, half * k * 0.9, bx, by, half * k * 1.02); if (body > 5e6) { q.addColorStop(0, '#2d5d8e'); q.addColorStop(0.75, '#7fb4dc'); q.addColorStop(1, 'rgba(120,180,230,0)'); } else { q.addColorStop(0, '#8d8a84'); q.addColorStop(0.8, '#a8a49c'); q.addColorStop(1, 'rgba(160,156,150,0)'); } g.fillStyle = q; g.beginPath(); g.arc(bx, by, half * k * 1.02, 0, 7); g.fill(); }
    if (!small) for (const d of dust) { const [x, y, a] = put(mv(c.body, d)); if (a < fov / 2 && !(Math.hypot(x - bx, y - by) < half * k)) { g.fillStyle = `rgba(220,228,255,${0.25 + d[3] * 0.5})`; g.fillRect(x, y, 1.2, 1.2); } }
    for (const s of STARS) { const [x, y, a] = put(starDir(c, s[0])); if (a > fov / 2 * 1.05 || Math.hypot(x - bx, y - by) < half * k) continue; const on = run === s[0], z = small ? 3.4 : on ? 3 : 2.2; const q = g.createRadialGradient(x, y, 0, x, y, z * 2.6); q.addColorStop(0, '#fff'); q.addColorStop(0.35, '#dfe8ff'); q.addColorStop(1, 'rgba(180,200,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, z * 2.6, 0, 7); g.fill(); if (!small) { g.fillStyle = on ? '#ffc33d' : '#c9d3dc'; g.font = `${on ? 600 : 400} 13px Jost`; g.fillText(s[1], x + 9, y + 4); } }
    g.strokeStyle = small ? 'rgba(255,170,80,.9)' : 'rgba(255,170,80,.6)'; g.lineWidth = 1; g.beginPath(); const gap = small ? 7 : 10; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(cx + a * gap, cy + b * gap); g.lineTo(cx + a * rad, cy + b * rad); } g.stroke(); g.restore(); g.strokeStyle = '#59605e'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.stroke();
  };
  eye(X, Y, R, 60); eye(x2, y2, r, 1.8, true); g.fillStyle = '#d3d8d4'; g.font = '14px Jost'; g.textAlign = 'center'; g.fillText('Sextante ×28', x2, y2 + r + 20); g.restore();
}
