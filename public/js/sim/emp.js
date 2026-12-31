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
/** EMP 108: escribe un cero cincuenta veces por segundo en un lector de ángulos que se ha vuelto loco. Páginas 108-3 y 108-4. axis: 0, 1 o 2 (X, Y, Z). */
export const emp108 = (axis = 2) => [
  [0o660, [0, 0o34746, 0o54660, 0o54032 + axis, 0o10752, 0o3532, 0o5355, 0o7011, 0o77777, 0o674, 0o10100, 0o3532, 0o34746, 0o54660, 0o30701, 0o54335, 0o5263, 0o661]],
  [0o2371, [1, 0o674, 0o10100]],
];
/** EMP 103A: alunizar sin lectores de ángulos. Deduce cómo está la nave de lo que notan los acelerómetros, y deja en el nombre 87 cómo debería estar. Páginas 103A-5 a 103A-7. */
export const EMP103 = [
  [0o250, [0o300, 0o54032, 0o10752, 0o261, 0o5355, 0o7011, 0o77777, 0o311, 0o10100, 0o30000, 0o30000, 0o77776, 0o41251, 0o60267, 0o10000, 0o661, 0o250, 0o273]],
  [0o272, [0o676, 0o31251, 0o54674, 0o30267, 0o675, 0o77776, 0o30270, 0o54335, 0o44744, 0o54263, 0o54277, 0o54313, 0o34746, 0o54660, 2, 0o300, 0o5263, 0o77776]],
  [0o660, [0, 0o300, 0o6060, 0o77575, 0o3252, 0o710, 0o53345, 0o6060, 0o77575, 0o325, 0o710, 0o52703, 0, 0o55251, 6, 0o30703, 0o52034, 0o3532]],
  [0o710, [6, 0o22704, 0o6060, 0o77456, 0o30157, 0o4607, 0o61656, 0o54705, 0o6060, 0o53434, 0o63671, 0o77776, 0o22154, 0o40161, 0o4607, 0o61606, 0o22705, 0o704]],
  [null, [[0o1251, 0o3656], [0o702, 0], [0o703, 0], [0o2371, 1], [0o2372, 0o311], [0o2373, 0]]],
];
/** EMP 523, para la nave de mando (Colossus 3): una vez por segundo mira si la nave se ha ido un grado más allá de lo que tolera el piloto automático. «R-577, sección 7», MIT, octubre de 1972, páginas 523-3 y 523-4. */
export const EMP523 = [
  [0o604, [0, 0o30007, 0o54771, 0o5402, 0o5015, 0o77777, 0o30007, 0o54604, 0o41655, 0o60644, 0o54001, 0o34767, 0o54645, 0o50645, 0o11567, 0o625, 0o632, 0o60001]],
  [0o626, [0o10000, 0o640, 0o632, 0o632, 0o10645, 0o620, 0o24771, 0o5255, 0o144, 0o614, 0o34770, 6, 0o5011, 0o634, 0o77643]],
  [0o1016, [1, 0o605, 6]],
];
/** Escribe un programa de una vez, como si se hubiera cargado una órbita antes. */
export const poke = (e, loads) => { for (const [at, w] of loads) w.forEach((v, i) => (at === null ? (e[v[0]] = v[1]) : (e[at + i] = v))); };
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
