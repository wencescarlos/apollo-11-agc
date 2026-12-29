// Crea los puntos de partida de la nave de mando a partir de los escenarios convertidos con import-scenario.py.
// Uso: node tools/make-apollo.js carpeta   (con c01.json, c03.json, c04.json, c06.json, c13.json y c15.json, más lv01.json y lv03.json, los
// datos del LVDC que saca port-lvdc.py de los escenarios 01 y 03, y con public/data/csm.json ya creado). Escribe también data/as506.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { Apollo, LM_MASS, PAD, PORT_LM, PROBE } from '../public/js/sim/apollo.js';
import { CommandModule } from '../public/js/sim/csm.js';
import { AGC } from '../public/js/agc/cpu.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { fromGimbals, unit, dot, sub, mulS, add, mv, cross, len, rotateBasis } from '../public/js/sim/math.js';
import { platformAt } from '../public/js/sim/saturn.js';
import { stateVector, send } from '../public/js/sim/uplink.js';
import { loadAGC, root } from './lib.js';
const dir = process.argv[2], sym = JSON.parse(readFileSync(root + 'public/data/comanche055.sym.json')), one = (x) => (x & 0o40000 ? -(0o37777 & ~x) : x), RAD = Math.PI / 180;
const write = (n, c, done = {}) => { const s = c.save(); s.t0 = 0; s.crewDone = done; s.marks = c.keep || {}; writeFileSync(`${root}public/data/${n}.json`, JSON.stringify(s, (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(14) : v))); console.log(n, 'GET', c.met.toFixed(1)); };
function open(n, make) {
  const s = JSON.parse(readFileSync(`${dir}/c${n}.json`)), agc = loadAGC('comanche055', s.agc), L = s.PRPLEVEL.map((x) => +x.split(':')[1]), trim = ['PACTOFF', 'YACTOFF'].map((k) => one(agc.erasable[sym[k]]) * 85.41 / 3600 * RAD);
  const c = new Apollo(agc, { met: s.met, r: s.r, v: s.v, body: s.gimbals && fromGimbals(...s.gimbals), pipaBias: s.pipaBias, pipaScale: s.pipaScale, pole: s.pole, prime: s.prime, sun: s.sun, moon: s.moon, sps: 18508 * L[0], smrcs: 152 * (L[1] + L[2] + L[3] + L[4]), trim, ...make(s) });
  c.scenario = c.phase; return c;
}
const lvdc = (n) => JSON.parse(readFileSync(`${dir}/lv${n}.json`));
const run = (c, until, crew) => { while (c.met < until) { const d = Math.min(0.1, until - c.met); c.advance(d); crew?.tick(d); } };
{ // En la rampa 39A, sobre el elipsoide, con el girocompás de P02 en marcha: 19 minutos de cuenta atrás de verdad
  const c = open('01', (s) => {
    const f = 1 / 298.257, la = PAD[0] * RAD, C = 1 / Math.sqrt(Math.cos(la) ** 2 + (1 - f) ** 2 * Math.sin(la) ** 2), a = 6378137, H = 95, P = s.pole, U = unit(s.up), q = unit(sub(U, mulS(P, dot(U, P))));
    return { phase: 'launch', r: [0, 1, 2].map((i) => (a * C + H) * Math.cos(la) * q[i] + (a * C * (1 - f) ** 2 + H) * Math.sin(la) * P[i]), v: [0, 0, 0], stack: 'S1', fixed: true, les: 1, inter: 3982, s1: 2146040, s2: 443500, s4: 107428, lm: LM_MASS, sps: 18508, smrcs: 600 };
  });
  writeFileSync(root + 'public/data/as506.json', JSON.stringify(lvdc('01'))); c.attachSaturn(lvdc('01')); run(c, -30); write('launch', c);
}
// Inyección translunar: en órbita de espera, con el LVDC en marcha. tli2 es la segunda oportunidad, tras cancelar la primera a un minuto del encendido.
for (const [id, tig, no] of [['tli', 9853.4], ['tli2', 15192.4, 9800]]) {
  const im = lvdc('03'), S = im.state, c = open('03', () => ({ phase: 'tli', stack: 'S4', lm: LM_MASS, tliT: tig, s4: 107428 * 0.7149, smrcs: 600 })), w = new FlightCrew(c, new Dsky(c.agc));
  c.attachSaturn(im); Object.assign(c.lv, { plat: platformAt(c.pole, c.prime, S.T_L - S.RealTimeClock, PAD[0], PAD[1], S.Azimuth), grr: true, burn: 'coast', enabled: true, sp: 5 }); c.lv.s4.burns = 1;
  if (no) { run(c, no); c.lv.injDelay = true; run(c, no + 300); c.lv.injDelay = false; } run(c, tig - 240); run(c, tig - 75, w); c.advance(4); c.news = []; write(id, c, { ...w.done }); }
{ const c = open('04', () => ({ phase: 'dock', stack: 'S4', lm: LM_MASS, s4: 3000, smrcs: 600 })); c.advance(0.5); write('dock', c); }
for (const [n, id, tig, o] of [['06', 'loi', 273450.9, { lem: LM_MASS }], ['13', 'tei', 488086.8, {}]]) {
  const c = open(n, () => ({ phase: 'burn', stack: 'CSM', moonRadius: 1738090, ignT: tig, ...o })), w = new FlightCrew(c, new Dsky(c.agc)); c.agc.setInput(0o30, 4, 0); run(c, tig - 75, w); write(id, c, { ...w.done });
}
{ const c = open('15', () => ({ phase: 'entry', stack: 'CM', cmrcs: 108, uzTrim: 0.335, aim: ['LAT(SPL)', 'LNG(SPL)'].map((k) => { const e = JSON.parse(readFileSync(dir + '/c15.json')).agc.erasable, a = sym[k]; return (one(e[a]) / 16384 + one(e[a + 1]) / 268435456) * 360; }) })); run(c, c.met + 75); write('entry', c); }
{ // Collins, en órbita lunar, con la etapa de ascenso del Eagle a 45 metros
  const s = JSON.parse(readFileSync(root + 'public/data/csm.json')), agc = new AGC(readFileSync(root + 'public/roms/comanche055.bin')), o = CommandModule.restore(agc, s);
  const c = Apollo.restore(agc, { ...JSON.parse(JSON.stringify(o.save())), kind: 'apollo', phase: 'redock', scenario: 'redock', stack: 'CSM', met: 459000, sps: 6900, smrcs: 420, moonRadius: 1738090, pole: [0, 1, 0], prime: [1, 0, 0] });
  const b = c.body, X = b[0], T = [mulS(X, -1), b[1], cross(mulS(X, -1), b[1])]; c.w = [0, 0, 0];
  c.target = { kind: 'lm', r: add(c.r, add(mulS(X, PROBE + PORT_LM + 45), add(mulS(b[1], 3.2), mulS(b[2], -2.1)))), v: c.v.slice(), body: T, w: [0, 0, 0], t: 0 };
  c.setMode('hold'); c.advance(1); write('redock', c);
}
{ // Regreso de urgencia: P37, P40, la caída hasta la Tierra y una corrección de la navegación por radio (P27)
  const c = Apollo.restore(new AGC(readFileSync(root + 'public/roms/comanche055.bin')), JSON.parse(readFileSync(root + 'public/data/dock.json'))), w = new FlightCrew(c, new Dsky(c.agc)); c.phase = c.scenario = 'rte';
  while (!(c.ended && c.met > c.ended + 45)) { c.advance(0.1); w.tick(0.1); } console.log('encendido', c.marks.sps, c.marks.spsoff, 'pantalla', w.dsky.read().prog);
  { // a tres horas de la Tierra, en caída libre: la plataforma se ha desviado medio grado
    while (c.met < c.ended + 10800) c.advance(1); const k = Apollo.restore(new AGC(readFileSync(root + 'public/roms/comanche055.bin')), c.save()); k.agc.key(KEYS.R); k.optics.set('zero'); k.advance(25); k.optics.set('cmc'); k.advance(2);
    k.imu.platform = rotateBasis(k.imu.platform, [0.0052, -0.0071, 0.0044]); Object.assign(k, { phase: 'coast', scenario: 'coast', ended: undefined, marks: {}, news: [], target: null }); write('stars', k); }
  const h = () => len(c.r) - 6378137; while (!(h() < 2.6e6 && dot(c.v, c.r) < 0)) c.advance(1);
  for (const k of stateVector(c)) { send(c.agc, k); c.advance(0.12); } c.advance(20);
  const e = c.agc.erasable; c.aim = ['LAT(SPL)', 'LNG(SPL)'].map((k) => (one(e[sym[k]]) / 16384 + one(e[sym[k] + 1]) / 268435456) * 360); while (h() > 1.55e6) c.advance(1);
  Object.assign(c, { homing: true, ended: undefined, marks: {}, news: [], spsOn: false, peakG: 0, dropped: [] }); console.log('objetivo', c.aim); write('rteentry', c); }
