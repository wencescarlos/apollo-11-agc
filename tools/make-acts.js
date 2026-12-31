/* Puntos de partida de las maniobras: m1 (justo antes de la atmósfera), m4 y m5 (ya posados) y m6 (Apolo 12, a los 15 segundos). Uso: node tools/make-acts.js */
import { readFileSync, writeFileSync } from 'node:fs';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { ground } from './lib.js';
const root = new URL('../public/', import.meta.url), J = (f) => JSON.parse(readFileSync(new URL(`data/${f}.json`, root)));
const only = process.argv[2];
function fly(id, out, stop, after = 0) {
  if (only && out !== only) return;
  const s = SCENARIOS[id], snap = J(s.file), c = build(id, readFileSync(new URL(`roms/${s.rom}.bin`, root)), snap, snap.lvs && J('as' + (495 + (s.flight || 11)))); if (c.stage) ground(c);
  const d = new Dsky(c.agc), w = new (c.stage ? Crew : FlightCrew)(c, d); if (c.stage) { w.sym = J(s.rom + '.sym'); w.vdg = w.sym.VDGVERT; }
  while (!stop(c, d) && c.t < 3000) { c.advance(0.05); w.tick(0.05); } for (let i = 0; i < after * 20; i++) { c.advance(0.05); w.tick(0.05); }
  const o = c.save(); o.crewDone = w.done; writeFileSync(new URL(`data/${out}.json`, root), JSON.stringify(o)); console.log(out, 't', c.t.toFixed(1), c.touchdown?.grade || '', d.read().prog, Math.round(c.altitude()));
}
fly('entry', 'm1', (c, d) => d.read().prog === '63' && c.altitude() < 128000);
fly('final', 'm4', (c) => c.landed, 20);
fly('a14final', 'm5', (c) => c.landed, 20);
fly('a15final', 'm10', (c) => c.landed, 20);
fly('a12launch', 'm6', (c) => c.met > 14);
