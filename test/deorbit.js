// El final del Falcon: Houston escribe P99 por radio, el Luminary 210 lo ejecuta y la nave se estrella donde y cuando se estrelló.
import { readFileSync } from 'node:fs';
import { build } from '../public/js/sim/scenarios.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { LOADS, loaded } from '../public/js/sim/p99.js';
import { clock } from '../public/js/sim/rr.js';
import { Voices } from '../public/js/ui/voices.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)), y = J('luminary210.sym');
const c = build('a15deorbit', bin('roms/luminary210.bin'), J('a15deorbit')), d = new Dsky(c.agc), w = new Crew(c, d), V = new Voices({ ready: false }, () => {}), said = []; w.sym = y; V.reg = y.FAILREG; V.sym = y; V.reset(c, 'a15deorbit'); V.say = (x) => said.includes(x) || said.push(x);
let p99 = false, up = false, bad = 0; const ok = (t, v, x) => { if (!v) bad++; console.log(v ? 'bien ' : 'MAL  ', t, x ?? ''); }; let mem = false;
for (let i = 0; i < 30000 && !(c.destroyed && c.t > c.touchdown.t + 5); i++) { w.tick(0.1); c.advance(0.1); const q = d.read(); p99 ||= q.prog === '99'; up ||= q.uplink; if (!mem && q.prog === '99') mem = LOADS.slice(0, 1).every((L) => loaded(c.agc.erasable, L)); V.update(c, q, 1); if (c.destroyed && V.drama.gone) V.drama.gone -= 400; }
const T = c.touchdown, e = c.end, km = Math.hypot(...c.place().map((x, i) => x - (c.land?.[i] || 0))) / 1000, late = clock(c.agc.erasable) - (181 * 3600 + 29 * 60 + 37);
ok('las teclas llegan por radio', up); ok('P99 corre desde la memoria borrable', p99 && mem); ok('sin rearranques ni alarmas', !c.agc.erasable[y.FAILREG]); ok('empuje', Math.abs(e.cut - e.on - 83) < 4, (e.cut - e.on).toFixed(1) + ' s (real: 83)');
ok('choca', c.destroyed, `${Math.hypot(T.vs, T.hs).toFixed(0)} m/s, ${(Math.atan2(-T.vs, T.hs) * 57.3).toFixed(1)}° (real: 1.700 y 3,2°)`); ok('distancia', Math.abs(km - 93) < 15, km.toFixed(0) + ' km (real: 93)'); ok('hora', Math.abs(late) < 30, late.toFixed(0) + ' s de diferencia'); ok('masa', Math.abs(c.totalMass - 2385) < 25, c.totalMass.toFixed(0) + ' kg (real: 2.385)');
const miss = [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => !said.includes('f_end' + n)); ok('voces', !miss.length, miss); process.exit(bad ? 1 : 0);
