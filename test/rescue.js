// Después del amerizaje: cada vuelo real flota como flotó, los flotadores lo enderezan a su hora y el narrador lo cuenta en orden.
import { readFileSync } from 'node:fs';
import { ground } from '../tools/lib.js';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { Voices } from '../public/js/ui/voices.js';
import { rescue, heel, air, tell, SEA } from '../public/js/sim/rescue.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)); let bad = 0; const ok = (t, v, x) => { if (!v) bad++; console.log(v ? 'bien ' : 'MAL  ', t.padEnd(38), x ?? ''); };
const open = (id) => { const s = SCENARIOS[id], c = ground(build(id, bin(`roms/${s.rom}.bin`), J(s.file))), d = new Dsky(c.agc), w = new FlightCrew(c, d); w.sym = J(s.rom + '.sym'); return { s, c, d, w }; };
for (const id of ['a8entry', 'a10entry', 'entry', 'a12entry', 'a13entry', 'xchute']) {
  const { s, c, d, w } = open(id), y = w.sym, V = new Voices({ ready: false }, () => {}), log = []; V.reg = y.FAILREG; V.sym = y; V.reset(c, id); V.say = function (x) { if (!this.said.has(x)) { this.said.add(x); log.push(x.replace(/^g_/, '')); } };
  let up = null, flip = 0, n = 0, lines = new Set(), wrong = 0; for (let i = 0; i < 30000 && !c.destroyed && !c.rec?.done; i++) { w.tick(0.1); c.advance(0.1); const R = rescue(c, false); V.update(c, d.read(), 1); if (!R) continue; n++; const h = heel(R), a = air(R), t = tell(R); flip = Math.max(flip, h); if (flip > 100 && h < 7) up ??= R.T; lines.add(t.replace(/^.*?amerizaje\. /, '')); if (!(h >= 0 && a >= 0 && a <= 1) || /undefined|NaN/.test(t)) wrong++; }
  const F = s.flight || 11, S = id === 'xchute' ? null : SEA[F], R = c.rec, r = log.filter((x) => x.startsWith('r_'));
  ok(id + ': flota como el de verdad', R && (flip > 100) === (S ? !!S.up : true) && (!S || R.S.real), flip > 100 ? 'boca abajo' : 'derecha'); if (S?.up) ok(id + ': derecha a su hora', Math.abs(up - S.up) < 4, `${up?.toFixed(0)} s; la de verdad, ${S.up}`);
  ok(id + ': el rescate termina', R?.done && !wrong && air(R) === 1, `${(n / 10).toFixed(0)} s de pantalla, ${lines.size} textos`); if (S) ok(id + ': el narrador', r.length >= (S.up ? 10 : 9) && r.includes('r_bags') && /^r_(deck|mqf)$/.test(r.at(-1)), r.join(' ')); else ok(id + ': sin narrador de la historia', !r.length);
}
{ // P27 con la tripulación automática apagada
  const { c, w } = open('csm'); w.try?.('27'); for (let i = 0; i < 3000 && !(w.run?.radio && !w.run.radio.length); i++) { const a = w.next(); if (a && (a.keys || a.do) && !w.queue.length && !w.run?.radio) w.perform(a); w.houston(0.1); if (w.queue.length && i % 4 === 0) w.type(w.queue.shift()); c.advance(0.1); } ok('P27 llega en manual', !!w.run?.radio && !w.run.radio.length, c.t.toFixed(0) + ' s'); }
process.exit(bad ? 1 : 0);
