// Vuela las misiones completas con el software original y comprueba el resultado.
import { readFileSync } from 'node:fs';
import { build, SCENARIOS } from '../public/js/sim/scenarios.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { Downlink } from '../public/js/agc/telemetry.js';
const root = new URL('../public/', import.meta.url).pathname;
const open = (id) => { const s = SCENARIOS[id]; return build(id, readFileSync(`${root}roms/${s.rom}.bin`), s.file && JSON.parse(readFileSync(`${root}data/${s.file}.json`))); };
let fails = 0; const check = (n, ok, info) => { console.log(ok ? 'OK  ' : 'MAL ', n, info); if (!ok) fails++; };
const sym = JSON.parse(readFileSync(`${root}data/luminary099.sym.json`));
for (const id of ['pdi', 'alarm', 'p64', 'early']) {
  const lm = open(id), crew = new Crew(lm, new Dsky(lm.agc)), codes = new Set();
  while (!lm.landed && lm.t < 1800) { lm.advance(0.1); crew.tick(0.1); for (const i of [0, 1, 2]) { const f = lm.agc.erasable[sym.FAILREG + i] & 0o3777; if (f) codes.add(f.toString(8)); } }
  check(id, lm.touchdown?.ok, `t=${lm.t.toFixed(0)} s, ${lm.touchdown?.vs.toFixed(2)} m/s, ${lm.touchdown?.prop.toFixed(0)} kg, alarmas ${[...codes].join() || 'ninguna'}`);
  for (let i = 0; i < 400; i++) { lm.advance(0.1); crew.tick(0.1); }
  const d = new Dsky(lm.agc).read(); check('  tras alunizar', d.prog === '68', `P${d.prog} V${d.verbRaw} N${d.nounRaw} ${d.r1} ${d.r2} ${d.r3}`);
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
