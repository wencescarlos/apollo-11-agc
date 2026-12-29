// Crea los capítulos del regreso de emergencia del Apolo 13. Uso: node tools/make-apollo13.js carpeta [filtro]
// La carpeta lleva pad13.json (import-pad.py) y 12-15.json (import-scenario.py). Los datos de cada maniobra son los que se leyeron por radio.
import { readFileSync, writeFileSync } from 'node:fs';
import { AGC } from '../public/js/agc/cpu.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { LunarModule } from '../public/js/sim/lm.js';
import { add, sub, mulS, dot, cross, len, unit, mv, tmv, I3 } from '../public/js/sim/math.js';
import { send } from '../public/js/sim/uplink.js';
import { FLIGHTS } from '../public/js/sim/flights.js';
import { root } from './lib.js';
const dir = process.argv[2], only = process.argv[3], want = (id) => !only || new RegExp(only).test(id), FT = 0.3048, F = FLIGHTS[13];
export const pad = JSON.parse(readFileSync(`${dir}/pad13.json`)), sym = (r) => JSON.parse(readFileSync(`${root}public/data/${r}.sym.json`)), one = (x) => (x & 0o40000 ? -(0o37777 & ~x) : x);
const round = (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(14) : v), MU = 4.902778e12;
export const write = (n, s) => { writeFileSync(`${root}public/data/${n}.json`, JSON.stringify(s, round)); console.log(n); };
export const press = (c, s) => { for (const k of s) { if (k === 'P') { c.agc.pro(true); c.advance(0.2); c.agc.pro(false); c.advance(0.3); } else { c.agc.key(KEYS[k]); c.advance(0.3); } } };
export const two = (x) => { const k = Math.round(Math.abs(x) * 2 ** 28), s = x < 0 ? 0o77777 : 0; return [Math.floor(k / 16384) ^ s, (k % 16384) ^ s]; };
const oct = (z) => z.toString(8).padStart(5, '0');
/** Vector de estado por radio, con P27. sr y sv son las escalas de posición (m) y velocidad (m/s). */
export function radio(c, S, who, r, v, get, sr, sv) {
  const keys = 'V71E21E' + S.UPSVFLAG.toString(8) + 'E' + [who, ...r.flatMap((x) => two(x / sr).map(oct)), ...v.flatMap((x) => two(x / sv).map(oct)), ...two(get * 100 / 2 ** 28).map(oct)].map((x) => x + 'E').join('') + 'V33E';
  for (const k of keys) { send(c.agc, k); c.advance(0.12); } c.advance(15);
}
export const setClock = (agc, get) => { const cs = Math.round(get * 100); agc.erasable[0o24] = Math.floor(cs / 16384); agc.erasable[0o25] = cs % 16384; };
export const clock = (agc) => (agc.erasable[0o24] * 16384 + agc.erasable[0o25]) / 100;
export const kepler = (r, v, T, mu = MU) => { const g = (q) => mulS(q, -mu / len(q) ** 3), n = Math.max(1, Math.ceil(Math.abs(T))), h = T / n; for (let i = 0; i < n; i++) { const a = g(r), r1 = add(r, add(mulS(v, h), mulS(a, h * h / 2))); v = add(v, mulS(add(a, g(r1)), h / 2)); r = r1; } return { r, v }; };

