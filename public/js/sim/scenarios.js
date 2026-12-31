import { LAB, apply } from './lab.js';
import { AGC } from '../agc/cpu.js';
import { LunarModule } from './lm.js';
import { CommandModule } from './csm.js';
import { Apollo } from './apollo.js';
import { I3 } from './math.js';
import { AGS, columbia, agcClock, fpFor } from './ags.js';
import { believed, uplink } from './rr.js';
import { Terrain, unpack } from './terrain.js';
import { Ground } from './ground.js';
import { open } from './crisis.js';
import { EMP103, poke } from './emp.js';
import { CHAPTERS, FLIGHTS } from './flights.js';
export { FLIGHTS, rename } from './flights.js';

const C = { rom: 'comanche055', craft: 'Columbia' };
/** Los capítulos de la misión completa, en orden, con lo que pasa entre uno y otro. */
export const VOYAGE = [['launch'], ['tli', 'Vuelta y media a la Tierra después, sobre el Pacífico.'], ['dock', 'Media hora más tarde, camino de la Luna.'], ['loi', 'Tres días de viaje después, detrás de la Luna.'], ['pdi', 'Un día más tarde, Armstrong y Aldrin ya van en el Eagle.'],
  ['ascent', 'Después de 21 horas y media en la Base Tranquilidad.'], ['redock', 'Tres horas y media de persecución orbital más tarde.'], ['tei', 'El Eagle se queda en órbita. Siete horas después, detrás de la Luna.'], ['entry', 'Dos días y medio de regreso más tarde.']];
