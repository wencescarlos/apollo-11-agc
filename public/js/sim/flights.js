/*
 * Los vuelos tripulados del Saturn V: nave, tripulación, software y masas de cada uno. Las masas y las cargas de memoria son las de NASSP.
 * cmc y lgc son los programas de cada ordenador; cold, si el estado de la rampa se ha creado arrancando el ordenador desde cero.
 */
const A = [28.6082888, -80.6041140], B = [28.627151, -80.620899];
export const FLIGHTS = {
  8: { csm: 'Apolo 8', lm: null, crew: ['Borman', 'Lovell', 'Anders'], date: '21 de diciembre de 1968', cmc: 'colossus237', pad: A, orbit: '185 por 184',
    veh: { s1dry: 141670, s1: 2037263, ring: 4376, s2dry: 44151, s2: 430664, s4dry: 15989, s4: 107469, cm: 5510, sm: 4278, sps: 18523, lm: 9026 } },
  9: { csm: 'Gumdrop', lm: 'Spider', crew: ['McDivitt', 'Scott', 'Schweickart'], date: '3 de marzo de 1969', cmc: 'colossus249', pad: A, orbit: '187 por 185',
    veh: { s1dry: 136740, s1: 2147080, ring: 4033, s2dry: 41919, s2: 444829, s4dry: 15349, s4: 106205, cm: 5477, sm: 4271, sps: 16378, lm: 14269 } },
  10: { csm: 'Charlie Brown', lm: 'Snoopy', crew: ['Stafford', 'Young', 'Cernan'], date: '18 de mayo de 1969', cmc: 'manche45r2', lgc: 'lum69r2', pad: B, orbit: '186 por 185',
    veh: { s1dry: 136520, s1: 2143978, ring: 4033, s2dry: 41923, s2: 445628, s4dry: 15610, s4: 107157, cm: 5468, sm: 4290, sps: 18509, lm: 14079 } },
  11: { csm: 'Columbia', lm: 'Eagle', crew: ['Armstrong', 'Collins', 'Aldrin'], date: '16 de julio de 1969', cmc: 'comanche055', lgc: 'luminary099', pad: A, orbit: '186 por 183', site: 'la Base Tranquilidad' },
  12: { csm: 'Yankee Clipper', lm: 'Intrepid', crew: ['Conrad', 'Gordon', 'Bean'], date: '14 de noviembre de 1969', cmc: 'comanche067', lgc: 'luminary116', pad: A, orbit: '185 por 181', site: 'el Océano de las Tormentas', at: [-3.01, -23.42], left: 350,
    veh: { s1dry: 133859, s1: 2147768, ring: 3996, s2dry: 40081, s2: 446320, s4dry: 15341, s4: 106591, cm: 5513, sm: 4203, sps: 18514, lm: 15276 } },
  13: { csm: 'Odyssey', lm: 'Aquarius', crew: ['Lovell', 'Swigert', 'Haise'], date: '11 de abril de 1970', cmc: 'manche72r3', lgc: 'lm131r1', pad: A, cold: true, orbit: '186 por 184', site: 'Fra Mauro', at: [-3.65, -17.47],
    veh: { s1dry: 133764, s1: 2148494, ring: 3972, s2dry: 39068, s2: 452316, s4dry: 15586, s4: 107179, cm: 5547, sm: 4214, sps: 18400, lm: 14975 } },
  14: { csm: 'Kitty Hawk', lm: 'Antares', crew: ['Shepard', 'Roosa', 'Mitchell'], date: '31 de enero de 1971', cmc: 'artemis072nby71', lgc: 'luminary178', pad: A, cold: true, orbit: '185 por 183', site: 'Fra Mauro', at: [-3.65, -17.47],
    veh: { s1dry: 133364, s1: 2150893, ring: 3945, s2dry: 39136, s2: 452308, s4dry: 15562, s4: 106488, cm: 5604, sm: 4513, sps: 18487, lm: 15036 } },
  15: { csm: 'Endeavour', lm: 'Falcon', crew: ['Scott', 'Worden', 'Irwin'], date: '26 de julio de 1971', cmc: 'artemis072', lgc: 'luminary210', pad: A, cold: true, orbit: '169 por 166', site: 'Hadley', at: [26.13, 3.63],
    veh: { s1dry: 132487, s1: 2142469, ring: 3504, s2dry: 39478, s2: 452430, s4dry: 15628, s4: 108958, cm: 5724, sm: 5551, sps: 18461, lm: 16226 } },
  16: { csm: 'Casper', lm: 'Orion', crew: ['Young', 'Mattingly', 'Duke'], date: '16 de abril de 1972', cmc: 'artemis072', lgc: 'luminary210', pad: A, cold: true, orbit: '169 por 167', site: 'Descartes', at: [-8.97, 15.50],
    veh: { s1dry: 133748, s1: 2155291, ring: 3960, s2dry: 40151, s2: 456812, s4dry: 15584, s4: 108780, cm: 5679, sm: 5540, sps: 18482, lm: 16228 } },
  17: { csm: 'America', lm: 'Challenger', crew: ['Cernan', 'Evans', 'Schmitt'], date: '7 de diciembre de 1972', cmc: 'artemis072', lgc: 'luminary210', pad: A, cold: true, orbit: '167 por 167', site: 'Taurus-Littrow', at: [20.19, 30.77],
    veh: { s1dry: 133521, s1: 2153110, ring: 3908, s2dry: 40163, s2: 455806, s4dry: 15547, s4: 108914, cm: 5735, sm: 5536, sps: 18480, lm: 16239 } },
};

