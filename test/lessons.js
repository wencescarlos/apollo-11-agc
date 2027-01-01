// Un alumno que hace justo lo que pide cada paso de las lecciones 7 a 13, con el ordenador original debajo.
import { readFileSync } from 'node:fs';
import { build, SCENARIOS } from '../public/js/sim/scenarios.js';
import { AGS, agcClock, columbia, fpFor } from '../public/js/sim/ags.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { needles } from '../public/js/sim/crisis.js';
import { Goals, LESSONS } from '../public/js/ui/goals.js';
import { ground } from '../tools/lib.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)); let bad = 0;
const ok = (t, v, x) => { if (!v) bad++; console.log(v ? 'bien ' : 'MAL  ', t.padEnd(30), x ?? ''); };
function open(id) {
  const s = SCENARIOS[id], snap = J(s.file), c = ground(build(id, bin(`roms/${s.rom}.bin`), snap)), d = new Dsky(c.agc), y = J(s.rom + '.sym'), w = new (c.stage ? Crew : FlightCrew)(c, d); w.sym = y; w.vdg = y.VDGVERT;
  if (id === 't10' || id === 't11') { const fp = fpFor(c.flight), rom = new Uint8Array(bin(`roms/fp${fp}.bin`)); c.ags = snap.ags ? new AGS(rom, fp).load(snap.ags) : new AGS(rom, fp).prime(c, agcClock(c.agc), columbia(c, -67.75)); }
  const app = { craft: c, dsky: d, sym: y, crew: w, speed: 1 }, g = new Goals(app); app.goals = g; g.begin(id, c); if (s.run) w.try(s.run); const seen = [];
  const run = (n, until) => { for (let i = 0; i < n * 20; i++) { c.advance(0.05); w.manual(0.05); if (c.stage && d.read().prog === '66') { const e = c.agc.erasable, o = (x) => (x & 0o40000 ? -(0o77777 & ~x) : x); app.asked = (o(e[y.VDGVERT]) + o(e[y.VDGVERT + 1]) / 16384) * 0.78125; } if (i % 2 === 0) { const t = g.text(d.read()); if (t && t !== seen.at(-1)) seen.push(t); if (/undefined|NaN/.test(t || '')) ok('texto', false, t); g.update(c, d.read()); } if (until?.()) return true; } return !until; };
  const key = (t) => { for (const k of t) { if (k === 'P') { c.agc.pro(true); run(0.2); c.agc.pro(false); } else c.agc.key(KEYS[k]); run(0.3); } }, to = (n, s = 60) => run(s, () => g.step >= n || g.over), end = (x) => ok(id + ' ' + SCENARIOS[id].title.replace(/^\d+\. /, ''), g.over && !c.destroyed && !c.damaged, `paso ${g.step} de ${LESSONS[id].steps.length}, ${c.t.toFixed(0)} s. ${x || ''}`);
  return { c, d, w, g, app, run, key, to, end, seen };
}
// La tecla rota y P27, con la tripulación automática apagada: lo de Houston tiene que llegar igual
{ const L = open('t6'), { c, w, g } = L, go = (dt) => { w.houston(dt); if (w.queue.length && (w.wait -= dt) <= 0) { w.type(w.queue.shift()); w.sent = c.t; w.wait = 0.14; } return g.step >= 2; };
  L.run(1); L.key('V16N36'); c.tecla.hits = 1; L.to(1, 3); L.run(150, () => go(0.05)); ok('la radio llega en manual', g.step >= 2, `programa cargado a los ${c.t.toFixed(0)} s`); }
{ const L = open('t7'), { c, w, g } = L; for (let i = 0; i < 14 && !g.step; i++) { c.rod(1); L.run(0.4); } const a = g.step; L.to(2, 60); const h = c.altitude(); L.run(80, () => { w.help(0.05, 0, 0); return g.step >= 3; }); L.run(120, () => { w.help(0.05, 0, 0); const v = L.app.asked, want = c.altitude() > 28 ? -2 : -0.95; if (!((c.t * 20 | 0) % 12)) { if (v > want + 0.2) c.rod(-1); else if (v < want - 0.2) c.rod(1); } return c.landed; }); L.run(1); L.end(`cráter pasado a ${h.toFixed(0)} m; toca a ${c.touchdown?.vs.toFixed(1)} m/s, ${c.touchdown?.why}, quedan ${c.mass.descProp.toFixed(0)} kg, paso1 ${a}`); }
{ const L = open('t8'); L.run(2); L.key('V57E'); L.to(1, 5); L.run(3); L.key('V16N68E'); L.to(2, 5); L.to(3, 90); const t = L.c.t; L.run(1); L.key('V05N09E'); L.to(4, 5); L.run(1); L.key('R'); L.to(5, 5); L.key('K'); L.to(6, 8); L.end('a ' + L.c.altitude().toFixed(0) + ' m, ' + (L.c.agc.restarts || 0) + ' rearranques'); }
{ const L = open('t9'); L.to(1, 90); L.run(2.5); L.c.abortStage(); L.to(4, 120); L.end('a ' + L.c.altitude().toFixed(0) + ' m, P' + L.d.read().prog); L.run(500, () => L.c.thrust === 0 && L.c.altitude() > 15000); ok('t9 y llega a la órbita', L.c.altitude() > 15000 && L.c.thrust === 0, (L.c.altitude() / 1000).toFixed(1) + ' km'); }
{ const L = open('t10'), rd = (s) => { L.run(1); for (const k of s) { L.c.ags.press(k); L.run(k === 'C' || k === 'R' ? 1.2 : 0.3); } }; L.run(2); rd('C337R'); L.to(1, 5); rd('C367R'); L.to(2, 5); rd('C403R'); L.to(3, 5); L.c.setGuid('ags'); L.to(4, 3); L.c.setMode('hold'); L.to(5, 8); const w = Math.hypot(...L.c.w); L.c.setGuid('pgns'); L.to(6, 3); L.end(`giro ${(w * 57).toFixed(2)}°/s`); }
{ const L = open('t11'), n0 = needles(L.c); let k = 0, S = []; L.run(400, () => { const n = needles(L.c); S.push([n.dp, n.dr]); if (L.g.step === 3) L.app.speed = 4; if (++k % 6) return L.g.over; const [p, r] = S.at(-10) || [0, 0], q = (x) => (Math.abs(x) < 1 ? 0 : Math.sign(x) * Math.min(0.5, 0.1 + Math.abs(x) * 0.02)); L.c.setRHC(q(p), 0, q(r)); return L.g.over; }); L.end(`empieza a ${Math.hypot(n0.dp, n0.dr).toFixed(0)}°`); }
{ const L = open('t12'); L.run(2); L.key('V37E30E'); L.to(1, 5); L.run(3); L.key('V25E+00103E+00000E+00000E'); L.to(2, 9); L.key('P'); L.to(3, 6); L.run(1); L.key('V25E-00500E+00000E+00000E'); L.to(4, 9); L.key('P'); L.to(5, 60); L.run(2); const r = L.d.read(); L.key('P'); L.to(6, 8); L.run(2); L.key('V37E00E'); L.to(7, 10); L.end(`N42: ${r.r1} ${r.r2} ${r.r3}`); }
{ const L = open('t13'), { w, d, g } = L; const act = () => { const a = w.next(); if (a && (a.keys || a.do) && !w.queue.length) { w.perform(a); return a.id; } }; let t = 0; L.run(400, () => { if (g.over) return true; if (w.queue.length && (t += 0.05) > 0.3) { t = 0; w.type(w.queue.shift()); } else if (!w.queue.length && (t += 0.05) > 2.5) { t = 0; act(); } return false; }); const e = L.seen.find((x) => /N05 da la/.test(x)); L.end(e?.match(/: (.*?)\. Con/)?.[1]); }
for (const [id, l] of Object.entries(LESSONS)) if (!SCENARIOS[id]?.title || !l.end || !l.steps.length) ok(id, false, 'incompleta');
process.exit(bad ? 1 : 0);