// ---- El Aquarius empuja a las dos naves: encendido «PC+2» -------------------------------------------------
if (want('a13pc2')) {
  const TIG = 79 * 3600 + 27 * 60 + 38.3, lead = 420, DV = [833.0, -50.9, -213.9].map((x) => x * FT), S = sym('lm131r1'), m = pad.mass, LB = 0.45359237, LM = 33452 * LB, CSM = 62480 * LB;
  // Hipérbola de paso por la Luna: 254 km de altura mínima, y a dos horas de ella, a esa hora
  const rp = 1738090 + 254.3e3, vp = Math.sqrt(2 * (5.47e5 + MU / rp)), T0 = 77 * 3600 + 20 * 60 + 57, q = kepler([rp, 0, 0], [0, 0, vp], TIG - T0);
  const u = unit(q.r), h = unit(cross(q.r, q.v)), fwd = cross(h, u), dv = add(add(mulS(fwd, DV[0]), mulS(h, -DV[1])), mulS(u, -DV[2])), X = unit(dv), Y = unit(cross(X, h)), P = [X, Y, cross(X, Y)];
  console.log('  altura', ((len(q.r) - 1738090) / 1852e0).toFixed(0), 'mn, velocidad', (len(q.v) / FT).toFixed(0), 'pies/s, impulso', (len(dv) / FT).toFixed(1));
  const c0 = 330, st = kepler(q.r, q.v, -lead - c0), agc = new AGC(readFileSync(`${root}public/roms/${F.lgc}.bin`)), e = agc.erasable;
  const bias = ['PBIASX', 'PBIASY', 'PBIASZ'].map((k) => one(pad.lgc[S[k]]) * 7.629e-6), scale = ['PIPASCF', 'PIPASCFY', 'PIPASCFZ'].map((k) => 1 - one(pad.lgc[S[k]]) * 1.1921e-7);
  const lm = new LunarModule(agc, { r: mv(P, st.r), v: mv(P, st.v), body: I3(), moonRadius: 1738090, flight: 13, scenario: 'pc2', docked: CSM, mass: { descDry: m.LMDSCEMPTY, descProp: LM - m.LMDSCEMPTY - m.LMASCEMPTY - m.LMASCFUEL - 230, ascDry: m.LMASCEMPTY, ascProp: m.LMASCFUEL, rcs: 230 }, pipaBias: bias, pipaScale: scale });
  lm.met0 = TIG - lead - c0; const dsky = new Dsky(agc), see = (t) => { const d = dsky.read(); console.log('  ', t, lm.t.toFixed(0), `P${d.prog} V${d.verb} N${d.noun} ${d.r1} ${d.r2} ${d.r3}`, d.oprErr ? 'OPR ERR' : ''); };
  lm.imu.on = false; agc.setInput(0o30, 0o40400, 0o400); lm.advance(4); press(lm, 'V36E'); lm.advance(4); press(lm, 'R');
  for (const [a, v] of Object.entries(pad.lgc)) e[+a] = v; setClock(agc, lm.met); I3().flat().forEach((x, i) => { const w = two(x / 2 - (x ? 2 ** -28 : 0)); e[S.REFSMMAT + 2 * i] = w[0]; e[S.REFSMMAT + 2 * i + 1] = w[1]; });
  lm.imu.on = true; lm.imu.platform = I3(); agc.setInput(0o30, 0o41400, 0); lm.advance(95); press(lm, 'V37E00E'); lm.advance(3); e[S.FLAGWRD3] |= 0o10000;
  for (const who of ['77775', '00002']) radio(lm, S, who, lm.r, lm.v, clock(agc), 2 ** 27, 3200);
  see('radio'); press(lm, 'V48E'); lm.advance(3); see('R03'); press(lm, 'V21E32021E'); lm.advance(1); see('N46'); press(lm, 'P'); lm.advance(3); see('N47');
  press(lm, 'V24E+33452E+62480E'); lm.advance(1); see('pesos'); press(lm, 'P'); lm.advance(3); see('N48'); press(lm, 'P'); lm.advance(3); see('fin'); lm.setMode('auto'); for (let i = 0; i < 1000 && dsky.read().verbRaw !== '50'; i++) lm.advance(0.1); see('tobera centrada'); press(lm, 'V34E'); lm.advance(2); see('tobera ' + lm.gimbal.map((x) => (x * 57.3).toFixed(2)));
  while (lm.met < TIG - lead) lm.advance(0.1); see('listo'); console.log('  error de reloj', (clock(agc) - lm.met).toFixed(2), 'giro', lm.w.map((x) => (x * 57.3).toFixed(3)).join(' '), 'masa', (lm.totalMass / LB).toFixed(0), 'lb');
  const s = lm.save(); s.met0 = lm.met; s.t = 0; s.crewDone = {}; write('a13pc2', s);
}

