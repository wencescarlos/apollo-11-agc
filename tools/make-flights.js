// Crea los puntos de partida de los demás vuelos del Saturn V (Apolos 8 a 17). Uso: node tools/make-flights.js carpeta [filtro]
// La carpeta lleva N-01.json, N-03.json… (import-scenario.py), padN.json (import-pad.py) y lvN-01.json, lvN-03.json (port-lvdc.py).
import { readFileSync, writeFileSync } from 'node:fs';
import { AGC } from '../public/js/agc/cpu.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { Apollo } from '../public/js/sim/apollo.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { FLIGHTS } from '../public/js/sim/flights.js';
import { LVDC } from '../public/js/sim/lvdc.js';
import { platformAt } from '../public/js/sim/saturn.js';
import { fromGimbals, unit, sub, mulS, dot, cross, mm, transpose, len, mv } from '../public/js/sim/math.js';
import { send } from '../public/js/sim/uplink.js';
import { LunarModule } from '../public/js/sim/lm.js';
import { Crew } from '../public/js/sim/crew.js';
import { add, I3, tmv } from '../public/js/sim/math.js';
import { eagle, loadAGC, root, ground } from './lib.js';
const dir = process.argv[2], only = process.argv[3], RAD = Math.PI / 180, W = 2 * Math.PI / 86164.10132;
const read = (f) => JSON.parse(readFileSync(`${dir}/${f}.json`)), one = (x) => (x & 0o40000 ? -(0o37777 & ~x) : x), syms = {};
const sym = (rom) => (syms[rom] ??= JSON.parse(readFileSync(`${root}public/data/${rom.replace('nby71', '')}.sym.json`)));
const round = (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(14) : v);
const write = (n, c, done = {}) => { const s = c.save(); s.t0 = 0; s.crewDone = done; s.marks = c.keep || {}; writeFileSync(`${root}public/data/${n}.json`, JSON.stringify(s, round)); console.log(n, 'GET', c.met.toFixed(1)); };
const want = (id) => !only || new RegExp(only).test(id);
// ---- La rampa: vertical, este y norte del lugar, y la nave apoyada en ella ------------------------------
const local = (P, up) => { const E = unit(cross(P, up)); return [up, E, cross(up, E)]; };
const site = (P, q, la, H = 95) => { const f = 1 / 298.257, l = la * RAD, C = 1 / Math.sqrt(Math.cos(l) ** 2 + (1 - f) ** 2 * Math.sin(l) ** 2), a = 6378137; return [0, 1, 2].map((i) => (a * C + H) * Math.cos(l) * q[i] + (a * C * (1 - f) ** 2 + H) * Math.sin(l) * P[i]); };
const turn = (P, v, a) => { const e = cross(P, v); return v.map((x, i) => x * Math.cos(a) + e[i] * Math.sin(a)); };
const ref = read('12-01'), stand = mm(fromGimbals(...ref.gimbals), transpose(local(ref.pole, unit(ref.up))));
const vehicle = (n, s) => { const m = FLIGHTS[n].veh; return { flight: n, veh: m, inter: m.ring, s1: m.s1, s2: m.s2, s4: m.s4, lm: m.lm, sps: m.sps, smrcs: 600, les: 1, stack: 'S1', fixed: true, v: [0, 0, 0], phase: 'launch', pole: s.pole, sun: s.sun, moon: s.moon }; };
const press = (c, s) => { for (const k of s) { c.agc.key(KEYS[k]); c.advance(0.3); } };
/** Con el estado guardado de NASSP a veinte minutos del despegue. */
function warm(n) {
  const F = FLIGHTS[n], s = read(n + '-01'), agc = loadAGC(F.cmc, s.agc), P = s.pole, U = unit(s.up), q = unit(sub(U, mulS(P, dot(U, P))));
  const c = new Apollo(agc, { ...vehicle(n, s), met: s.met, r: site(P, q, F.pad[0]), body: fromGimbals(...s.gimbals), prime: s.prime, pipaBias: s.pipaBias, pipaScale: s.pipaScale }); c.scenario = 'launch'; c.attachSaturn(read(`lv${n}-01`)); return c;
}
/** Desde cero: memoria cargada, V36, plataforma encendida, P01 y el girocompás de P02 durante más de una hora. */
function cold(n, met = -5400) {
  const F = FLIGHTS[n], p = read('pad' + n), S = sym(F.cmc), agc = new AGC(readFileSync(`${root}public/roms/${F.cmc}.bin`)), e = agc.erasable, P = p.pole, prime = turn(P, p.prime, W * met), q = turn(P, prime, F.pad[1] * RAD), la = F.pad[0] * RAD;
  for (const [a, v] of Object.entries(p.cm)) e[+a] = v;
  // el reloj cuenta desde TEPHEM, que a su vez cuenta desde el 1 de julio del año de efemérides
  const T = S.TEPHEM, te = (e[T] * 2 ** 28 + e[T + 1] * 2 ** 14 + e[T + 2]) / 8640000, y = [40038, 40403, 40768, 41133, 41498].find((x) => Math.abs(p.mjd - x - te) < 9), cs = Math.round((p.mjd + met / 86400 - y - te) * 8640000), h = Math.floor(Math.abs(cs) / 16384), l = Math.abs(cs) % 16384, sg = cs < 0 ? 0o77777 : 0; e[0o24] = h ^ sg; e[0o25] = l ^ sg;
  const up = q.map((x, i) => x * Math.cos(la) + P[i] * Math.sin(la)), bias = ['PBIASX', 'PBIASY', 'PBIASZ'].map((k) => one(e[S[k]]) * 5.5798e-6), scale = ['PIPASCF', 'PIPASCFY', 'PIPASCFZ'].map((k) => 1 - one(e[S[k]]) * 1.1921e-7);
  const c = new Apollo(agc, { ...vehicle(n, p), met, r: site(P, q, F.pad[0]), body: mm(stand, local(P, up)), prime, pipaBias: bias, pipaScale: scale }); c.scenario = 'launch';
  // El escenario solo trae lo que cambia respecto a los valores de fábrica del LVDC: lo demás sale de su rutina Init o empieza a cero
  const im = read(`lv${n}-01`), fresh = new LVDC({}, null), like = read('lv12-01').state, st = im.state; for (const k in like) if (fresh[k] === undefined && st[k] === undefined) st[k] = k === 'XLunarAttitude' ? like[k] : Array.isArray(like[k]) ? like[k].map(() => 0) : 0;
  const T15 = JSON.parse(JSON.stringify(fresh.TABLE15)); if (st.TABLE15) st.TABLE15.forEach((t, i) => { const { target, ...o } = t; Object.assign(T15[i], o); target?.forEach((x, j) => Object.assign(T15[i].target[j] ??= {}, x)); }); st.TABLE15 = T15; if (st.hx) st.hx = fresh.hx.map((r, i) => r.map((x, j) => st.hx[i]?.[j] ?? x));
  im.state.RealTimeClock = (p.mjd % 1) * 86400 + met; c.attachSaturn(im);
  c.imu.on = false; agc.setInput(0o30, 0o40400, 0o400); c.advance(4); press(c, 'V36E'); c.advance(4); press(c, 'R'); c.imu.on = true; c.imu.platform = c.body.map((x) => x.slice()); agc.setInput(0o30, 0o41400, 0); c.advance(95); press(c, 'V37E01E'); c.advance(20); return c;
}
for (const n in FLIGHTS) if (+n !== 11 && want(`a${n}launch`)) {
  const c = FLIGHTS[n].cold ? cold(+n) : warm(+n); while (c.met < -30) c.advance(Math.min(1, -30 - c.met)); const x = new Dsky(c.agc).read(); console.log('  P' + x.prog, 'rearranques', c.agc.restarts, 'vertical', mv(c.imu.platform, unit(c.r)).map((v) => v.toFixed(4)).join(' '));
  writeFileSync(`${root}public/data/as${495 + +n}.json`, JSON.stringify(c.lv.image)); write(`a${n}launch`, c);
}

