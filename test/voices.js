// Vuela los descensos y la subida, y comprueba qué grabaciones suenan y cuándo.
import { readFileSync, existsSync } from 'node:fs';
import { AGC } from '../public/js/agc/cpu.js';
import { LunarModule } from '../public/js/sim/lm.js';
import { Apollo } from '../public/js/sim/apollo.js';
import { Crew } from '../public/js/sim/crew.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { Voices } from '../public/js/ui/voices.js';
import { VOICES } from '../public/js/ui/voices-data.js';
const root = new URL('..', import.meta.url).pathname, read = (f) => readFileSync(root + 'public/' + f), js = (f) => JSON.parse(read('data/' + f + '.json')); let bad = 0;
for (const v of VOICES) if (!existsSync(`${root}public/audio/${v[0]}.mp3`)) { bad++; console.log('MAL  falta', v[0]); }
function fly(name, file, limit, set, want, never) {
  const s = js(file), ap = s.kind === 'apollo', agc = new AGC(read(`roms/${ap ? 'comanche055' : 'luminary099'}.bin`)), c = ap ? Apollo.restore(agc, s, js('as506')) : LunarModule.restore(agc, s), d = new Dsky(agc), w = ap ? new FlightCrew(c, d) : new Crew(c, d); if (!ap) c.crewDone = s.crewDone || {}; set?.(c);
  const V = new Voices({ ready: false }, () => {}), log = []; V.reg = js(ap ? 'comanche055.sym' : 'luminary099.sym').FAILREG; V.reset(c, name); V.say = function (id) { if (this.said.has(id)) return; this.said.add(id); log.push([id, c]); order.push(`${id}@${(ap ? c.met : V.tig ? c.t - V.tig : c.t).toFixed(0)}`); }; const order = []; let t0 = c.t;
  while (c.t - t0 < limit && !c.destroyed && !(c.landed && c.t > (c.touchdown?.t ?? 0) + 6)) { c.advance(0.1); w.tick(0.1); V.update(c, d.read(), 1); }
  const ids = order.map((x) => x.split('@')[0]), miss = want.filter((x) => !ids.includes(x)), extra = never.filter((x) => ids.includes(x)), ok = !miss.length && !extra.length; if (!ok) bad++;
  console.log(ok ? 'OK  ' : 'MAL ', name, ids.length, 'voces', miss.length ? 'faltan ' + miss : '', extra.length ? 'sobran ' + extra : '', '\n     ', order.join(' '));
}
fly('pdi', 'pdi', 900, null, ['h33500', 'radar', 'gases', 'p64', 'h3000', 'polvo', 'contacto', 'aguila'], ['alarma1', 'a1201', 'f60']);
fly('alarm', 'pdi', 900, (c) => (c.rrSteal = true), ['alarma1', 'alarma2', 'misma', 'copiada', 'a1201', 'aguila'], ['f60']);
fly('xengine', 'p64', 200, (c) => (c.what = { below: 900, fail: { engine: true }, news: '' }), ['h3000'], ['h700', 'contacto', 'aguila']);
fly('poco', 'p64', 260, (c) => (c.mass.descProp = 1290), ['cantidad', 'f60', 'f30'], []);
fly('launch', 'launch', 780, null, ['cuenta', 'giro', 'charlie', 'interior', 'segunda', 'orbita'], []);
fly('xlaunch', 'launch', 200, (c) => (c.at = [[75, 'engineOut']]), ['minuto'], ['charlie']);
fly('tli', 'tli', 450, null, ['gotli', 'igntli'], []);
process.exit(bad ? 1 : 0);
