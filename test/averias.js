// Cada avería en cada tipo de vuelo: las grabaciones originales, que dicen que todo va bien, tienen que callar, y alguien tiene que decir lo que pasa.
import { readFileSync } from 'node:fs';
import { ground } from '../tools/lib.js';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { Voices } from '../public/js/ui/voices.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)); let bad = 0;
/** o: at, cuándo; act, qué; crew: false si nadie teclea; T, cuánto dura. want: lo que hay que oír. quiet: segundos que pueden seguir sonando las originales tras la avería. */
function fly(name, id, want, { at = 0, act, crew = true, T = 700, quiet = 6, never = [] } = {}) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  const s = SCENARIOS[id], snap = J(s.file), c = ground(build(id, bin(`roms/${s.rom}.bin`), snap, snap.lvs ? J(`as${495 + (snap.flight || 11)}`) : undefined)), y = J(s.rom.replace('nby71', '') + '.sym'), d = new Dsky(c.agc), w = c.stage ? new Crew(c, d) : new FlightCrew(c, d), V = new Voices({ ready: false }, () => {}), log = [], t0 = c.t; w.sym = y; w.vdg = y.VDGVERT; V.reg = y.FAILREG; V.sym = y; V.reset(c, id); V.say = function (x) { if (!this.said.has(x)) { this.said.add(x); log.push([x, c.t - t0]); } };
  let done = !act, still = 0; for (let i = 0; i < T * 10; i++) { if (!done && c.t - t0 >= at) { done = true; if (act === 'nadie') crew = false; else act(c); } if (crew) w.tick(0.1); c.advance(0.1); V.update(c, d.read(), 1); if (c.destroyed || c.landed) { if (V.drama.gone) V.drama.gone -= 800; if (++still > 120) break; } }
  const fic = log.filter((x) => /^f_/.test(x[0])).map((x) => x[0].slice(2)), old = act && act !== 'nadie' ? log.filter((x) => !/^f_/.test(x[0]) && x[1] > at + quiet).map((x) => x[0]) : [], miss = want.filter((x) => !fic.includes(x)), extra = never.filter((x) => fic.includes(x)), ok = !miss.length && !old.length && !extra.length; if (!ok) bad++;
  console.log(ok ? 'bien ' : 'MAL  ', name, '|', fic.filter((x) => !/^[ahs]_|^a\d/.test(x)).join(' ').slice(0, 150), miss.length ? '| faltan ' + miss : '', old.length ? '| originales a destiempo ' + old : '', extra.length ? '| sobran ' + extra : '');
}
fly('nadie autoriza el radar', 'pdi', ['v57', 'navneg'], { at: 60, act: 'nadie', T: 950 });
fly('nadie enciende para bajar', 'pdi', ['noign'], { crew: false, T: 120 }); fly('nadie frena en la Luna', 'loi', ['noburn'], { crew: false, T: 160 }); fly('nadie enciende para volver', 'tei', ['noburn2'], { crew: false, T: 160 });
fly('la plataforma se desvía', 'pdi', ['navdrift'], { at: 5, act: (c) => { c.fail.drift = 5; }, T: 260, quiet: 45 }); fly('media gravedad', 'p64', ['gravlow'], { at: 5, act: (c) => { c.fail.gravity = 0.6; }, T: 120 });
for (const id of ['launch', 'tli', 'dock', 'loi', 'tei', 'entry']) fly('corte de corriente en ' + id, id, [id === 'launch' ? 'zap' : 'restart'], { at: 40, act: (c) => c.powerGlitch(), T: 80 });
fly('el motor se para a medias', 'loi', ['spscut'], { at: 120, act: (c) => { c.fail.sps = true; }, T: 160, never: ['nosps'] }); fly('el motor no arranca', 'tei', ['nosps'], { at: 2, act: (c) => { c.fail.sps = true; }, T: 120, never: ['spscut'] });
fly('propulsor atascado en la nave de mando', 'tei', ['jetcm'], { at: 5, act: (c) => { c.fail.jet = 0; }, T: 40 }); fly('volver a casa', 'rte', ['rtego', 'rtedone'], { T: 1500 });
fly('posarse en un cráter', 'c7', ['crater', 'hardcrater'], { T: 400, never: ['down', 'down_b'] });
fly('aborto tardío del despegue', 'launch', ['aborthi', 'mains'], { at: 600, act: (c) => c.abortLaunch(), T: 1500, never: ['nosea1', 'launchlost'] });
process.exit(bad ? 1 : 0);