// ---- El viaje, con los estados que NASSP guardó en vuelo --------------------------------------------------
const run = (c, until, w) => { while (c.met < until) { const d = Math.min(0.1, until - c.met); c.advance(d); w?.tick(d); } };
function cruise(n, k, o) {
  const F = FLIGHTS[n], s = read(`${n}-${k}`), agc = loadAGC(F.cmc, s.agc), S = sym(F.cmc), L = Object.fromEntries(s.PRPLEVEL.map((x) => x.split(':').map(Number))), trim = ['PACTOFF', 'YACTOFF'].map((q) => one(agc.erasable[S[q]]) * 85.41 / 3600 * RAD), m = F.veh;
  const c = new Apollo(agc, { flight: n, veh: m, met: s.met, r: s.r, v: s.v, body: fromGimbals(...s.gimbals), pipaBias: s.pipaBias, pipaScale: s.pipaScale, pole: s.pole, prime: s.prime, sun: s.sun, moon: s.moon, sps: m.sps * L[0], smrcs: 152 * (L[1] + L[2] + L[3] + L[4]), trim, ...o(m, L, S, agc) }); c.scenario = c.phase; return c;
}
function tli(n) { // dos vueltas: la primera averigua cuándo reenciende el LVDC
  const go = (tig) => { const im = read(`lv${n}-03`), S = im.state, P = FLIGHTS[n].pad, c = cruise(n, '03', (m, L) => ({ phase: 'tli', stack: 'S4', lm: m.lm, tliT: tig, s4: m.s4 * L[6], smrcs: 600 })), w = new FlightCrew(c, new Dsky(c.agc)); c.attachSaturn(im);
    Object.assign(c.lv, { plat: platformAt(c.pole, c.prime, S.T_L - S.RealTimeClock, P[0], P[1], S.Azimuth), grr: true, burn: 'coast', enabled: true, sp: 5 }); c.lv.s4.burns = 1; return [c, w]; };
  let [c, w] = go(0); while (c.marks.reign === undefined && c.met < 14000) c.advance(0.5); const T = c.marks.reign; [c, w] = go(T); run(c, T - 240); run(c, T - 75, w); c.advance(4); c.news = []; console.log('  reencendido', T.toFixed(1)); write(`a${n}tli`, c, { ...w.done });
}
function burn(n, k, id, lem) {
  const make = (t) => cruise(n, k, (m) => ({ phase: 'burn', stack: 'CSM', moonRadius: 1738090, ignT: t, ...(lem ? { lem: m.lm } : {}) })), p = make(0), S = sym(FLIGHTS[n].cmc), e = p.agc.erasable, dp = (a) => one(e[a]) * 16384 + one(e[a + 1]), T = p.met + (dp(S.TIG) - dp(0o24)) / 100;
  const c = make(T), w = new FlightCrew(c, new Dsky(c.agc)); c.agc.setInput(0o30, 4, 0); run(c, T - 75, w); console.log('  encendido', T.toFixed(1)); write(`a${n}${id}`, c, { ...w.done });
}
function entry(n, k) {
  const c = cruise(n, k, (m, L, S, agc) => ({ phase: 'entry', stack: 'CM', cmrcs: 108, sps: 0, uzTrim: 0.335, aim: ['LAT(SPL)', 'LNG(SPL)'].map((q) => (one(agc.erasable[S[q]]) / 16384 + one(agc.erasable[S[q] + 1]) / 268435456) * 360) })); run(c, c.met + 75); write(`a${n}entry`, c);
}
for (const n of [8, 10, 12]) if (want(`a${n}tli`)) tli(n);
for (const [n, k, id, lem] of [[8, '07', 'loi'], [8, '09', 'tei'], [10, '06', 'loi', 1], [10, '13', 'tei'], [12, '06', 'loi', 1], [12, '13', 'tei']]) if (want(`a${n}${id}`)) burn(n, k, id, lem);
for (const [n, k] of [[8, '11'], [10, '15'], [12, '15']]) if (want(`a${n}entry`)) entry(n, k);

