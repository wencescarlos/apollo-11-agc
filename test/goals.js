/* Puntería en P64, lecciones, desafíos y coche lunar. */
import { readFileSync } from 'node:fs';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { Rover } from '../public/js/sim/rover.js';
import { LESSONS, DARES, DRIVES, spot } from '../public/js/ui/goals.js';
import { ground } from '../tools/lib.js';
const root = new URL('../', import.meta.url), J = (f) => JSON.parse(readFileSync(new URL(`public/data/${f}.json`, root)));
let bad = 0; const say = (n, ok, t) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'MAL  ', n.padEnd(34), t); };
const make = (id) => { const s = SCENARIOS[id], c = ground(build(id, readFileSync(new URL(`public/roms/${s.rom}.bin`, root)), J(s.file))); if (!s.manual) c.smooth = true; return c; }; // el suelo tiene su propia prueba
function fly(id, taps = []) {
  const c = make(id), Y = J(SCENARIOS[id].rom + '.sym'), d = new Dsky(c.agc), w = new Crew(c, d); w.sym = Y; w.vdg = Y.VDGVERT; let k = 0, next = 0, t0, seen;
  while (!c.landed && c.t < 900) { c.advance(0.05); w.tick(0.05); if (d.read().prog === '64' && c.agc.erasable[Y.FLAGWRD6] & 0o40) { t0 ??= c.t; if (k < taps.length && c.t > t0 + 5 && c.t > next) { c.nudge(taps[k++]); next = c.t + 2; } if (c.t > t0 + 40 && !seen) { const q = c.place(c.where(Y)); if (c.t > t0 + 45) seen = q; } } }
  const f = c.place(); return { c, p: spot(c), k, miss: seen ? Math.hypot(seen[0] - f[0], seen[1] - f[1]) : 1e9 };
}
for (const id of ['p64', 'a14pdi', 'a16pdi']) {
  const A = fly(id), B = fly(id, ['mas', 'mas']), C = fly(id, ['dcha']), f = B.p[1] - A.p[1], r = C.p[0] - A.p[0];
  say(`mover el punto: ${id}`, B.k === 2 && f > 200 && f < 900 && r > 50 && r < 500 && !A.c.damaged && !B.c.damaged && !C.c.damaged, `dos toques adelante, ${Math.round(f)} m; uno a la derecha, ${Math.round(r)} m`);
}
{ const g = DARES.c5.ring(), { c } = fly('c5', ['mas', 'mas', 'dcha']), p = spot(c), [n] = DARES.c5.note(c, c.touchdown, g); say('desafío del punto', n > 6 && !c.damaged, `a ${Math.round(Math.hypot(p[0] - g[0], p[1] - g[1]))} m, nota ${n.toFixed(1)}`); }
for (const id of ['p64', 'a12pdi', 'a13pdi', 'a17pdi']) { const { miss } = fly(id); say(`la marca verde: ${id}`, miss < 120, `${Math.round(miss)} m entre la marca y el contacto`); }
for (const [id, s] of Object.entries(SCENARIOS)) if (s.lesson || s.dare) { const c = SCENARIOS[id].rom.startsWith('lum') ? make(id) : null; say(id, !!(LESSONS[id] || DARES[id]) && !!s.title && (!c || c.t >= 0), s.title); }
for (const n of [15, 16, 17]) { // recorrido entero, de destino en destino
  const c = make(`a${n}rover`), gy = c.place(), T = (x, z) => c.terrain.height(gy[0] + x - c.land[0], gy[1] - z - c.land[1]) - c.terrain.height(gy[0] - c.land[0], gy[1] - c.land[1]);
  const q = spot(c), v = new Rover(T, 7, 4, Math.PI); let ok = !!c.landed, worst = 0;
  for (const [N, W] of DRIVES[n]) { const x = N - q[0], z = -(W - q[1]); let t = 0, k; do { k = v.to(x, z); v.thr = Math.abs(k.a) > 0.6 ? 0.4 : 1; v.steer = Math.max(-1, Math.min(1, k.a * 1.5)); v.step(0.1); t += 0.1; worst = Math.max(worst, v.grade); } while (k.d > 45 && t < 6000); if (k.d > 45) { ok = false; console.log('   no llega a', x | 0, z | 0, 'queda a', k.d | 0); } }
  say(`coche lunar, Apolo ${n}`, ok && v.top * 3.6 < 20.5 && v.bat > 60, `${(v.odo / 1000).toFixed(1)} km, ${(v.top * 3.6).toFixed(1)} km/h como máximo, cuesta de ${worst.toFixed(0)}°, batería al ${v.bat.toFixed(0)} %`);
}
process.exit(bad ? 1 : 0);
