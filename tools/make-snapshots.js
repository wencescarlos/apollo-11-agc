// Crea los puntos de partida de public/data a partir de escenarios convertidos con import-scenario.py.
// Uso: node tools/make-snapshots.js eagle-pdi.json eagle-liftoff.json columbia.json
import { writeFileSync, readFileSync } from 'node:fs';
import { eagle, loadAGC, root } from './lib.js';
import { build } from '../public/js/sim/scenarios.js';
import { KEYS } from '../public/js/agc/dsky.js';
import { Crew } from '../public/js/sim/crew.js';
import { CommandModule } from '../public/js/sim/csm.js';
import { fromGimbals } from '../public/js/sim/math.js';
const [pdi, lift, csm] = process.argv.slice(2);
const write = (n, craft, done) => {
  const s = craft.save(); s.crewDone = done; s.t = 0;
  if (s.liftoff) delete s.liftoff;
  writeFileSync(`${root}public/data/${n}.json`, JSON.stringify(s, (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(14) : v)));
  console.log(n, craft.t.toFixed(1), 's');
};
{
  const { lm, dsky } = eagle(pdi); const crew = new Crew(lm, dsky);
  lm.advance(0.5); write('early', lm, {});
  while (dsky.read().prog !== '64') { lm.advance(0.1); crew.tick(0.1); if (!crew.w && lm.t > 862) { crew.w = 1; write('pdi', lm, { ...crew.done }); } }
  write('p64', lm, { ...crew.done });
  while (lm.altitude() > 160) { lm.advance(0.1); crew.tick(0.1); }
  lm.setMode('hold'); lm.rod(1);
  while (dsky.read().prog !== '66') lm.advance(0.1);
  lm.advance(1.5); write('final', lm, { ...crew.done });
}
{ const { lm } = eagle(lift, 'ascent'); lm.advance(0.5); write('ascent', lm, {}); }
{
  const s = JSON.parse(readFileSync(csm)); const agc = loadAGC('comanche055', s.agc);
  const c = new CommandModule(agc, { scenario: 'csm', r: s.r, v: s.v, body: fromGimbals(...s.gimbals), pipaBias: s.pipaBias, pipaScale: s.pipaScale });
  c.advance(0.5); write('csm', c, {});
}
for (const [id, rom] of [['benchlm', 'luminary099'], ['benchcm', 'comanche055']]) {
  const c = build(id, readFileSync(`${root}public/roms/${rom}.bin`));
  const type = (t) => { for (const k of t) { c.agc.key(KEYS[k]); c.advance(0.3); } };
  c.advance(4); type('V36E'); c.advance(100); type('V37E00E'); c.advance(3); type('R'); c.advance(1);
  write(id, c, {});
}
