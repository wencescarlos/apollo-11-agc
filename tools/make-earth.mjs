// Compacta las costas de Natural Earth (dominio público, paquete npm world-atlas) en public/data/earth.json.
// Uso: node tools/make-earth.mjs land-50m.json land-10m.json topojson-client.js
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const [a, b, lib] = process.argv.slice(2), topo = createRequire(import.meta.url)(lib);
const rings = (f) => { const t = JSON.parse(readFileSync(f)), g = topo.feature(t, t.objects.land); return (g.features || [g]).flatMap((x) => (x.geometry.type === 'Polygon' ? [x.geometry.coordinates] : x.geometry.coordinates)).flat(); };
const simp = (r, e) => { const o = [r[0]]; for (const p of r) { const q = o.at(-1); if (Math.hypot((p[0] - q[0]) * Math.cos(p[1] * 0.0174533), p[1] - q[1]) > e) o.push(p); } return o; };
const pack = (rs, k) => rs.map((r) => { let x = 0, y = 0; return r.flatMap((p) => { const X = Math.round(p[0] * k), Y = Math.round(p[1] * k), d = [X - x, Y - y]; x = X; y = Y; return d; }); });
const world = rings(a).map((r) => simp(r, 0.13)).filter((r) => r.length > 4);
const B = [-83.2, 26.1, -78.2, 31.1], near = rings(b).filter((r) => r.some((p) => p[0] > B[0] && p[0] < B[2] && p[1] > B[1] && p[1] < B[3])).map((r) => { // solo el tramo de costa cercano; el resto se simplifica mucho
  const o = []; for (const p of r) { const i = p[0] > B[0] - 0.3 && p[0] < B[2] + 0.3 && p[1] > B[1] - 0.3 && p[1] < B[3] + 0.3, q = o.at(-1); if (!q || i || Math.hypot(p[0] - q[0], p[1] - q[1]) > 3) o.push(p); } return o; });
writeFileSync(new URL('../public/data/earth.json', import.meta.url), JSON.stringify({ k: 20, world: pack(world, 20), box: B, nk: 1000, near: pack(near, 1000) }));