// ---- Alunizajes. El Apolo 12 parte de NASSP; los demás, de su carga de memoria y de la trayectoria del 12 llevada a su lugar ------------
const MU = 4.902778e12, SPIN = 2.66170748e-6, HEADING = { 12: 285, 13: 266.12, 14: 283.69, 15: 269, 16: 270, 17: 270 };   // rumbo de llegada
const coast = (r, v, T) => { const g = (q) => mulS(q, -MU / len(q) ** 3), n = Math.max(1, Math.ceil(Math.abs(T) / 2)), h = T / n; for (let i = 0; i < n; i++) { const a = g(r), r1 = add(r, add(mulS(v, h), mulS(a, h * h / 2))); v = add(v, mulS(add(a, g(r1)), h / 2)); r = r1; } return { r, v }; };
const peek = (agc, S) => { const e = agc.erasable, dp = (a) => one(e[a]) / 16384 + one(e[a + 1]) / 2 ** 28, vec = (a, k = 1) => [0, 2, 4].map((i) => dp(a + i) * k), put = (a, x) => { const n = Math.round(Math.abs(x) * 2 ** 28), s = x < 0 ? 0o77777 : 0; e[a] = Math.floor(n / 16384) ^ s; e[a + 1] = (n % 16384) ^ s; }, clock = () => (e[0o24] * 16384 + e[0o25]) / 100;
  /** Dónde cree el ordenador que está, en los ejes de la plataforma. */
  const nav = () => { const R = [0, 1, 2].map((i) => vec(S.REFSMMAT + 6 * i, 2)); return coast(mv(R, vec(S.RN, 2 ** 29)), mv(R, vec(S.VN, 12800)), clock() - (e[S.PIPTIME] * 16384 + e[S.PIPTIME + 1]) / 100); }; return { e, dp, vec, put, clock, nav }; };
