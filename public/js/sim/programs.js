import { STARS } from './stars.js';
/*
 * Todos los programas que Comanche 055 acepta con V37, agrupados como los usaba la tripulación.
 * [número, nombre, qué hace, escenario donde probarlo, datos que hay que cargar: { 'verbo+nombre': teclas }, 1 si entra solo, programa que debe ir antes]
 */
const at = (h, m) => `V25E+${String(h).padStart(5, '0')}E+${String(m).padStart(5, '0')}E+00000E`, TPI = 'V25E+00000E+00000E+13000E';
export const CATALOG = [
  ['Ascenso', [
    ['01', 'Inicialización', 'Espera a que la plataforma arranque, horas antes del despegue.', null],
    ['02', 'Girocompás', 'Mantiene la plataforma alineada mientras la Tierra gira. Termina solo al notar el despegue.', 'launch'],
    ['06', 'Apagar el ordenador', 'Lo deja en espera para ahorrar electricidad. Para despertarlo, PRO otra vez.', 'csm'],
    ['11', 'Vigilar el ascenso', 'Mide la subida del Saturn y enseña el error de actitud. Con LV GUIDANCE en CMC, lo gobierna.', 'launch'],
  ]],
  ['Navegar', [
    ['20', 'Seguir al módulo lunar', 'Apunta la nave hacia el Eagle y corrige la órbita con marcas del sextante y distancias por radio.', 'csm'],
    ['21', 'Dónde estaremos', 'Latitud, longitud y altitud a la hora que pidas.', 'csm', { '0634': at(103, 0) }],
    ['22', 'Marcas del terreno', 'Afina la órbita, o la posición de un cráter, siguiendo un punto del suelo con el sextante.', 'csm'],
    ['23', 'Marcas de estrellas y horizonte', 'Navegar camino de la Luna sin ayuda de tierra: el ángulo entre una estrella y el borde de la Tierra.', 'stars', { '0570': 'V25E00002E00000E00110E' }],
    ['27', 'Órdenes desde Houston', 'Tierra teclea por radio, dígito a dígito, dónde está la nave de verdad. Se enciende UPLINK ACTY.', 'csm'],
    ['00', 'En espera', 'El ordenador mantiene la órbita al día y espera órdenes.', 'csm'],
  ]],
  ['Preparar una maniobra', [
    ['30', 'Impulso dictado por Houston', 'La tripulación copia por radio la hora y los tres componentes, y el ordenador lo prepara.', 'csm', { '0633': at(103, 0), '0681': 'V25E+00000E-00500E+00000E' }],
    ['31', 'Impulso hacia un punto', 'Como P30, pero calcula él mismo el impulso para pasar por el punto que le dan.', 'csm'],
    ['37', 'Volver a la Tierra', 'Calcula el regreso sin ayuda de nadie: hora, impulso y lugar del amerizaje. Nunca hizo falta.', 'rte'],
    ['76', 'La otra nave ha maniobrado', 'Le cuenta al ordenador un encendido del Eagle para que sepa dónde está.', 'csm', { '0684': 'V25E+00100E+00000E+00000E' }],
  ]],
  ['Encuentro: maniobra Columbia', [
    ['17', 'Buscar la hora del encuentro', 'Tantea la transferencia más barata hacia el Eagle.', 'csm'],
    ['32', 'Primera maniobra, CSI', 'Iguala el ritmo de las dos órbitas. Con el Eagle ya bajando, el ordenador avisa de que pasaríais demasiado cerca del suelo.', 'csm', { '0611': at(102, 10), '0655': 'V25E+00001E+02660E+13000E', '0637': at(104, 40) }],
    ['33', 'Segunda maniobra, CDH', 'Pone las dos órbitas a distancia constante. Necesita la solución de P32, y aquí no la hay.', null],
    ['34', 'Transferencia, TPI', 'El impulso que lleva una nave hasta la otra.', 'csm', { '0637': at(102, 30), '0655': TPI }],
    ['35', 'Corrección a medio camino', 'Retoca la transferencia mientras se acercan.', 'csm'],
    ['38', 'Órbita estable', 'Se coloca detrás de la otra nave, en su misma órbita.', 'csm', { '0633': at(102, 0), '0655': TPI, '0657': 'V21E+00100E' }],
    ['39', 'Órbita estable, corrección', 'Retoca la maniobra anterior a medio camino.', 'csm', null, 0, '38'],
  ]],
  ['Encuentro: maniobra Eagle', [
    ['72', 'CSI del Eagle', 'Lo mismo que P32, pero maniobra el Eagle. Collins lo calculaba en paralelo para poder dictárselo.', 'csm', { '0611': at(102, 10), '0655': 'V25E+00001E+02660E+13000E', '0637': at(104, 40) }],
    ['73', 'CDH del Eagle', 'La réplica de P33.', 'csm', null, 0, '72'],
    ['74', 'TPI del Eagle', 'La réplica de P34.', 'csm', { '0637': at(102, 30), '0655': TPI }],
    ['75', 'Corrección del Eagle', 'La réplica de P35.', 'csm'],
    ['77', 'Buscar la hora, Eagle', 'La réplica de P17.', 'csm', { '0637': at(102, 30) }],
    ['78', 'Órbita estable del Eagle', 'La réplica de P38.', 'csm', { '0633': at(102, 0), '0655': TPI, '0657': 'V21E+00100E' }],
    ['79', 'Corrección en órbita estable, Eagle', 'La réplica de P39.', 'csm', null, 0, '78'],
  ]],
  ['Encender', [
    ['40', 'Motor principal', 'Orienta la nave, cuenta atrás, enciende, dirige la tobera y corta.', 'loi'],
    ['41', 'Propulsores pequeños', 'Prepara una maniobra corta. El ordenador orienta la nave y vosotros empujáis con la palanca.', 'csm'],
    ['47', 'Medir un empuje', 'Cuenta la velocidad ganada, la dé quien la dé.', 'tli'],
  ]],
  ['Alinear con las estrellas', [
    ['51', 'Desde cero', 'La plataforma ha perdido la referencia: dos estrellas bastan para recuperarla. Lo necesitó el Apolo 12.', 'stars'],
    ['52', 'Afinar', 'Mide cuánto se ha desviado la plataforma y la corrige.', 'stars'],
    ['53', 'Desde cero, sin el sextante', 'Con la retícula de la ventanilla, por si falla la óptica.', 'stars'],
    ['54', 'Afinar, sin el sextante', 'Igual que P52, con la retícula de la ventanilla.', 'stars'],
  ]],
  ['Volver a casa', [
    ['61', 'Preparar la reentrada', 'Punto de amerizaje, ángulo de entrada y tiempo hasta la atmósfera.', 'rteentry'],
    ['62', 'Soltar el módulo de servicio', 'Separación y giro con el escudo por delante. Entra solo después de P61.', 'rteentry', null, 1],
    ['63', 'Esperar la atmósfera', 'Mantiene la actitud hasta notar 0,05 g.', 'entry', null, 1],
    ['64', 'Primer frenado', 'Reparte la deceleración y decide si hay que rebotar.', 'entry', null, 1],
    ['65', 'Rebote controlado', 'Sube para alargar el vuelo si el blanco está lejos.', 'rteentry', null, 1],
    ['66', 'Fuera de la atmósfera', 'Si el rebote sale al espacio, mantiene la nave lista para volver a entrar.', null, null, 1],
    ['67', 'Fase final', 'Dirige la caída hasta el punto elegido, girando la cápsula.', 'entry', null, 1],
  ]],
];
export const PROGRAM = Object.fromEntries(CATALOG.flatMap(([, l]) => l).map((p) => [p[0], p]));
const REST = { '0633': 'N33: hora de encendido.', '0634': 'N34: la hora de la que quieres saber algo.', '0637': 'N37: hora de la transferencia final.', '0611': 'N11: hora de la primera maniobra.', '0613': 'N13: hora de la segunda maniobra.', '0655': 'N55: ángulo de elevación y arco que recorrerá la transferencia.', '0681': 'N81: el impulso, hacia delante, hacia un lado y hacia abajo.', '0642': 'N42: apogeo, perigeo y tamaño del impulso.',
  '1645': 'N45: marcas hechas, tiempo hasta el encendido y ángulo del cardán. PRO y calcula la solución final.', '0672': 'N72: ángulo y altura entre las dos naves.', '0658': 'N58: perigeo tras la maniobra e impulsos de salida y llegada.', '0659': 'N59: el impulso, en la línea que une las naves.', '0675': 'N75: diferencia de altura y tiempos entre maniobras.', '0657': 'N57: distancia a la que quieres quedarte detrás.', '0684': 'N84: el impulso que ha dado la otra nave.', '0643': 'N43: latitud, longitud y altitud.', '0682': 'N82: el impulso de la segunda maniobra.', '1685': 'N85: la velocidad que falta por ganar en cada eje.', '1683': 'N83: la velocidad ganada en cada eje.', '0635': 'N35: tiempo hasta el suceso.', '0649': 'N49: lo que esta marca corrige la posición, en millas, y la velocidad. PRO para aceptarlo.', '0570': 'N70: qué estrella, qué punto y qué horizonte.',
  '0594': 'N94: ángulos de la retícula.', '0694': 'N94: ángulos de la retícula de la ventanilla.', '0622': 'N22: ángulos a los que debe girar la nave para ver estrellas.', '0605': 'N05: diferencia entre el ángulo medido y el real de las dos estrellas. Cuanto más cerca de cero, mejor.', '0693': 'N93: lo que hay que girar la plataforma en cada eje. PRO y la corrige.' };
