import { clock } from './rr.js';
/*
 * El último programa del módulo lunar. P99 no estaba en la memoria fija: Houston lo escribía por radio, palabra a palabra, en la memoria borrable,
 * encima de datos que ya no harían falta (los del radar de aterrizaje y los del telescopio). Es un encendido guiado con los propulsores pequeños que aprovecha P42.
 * Este listado es el del Apolo 15: David Moore, «Luminary Memo 211», revisión 1, MIT, 1971 (dominio público), páginas 5 a 11.
 */
const oct = (x) => x.toString(8);
/** Las cinco cargas de la página 8, en octal. Las cuatro primeras van seguidas a partir de una dirección; la quinta son parejas de dirección y dato. */
export const LOADS = [
  [0o3404, [0o1450, 0o12324, 0o5520, 0o161, 0o1400, 0o12150, 0o5656, 0o3667, 0o74066, 0o12404, 0o12433, 0o1406, 0o5313, 0o143, 0o36266, 0o54333, 0o6060, 0o77634]],
  [0o3734, [0o26, 0o30605, 0o151, 0o5214, 0, 0, 0o15400, 0]],
  [0o3400, [0o5520, 0o312, 0o5263]],
  [0o3426, [0o10636, 0o56246, 0o77650, 0o75202]],
  [null, [[0o3455, 0o1404], [0o1250, 0], [0o3515, 4], [0o2371, 0o13001], [0o2372, 0o1420], [0o2373, 0o12067]]],
];
/** Lo que teclea Houston en cada carga. V71 lleva cuántos datos vienen y dónde empiezan; V72, las direcciones sueltas. */
export const keysOf = ([at, w]) => (at === null ? 'V72E' + oct(w.length * 2 + 1) + 'E' + w.map(([a, v]) => oct(a) + 'E' + oct(v) + 'E').join('') : 'V71E' + oct(w.length + 2) + 'E' + oct(at) + 'E' + w.map((v) => oct(v) + 'E').join('')) + 'V33E';
export const loaded = (e, [at, w]) => (at === null ? w.every(([a, v]) => e[a] === v) : w.every((v, i) => e[at + i] === v));
/** Impulso, en décimas de pie por segundo, y hora del encendido, en segundos de misión. */
export const DV = -2000;
const five = (n) => (n < 0 ? '-' : '+') + String(Math.abs(Math.round(n))).padStart(5, '0');
export const tigKeys = (T) => 'V25E' + five(Math.floor(T / 3600)) + 'E' + five(Math.floor(T / 60) % 60) + 'E' + five(Math.round((T % 60) * 100)) + 'E';
const LOAD_TEXT = ['Carga 1 de 5: el corazón de P99, 18 palabras.', 'Carga 2 de 5: el empuje de cuatro propulsores pequeños, 180 kilos.', 'Carga 3 de 5: tres palabras más, para soltar el piloto automático al encender.', 'Carga 4 de 5: el salto a P40, que hará casi todo el trabajo.', 'Carga 5 de 5: el verbo 30 queda apuntando a P99.'];

