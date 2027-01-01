// Vuela a 4× y a 16× con «frenar para escuchar», con un reloj de mentira, y comprueba que se oye todo, a 1×, sin tirones y con las cifras en su sitio.
import { readFileSync } from 'node:fs';
import { ground } from '../tools/lib.js';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { Voices } from '../public/js/ui/voices.js';
import { Listen } from '../public/js/ui/listen.js';
import { VOICES } from '../public/js/ui/voices-data.js';
import { FICTION } from '../public/js/ui/voices-fic-data.js';
import { GUIDE } from '../public/js/ui/voices-guide-data.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)), LEN = Object.fromEntries([...VOICES, ...FICTION].map((v) => [v[0], v[1]])); for (const k in GUIDE) LEN['g_' + k] = GUIDE[k][0];
let bad = 0, now = 0, jobs = []; const ok = (t, v, x) => { if (!v) bad++; console.log(v ? 'bien ' : 'MAL  ', t.padEnd(40), x ?? ''); };
performance.now = () => now * 1000; globalThis.setTimeout = (f, ms) => { const j = { f, t: now + ms / 1000 }; jobs.push(j); return j; }; globalThis.clearTimeout = (j) => { jobs = jobs.filter((x) => x !== j); };
/** ear: con el ajuste. Devuelve lo que se ha oído, con la velocidad y la altura de ese momento. */
function fly(id, speed, { T = 800, listen = true, act } = {}) {
  const s = SCENARIOS[id], snap = J(s.file), c = ground(build(id, bin(`roms/${s.rom}.bin`), snap, snap.lvs ? J(`as${495 + (snap.flight || 11)}`) : undefined)), y = J(s.rom + '.sym'), d = new Dsky(c.agc), w = c.stage ? new Crew(c, d) : new FlightCrew(c, d), ear = new Listen(), heard = [], t0 = c.t; w.sym = y; w.vdg = y.VDGVERT; now = 0; jobs = [];
  const V = new Voices({ ready: true, voice: () => ({ stop() {} }) }, () => {}); V.load = (k) => ({ then(f) { heard.push({ id: V.playing.id, r: ear.rate, t: now, sim: c.t - t0, h: c.altitude(), p: V.playing.p }); f({ duration: LEN[V.playing.id] }); return { catch() {} }; } }); V.reg = y.FAILREG; V.sym = y; V.reset(c, id); V.hold = () => listen && speed > 1 && !ear.calm(); ear.pick(speed, false);
  let worst = 0, last = ear.rate, done = 0, fast = 0;
  for (let n = 0; c.t - t0 < T && done < 40 * 60; n++) {
    now += 1 / 60; for (const j of jobs.filter((x) => x.t <= now)) { jobs = jobs.filter((x) => x !== j); j.f(); } if (act && c.t - t0 > act[0]) { act[1](c); act = null; }
    const r = listen ? ear.step(1 / 60, speed, V.busy()) : speed; worst = Math.max(worst, Math.abs(Math.log(r / last))); last = r; if (r > speed * 0.9) fast += 1 / 60; for (let left = r / 60; left > 1e-4;) { const q = Math.min(0.05, left); w.tick(q); c.advance(q); left -= q; }
    V.lead = listen ? ear.lead() : 0; if (n % (listen && ear.rate > 2 ? 2 : 6) === 0) V.update(c, d.read(), listen ? 1 : speed); if (c.landed || c.destroyed) done++;
    for (const x of heard) if ((x.p.kind === 'h') && x.at === undefined && now >= x.t + V.at(x.p)) x.at = c.altitude() * 3.28084;
  }
  return { heard, ids: heard.map((x) => x.id), worst, now, sim: c.t - t0, fast, c };
}
const all = (t, a, b, min) => { const miss = b.ids.filter((x) => !a.ids.includes(x)), late = a.heard.filter((x) => x.r > 1.65), off = a.heard.filter((x) => x.at && Math.abs(x.at - x.p.at) > Math.max(20, x.p.at * 0.07)); ok(t + ': se oye', a.ids.length >= b.ids.length * min, `${a.ids.length} de ${b.ids.length}${miss.length ? ', faltan ' + miss.join(' ') : ''}`); ok(t + ': siempre despacio', !late.length, late.map((x) => x.id + ' a ' + x.r.toFixed(1))); ok(t + ': cifras en su sitio', !off.length, off.map((x) => `${x.id} a ${x.at.toFixed(0)}`)); ok(t + ': sin tirones', a.worst < 0.12, `${((Math.exp(a.worst) - 1) * 100).toFixed(1)} % por imagen`); ok(t + ': y gana tiempo', a.now < b.now * 0.9, `${a.now.toFixed(0)} s en vez de ${b.now.toFixed(0)}`); };
for (const [id, T] of [['pdi', 800], ['a17pdi', 800], ['loi', 460]]) { const one = fly(id, 1, { T }); for (const s of [4, 16]) all(`${id} a ${s}×`, fly(id, s, { T }), one, 0.85); }
{ const act = [60, (c) => { c.fail.engine = true; }], one = fly('p64', 1, { T: 200, act }), a = fly('p64', 16, { T: 200, act }); ok('avería a 16×: se entera', a.ids.some((x) => /^f_/.test(x)) && a.heard.every((x) => x.r < 1.65), `${a.ids.length} de ${one.ids.length}: ${a.ids.slice(0, 8).join(' ')}`); }
{ const a = fly('loi', 16, { T: 460, listen: false }); ok('sin el ajuste, callan y vuela', !a.ids.length && a.now < 35, a.now.toFixed(0) + ' s'); }
process.exit(bad ? 1 : 0);
