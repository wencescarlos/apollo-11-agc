/* Las maniobras a mano, con pilotos automáticos buenos y malos. */
import { readFileSync } from 'node:fs';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Manual13, Chase, Walker, Ball, gate } from '../public/js/sim/stunts.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
const root = new URL('../public/', import.meta.url), J = (f) => JSON.parse(readFileSync(new URL(`data/${f}.json`, root)));
let bad = 0; const say = (n, ok, t) => { if (!ok) bad++; console.log(ok ? 'bien ' : 'MAL  ', n.padEnd(30), t); };
const make = (id) => { const s = SCENARIOS[id], x = J(s.file); return build(id, readFileSync(new URL(`roms/${s.rom}.bin`, root)), x, x.lvs && J('as' + (495 + (s.flight || 11)))); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), sym = J('comanche055.sym');
for (const [name, law, ok] of [['aguja', null, (c) => c.miss().km < 12 && c.peakG < 9], ['siempre hacia arriba', 0, (c) => !c.chute && !c.destroyed && c.altitude() > 124000], ['siempre hacia abajo', Math.PI, (c) => c.destroyed || c.peakG > 15]]) {
  const c = make('m1'), d = new Dsky(c.agc), w = new FlightCrew(c, d), g = (x) => (x & 0o40000 ? -(0o77777 & ~x) : x), t0 = c.t; c.scs = { stick: 0 };
  while (!c.chute && !c.destroyed && c.t < t0 + 900 && !(c.marks.g05 !== undefined && c.altitude() > 124000)) { c.advance(0.05); w.tick(0.05); if (c.marks.g05 === undefined) continue; const e = c.agc.erasable, r = law ?? (['64', '65', '66', '67'].includes(d.read().prog) ? -(g(e[sym.ROLLC]) / 16384 + g(e[sym.ROLLC + 1]) / 2 ** 28) * 2 * Math.PI : 0); c.scs.stick = Math.max(-1, Math.min(1, wrap(r - c.bank) * 3)); }
  say('reentrada: ' + name, ok(c), c.chute ? `a ${c.miss().km.toFixed(1)} km, ${c.peakG.toFixed(1)} g` : c.destroyed ? `rota a ${c.peakG.toFixed(0)} g` : `rebota, pico de ${c.peakG.toFixed(1)} g`);
}
for (const good of [true, false]) {
  const c = make('m2'); c.mass.descProp -= 3900; c.dark = true; const p = (c.pilot = new Manual13(c, [0, 1, 0.2], [1, -0.1, 0.3])), u = (x, w) => { const s = x + w * 7; return Math.abs(s) > 0.3 ? Math.sign(s) : 0; };
  while (p.off === null && p.T < 60) { const e = p.error(c); if (good) p.stick = [u(-e.side, -p.w[0] * 57.3), u(-e.up, p.w[1] * 57.3)]; if (p.on === null && p.T > 0) p.fire(); if (p.burn >= (good ? 14 : 25)) p.cut(); c.advance(0.05); } c.advance(1); const r = p.result(c);
  say(good ? 'Apolo 13: bien hecho' : 'Apolo 13: sin tocar y tarde', r.ok === good, `${p.burn.toFixed(1)} s, ${p.worst.toFixed(1)}° de desvío, entrada a ${r.gamma.toFixed(1)}°`);
}
{ const c = make('m3'), p = (c.pilot = new Chase(c)); c.dark = true; while (p.stage !== 'brake') { p.skip(p.wait(), c); p.burn(...p.chart(), c); } p.skip(p.wait(), c); let n = 0;
  for (; n < 30000; n++) { const g = p.range(), d = p.drift(c), v = -g.v, w = gate(g.d); p.thc = [Math.abs(v - w) > 0.25 && g.d > 45 ? (v > w ? -1 : 1) : g.d <= 45 ? (v > 0.05 ? -1 : v < -0.1 ? 1 : 0) : 0, Math.abs(d[0]) > 0.1 ? Math.sign(d[0]) : 0, Math.abs(d[1]) > 0.1 ? -Math.sign(d[1]) : 0]; c.advance(0.05); if (g.d < 50 && Math.abs(v) < 0.2) break; }
  say('persecución', n < 30000 && p.used < 40 && p.t > 10500 && p.t < 13500, `${p.used.toFixed(1)} m/s en ${(p.t / 3600).toFixed(2)} h; ${p.log.map((x) => x[0] + ' ' + x[1].toFixed(1)).join(', ')}`); }
{ const b = new Ball(() => 0, 0, 0, 0, 7.7, 45); b.step(200); say('golf', Math.abs(b.carry - 36.6) < 1 && b.done, `${b.carry.toFixed(1)} m de vuelo, ${b.dist.toFixed(1)} en total`); const w = new Walker(() => 0, 0, 0, 0); w.thr = 1; for (let i = 0; i < 40; i++) w.step(0.5); const o = w.odo; w.thr = 0; for (let i = 0; i < 20; i++) w.step(0.5); w.high = 0; w.hop(); for (let i = 0; i < 10; i++) w.step(0.5); say('a pie', o > 25 && o < 45 && w.high > 0.5 && w.high < 0.8, `${o.toFixed(0)} m en 20 s, salto de ${(w.high * 100).toFixed(0)} cm`); }
for (const id of ['m4', 'm5', 'm10']) { const c = make(id); say(id, c.landed && c.touchdown.ok, 'posado'); }
{ const c = make('m6'); while (c.met < 60) c.advance(0.05); say('m6', c.agc.restarts >= 2 && c.altitude() > 3000 && !c.destroyed, `${c.agc.restarts} rearranques y el cohete sigue subiendo`); }
process.exit(bad ? 1 : 0);
