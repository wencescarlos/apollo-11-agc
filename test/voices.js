// Vuela los descensos y la subida, y comprueba qué grabaciones suenan y cuándo.
import { readFileSync, existsSync } from 'node:fs';
import { AGC } from '../public/js/agc/cpu.js';
import { LunarModule } from '../public/js/sim/lm.js';
import { Apollo } from '../public/js/sim/apollo.js';
import { Crew } from '../public/js/sim/crew.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { Voices } from '../public/js/ui/voices.js';
import { ground } from '../tools/lib.js';
import { SCENARIOS } from '../public/js/sim/scenarios.js';
import { SAID } from '../public/js/ui/voices-num.js';
import { DUBS } from '../public/js/ui/voices-dub-data.js';
import { VOICES } from '../public/js/ui/voices-data.js';
const root = new URL('..', import.meta.url).pathname, read = (f) => readFileSync(root + 'public/' + f), js = (f) => JSON.parse(read('data/' + f + '.json')); let bad = 0;
for (const v of VOICES) if (!existsSync(`${root}public/audio/${v[0]}.mp3`)) { bad++; console.log('MAL  falta', v[0]); }
for (const v of VOICES) if (!DUBS[v[0]] || !existsSync(`${root}public/audio/d_${v[0]}.mp3`) || !!DUBS[v[0]][2] !== !!SAID[v[0]]) { bad++; console.log('MAL  doblaje', v[0]); }
let dub = false;
function fly(name, file, limit, set, want, never) {
  const s = js(file), ap = s.kind === 'apollo', rom = SCENARIOS[file]?.rom ?? (ap ? 'comanche055' : 'luminary099'), agc = new AGC(read(`roms/${rom}.bin`)), c = ap ? Apollo.restore(agc, s, s.lvs && js('as' + (495 + (s.flight || 11)))) : ground(LunarModule.restore(agc, s)), d = new Dsky(agc), w = ap ? new FlightCrew(c, d) : new Crew(c, d); if (SCENARIOS[file]?.at) c.at = SCENARIOS[file].at.map((x) => x.slice()); if (!ap) { c.crewDone = s.crewDone || {}; w.sym = js(rom + '.sym'); } set?.(c);
  const V = new Voices({ ready: false }, () => {}), log = []; V.reg = js(rom.replace('nby71', '') + '.sym').FAILREG; V.dub = dub; V.reset(c, name); V.say = function (id) { if (this.said.has(id)) return; this.said.add(id); if (/^[fg]_/.test(id)) return; log.push([id, c]); { const x = VOICES.find((u) => u[0] === id), D = dub && DUBS[id], o = D ? D[2] && [D[2]] : SAID[id], go = Math.max(c.t, free); free = go + (D ? D[0] : x[1]) + 0.35; if (o && 'hv'.includes(x[2][0])) due.push({ id, go, o: o[0], kind: x[2][0], t: go + o[0], at: +x[2].slice(1), k: x[2][0] }); } order.push(`${id}@${(ap ? c.met : V.tig ? c.t - V.tig : c.t).toFixed(0)}`); }; const order = [], due = [], mute = []; let hits = 0, free = 0, worst = 0, t0 = c.t;
  while (c.t - t0 < limit && !c.destroyed && !(c.landed && c.t > (c.touchdown?.t ?? 0) + 6)) { c.advance(0.1); w.tick(0.1); for (const q of due) if (!q.done && !q.on && c.t >= q.go) { q.on = 1; if (V.m && V.off(q)) { q.done = 1; mute.push(q.id); } } for (const q of due) if (!q.done && c.t >= q.t) { q.done = 1; const h = c.altitude() * 3.28084, v = Math.hypot(...c.groundVelocity()) * 3.28084, x = q.k === 'h' ? h : v; if (Math.abs(x - q.at) > Math.max(12, q.at * 0.06)) { bad++; console.log('MAL  dice', q.at, 'y la nave va a', x.toFixed(0), q.id); } else { hits++; worst = Math.max(worst, Math.abs(x - q.at) / q.at); } } V.update(c, d.read(), 1); }
  const ids = order.map((x) => x.split('@')[0]), miss = want.filter((x) => !ids.includes(x)), extra = never.filter((x) => ids.includes(x)), ok = !miss.length && !extra.length; if (!ok) bad++;
  console.log(ok ? 'OK  ' : 'MAL ', name, ids.length, 'voces', hits ? hits + ' cifras coinciden con la nave (la peor, a un ' + (worst * 100).toFixed(1) + ' %)' + (mute.length ? ', calladas por llegar tarde: ' + mute : '') : '', miss.length ? 'faltan ' + miss : '', extra.length ? 'sobran ' + extra : '', '\n     ', order.join(' '));
}
fly('pdi', 'pdi', 900, null, ['h33500', 'radar', 'gases', 'p64', 'h3000', 'polvo', 'contacto', 'aguila'], ['alarma1', 'a1201', 'f60']);
fly('alarm', 'pdi', 900, (c) => (c.rrSteal = true), ['alarma1', 'alarma2', 'misma', 'copiada', 'a1201', 'aguila'], ['f60']);
fly('avería', 'p64', 200, (c) => (c.what = { below: 900, fail: { engine: true }, news: '' }), ['h3000'], ['h700', 'contacto', 'aguila']);
fly('poco', 'p64', 260, (c) => (c.mass.descProp = 1290), ['cantidad', 'f60', 'f30'], []);
fly('launch', 'launch', 780, null, ['cuenta', 'giro', 'charlie', 'interior', 'segunda', 'orbita'], []);
fly('dos motores', 'launch', 200, (c) => (c.at = [[75, 'engineOut']]), ['minuto'], ['charlie']);
fly('tli', 'tli', 450, null, ['gotli', 'igntli'], []);
fly('a12launch', 'a12launch', 170, null, ['a12torre', 'a12luces', 'a12sce'], ['cuenta', 'giro']);
fly('a13launch', 'a13launch', 400, null, ['a13treinta', 'a13central'], []);
fly('a13problem', 'a13problem', 425, null, ['a13tanques', 'a13problema', 'a13golpe', 'a13busa', 'a13gas', 'a13kranz', 'a13peor'], []);
fly('a17pdi', 'a17pdi', 900, null, ['a17contacto'], ['contacto', 'aguila']);
dub = true; console.log('Dobladas:'); fly('pdi', 'pdi', 900, null, ['h33500', 'radar', 'p64', 'h3000', 'contacto', 'aguila'], ['alarma1']); fly('alarm', 'pdi', 900, (c) => (c.rrSteal = true), ['alarma1', 'aguila'], []);
process.exit(bad ? 1 : 0);