const siteFrame = (u, p, az) => { const E = unit(cross(p, u)), N = cross(u, E), Z = add(mulS(E, Math.sin(az * RAD)), mulS(N, Math.cos(az * RAD))); return [u, cross(Z, u), Z]; };
function twelve() { const { lm, dsky } = eagle(`${dir}/lm12-10.json`, 'descent', 'luminary116', { flight: 12 }), S = sym('luminary116'), t = peek(lm.agc, S); press(lm, 'V37E63E'); lm.advance(8); lm.omega = mulS(unit(t.vec(S.WM)), SPIN); return { lm, dsky, S, t, TL: t.dp(S.TLAND) * 2 ** 28 / 100 }; }
function pattern() { const { lm, dsky, S, t, TL } = twelve(), F = siteFrame(unit(t.vec(S.LAND)), unit(t.vec(S.WM)), HEADING[12]), w = new Crew(lm, dsky); while (!t.e[S.PIPTIME] || lm.t < 880) { lm.advance(0.1); w.tick(0.1); } const q = t.nav(); return { r: mv(F, q.r), v: mv(F, q.v), before: TL - t.clock(), R: lm.moonRadius, burn: TL - (t.e[S.TIG] * 16384 + t.e[S.TIG + 1]) / 100 }; }
function arrive(n, T, lead = 1500) {
  const F = FLIGHTS[n], p = read('pad' + n), S = sym(F.lgc), m = p.mass; let REF = I3(), omega;
  for (const pass of [1, 2]) { // en la primera, el propio ordenador calcula dónde estará el lugar y cómo gira la Luna
    const agc = new AGC(readFileSync(`${root}public/roms/${F.lgc}.bin`)), t = peek(agc, S), e = agc.erasable, bias = ['PBIASX', 'PBIASY', 'PBIASZ'].map((k) => one(p.lgc[S[k]]) * 7.629e-6), scale = ['PIPASCF', 'PIPASCFY', 'PIPASCFZ'].map((k) => 1 - one(p.lgc[S[k]]) * 1.1921e-7);
    const lm = new LunarModule(agc, { r: [1.83e6, 0, 0], v: [0, 0, 1630], body: I3(), moonRadius: 1737e3, flight: n, mass: { descDry: m.LMDSCEMPTY, descProp: m.LMDSCFUEL * 0.987, ascDry: m.LMASCEMPTY, ascProp: m.LMASCFUEL, rcs: 238 }, pipaBias: bias, pipaScale: scale, mode: 'hold' }), dsky = new Dsky(agc);
    lm.imu.on = false; agc.setInput(0o30, 0o40400, 0o400); lm.advance(4); press(lm, 'V36E'); lm.advance(4); press(lm, 'R');
    for (const [a, v] of Object.entries(p.lgc)) e[+a] = v; if (n === 13) e[S['LAG/TAU']] = 0o7356; // retardo del motor en P66: el valor corregido que ya llevó el Apolo 14
    const TL = t.dp(S.TLAND) * 2 ** 28 / 100, t0 = TL - lead, R0 = len(t.vec(S.RLS, 2 ** 27)), cs = Math.round(t0 * 100); lm.moonRadius = R0; e[0o24] = Math.floor(cs / 16384); e[0o25] = cs % 16384; REF.flat().forEach((x, i) => t.put(S.REFSMMAT + 2 * i, x / 2));
    if (pass === 2) { const q = ignition(n, R0, t.dp(S.RIGNZ) * 2 ** 24, lead - T.burn); Object.assign(lm, { r: q.r, v: q.v, omega }); }
    lm.imu.on = true; lm.imu.platform = I3(); agc.setInput(0o30, 0o41400, 0); lm.advance(95); press(lm, 'V37E00E'); lm.advance(3); e[S.FLAGWRD3] |= 0o10000; // REFSMFLG: la plataforma está alineada
    const two = (x) => { const k = Math.round(Math.abs(x) * 2 ** 28), s = x < 0 ? 0o77777 : 0; return [Math.floor(k / 16384) ^ s, (k % 16384) ^ s].map((z) => z.toString(8).padStart(5, '0')); };
    for (const who of ['77775', '00002']) { // vectores de estado por radio, con P27: el del Eagle y el del Columbia
      const keys = 'V71E21E' + S.UPSVFLAG.toString(8) + 'E' + [who, ...tmv(REF, lm.r).flatMap((x) => two(x / 2 ** 27)), ...tmv(REF, lm.v).flatMap((x) => two(x / 3200)), ...two(t.clock() * 100 / 2 ** 28)].map((x) => x + 'E').join('') + 'V33E'; for (const k of keys) { send(agc, k); lm.advance(0.12); } lm.advance(15); }
    if (pass === 2) return { lm, dsky, S, t, TL };
    press(lm, 'V37E63E'); lm.advance(12); const pole = unit(t.vec(S.WM)); REF = siteFrame(unit(t.vec(S.LAND)), pole, HEADING[n]); omega = mulS(mv(REF, pole), SPIN);
  }
}
/*
 * Encendido del descenso de cada vuelo: millas náuticas sobre el lugar, pies por segundo, grados de ángulo de trayectoria y arco hasta el lugar.
 * Altura y velocidad de «Apollo by the Numbers» (SP-4029); ángulo del 14, de su informe. El arco del 14 y del 16 sale de sus coordenadas de encendido;
 * en el 15 y el 17, del punto de encendido de su carga de memoria más las 24,5 millas de los 26 s a bajo empuje. El 13 no llegó a bajar: es lo previsto en su carga.
 */
