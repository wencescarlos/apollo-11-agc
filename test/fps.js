// La tripulación automática tiene que volar igual a cualquier ritmo de pantalla: 30, 60 o 120 imágenes por segundo.
import { readFileSync } from 'node:fs';
import { ground } from '../tools/lib.js';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)); let bad = 0;
function fly(id, q, T) {
  const s = SCENARIOS[id], c = ground(build(id, bin(`roms/${s.rom}.bin`), J(s.file))), d = new Dsky(c.agc), w = c.stage ? new Crew(c, d) : new FlightCrew(c, d), y = J(s.rom + '.sym'), t0 = c.t; w.sym = y; w.vdg = y.VDGVERT; let lit = 0;
  while (c.t - t0 < T && !(c.landed && id !== 'ascent') && !c.destroyed) { w.tick(q); c.advance(q); if (!lit && c.thrust > 1000) lit = c.t - t0; } return { lit, ok: !c.destroyed && (!SCENARIOS[id].file.endsWith('pdi') || !!c.touchdown?.ok) };
}
const L = [...Object.keys(SCENARIOS).filter((k) => /^(a\d+)?pdi$/.test(k) && !SCENARIOS[k].what).map((k) => [k, 900]), ['ascent', 130], ['loi', 130], ['tei', 130], ['a12tei', 130], ['a10loi', 130]];
for (const [id, T] of L) { const a = fly(id, 0.05, T); for (const f of [60, 120]) { const b = fly(id, 1 / f, T), ok = b.ok && b.lit > 0 && Math.abs(a.lit - b.lit) < 3; if (!ok) bad++; console.log(ok ? 'bien ' : 'MAL  ', id.padEnd(8), f, 'imágenes por segundo, enciende a los', b.lit.toFixed(1), 's; de referencia', a.lit.toFixed(1)); } }
process.exit(bad ? 1 : 0);