/** Cambia los nombres del Apolo 11 por los de otro vuelo en los textos de la tripulación. */
export function rename(n, s) {
  const F = FLIGHTS[n]; if (!s || !F || +n === 11) return s;
  const [a, b, c] = F.crew; return s.replace(/la Base Tranquilidad/g, F.site || 'la Luna').replace(/Eagle/g, F.lm || 'módulo lunar').replace(/Columbia/g, F.csm).replace(/Armstrong/g, a).replace(/Collins/g, b).replace(/Aldrin/g, c);
}
const V = (n, id, x) => ({ rom: FLIGHTS[n].cmc, file: `a${n}${id}`, craft: FLIGHTS[n].csm, flight: n, ...x }), L = (n, id, x) => ({ rom: FLIGHTS[n].lgc, file: `a${n}${id}`, craft: FLIGHTS[n].lm, flight: n, ...x });
const down = (n, text, x) => L(n, 'pdi', { title: `Apolo ${n}: descenso ${FLIGHTS[n].site.startsWith('el ') ? 'al ' + FLIGHTS[n].site.slice(3) : 'a ' + FLIGHTS[n].site}`, when: 'Segundos antes del encendido', text, ...x }), hand = (n, text) => L(n, 'final', { title: `Apolo ${n}: aterriza tú`, when: 'A 145 m de altura, en P66', manual: true, text });
const ride = (n, text) => L(n, 'rover', { rover: true, title: `Apolo ${n}: coche lunar`, when: 'Ya en la superficie', text });
const up = (n, text, x) => V(n, 'launch', { title: `Apolo ${n}: despegue`, when: FLIGHTS[n].date, text, ...x });
/** Los capítulos de cada misión, en orden. */
export const CHAPTERS = {
  a8launch: up(8, 'La primera tripulación que sube en un Saturn V, y va directa a la Luna. Sin módulo lunar: en su sitio llevan nueve toneladas de lastre.'),
  a8tli: V(8, 'tli', { title: 'Apolo 8: dejar la Tierra', when: '1 min antes de la inyección translunar', text: 'Nadie había salido nunca de la órbita terrestre. Colossus 237 mide el empuje con P47.' }),
  a8loi: V(8, 'loi', { title: 'Apolo 8: detrás de la Luna', when: 'Nochebuena de 1968, 1 min antes del encendido', loi: true, text: 'Cuatro minutos de motor sin contacto con nadie. Si se queda corto, se pierden; si se pasa, se estrellan.' }),
  a8tei: V(8, 'tei', { title: 'Apolo 8: volver a casa', when: 'Madrugada de Navidad', text: 'El único motor tiene que arrancar otra vez. Es la salida de la órbita lunar, tras diez vueltas.' }),
  a8entry: V(8, 'entry', { title: 'Apolo 8: reentrada', when: '3 min antes de la atmósfera', text: 'La primera reentrada de una tripulación que vuelve de la Luna.' }),
  a9launch: up(9, 'Ensayo general en órbita terrestre, con el primer módulo lunar que llevó tripulación.'),
  a10launch: up(10, 'El único Saturn V que salió de la rampa 39B. Un ensayo completo del alunizaje, hasta quedarse a 15 km del suelo.'),
  a10tli: V(10, 'tli', { title: 'Apolo 10: rumbo a la Luna', when: '1 min antes de la inyección translunar', text: 'Manche 45, el programa de esta nave, es casi idéntico al Comanche 55 del Apolo 11.' }),
  a10loi: V(10, 'loi', { title: 'Apolo 10: entrar en órbita lunar', when: '1 min antes del encendido', loi: true, text: 'Con el Snoopy acoplado delante, P40 frena casi 44 toneladas.' }),
  a10tei: V(10, 'tei', { title: 'Apolo 10: volver a casa', when: '1 min antes del encendido', text: 'Un regreso rápido, que acabaría en récord de velocidad.' }),
  a10entry: V(10, 'entry', { title: 'Apolo 10: la reentrada más rápida', when: '3 min antes de la atmósfera', text: 'Casi 40.000 km/h: ninguna tripulación ha vuelto a la Tierra más deprisa en todo el programa Apolo.' }),
  a12launch: up(12, 'Despega en plena tormenta. Dos rayos alcanzan el cohete a los 36 y a los 52 segundos, y el ordenador se rearranca en marcha.', { at: [[36.5, 'powerGlitch'], [52, 'powerGlitch']] }),
  a12tli: V(12, 'tli', { title: 'Apolo 12: rumbo a la Luna', when: '1 min antes de la inyección translunar', text: 'Después de los rayos, Houston revisó todo durante vuelta y media antes de dar permiso.' }),
  a12loi: V(12, 'loi', { title: 'Apolo 12: entrar en órbita lunar', when: '1 min antes del encendido', loi: true, text: 'Comanche 67 frena las dos naves en la cara oculta.' }),
  a12pdi: down(12, 'Luminary 116 busca un punto concreto: la sonda Surveyor 3. Conrad se posó a 163 metros de ella.'),
  a12final: hand(12, 'Los últimos metros sobre el Océano de las Tormentas, con la palanca en la mano.'),
  a12ascent: L(12, 'ascent', { title: 'Apolo 12: despegue desde la Luna', when: '1 min antes del despegue', text: 'P12 devuelve el Intrepid a la órbita, donde espera Gordon.' }),
  a12tei: V(12, 'tei', { title: 'Apolo 12: volver a casa', when: '1 min antes del encendido', text: 'P40 saca al Yankee Clipper de la órbita lunar.' }),
  a12entry: V(12, 'entry', { title: 'Apolo 12: reentrada', when: '3 min antes de la atmósfera', text: 'De vuelta al Pacífico tras diez días de viaje.' }),
  a13launch: up(13, 'El motor central de la segunda etapa se para dos minutos antes de tiempo. Los otros cuatro empujan más rato y llegan a la órbita.', { at: [[330.6, 'centerOut']] }),
  a13problem: V(13, 'problem', { title: 'Apolo 13: «Hemos tenido un problema»', when: '13 de abril de 1970, dos minutos antes de la explosión', text: 'A 330.000 km de la Tierra revienta un tanque de oxígeno. El ordenador se rearranca y sus propulsores pelean contra el gas que escapa.' }),
  a13pc2: L(13, 'pc2', { title: 'Apolo 13: el Aquarius empuja a los dos', when: 'Dos horas después de rodear la Luna, 7 min antes del encendido', text: 'El motor hecho para bajar a la Luna lleva a casa las dos naves. P30 y P40, con los números que Houston leyó por radio.' }),
  a13entry: V(13, 'entry', { title: 'Apolo 13: a casa', when: '17 de abril de 1970, 8 min antes de la atmósfera', text: 'El Odyssey, helado y encendido desde cero, vuelve solo. Sin módulo de servicio y sin el Aquarius, que ya se ha soltado.' }),
  a13pdi: down(13, 'El Aquarius baja con el Luminary 131 y los datos que llevaba cargados para el 15 de abril de 1970.', { title: 'Apolo 13: el alunizaje que no fue', when: 'Si el tanque de oxígeno no hubiera estallado' }),
  a13final: hand(13, 'Lovell nunca pudo hacerlo. Pósalo tú en Fra Mauro.'),
  a14launch: up(14, 'Shepard, el primer estadounidense en el espacio, vuelve diez años después. Su programa, Comanche 108, no se conserva: aquí vuela Artemis 72 con las constantes de 1971.'),
  a14pdi: down(14, 'El destino del Apolo 13, por fin. Luminary 178 estrena un final distinto: P66 baja solo y ya no existe P65.'),
  a14final: hand(14, 'Los últimos metros sobre Fra Mauro.'),
  a15launch: up(15, 'Lleva el primer coche lunar y más de dos toneladas de carga extra. A cambio, espera en una órbita veinte kilómetros más baja.'),
  a15pdi: down(15, 'Llega por encima de los montes Apeninos. Luminary 210 vuela con un módulo lunar más pesado y más combustible.'),
  a15final: hand(15, 'Los últimos metros, junto a la grieta Hadley.'),
  a15rover: ride(15, 'Hasta el borde de la grieta Hadley, un cañón de 250 metros de hondo, sobre el relieve medido desde la órbita.'),
  a15deorbit: { rom: 'luminary210', file: 'a15deorbit', craft: 'Falcon', flight: 15, title: 'Apolo 15: el final del Falcon', when: '181 horas de vuelo, 6 min antes del encendido', text: 'Ya no hay nadie dentro. Houston le escribe por radio un programa nuevo, P99, y lo estrella contra la Luna para que lo oigan los sismómetros.' },
  a16launch: up(16, 'Rumbo a las tierras altas de Descartes, con Duke a bordo: la voz de Houston durante el alunizaje del Apolo 11.'),
  a16pdi: down(16, 'El primer alunizaje en las tierras altas del centro de la Luna.'),
  a16final: hand(16, 'Los últimos metros sobre Descartes.'),
  a16rover: ride(16, 'De la ladera de Stone Mountain al cráter North Ray, por las tierras altas.'),
  a17launch: up(17, 'El único despegue nocturno de un Saturn V tripulado, y el último viaje a la Luna del programa.'),
  a17pdi: down(17, 'El último alunizaje, en un valle más hondo que el Gran Cañón.'),
  a17final: hand(17, 'Los últimos metros del programa Apolo.'),
  a17rover: ride(17, 'Del cráter Camelot al pie del Macizo Norte. Cernan bajó una cuesta de este valle a 18 km/h.'),
};
