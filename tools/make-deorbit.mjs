// Punto de partida de «El final del Falcon»: un aborto y un encuentro completos con el Luminary 210 dejan la etapa de ascenso en órbita, con su
// plataforma alineada y su ordenador en P00. De ahí se avanza hasta que el encendido acabe junto a la estación sísmica del Apolo 15.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { AGC } from '../public/js/agc/cpu.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { LunarModule } from '../public/js/sim/lm.js';
import { Crew } from '../public/js/sim/crew.js';
import { build, mother } from '../public/js/sim/scenarios.js';
import { coast, uplink, clock, apsides } from '../public/js/sim/rr.js';
import { mulS, add, sub, unit, dot, len, cross, rotateBasis } from '../public/js/sim/math.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)), y = J('luminary210.sym'), rom = () => bin('roms/luminary210.bin'), base = process.argv[2] || '/tmp/falcon.json';
if (!existsSync(base)) {
  const c = build('a15final', rom(), J('a15final')); mother(c, 'a15final', y); const d = new Dsky(c.agc), w = new Crew(c, d); w.sym = y; w.vdg = y.VDGVERT; let a = 0;
  while (!(c.rdv?.stage === 'brake' && d.read().prog === '00' && c.t > (c.rdv.step.p00 || 1e9) + 40)) { c.advance(0.1); w.tick(0.1); if (!a && c.t > 5) { a = 1; c.abortStage(); } if (!c.orbit && c.staged && !c.thrust && c.altitude() > 15000 && c.t > c.sep + 60) c.orbit = true; if (c.t > 40000 || c.destroyed) throw new Error('sin encuentro'); }
  writeFileSync(base, JSON.stringify(c.save()));
}
const IMPACT = 181 * 3600 + 29 * 60 + 37, WEST = 83000, DV = 60.96, BURN = 83.5, AHEAD = 360;
const c = LunarModule.restore(new AGC(rom()), JSON.parse(readFileSync(base))), R = c.moonRadius;
// El Falcon se soltó de la nave de mando en una órbita casi circular de unos 100 km; la nave de mando se apartó un poco
{ const u = unit(c.r), n = unit(cross(c.r, c.v)), k = Math.sqrt(4.902778e12 / (R + 100000)); c.r = mulS(u, R + 100000); c.v = mulS(cross(n, u), k); c.csm = { r: c.r.slice(), v: mulS(c.v, 1 + 1.2 / k) }; }
/** Dónde y cuándo cae si el encendido empieza dentro de T segundos. */
function drop(T) {
  let o = coast(c, T); const N = 20; for (let i = 0; i < N; i++) { o = coast(o, BURN / N / 2); const u = unit(o.r), f = unit(sub(o.v, mulS(u, dot(o.v, u)))); o.v = add(o.v, mulS(f, -DV / N)); o = coast(o, BURN / N / 2); }
  let t = T + BURN; while (len(o.r) > R) { o = coast(o, 1); t++; } const s = rotateBasis([[1, 0, 0], [0, 1, 0], [0, 0, 1]], mulS(c.omega, -(c.t + t))), q = [0, 1, 2].map((i) => s[0][i] * o.r[0] + s[1][i] * o.r[1] + s[2][i] * o.r[2]); const w = R * Math.atan2(q[2], q[0]), n = R * Math.asin(q[1] / R); const uu = unit(o.r); return { t, w, n, gamma: Math.asin(-dot(uu, o.v) / len(o.v)) * 57.29578, v: len(o.v) };
}
let best = null; for (let T = 7200; T < 15200; T += 20) { const q = drop(T); if (!best || Math.abs(q.w - WEST) < Math.abs(best.w - WEST)) best = { T, ...q }; } for (let T = best.T - 20; T < best.T + 20; T++) { const q = drop(T); if (Math.abs(q.w - WEST) < Math.abs(best.w - WEST)) best = { T, ...q }; }
console.log(best, apsides(c, R).map((x) => x / 1000)); const go = best.T - AHEAD, tig = IMPACT - (best.t - best.T);
Object.assign(c, coast(c, go)); c.csm = coast(c.csm, go); c.t += go; c.w = [0, 0, 0]; const n = Math.round((tig - AHEAD) * 100); c.agc.erasable[0o24] = Math.floor(n / 16384); c.agc.erasable[0o25] = n % 16384;
c.rdv = null; c.rr.on = c.rr.auto = false; c.abort = ''; c.mode = 'auto'; c.arm(false); c.setTHC?.(0, 0, 0); c.push(0, 0, 0); c.setRHC(0, 0, 0); c.setSwitches(); c.mass.rcs = 165; c.mass.ascProp = 142; c.sep = undefined; c.sepState = undefined; c.gain = undefined; c.ignited = false; c.leap = 0; c.scenario = 'deorbit'; c.orbit = true; c.hand = 0;
uplink(c.agc, y, c, 'LEM'); uplink(c.agc, y, c.csm, 'CSM'); for (let i = 0; i < 100; i++) c.advance(0.1); c.end = { tig: Math.round(tig), west: 93000 }; const s = c.save(); s.crewDone = {}; s.kind ??= 'lm';
writeFileSync(new URL('data/a15deorbit.json', P), JSON.stringify(s)); console.log('a15deorbit.json', JSON.stringify(s).length, 'P' + new Dsky(c.agc).read().prog, clock(c.agc.erasable));