// ---- El Odyssey, solo y recién despertado: reentrada ----------------------------------------------------------
if (want('a13entry')) {
  const { Apollo } = await import('../public/js/sim/apollo.js'), { gravity } = await import('../public/js/sim/earth.js'), { fromGimbals } = await import('../public/js/sim/math.js'), RAD = Math.PI / 180;
  const S = sym(F.cmc), EI = 142 * 3600 + 40 * 60 + 46, lead = 480, c0 = 200, agc = new AGC(readFileSync(`${root}public/roms/${F.cmc}.bin`)), e = agc.erasable;
  for (const [a, v] of Object.entries(pad.cm)) e[+a] = v;
  // TEPHEM, la hora del despegue: centésimas de segundo desde el 1 de julio de 1969
  { const n = Math.round((pad.mjd - 40403) * 8640000); [Math.floor(n / 2 ** 28), (n >> 14) & 16383, n & 16383].forEach((x, i) => { e[S.TEPHEM + i] = x; }); }
  // Ejes de referencia del ordenador: el polo es Z y el meridiano de Greenwich sale de AZO y TEPHEM, como en LAT-LONG
  const dp = (a) => one(e[a]) / 16384 + one(e[a + 1]) / 2 ** 28, T = S.TEPHEM, eph = one(e[T]) * 2 ** 28 + one(e[T + 1]) * 2 ** 14 + one(e[T + 2]), gw = (get) => 2 * Math.PI * (dp(S.AZO) + 1.160576171e-7 * (eph + get * 100));
  // Interfaz de entrada real: 121,9 km sobre 28,23 S, 173,44 E; 11.036,8 m/s, 6,27 grados hacia abajo, rumbo 77,2
  const la = -28.23 * RAD, lo = 173.44 * RAD + gw(EI), f = 1 / 298.257, N = 6378137 / Math.sqrt(1 - (2 * f - f * f) * Math.sin(la) ** 2), H = 121920, g = 6.269 * RAD, az = 77.21 * RAD, V = 11036.8;
  const r = [(N + H) * Math.cos(la) * Math.cos(lo), (N + H) * Math.cos(la) * Math.sin(lo), (N * (1 - f) ** 2 + H) * Math.sin(la)], u = unit(r), E = unit(cross([0, 0, 1], u)), No = cross(u, E), hz = add(mulS(E, Math.sin(az)), mulS(No, Math.cos(az))), v = add(mulS(hz, V * Math.cos(g)), mulS(u, -V * Math.sin(g)));
  const back = (T1) => { let R = r, W = v; const n = T1 * 2, h = -T1 / n, a = (q) => gravity(q, [0, 0, 1]); for (let i = 0; i < n; i++) { const a0 = a(R), R1 = add(R, add(mulS(W, h), mulS(a0, h * h / 2))); W = add(W, mulS(add(a0, a(R1)), h / 2)); R = R1; } return [R, W]; };
  const P = [hz, cross(mulS(u, -1), hz), mulS(u, -1)], [r0, v0] = back(lead + c0), p = (x) => mv(P, x), pr = gw(EI - lead - c0);
  const bias = ['PBIASX', 'PBIASY', 'PBIASZ'].map((k) => one(e[S[k]]) * 5.5798e-6), scale = ['PIPASCF', 'PIPASCFY', 'PIPASCFZ'].map((k) => 1 - one(e[S[k]]) * 1.1921e-7), aim = [-21.65, -165];
  const c = new Apollo(agc, { flight: 13, veh: F.veh, met: EI - lead - c0, r: p(r0), v: p(v0), body: I3(), pole: p([0, 0, 1]), prime: p([Math.cos(pr), Math.sin(pr), 0]), sun: p(unit([0.891, 0.417, 0.181])), moon: p(unit([-0.94, 0.3, 0.15])), phase: 'entry', stack: 'CM', cmrcs: 108, sps: 0, smrcs: 0, uzTrim: 0.335, aim, pipaBias: bias, pipaScale: scale });
  const d = new Dsky(agc), see = (t) => { const x = d.read(); console.log('  ', t, `P${x.prog} V${x.verb} N${x.noun} ${x.r1} ${x.r2} ${x.r3}`); };
  c.imu.on = false; agc.setInput(0o30, 0o40400, 0o400); c.advance(4); press(c, 'V36E'); c.advance(4); press(c, 'R'); see('V36, rearranques ' + agc.restarts);
  setClock(agc, c.met); P.flat().forEach((x, i) => { const w = two(x / 2); e[S.REFSMMAT + 2 * i] = w[0]; e[S.REFSMMAT + 2 * i + 1] = w[1]; });
  const put = (a, deg) => { const w = two(deg / 360); e[a] = w[0]; e[a + 1] = w[1]; }; put(S['LAT(SPL)'], aim[0]); put(S['LNG(SPL)'], aim[1]);
  c.imu.on = true; c.imu.platform = I3(); agc.setInput(0o30, 0o41400, 0); for (let i = 1; i <= 314; i++) { c.body = fromGimbals(0, i / 2 * RAD, 0); c.advance(0.2); } c.advance(35); see('IMU ' + agc.restarts); press(c, 'V37E00E'); c.advance(3); see('P00 ' + agc.restarts); e[S.FLAGWRD3] |= 0o10000; agc.setInput(0o30, 2, 0); agc.setInput(0o31, 0o40000, 0);
  radio(c, S, '00001', tmv(P, c.r), tmv(P, c.v), clock(agc), 2 ** 29, 12800); see('radio');
  while (c.met < EI - lead) c.advance(0.1); see('listo'); console.log('  rearranques', agc.restarts, 'reloj', (clock(agc) - c.met).toFixed(2), 'altura', c.altitude().toFixed(0));
  const s = c.save(); s.t0 = 0; s.crewDone = {}; s.marks = {}; write('a13entry', s);
}