const PDI = { 13: { h: 8.2, v: 5562, g: 0, arc: null }, 14: { h: 7.8, v: 5565.6, g: 0.08, at: [-7.38, -1.57], to: [-3.673, -17.465] }, 15: { h: 5.8, v: 5560.2, g: 0, arc: null }, 16: { h: 10.944, v: 5548.8, g: 0, at: [-8.67, 32.73], to: [-8.973, 15.499] }, 17: { h: 8.7, v: 5550.3, g: 0, arc: null } };
/** Estado en los ejes del lugar en el instante del encendido, llevado hacia atrás hasta T segundos antes. */
function ignition(n, R0, rignz, T) {
  const o = PDI[n], r = R0 + o.h * 1852, V = o.v * 0.3048, c = (x) => Math.cos(x * RAD), s = (x) => Math.sin(x * RAD), th = o.at ? Math.acos(s(o.at[0]) * s(o.to[0]) + c(o.at[0]) * c(o.to[0]) * c(o.at[1] - o.to[1])) : Math.asin((Math.abs(rignz) + 24.5 * 1852) / r), up = [Math.cos(th), 0, -Math.sin(th)], fw = [Math.sin(th), 0, Math.cos(th)];
  console.log('  arco', (th / RAD).toFixed(2), 'grados'); return coast(mulS(up, r), add(mulS(fw, V * c(o.g)), mulS(up, V * s(o.g))), -T);
}
const T12 = [12, 13, 14, 15, 16, 17].some((n) => want(`a${n}pdi`)) ? pattern() : null; if (T12) console.log('Apolo 12: del encendido a TLAND', T12.burn.toFixed(1), 's');
for (const n of [12, 13, 14, 15, 16, 17]) if (want(`a${n}pdi`)) {
  const { lm, dsky, t, S, TL } = n === 12 ? twelve() : arrive(n, T12), w = new Crew(lm, dsky), next = w.next.bind(w); if (n === 12) t.e[S['LAG/TAU']] = 0o7356;
  w.next = () => { const d = w.look(); if (d.prog === '00') return { id: 'p63', text: '', keys: 'V37E63E' }; const a = next(); return a?.id === '5018' && !w.done.man ? { ...a, id: 'man', keys: 'P' } : a; };
  w.vdg = S.VDGVERT; const step = () => { lm.advance(0.1); w.tick(0.1); }, out = (id) => { const site = lm.aim(S.LAND), now = lm.t; lm.land = lm.place(site); ground(lm); const s = lm.save(), d = { ...w.done }; lm.t = 0; s.land = lm.place(site).map(Math.round); lm.t = now; delete d.p63; s.crewDone = d; s.t = 0; writeFileSync(`${root}public/data/a${n}${id}.json`, JSON.stringify(s, round)); console.log(`a${n}${id}`, 'altitud', lm.altitude().toFixed(0), 'P' + dsky.read().prog, lm.mass.descProp.toFixed(0), 'kg'); };
  while (!t.e[S.PIPTIME] || TL - t.clock() > T12.before + 1 || dsky.read().prog !== '63' || lm.t < 60) step(); while (!(t.e[S.PIPTIME] && t.clock() - (t.e[S.PIPTIME] * 16384 + t.e[S.PIPTIME + 1]) / 100 < 2.5)) step(); // la navegación ya está en marcha
  const q = t.nav(); console.log('  error de navegación', len(sub(q.r, lm.r)).toFixed(0), 'm'); lm.r = q.r; lm.v = q.v; out('pdi');
  while (dsky.read().prog !== '64') step(); while (lm.altitude() > 160) step(); lm.agc.setInput(0o30, 0o20, 0); lm.setMode('hold'); lm.rod(1); while (dsky.read().prog !== '66') lm.advance(0.1); lm.advance(1.5); out('final'); if (n < 15) continue;
  // posada y con P68 hecho, para salir a conducir
  while (!lm.landed) step(); for (let i = 0; i < 400; i++) step(); console.log('  ', lm.touchdown.grade); out('rover');
}
if (want('a12ascent')) { const { lm } = eagle(`${dir}/lm12-11.json`, 'ascent', 'luminary116', { flight: 12, omega: [-1.4e-7, 2.566e-6, 6.93e-7] }); lm.advance(0.5); const s = lm.save(); s.crewDone = {}; s.t = 0; delete s.liftoff; writeFileSync(`${root}public/data/a12ascent.json`, JSON.stringify(s, round)); console.log('a12ascent'); }
