import { inflateSync } from 'node:zlib';
import { soil } from '../public/js/sim/scenarios.js';
import { Terrain } from '../public/js/sim/terrain.js';
import { readFileSync } from 'node:fs';
import { AGC } from '../public/js/agc/cpu.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { LunarModule } from '../public/js/sim/lm.js';
import { fromGimbals, mulS, unit } from '../public/js/sim/math.js';
export const root = new URL('..', import.meta.url).pathname;
export const sym = JSON.parse(readFileSync(root + 'public/data/luminary099.sym.json'));
export const DP = (a, p) => { const c = (x) => (x & 0o40000 ? -(0o37777 & ~x) : x); return c(a.erasable[p]) / 16384 + c(a.erasable[p + 1]) / 268435456; };
export const vec = (a, p) => [DP(a, p), DP(a, p + 2), DP(a, p + 4)];
export function loadAGC(rom, s) {
  const agc = new AGC(readFileSync(root + 'public/roms/' + rom + '.bin'));
  agc.erasable.set(s.erasable); agc.io.set(s.io); agc.out10.set(s.out10); agc.rupt.set(s.rupt);
  const b = (n, w = 1) => (s.state >> n) & ((1 << w) - 1);
  Object.assign(agc, { extra: b(2), intOn: b(3), inIsr: b(4), subst: b(5), pend: b(6), pendDelay: b(7, 3), extraDelay: b(10, 3), downValid: 1, downTime: 0,
    nightWatch: b(15), ruptLock: b(16), noRupt: b(17), tcTrap: b(18), noTC: b(19), standby: b(20), tookBZF: b(27), tookBZMF: b(28), trap31A: b(29), trap31B: b(30),
    nextZ: s.nextZ, ch7: s.ch7, index: s.index, scaler: s.scaler, dsky163: s.dsky163, cycle: 1 });
  return agc;
}
export function eagle(file, scenario = 'descent', rom = 'luminary099', init = {}) {
  const s = JSON.parse(readFileSync(file));
  const agc = loadAGC(rom, s.agc), sym = JSON.parse(readFileSync(root + `public/data/${rom}.sym.json`));
  const rls = vec(agc, sym.RLS).map((x) => x * 2 ** 27);
  if (scenario === 'ascent') {           // en la superficie: la vertical sale del peso medido
    s.r = mulS(unit(s.up), Math.hypot(...rls) + 3); s.v = [0, 0, 0]; s.PRPLEVEL.unshift('0:0');
  }
  const lev = s.PRPLEVEL.map((x) => +x.split(':')[1]);
  const lm = new LunarModule(agc, {
    r: s.r, v: s.v, body: fromGimbals(...s.gimbals), moonRadius: Math.hypot(...rls), scenario,
    mass: { descDry: +s.DSCEMPTYMASS[0], descProp: s.DSCFUEL[0] * lev[0], ascDry: +s.ASCEMPTYMASS[0], ascProp: +s.ASCFUEL[0], rcs: 287 * (lev[1] + lev[2]) / 2 },
    pipaBias: s.pipaBias, pipaScale: s.pipaScale, mode: 'hold', landed: scenario === 'ascent', ...init,
  });
  return { agc, lm, dsky: new Dsky(agc) };
}
export const press = (lm, k) => { if (k === 'P') { lm.agc.pro(true); lm.advance(0.15); lm.agc.pro(false); lm.advance(0.1); } else { lm.agc.key(KEYS[k]); lm.advance(0.12); lm.agc.writeIO(0o15, 0); } };
export const keys = (lm, s) => { for (const k of s) press(lm, k); };

/** Pone bajo la nave el relieve real de su lugar de alunizaje. */
const grounds = {};
export function ground(c) { if (c.stage && c.land) { const n = c.flight || 11; const b = grounds[n] ??= new Terrain(inflateSync(readFileSync(`${root}public/data/luna${n}.bin`))); c.terrain = b; soil(c); } return c; }
