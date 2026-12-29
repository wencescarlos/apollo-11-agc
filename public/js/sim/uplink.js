import { KEYS } from '../agc/dsky.js';
import { mulS, tmv } from './math.js';
/*
 * Órdenes por radio desde Houston. Cada tecla viaja como una palabra de 15 bits con el código repetido tres veces
 * (la segunda, invertida), entra por el contador INLINK y provoca la interrupción UPRUPT del ordenador.
 */
const one = (x) => (x & 0o40000 ? -(0o37777 & ~x) : x), word = (code) => (code << 10) | ((~code & 31) << 5) | code;
const REFSMMAT = 989, UPSVFLAG = 833; // direcciones en Comanche 055
const oct = (v) => (v & 0o77777).toString(8).padStart(5, '0');
/** Doble precisión del AGC: x, ya dividido por su escala, en dos palabras octales. */
function dp(x) { const n = Math.round(Math.abs(x) * 2 ** 28), h = Math.floor(n / 16384), l = n % 16384, s = x < 0 ? (w) => ~w & 0o77777 : (w) => w; return [oct(s(h)), oct(s(l))]; }
/** Matriz de los ejes de referencia a los de la plataforma, leída de la memoria del ordenador. */
export function refsmmat(agc, at = REFSMMAT) {
  const e = agc.erasable, v = (i) => 2 * (one(e[at + 2 * i]) / 16384 + one(e[at + 2 * i + 1]) / 268435456); return [0, 1, 2].map((r) => [0, 1, 2].map((k) => v(3 * r + k)));
}
export const agcClock = (agc) => (agc.erasable[0o24] * 16384 + agc.erasable[0o25]) / 100;
/** Teclas de P27 para sustituir el vector de estado del CSM por el que ha medido el seguimiento desde tierra. */
export function stateVector(c) {
  const M = c.ref, r = tmv(M, c.r), v = tmv(M, c.v), E = c.earth, t = agcClock(c.agc) * 100;
  const w = [E ? '00001' : '00002', ...mulS(r, 2 ** (E ? -29 : -27)).flatMap(dp), ...mulS(v, 0.01 * 2 ** (E ? -7 : -5)).flatMap(dp), ...dp(t * 2 ** -28)];
  return 'V71E21E' + UPSVFLAG.toString(8) + 'E' + w.map((x) => x + 'E').join('') + 'V33E';
}
export function send(agc, k) { agc.uplink(word(KEYS[k])); }
