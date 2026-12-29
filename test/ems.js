/* El EMS y el SCS: el contador frente a la verdad, y reentradas con el ordenador muerto. */
import { readFileSync } from 'node:fs';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Apollo } from '../public/js/sim/apollo.js';
import { AGC } from '../public/js/agc/cpu.js';
import { potential, needed, togo } from '../public/js/sim/ems.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { len } from '../public/js/sim/math.js';
const root = new URL('../public/', import.meta.url), J = (f) => JSON.parse(readFileSync(new URL(`data/${f}.json`, root))), rope = (id) => new Uint8Array(readFileSync(new URL(`roms/${SCENARIOS[id].rom}.bin`, root)));
let bad = 0; const say = (n, ok, t) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'MAL  ', n.padEnd(36), t); };
const make = (id) => { const s = SCENARIOS[id], x = J(s.file); return build(id, rope(id), x, x.lvs && J('as' + (495 + (s.flight || 11)))); };
{ // puntos leídos a ojo en las líneas de trazos de la cinta de la NASA: velocidad, g y centenares de millas
  const P = [[22000, 3.24, 4], [15600, 3.33, 2], [25100, 2.08, 8], [24000, 2.56, 6]], e = Math.max(...P.map(([v, g, m]) => Math.abs(potential(v, g) / m / 100 - 1))); say('líneas de alcance de la cinta', e < 0.06, `error máximo del ${(e * 100).toFixed(1)} %`); say('ida y vuelta', Math.abs(potential(20000, needed(20000, 400)) - 400) < 0.01, ''); }
{ const c = make('m1'), w = new FlightCrew(c, new Dsky(c.agc)); let worst = 0, dv = 0, up = false, t5 = null; while (!c.chute && c.t < 1500) { c.advance(0.05); w.tick(0.05); const e = c.ems; if (!e) continue; if (e.on && t5 === null) t5 = c.t; if (e.light > 0) up = true; if (e.on && e.v > 5000) { worst = Math.max(worst, Math.abs(e.miles - togo(c, t5 + 430))); dv = Math.max(dv, Math.abs(e.v - len(c.v) / 0.3048)); } }
  say('EMS junto al ordenador', worst < 15 && dv < 400 && up, `se separa ${worst.toFixed(1)} millas y ${dv.toFixed(0)} pies/s como mucho; LIFT UP`); }
for (const [id, km] of [['m1', 200], ['a8entry', 250], ['a13entry', 250]]) { let c = make(id), w = new FlightCrew(c, new Dsky(c.agc)), cut = false; while (!c.ems && c.t < 3000) { c.advance(0.05); w.tick(0.05); } c.killAGC(); while (!c.chute && !c.destroyed && c.t < 3000) { c.advance(0.05); w.tick(0.05); if (id === 'm1' && !cut && c.ems.v < 25000) { cut = true; c = Apollo.restore(new AGC(rope(id)), JSON.parse(JSON.stringify(c.save()))); w = new FlightCrew(c, new Dsky(c.agc)); } } const m = c.miss(); say('sin ordenador, con la cinta: ' + id, !!c.chute && m.km < km && c.peakG < 9 && !!c.dark, `a ${m.km.toFixed(0)} km, ${c.peakG.toFixed(1)} g, ${c.cmrcs.toFixed(0)} kg de propulsores`); }
{ const c = make('m9'); c.advance(9); c.killAGC(); const b = c.cmrcs; while (!c.chute && !c.destroyed && c.t < 900) c.advance(0.1); say('sin nadie a los mandos', c.cmrcs === b, c.chute ? `cae a ${c.miss().km.toFixed(0)} km` : 'no llega a caer: rebota'); }
for (const id of ['csm', 'stars']) { const c = make(id), w = new FlightCrew(c, new Dsky(c.agc)); let e = ''; try { for (let i = 0; i < 100; i++) { c.advance(0.05); w.tick(0.05); } } catch (x) { e = x.message; } say('tripulación en ' + id, !e, e); }
process.exit(bad ? 1 : 0);
