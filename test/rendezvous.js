// Abortar o despegar y alcanzar al módulo de mando con los programas originales (P20, P30, P32 a P35, P41 y P47) y el radar de encuentro.
import { readFileSync } from 'node:fs';
import { Dsky } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { SCENARIOS, build, mother } from '../public/js/sim/scenarios.js';
import { believed } from '../public/js/sim/rr.js';
import { len, sub } from '../public/js/sim/math.js';
import { root } from '../tools/lib.js';
let bad = 0; const ok = (t, c, x = '') => { console.log(`${c ? 'BIEN' : 'MAL '} ${t}${x ? ' (' + x + ')' : ''}`); if (!c) bad++; };
const CASES = [['ascent'], ['p64', 'stage', 5], ['pdi', 'descent', 300], ['a14pdi', 'stage', 300], ['a16final', 'stage', 3], ['a17final', 'descent', 3]].filter((c) => !process.env.ONLY || c[0] === process.env.ONLY);
for (const [id, how, at] of CASES) {
  const s = SCENARIOS[id], y = JSON.parse(readFileSync(`${root}public/data/${s.rom.replace('nby71', '')}.sym.json`));
  const c = build(id, readFileSync(`${root}public/roms/${s.rom}.bin`), JSON.parse(readFileSync(`${root}public/data/${s.file}.json`))), d = new Dsky(c.agc), w = new Crew(c, d); mother(c, id, y); w.sym = y; w.vdg = y.VDGVERT;
  const r0 = c.agc.restarts; let done = !how, first = null, t0 = 0, best = null; const start = len(sub(believed(c.agc, y).r, c.csm.r));
  while (c.t < 30000 && c.rdv?.stage !== 'done' && !c.destroyed) {
    c.advance(0.1); w.tick(0.1); if (!done && c.t > at) { done = true; how === 'stage' ? c.abortStage() : c.abortDescent(); }
    if (!c.orbit && !c.landed && c.staged && c.thrust === 0 && c.altitude() > 15000 && c.t > (c.sep || c.liftoff || 0) + 60) { c.orbit = true; t0 = c.t; }
    const rel = () => len(sub(sub(believed(c.agc, y).r, believed(c.agc, y, 'LEM').r), sub(c.csm.r, c.r)));
    if (c.rr.good && first === null) first = rel(); if (first !== null && best === null && w.enc.marks() >= 6) best = rel();
  }
  const R = w.enc.range(), name = `${id}${how ? ', aborto ' + (how === 'stage' ? 'P71' : 'P70') + ' a los ' + at + ' s' : ''}`;
  ok(`${name}: el ordenador sabe dónde está el módulo de mando`, start < 50, start.toFixed(0) + ' m'); ok(`${name}: el radar corrige la posición`, best !== null && best < Math.max(1500, first), `${first?.toFixed(0)} a ${best?.toFixed(0)} m`);
  ok(`${name}: juntos y quietos`, c.rdv?.stage === 'done' && R.d < 60 && Math.abs(R.v) < 0.5, `${R.d.toFixed(0)} m, ${((c.t - t0) / 3600).toFixed(1)} h, ${(c.rdv?.used || 0).toFixed(0)} m/s`);
  ok(`${name}: el radar mide hasta el final`, c.rr.good && Math.abs(c.rr.range - R.d) < 3 && c.rr.signal(c) > 0.6, c.rr.signal(c).toFixed(2));
  ok(`${name}: quedan propulsores`, c.mass.rcs > 40, c.mass.rcs.toFixed(0) + ' kg');
}
if (bad) process.exit(1);
