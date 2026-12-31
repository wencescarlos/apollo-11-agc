// Vuela misiones inventadas y experimentos, y comprueba que las voces ficticias dicen lo que pasa y que las originales callan.
import { readFileSync, existsSync } from 'node:fs';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { apply, EXPERIMENTS } from '../public/js/sim/lab.js';
import { Voices } from '../public/js/ui/voices.js';
import { FICTION } from '../public/js/ui/voices-fic-data.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)); let bad = 0; const heard = new Set();
for (const v of FICTION) if (!existsSync(new URL(`audio/${v[0]}.mp3`, P))) { bad++; console.log('MAL  falta', v[0]); }
const drama = readFileSync(new URL('js/ui/drama.js', P), 'utf8'), known = new Set(FICTION.map((v) => v[0].slice(2))); for (const m of drama.matchAll(/say\(([^)]*)/g)) for (const q of m[1].matchAll(/'(\w+)'/g)) if (q[1] !== 'a' && !/^(63|64|65|66|entry|splashfar_)$/.test(q[1]) && !known.has(q[1])) { bad++; console.log('MAL  sin audio', q[1]); }
function fly(id, want, never = [], o = {}) {
  if (process.env.ONLY && !(o.name || id).includes(process.env.ONLY)) return;
  const s = SCENARIOS[id], snap = J(s.file), c = build(id, bin(`roms/${s.rom}.bin`), snap, snap.lvs ? J(`as${495 + (snap.flight || 11)}`) : undefined), rom = s.rom.replace('nby71', ''), sym = J(rom + '.sym'); if (o.edits) apply(c, s.rom, o.edits, sym, J(rom + '.map').labels);
  const lm = !!c.stage, d = new Dsky(c.agc), w = lm ? new Crew(c, d) : new FlightCrew(c, d), V = new Voices({ ready: false }, () => {}), log = []; V.reg = sym.FAILREG; V.reset(c, id, !!o.edits); V.say = function (x) { if (this.said.has(x)) return; this.said.add(x); log.push([x, c.t]); }; const t0 = c.t; let still = 0;
  for (let i = 0; i < (o.T || 1500) * 10; i++) { if (o.act && c.t - t0 > o.at) { o.act(c); o.act = null; o.done = 1; } if (!(o.hands && o.done)) w.tick(0.1); c.advance(0.1); V.update(c, d.read(), 1); if (c.destroyed || c.landed || (c.ended && c.phase !== 'entry') || (c.abort && !c.engineOn && c.t - (c.sep || 0) > 120 && c.altitude() > 12000)) { if (c.destroyed && V.drama.gone) V.drama.gone -= 200; if (++still > 60) break; } else still = 0; }
  const fic = log.filter((x) => /^f_/.test(x[0])), ids = fic.map((x) => x[0].slice(2)), old = log.filter((x) => !/^f_/.test(x[0]) && x[1] > (fic[0]?.[1] ?? Infinity)).map((x) => x[0]), miss = want.filter((x) => !ids.includes(x)), extra = never.filter((x) => ids.includes(x)), ok = !miss.length && !extra.length && !old.length; ids.forEach((x) => heard.add(x)); if (!ok) bad++;
  console.log(ok ? 'bien ' : 'MAL  ', o.name || id, '|', fic.map((x) => `${x[0].slice(2)}@${(x[1] - t0).toFixed(0)}`).join(' '), miss.length ? '| faltan ' + miss : '', extra.length ? '| sobran ' + extra : '', old.length ? '| originales a destiempo ' + old : ''); if (process.env.FIN) console.log(c.t - t0, c.landed, c.destroyed, c.splash, c.aim, c.touchdown); if (o.none && fic.length) { bad++; console.log('MAL   no debía hablar ninguna'); }
}
const X = (id, want, never, o) => { const e = EXPERIMENTS.find((x) => x.id === id); fly(e.go, want, never, { ...o, edits: e.edits, name: 'experimento ' + id }); };
fly('pdi', [], [], { none: true }); fly('alarm', [], [], { none: true }); fly('launch', [], [], { none: true, T: 780 });
X('poodoo', ['ign', 'thr', 'alarmdead', 'stage'], ['alarmok', 'orbit', 'down']); X('gas', ['nothr', 'p64high', 'toofast', 'silence'], ['down']); X('antes', ['p64high', 'contact', 'down'], ['toofast', 'hard']); X('tarde', ['p64low', 'toofast'], ['down']);
X('alto', ['p65high', 'bingo', 'stage', 'orbit'], ['down']); X('radar', ['p65high', 'orbit'], ['down']); X('golpe', ['hard'], ['down']); X('aborto', ['abort', 'noorbit'], ['orbit'], { at: 250, act: (c) => c.abortDescent() });
X('corto', ['liftoff', 'stage2', 'cutlow'], ['cutgood']); X('largo', ['cuthigh'], ['cutgood']); X('plomo', ['g8', 'mains', 'splashfar'], ['splash']);
fly('xlaunch', ['out1', 'out2'], ['cutgood'], { T: 400 }); fly('xguid', ['blind', 'cmcguid'], [], { T: 900 }); fly('xsecond', ['out1', 'cutgood'], ['out2'], { T: 1000 }); fly('xlightning', ['zap', 'cutgood'], [], { T: 900 }); fly('xinhibit', ['nogo'], [], { T: 500 }); fly('xsps', ['nosps'], [], { T: 900 });
fly('xlift', ['noroll'], ['splash'], { T: 300 }); fly('xchute', ['two', 'splash'], ['mains']); fly('xengine', ['engine', 'stage', 'orbit'], ['down']); fly('xfuel', ['fuel60']); fly('xradar', ['noradar'], ['radar']); fly('xreset', ['restart', 'restart2']); fly('xjet', ['jet']); fly('xgravity', ['gravity'], ['contact']);
fly('p64', ['lowthrust'], [], { at: 5, act: (c) => (c.fail.power = 0.7), T: 90, name: 'poca potencia' }); fly('p64', ['leak'], [], { at: 5, act: (c) => (c.fail.leak = 3), T: 60, name: 'fuga' }); fly('pdi', ['radarout'], [], { at: 200, act: (c) => (c.fail.radar = true), T: 420, name: 'sin radar' }); fly('p64', ['p66', 'jet'], [], { at: 5, act: (c) => { c.fail.jet = 5; c.mode = 'hold'; c.setSwitches(); c.rod(-1); }, hands: true, T: 60, name: 'a mano' }); fly('entry', ['nochute'], ['mains'], { at: 5, act: (c) => (c.fail.chutes = true), name: 'sin paracaídas' });
fly('pdi', ['abort', 'orbit'], ['ign', 'thr'], { at: 200, act: (c) => c.abortDescent(), name: 'aborto en el descenso real' }); fly('p64', ['dead'], [], { at: 40, act: (c) => c.killAGC(), T: 60, name: 'ordenador muerto' });
console.log('Sin oír en las pruebas:', [...known].filter((x) => !heard.has(x)).join(' ')); process.exit(bad ? 1 : 0);
