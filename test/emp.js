// Programas de memoria borrable del manual del MIT, cargados por radio en el Luminary 210 original.
import { readFileSync } from 'node:fs';
import { build } from '../public/js/sim/scenarios.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { EMP102, running } from '../public/js/sim/emp.js';
import { LESSONS } from '../public/js/ui/goals.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)), y = J('luminary210.sym'); let bad = 0; const ok = (t, v, x) => { if (!v) bad++; console.log(v ? 'bien ' : 'MAL  ', t, x ?? ''); };
const open = () => { const c = build('t6', bin('roms/luminary210.bin'), J('tecla')), d = new Dsky(c.agc), w = new Crew(c, d); w.sym = y; return { c, d, w }; };
{ const { c, d, w } = open(), key = (t) => { for (const k of t) { if (k === 'S') { c.gmbl(); c.advance(0.4); } else if (k === c.tecla.broken) c.tecla.hits++; else { c.agc.key(KEYS[k]); c.advance(0.2); } } }, wait = (s) => { for (let i = 0; i < s * 10; i++) { w.tick(0.1); c.advance(0.1); } };
  const S = LESSONS.t6.steps, mem = {}, hit = (i, m = {}) => S[i][1](c, d.read(), m, {}); key('V16N36E'); wait(1); ok('sin ENTR no hay reloj', hit(0) && !/\d/.test(d.read().r3)); let t = 0; while (!hit(1, mem) && t++ < 120) wait(1); ok('Houston carga el EMP 100A y lo arranca', running(c.agc.erasable), t + ' s');
  key('V16N36S'); wait(1); ok('el interruptor hace de ENTR', hit(2), d.read().r3); key('V37S30S'); wait(3); ok('cambia de programa', hit(3), 'P' + d.read().prog); key('V34S'); wait(2); ok('y termina', hit(4)); c.advance(300); ok('sigue en marcha, sin rearranques', running(c.agc.erasable) && !c.agc.restarts && !d.read().progAlarm); }
{ const { c, d } = open(); for (const k of EMP102 + 'V31E') { c.agc.key(KEYS[k]); c.advance(0.2); } c.advance(1); ok('EMP 102: rearranque con alarma 31211', c.agc.erasable[y.FAILREG] === 0o31211 && d.read().progAlarm); }
process.exit(bad ? 1 : 0);
