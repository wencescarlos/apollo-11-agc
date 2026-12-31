// El suelo que se ve es el suelo en el que se cae: cráteres, rocas y una tripulación que los esquiva.
import { readFileSync } from 'node:fs';
import { ground } from '../tools/lib.js';
import { Ground } from '../public/js/sim/ground.js';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)); let bad = 0; const ok = (t, v, x) => { if (!v) bad++; console.log(v ? 'bien ' : 'MAL  ', t, x ?? ''); };
{ const g = new Ground(null); g.extra = [[0, 0, 40, 0.9]]; const a = g.site(-24, 0), b = g.site(400, 400); ok('la ladera de un cráter no vale', a.why === 'crater', a.slope.toFixed(0) + '°'); ok('hay más rocas junto a un cráter joven', [...Array(400)].filter((_, i) => (g.rock((i % 20) - 10, (i / 20 | 0) - 10)?.[2] || 0) > 0.5).length > 12); ok('misma casilla, mismo suelo', JSON.stringify(b) === JSON.stringify(new Ground(null).site(400, 400)));
  let n = 0; for (let i = 0; i < 4000; i++) if (!new Ground(null).site((i * 37) % 2003, (i * 53) % 1999).ok) n++; ok('la mayor parte del mar es llana', n / 4000 > 0.03 && n / 4000 < 0.2, (n / 40).toFixed(1) + ' % malo'); }
function land(id, pit, o = {}) {
  const s = SCENARIOS[id], y = J(s.rom + '.sym'), c = ground(build(id, bin(`roms/${s.rom}.bin`), J(s.file))), w = new Crew(c, new Dsky(c.agc)); w.sym = y; w.vdg = y.VDGVERT; if (pit) c.ground.extra = [[c.land[0] + pit[0], c.land[1] + pit[1], pit[2], 0.9]]; let ev = false;
  for (let i = 0; i < 9000 && !c.landed && !(c.staged && c.altitude() > 5000); i++) { const a = w.tick(0.1); if (a?.id === 'evade') ev = true; c.advance(0.1); } const T = c.touchdown; return { T, ev, c };
}
for (const [y, z, R] of [[-985, -350, 90], [-1010, -330, 45], [-960, -400, 130], [-980, -361, 25]]) { const { T, ev } = land('p64', [y, z, R]); ok(`esquiva un cráter de ${R} m`, ev && T?.ok, T && `${T.vs.toFixed(1)} m/s, ${T.slope.toFixed(0)}°, quedan ${T.prop.toFixed(0)} kg`); }
{ const { T, ev } = land('c7'); ok('en el desafío nadie esquiva', !ev && !T.ok, T.why + ' ' + T.slope?.toFixed(0) + '°'); }
{ const c = ground(build('t3', bin('roms/luminary099.bin'), J('final'))); ok('en las lecciones el suelo no daña', c.smooth && c.soil([1, 0, 0]) === null); }
// Mandos: quitar la deriva y palanca asistida
{ const s = SCENARIOS.final, c = ground(build('final', bin('roms/luminary099.bin'), J('final'))), w = new Crew(c, new Dsky(c.agc)); w.sym = J('luminary099.sym'); let v = 0; for (let i = 0; i < 700; i++) { if (i % 60 === 0 && i > 60) c.rod(1); v = w.help(0.05, 0, 0); c.advance(0.05); } ok('«Quitar deriva» para la nave', v < 0.6, v.toFixed(2) + ' m/s');
  const side = (x, y, T) => { for (let i = 0; i < T * 20; i++) { w.help(0.05, x, y); c.advance(0.05); } const g = c.groundVelocity(), d = (b) => b[0] * g[0] + b[1] * g[1] + b[2] * g[2]; return [d(c.body[1]), d(c.body[2])]; }; const a = side(1, 0, 8); ok('palanca asistida a la derecha', a[0] > 1.2, a[0].toFixed(1)); }
process.exit(bad ? 1 : 0);
