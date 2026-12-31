// El narrador habla en los vuelos reales que no tienen grabaciones, calla cuando el vuelo se aparta de la historia, y cada paso de cada lección tiene voz.
import { readFileSync, existsSync } from 'node:fs';
import { ground } from '../tools/lib.js';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { Voices } from '../public/js/ui/voices.js';
import { GUIDE } from '../public/js/ui/voices-guide-data.js';
import { LESSONS } from '../public/js/ui/goals.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)); let bad = 0; const ok = (t, v, x) => { if (!v) bad++; console.log(v ? 'bien ' : 'MAL  ', t.padEnd(34), x ?? ''); };
const lost = Object.keys(GUIDE).filter((k) => !existsSync(new URL(`audio/g_${k}.mp3`, P)) || !(GUIDE[k][0] > 0.6)); ok('todas las grabaciones están', !lost.length, lost.join(' ') || Object.keys(GUIDE).length);
for (const [id, L] of Object.entries(LESSONS)) { const n = [...L.steps.keys()].map((i) => `${id}_${i + 1}`).concat(id + '_fin').filter((k) => !GUIDE[k]); if (n.length) ok(id, false, 'sin voz: ' + n); } ok('voz en cada paso', !bad);
for (const [id, s] of Object.entries(SCENARIOS)) if ((s.stunt || s.dare) && !s.crisis && !GUIDE[id]) ok('presentación de ' + id, false);
function fly(id, T, act) {
  const s = SCENARIOS[id], snap = J(s.file), c = ground(build(id, bin(`roms/${s.rom}.bin`), snap, snap.lvs ? J(`as${495 + (snap.flight || 11)}`) : undefined)), y = J(s.rom.replace('nby71', '') + '.sym'), d = new Dsky(c.agc), w = c.stage ? new Crew(c, d) : new FlightCrew(c, d), V = new Voices({ ready: false }, () => {}), log = []; w.sym = y; w.vdg = y.VDGVERT; V.reg = y.FAILREG; V.sym = y; V.reset(c, id); V.say = function (x) { if (!this.said.has(x)) { this.said.add(x); log.push(x); } }; const t0 = c.t;
  for (let i = 0; i < T * 10; i++) { if (act && i === act[0] * 10) act[1](c); w.tick(0.1); c.advance(0.1); V.update(c, d.read(), 1); } return log;
}
const g = (l) => l.filter((x) => x.startsWith('g_')).map((x) => x.slice(2)), has = (id, T, want) => { const l = g(fly(id, T)), m = want.filter((x) => !l.includes(x)); ok('narrador en ' + id, !m.length, m.length ? 'faltan ' + m : l.join(' ')); };
has('loi', 470, ['loi0', 'loi1', 'loi2', 'loi3']); has('a10tei', 270, ['tei0', 'tei1', 'tei2']); has('a12launch', 770, ['s12', 'lq', 'l2', 'lt', 'l3', 'lo']); has('entry', 940, ['e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6']); has('a17pdi', 780, ['d0', 'd1', 'd2', 'p17', 'd3', 'd4', 'd5', 'd7', 'd8']); has('redock', 130, ['red0', 'red1']); has('ascent', 520, ['as0', 'as1', 'as2', 'as3', 'as4']);
{ const l = g(fly('pdi', 300)); ok('calla en el descenso del Apolo 11', !l.length, l.join(' ')); }
{ const l = fly('loi', 200, [120, (c) => { c.fail.sps = true; }]), i = l.findIndex((x) => x === 'f_spscut'); ok('calla si algo falla', i > 0 && !l.slice(i).some((x) => x.startsWith('g_')), l.join(' ')); }
{ const l = g(fly('xengine', 60)); ok('calla en lo inventado', !l.length); }
{ // en una lección solo habla la instructora
  const V = new Voices({ ready: false }, () => {}), c = build('t8', bin('roms/luminary099.bin'), J('radar')); V.sym = J('luminary099.sym'); V.reg = V.sym.FAILREG; V.reset(c, 't8'); const d = new Dsky(c.agc); for (let i = 0; i < 300; i++) { c.advance(0.1); V.update(c, d.read(), 1); } V.lesson('t8_1'); V.lesson('t8_2'); ok('la lección corta el paso anterior', V.queue.length === 1 && V.queue[0].p.id === 'g_t8_2', V.queue.map((q) => q.p.id).join(' ')); V.setGuide(false); V.lesson('t8_3'); ok('y se puede apagar', !V.queue.length); }
process.exit(bad ? 1 : 0);
