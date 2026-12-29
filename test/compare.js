// Compara la CPU en JavaScript con la traza de yaAGC (test/reference.c).
// Uso: node test/compare.js <binario reference> <rope.bin> <ciclos> <bloque> [ciclo:tecla ...]
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { AGC } from '../public/js/agc/cpu.js';
const [ref, rope, N, B, ...keys] = process.argv.slice(2);
const out = spawnSync(ref, [rope, N, B, ...keys], { maxBuffer: 1 << 30 }).stdout.toString().trim().split('\n');
const agc = new AGC(readFileSync(rope));
const presses = new Map(keys.map((k) => k.split(':').map(Number)));
let line = 0;
const t0 = performance.now();
for (let c = 0; c < +N; c++) {
  if (presses.has(c)) agc.key(presses.get(c));
  agc.step();
  if ((c + 1) % +B === 0) {
    let h = 2166136261 | 0;
    for (let k = 0; k < 2048; k++) h = Math.imul(h ^ agc.erasable[k], 16777619);
    for (let k = 3; k < 64; k++) h = Math.imul(h ^ (agc.io[k] & 0o77777), 16777619);
    const got = `${c + 1} ${(h >>> 0).toString(16).padStart(8, '0')}`;
    if (!out[line].startsWith(got)) {
      console.log('DIVERGENCIA', out[line], '| JS', got, (agc.erasable[5] & 0o7777).toString(8), agc.erasable[0].toString(8));
      process.exit(1);
    }
    line++;
  }
}
const dt = (performance.now() - t0) / 1000;
console.log(`OK ${rope}: ${N} ciclos idénticos (${(N / 85333).toFixed(0)} s de AGC en ${dt.toFixed(1)} s, ${agc.instructions} instrucciones, ${agc.restarts} rearranques)`);
