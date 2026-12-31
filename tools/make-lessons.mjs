// Puntos de partida de las lecciones «El radar y la alarma 1202» y «Seguir la cruz».
import { readFileSync, writeFileSync } from 'node:fs';
import { AGS, agcClock, columbia } from '../public/js/sim/ags.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { build } from '../public/js/sim/scenarios.js';
import { ground } from './lib.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)), write = (f, o) => { delete o.crisis; delete o.smooth; delete o.alone; o.crewDone = {}; writeFileSync(new URL(`data/${f}.json`, P), JSON.stringify(o)); };
{ const c = ground(build('pdi', bin('roms/luminary099.bin'), J('pdi'))), d = new Dsky(c.agc), w = new Crew(c, d); w.sym = J('luminary099.sym'); while (w.next()?.id !== 'v57') { c.advance(0.1); w.tick(0.1); } c.advance(15); write('radar', c.save()); console.log('radar', c.altitude().toFixed(0), 'm'); }
{ const c = ground(build('c9', bin('roms/luminary210.bin'), J('a15pdi'))), d = new Dsky(c.agc), w = new Crew(c, d); w.sym = J('luminary210.sym'); c.ags = new AGS(new Uint8Array(bin('roms/fp8.bin')), 8).prime(c, agcClock(c.agc), columbia(c, -25));
  while (c.t < 262) { c.advance(0.1); w.tick(0.1); } c.setRHC(-0.4, 0, 0.25); c.advance(1.1); c.setRHC(0, 0, 0); c.advance(1); write('cruz', c.save()); console.log('cruz', c.altitude().toFixed(0), 'm, P' + d.read().prog); }
