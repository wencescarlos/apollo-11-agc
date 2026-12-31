// Punto de partida de «La tecla rota»: el Falcon entero, en órbita antes de bajar, con su ordenador en P00. Sale del estado de «El final del Falcon».
import { readFileSync, writeFileSync } from 'node:fs';
import { AGC } from '../public/js/agc/cpu.js';
import { LunarModule } from '../public/js/sim/lm.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { uplink } from '../public/js/sim/rr.js';
const P = new URL('../public/', import.meta.url), J = (f) => JSON.parse(readFileSync(new URL(`data/${f}.json`, P))), y = J('luminary210.sym'), pdi = J('a15pdi'), s = J('a15deorbit');
s.staged = false; s.mass = { ...pdi.mass }; delete s.end; s.scenario = 'tecla'; s.orbit = false;
const c = LunarModule.restore(new AGC(readFileSync(new URL('roms/luminary210.bin', P))), s), e = c.agc.erasable; e[y.FLAGWRD0 + 10] &= ~0o10000; e[y.LEMMASS] = pdi.agc.erasable[y.LEMMASS]; c.setSwitches();
const n = Math.round((102 * 3600 + 10 * 60) * 100); e[0o24] = Math.floor(n / 16384); e[0o25] = n % 16384; uplink(c.agc, y, c, 'LEM'); uplink(c.agc, y, c.csm, 'CSM'); c.csm = null; for (let i = 0; i < 600; i++) c.advance(0.1);
c.tecla = { broken: 'E', hits: 0, asked: false }; const o = c.save(); o.crewDone = {}; writeFileSync(new URL('data/tecla.json', P), JSON.stringify(o)); const d = new Dsky(c.agc).read(); console.log('P' + d.prog, d.progAlarm, 'giro', Math.hypot(...c.w).toFixed(4), 'rcs', c.mass.rcs.toFixed(1), c.totalMass.toFixed(0), c.agc.restarts);