// ---- «Houston, hemos tenido un problema» -----------------------------------------------------------------------
if (want('a13problem')) {
  const { Apollo, BANG } = await import('../public/js/sim/apollo.js'), S = sym(F.cmc), agc = new AGC(readFileSync(`${root}public/roms/${F.cmc}.bin`)), e = agc.erasable, LB = 0.45359237, c0 = 160, met = BANG - 120 - c0;
  for (const [a, v] of Object.entries(pad.cm)) e[+a] = v;
  // A 329.900 km de la Tierra y alejándose. Los ejes de la simulación son los de la plataforma
  const u = unit([0.3, 0.3, 0.75]), h = unit(cross([0, 0, 1], u)), f = cross(h, u), dist = 178130 * 1852, k = [mulS(u, dist), add(mulS(u, 944), mulS(f, 160))];
  const bias = ['PBIASX', 'PBIASY', 'PBIASZ'].map((q) => one(e[S[q]]) * 5.5798e-6), scale = ['PIPASCF', 'PIPASCFY', 'PIPASCFZ'].map((q) => 1 - one(e[S[q]]) * 1.1921e-7);
  const c = new Apollo(agc, { flight: 13, veh: F.veh, met, r: k[0], v: k[1], body: I3(), pole: unit([0.1, 0.9, 0.42]), prime: unit(cross([0.1, 0.9, 0.42], [1, 0, 0])), sun: unit([0.8, 0.35, 0.5]), moon: unit(add(u, mulS(f, 0.9))), phase: 'coast', stack: 'CSM', lem: F.veh.lm, extracted: true, sps: 18046, smrcs: 520, tank: {}, pipaBias: bias, pipaScale: scale });
  const d = new Dsky(agc), see = (t) => { const x = d.read(); console.log('  ', t, `P${x.prog} V${x.verb} N${x.noun} ${x.r1} ${x.r2} ${x.r3}`); };
  c.imu.on = false; agc.setInput(0o30, 0o40400, 0o400); c.advance(4); press(c, 'V36E'); c.advance(4); press(c, 'R'); setClock(agc, c.met); I3().flat().forEach((x, i) => { e[S.REFSMMAT + 2 * i] = x ? 8191 : 0; e[S.REFSMMAT + 2 * i + 1] = x ? 16383 : 0; });
  c.imu.on = true; c.imu.platform = I3(); agc.setInput(0o30, 0o41410, 0); c.advance(95); press(c, 'V37E00E'); c.advance(3); e[S.FLAGWRD3] |= 0o10000; agc.setInput(0o31, 0o40000, 0);
  radio(c, S, '00001', c.r, c.v, clock(agc), 2 ** 29, 12800); c.setMode('hold');
  press(c, 'V48E'); c.advance(3); see('R03'); press(c, 'V24E21102E01111E'); c.advance(1); see('N46'); press(c, 'P'); c.advance(3); see('N47'); press(c, 'P'); c.advance(3); see('N48'); press(c, 'P'); c.advance(3); press(c, 'V46E'); c.advance(3); see('V46');
  while (c.met < BANG - 120) c.advance(0.1); see('listo'); console.log('  rearranques', agc.restarts, 'masa', (c.totalMass / LB).toFixed(0), 'lb'); c.news = []; const s = c.save(); s.t0 = 0; s.crewDone = {}; s.marks = {}; write('a13problem', s);
}
