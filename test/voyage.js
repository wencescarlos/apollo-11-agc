// Vuela con la tripulación automática las fases de la nave de mando, de la rampa al Pacífico.
import { readFileSync } from 'node:fs';
import { AGC } from '../public/js/agc/cpu.js';
import { Apollo } from '../public/js/sim/apollo.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { MU_EARTH, R_EARTH } from '../public/js/sim/earth.js';
import { len, dot, cross } from '../public/js/sim/math.js';
const root = new URL('..', import.meta.url).pathname, rope = readFileSync(root + 'public/roms/comanche055.bin'), image = JSON.parse(readFileSync(root + 'public/data/as506.json')), only = process.argv[2], loud = process.argv[3];
let bad = 0;
function fly(name, file, limit, set, stop, check) {
  if (only && only !== name) return;
  let c = Apollo.restore(new AGC(rope), JSON.parse(readFileSync(`${root}public/data/${file}.json`)), image), d = new Dsky(c.agc), w = new FlightCrew(c, d); w.done = JSON.parse(readFileSync(`${root}public/data/${file}.json`)).crewDone; set?.(c);
  const t0 = c.t; while (c.t - t0 < limit && !c.destroyed && !stop(c)) {
    c.advance(0.1); const a = w.tick(0.1); c.each?.(c);
    if (loud) { if (a) console.log('   >', c.t.toFixed(0), a.id); while (c.news.length) console.log('   *', c.t.toFixed(1), c.news.shift()[0], `h ${(c.altitude() / 1000).toFixed(1)}`); }
  }
  const x = d.read(), [ok, text] = check(c, x); if (!ok) bad++;
  console.log(ok ? 'OK  ' : 'MAL ', name, `t=${(c.t - t0).toFixed(0)}`, text, `| P${x.prog} V${x.verb} N${x.noun} ${x.r1} ${x.r2} ${x.r3} rearranques=${c.agc.restarts}`);
}
const orbit = (c, mu, R) => { const E = dot(c.v, c.v) / 2 - mu / len(c.r), h = len(cross(c.r, c.v)), a = -mu / 2 / E, e = Math.sqrt(Math.max(0, 1 - h * h / mu / a)); return [(a * (1 + e) - R) / 1000, (a * (1 - e) - R) / 1000].map((v) => +v.toFixed(1)); };
const E = (c) => orbit(c, MU_EARTH, R_EARTH), M = (c) => orbit(c, 4.9028e12, 1738090), done = (n) => (c) => c.ended && c.met > c.ended + n;
fly('launch', 'launch', 1000, null, done(20), (c) => { const o = E(c); return [o[1] > 180 && o[0] < 195, `órbita ${o} km, corte ${c.marks.seco?.toFixed(0)} s`]; });
fly('xengine2', 'launch', 1100, (c) => (c.each = () => { if (c.met > 220 && !c.out && c.stack === 'S2') c.engineOut(); }), done(20), (c) => { const o = E(c); return [o[1] > 170, `órbita ${o} km con un motor menos`]; });
fly('xrayo', 'launch', 1000, (c) => (c.each = () => { for (const t of [36.5, 52]) if (c.met > t && !(c.ray >= t)) { c.ray = t; c.powerGlitch(); } }), done(20), (c, d) => { const o = E(c); return [o[1] > 180 && d.prog === '11', `órbita ${o} km tras dos rayos`]; });
const at = (...x) => (c) => { c.at = x; };
fly('xguid', 'launch', 1000, at([90, 'platformFail']), done(20), (c) => { const o = E(c); return [o[1] > 150 && o[0] < 240, `a mano, a través del ordenador de la nave: órbita ${o} km`]; });
fly('xstage', 'launch', 1300, at([430, 'engineOut'], [430.5, 'engineOut']), done(20), (c) => { const o = E(c); return [o[1] > 170 && c.lv.log.length > 0, `TB4A: órbita ${o} km, quedan ${c.s4.toFixed(0)} kg en la tercera etapa`]; });
fly('xlaunch', 'launch', 900, at([75, 'engineOut'], [77, 'engineOut']), (c) => c.landed, (c) => [!!c.edsAbort && c.landed && !c.destroyed, `aborto del EDS por ${c.edsAbort}, pico ${c.peakG.toFixed(1)} g`]);
fly('save', 'launch', 1000, (c) => (c.each = (k) => { if (k.met > 300 && !k.z) { k.z = 1; const s = JSON.parse(JSON.stringify(k.save())); const q = Apollo.restore(k.agc, s, image); Object.assign(k, { lv: q.lv }); q.lv.c = k; k.lv.c = k; k.agc.onChannel = (a, v) => k.channel(a, v); } }), done(20), (c) => { const o = E(c); return [o[1] > 180 && o[0] < 195, `guardado y recuperado a mitad de subida: órbita ${o} km`]; });
for (const [n, at] of [['aborto-rampa', -5], ['aborto-90', 90], ['aborto-150', 150], ['aborto-400', 400]]) fly(n, 'launch', 1500, (c) => (c.each = () => { if (c.met > at && c.abortT == null) c.abortLaunch(); }), (c) => c.landed, (c) => [c.landed && !c.destroyed, `cae a ${c.touchdown?.vs.toFixed(1)} m/s, pico ${c.peakG.toFixed(1)} g, ${c.splash?.map((x) => x.toFixed(2))}`]);
fly('tli', 'tli', 700, null, done(20), (c) => [Math.abs(len(c.v) - 10830) < 60, `${len(c.v).toFixed(0)} m/s, ${(c.marks.cut - c.marks.reign)?.toFixed(0)} s de encendido`]);
fly('tli2', 'tli2', 700, null, done(20), (c) => [Math.abs(len(c.v) - 10830) < 90, `segunda oportunidad: ${len(c.v).toFixed(0)} m/s, ${(c.marks.cut - c.marks.reign)?.toFixed(0)} s de encendido`]);
fly('xinhibit', 'tli', 400, at([9800, 'inhibitTLI']), () => false, (c) => [!c.engines && c.marks.reign === undefined && c.lv.lvdc.timebase === '5', `inyección cancelada, el LVDC vuelve a la base de tiempo ${c.lv.lvdc.timebase}`]);
fly('dock', 'dock', 1500, null, (c) => c.docked, (c) => [c.docked, `contacto a ${c.dockV?.map((x) => x.toFixed(2))}`]);
fly('loi', 'loi', 600, null, done(25), (c) => { const o = M(c); return [Math.abs(o[0] - 314) < 15 && Math.abs(o[1] - 110) < 10, `órbita lunar ${o} km`]; });
fly('xsps', 'loi', 700, (c) => (c.fail.sps = true), (c) => c.met > 273450.9 + 300, (c) => [len(c.v) > 2300, `sin motor pasa de largo a ${len(c.v).toFixed(0)} m/s`]);
fly('redock', 'redock', 900, null, (c) => c.docked, (c) => [c.docked, `contacto a ${c.dockV?.map((x) => x.toFixed(2))}`]);
fly('tei', 'tei', 400, null, done(25), (c) => [dot(c.v, c.v) / 2 > 4.9028e12 / len(c.r), `escapa a ${len(c.v).toFixed(0)} m/s`]);
fly('entry', 'entry', 1300, null, (c) => c.landed, (c) => { const [a, b] = c.splash || [], km = Math.hypot((a - c.aim[0]) * 111.2, (b - c.aim[1]) * 109); return [km < 15 && !c.destroyed, `a ${km.toFixed(1)} km del objetivo, pico ${c.peakG.toFixed(1)} g, toca a ${c.touchdown?.vs.toFixed(1)} m/s`]; });
fly('rte', 'dock', 1800, (c) => (c.phase = 'rte'), done(30), (c) => { const E = dot(c.v, c.v) / 2 - MU_EARTH / len(c.r), h = len(cross(c.r, c.v)), re = R_EARTH + 121920, V = Math.sqrt(2 * (E + MU_EARTH / re)), g = Math.acos(Math.min(1, h / re / V)) * 57.3; return [Math.abs(g - 6.4) < 0.6, `P37 y P40: entrará a ${V.toFixed(0)} m/s y ${(-g).toFixed(2)}°`]; });
fly('rteentry', 'rteentry', 2000, null, (c) => c.landed, (c) => { const [a, b] = c.splash || [], km = Math.hypot((a - c.aim[0]) * 111.2, (b - c.aim[1]) * 111.2); return [km < 40 && !c.destroyed, `a ${km.toFixed(1)} km de donde dijo P37, pico ${c.peakG.toFixed(1)} g, toca a ${c.touchdown?.vs.toFixed(1)} m/s`]; });
process.exit(bad ? 1 : 0);