export const SCENARIOS = {
  launch: { ...C, file: 'launch', title: 'Despegue del Saturn V', when: '30 s antes del despegue',
    text: 'Tres etapas, doce minutos y 2.900 toneladas. El ordenador lo mide todo con P11 y calcula la órbita él solo.' },
  tli: { ...C, file: 'tli', title: 'Rumbo a la Luna', when: '1 min antes de la inyección translunar',
    text: 'La tercera etapa se vuelve a encender casi seis minutos, hasta los 39.000 km/h. P47 vigila el empuje.' },
  dock: { ...C, file: 'dock', title: 'Rescatar el módulo lunar', when: 'Tres horas y diez minutos de vuelo', approach: true,
    text: 'Separarse del cohete, dar media vuelta con el autopiloto y acoplarse al Eagle. Puedes pilotarlo tú.' },
  loi: { ...C, file: 'loi', title: 'Frenar en la Luna', when: '1 min antes del encendido',
    text: 'P40 enciende el motor principal seis minutos en la cara oculta, sin contacto con la Tierra. Si falla, pasáis de largo.' },
  pdi: { rom: 'luminary099', file: 'pdi', craft: 'Eagle', title: 'Descenso motorizado', when: '40 s antes del encendido',
    text: 'El ordenador del Eagle guía los doce minutos de frenado desde 15 km de altura hasta el suelo.' },
  alarm: { rom: 'luminary099', file: 'pdi', craft: 'Eagle', title: 'Descenso con alarmas 1202', when: 'Mismo inicio, radar de encuentro encendido', rr: true,
    text: 'El radar de encuentro roba ciclos a la CPU, como el 20 de julio. El ordenador se satura, reinicia tareas y sigue volando.' },
  p64: { rom: 'luminary099', file: 'p64', craft: 'Eagle', title: 'Últimos 2.300 metros', when: 'Entrada en P64',
    text: 'La nave se endereza y ves el lugar elegido. Puedes dejar que aterrice o tomar tú el control con P66.' },
  final: { rom: 'luminary099', file: 'final', craft: 'Eagle', title: 'Aterriza tú', when: 'A 150 m de altura, en P66', manual: true,
    text: 'Empiezas con el mando en la mano, como Armstrong. Palanca para inclinar la nave, ROD para la velocidad de bajada.' },
  early: { rom: 'luminary099', file: 'early', craft: 'Eagle', title: 'Descenso completo', when: '15 min antes del encendido',
    text: 'Desde la maniobra de actitud de P63, con toda la cuenta atrás.' },
  ascent: { rom: 'luminary099', file: 'ascent', craft: 'Eagle', title: 'Despegue desde la Luna', when: '1 min antes del despegue',
    text: 'P12 lleva la etapa de ascenso desde la Base Tranquilidad hasta la órbita.' },
  redock: { ...C, file: 'redock', title: 'Reencuentro en órbita lunar', when: 'Collins, a 45 m del Eagle', approach: true,
    text: 'Los últimos metros de la persecución, a los mandos de Collins. Centra el blanco y acércate despacio.' },
  tei: { ...C, file: 'tei', title: 'Volver a casa', when: '1 min antes del encendido',
    text: 'Un solo motor, sin repuesto, durante dos minutos y medio. P40 os saca de la órbita lunar.' },
  entry: { ...C, file: 'entry', title: 'Reentrada en la Tierra', when: '3 min antes de tocar la atmósfera',
    text: 'P63 a P67 gobiernan la cápsula a 39.000 km/h, girándola para llegar al punto exacto del Pacífico.' },
  stars: { ...C, file: 'stars', title: 'Alinear con las estrellas', when: 'En caída libre, a tres horas de la Tierra', run: '52',
    text: 'La plataforma se ha desviado medio grado. Dos marcas de estrella con el sextante y P52 la devuelve a su sitio.' },
  csm: { rom: 'comanche055', file: 'csm', craft: 'Columbia', title: 'Columbia en órbita lunar', when: 'Collins, solo a bordo',
    text: 'Ordenador del módulo de mando, con Comanche 055, durante el descenso del Eagle.' },
  xlaunch: { ...C, file: 'launch', at: [[75, 'engineOut'], [77, 'engineOut']], title: 'Dos motores menos al despegar', when: 'A los 75 segundos de vuelo',
    text: 'El Saturn V pierde dos motores F-1 a la vez. La torre de escape está para esto.' },
  xguid: { ...C, file: 'launch', at: [[90, 'platformFail']], title: 'El cerebro del Saturn se queda ciego', when: 'A los 90 s, con todo funcionando menos la plataforma',
    text: 'El ordenador de Armstrong toma el mando del cohete entero y él lo sube a órbita con la palanca. Estaba programado y nunca hizo falta.' },
  xstage: { ...C, file: 'launch', at: [[430, 'engineOut'], [430.5, 'engineOut']], title: 'Soltar la segunda etapa antes de tiempo', when: 'Dos motores menos en el minuto 7:10',
    text: 'El LVDC tenía una secuencia de reserva, la base de tiempo 4A, para llegar a órbita solo con la tercera etapa.' },
  xinhibit: { ...C, file: 'tli', at: [[9800, 'inhibitTLI']], title: 'Houston dice que no', when: 'Un minuto antes de salir hacia la Luna',
    text: 'El interruptor TLI INHIBIT cancela el encendido. El LVDC cierra válvulas, vuelve a la órbita y recalcula la siguiente oportunidad.' },
  tli2: { ...C, file: 'tli2', title: 'La segunda oportunidad', when: 'Una vuelta después, 1 min antes del encendido',
    text: 'El Saturn llevaba dos ventanas grabadas para salir hacia la Luna. Ninguna misión usó la segunda después de cancelar la primera.' },
  rte: { ...C, file: 'dock', phase: 'rte', title: 'Media vuelta: volver a casa ya', when: 'A 12.000 km de la Tierra, rumbo a la Luna',
    text: 'P37 calcula el regreso a bordo, sin Houston. Seis minutos de motor para dar la vuelta. Se entrenaba, pero nunca hizo falta.' },
  rteentry: { ...C, file: 'rteentry', title: 'Llegada del regreso de urgencia', when: '6 min antes de la atmósfera, tras el viaje de vuelta',
    text: 'P61 y P62 preparan la reentrada, sueltas el módulo de servicio y caes donde P37 dijo que caerías.' },
  xsecond: { ...C, file: 'launch', at: [[220, 'engineOut']], title: 'Falla un motor J-2', when: 'Segunda etapa, minuto 3:40',
    text: 'Le pasó al Apolo 13. El guiado alarga el encendido de los demás y busca la órbita igualmente.' },
  xlightning: { ...C, file: 'launch', at: [[36.5, 'powerGlitch'], [52, 'powerGlitch']], title: 'Dos rayos en la subida', when: 'Como el Apolo 12, a los 36 y 52 s',
    text: 'La descarga tumba el ordenador dos veces. Se rearranca y sigue midiendo la subida.' },
  xsps: { ...C, file: 'loi', fail: { sps: true }, title: 'El motor no enciende tras la Luna', when: 'Llegada a la Luna sin frenado',
    text: 'P40 da la orden y no pasa nada. V97 avisa, y la nave pasa de largo a 9.000 km/h.' },
  xlift: { ...C, file: 'entry', fail: { gravity: 1, roll: true }, title: 'Reentrada sin gobierno', when: 'Los propulsores de la cápsula no responden',
    text: 'La cápsula no puede girar para dirigir su sustentación. ¿Dónde caerá, y con cuántas g?' },
  xchute: { ...C, file: 'entry', fail: { chute: true }, title: 'Un paracaídas menos', when: 'Reentrada con un paracaídas cerrado',
    text: 'Le pasó al Apolo 15. Con dos de tres se llega, pero más deprisa.' },
  xengine: { rom: 'luminary099', file: 'p64', craft: 'Eagle', what: { below: 900, fail: { engine: true }, news: 'El motor de descenso se ha parado' }, title: 'El motor muere a 900 metros', when: 'Aborto con P71, nunca usado en vuelo',
    text: 'Quedan segundos para soltar la etapa inferior y encender el motor de ascenso. El programa de aborto original hace el resto.' },
  xfuel: { rom: 'luminary099', file: 'p64', craft: 'Eagle', prop: 1000, title: 'Depósitos casi vacíos', when: 'Entrada en P64 con 700 kg menos',
    text: 'El descenso automático no llega. O bajas a mano más deprisa, o abortas.' },
  xradar: { rom: 'luminary099', file: 'pdi', craft: 'Eagle', noV57: true, title: 'Nadie acepta el radar', when: 'Descenso completo sin teclear V57',
    text: 'El ordenador cree estar 700 metros más abajo e intenta posarse en el vacío.' },
  xreset: { rom: 'luminary099', file: 'p64', craft: 'Eagle', what: { glitch: 15 }, title: 'Cortes de corriente', when: 'Un rearranque cada 15 segundos',
    text: 'El ordenador se reinicia una y otra vez en pleno descenso y tiene que recordar qué estaba haciendo.' },
  xjet: { rom: 'luminary099', file: 'p64', craft: 'Eagle', fail: { jet: 5 }, title: 'Propulsor atascado', when: 'Un chorro abierto desde P64',
    text: 'Un propulsor empuja sin parar y el autopiloto digital tiene que compensarlo.' },
  xgravity: { rom: 'luminary099', file: 'p64', craft: 'Eagle', fail: { gravity: 1.05 }, title: 'Una Luna más pesada', when: 'Solo un 5 % más de gravedad',
    text: 'El programa lleva la gravedad lunar escrita dentro y no sabe adaptarse. ¿Puedes salvarla tú?' },
  // Entrenamiento
  t1: { rom: 'luminary099', file: 'benchlm', craft: 'Banco LM', lesson: true, part: 'Para empezar', title: '1. Hablar con el ordenador', when: 'Dos minutos, en el banco', text: 'Verbos, nombres y programas. Lo justo para entender el DSKY.' },
  t2: { rom: 'luminary099', file: 'final', craft: 'Eagle', lesson: true, manual: true, title: '2. Frenar la deriva', when: 'A 145 m de altura', text: 'Usar la palanca para dejar la nave quieta sobre el suelo.' },
  t3: { rom: 'luminary099', file: 'final', craft: 'Eagle', lesson: true, manual: true, title: '3. Posarse', when: 'A 145 m de altura', text: 'Los números que hay que mirar y cuándo tocar «Frenar».' },
  t4: { rom: 'luminary099', file: 'p64', craft: 'Eagle', lesson: true, title: '4. Elegir dónde aterrizar', when: 'A 2.300 m, con el ordenador al mando', text: 'Mover el punto de aterrizaje con toques, como hacían los comandantes.' },
  t5: { ...C, file: 'redock', lesson: true, manual: true, approach: true, title: '5. Acoplarse', when: 'A 45 m del Eagle', text: 'Avanzar despacio, centrar la cruz y cerrar los pestillos.' },
  t6: { rom: 'luminary210', file: 'tecla', craft: 'Falcon', flight: 15, lesson: true, title: '6. La tecla rota', when: 'En órbita, con el DSKY averiado', text: 'ENTR deja de funcionar. Houston manda por radio un programa de verdad que convierte otro interruptor en esa tecla.' },
  t7: { rom: 'luminary099', file: 'final', craft: 'Eagle', lesson: true, part: 'En la Luna', manual: true, pits: [[-1019, -716, 78, 0.95]], title: '7. Esquivar un cráter', when: 'A 145 m de altura, y hay uno delante', text: 'Lo que hizo Armstrong: dejar de bajar, pasar de largo y posarse donde el suelo es llano.' },
  t8: { rom: 'luminary099', file: 'radar', craft: 'Eagle', lesson: true, manual: true, title: '8. El radar y la alarma 1202', when: 'A 8.500 m, frenando', text: 'Aceptar los datos del radar, provocar la alarma más famosa de la historia y saber qué hacer con ella.' },
  t9: { rom: 'luminary099', file: 'p64', craft: 'Eagle', lesson: true, manual: true, what: { below: 1500, fail: { engine: true }, news: 'El motor de descenso se ha parado' }, title: '9. Abortar a tiempo', when: 'A 2.300 m, con el motor a punto de fallar', text: 'Tienes unos segundos. Qué botón es, qué hace el ordenador después y por qué no hay que tocar nada más.' },
  t10: { rom: 'luminary099', file: 'early', craft: 'Eagle', lesson: true, manual: true, title: '10. El sistema de reserva', when: 'En órbita, con calma', text: 'El AGS es otro ordenador con otro teclado. Leer sus datos, darle el mando y recuperarlo.' },
  t11: { rom: 'luminary210', file: 'cruz', craft: 'Falcon', flight: 15, lesson: true, crisis: true, manual: true, title: '11. Seguir la cruz', when: 'Apolo 15, frenando a 10 km de altura', text: 'Llevar la nave a mano adonde pide el ordenador, con toques cortos. Te servirá para «Alunizar a ciegas».' },
  t12: { ...C, file: 'csm', lesson: true, part: 'En la nave de mando', manual: true, title: '12. Programar un encendido', when: 'Columbia, en órbita lunar', text: 'Copiar una maniobra dictada por Houston: la hora, el impulso y qué órbita quedará. Es el programa P30.' },
  t13: { ...C, file: 'stars', lesson: true, manual: true, run: '52', title: '13. Alinear con las estrellas', when: 'De vuelta a casa, a tres horas de la Tierra', text: 'Dos estrellas en el sextante bastan para corregir la plataforma. Aquí las centras tú.' },
  // Desafíos con nota
  c1: { rom: 'luminary099', file: 'final', craft: 'Eagle', dare: true, manual: true, prop: 400, title: 'Con lo justo', when: 'A 145 m, con 400 kg de combustible', text: 'Hay para un minuto y medio. Pósate con el máximo posible en los depósitos.' },
  c2: { rom: 'luminary099', file: 'final', craft: 'Eagle', dare: true, manual: true, title: 'En el círculo', when: 'Objetivo a 270 m', text: 'Pósate a mano dentro del círculo amarillo. Cuentan los metros y la suavidad.' },
  c3: { rom: 'luminary099', file: 'p64', craft: 'Eagle', dare: true, title: 'Avería sorpresa', when: 'A 2.300 m, con todo bien por ahora', text: 'Algo va a fallar y no sabes qué. Decide si sigues, si tomas el mando o si abortas.' },
  c4: { rom: 'luminary210', file: 'a15final', craft: 'Falcon', flight: 15, dare: true, manual: true, title: 'Puntería en Hadley', when: 'Apolo 15, objetivo a 185 m', text: 'Menos distancia para frenar y un círculo más pequeño, entre montañas.' },
  c5: { rom: 'luminary099', file: 'p64', craft: 'Eagle', dare: true, title: 'Solo con el ordenador', flat: true, when: 'A 2.300 m, objetivo a 350 m del punto fijado', text: 'Lleva la nave al círculo moviendo el punto de aterrizaje, sin tocar la palanca.' },
  c6: { ...C, file: 'redock', dare: true, manual: true, approach: true, title: 'Acoplamiento de precisión', when: 'A 45 m del Eagle', text: 'Suave, centrado y recto. Cada centímetro resta.' },
  c7: { rom: 'luminary099', file: 'p64', craft: 'Eagle', dare: true, title: 'El cráter West', when: 'A 2.300 m, con el ordenador apuntando mal', text: 'El 20 de julio el ordenador llevaba al Eagle a un cráter lleno de rocas. Aquí también, y nadie lo va a esquivar por ti.', pits: [[-985, -329, 90, 0.95]] },
  c8: { rom: 'luminary210', file: 'falcon', craft: 'Falcon', flight: 15, dare: true, crisis: true, title: 'La brújula loca', when: 'Apolo 15, en órbita, una vuelta antes de bajar', text: 'Un ángulo que no existe enloquece al ordenador. Tienes tres minutos para cargar y lanzar un programa de emergencia de verdad, el EMP 108.' },
  c9: { rom: 'luminary210', file: 'a15pdi', craft: 'Falcon', flight: 15, dare: true, crisis: true, manual: true, flat: true, title: 'Alunizar a ciegas', when: 'Apolo 15, los doce minutos enteros', text: 'Los tres lectores de ángulos mueren justo antes de encender. El EMP 103A deduce cómo está la nave, y tú la llevas a mano siguiendo sus números.' },
  c10: { rom: 'luminary210', file: 'a15ciegas', craft: 'Falcon', flight: 15, dare: true, crisis: true, manual: true, flat: true, title: 'A ciegas: el final', when: 'A 3 km de altura, poco antes de P64', text: 'La última parte del desafío anterior, la más movida: la nave se endereza, y hay que posarla siguiendo la cruz.' },
  c11: { rom: 'artemis072', file: 'guardia', craft: 'Endeavour', flight: 15, dare: true, crisis: true, title: 'Guardia de noche', when: 'Worden, solo en órbita lunar', text: 'Houston te carga un vigilante, el EMP 523, y te manda a dormir. Si suena la alarma, hay un propulsor abierto y tienes que encontrarlo a oscuras.' },
  // Maniobras a mano
  m1: { ...C, file: 'm1', stunt: true, title: 'Reentrada a mano', when: 'A 122 km de altura y 11 km por segundo', text: 'Gira la cápsula para dirigir su sustentación. Ni rebotar ni aplastarse, y caer junto al portaaviones.' },
  m2: { rom: 'lm131r1', file: 'a13pc2', craft: 'Aquarius', flight: 13, stunt: true, title: 'Apolo 13: catorce segundos', when: '105 horas de vuelo, con el ordenador apagado', text: 'Apunta con la Tierra en la ventanilla, enciende a la hora y corta con el reloj.' },
  m3: { rom: 'luminary099', file: 'ascent', craft: 'Eagle', stunt: true, title: 'Persecución en órbita', when: 'Recién llegados a la órbita, 500 km por detrás', text: 'Cuatro o cinco encendidos y un frenado para llegar hasta Collins. Las esperas se adelantan con un botón.' },
  m4: { rom: 'luminary099', file: 'm4', craft: 'Eagle', stunt: true, title: 'Caminar por la Luna', when: 'Base Tranquilidad, al pie de la escalerilla', text: 'A saltos, con un sexto del peso: la bandera, los experimentos, las rocas y una escapada al cráter.' },
  m5: { rom: 'luminary178', file: 'm5', craft: 'Antares', flight: 14, stunt: true, title: 'El golf de Shepard', when: 'Apolo 14, final del segundo paseo', text: 'Un hierro 6, dos bolas y ni una pizca de aire. Elige ángulo y golpea a tiempo.' },
  m6: { rom: 'comanche067', file: 'm6', craft: 'Yankee Clipper', flight: 12, stunt: true, at: [[36.5, 'powerGlitch'], [52, 'powerGlitch']], title: 'SCE a AUX', when: 'Apolo 12, 14 segundos después del despegue', text: 'Un rayo deja la cabina a ciegas en plena subida. Encuentra el interruptor antes de que lo diga Houston.' },
  m7: { rom: 'colossus237', file: 'a8tei', craft: 'Apolo 8', flight: 8, stunt: true, title: 'La salida de la Tierra', when: 'Apolo 8, cuarta órbita, Nochebuena de 1968', text: 'Elige objetivo y película, endereza la cámara y dispara cuando asome. Puedes guardar la foto.' },
  m8: { rom: 'luminary099', file: 'p64', craft: 'Eagle', stunt: true, title: 'Sin ordenador principal', when: 'A 2.300 m, bajando hacia el Mar de la Tranquilidad', text: 'El ordenador muere en pleno descenso. Pasa el mando al AGS, suelta la etapa inferior y vuelve a la órbita con su programa original.' },
  m9: { ...C, file: 'm1', stunt: true, title: 'Reentrada sin ordenador', when: 'A 128 km de altura y 11 km por segundo', text: 'El ordenador del Columbia muere antes de tocar el aire. Quedan una cinta que raya las g, un contador de millas y la palanca.' },
  m10: { rom: 'luminary210', file: 'm10', craft: 'Falcon', flight: 15, stunt: true, title: 'La estación científica', when: 'Apolo 15, junto a la grieta Hadley', text: 'Monta el laboratorio que siguió hablando seis años después de iros: energía nuclear, un sismómetro, un taladro que se atasca y un espejo que aún funciona.' },
  benchlm: { rom: 'luminary099', file: 'benchlm', craft: 'Banco LM', title: 'Banco de pruebas: Luminary 099', when: 'Recién arrancado, en P00',
    text: 'Ordenador del módulo lunar con la memoria borrable sin datos de misión. Para practicar con el DSKY sin prisas.' },
  benchcm: { rom: 'comanche055', file: 'benchcm', craft: 'Banco CM', title: 'Banco de pruebas: Comanche 055', when: 'Recién arrancado, en P00',
    text: 'Ordenador del módulo de mando con la memoria borrable sin datos de misión.' },
  ...CHAPTERS,
};

