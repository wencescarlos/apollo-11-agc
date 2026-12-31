// El laboratorio: el ensamblador contra la cuerda original y los experimentos contra lo que cuentan sus textos.
import { readFileSync } from 'node:fs';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Dsky } from '../public/js/agc/dsky.js';
import { AGC } from '../public/js/agc/cpu.js';
import { Crew } from '../public/js/sim/crew.js';
import { FlightCrew } from '../public/js/sim/flightcrew.js';
import { apply, assemble, EXPERIMENTS, PARAMS, encode, decode, read, sysOf } from '../public/js/sim/lab.js';
import { len, cross } from '../public/js/sim/math.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)); let bad = 0;
const check = (ok, t) => { console.log(`${ok ? 'bien ' : 'MAL  '} ${t}`); if (!ok) bad++; };

for (const [v, s, n] of [[-0.9143, 102400, 2], [30, 2 ** 24, 2], [-3254.8125, 2 ** 24, 2], [0.35, 1, 1], [0, 1, 2], [-12, 100, 1]]) if (Math.abs(decode(encode(v, s, n), s) - v) > s / 2 ** (14 * n)) check(false, `codificar ${v}`);
// Cada línea del listado con una instrucción básica debe dar la palabra que hay en la cuerda
for (const rom of ['luminary099', 'comanche055']) {
  const agc = new AGC(new Uint8Array(bin(`roms/${rom}.bin`))), sym = J(rom + '.sym'), labels = J(rom + '.map').labels, M = new Map(labels.map((l) => [l[1], l]));
  let good = 0, wrong = [], lines = bin(`data/${rom}.src.txt`).toString().split('\n');
  for (const l of lines) {
    const m = /^([0-9a-f]+)\t(?:(\S+)\t+|\t+| +)?((?:TC|TCF|CCS|CA|CAF|CAE|CS|TS|AD|ADS|INCR|XCH|DXCH|LXCH|QXCH|DCA|DCS|MASK|MP|DV|BZF|BZMF|EXTEND|INHINT|RELINT|OCT|DEC|COM|ZL)(?:\s+[^#]*)?)(#.*)?$/.exec(l); if (!m) continue;
    const at = parseInt(m[1], 16), t = m[3].trim().split(/\s+/); if (at >= agc.fixed.length || t.length > 2) continue; if (t[1] && !/^(OCT|DEC)$/.test(t[0]) && !M.has(t[1]) && sym[t[1]] === undefined) continue; if (/^(OCT|DEC)$/.test(t[0]) && !t[1]) continue;
    let w; try { w = assemble(t.join(' '), at, sym, { find: () => M.get(t[1]) }); } catch (e) { if (/banco|solo/.test(e.message)) continue; w = e.message; }
    if (w === agc.fixed[at]) good++; else wrong.push([m[1], t.join(' '), typeof w === 'number' ? w.toString(8) : w, agc.fixed[at].toString(8)]);
  }
  check(good > 5000 && wrong.length < good * 0.005, `${rom}: ${good} instrucciones iguales a la cuerda, ${wrong.length} distintas`); if (process.env.VER) console.log(wrong.slice(0, 25).join('\n'));
}
// Cada parámetro existe y su valor original cae dentro de los límites
for (const [rom, file] of [['luminary099', 'pdi'], ['comanche055', 'entry']]) { const agc = new AGC(new Uint8Array(bin(`roms/${rom}.bin`))), e = J(file).agc.erasable, sym = J(rom + '.sym'), L = J(rom + '.map').labels; for (const p of PARAMS) if (p.sys === sysOf(rom)) { const v = read({ fixed: agc.fixed, erasable: e }, p, sym, L); if (!(v >= p.min && v <= p.max) || process.env.VER) check(v >= p.min && v <= p.max, `${p.id} = ${v?.toFixed(3)} ${p.unit}`); } }

const orbit = (c) => { const mu = c.earth ? 3.986004418e14 : 4.902778e12, R = c.earth ? 6373338 : c.moonRadius, r = len(c.r), v = len(c.v), a = 1 / (2 / r - v * v / mu), h = len(cross(c.r, c.v)), e = Math.sqrt(Math.max(0, 1 - h * h / mu / a)); return [(a * (1 - e) - R) / 1000, (a * (1 + e) - R) / 1000]; };
function fly(id, edits, o = {}) {
  const s = SCENARIOS[id], snap = J(s.file), c = build(id, bin(`roms/${s.rom}.bin`), snap, snap.lvs ? J(`as${495 + (snap.flight || 11)}`) : undefined), n = apply(c, s.rom, edits, J(s.rom + '.sym'), J(s.rom + '.map').labels), lm = !!c.stage, d = new Dsky(c.agc), w = lm ? new Crew(c, d) : new FlightCrew(c, d), at = {}; let off = 0;
  for (let i = 0; i < 18000 && !c.destroyed && !(lm ? c.touchdown : c.landed); i++) { if (o.abort && !c.abort && c.ignited && c.t > o.abort) c.abortDescent(); w.tick(0.1); c.advance(0.1); const p = d.read().prog; at[p] ??= [c.t, c.altitude()]; if (c.ended && c.phase !== 'entry') break; off = c.abort && !c.engineOn ? off + 1 : 0; if (off > 300) break; }
  return { c, n, at, T: c.touchdown, orbit: orbit(c) };
}
const X = (id) => EXPERIMENTS.find((e) => e.id === id), run = { // lo que promete el texto de cada experimento
  poodoo: (r) => r.n === 2 && !r.T && (r.c.destroyed || r.orbit[0] < 0), gas: (r) => r.T.vs < -150 && r.c.destroyed, antes: (r) => r.at[64][1] > 5000 && r.T.ok, tarde: (r) => r.at[64][1] < 1000 && r.T.vs < -9 && !r.T.ok, alto: (r) => !!r.c.abort, radar: (r) => r.at[65][1] > 450 && !!r.c.abort,
  palanca: (r) => r.T.ok, golpe: (r) => !r.T.ok && r.T.vs < -3.3 && !r.c.destroyed, aborto: (r) => r.orbit[0] < -200, corto: (r) => r.orbit[0] < -400, largo: (r) => r.orbit[1] > 1650 && r.orbit[1] < 1800, plomo: (r) => r.c.peakG > 9 && r.c.peakG < 10.5 && Math.hypot(r.c.splash[0] - r.c.aim[0], r.c.splash[1] - r.c.aim[1]) > 13,
};
for (const x of EXPERIMENTS) { const r = fly(x.go, x.edits, x.id === 'aborto' ? { abort: 250 } : {}); let ok = false; try { ok = run[x.id](r); } catch { /* mal */ } check(ok, `${x.title}: ${r.T ? `toque a ${r.T.vs.toFixed(1)} m/s` : r.c.phase === 'entry' ? `${r.c.peakG.toFixed(1)} g, ${r.c.splash}` : `órbita ${r.orbit.map((v) => v.toFixed(0)).join(' x ')} km`}, programas ${Object.entries(r.at).map(([k, v]) => `P${k} a ${v[1].toFixed(0)} m`).join(', ')}`); }
{ const a = X('gas'), agc = fly('stars', a.edits, {}); check(agc.n === 0, 'un cambio del módulo lunar no toca el Columbia'); }
// La wiki: todo lo que cita existe
{ const { GROUPS, ARTICLES, CONDITIONS, VARS, REGS, FLAGS_ES } = await import('../public/js/ui/wiki-text.js'), { parse, ROMS } = await import('../public/js/ui/listing.js'), B = {}, miss = [];
  for (const r of Object.keys(ROMS)) { B[r] = parse(bin(`data/${r}.src.txt`).toString(), J(r + '.sym')); if (B[r].vars.size < 1400 || B[r].flags.size < 130) miss.push(r); if (!SCENARIOS[ROMS[r][1]] || !J(SCENARIOS[ROMS[r][1]].file).agc.erasable) miss.push('misión ' + r); }
  const has = (n) => n in REGS || ['luminary099', 'comanche055'].some((r) => B[r].vars.has(n) || B[r].flags.has(n)) || PARAMS.some((p) => p.sym === n);
  for (const n of [...Object.keys(VARS), ...Object.keys(FLAGS_ES), ...CONDITIONS.map((c) => c[2]).filter(Boolean)]) if (!has(n)) miss.push(n); for (const k of [...GROUPS.flatMap((g) => g[1]), ...CONDITIONS.map((c) => c[3])]) if (!ARTICLES[k]) miss.push(k);
  for (const [, , h] of Object.values(ARTICLES)) { for (const m of h.matchAll(/data-(vars|v|go|exp)="([^"]+)"/g)) for (const x of m[1] === 'vars' ? m[2].split(',') : [m[2]]) if (!(m[1] === 'go' ? SCENARIOS[x] : m[1] === 'exp' ? X(x) : has(x))) miss.push(x); }
  check(!miss.length, `wiki: ${Object.keys(ARTICLES).length} artículos, ${Object.keys(VARS).length + Object.keys(FLAGS_ES).length} variables explicadas, ${Object.values(B).reduce((s, b) => s + b.vars.size + b.flags.size, 0)} en total. ${miss}`); }
process.exit(bad ? 1 : 0);
