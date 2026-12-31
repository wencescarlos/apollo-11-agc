// Puntos de partida de los desafíos con programas de emergencia: «La brújula loca», «A ciegas: el final» y «Guardia de noche».
import { readFileSync, writeFileSync } from 'node:fs';
import { AGC } from '../public/js/agc/cpu.js';
import { CommandModule } from '../public/js/sim/csm.js';
import { AGS, agcClock, columbia } from '../public/js/sim/ags.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { build } from '../public/js/sim/scenarios.js';
import { ground } from './lib.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)), write = (f, o) => writeFileSync(new URL(`data/${f}.json`, P), JSON.stringify(o));
{ const s = J('tecla'); delete s.tecla; s.scenario = 'orbita'; s.mode = 'auto'; write('falcon', s); }
{ // el descenso a ciegas, volado por la tripulación automática hasta poco antes de P64
  const c = ground(build('c9', bin('roms/luminary210.bin'), J('a15pdi'))), d = new Dsky(c.agc), w = new Crew(c, d); w.sym = J('luminary210.sym'); c.ags = new AGS(new Uint8Array(bin('roms/fp8.bin')), 8).prime(c, agcClock(c.agc), columbia(c, -25));
  while (d.read().prog !== '64' && c.t < 567) { c.advance(0.1); w.tick(0.1); }
  c.setRHC(0, 0, 0); const s = c.save(); delete s.crisis; delete s.smooth; delete s.alone; s.crewDone = {}; write('a15ciegas', s); console.log('a ciegas', c.t.toFixed(0), 's, a', c.altitude().toFixed(0), 'm, P' + d.read().prog, c.guid);
}
{ // Worden, solo, a 111 km, con la plataforma alineada y el piloto automático sujetando la nave con cinco grados de holgura
  const y = J('artemis072.sym'), R = 1737400 + 111000, agc = new AGC(bin('roms/artemis072.bin')), c = new CommandModule(agc, { scenario: 'csm', r: [R, 0, 0], v: [0, 0, Math.sqrt(4.902778e12 / R)], body: [[0.5, 0, 0.8660254], [0, 1, 0], [-0.8660254, 0, 0.5]], rcs: 470, dry: 16700, mode: 'hold' }), d = new Dsky(agc), e = agc.erasable;
  const key = (t) => { for (const k of t) { if (k === 'P') { agc.pro(true); c.advance(0.2); agc.pro(false); } else agc.key(KEYS[k]); c.advance(0.3); } };
  c.flight = 15; agc.setInput(0o30, 0o41400, 0); agc.setInput(0o31, 0o40000, 0); c.setMode('hold'); c.advance(4); key('V36E'); c.advance(95); key('V37E00E'); c.advance(3); key('R'); e[y.IMODES30] &= ~0o35; e[y.IMODES33] &= ~0o40;
  key('V48E'); c.advance(2); key('V24E11111E11111E'); c.advance(1); key('P'); c.advance(1); key('V24E+37000E+00000E'); c.advance(1); key('PP'); c.advance(1); key('V46E'); c.advance(30);
  const n = Math.round(110 * 3600 * 100); e[0o24] = Math.floor(n / 16384); e[0o25] = n % 16384; c.advance(5); const s = c.save(); s.crewDone = {}; write('guardia', s); console.log('guardia P' + d.read().prog, d.read().progAlarm, c.w);
}
