// Vuela las misiones completas con el software original y comprueba el resultado.
import { ground } from '../tools/lib.js';
import { readFileSync } from 'node:fs';
import { build, SCENARIOS } from '../public/js/sim/scenarios.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { Downlink } from '../public/js/agc/telemetry.js';
const root = new URL('../public/', import.meta.url).pathname;
const open = (id) => { const s = SCENARIOS[id]; return ground(build(id, readFileSync(`${root}roms/${s.rom}.bin`), s.file && JSON.parse(readFileSync(`${root}data/${s.file}.json`)))); };
let fails = 0; const check = (n, ok, info) => { console.log(ok ? 'OK  ' : 'MAL ', n, info); if (!ok) fails++; };
const sym = JSON.parse(readFileSync(`${root}data/luminary099.sym.json`));
for (const id of ['pdi', 'alarm', 'p64', 'early']) {
  const lm = open(id), crew = new Crew(lm, new Dsky(lm.agc)), codes = new Set(); crew.sym = sym;
  while (!lm.landed && lm.t < 1800) { lm.advance(0.1); crew.tick(0.1); for (const i of [0, 1, 2]) { const f = lm.agc.erasable[sym.FAILREG + i] & 0o3777; if (f) codes.add(f.toString(8)); } }
  check(id, lm.touchdown?.ok, `t=${lm.t.toFixed(0)} s, ${lm.touchdown?.vs.toFixed(2)} m/s, ${lm.touchdown?.prop.toFixed(0)} kg, alarmas ${[...codes].join() || 'ninguna'}`);
  for (let i = 0; i < 400; i++) { lm.advance(0.1); crew.tick(0.1); }
  const d = new Dsky(lm.agc).read(); check('  tras alunizar', d.prog === '68', `P${d.prog} V${d.verbRaw} N${d.nounRaw} ${d.r1} ${d.r2} ${d.r3}`);
}
// Situaciones hipotéticas: importa que terminen de forma coherente, no que siempre se alunice.
for (const [id, want] of [['xengine', 'orbit'], ['xfuel', 'orbit'], ['xradar', 'orbit'], ['xreset', 'ok'], ['xjet', 'ok'], ['xgravity', 'destroyed']]) {
  const lm = open(id), dsky = new Dsky(lm.agc), crew = new Crew(lm, dsky); crew.sym = sym; let orbit = false;
  while (!lm.landed && !orbit && lm.t < 1700) { lm.advance(0.1); crew.tick(0.1); orbit = lm.staged && lm.thrust === 0 && lm.altitude() > 15000; }
  const got = orbit ? 'orbit' : lm.touchdown?.grade; const up = lm.altitude();
  check(id, got === want, `${got} t=${lm.t.toFixed(0)} h=${up.toFixed(0)} v=${Math.hypot(...lm.v).toFixed(0)} P${dsky.read().prog} desc=${lm.mass.descProp.toFixed(0)} asc=${lm.mass.ascProp.toFixed(0)} rcs=${lm.mass.rcs.toFixed(0)} rearranques=${lm.agc.restarts} ${lm.touchdown ? lm.touchdown.vs.toFixed(2) + ' ' + lm.touchdown.hs.toFixed(2) + ' tilt ' + lm.touchdown.tilt.toFixed(1) : ''}`);
}
for (const id of ['final', 'a12final', 'a13final', 'a14final', 'a15final', 'a16final', 'a17final']) { // «Aterriza tú» con la tripulación automática
  const lm = open(id), c = new Crew(lm, new Dsky(lm.agc)); c.sym = sym; while (!lm.landed && lm.t < 500) { lm.advance(0.1); c.tick(0.1); }
  check(`${id} auto`, lm.touchdown?.ok, `t=${lm.t.toFixed(0)} s ${lm.touchdown?.vs.toFixed(2)} ${lm.touchdown?.hs.toFixed(2)} tilt ${lm.touchdown?.tilt.toFixed(1)}`);
}
{ // «Aterriza tú»: un piloto sencillo que solo usa la palanca y el interruptor ROD
  const lm = open('final'), clamp = (v, m) => Math.max(-m, Math.min(m, v)); let n = 0, cmd; // recuerda la velocidad pedida: cada toque son 0,3 m/s
  while (!lm.landed && lm.t < 500) {
    const up = lm.r.map((x) => x / Math.hypot(...lm.r)), d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], gv = lm.groundVelocity(), vv = d(gv, up);
    const vb = lm.body.map((b) => d(b, gv)), tl = lm.body.map((b) => d(b, up)), h = lm.altitude(), q = (x) => (Math.abs(x) < 0.02 ? 0 : clamp(x, 0.5));
    lm.setRHC(q(2 * (clamp(0.05 * vb[2], 0.2) - tl[2]) - lm.w[1] * 3), 0, q(-2 * (clamp(0.05 * vb[1], 0.2) - tl[1]) - lm.w[2] * 3));
    if (++n % 15 === 0) { const vh = Math.hypot(vb[1], vb[2]), want = vh > 1 && h < 25 ? 0 : -Math.max(0.8, Math.min(2.5, h / 25)); cmd ??= vv; if (cmd < want - 0.2) { lm.rod(1); cmd += 0.305; } else if (cmd > want + 0.2) { lm.rod(-1); cmd -= 0.305; } }
    lm.advance(0.1);
  }
  check('final a mano', lm.touchdown?.ok, `t=${lm.t.toFixed(0)} s ${lm.touchdown?.vs.toFixed(2)} ${lm.touchdown?.hs.toFixed(2)} tilt ${lm.touchdown?.tilt.toFixed(1)} quedan ${lm.mass.descProp.toFixed(0)} kg`);
}
{ // sin gobierno: choque destructivo y ordenador sin corriente
  const lm = open('p64'); lm.fail.engine = true; while (!lm.landed) lm.advance(0.1);
  const c = lm.agc.cycle; lm.advance(5); check('choque', lm.destroyed && lm.agc.cycle === c, `${lm.touchdown.vs.toFixed(0)} m/s`);
}
{
  const lm = open('ascent'), dsky = new Dsky(lm.agc), crew = new Crew(lm, dsky); while (lm.t < 520) { lm.advance(0.1); crew.tick(0.1); }
  const v = Math.hypot(...lm.v); check('ascenso', lm.thrust === 0 && v > 1670 && v < 1700, `h=${(lm.altitude() / 1000).toFixed(1)} km v=${v.toFixed(0)} m/s ${dsky.read().r1}`);
}
for (const id of ['csm', 'benchlm', 'benchcm']) {
  const c = open(id), dsky = new Dsky(c.agc), tm = new Downlink(JSON.parse(readFileSync(`${root}data/${SCENARIOS[id].rom}.tm.json`)));
  c.onTelemetry = (ch, v) => tm.push(ch, v);
  const type = (s) => { for (const k of s) { if (k === 'P') { c.agc.pro(true); c.advance(0.2); c.agc.pro(false); } else c.agc.key(KEYS[k]); c.advance(0.3); } };
  let restarts = 0; c.agc.onRestart = () => restarts++;
  const show = () => { const d = dsky.read(); return `P${d.prog} V${d.verbRaw} N${d.nounRaw} ${d.r1} ${d.r2} ${d.r3} ${Object.keys(d).filter((k) => d[k] === true).join()}`; };
  c.advance(5); console.log(id, show());
  for (const k of ['V36E', 'RV37E00E', 'V35E', 'V16N65E', 'V16N20E', 'V27N02E4000E', 'V25N07E', 'KV82E']) { if (id === 'csm' && k === 'V36E') continue; type(k); c.advance(k === 'V35E' ? 1 : 8); console.log('  ', k, show()); }
  check(id, restarts === 0, `rearranques ${restarts}, w=${c.w.map((x) => (x * 57.3).toFixed(3))}, tm ${tm.last?.id} ${tm.decode()?.title} rcs ${c.rcs?.toFixed(1)}`);
}
process.exit(fails ? 1 : 0);
