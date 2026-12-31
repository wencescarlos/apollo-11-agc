// Pies y metros en el DSKY: se vuela y se teclea en metros, y el ordenador recibe las cifras originales.
import { readFileSync } from 'node:fs';
import { AGC } from '../public/js/agc/cpu.js';
import { Dsky, KEYS } from '../public/js/agc/dsky.js';
import { Metric, toMetric, fromMetric, readout, typesOf, say, agsType } from '../public/js/ui/units.js';
import { SCENARIOS, build } from '../public/js/sim/scenarios.js';
import { Crew } from '../public/js/sim/crew.js';
const P = new URL('../public/', import.meta.url), bin = (f) => readFileSync(new URL(f, P)), J = (f) => JSON.parse(bin(`data/${f}.json`)); let bad = 0;
const check = (ok, t) => { console.log(`${ok ? 'bien ' : 'MAL  '} ${t}`); if (!ok) bad++; };
check(toMetric('+05569', 'V3').text === '+01697' && toMetric('-00100', 'H').text === '-00030' && toMetric('+34000', 'W').text === '+15422' && toMetric('+99999', 'D1').text === '+18520' && toMetric('     ', 'H') === null, 'convertir registros');
let worst = 0; for (const t of ['V2', 'V3', 'D1', 'D2', 'H', 'W', 'a100', 'a01', 'amn']) for (let i = 0; i < 400; i++) { const m = Math.floor(Math.random() * 9999) + 1, o = fromMetric('+', String(m).padStart(5, '0'), t), b = +toMetric(o, t).text; worst = Math.max(worst, Math.abs(b - m)); } check(worst <= 2, `ida y vuelta: como mucho cambia ${worst} en la última cifra`);
check(fromMetric('+', '99999', 'V3') === null, 'lo que no cabe se rechaza'); check(typesOf('luminary210', '68')[2] === 'V3' && typesOf('luminary099', '68')[2] === 'H' && typesOf('artemis072nby71', '57').length === 0, 'cada vuelo, con su tabla'); check(agsType('337') === 'amn' && agsType('231') === 'a100' && agsType('367') === 'a01' && agsType('400') === '', 'direcciones del AGS');
// La altitud que se lee en metros es la de la nave
{ const s = SCENARIOS.p64, c = build('p64', bin('roms/luminary099.bin'), J('p64')), d = new Dsky(c.agc), w = new Crew(c, d), M = new Metric(); let n = 0, off = 0, txt = ''; for (let i = 0; i < 700; i++) { w.tick(0.1); c.advance(0.1); const x = d.read(), y = M.show(x, s.rom, false); if (x.nounRaw === '64' && y.met[2] && i % 10 === 0) { n++; off = Math.max(off, Math.abs(+y.r3 - c.altitude())); txt = readout(s.rom, x, false); } } check(n > 20 && off < 200, `N64 en metros, a menos de ${off.toFixed(0)} m de la altura real en ${n} lecturas. «${txt}»`); }
// Cargar un impulso en metros por segundo: V25 N81
{ const agc = new AGC(new Uint8Array(bin('roms/luminary099.bin'))), sc = SCENARIOS.benchlm, c = build('benchlm', bin('roms/luminary099.bin'), J(sc.file)), d = new Dsky(c.agc), M = new Metric(), run = (t) => { for (let i = 0; i < t * 10; i++) c.advance(0.1); }, raw = (k) => { c.agc.key(KEYS[k]); run(0.3); }, hit = (k) => { const m = M.key(k, d.read(), sc.rom); if (!m) raw(k); else if (m.send) for (const q of m.send) raw(q); return m; };
  run(3); for (const k of 'V25N81E') hit(k); const x = d.read(); check(x.verbRaw === '21' && x.flashing, 'V25 N81 pide el primer registro'); let e = hit('+'); hit('1'); const y = M.show(d.read(), sc.rom, false); check(y.r1 === '+1    ' && /^ *$/.test(d.read().r1), 'lo tecleado se ve, pero aún no le llega al ordenador'); e = hit('E'); check(!!e.error, 'faltan cifras: ' + e.error); hit('C'); for (const k of '+00100E') e = hit(k); check(e.value === '+00328', `10,0 m/s le llegan como ${e.value}`); for (const k of '-00050E') hit(k); for (const k of '+00000E') hit(k); run(1);
  const sym = J('luminary099.sym'), a = sym['DELVLVC'], v = (i) => { const w = (q) => (q & 0o40000 ? -(0o37777 & ~q) : q); return (w(c.agc.erasable[a + i]) / 16384 + w(c.agc.erasable[a + i + 1]) / 16384 ** 2) * 12800; }; check(Math.abs(v(0) - 10) < 0.02 && Math.abs(v(2) + 5) < 0.02, `en su memoria queda ${v(0).toFixed(2)} y ${v(2).toFixed(2)} m/s`); }
process.exit(bad ? 1 : 0);
