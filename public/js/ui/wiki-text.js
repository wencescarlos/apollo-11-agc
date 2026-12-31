/*
 * Los artículos de la wiki. Cada condición y cada cifra está leída en el código original (Luminary 099 y Comanche 055)
 * o en la memoria que se cargó antes del vuelo. Marcas: data-vars, tabla de variables; data-go, botón a una misión; data-exp, experimento.
 */
export const GROUPS = [
  ['Aterrizar en la Luna', ['encendido', 'bajada', 'radar', 'mando', 'suelo', 'posarse']],
  ['Abortar', ['aborto', 'encuentro', 'abortosaturn', 'ags']],
  ['Motores, subida y vuelta', ['motor', 'subida', 'final', 'reentrada']],
  ['Desde la Tierra y sobre la Luna', ['houston', 'experimentos']],
  ['Cómo funciona el software', ['numeros', 'memoria', 'executive', 'reinicio', 'dsky', 'banderas', 'plataforma', 'piloto', 'saturn']],
];
export const ARTICLES = {
encendido: ['Cuándo enciende el motor para bajar', 'P63 busca el instante exacto en que empezar a frenar.', `
<p>Nadie en Houston dictaba el segundo exacto del encendido. Lo calculaba el propio ordenador con P63, y lo afinaba resolviendo una ecuación.</p>
<h2>La condición</h2>
<p>El Eagle viene a unos 15 km de altura y 1.700 m/s. P63 imagina la nave un poco más adelante y se pregunta: si encendiera aquí, ¿llegaría bien al lugar? La respuesta mezcla tres cosas: cuánto falta hasta el lugar, a qué altura va y a qué velocidad. Compara cada una con un valor de referencia y mueve la hora de encendido hasta que las diferencias se compensan. Si no lo consigue, da la alarma 1412.</p>
<div data-vars="VIGN,RIGNX,RIGNZ,KIGNX/B4,KIGNY/B8,KIGNV/B4"></div>
<p>La altura de referencia sale negativa porque se mide desde el plano horizontal del lugar de alunizaje. A 437 km de distancia la Luna ya se ha curvado, y la nave está por debajo de ese plano.</p>
<h2>La cuenta atrás</h2>
<ol><li>A falta de 35 segundos, la pantalla se apaga. Es el aviso de que va en serio.</li><li>A 30 segundos, los acelerómetros empiezan a contar para la navegación.</li><li>A 7,5 segundos, los propulsores pequeños empujan para asentar el combustible en el fondo de los tanques.</li><li>A 5 segundos parpadea V99: «¿enciendo?». Sin PRO no hay motor.</li></ol>
<h2>Veintiséis segundos a poco gas</h2>
<p>El motor arranca al 10 %. Con tan poca fuerza, el ordenador puede inclinar la tobera hasta que el empuje pase por el centro de la nave. Después, pleno gas.</p>
<div data-vars="ZOOMTIME"></div><p data-exp="gas"></p><p data-go="pdi">Volar el descenso</p>`],
bajada: ['Cómo decide el camino y cuándo cambia de fase', 'P63, P64 y P65 persiguen un punto en el espacio y otro en el tiempo.', `
<p>El guiado no sigue una ruta dibujada. Cada dos segundos mira dónde está y a qué velocidad va, y calcula desde cero la aceleración que le llevaría a su objetivo.</p>
<h2>El objetivo</h2>
<p>Cada fase tiene uno: un lugar, una velocidad y una aceleración que debe tener al final. Con eso y con dónde está ahora solo queda una incógnita, el tiempo que falta. El programa lo calcula y lo guarda en <a data-v="TTF/8">TTF/8</a>. De ahí salen el empuje y la inclinación.</p>
<div data-vars="RBRFG,VBRFG,ABRFG,RAPFG,VAPFG,AAPFG"></div>
<h2>Las condiciones de cambio</h2>
<table><tr><th>De</th><th>A</th><th>Condición</th></tr>
<tr><td>P63, frenada</td><td>P64, aproximación</td><td>Le faltan 62 segundos o menos para su objetivo (<a data-v="TENDBRAK">TENDBRAK</a>).</td></tr>
<tr><td>P64</td><td>P65, bajada vertical automática</td><td>Le faltan 12 segundos o menos (<a data-v="TENDAPPR">TENDAPPR</a>).</td></tr>
<tr><td>P64 o P65</td><td>P66, bajada con el piloto</td><td>Modo de actitud en ATT HOLD y un toque del interruptor de bajada.</td></tr>
<tr><td>Cualquiera de ellos</td><td>P67, todo a mano</td><td>El acelerador pasa a manual.</td></tr></table>
<p>P63 nunca llega a su objetivo. P64 entra antes, y por eso el lugar al que apunta P63 parece imposible: el centro de esa curva no se vuela.</p>
<h2>El acelerador tiene una zona prohibida</h2>
<p>El motor se dañaba entre el 65 y el 93 % de empuje. Por eso el ordenador va a pleno gas mientras necesita mucho, y solo empieza a regular cuando le basta con un 57 %. Si luego pide más de un 63 %, vuelve a pleno gas.</p>
<div data-vars="LOWCRIT,HIGHCRIT"></div><p data-exp="antes"></p><p data-exp="tarde"></p><p data-go="pdi">Volar el descenso</p>`],
radar: ['Cuándo se fía del radar', 'La altura del radar corrige la cuenta, pero no toda ni siempre.', `
<p>Desde la órbita, el ordenador sabe su altura solo por sus acelerómetros, con un error de cientos de metros. El radar de aterrizaje da la medida buena. Aun así, el programa le pone condiciones.</p>
<h2>Para usar una medida de altura</h2>
<ul><li>El piloto lo ha autorizado con V57 ENTR.</li><li>El radar da señal válida.</li><li>La antena está en su posición: la 1 en la frenada, la 2 desde P64. Si no, alarma 511.</li><li>La nave está por debajo de 15.240 metros (<a data-v="LRHMAX">LRHMAX</a>).</li><li>Desde P64, la diferencia con su cuenta no pasa de 61 metros más un octavo de la altura (<a data-v="DELQFIX">DELQFIX</a>). Si pasa, la descarta, y si insiste enciende la luz ALT.</li></ul>
<h2>Cuánto caso le hace</h2>
<p>No la copia: corrige solo una parte. A ras de suelo, el 35 %. Cuanto más alto, menos, hasta cero a 15.240 metros. A 7.600 metros corrige un 17 % en cada medida. Así, una lectura mala sobre un cráter no da un tirón a la nave.</p>
<div data-vars="LRWH,LRHMAX,DELQFIX,HCALC,DELTAH"></div>
<h2>Y para la velocidad</h2><p>El radar también mide en tres direcciones. Esas medidas entran por debajo de 610 m/s (<a data-v="LRVMAX">LRVMAX</a>).</p>
<p data-exp="radar"></p><p data-go="xradar">¿Y si nadie acepta el radar?</p>`],
mando: ['Cómo toma el mando el piloto', 'Mover el blanco en P64, bajar a toques en P66.', `
<h2>P64: elegir otro lugar</h2>
<p>El ordenador enseña un número, el ángulo LPD. Mirando por la marca de ese ángulo en la ventanilla, el piloto ve justo el punto donde va a caer. Si no le gusta, un toque de palanca lo mueve: medio grado adelante o atrás, dos grados a los lados.</p>
<p>Solo funciona si el piloto ha pulsado PRO al empezar P64, y mientras quede tiempo. Cuando <a data-v="TREDES">TREDES</a> llega a cero, el lugar ya no se mueve.</p>
<div data-vars="ELEACH,AZEACH,TREDES"></div><p data-exp="palanca"></p>
<h2>P66: bajar a toques</h2>
<p>Es como voló Armstrong. El piloto inclina la nave con la palanca y el ordenador lleva el motor. Cada toque del interruptor cambia la velocidad de caída un pie por segundo, 0,30 m/s. El programa lo revisa una vez por segundo.</p>
<div data-vars="RODSCALE,RODCOUNT,VDGVERT"></div>
<p>De P66 no se vuelve a P64. El piloto que lo pide se queda con la nave hasta el suelo.</p><p data-go="final">Aterriza tú</p>`],
suelo: ['Dónde se puede posar', 'Cráteres, rocas y un ordenador que no los ve.', `
<p>El ordenador no sabía qué había en el suelo. Llevaba grabado un punto y bajaba hacia él, hubiera lo que hubiera. El radar medía la altura, no el terreno. Los ojos los ponía el comandante.</p>
<h2>Lo que le pasó a Armstrong</h2><p>El Eagle venía unos kilómetros largo y el ordenador apuntaba al borde de un cráter grande, el West, rodeado de rocas. Armstrong tomó el mando, dejó casi de bajar y siguió hacia delante hasta encontrar un claro. Por eso llegó con tan poco combustible.</p>
<h2>En el simulador</h2><p>Los cráteres y las rocas que ves cuentan. Al tocar se mira la cuesta entre las cuatro patas y lo que hay debajo de la tobera. Hasta 6° es suelo llano; de 6 a 10°, pasable; con más, la nave queda dañada. A partir de 24° vuelca. Los cráteres pequeños no son los reales de cada sitio, pero sí son siempre los mismos.</p>
<ul><li>En P64, la marca del punto se pone roja si cae en mal sitio. Muévela con las flechas.</li><li>A mano, el círculo dice qué hay donde vas a tocar, y una marca azul señala un claro. Se puede quitar en Ajustes.</li><li>«Quitar deriva» deja la nave quieta sobre el suelo. Con la palanca asistida, empujas hacia donde quieres ir.</li><li>La tripulación automática también mira: si hay peligro, toma el mando y esquiva.</li></ul>
<h2>El reloj de verdad</h2><p>Junto al combustible sale el tiempo que queda a ese empuje. Seguir buscando cuesta unos cuatro kilos por segundo.</p><p data-go="c7">El cráter West</p>`],
posarse: ['Cuándo está posada', 'Contacto, apagado y P68.', `
<p>El ordenador no detecta el suelo. Tres de las patas llevaban varillas de 1,7 metros; al tocar, se encendía la luz CONTACT, y el piloto apagaba el motor a mano.</p>
<h2>Lo que aguanta el tren</h2><table><tr><th>Al tocar</th><th>Límite en este simulador</th></tr><tr><td>Velocidad de caída</td><td>3 m/s</td></tr><tr><td>Velocidad de lado</td><td>1,2 m/s</td></tr><tr><td>Inclinación</td><td>12°</td></tr><tr><td>Cuesta del suelo</td><td>10°</td></tr><tr><td>Roca bajo la nave</td><td>55 cm</td></tr></table>
<p>Los dos primeros son los de diseño del tren, 10 y 4 pies por segundo.</p>
<h2>Qué hace P68</h2><p>Con el motor parado, la tripulación llama a P68. El programa:</p>
<ul><li>marca <a data-v="SURFFLAG">SURFFLAG</a>: estamos en la superficie;</li><li>borra <a data-v="LETABORT">LETABORT</a>: los botones de aborto dejan de funcionar;</li><li>avisa al piloto automático de que lo siguiente será la etapa de subida;</li><li>guarda dónde está y lo enseña con N43: latitud, longitud y altura.</li></ul>
<p data-exp="golpe"></p><p data-go="t3">Practicar la toma de tierra</p>`],
aborto: ['Abortar el alunizaje', 'Dos botones, dos programas y una condición previa.', `
<p>ABORT vuelve a órbita con el motor de descenso y toda la nave. ABORT STAGE suelta la mitad de abajo y sube con el otro motor. El ordenador responde con P70 y P71.</p>
<h2>La condición para que funcionen</h2>
<p>Cuatro veces por segundo, una rutina hace estas preguntas en orden:</p>
<ol><li>¿Está encendida <a data-v="LETABORT">LETABORT</a>? Si no, no mira los botones. Se enciende en el momento de la ignición y se apaga al posarse, al entrar en P71 o al terminar la subida.</li><li>¿Estamos ya en P71? Entonces no hay nada más que abortar.</li><li>¿Está pulsado ABORT STAGE? A P71.</li><li>¿Estamos ya en P70? Entonces, nada.</li><li>¿Está pulsado ABORT? A P70.</li></ol>
<h2>A dónde va</h2>
<p>Los dos buscan una órbita baja: 18,3 km sobre el lugar de alunizaje, subiendo a 5,9 m/s. La velocidad horizontal depende de cuánto has bajado. Cuanto más tarde abortas, más se ha adelantado el Columbia, y hace falta una órbita distinta para alcanzarlo. Nunca pide menos de 1.681 m/s.</p>
<div data-vars="ABTCOF,VMIN,ABTRDOT,YLIM"></div>
<h2>El botón del Apolo 14</h2>
<p>En el Apolo 14, una gota de soldadura suelta hacía creer al ordenador que ABORT estaba pulsado. En cuanto encendiera el motor, habría abortado solo. Don Eyles, del MIT, encontró la salida en la lista de arriba: si el registro de programa <a data-v="MODREG">MODREG</a> dice 71, la rutina deja de mirar los botones. La tripulación escribió ese 71 a mano y pudo alunizar.</p>
<p data-exp="aborto"></p><p data-go="pdi">Volar y abortar: botones en Datos</p>`],
encuentro: ['Buscar al módulo de mando', 'Después de abortar o despegar: memoria, radar y cinco encendidos.', `
<p>El módulo de mando no se busca a ciegas. El ordenador del módulo lunar llevaba grabadas dos órbitas, la suya y la del compañero, y las adelantaba en el tiempo con las leyes de la gravedad. Siempre tenía una idea de dónde estaba.</p>
<h2>1. Llegar a la órbita que conviene</h2>
<p>P70 y P71 ya cuentan con el encuentro. Si abortas pronto, el Columbia va por detrás: el ordenador te sube hasta unos 220 km, vas más despacio y él te alcanza. Si abortas tarde, ya te ha adelantado: te deja en una órbita baja, más rápida, para que lo alcances tú.</p>
<h2>2. P20: mirar y corregir</h2>
<ol><li>P20 calcula hacia dónde debería estar el Columbia y pide girar la nave con V50 N18.</li><li>Mueve la antena del radar de encuentro hasta esa dirección.</li><li>El Columbia lleva un transpondedor que contesta. Cuando el haz da con él, la antena lo sigue sola. Su alcance es de unos 740 km, y la Luna no puede estar en medio.</li><li>Si no contesta, salta la alarma 503. Con PRO, la antena lo busca en espiral.</li><li>Cada minuto, más o menos, el ordenador compara distancia, velocidad y dos ángulos con lo que esperaba, y corrige la posición del Eagle. Si la diferencia es grande pregunta antes, con V06 N49.</li></ol>
<h2>Cómo sabían que había enganchado</h2><p>En el panel del radar había una luz, NO TRACK, que estaba encendida mientras buscaba y se apagaba al enganchar, unos doce segundos después del primer eco. Al lado, una aguja daba la intensidad de la señal. Hacía falta: la antena tiene lóbulos laterales, y si enganchaba uno apuntaba mal. Por eso P20 pregunta con V50 N72 si es el haz principal. La luz TRACKER del DSKY es otra cosa: avisa de que el radar falla, y sigue apagada aunque no haya enganche.</p><p>El mando del radar tenía tres posiciones. En LGC lo mueve el ordenador. En SLEW, el astronauta. En AUTO TRACK sigue el eco sin ayuda de nadie, y así se usaba en el frenado. El simulador tiene la primera y la última.</p>
<h2>Las correcciones</h2><p>Las correcciones están prohibidas hasta que la tripulación teclea V80. Tras una subida, el error ronda los tres kilómetros; con unas pocas medidas baja a unos cientos de metros.</p>
<h2>3. Los encendidos</h2>
<ol><li>CSI, con P32: redondea la órbita.</li><li>CDH, con P33: deja la nave volando siempre a la misma altura por debajo del Columbia, unos 28 km. Al ir más baja, le gana terreno poco a poco.</li><li>TPI, con P34: cuando el Columbia aparece a 26,6° sobre el horizonte, se acelera hacia él. Ese ángulo no es casual: el empuje va casi en la línea de visión, y se podía hacer a ojo si fallaba todo.</li><li>Dos correcciones pequeñas, con P35.</li><li>El frenado, a mano: 9 metros por segundo a 900 metros, 6 a 450 y 3 a 180.</li></ol>
<p>El impulso lo daban los propulsores pequeños, con P41 en pantalla: el comandante empuja la palanca hasta que los tres números de N85 llegan a cero.</p>
<h2>Qué ponía Houston</h2>
<p>Las horas del primer encendido y de TPI. Si el módulo lunar había quedado por delante, también un encendido previo, el de fase, que se teclea en P30. Todo lo demás salía del ordenador.</p>
<h2>El caso del Apolo 16</h2>
<p>Después del susto del Apolo 14 se añadió una celda, CHANBKUP, para que el ordenador no hiciera caso a los botones de aborto. En la memoria del Apolo 16 que usa el simulador está activada: hay que pedir P70 o P71 por teclado. La tripulación automática lo hace por ti.</p>
<h2>Qué se simplifica aquí</h2>
<p>Las esperas largas se adelantan: las dos naves recorren su órbita, el reloj del ordenador salta y el programa no corre mientras tanto. Las horas de Houston las calcula el simulador. La Luna tiene gravedad uniforme, sin las concentraciones de masa que desviaban las órbitas reales. Si el ordenador principal ha muerto, es el Columbia quien tendría que ir a buscarte, y esa parte no se simula.</p>
<p data-go="ascent">Despegar y buscar al Columbia</p>`],
abortosaturn: ['Abortar el lanzamiento', 'La torre de escape, el motor de servicio y la caída libre.', `
<p>El ordenador de la nave no decidía estos abortos. Lo hacía el sistema de detección de emergencias del cohete en los primeros dos minutos, o el comandante girando una palanca.</p>
<h2>El aborto automático</h2><p>Saltaba si se paraban dos motores de la primera etapa, si el cohete giraba demasiado rápido (4° por segundo en cabeceo o guiñada, 20 en alabeo) o si se cortaban los cables que lo unían con la nave. A los dos minutos la tripulación lo desconectaba.</p>
<h2>Cuatro formas de volver</h2>
<table><tr><th>Modo</th><th>Cuándo</th><th>Cómo</th></tr><tr><td>1</td><td>Hasta soltar la torre, a los 3 min 17 s</td><td>La torre de escape arranca la cápsula.</td></tr><tr><td>2</td><td>Después</td><td>Separarse, girar y caer al Atlántico.</td></tr><tr><td>3</td><td>Casi en órbita</td><td>Frenar con el motor principal para no caer en África.</td></tr><tr><td>4</td><td>Con velocidad suficiente</td><td>Terminar de subir con el motor principal y esperar en órbita.</td></tr></table>
<p>Este simulador vuela los modos 1 y 2.</p><p data-go="xlaunch">Dos motores menos al despegar</p>`],
ags: ['El plan B: el AGS', 'Otro ordenador, otro programa y una sola tarea.', `
<p>Si el ordenador principal moría durante la bajada, el módulo lunar llevaba otro, el AGS. No sabía alunizar. Solo sabía volver a órbita y acercarse al Columbia.</p>
<p>No hay tablero de verbos y nombres. Se escribe la dirección de memoria y se lee o se cambia. Eso significa que en el AGS puedes modificar los datos en vuelo, igual que ellos: la 231 es el radio de la Luna en el lugar de alunizaje, y la 232, la altura a la que apagar el motor.</p>
<h2>Las condiciones</h2><ul><li>Se ha alineado con la plataforma del ordenador principal antes de bajar.</li><li>El interruptor GUID CONT está en AGS.</li><li>Se ha pulsado ABORT o ABORT STAGE: sin eso no enciende el motor.</li></ul><p data-go="m8">Volver sin ordenador principal</p>`],
motor: ['Encender un motor y saber si empuja', 'La misma rutina sirve para todos los encendidos.', `
<p>Los programadores la llamaron BURN, BABY, BURN. Hace la cuenta atrás, asienta el combustible, pide permiso con V99 y vigila que el motor responda.</p>
<h2>La vigilancia</h2>
<p>Cada dos segundos compara lo que han sumado los acelerómetros, <a data-v="ABDELV">ABDELV</a>, con un mínimo, <a data-v="DVTHRUSH">DVTHRUSH</a>.</p>
<table><tr><th>Motor</th><th>Mínimo en dos segundos</th></tr><tr><td>Descenso, a poco gas</td><td>36 cm/s</td></tr><tr><td>Subida</td><td>308 cm/s</td></tr></table>
<p>Si se queda corto varias veces seguidas, deja de dirigir la nave y parpadea V97: «no noto el motor». El piloto elige: PRO si ve que sí empuja, ENTR para apagar y volver a intentarlo.</p>
<div data-vars="TIG,DVTHRUSH,ABDELV,DVCNTR,DVTHRESH"></div><p data-go="xsps">El motor no enciende tras la Luna</p>`],
subida: ['Despegar de la Luna', 'P12: arriba, inclinarse y cortar a una velocidad.', `
<ol><li>Sube recto hasta que va a 12 m/s.</li><li>Se inclina y empieza a ganar velocidad horizontal.</li><li>Cada dos segundos calcula cuánto falta para el corte.</li><li>Apaga el motor al llegar a 1.679 m/s de lado y 5,9 m/s hacia arriba, a 18,3 km.</li></ol>
<p>Esas cifras están en la memoria fija, así que son iguales en todos los vuelos con Luminary 099. La tripulación podía cambiarlas en la pantalla de N76 antes de despegar.</p>
<div data-vars="TGO,RDOTD,ZDOTD,RCO"></div><p>No había motor de reserva. Si fallaba la vigilancia de empuje, quedaba encenderlo a mano.</p><p data-go="ascent">Despegar de la Luna</p>`],
final: ['El final del módulo lunar', 'Qué fue de cada uno, y el programa que los estrelló.', `
<p>De vuelta en la nave de mando, el módulo lunar ya no servía para nada: sin escudo térmico no podía volver a la Tierra. La tripulación pasaba las rocas, cerraba la escotilla y lo soltaba.</p>
<table><tr><th>Vuelo</th><th>Qué pasó con la etapa de subida</th></tr><tr><td>9, Spider</td><td>Se quemó en la atmósfera de la Tierra, años después.</td></tr><tr><td>10, Snoopy</td><td>Mandada a dar vueltas al Sol.</td></tr><tr><td>11, Eagle</td><td>Abandonada en órbita lunar. No se sabe dónde ni cuándo cayó.</td></tr><tr><td>12, Intrepid</td><td>Estrellada a unos 72 km de los instrumentos. El sismómetro tembló casi una hora.</td></tr><tr><td>13, Aquarius</td><td>Hizo de bote salvavidas y se quemó sobre el Pacífico.</td></tr><tr><td>14, Antares</td><td>Estrellada a unos 67 km.</td></tr><tr><td>15, Falcon</td><td>Estrellada a 93 km, a 1.700 m/s.</td></tr><tr><td>16, Orion</td><td>Perdió el control al soltarla y no se pudo apuntar. Cayó sola, cerca de un año después.</td></tr><tr><td>17, Challenger</td><td>Estrellada cerca del lugar de alunizaje.</td></tr></table>
<h2>Por qué estrellarlo</h2><p>Los sismómetros que dejaban en la superficie necesitaban un golpe conocido: masa, velocidad, hora y lugar. Con eso se sabe por dónde viajan las ondas, y qué hay dentro de la Luna.</p>
<h2>P99, un programa que no estaba a bordo</h2><p>El ordenador no traía ninguno para esto. En el Apolo 14 y el 15, Houston lo escribió por radio en la memoria borrable, palabra a palabra, encima de datos que ya no harían falta: los del radar de aterrizaje y los del telescopio. Son unas cuarenta palabras. Casi todo el trabajo lo hacen P40 y P42, que ya estaban; P99 solo los engaña para que empujen con cuatro propulsores pequeños en vez de con el motor.</p>
<ol><li>P30 recibe la hora y el impulso: 200 pies por segundo hacia atrás.</li><li>V96 deja el ordenador en reposo, sin cálculos de fondo.</li><li>Cinco cargas con V71 y V72. Llegan por P27.</li><li>V05 N26 comprueba la dirección, y V30 arranca P99.</li><li>V50 N18: la nave gira. En N40, la cuenta atrás.</li><li>Unos 83 segundos de empuje, corte automático y veintitantos minutos de caída.</li></ol>
<p>El listado que usa el simulador es el del Apolo 15, copiado del memorando «Luminary Memo 211» del MIT, de 1971. Funciona sin tocar nada en el Luminary 210 que voló.</p>
<p>La órbita de partida está ajustada para caer a la distancia real. La inclinación sale algo mayor que la de entonces, 4° en vez de 3,2.</p><p data-go="a15deorbit">El final del Falcon</p>`],
houston: ['Qué podía mandar Houston', 'Datos, correcciones y programas enteros, por radio.', `
<p>Desde la Tierra se podía teclear en el ordenador de la nave. Cada pulsación viajaba como una palabra de radio, repetida tres veces para detectar errores, y entraba por el mismo sitio que el teclado. La tripulación tenía que dar permiso con un interruptor.</p>
<h2>Lo de todos los días: P27</h2>
<table><tr><th>Verbo</th><th>Para qué</th></tr><tr><td>V70</td><td>Corregir la hora del despegue.</td></tr><tr><td>V71</td><td>Escribir una lista de datos seguidos: dónde está la nave, dónde está la otra, hacia dónde se alinea la plataforma, cuándo encender.</td></tr><tr><td>V72</td><td>Cambiar palabras sueltas, en cualquier dirección de la memoria borrable.</td></tr><tr><td>V73</td><td>Adelantar o atrasar el reloj.</td></tr></table>
<p>Con V72 se podía cambiar casi todo. Y de ahí salió una idea: si se pueden escribir palabras, se puede escribir un programa.</p>
<h2>Programas de memoria borrable</h2>
<p>Se llamaban EMP. La memoria fija iba cosida con hilo de cobre y no se podía tocar, pero en la borrable siempre quedaba algún hueco. El MIT preparó y probó una colección para averías que nadie quería ver. En la última edición del manual, de 1972, el módulo lunar tenía estos:</p>
<table><tr><th>EMP</th><th>Qué hacía</th></tr>
<tr><td>99</td><td>Frenar con los propulsores pequeños, sin nadie a bordo. Con él se estrelló el Falcon.</td></tr>
<tr><td>100</td><td>Si se rompe una tecla del DSKY, otro interruptor de la cabina hace de tecla.</td></tr>
<tr><td>101</td><td>Mantener la nave derecha moviendo solo la tobera del motor grande.</td></tr>
<tr><td>102</td><td>Provocar un rearranque a propósito.</td></tr>
<tr><td>103</td><td>Alunizar aunque fallen los lectores de ángulos de la plataforma, con el AGS pilotando.</td></tr>
<tr><td>106</td><td>Usar el telescopio de alineación en una posición distinta.</td></tr>
<tr><td>108</td><td>Sujetar un contador de ángulos que se ha vuelto loco.</td></tr></table>
<p>La nave de mando tenía más de veinte. Por ejemplo: seguir lugares de la Luna con la óptica averiada (500), volver a orientarse sin la plataforma (503), meter a mano la distancia si falla la radio (515) o encender la alarma si un propulsor se queda abierto (523).</p>
<p>De la mayoría no consta que hicieran falta. P99 sí se usó, en los Apolos 14 y 15.</p>
<h2>Los que corren aquí</h2>
<p>Los listados son públicos, así que se pueden probar. En este simulador funcionan tres, con los octales del manual y sobre el Luminary 210 original: el 99, el 100 y el 102. Este último lo puedes teclear tú en cualquier misión del Apolo 15 al 17 con el módulo lunar: <kbd>V25 N26 ENTR</kbd>, <kbd>1 ENTR</kbd>, <kbd>2040 ENTR</kbd>, <kbd>16000 ENTR</kbd> y <kbd>V31 ENTR</kbd>. Salta la alarma 31211 y el ordenador sigue como si nada.</p>
<p data-go="t6">La tecla rota</p><p data-go="a15deorbit">El final del Falcon</p>
<h2>Y uno dictado de palabra</h2><p>En el Apolo 14, un botón de aborto averiado amenazaba con cancelar el alunizaje. Se arregló en unas dos horas con unas pocas pulsaciones, leídas por radio a la tripulación. Está contado en <a href="#wiki/aborto">Abortar el alunizaje</a>.</p>
<p class="note">Fuentes: R-567 (módulo lunar) y R-577 (nave de mando), sección 7, MIT, 1972.</p>`],
experimentos: ['Los experimentos que dejaron allí', 'Una central nuclear, sismómetros y un espejo que sigue en uso.', `
<p>El Apolo 11 llevó dos aparatos, con paneles solares, que duraron 71 días. Desde el 12, cada misión montó una estación completa, el ALSEP: un generador de plutonio de unos 70 vatios, una caja central con antena y varios instrumentos unidos por cables. Se ponía a entre 90 y 185 metros de la nave, para que el despegue no la dañara.</p>
<h2>Quién llevó qué</h2>
<table class="mat"><tr><th>Instrumento</th><th>11</th><th>12</th><th>14</th><th>15</th><th>16</th><th>17</th></tr><tr><td><strong>Sismómetro</strong><br>temblores e impactos</td><td>●</td><td>●</td><td>●</td><td>●</td><td>●</td><td></td></tr><tr><td><strong>Sismología activa</strong><br>golpes y granadas para ver bajo el suelo</td><td></td><td></td><td>●</td><td></td><td>●</td><td></td></tr><tr><td><strong>Perfil sísmico</strong><br>ocho cargas explosivas</td><td></td><td></td><td></td><td></td><td></td><td>●</td></tr><tr><td><strong>Reflector láser</strong><br>la distancia a la Tierra</td><td>●</td><td></td><td>●</td><td>●</td><td></td><td></td></tr><tr><td><strong>Magnetómetro</strong><br>el campo magnético</td><td></td><td>●</td><td></td><td>●</td><td>●</td><td></td></tr><tr><td><strong>Sondas de calor</strong><br>el calor que sale de dentro</td><td></td><td></td><td></td><td>●</td><td>●</td><td>●</td></tr><tr><td><strong>Lámina de aluminio</strong><br>partículas del Sol, traídas a casa</td><td>●</td><td>●</td><td>●</td><td>●</td><td>●</td><td></td></tr><tr><td><strong>Viento solar</strong><br>velocidad y dirección de esas partículas</td><td></td><td>●</td><td></td><td>●</td><td></td><td></td></tr><tr><td><strong>Iones y presión</strong><br>la atmósfera, casi nada</td><td></td><td>●</td><td>●</td><td>●</td><td></td><td></td></tr><tr><td><strong>Partículas cargadas</strong><br>electrones e iones</td><td></td><td></td><td>●</td><td></td><td></td><td></td></tr><tr><td><strong>Espectrómetro de masas</strong><br>de qué gases está hecha</td><td></td><td></td><td></td><td></td><td></td><td>●</td></tr><tr><td><strong>Gravímetro</strong><br>mareas y ondas gravitatorias</td><td></td><td></td><td></td><td></td><td></td><td>●</td></tr><tr><td><strong>Micrometeoritos</strong><br>motas de polvo a gran velocidad</td><td></td><td></td><td></td><td></td><td></td><td>●</td></tr></table>
<h2>Lo que salió mal</h2><ul><li><strong>Apolo 12.</strong> El plutonio no salía de su funda. Lo sacaron a martillazos.</li><li><strong>Apolo 14.</strong> El mortero no se llegó a disparar.</li><li><strong>Apolo 15.</strong> El taladro se atascó y una de las dos sondas quedó a medias.</li><li><strong>Apolo 16.</strong> Young enganchó con el pie el cable de las sondas de calor y lo arrancó. No llegó ni un dato.</li><li><strong>Apolo 17.</strong> El gravímetro no pudo equilibrarse, por un error de cálculo.</li></ul>
<h2>Lo que enseñaron</h2><ul><li>Hay temblores de verdad, algunos a 800 km de profundidad.</li><li>Un golpe fuerte la hace vibrar casi una hora. Está seca y agrietada, y nada apaga las ondas.</li><li>Pierde entre 16 y 21 milivatios de calor por metro cuadrado. La Tierra, unos 87.</li><li>No tiene campo magnético global, pero algunas rocas guardan restos de uno antiguo.</li><li>Se aleja casi cuatro centímetros al año. Eso lo dicen los reflectores, que no necesitan corriente y se siguen usando.</li></ul>
<h2>El final</h2><p>Las estaciones se diseñaron para un año, y la última para dos. Aguantaron mucho más. Las apagaron desde la Tierra el 30 de septiembre de 1977 porque mantenerlas costaba unos dos millones de dólares al año. Habían recibido más de 153.000 órdenes.</p>
<p>En el simulador puedes montar la de cada vuelo: después de alunizar, sal a la superficie y pulsa «Caminar». Con el sismómetro puesto, la traza se mueve con tus pasos. Las distancias están acortadas y los aparatos, simplificados.</p><p data-go="m10">La estación científica</p><p data-go="m4">Los del Apolo 11</p>
<p class="note">Fuentes: SP-4012 y SP-4029 (NASA) y «ALSEP», de Hamish Lindsay, en el Apollo Lunar Surface Journal.</p>`],
reentrada: ['Volver a la Tierra', 'La cápsula no solo cae: se dirige girando.', `
<p>El Columbia llega a 11 km/s. No puede frenar más ni menos, pero sí girar sobre sí mismo. Con la fuerza hacia arriba llega más lejos; hacia abajo, más cerca; de lado, tuerce.</p>
<h2>Las fases y sus condiciones</h2>
<table><tr><th>Programa</th><th>Empieza cuando…</th></tr><tr><td>P61 y P62</td><td>La tripulación los llama, para comprobar el blanco y soltar el módulo de servicio.</td></tr><tr><td>P63</td><td>La cápsula ya está orientada con el escudo por delante.</td></tr><tr><td>P64</td><td>El frenado pasa de 0,05 g: ha empezado la atmósfera.</td></tr><tr><td>P65</td><td>Va a pasarse de largo o hay que rebotar un poco para llegar.</td></tr><tr><td>P66</td><td>El rebote la saca del aire denso y no hay de qué agarrarse.</td></tr><tr><td>P67</td><td>Último tramo: compara cada segundo con una bajada de referencia grabada en la memoria.</td></tr></table>
<p>P67 deja de corregir a 305 m/s (<a data-v="VQUIT">VQUIT</a>). De ahí al agua, manda el viento.</p>
<h2>El límite de 8 g</h2><p>Otra parte del programa vigila el frenado. Si la orden de P67 fuera a pasar de 8 g, la cambia por fuerza hacia arriba.</p>
<div data-vars="LAD,VQUIT,ROLLC,D,LATANG,THETAH,EMSALT"></div><p data-exp="plomo"></p><p data-go="entry">Volver a la Tierra</p>`],
numeros: ['Cómo se escribe un número', 'Quince bits, sin coma y sin unidades.', `
<p>Una palabra del ordenador tiene 15 bits: uno para el signo y 14 para la cifra. Eso da para contar hasta 16.383. No hay coma decimal: cada programador decidía qué valía el 1 y lo apuntaba en un comentario.</p>
<h2>Un ejemplo real</h2><p><a data-v="TENDBRAK">TENDBRAK</a> guarda 01407 en octal, que es 775. Cada unidad vale 8 centésimas de segundo. 775 × 0,08 = 62 segundos.</p>
<h2>Las escalas</h2><p>En los comentarios verás «B-24» o «2(24)». Quiere decir que la cifra está dividida por 2 elevado a 24. Dentro, el ordenador trabaja en metros, kilogramos y centésimas de segundo. Los pies y las millas solo existen en la pantalla.</p>
<h2>Doble precisión</h2><p>Con 14 bits no se puede apuntar a un lugar de la Luna. Para eso se usan dos palabras seguidas, 28 bits. Un lugar en el espacio son tres números dobles: seis palabras.</p>
<h2>Negativos</h2><p>Para cambiar el signo se invierten todos los bits. Es rápido, pero deja dos ceros, +0 y −0. Muchos trucos del programa se apoyan en eso.</p>
<h2>Las siglas de los comentarios</h2><table><tr><th>Sigla</th><th>Qué significa</th></tr><tr><td>B(1), B(2)</td><td>Una o dos palabras, para el lenguaje básico</td></tr><tr><td>I(6)</td><td>Seis palabras, para el lenguaje interpretado</td></tr><tr><td>PL</td><td>Se carga en tierra, antes del vuelo</td></tr><tr><td>PRM</td><td>Tiene que conservarse</td></tr><tr><td>TMP</td><td>Solo se usa un momento</td></tr><tr><td>DSP</td><td>Se enseña en la pantalla</td></tr></table>`],
memoria: ['Dos memorias', 'Una se cose a mano y la otra se comparte.', `
<h2>La fija: 36.864 palabras</h2><p>El programa. Cables que pasan por dentro o por fuera de anillos magnéticos, cosidos a mano en la fábrica de Raytheon. Cambiar una cifra costaba semanas, así que no se tocaba.</p>
<h2>La borrable: 2.048 palabras</h2><p>Todo lo que cambia: dónde está la nave, qué hay en la pantalla, qué falta por hacer. Cuatro kilobytes. No cabía todo, así que muchas variables comparten sitio. Si buscas en la lista verás varias con la misma dirección: nunca se usan a la vez, y comprobarlo era trabajo de personas.</p>
<h2>Los datos cargados en tierra</h2><p>Lo que cambiaba de un vuelo a otro, como el lugar de alunizaje, no iba cosido. Se escribía en la memoria borrable en Cabo Kennedy. Es lo que el laboratorio de esta aplicación te deja cambiar con más facilidad.</p>
<h2>Bancos</h2><p>Una instrucción solo tiene sitio para una dirección de 12 bits, y no llega a todo. La memoria se divide en bancos y unos registros dicen cuál está a la vista.</p>`],
executive: ['Hacer varias cosas a la vez', 'Trabajos con prioridad y tareas con hora.', `
<p>Hay un solo procesador, y 40.000 sumas por segundo para volar, navegar, pintar la pantalla y hablar con Houston. Se reparte así:</p>
<h2>Trabajos: el Executive</h2><p>Cada trabajo tiene una prioridad. Cada poco, el que está corriendo mira si espera otro más importante y le cede el sitio. Para existir necesita un hueco de 12 palabras, un «core set». Luminary tiene ocho; Comanche, siete. Los que hacen cálculos con vectores piden además un «área VAC», y solo hay cinco.</p>
<h2>Tareas: la Waitlist</h2><p>Cosas muy cortas que deben ocurrir a su hora, a la centésima de segundo. Caben nueve.</p>
<h2>Cuando no cabe más</h2><table><tr><th>Alarma</th><th>Condición</th></tr><tr><td>1201</td><td>Un trabajo pide un área VAC y las cinco están ocupadas.</td></tr><tr><td>1202</td><td>Un trabajo pide un core set y no queda ninguno.</td></tr><tr><td>1203</td><td>Una tarea más y no hay sitio en la lista.</td></tr></table>
<p>En el Apolo 11, el radar de encuentro robaba un 15 % del tiempo. El guiado no acababa en sus dos segundos, se pedía otra vez, y los trabajos a medias se amontonaban.</p>
<div data-vars="NEWJOB,PRIORITY,VAC1USE,LST1,LST2,FAILREG"></div><p data-go="alarm">Volar con las alarmas</p>`],
reinicio: ['Rearrancar sin perder la nave', 'Por qué la 1202 no abortó la misión.', `
<p>Un rearranque borra todo lo que se estaba haciendo. En casi cualquier ordenador eso sería el final. En este, dura menos de un parpadeo.</p>
<h2>Las fases</h2><p>El trabajo importante se divide en seis grupos. Cada uno apunta por dónde va cada vez que termina un paso. Después de un rearranque, el programa lee esas notas y retoma cada grupo en su último paso. Lo que no apunta nada, desaparece, y con ello la sobrecarga.</p><div data-vars="PHASE1,PHASE2,PHASE3,PHASE4,PHASE5,PHASE6,REDOCTR"></div>
<h2>Dos respuestas a un error</h2><table><tr><th>Rutina</th><th>Qué hace</th><th>Quién la usa</th></tr><tr><td>BAILOUT</td><td>Rearranca y sigue con el mismo programa.</td><td>1201, 1202, 1203</td></tr><tr><td>POODOO</td><td>Abandona el programa y vuelve a P00.</td><td>Errores sin arreglo, como la raíz de un número negativo</td></tr></table>
<h2>Un hueco en la red</h2><p>Entre el encendido y el pleno gas hay 26 segundos sin protección. Si cortas la corriente justo ahí, el Luminary 099 rearranca, pero al retomar esa tarea la da por hecha: el motor se queda al 10 %. El listado lo explica en una línea, <code>ZOOM = P40ZOOMA</code>. Se arregla subiendo los gases a mano.</p><p>Quien escribió BAILOUT detrás de la 1202 salvó el alunizaje. Puedes cambiar esa palabra y verlo.</p><p data-exp="poodoo"></p><p data-go="xreset">Cortes de corriente</p>`],
dsky: ['Hablar con el ordenador', 'Un verbo, un nombre y a veces un programa.', `
<p>El verbo dice qué hacer y el nombre, con qué. V16 N68 es «enseña sin parar» y «los datos del aterrizaje». V37 cambia de programa.</p>
<ul><li>Si verbo y nombre parpadean, espera respuesta: PRO para aceptar, V34 ENTR para dejarlo.</li><li>El número de la derecha arriba es el programa en marcha.</li><li>Si pone los verbos del 50 al 59, es al revés: te pide que hagas tú algo.</li></ul>
<p>Los nombres no llevan coma ni unidades. En esta aplicación aparecen traducidos debajo.</p><div data-ref="verbs"></div><div data-ref="nouns"></div><div data-ref="programs"></div><div data-ref="alarms"></div>`],
banderas: ['Banderas: los síes y los noes', 'Doscientos interruptores que solo ve el programa.', `
<p>Muchas condiciones son una pregunta de sí o no: ¿estamos en la superficie?, ¿puede abortar?, ¿hay radar? Cada una es un bit, y se guardan de quince en quince en las palabras <a data-v="FLAGWRD0">FLAGWRD0</a> y siguientes.</p>
<p>Las tienes todas en «Variables», con lo que significa que esté encendida o apagada. Mira estas:</p><div data-vars="LETABORT,SURFFLAG,AVEGFLAG,REFSMFLG,STEERSW,IDLEFLAG,MUNFLAG"></div>`],
plataforma: ['Saber hacia dónde mira', 'La plataforma inercial y el bloqueo de los cardanes.', `
<p>En el centro de la nave hay una pieza que no gira aunque gire todo lo demás. Tres giróscopos la mantienen quieta respecto a las estrellas, y tres acelerómetros montados en ella notan cada empujón. Con eso el ordenador sabe cómo está orientada la nave y cuánto ha cambiado su velocidad.</p>
<h2>El límite</h2><p>La sujetan tres aros. Si el de en medio se inclina demasiado, dos ejes se alinean y la plataforma se pierde.</p>
<table><tr><th>Aro central</th><th>Qué hace el software</th></tr><tr><td>Más de 70°</td><td>Enciende la luz GIMBAL LOCK.</td></tr><tr><td>Más de 85°</td><td>Suelta la plataforma, la bloquea respecto a la nave y enciende NO ATT. Hay que volver a alinear con las estrellas.</td></tr></table>
<h2>La orientación de referencia</h2><p>Es una tabla de nueve números, <a data-v="REFSMMAT">REFSMMAT</a>. Sin ella el ordenador no sabe qué es arriba: alarma 220.</p><div data-vars="REFSMMAT,CDUX,CDUY,CDUZ,REFSMFLG"></div><p data-go="stars">Alinear con las estrellas</p>`],
piloto: ['El piloto automático', 'Diez veces por segundo decide qué propulsores disparar.', `
<p>El módulo lunar cambia de peso y de equilibrio sin parar. El piloto automático lo tiene en cuenta: calcula cuánto gira la nave con cada propulsor y dispara el tiempo justo.</p>
<h2>Cuándo dispara</h2><p>No corrige cada desvío. Tolera un margen, la banda muerta, para no gastar combustible: 0,3° en vuelo fino, 1° en la bajada y 5° en espera. Al posarse, P68 pone la de 5.</p>
<h2>Cuándo se queja</h2><p>Si cuando le toca empezar aún no ha terminado el ciclo anterior, alarma 2000.</p><div data-vars="DAPBOOLS,DB,LEMMASS,CSMMASS,MASS,CDUXD,CDUYD,CDUZD"></div>`],
saturn: ['El ordenador del Saturn V', 'Siete relojes y un guiado que se corrige solo.', `
<p>El cohete tenía su propio ordenador, el LVDC, fabricado por IBM. Su secuencia no cuenta desde el despegue, sino desde varios sucesos. Si un motor falla y una etapa dura más, todo lo que viene detrás se retrasa con ella.</p>
<table><tr><th>Reloj</th><th>Arranca con…</th></tr><tr><td>1</td><td>el despegue</td></tr><tr><td>2</td><td>el apagado del motor central de la primera etapa</td></tr><tr><td>3</td><td>el apagado de los otros cuatro</td></tr><tr><td>4</td><td>el apagado de la segunda etapa</td></tr><tr><td>5</td><td>el primer apagado de la tercera, ya en órbita</td></tr><tr><td>6</td><td>los preparativos para ir a la Luna</td></tr><tr><td>7</td><td>el segundo apagado</td></tr></table>
<h2>El guiado</h2><p>La primera etapa sigue una inclinación grabada, sin corregir. Soltada la torre de escape, el LVDC calcula sin parar el camino que menos combustible gasta hasta una altura y una velocidad fijadas, y apaga la tercera etapa al alcanzar esa velocidad.</p>
<h2>Por qué el anillo tarda en soltarse</h2><p>Entre la primera etapa y la segunda hay un anillo de unos cinco metros de alto. La primera etapa se suelta a los 2 minutos y 42 segundos, pero el anillo se queda medio minuto más, y es a propósito. Rodea los cinco motores J-2 con poco más de un metro de margen. Justo después de separarse, el cohete todavía cabecea; si se soltara entonces, podría golpear una tobera. Se espera a que los motores den todo el empuje y la etapa vuele derecha. En el Apolo 11 cayó a los 3 minutos y 12 segundos, y en el simulador también.</p><p>En el Skylab, en 1973, el anillo no llegó a soltarse, y la etapa cargó con él hasta la órbita.</p>
<p>El programa original no se conserva. El de este simulador es una reconstrucción de NASSP a partir de los documentos.</p><p data-exp="corto"></p><p data-exp="largo"></p><p data-go="launch">Despegar</p>`],
};
/** Tabla de condiciones para la portada de la wiki: qué ocurre, cuándo, variable o etiqueta, artículo. */
export const CONDITIONS = [
  ['Enciende el motor', 'Llega la hora y has pulsado PRO en V99', 'TIG', 'motor'], ['Pleno gas en la bajada', '26 segundos después del encendido', 'ZOOMTIME', 'encendido'],
  ['Usa la altura del radar', 'Por debajo de 15.240 m, con V57', 'LRHMAX', 'radar'], ['Entra P64', 'Faltan 62 s para el objetivo de P63', 'TENDBRAK', 'bajada'],
  ['Entra P65', 'Faltan 12 s para el objetivo de P64', 'TENDAPPR', 'bajada'], ['Entra P66', 'ATT HOLD y un toque de «Bajar más» o «Frenar»', 'RODCOUNT', 'mando'],
  ['Los botones de aborto funcionan', 'Desde el encendido hasta que P68 los apaga', 'LETABORT', 'aborto'], ['Órbita de aborto', '18,3 km y al menos 1.681 m/s', 'VMIN', 'aborto'],
  ['«No noto el motor», V97', 'Menos de 36 cm/s en dos segundos, varias veces', 'DVTHRUSH', 'motor'], ['Luz GIMBAL LOCK', 'El aro central pasa de 70°', 'CDUZ', 'plataforma'],
  ['Alarma 1202', 'Se piden más de ocho trabajos a la vez', 'FAILREG', 'executive'], ['Empieza la reentrada guiada', 'El frenado pasa de 0,05 g', 'D', 'reentrada'],
  ['Deja de guiar la cápsula', 'Por debajo de 305 m/s', 'VQUIT', 'reentrada'], ['Corta la tercera etapa', 'Llega a 7.793 m/s', '', 'saturn'],
];
/*
 * Variables explicadas en español: [texto, unidad, escala, palabras, cuántos números]. Sin escala se enseña el octal.
 * El resto de la lista lleva el comentario original en inglés.
 */