/** Qué pide ahora mismo un programa y qué teclas le corresponden. done recuerda lo ya cargado. */
export function guide(d, done, c) {
  if (!d.flashing) return null; const p = PROGRAM[d.prog], vn = d.verbRaw + d.nounRaw, load = p?.[4]?.[vn], act = (text, keys, extra) => ({ id: d.prog + vn + d.r1, text, keys, ...extra });
  if (d.verbRaw === '37') return act('V37 parpadea: el programa ha terminado y pregunta cuál quieres ahora.', null, { end: true });
  if (load && !done[d.prog + vn]) return act(REST[vn] + ' Carga un ejemplo.', load, { mark: d.prog + vn });
  if (vn === '0509') return act('El programa no encuentra solución con estos datos y da una alarma. RSET y a otra cosa.', 'RV34E', { end: true });
  if (vn === '0406') return ['52', '54'].includes(d.prog) ? done.opt52 ? act('Opción 3: volver a la orientación que ya tenía. PRO.', 'P') : act('V04 N06: qué orientación. La 3 conserva la actual.', 'V22E+00003E'.replace('+', ''), { mark: 'opt52' }) : act(d.prog === '21' ? 'V04 N06: de qué nave. 1 es la nuestra. PRO.' : 'V04 N06: tipo de maniobra. PRO acepta la que propone.', 'P');
  const code = d.r1.trim().slice(-2);
  if (d.verbRaw === '50' && d.nounRaw === '18') return done['m' + d.prog] ? act('La nave ya está orientada. ENTR para seguir.', 'E') : act('V50 N18: PRO y el ordenador gira la nave.', 'P', { mark: 'm' + d.prog });
  if (d.verbRaw === '50') return { '15': act(d.prog === '51' || d.prog === '53' ? 'Código 15: elegid vosotros una estrella. PRO.' : 'Código 15: localizar una estrella. PRO y el ordenador elige dos.', 'P'), '13': act('Código 13: alineación gruesa. ENTR para saltarla.', 'E'), '16': act('Código 16: marca hecha. PRO para darla por buena.', 'P'), '14': act('Código 14: comprobar con otra estrella. ENTR para terminar.', 'E'), '02': act('Código 202: PRO y el ordenador gira la nave para que la línea fija del sextante mire al horizonte.', 'P'), '62': act('Código 62: mantén pulsado PRO hasta que se encienda STBY.', null, { stby: true }), '41': act('Código 41: soltar el módulo de servicio.', null, { do: 'smsep' }) }[code] || act('V50 N25: una tarea de lista. ENTR.', 'E');
  if (d.verbRaw === '53') return act('V53: hay que girar la nave entera hasta ver la estrella en la retícula de la ventanilla, y ENTR. Esa retícula no está en el simulador, así que la prueba acaba aquí.', 'V34E', { end: true });
  if (d.verbRaw === '59') return act('V59: calibrar. Superpón la misma estrella en las dos líneas del sextante, con el muñón a cero, y MARK.', null, { do: 'mark0' });
  if (vn === '0687') return act('N87: el error de la óptica que acabas de medir. PRO.', 'P');
  if (d.verbRaw === '51') return act('V51: centra la estrella y pulsa MARK.', null, { do: 'mark' });
  if (['70', '71'].includes(d.nounRaw) && d.prog !== '22') { const n = parseInt(d.r1.slice(-2), 8), s = STARS[n - 1]; if (d.prog === '51' && c?.pickStar) return act(`N71: di al ordenador qué estrella has marcado. ${c.pickStar[1]}, código ${c.pickStar[0].toString(8)}.`, n === c.pickStar[0] ? 'P' : `V21E${c.pickStar[0].toString(8).padStart(5, '0')}E`); return act(s ? `Estrella ${d.r1.slice(-2)}: ${s[1]}. PRO.` : 'Código de estrella o de punto del terreno. PRO.', 'P', { star: n }); }
  return act((REST[vn] || `V${d.verbRaw} N${d.nounRaw}: el ordenador enseña un resultado.`) + (/PRO/.test(REST[vn] || '') ? '' : ' PRO.'), 'P');
}
