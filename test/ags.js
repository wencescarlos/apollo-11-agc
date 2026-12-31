/* El AGS: su ordenador, el DEDA, el diálogo con el AGC y abortos completos con el ordenador principal muerto. */
import { readFileSync } from 'node:fs';
import { SCENARIOS, build, equip, agsAt } from '../public/js/sim/scenarios.js';
import { LunarModule } from '../public/js/sim/lm.js';
import { AGC } from '../public/js/agc/cpu.js';
import { fpFor } from '../public/js/sim/ags.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { len, sub, cross } from '../public/js/sim/math.js';
const root = new URL('../public/', import.meta.url), bin = (f) => new Uint8Array(readFileSync(new URL(`roms/${f}.bin`, root)));
let bad = 0; const say = (n, ok, t) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'MAL  ', n.padEnd(34), t); };
const make = (id) => { const s = SCENARIOS[id]; return equip(build(id, bin(s.rom), JSON.parse(readFileSync(new URL(`data/${s.file}.json`, root)))), id, bin('fp' + fpFor(s.flight))); };
const orbit = (c) => { const mu = 4.902778e12, r = len(c.r), v = len(c.v), a = 1 / (2 / r - v * v / mu), h = len(cross(c.r, c.v)), e = Math.sqrt(Math.max(0, 1 - h * h / mu / a)); return [a * (1 - e) - c.moonRadius, a * (1 + e) - c.moonRadius].map((x) => x / 1000); };
const read = (c, a) => { c.ags.enter(`C${a}R`); c.advance(4); return c.ags.shown; };
{ // lecturas del DEDA y mensajes de error
  const c = make('pdi'), h = read(c, 337), v = read(c, 367); say('DEDA 337, altura', h.addr === '337' && Math.abs(+h.data * 185.2 - c.altitude()) < 200, h.sign + h.data); say('DEDA 367, velocidad vertical', v.sign === '-' && +v.data < 60, v.sign + v.data);
  c.ags.enter('C400+00000E'); c.advance(5); const z = c.ags.cpu.m[256]; c.ags.enter('C400+10000E'); c.advance(5); say('DEDA 400, cambiar de modo', z === 0 && c.ags.cpu.m[256] === 1 << 14, 'modo 0 y modo 1'); c.ags.press('C'); c.ags.press('9'); say('OPR ERR', c.ags.deda.err, 'la dirección es octal');
}
{ // los dos ordenadores hablan: V47 dicta el vector de estado
  const c = make('early'), d = new Dsky(c.agc), m = c.ags.cpu.m, K = (s) => { for (const k of s) { if (k === 'P') { c.agc.pro(true); c.advance(0.2); c.agc.pro(false); } else c.agc.key(KEYS[k]); c.advance(0.3); } };
  c.advance(5); m[0o340] += 300; m[0o360] += 300; c.advance(4); const e0 = Math.abs(c.ags.nav.h - c.altitude()); c.ags.enter('C414+10000E'); c.advance(6); K('V47E'); c.advance(3); const k = d.read().r1; K('P'); c.advance(30); const e1 = Math.abs(c.ags.nav.h - c.altitude());
  say('R47: el AGC dicta al AGS', e0 > 1500 && e1 < 300 && k === '+00090', `error de altura de ${e0.toFixed(0)} a ${e1.toFixed(0)} m; factor K de ${+k} horas`);
}
{ const c = make('pdi'), w = new Crew(c, new Dsky(c.agc)); c.smooth = true; while (!c.landed && c.t < 1000) { c.advance(0.1); w.tick(0.1); } const e = Math.abs(c.ags.nav.h - c.altitude()); say('descenso normal, AGS a la escucha', c.touchdown?.ok && e < 300, `al posarse se equivoca en ${e.toFixed(0)} m`); c.advance(1); for (let i = 0; i < 120; i++) { c.advance(0.1); w.tick(0.1); } say('413 dentro', !!(c.ags.cpu.m[0o604] & 0o400000), 'sabe que está en el suelo'); }
/** Vuela con tripulación hasta que toca, mata el AGC y deja que ella aborte. */
const abort = (name, id, when, lo, hi, save) => {
  let c = make(id), w = new Crew(c, new Dsky(c.agc)); while (!when(c) && c.t < 1500) { c.advance(0.1); w.tick(0.1); } const h = c.altitude(); c.killAGC(); let i = 0;
  for (; i < 9000 && !c.destroyed; i++) { c.advance(0.1); w.tick(0.1); if (save && i === 600) { c = LunarModule.restore(new AGC(bin(SCENARIOS[id].rom)), JSON.parse(JSON.stringify(c.save())), bin('fp' + c.ags.fp)); w = new Crew(c, new Dsky(c.agc)); } if (c.abort && c.ags.wasOn && !c.ags.engine && !c.engineOn && c.altitude() > 9000) break; }
  const o = orbit(c); say(name, !c.destroyed && o[0] > lo && o[1] < hi, `de ${h.toFixed(0)} m a ${o[0].toFixed(1)} × ${o[1].toFixed(1)} km, ${c.staged ? 'motor de ascenso' : 'motor de descenso'}, FP${c.ags.fp}`);
};
const below = (h) => (c) => c.thrust > 20000 && c.altitude() < h;
abort('aborto a mitad del frenado', 'pdi', (c) => c.ignited && c.t > 200, 10, 300);
abort('aborto a 6 km', 'pdi', below(6000), 10, 300);
abort('aborto en P64, con retroceso', 'p64', (c) => c.t > 12, 14, 110, true);
abort('aborto a 100 m', 'final', (c) => c.t > 4, 14, 110);
abort('despegue sin AGC', 'ascent', (c) => c.liftoff && c.t > c.liftoff + 60, 14, 110);
for (const n of [12, 13, 14, 15, 16, 17]) abort('Apolo ' + n + ', cerca del suelo', `a${n}final`, (c) => c.t > 4, 12, 110);
say('sin AGS donde no toca', agsAt('m3') === null && agsAt('benchlm') === null && agsAt('launch') === null && agsAt('m8') !== null, '');
process.exit(bad ? 1 : 0);
