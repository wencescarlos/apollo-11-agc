/*
 * Programas de memoria borrable (EMP): trozos de código que no estaban a bordo y que Houston podía mandar por radio, o dictar tecla a tecla.
 * Listados del Luminary 1E: «Guidance System Operations Plan, R-567, sección 7», MIT, abril de 1972 (dominio público). El de P99 está en p99.js.
 */
/** EMP 100A: el interruptor de los cardanes del motor hace de tecla rota. Páginas 100A-4 y 100A-5. KK: código de la tecla. */
export const KEYCODE = { 0: 0o20, 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 0o10, 9: 0o11, V: 0o21, R: 0o22, K: 0o31, '+': 0o32, '-': 0o33, E: 0o34, C: 0o36, N: 0o37 };
export const emp100 = (key) => [
  [0o660, [0, 0o34746, 0o54660, 0o34734, 6, 0o2032, 0o56703, 0o10000, 0o672, 0o712, 0o10703, 0o712, 0o34346, 0o5063]],
  [0o676, [0o2057, 0o60101, 0o30730, 0o74337, 0o710, 0o400, 0, 0, 0, 0, 0o50064, 0o54154, 0o10752, 0o3532]],
  [0o714, [0o5355, 0o7011, 0o77777, 0o722, 0o10100, 0o3532, 0o34746, 0o54660, 0o30727, 0o54335, 0o5263, 0o661, KEYCODE[key]]],
  [0o2371, [1, 0o722, 0o10100]],
];
/** EMP 102: rearranque a propósito. Se teclea a bordo. Página 102-1. */
export const EMP102 = 'V25N26E1E2040E16000E';
/** ¿Está en marcha? La telemetría salta al programa cincuenta veces por segundo. */
export const running = (e) => e[0o335] === 0o661;
import { keysOf, loaded } from './p99.js';
const TEXT = ['Carga 1 de 4: el programa mira el interruptor cincuenta veces por segundo.', 'Carga 2 de 4: cuando se mueve, llama a la rutina que atiende al teclado.', 'Carga 3 de 4: cómo volver a ponerse en marcha tras un rearranque, y qué tecla es.', 'Carga 4 de 4: el nombre 26, con la dirección de arranque.'];
/** Lo que teclea Houston por radio cuando se lo piden. */
export function nextKey(crew, d, act) {
  const { lm, done } = crew, e = lm.agc.erasable, go = (id, text, keys) => act(id, text, keys, { radio: true }); if (!lm.tecla.asked || running(e)) return null;
  for (const [i, L] of emp100(lm.tecla.broken).entries()) if (!loaded(e, L)) return d.prog === '27' ? null : go('emp' + i + (done['emp' + i] ? Math.floor(lm.t / 40) : ''), TEXT[i], keysOf(L));
  return done.v05 ? go('v31' + Math.floor(lm.t / 20), 'V31 ENTR: el programa se engancha a la telemetría.', 'V31E') : go('v05', 'V05 N26: comprobar la dirección. 00001, 00722, 10100.', 'V05N26E');
}