const image = (s) => `data/as${495 + (s.flight || 11)}.json`;
/** El programa sin las variantes de año, para buscar su listado y sus símbolos. */
export const listing = (rom) => rom.replace('nby71', '');
export const isLM = (rom) => /^l/.test(rom);
const cache = {};
const get = (url, kind) => (cache[url] ??= fetch(url).then((r) => {
  if (!r.ok) throw new Error(`No se pudo cargar ${url} (${r.status})`);
  return kind === 'bin' ? r.arrayBuffer() : r.json();
}).catch((e) => { delete cache[url]; throw e; }));

export function build(id, rope, snap, image) {
  const s = SCENARIOS[id], agc = new AGC(new Uint8Array(rope));
  let craft;
  if (snap) {
    craft = snap.kind === 'apollo' ? Apollo.restore(agc, snap, image) : snap.kind === 'csm' ? CommandModule.restore(agc, snap) : LunarModule.restore(agc, snap);
    craft.crewDone = snap.crewDone || {};
    if (s.rr) craft.rrSteal = true;
    if (s.what) craft.what = { ...s.what };
    if (s.fail) Object.assign(craft.fail, s.fail);
    if (s.phase) craft.phase = s.phase;
    if (s.at) craft.at = s.at.map((x) => x.slice());
    if (s.prop) craft.mass.descProp = s.prop;
    if (s.noV57) craft.noV57 = true;
    if ((s.lesson || s.flat) && !s.pits) craft.smooth = true;
    if (s.dare) craft.alone = true;
    if (s.pits) craft.pits = s.pits;
    if (s.crisis) { open(craft, id); if (id === 'c9') poke(agc.erasable, EMP103); }
  } else {
    craft = new CommandModule(agc, { scenario: 'bench', bench: true, r: [0, 0, 0], v: [0, 0, 0], body: I3(), pipa: s.rom === 'luminary099' ? 0.01 : 0.0585,
      pipaBias: [0, 0, 0], pipaScale: [1, 1, 1] });
    agc.setInput(0o30, 0o41400, 0);              // plataforma encendida, control G&N, temperatura correcta
  }
  return craft;
}
/** Ángulo del módulo de mando respecto al lugar de alunizaje en cada punto de partida, el del Apolo 11. */
const CSM_AT = { early: -67.75, pdi: -25, p64: 3.3, final: 8.4, ascent: -1 };
/** Si esta misión lleva el AGS en marcha: descensos y despegues del módulo lunar solo. */
export const agsAt = (id) => { const s = SCENARIOS[id], k = isLM(s.rom) && s.file?.replace(/^a\d+/, ''); return k in CSM_AT && (!s.stunt || id === 'm8') ? CSM_AT[k] : null; };
const agsRom = async (fp) => new Uint8Array(await get(`roms/fp${fp}.bin`, 'bin'));
/** Pone en su órbita al módulo de mando. En los Apolos 11 y 12 es la que llevaba grabada el ordenador; en los demás, la escribe Houston antes de empezar. */
export function mother(c, id, y) { const k = SCENARIOS[id].file.replace(/^a\d+/, ''); if (/^a1[3-7]/.test(SCENARIOS[id].file)) { c.csm = columbia(c, CSM_AT[k]); uplink(c.agc, y, c.csm); } else c.csm = believed(c.agc, y); return c; }
/** Pone en marcha el AGS de una nave recién cargada. */
export function equip(c, id, rom) { const fp = fpFor(c.flight); c.ags = new AGS(rom, fp).prime(c, agcClock(c.agc), c.csm || columbia(c, agsAt(id))); return c; }
/** Reconstruye la nave a partir de una instantánea propia (retroceder en el tiempo). */
export async function rewind(id, snap) { return ground(await alter((snap.kind === 'apollo' ? Apollo : snap.kind === 'csm' ? CommandModule : LunarModule).restore(new AGC(new Uint8Array(await get(`roms/${SCENARIOS[id].rom}.bin`, 'bin'))), snap, snap.lvs ? await get(image(snap)) : snap.ags && await agsRom(snap.ags.fp)), SCENARIOS[id].rom, true)); }
/** Cráteres y rocas del suelo, con lo que añada la misión. */
export function soil(c) { c.ground = new Ground(c.terrain, c.land); if (c.pits) c.ground.extra = c.pits.map(([y, z, R, f]) => [y + c.land[0], z + c.land[1], R, f]); return c; }
/** El relieve del lugar de alunizaje de este vuelo. */
const ground = async (c) => { if (c.stage && c.land) { const u = `data/luna${c.flight || 11}.bin`; c.terrain = await (cache['T' + u] ??= get(u, 'bin').then(unpack).then((b) => new Terrain(b)).catch(() => null)); soil(c); } return c; };
/** Los cambios del laboratorio. Al retroceder en el tiempo solo hace falta rehacer los de la memoria fija: el resto va en el punto guardado. */
async function alter(c, rom, fixedOnly) {
  if (!fixedOnly) LAB.flying = LAB.active ? JSON.parse(JSON.stringify(LAB.edits)) : null;
  if (!LAB.flying) return c; const f = rom.replace('nby71', ''), [sym, map] = await Promise.all([get(`data/${f}.sym.json`), get(`data/${f}.map.json`)]);
  const n = apply(c, rom, LAB.flying, sym, map.labels, fixedOnly); if (!fixedOnly) LAB.touched = n; return c;
}
/** Escribe los cambios en la nave que ya está volando. */
export async function alterNow(c, rom) { await alter(c, rom); return LAB.flying ? LAB.touched : 0; }
export async function load(id) {
  const s = SCENARIOS[id];
  const [rope, snap] = await Promise.all([get(`roms/${s.rom}.bin`, 'bin'), s.file ? get(`data/${s.file}.json`) : null]);
  const c = build(id, rope, snap, snap?.lvs && await get(image(snap))); if (agsAt(id) !== null) mother(c, id, await get(`data/${s.rom.replace('nby71', '')}.sym.json`)); await alter(c, s.rom); if (agsAt(id) !== null) equip(c, id, await agsRom(fpFor(c.flight)));
  if (snap?.ags && !c.ags) c.ags = new AGS(await agsRom(snap.ags.fp), snap.ags.fp).load(snap.ags);
  return ground(c);
}
