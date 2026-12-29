// Fuente: ASSEMBLY_AND_OPERATION_INFORMATION.agc de Luminary 099 y Comanche 055.
// Cada entrada: [código, descripción, teclas opcionales]. 'L' o 'C' al final: solo módulo lunar o de mando.
export const VERBS = [
  ['01', 'Muestra en octal el componente 1 en R1'], ['02', 'Muestra en octal el componente 2 en R1'], ['03', 'Muestra en octal el componente 3 en R1'],
  ['04', 'Muestra en octal los componentes 1 y 2'], ['05', 'Muestra en octal los tres componentes'], ['06', 'Muestra en decimal los componentes del nombre'],
  ['07', 'Muestra en decimal de doble precisión (pruebas)'], ['11', 'Vigila en octal el componente 1'], ['12', 'Vigila en octal el componente 2'],
  ['13', 'Vigila en octal el componente 3'], ['14', 'Vigila en octal los componentes 1 y 2'], ['15', 'Vigila en octal los tres componentes'],
  ['16', 'Vigila en decimal: se actualiza cada segundo'], ['17', 'Vigila en decimal de doble precisión (pruebas)'], ['21', 'Carga el componente 1 en R1'],
  ['22', 'Carga el componente 2 en R2'], ['23', 'Carga el componente 3 en R3'], ['24', 'Carga los componentes 1 y 2'], ['25', 'Carga los tres componentes'],
  ['27', 'Muestra memoria fija'], ['30', 'Lanza un trabajo en el Executive'], ['31', 'Lanza una tarea en la Waitlist'], ['32', 'Repite el paso del programa'],
  ['33', 'Continúa sin datos nuevos (equivale a PRO)'], ['34', 'Termina la función en curso'], ['35', 'Prueba de lámparas', 'V35E'],
  ['36', 'Arranque limpio: borra el estado del software', 'V36E'], ['37', 'Cambia de programa: V37 E y dos cifras'],
];
export const EXT_VERBS = [
  ['40', 'Pone a cero los CDU'], ['41', 'Alineación gruesa de los CDU'], ['42', 'Alineación fina de la plataforma'], ['43', 'Carga los medidores de error de actitud'],
  ['44', 'Termina la designación continua del radar de encuentro', , 'L'], ['44', 'Activa la marca de «en superficie»', , 'C'], ['45', 'Desactiva la marca de «en superficie»', , 'C'],
  ['46', 'Establece el control G&C', , 'C'], ['47', 'Inicializa el sistema de aborto AGS (R47)', , 'L'], ['47', 'Copia el vector de estado del LM al CM', , 'C'],
  ['48', 'Configura el autopiloto digital (R03)', 'V48E'], ['49', 'Maniobra de actitud definida por la tripulación (R62)'], ['50', 'El ordenador pide: «realiza esto»'],
  ['52', 'Marca con el retículo X', , 'L'], ['53', 'Marca con el retículo Y', , 'L'], ['54', 'Marca con cualquiera de los retículos', , 'L'], ['55', 'Incrementa el reloj del AGC'],
  ['56', 'Termina el seguimiento (P20 y P25)'], ['57', 'Autoriza datos del radar de aterrizaje', 'V57E', 'L'], ['58', 'Prohíbe datos del radar de aterrizaje', 'V58E', 'L'],
  ['60', 'Lleva la antena del radar de aterrizaje a la posición 2', 'V60E', 'L'], ['61', 'Muestra los errores de actitud del autopiloto', 'V61E'],
  ['62', 'Muestra el error total de actitud respecto a N22', 'V62E'], ['63', 'Muestrea el radar cada segundo (R04)', 'V63E', 'L'], ['64', 'Ángulos de la antena de banda S (R05)', 'V64E'],
  ['65', 'Inhibe los propulsores U y V con el motor encendido', 'V65E', 'L'], ['66', 'Naves acopladas: copia este vector de estado a la otra'],
  ['69', 'Provoca un rearranque por hardware', 'V69E'], ['70', 'Actualiza la hora de despegue'], ['71', 'Carga de datos desde tierra, por bloque'], ['72', 'Carga de datos desde tierra, por dirección'],
  ['73', 'Actualiza el reloj del AGC en octal'], ['74', 'Vuelca la memoria borrable por telemetría', 'V74E'], ['75', 'Permite los propulsores U y V con el motor encendido', 'V75E', 'L'],
  ['75', 'Señal de despegue manual', , 'C'], ['76', 'Autopiloto en modo de impulso mínimo', 'V76E', 'L'], ['77', 'Autopiloto en modo de velocidad angular', 'V77E', 'L'],
  ['80', 'Actualiza el vector de estado del LM'], ['81', 'Actualiza el vector de estado del CSM'], ['82', 'Muestra los parámetros de la órbita (R30)', 'V82E'],
  ['83', 'Muestra los parámetros del encuentro (R31)', 'V83E'], ['85', 'Azimut y elevación del radar de encuentro', 'V85E', 'L'], ['89', 'Actitud final para el encuentro (R63)', 'V89E'],
  ['90', 'Encuentro fuera del plano orbital (R36)'], ['91', 'Suma de comprobación de cada banco de memoria', 'V91E'], ['92', 'Prueba de rendimiento de la plataforma (P07)'],
  ['93', 'Permite inicializar la matriz W'], ['96', 'Interrumpe la integración y va a P00', 'V96E'], ['97', 'El ordenador avisa: fallo de motor'], ['99', 'El ordenador pide permiso para encender el motor'],
];
export const NOUNS = [
  ['01', 'Dirección de memoria, en fracción'], ['02', 'Dirección de memoria, en entero'], ['09', 'Códigos de alarma', 'V05N09E'], ['10', 'Canal de entrada o salida'],
  ['18', 'Ángulos de la maniobra automática', 'V06N18E'], ['20', 'Ángulos actuales de los cardanes', 'V16N20E'], ['21', 'Pulsos de los acelerómetros', 'V16N21E'],
  ['22', 'Ángulos deseados de los cardanes', 'V16N22E'], ['33', 'Hora de encendido', 'V06N33E'], ['35', 'Tiempo hasta el suceso', 'V16N35E'], ['36', 'Reloj del AGC: horas, minutos, segundos', 'V16N36E'],
  ['43', 'Latitud, longitud y altitud', 'V06N43E'], ['44', 'Apolunio, perilunio y tiempo de caída libre', 'V16N44E'], ['46', 'Configuración del autopiloto', 'V04N46E'],
  ['47', 'Peso de cada nave', 'V06N47E'], ['48', 'Ajuste de los cardanes del motor', 'V06N48E'],
  ['60', 'Velocidad horizontal, velocidad vertical y altitud', 'V16N60E', 'L'], ['61', 'Tiempo de frenado, tiempo desde encendido, desvío lateral', 'V16N61E', 'L'],
  ['62', 'Velocidad, tiempo desde encendido, delta-V acumulado', 'V16N62E', 'L'], ['62', 'Velocidad inercial, velocidad vertical y altitud', 'V16N62E', 'C'],
  ['63', 'Velocidad, velocidad vertical y altitud', 'V16N63E', 'L'], ['64', 'Tiempo de redesignación y ángulo LPD, velocidad vertical, altitud', 'V16N64E', 'L'],
  ['65', 'Hora muestreada por interrupción', 'V16N65E'], ['68', 'Distancia al lugar, tiempo de frenado, radar menos altitud calculada', 'V16N68E', 'L'],
  ['73', 'Altitud, velocidad y ángulo de trayectoria', 'V16N73E', 'C'], ['74', 'Tiempo hasta encendido, guiñada y cabeceo tras subir', 'V16N74E', 'L'],
  ['76', 'Velocidades deseadas y distancia lateral', 'V06N76E', 'L'], ['85', 'Velocidad que falta por ganar, ejes de la nave', 'V16N85E'], ['91', 'Altitud, velocidad y ángulo de trayectoria', 'V16N91E', 'L'],
  ['91', 'Ángulos de la óptica', 'V16N91E', 'C'],
];
export const PROGRAMS = {
  L: [['00', 'Ordenador en espera', 'V37E00E'], ['06', 'Apagado controlado del ordenador'], ['12', 'Ascenso motorizado'], ['20', 'Navegación de encuentro'], ['21', 'Trayectoria sobre la superficie'],
    ['22', 'Navegación con radar desde la superficie'], ['30', 'Delta-V externo'], ['32', 'Encuentro: iniciación coelíptica (CSI)'], ['33', 'Encuentro: altura constante (CDH)'], ['34', 'Encuentro: fase terminal (TPI)'],
    ['35', 'Encuentro: corrección a medio curso'], ['40', 'Encendido con motor de descenso'], ['41', 'Maniobra con propulsores RCS'], ['42', 'Encendido con motor de ascenso'], ['47', 'Vigilancia de empuje'],
    ['51', 'Determinación de la orientación'], ['52', 'Realineación de la plataforma'], ['57', 'Alineación en la superficie'], ['63', 'Descenso: frenado'], ['64', 'Descenso: aproximación'], ['65', 'Descenso: vertical automático'],
    ['66', 'Descenso: vertical con mando manual (ROD)'], ['67', 'Descenso: gases manuales'], ['68', 'Confirmación de alunizaje', 'V37E68E'], ['70', 'Aborto con motor de descenso'], ['71', 'Aborto con motor de ascenso']],
  C: [['00', 'Ordenador en espera', 'V37E00E'], ['01', 'Inicialización antes del lanzamiento'], ['02', 'Alineación por girocompás'], ['06', 'Apagado controlado del ordenador'], ['11', 'Vigilancia del ascenso a la órbita terrestre'],
    ['20', 'Navegación de encuentro'], ['21', 'Trayectoria sobre la superficie', 'V37E21E'], ['22', 'Navegación orbital con marcas'], ['23', 'Navegación translunar con estrellas'], ['30', 'Delta-V externo'], ['37', 'Regreso a la Tierra'],
    ['40', 'Encendido del motor principal SPS'], ['41', 'Maniobra con propulsores RCS'], ['47', 'Vigilancia de empuje'], ['51', 'Determinación de la orientación'], ['52', 'Realineación de la plataforma'],
    ['61', 'Reentrada: preparación'], ['62', 'Reentrada: separación del módulo de servicio'], ['63', 'Reentrada: inicialización'], ['64', 'Reentrada: tras 0,05 g'], ['65', 'Reentrada: control ascendente'], ['66', 'Reentrada: balística'], ['67', 'Reentrada: fase final']],
};
export const ALARMS = {
  '0210': 'La plataforma inercial no está funcionando', '0211': 'Error en la alineación gruesa', '0220': 'Plataforma sin alinear: falta REFSMMAT', '0401': 'La actitud pedida bloquearía los cardanes',
  '0402': 'FINDCDUW no controla la actitud', '0404': 'No hay dos estrellas disponibles en ninguna posición del telescopio', '0405': 'No hay dos estrellas disponibles', '0113': 'Interrupción de marca sin ninguna entrada activa',
  '0511': 'El radar de aterrizaje no está en la posición 2 o se está moviendo', '0520': 'Interrupción de radar inesperada', '0521': 'No se pudo leer el radar', '0522': 'El radar de aterrizaje cambió de posición',
  '0523': 'La antena no alcanzó la posición 2', '0430': 'Desbordamiento al integrar la órbita', '0607': 'Sin solución de tiempo y ángulo', '1102': 'Error en la autocomprobación', '1103': 'Rama CCS no usada ejecutada',
  '1104': 'Rutina de espera ocupada', '1105': 'Telemetría descendente demasiado rápida', '1106': 'Telemetría ascendente demasiado rápida', '1107': 'Tabla de fases dañada: se fuerza un arranque limpio',
  '1201': 'Executive saturado: no quedan áreas VAC', '1202': 'Executive saturado: no quedan core sets', '1203': 'Waitlist saturada: demasiadas tareas', '1204': 'Tiempo de espera no válido en la Waitlist',
  '1206': 'Dos trabajos quieren el teclado a la vez', '1210': 'Dos programas usan el mismo dispositivo', '1301': 'Argumento de arcoseno demasiado grande', '1302': 'Raíz cuadrada de un número negativo',
  '1406': 'La guía de descenso no encuentra solución (ROOTPSRS)', '1407': 'La velocidad por ganar está aumentando', '1410': 'Desbordamiento en la guía de descenso', '1412': 'El algoritmo de encendido no converge',
  '1501': 'Error interno de teclado y pantalla', '1520': 'V37 no permitido en este momento', '1703': 'La hora de encendido se ha retrasado', '1706': 'Programa incorrecto para esta nave',
  '2000': 'El autopiloto no terminó antes de su siguiente ciclo', '3777': 'Fallo de CDU de la plataforma', '7777': 'Fallo de la plataforma',
};
export const INSTRUCTIONS = [
  ['TC K', 'Transfiere el control y guarda la dirección de retorno en Q', 1], ['CCS K', 'Cuenta, compara y salta según el signo: cuatro salidas', 2], ['TCF K', 'Salta a memoria fija', 1],
  ['DAS K', 'Suma doble palabra y guarda', 3], ['LXCH K', 'Intercambia L con memoria', 2], ['INCR K', 'Incrementa una palabra', 2], ['ADS K', 'Suma al acumulador y guarda', 2],
  ['CA K', 'Copia a A', 2], ['CS K', 'Copia el complemento a A', 2], ['INDEX K', 'Suma K a la instrucción siguiente', 2], ['DXCH K', 'Intercambia A y L con doble palabra', 3],
  ['TS K', 'Guarda A; salta una línea si hay desbordamiento', 2], ['XCH K', 'Intercambia A con memoria', 2], ['AD K', 'Suma a A', 2], ['MASK K', 'Y lógico con A', 2],
  ['READ C', 'Lee un canal', 2, 1], ['WRITE C', 'Escribe un canal', 2, 1], ['RAND / WAND', 'Y lógico con un canal; WAND además escribe', 2, 1], ['ROR / WOR', 'O lógico con un canal; WOR además escribe', 2, 1], ['RXOR C', 'O exclusivo con un canal', 2, 1],
  ['EDRUPT K', 'Fuerza una interrupción (pruebas de tierra)', 3, 1], ['DV K', 'Divide A,L entre K', 6, 1], ['BZF K', 'Salta si A es cero', '1 o 2', 1], ['MSU K', 'Resta modular, para ángulos en complemento a dos', 2, 1],
  ['QXCH K', 'Intercambia Q con memoria', 2, 1], ['AUG K', 'Aumenta el valor absoluto en uno', 2, 1], ['DIM K', 'Reduce el valor absoluto en uno', 2, 1], ['DCA K', 'Copia doble palabra a A y L', 3, 1],
  ['DCS K', 'Copia el complemento de doble palabra', 3, 1], ['SU K', 'Resta de A', 2, 1], ['BZMF K', 'Salta si A es cero o negativo', '1 o 2', 1], ['MP K', 'Multiplica: resultado en A,L', 3, 1],
];
export const PROGRAM_NAMES = (rom) => Object.fromEntries(PROGRAMS[rom === 'luminary099' ? 'L' : 'C'].map((p) => [p[0], p[1]]));