const M = 2 ** 24, V7 = 12800, CS17 = 1310.72;
export const VARS = {
  RN: ['Dónde está la nave: tres coordenadas desde el centro de la Luna o de la Tierra.', 'm', 2 ** 29, 2, 3], VN: ['A qué velocidad va, en los mismos ejes que RN.', 'm/s', V7, 2, 3], PIPTIME: ['Hora de la última lectura de los acelerómetros. RN y VN son de ese momento.', 's', 2 ** 28 / 100, 2],
  REFSMMAT: ['Orientación de la plataforma respecto a las estrellas: una tabla de tres por tres.', '', 2, 2, 9], CDUX: ['Aro exterior de la plataforma.', '°', 180, 'a'], CDUY: ['Aro interior de la plataforma.', '°', 180, 'a'], CDUZ: ['Aro central de la plataforma. Es el que se bloquea.', '°', 180, 'a'], CDUXD: ['Ángulo exterior que quiere el piloto automático.', '°', 180, 'a'], CDUYD: ['Ángulo interior que quiere el piloto automático.', '°', 180, 'a'], CDUZD: ['Ángulo central que quiere el piloto automático.', '°', 180, 'a'],
  TIME1: ['Reloj: sube una unidad cada centésima de segundo.', 's', 163.84, 1], TIME2: ['Parte alta del reloj: sube uno cada 163,84 segundos.'], TIME3: ['Temporizador de la Waitlist. Al desbordarse, toca hacer la siguiente tarea.'], TIME4: ['Temporizador de la pantalla y de las comprobaciones periódicas.'], TIME5: ['Temporizador del piloto automático.'], TIME6: ['Temporizador fino, para apagar propulsores a su hora.'],
  MODREG: ['El programa que está en marcha, el que se ve en PROG.', '', G(1), 1], VERBREG: ['El verbo que hay en la pantalla.', '', G(1), 1], NOUNREG: ['El nombre que hay en la pantalla.', '', G(1), 1], DSPTAB: ['Lo que debe verse en cada relé de la pantalla.'], FAILREG: ['Las tres últimas alarmas. V05 N09 las enseña.'], ALMCADR: ['Desde qué parte del programa se dio la alarma.'], REDOCTR: ['Cuántas veces ha rearrancado.', '', G(1), 1],
  NEWJOB: ['Dice si espera un trabajo más urgente que el actual.'], PRIORITY: ['Prioridad del trabajo en marcha y dónde guarda sus cosas.'], VAC1USE: ['Libre u ocupada: la primera de las cinco áreas VAC.'], LST1: ['Cuánto falta para cada tarea de la Waitlist.'], LST2: ['Qué hay que ejecutar cuando llegue la hora de cada tarea.'], MPAC: ['El acumulador grande: siete palabras donde el lenguaje interpretado hace las cuentas.'], FIXLOC: ['Dónde empieza el área VAC del trabajo actual.'],
  PHASE1: ['Por dónde va el grupo 1 de tareas protegidas.'], PHASE2: ['Por dónde va el grupo 2.'], PHASE3: ['Por dónde va el grupo 3. En la bajada, las pantallas.'], PHASE4: ['Por dónde va el grupo 4.'], PHASE5: ['Por dónde va el grupo 5: la navegación cada dos segundos.'], PHASE6: ['Por dónde va el grupo 6.'],
  FLAGWRD0: ['Las quince primeras banderas.'], DAPBOOLS: ['Banderas del piloto automático: empuje para asentar, modo de deriva, acoplados o no…'], DB: ['Margen de error que tolera el piloto automático.', '°', 45, 1],
  LEMMASS: ['Masa del módulo lunar.', 'kg', 65536, 1], CSMMASS: ['Masa del módulo de mando y servicio.', 'kg', 65536, 1], MASS: ['Masa que usan las ecuaciones de guiado.', 'kg', 65536, 2],
  TIG: ['Hora del encendido.', 's', 2 ** 28 / 100, 2], TGO: ['Tiempo que falta para apagar el motor.', 's', CS17, 2], ABDELV: ['Velocidad ganada en los últimos dos segundos, según los acelerómetros.', 'cm/s', G(1), 1], DVTHRUSH: ['Lo mínimo que debe ganar en dos segundos para creer que el motor funciona.', 'cm/s', G(1), 1], DVTHRESH: ['En el Columbia, empuje mínimo para creer que el motor funciona.'], DVCNTR: ['Cuántas lecturas malas seguidas perdona antes de avisar.', '', G(1), 1],
  RLS: ['Lugar de alunizaje, en ejes que giran con la Luna.', 'm', 2 ** 27, 2, 3], TLAND: ['Hora prevista de alunizaje, contada desde el despegue.', 's', 2 ** 28 / 100, 2], LAND: ['Lugar de alunizaje ahora mismo, en los ejes de la plataforma. Se mueve con la Luna y con los toques de palanca.', 'm', M, 2, 3],
  VIGN: ['Velocidad de referencia para el encendido.', 'm/s', 102400, 2], RIGNX: ['Altura de referencia, desde el plano horizontal del lugar.', 'm', M, 2], RIGNZ: ['Distancia de referencia hasta el lugar.', 'm', M, 2], 'KIGNX/B4': ['Cuánto pesa el error de altura.'], 'KIGNY/B8': ['Cuánto pesa el desvío lateral.'], 'KIGNV/B4': ['Cuánto pesa el error de velocidad.'],
  RBRFG: ['Lugar al que apunta P63, visto desde el de alunizaje: arriba, al lado y adelante.', 'm', M, 2, 3], VBRFG: ['Velocidad con la que P63 quiere llegar.', 'm/s', 102400, 2, 3], ABRFG: ['Aceleración con la que P63 quiere llegar.', 'm/s²', 625, 2, 3], RAPFG: ['Lugar al que apunta P64: arriba, al lado y adelante.', 'm', M, 2, 3], VAPFG: ['Velocidad con la que P64 quiere llegar.', 'm/s', 102400, 2, 3], AAPFG: ['Aceleración con la que P64 quiere llegar.', 'm/s²', 625, 2, 3],
  'TTF/8': ['Tiempo que falta para el objetivo de la fase. Es negativo mientras falta.', 's', CS17, 1], WCHPHASE: ['Fase de la bajada: −1 encendido, 0 frenada, 1 aproximación, 2 vertical.', '', G(1), 1], WCHVERT: ['Qué bajada vertical toca: positivo P67, cero P66, negativo P65.'], VDGVERT: ['Velocidad de caída que el piloto ha pedido en P66.', 'm/s', V7, 2], RODCOUNT: ['Toques del interruptor de bajada aún sin atender.', '', G(1), 1], TREDES: ['Segundos que quedan para cambiar de lugar con la palanca.', 's', G(1), 1], ELINCR1: ['Toques adelante o atrás pendientes, en ángulo.'], AZINCR1: ['Toques a los lados pendientes, en ángulo.'],
  LOWCRIT: ['Por debajo de esto, el motor puede regular. Es un 57 % de empuje.'], HIGHCRIT: ['Por encima de esto, pleno gas. Es un 63 % de empuje.'], PIF: ['Cambio que se ordena al acelerador en este ciclo.', 'pulsos', G(1), 1],
  HCALC: ['Altura sobre el terreno que calcula el ordenador.', 'm', M, 2], DELTAH: ['Diferencia entre la altura del radar y la calculada.', 'm', M, 2], LRVMAX: ['Velocidad por debajo de la que usa el radar para corregir la suya.', 'm/s', V7, 1], LRALPHA: ['Orientación de la antena del radar en la posición 1.', '°', 180, 1], LRBETA1: ['La otra orientación de la antena en la posición 1.', '°', 180, 1],
  YLIM: ['Desvío lateral que un aborto está dispuesto a corregir.', 'm', M, 2], RDOTD: ['Velocidad vertical que debe tener al apagar.', 'm/s', V7, 2], ZDOTD: ['Velocidad horizontal que debe tener al apagar.', 'm/s', V7, 2], RCO: ['Distancia al centro de la Luna a la que quiere apagar.', 'm', M, 2],
  ROLLC: ['Giro que se ordena a la cápsula.', '°', 360, 2], D: ['Frenado que nota la cápsula.', 'g', 25, 2], LATANG: ['Desvío lateral hacia el blanco.'], THETAH: ['Ángulo que falta hasta el blanco, visto desde el centro de la Tierra.', '°', 360, 2], EMSALT: ['Altura a la que espera notar los primeros 0,05 g.', 'm', 2 ** 29, 2], 'LAT(SPL)': ['Latitud del amerizaje.', '°', 360, 2], 'LNG(SPL)': ['Longitud del amerizaje.', '°', 360, 2], LADPAD: ['Planeo de la cápsula, cargado en tierra. P61 lo copia en LAD.', '', 1, 1], HEADSUP: ['Cómo entra la cápsula: cabeza arriba o cabeza abajo.'],
};
/** Registros y contadores: tienen dirección propia en la máquina, no en el listado. */
export const REGS = { TIME2: 0o24, TIME1: 0o25, TIME3: 0o26, TIME4: 0o27, TIME5: 0o30, TIME6: 0o31, CDUX: 0o32, CDUY: 0o33, CDUZ: 0o34 };
function G(x) { return 16384 * x; }
/** Banderas importantes: [encendida, apagada]. */
export const FLAGS_ES = {
  LETABORT: ['Los botones de aborto funcionan.', 'El ordenador no mira los botones de aborto.'], SURFFLAG: ['La nave está posada en la Luna.', 'La nave está volando.'], AVEGFLAG: ['Los acelerómetros alimentan la navegación cada dos segundos.', 'La órbita se calcula solo con la gravedad.'], REFSMFLG: ['La orientación de la plataforma vale.', 'No hay orientación: alarma 220 si alguien la pide.'],
  STEERSW: ['Hay empuje: se puede dirigir la nave.', 'Sin empuje suficiente, no se dirige.'], IDLEFLAG: ['La vigilancia del motor está parada.', 'El ordenador vigila si el motor empuja.'], MUNFLAG: ['Navegación con las ecuaciones del entorno lunar.', 'Navegación normal.'], APSFLAG: ['Vuela la etapa de subida.', 'Vuela la nave entera.'], FLAP: ['P71 viene después de un P70.', 'Es el primer aborto.'], REDFLAG: ['La palanca puede mover el lugar de alunizaje.', 'El lugar de alunizaje no se mueve.'],
  GUESSW: ['No hay un valor inicial para la cuenta.', 'Hay un valor inicial para la cuenta.'], MOONFLAG: ['La nave está más cerca de la Luna que de la Tierra.', 'Cuenta la gravedad de la Tierra.'], RNDVZFLG: ['P20 está en marcha y usa el radar.', 'El radar de encuentro no lo usa P20.'], ASTNFLAG: ['La tripulación ha dicho PRO al encendido.', 'Aún no hay permiso para encender.'], IGNFLAG: ['Ha llegado la hora de encender.', 'Aún no es la hora.'], ENGONFLG: ['Motor encendido.', 'Motor apagado.'], LRBYPASS: ['No se usa el radar de aterrizaje.', 'Se usa el radar de aterrizaje.'], PSTHIGAT: ['Pasada la puerta alta.', 'Aún no ha llegado a la puerta alta.'],
};
