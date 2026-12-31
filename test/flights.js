// Vuela con la tripulación automática los demás Apolos: subida, inyección, órbita lunar, descenso, regreso y reentrada.
import { ground } from '../tools/lib.js';
import { readFileSync } from 'node:fs';
import { AGC } from '../public/js/agc/cpu.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { Crew } from '../public/js/sim/crew.js';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { MU_EARTH, R_EARTH } from '../public/js/sim/earth.js';
import { len, dot, cross } from '../public/js/sim/math.js';
const pub = new URL('../public/', import.meta.url).pathname, only = process.argv[2]; let bad = 0;
const orbit = (c, mu, R) => { const E = dot(c.v, c.v) / 2 - mu / len(c.r), h = len(cross(c.r, c.v)), a = -mu / 2 / E, e = Math.sqrt(Math.max(0, 1 - h * h / mu / a)); return [(a * (1 + e) - R) / 1000, (a * (1 - e) - R) / 1000].map((v) => +v.toFixed(1)); };
for (const [id, s] of Object.entries(SCENARIOS)) {
  if (s.rover || s.dare || s.lesson || id === 'a15deorbit') continue; // el final del Falcon y las lecciones tienen su prueba
  if (!s.flight || s.manual || (only && !new RegExp(only).test(id))) continue;
  const snap = JSON.parse(readFileSync(`${pub}data/${s.file}.json`)), im = snap.lvs && JSON.parse(readFileSync(`${pub}data/as${495 + s.flight}.json`)), c = ground(build(id, readFileSync(`${pub}roms/${s.rom}.bin`), snap, im)), d = new Dsky(c.agc), w = c.stage ? new Crew(c, d) : new FlightCrew(c, d), t0 = c.t; if (c.stage) { w.sym = JSON.parse(readFileSync(`${pub}data/${s.rom}.sym.json`)); w.vdg = w.sym.VDGVERT; }
  const over = () => c.destroyed || c.landed && c.scenario !== 'ascent' || (c.apollo && c.ended && c.met > c.ended + 25) || (c.crewOver && c.t > c.crewOver + 5) || (c.scenario === 'ascent' && c.staged && c.t > 300 && c.thrust === 0) || c.t - t0 > 1500;
  while (!over()) { c.advance(0.1); w.tick(0.1); }
  let ok, text; const x = d.read();
  if (c.stage && c.scenario === 'ascent') { const o = orbit(c, 4.902778e12, c.moonRadius); ok = o[1] > 12 && o[0] < 120; text = `órbita lunar ${o} km`; }
  else if (c.docked && c.stage) { const b = c.burn, ft = b.dv / 0.3048, s = b.off - b.on; ok = Math.abs(ft - 861.5) < 5 && Math.abs(s - 264) < 6 && !c.agc.restarts; text = `${ft.toFixed(1)} pies/s en ${s.toFixed(0)} s (real: 861,5 y 264)`; }
  else if (c.tank) { ok = c.agc.restarts === 1 && len(c.w) < 0.01 && c.tank.cells === 1; text = `el ordenador se rearranca y sujeta la nave, gasta ${(520 - c.smrcs).toFixed(0)} kg`; }
  else if (c.stage) { ok = c.landed && c.touchdown.ok; text = `toca a ${(c.touchdown?.vs ?? 0).toFixed(1)} m/s, ${(c.touchdown?.hs ?? 0).toFixed(1)} de lado, quedan ${c.mass.descProp.toFixed(0)} kg`; }
  else if (c.phase === 'launch') { const o = orbit(c, MU_EARTH, R_EARTH), low = s.flight > 14 ? 160 : 178; ok = o[1] > low && o[0] < low + 14; text = `órbita ${o} km`; }
  else if (c.phase === 'tli') { ok = Math.abs(len(c.v) - 10830) < 120; text = `${len(c.v).toFixed(0)} m/s, ${(c.marks.cut - c.marks.reign).toFixed(0)} s`; }
  else if (s.loi) { const o = orbit(c, 4.9028e12, 1738090); ok = o[1] > 90 && o[0] < 340 && o[0] > 100; text = `órbita lunar ${o} km, ${(c.marks.spsoff - c.marks.sps).toFixed(0)} s`; }
  else if (c.phase === 'burn') { ok = dot(c.v, c.v) / 2 > 4.9028e12 / len(c.r); text = `escapa a ${len(c.v).toFixed(0)} m/s`; }
  else { const [a, b] = c.splash || [], km = Math.hypot((a - c.aim[0]) * 111.2, (b - c.aim[1]) * 109); ok = km < 40 && !c.destroyed; text = `a ${km.toFixed(1)} km del objetivo, pico ${c.peakG.toFixed(1)} g`; }
  if (!ok) bad++; console.log(ok ? 'OK  ' : 'MAL ', id, text, `| P${x.prog} V${x.verb} N${x.noun} rearranques=${c.agc.restarts}`);
}
process.exit(bad ? 1 : 0);