/** Ya no hay nadie a bordo: todas las teclas llegan desde Houston. */
export function nextDeorbit(crew, d, vn, f, act) {
  const { lm, done } = crew, e = lm.agc.erasable, T = lm.end.tig, go = (id, text, keys, x) => act(id, text, keys, { radio: true, ...x }), left = T - clock(e);
  if (lm.landed || lm.leap) return null;
  if (d.oprErr) return go('rset', 'OPR ERR: Houston manda RSET.', 'R');
  if (d.progAlarm && !done.cut) return go('rset', 'Alarma de programa. Houston manda RSET.', 'R');
  if (lm.end.cut) {
    if (f && (vn === '1640' || vn === '0640')) return go('n40', 'P99 ha cortado los propulsores él solo. PRO para ver lo que ha faltado.', 'V33E', { slow: true });
    if (f && vn === '1685') return go('n85', 'N85: lo que ha faltado en cada eje, en décimas de pie por segundo. Casi nada. PRO.', 'V33E', { slow: true });
    if (f && d.verbRaw === '37') return go('00', '00 ENTR: última orden al ordenador. Queda en reposo, y despierto.', '00E');
    if (d.prog === '00') return !done.leap ? act('leap', 'La órbita ya corta el suelo. Quedan veintitantos minutos de caída.', null, { do: 'fall', slow: true }) : null;
    return null;
  }
  if (d.prog === '99') {
    if (f && vn === '5018') return done.turn && lm.t > done.turn + 20 ? go('5018e', 'Ya apunta hacia atrás. ENTR.', 'E') : done.turn ? null : go('5018', 'V50 N18: P99 quiere girar la nave para frenar. PRO, desde la Tierra.', 'V33E', { turn: true });
    return left > 75 ? act('wait99', 'P99 cuenta los segundos en R2. El motor de ascenso está desarmado: empujarán solo los propulsores pequeños.', null) : act('count', lm.end.on ? 'Cuatro propulsores empujan a la vez. El ordenador vigila lo que falta y cortará él solo.' : 'P99: cuenta atrás para el encendido.', null);
  }
  if (!done.dv2) {
    if (d.prog !== '30') return go('p30', 'V37 E 30 E: P30 recibe la maniobra que ha calculado Houston.', 'V37E30E');
    if (f && vn === '0633') return done.tig ? go('n33b', 'La hora es correcta. PRO.', 'V33E') : go('tig', 'N33, la hora del encendido.', tigKeys(T));
    if (f && vn === '0681') return done.dv ? go('dv2', 'N81 correcto: 61 m/s hacia atrás. PRO.', 'V33E') : go('dv', 'N81, el impulso: −200,0 pies por segundo. Frenar.', 'V25E' + five(DV) + 'E+00000E+00000E');
    return null;
  }
  if (!done.v96) {
    if (f && vn === '0642') return go('n42', 'N42: el punto más bajo de la nueva órbita sale negativo. Está bajo tierra: eso es lo que se busca.', 'V33E', { slow: true });
    if (f && vn === '1645') return go('n45', 'N45: tiempo que falta. PRO.', 'V33E');
    if (f && d.verbRaw === '37') return go('v96', 'V96 ENTR: a P00 y sin cálculos de fondo, para que nada pise la memoria que se va a escribir.', 'V96E');
    return null;
  }
  if (d.prog === '27') return f && !crew.queue.length && lm.t > (crew.sent || 0) + 8 ? go('fix' + Math.floor(lm.t), 'La carga no ha entrado entera. Houston la repite.', 'V34E') : null;
  for (const [i, L] of LOADS.entries()) if (!loaded(e, L)) return go('load' + i + (done['load' + i] ? Math.floor(lm.t / 40) : ''), LOAD_TEXT[i], keysOf(L));
  if (!done.v05) return go('v05', 'V05 N26: Houston lee la dirección de P99 antes de lanzarlo. 13001, 01420, 12067.', 'V05N26E', { slow: true });
  return go('v30', 'V30 ENTR: el ordenador salta a la memoria borrable y arranca P99, un programa que hasta hace un minuto no llevaba dentro.', 'V30E', { slow: true });
}
/** Mira el encendido y el final desde fuera, sin tocar nada. */
export function watchEnd(lm, dt) {
  const s = lm.end, n = lm.jetLevel, along = n[1] + n[3] + n[5] + n[7]; if (!s || lm.leap) return;
  if (!s.cut && clock(lm.agc.erasable) > s.tig - 1 && along > 3) s.on ??= lm.t; if (s.on != null && s.cut == null && along < 0.5 && lm.t > s.on + 30) { if ((s.idle = (s.idle || 0) + dt) > 1.5) s.cut = lm.t - s.idle; } else s.idle = 0;
}
