// Abre uno a uno los programas del ordenador de la nave de mando y contesta a lo que piden, como haría la tripulación.
import { readFileSync } from 'node:fs';
import { AGC } from '../public/js/agc/cpu.js';
import { Apollo } from '../public/js/sim/apollo.js';
import { CommandModule } from '../public/js/sim/csm.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { CATALOG, guide } from '../public/js/sim/programs.js';
const root = new URL('..', import.meta.url).pathname, rope = readFileSync(root + 'public/roms/comanche055.bin'), only = process.argv[2], sym = JSON.parse(readFileSync(root + 'public/data/comanche055.sym.json')); let bad = 0;
for (const [, list] of CATALOG) for (const p of list) {
  if ((only && only !== p[0]) || (p[3] !== 'csm') || p[0] === '27') continue;
  const c = CommandModule.restore(new AGC(rope), JSON.parse(readFileSync(root + 'public/data/csm.json'))), d = new Dsky(c.agc), e = c.agc.erasable, seen = [], done = {}; let end = false, held = 0;
  const type = (t) => { for (const k of t) { if (k === 'P') { c.agc.pro(true); c.advance(0.25); c.agc.pro(false); c.advance(0.25); } else { c.agc.key(KEYS[k]); c.advance(0.35); } } };
  let last = '', q = 0, alarm = '';
  const go = (n) => { type('RV37E'); type(n + 'E'); c.advance(3); end = false; last = ''; q = 0;
    for (let i = 0; i < 1500 && !end; i++) {
    c.advance(1); const x = d.read(), k = x.verbRaw + x.nounRaw + x.r1 + x.flashing; if (x.progAlarm && !alarm) alarm = (e[sym.FAILREG] & 0o7777).toString(8); if (k !== last) { last = k; q = 0; continue; } if (++q < 2) continue;
    const a = guide(x, done, c); if (!a) { if (q > 900) break; continue; } if (!seen.length || seen.at(-1) !== x.verbRaw + x.nounRaw) seen.push(x.verbRaw + x.nounRaw); if (a.mark) done[a.mark] = true; if (a.stby) { c.agc.pro(true); c.advance(6); c.agc.pro(false); end = d.read().stby; break; } if (a.end || a.do) { end = true; if (a.keys) type(a.keys); break; } if (seen.length > 30) break; type(a.keys); last = '';
  } };
  if (p[6]) { go(p[6]); seen.push('|'); } go(p[0]);
  const x = d.read(), ok = end || x.prog === p[0]; if (!ok) bad++;
  console.log(ok ? 'OK  ' : 'MAL ', 'P' + p[0], end ? 'termina' : 'queda en marcha', `t=${c.t.toFixed(0)}`, seen.join(' '), alarm ? 'alarma ' + alarm : '', x.r1, x.r2, x.r3);
}
// Las estrellas: la tripulación centra y marca, y la plataforma tiene que volver a su sitio
const { FlightCrew } = await import('../public/js/sim/flightcrew.js');
for (const [n, check] of [['52', (c, e) => e < 0.03], ['51', (c, e, x) => x < 0.03], ['23', (c) => c.nav < 8], ['27', (c) => c.nav < 0.1]]) {
  if (only && only !== n) continue; const c = Apollo.restore(new AGC(rope), JSON.parse(readFileSync(root + 'public/data/stars.json'))), d = new Dsky(c.agc), w = new FlightCrew(c, d); c.nav = 99; w.try(n); let r2 = '';
  const er = () => { const p = c.imu.platform; return Math.hypot(p[1][2] - p[2][1], p[2][0] - p[0][2], p[0][1] - p[1][0]) / 2 * 57.3; };
  const { refsmmat } = await import('../public/js/sim/uplink.js'), { mm, transpose } = await import('../public/js/sim/math.js');
  for (let i = 0; i < 4500 && w.run; i++) { c.advance(0.1); w.tick(0.1); const x = d.read(); if (x.verbRaw + x.nounRaw === '0649' && x.flashing) c.nav = Math.abs(+x.r1) / 100; if (w.next()?.over) break; }
  if (n === '27') { const e = c.agc.erasable, M = c.ref, o = (v) => (v & 0o40000 ? -(0o37777 & ~v) : v), { tmv, sub, len, mulS, add } = await import('../public/js/sim/math.js'), { agcClock } = await import('../public/js/sim/uplink.js'), dp = (a, b) => (o(e[a]) / 16384 + o(e[a + 1]) / 268435456) * 2 ** b, r = [0, 2, 4].map((k) => dp(902 + k, 29)), t = dp(888, 28) / 100, dt = agcClock(c.agc) - t; c.nav = len(sub(r, tmv(M, add(c.r, mulS(c.v, -dt))))) / 1000; }
  const m = mm(refsmmat(c.agc), transpose(c.ref)), p = mm(c.imu.platform, transpose(m)), x = Math.hypot(p[1][2] - p[2][1], p[2][0] - p[0][2], p[0][1] - p[1][0]) / 2 * 57.3, ok = check(c, er(), x); if (!ok) bad++;
  console.log(ok ? 'OK  ' : 'MAL ', 'P' + n, `desvío de la plataforma ${er().toFixed(3)}°, respecto a lo que cree el ordenador ${x.toFixed(3)}°`, c.nav < 99 ? `navegación ${c.nav.toFixed(2)}` : '');
}
process.exit(bad ? 1 : 0);
