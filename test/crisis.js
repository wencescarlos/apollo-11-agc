// Los desafíos con programas de emergencia del MIT, jugados de principio a fin: los que salen bien y los que salen mal.
import { readFileSync } from 'node:fs';
import { build, SCENARIOS } from '../public/js/sim/scenarios.js';
import { AGS, agcClock, columbia } from '../public/js/sim/ags.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { needles, alive, advice, SM_NAMES } from '../public/js/sim/crisis.js';
import { DARES } from '../public/js/ui/goals.js';
import { FICTION } from '../public/js/ui/voices-fic-data.js';
import { ground } from '../tools/lib.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)); let bad = 0; const said = new Set();
const ok = (t, v, x) => { if (!v) bad++; console.log(v ? 'bien ' : 'MAL  ', t.padEnd(46), x ?? ''); };
function fly(id) {
  const s = SCENARIOS[id], snap = J(s.file), c = ground(build(id, bin(`roms/${s.rom}.bin`), snap)), d = new Dsky(c.agc), w = new (c.stage ? Crew : FlightCrew)(c, d), log = []; w.sym = J(s.rom + '.sym');
  if (c.stage && id !== 'c8') { const rom = new Uint8Array(bin('roms/fp8.bin')); c.ags = snap.ags ? new AGS(rom, 8).load(snap.ags) : new AGS(rom, 8).prime(c, agcClock(c.agc), columbia(c, -25)); }
  const run = (sec, until, auto) => { for (let i = 0; i < sec * 10; i++) { c.advance(0.1); if (auto) w.tick(0.1); else { w.manual(0.1); if (w.queue.length && (w.wait -= 0.1) <= 0) { w.type(w.queue.shift()); w.sent = c.t; w.wait = 0.14; } } for (const o of c.crisis.out.splice(0)) { log.push(o); if (o[0] === 'say') said.add(o[1]); } advice(c, d.read()); if (until?.()) return true; } return false; };
  const key = (t) => { for (const k of t) { if (k === 'P') { c.agc.pro(true); run(0.2); c.agc.pro(false); } else c.agc.key(KEYS[k]); run(0.3); } };
  return { c, d, w, q: c.crisis, run, key, log, end: () => log.find((o) => o[0] === 'end')?.[1] };
}
{ const g = fly('c8'); g.run(5); g.key('V16N20E'); g.run(20, () => g.q.f0); g.run(6); g.c.setMode('off'); ok('brújula: Houston carga el EMP 108', g.run(70, () => g.q.step === 3), `${(g.c.t - g.q.f0).toFixed(0)} s, ángulo ${g.q.peak?.toFixed(0)}°`);
  g.run(6); g.key('V05N26E'); g.run(1); ok('la dirección coincide', g.q.step === 4, g.d.read().r2); g.run(3); g.key('V31E'); g.run(1); ok('el programa sujeta el ángulo', alive(g.c) && g.q.step === 5, `en ${g.q.stop?.toFixed(0)}°`); g.key('V16N20E'); g.run(60, () => g.q.over); const e = g.end(); ok('termina bien', e && !e.bad && e.pts > 6, `${e?.pts.toFixed(1)}: ${e?.p}`); g.run(200); ok('y aguanta doscientos segundos más', !g.d.read().noAtt && !g.c.agc.restarts); }
{ const g = fly('c8'); g.run(400, () => g.q.over); ok('brújula: sin hacer nada se pierde la plataforma', g.end()?.bad && g.d.read().noAtt, `a los ${(g.c.t - g.q.f0).toFixed(0)} s, ${g.c.agc.restarts} rearranques`); }
{ const g = fly('c8'); g.run(50); g.c.setMode('off'); g.run(400, () => g.q.over); ok('brújula: en OFF y sin programa, también', g.end()?.bad, `a los ${(g.c.t - g.q.f0).toFixed(0)} s`); }
for (const id of ['c9', 'c10']) { const g = fly(id), a = g.run(900, () => g.c.landed, true); g.run(5, null, true); const [n, t] = DARES[id].note(g.c, g.c.touchdown); ok(`${id}: alunizar siguiendo los números`, a && g.c.touchdown.ok && !g.c.agc.restarts, `${g.c.touchdown.vs.toFixed(1)} m/s, ${g.c.touchdown.hs.toFixed(1)} de lado; nota ${n.toFixed(1)}`); }
{ // un piloto normal: reacciona tarde, corrige a trompicones y nunca del todo
  const g = fly('c10'), S = []; let k = 0; const a = g.run(400, () => { if (g.c.landed) return true; const n = needles(g.c); S.push([n.dp, n.dr]); if (++k % 4) return false; const [p, r] = S.at(-7) || [0, 0], L = (x) => (Math.abs(x) < 2.5 ? 0 : Math.sign(x) * Math.min(0.55, 0.12 + Math.abs(x) * 0.02)); g.c.setRHC(L(p), 0, L(r)); return false; }); const [n] = DARES.c10.note(g.c, g.c.touchdown); ok('c10: con un piloto torpe también se puede', a && g.c.touchdown.grade !== 'destroyed', `${g.c.touchdown?.grade}, ${g.c.touchdown?.vs.toFixed(1)} y ${g.c.touchdown?.hs.toFixed(1)} m/s, nota ${n.toFixed(1)}`); }
{ const g = fly('c9'); g.run(900, () => g.c.landed || g.c.t > 300); ok('c9: sin hacer nada, el motor no enciende', !g.c.engineOn && !g.q.lit); }
for (let jet = 0; jet < 14; jet += jet === 9 ? 3 : 1) {
  const g = fly('c11'); g.q.jet = jet; g.run(3); g.q.accept = true; const up = g.run(80, () => g.q.step === 2); g.run(2); g.key('V05N26E'); g.run(1); const ad = g.q.step === 3; g.key('V31E'); g.run(3); g.key('V16N45E'); g.run(2); const beat = alive(g.c); g.q.sleep = true; const woke = g.run(90, () => g.q.woke), T = g.c.t - g.q.f0; g.run(18); g.c.shut |= 1 << jet; g.run(4); g.c.setMode('free'); g.run(1.5); g.c.setMode('hold'); g.run(25); g.key('V25N07E11E1EE'); g.run(60, () => g.q.over); const e = g.end();
  ok(`guardia: propulsor ${SM_NAMES[jet]}`, up && ad && beat && woke && T < 8 && e && !e.bad, `alarma a los ${T.toFixed(1)} s; ${e ? e.h + ', nota ' + e.pts.toFixed(1) : 'sin final, paso ' + g.q.step + ' iss ' + g.d.read().iss}`);
}
{ const g = fly('c11'); g.run(3); g.q.sleep = true; g.run(400, () => g.q.over); ok('guardia: dormirse sin vigilante acaba mal', g.end()?.bad && !g.q.woke, g.end()?.h); }
{ const g = fly('c11'); g.run(3); g.q.accept = true; g.run(80, () => g.q.step === 2); g.key('V31E'); g.run(3); g.q.jet = 4; g.q.sleep = true; g.run(400, () => g.q.over); ok('guardia: no encontrarlo también', g.end()?.bad && g.q.woke, g.end()?.h); }
const V = new Set(FICTION.map((v) => v[0].slice(2))), miss = [...said].filter((s) => !V.has(s)); ok('todas las frases tienen voz', !miss.length, miss.join(' ') || said.size + ' frases');
process.exit(bad ? 1 : 0);
