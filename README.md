# Apollo 11: simulador del ordenador de a bordo

El Apollo Guidance Computer (AGC) en el navegador, ejecutando **sin modificar** el software que voló en julio de 1969:

- **Luminary 099**, en el módulo lunar *Eagle*
- **Comanche 055**, en el módulo de mando *Columbia*

El ordenador no está imitado: es un emulador de la CPU que ejecuta la memoria de cuerda original y pilota un modelo físico de la nave. El aterrizaje, las alarmas 1202 y el despegue salen del propio programa, no de un guion.

**Web:** https://apollo-11-agc.wencescarlos.workers.dev

## La misión completa

Nueve capítulos encadenados, todos con el programa original en marcha: despegue del Saturn V (P02 y P11), inyección translunar (P47), media vuelta y acoplamiento (autopiloto digital), frenado lunar (P40), descenso (P63 a P68), despegue lunar (P12), reencuentro, regreso (P40) y reentrada (P63 a P67). Los días de viaje entre capítulos se saltan.

| Prueba | Resultado del simulador | Vuelo real |
|---|---|---|
| Órbita terrestre | 185 × 183 km, corte a los 712 s | 186 × 183 km, 699 s |
| Inyección translunar | 337 s hasta 10.828 m/s | 347 s, 10.834 m/s |
| Frenado lunar con P40 | 316 × 108 km | 314 × 111 km |
| Reentrada con P63 a P67 | 7,3 g de pico, a 6 km del objetivo | 6,6 g, a 3 km |
| Dos rayos durante la subida | El ordenador se rearranca dos veces y sigue en P11 | |

Se comprueba con `node test/voyage.js`.

## El ordenador del Saturn V

El LVDC de IBM guiaba el cohete y daba todas las órdenes a las etapas. **El programa que voló en AS-506 no se conserva**, que se sepa. Aquí corre la reconstrucción de NASSP, hecha a partir de los documentos de ecuaciones de IBM, traducida a JavaScript con `tools/port-lvdc.py` y cargada con los datos y la secuencia de órdenes de AS-506:

- guiado iterativo (IGM), guiado orbital y prueba de reencendido, que decide sola cuándo salir hacia la Luna
- bases de tiempo 0 a 7, más la 4A (segunda etapa soltada antes de tiempo) y la 6C (inyección cancelada)
- selector de órdenes, con 431 entradas, y órdenes por radio desde Houston
- piloto analógico (FCC) y detección de emergencias (EDS)

Situaciones previstas que nunca se dieron, comprobadas en las pruebas:

| Situación | Resultado |
|---|---|
| La plataforma del Saturn falla a los 90 s | La rutina original SATURN TAKEOVER de Comanche 055 gobierna el cohete, y con V46 y la palanca llega a 204 × 182 km |
| Dos motores menos en la segunda etapa, minuto 7:10 | Base de tiempo 4A: órbita de 185 × 185 km solo con la tercera etapa |
| Dos motores menos en la primera etapa | El EDS aborta solo |
| TLI INHIBIT a un minuto del encendido | Secuencia 6C, vuelta a la órbita y segunda oportunidad 1 h 29 min después |

## El relieve

`tools/make-terrain.py` escribe `public/data/luna11.bin` a `luna17.bin`: alturas y albedo con las sombras del Sol de cada fecha, en niveles de 2.000, 250 o 125 y, en Hadley y Taurus-Littrow, 16 metros. La imagen, el contacto con el suelo y el radar de aterrizaje usan el mismo terreno. Los datos son de la NASA y sus socios (LOLA, SELENE y LROC, NASA/GSFC/ASU/JAXA), tomados de [Perilune](https://github.com/AlexCMarty/Perilune) y [moon-rover](https://github.com/vanguar/moon-rover).

## El regreso del Apolo 13

`tools/make-apollo13.js` crea los tres capítulos a partir de la carga de memoria de la misión y de los datos leídos por radio.

| Capítulo | Programa | En la simulación | En 1970 |
|---|---|---|---|
| Explosión, 55:54:53 | Manche 72 | Se rearranca una vez y sujeta la nave contra el escape | Se rearrancó una vez |
| Encendido PC+2, 79:27:38 | Luminary 131, P30 y P40 | 859,7 pies/s en 266 s | 861,5 pies/s en 264 s |
| Reentrada | Manche 72, P61 a P67 | N63 marca 36.293 pies/s y cae a unos 2 km del objetivo | 36.292 pies/s en el aviso de Houston |

Son estimaciones la fuerza del escape de oxígeno, la caída de presión del tanque 1 y las inercias de las dos naves acopladas. El encendido solo cuenta la gravedad de la Luna.

## Las voces

Los cortes salen de las grabaciones de la NASA (dominio público) que recopila NASSP, con `tools/make-voices.py`: solo se cortan y se iguala el volumen. Su contenido se ha contrastado con reconocimiento de voz y con la transcripción del *Apollo Lunar Surface Journal*. `node test/voices.js` comprueba cuándo suena cada una.

Cada cifra suena cuando la nave pasa por ella: `voices-num.js` guarda en qué segundo se pronuncia, y la grabación empieza ese tiempo antes. El rótulo da la equivalencia en metros y, debajo, el valor de la nave en ese instante. Si una frase fuera a llegar tarde, se calla.

El descenso simulado va casi a la par del real: cruza 33.500 pies a los 325 s del encendido (330 en 1969) y 16.300 a los 447 s (450).

### Doblaje al español

En «Ajustes» se elige entre las grabaciones originales y su doblaje. `tools/make-dubs.py` traduce lo que se dijo de verdad, pasa las medidas a metros y calcula en qué segundo cae cada cifra, para que coincida con la nave. Son las mismas voces sintéticas de abajo, no imitaciones.

### Voces ficticias

En las misiones inventadas, con el programa modificado o cuando el vuelo se aparta de lo que ocurrió, las grabaciones originales callan y hablan voces sintéticas en castellano de España, con medidas en metros. `ui/drama.js` elige la frase mirando el estado de la nave, con peligros medidos en la propia nave (caída, inclinación, giro, deriva, motor parado), variantes de cada frase y varios papeles, y `test/drama.js` vuela esas misiones, estrella la nave de varias maneras para comprobar que dicen lo que pasa. No imitan a ninguna persona real y el rótulo siempre dice «voz ficticia». Las genera `tools/make-fiction-voices.py` con los modelos davefx (CC0), sharvard (CC BY 3.0, Aubanel, García Lecumberri y Cooke) y Kokoro (Apache 2.0).

## Los demás Apolos

`public/js/sim/flights.js` reúne los vuelos tripulados del Saturn V, del 8 al 17. Cada uno lleva su cohete (masas y datos del LVDC), su tripulación y su software, ensamblado con yaYUL y sin una palabra distinta de las versiones de referencia:

| Vuelo | Nave de mando | Módulo lunar |
|---|---|---|
| 8 | Colossus 237 | |
| 9 | Colossus 249 | (sin simular) |
| 10 | Manche 45 | (sin simular) |
| 12 | Comanche 67 | Luminary 116 |
| 13 | Manche 72 | Luminary 131 |
| 14 | Artemis 72, constantes de 1971 (Comanche 108 no se conserva) | Luminary 178 |
| 15, 16 y 17 | Artemis 72 | Luminary 210 |

Los estados de los vuelos 8, 9, 10 y 12 vienen de los escenarios de NASSP. Del 13 al 17 solo hay cargas de memoria, así que `tools/make-flights.js` arranca el ordenador en la rampa, lo alinea con P01 y P02 y vuela desde ahí. Los descensos empiezan en el lugar, la hora, el rumbo, la altura y la velocidad de cada misión (tabla siguiente), y el propio Luminary calcula el encendido. En los Apolos 12 y 13 se usa la constante de retardo del motor que se corrigió en el 14. `node test/flights.js` los vuela todos.

| Vuelo | Encendido simulado | Encendido real | Motor, simulado | Motor, real |
|---|---|---|---|---|
| 14 | 7,74 millas náuticas, 5.564 pies/s | 7,8 y 5.565,6 | 707 s | 764,6 s |
| 15 | 5,75 y 5.559 | 5,8 y 5.560,2 | 728 s | 739,2 s |
| 16 | 10,88 y 5.548 | 10,944 y 5.548,8 | 734 s | 731 s |
| 17 | 8,65 y 5.549 | 8,7 y 5.550,3 | 729 s | 725 s |

Los valores reales son de *Apollo by the Numbers* (NASA SP-4029). El Apolo 13 usa los previstos en su carga de memoria.

## Mover el punto de aterrizaje

En P64, los toques de palanca entran por el canal 31 y los atienden las rutinas originales de redesignación: medio grado de elevación o dos de acimut por toque. Funciona en Luminary 099, 116, 131, 178 y 210. La interfaz solo pinta la dirección que hay en `LAND`.

## El coche lunar

`public/js/sim/rover.js` conduce sobre el relieve medido en Hadley, Descartes y Taurus-Littrow. Velocidad, radio de giro (3,1 m) y pendientes siguen los datos publicados del LRV; el agarre, la suspensión, los baches de centímetros y la batería son aproximados. En Descartes el relieve es más basto (125 a 250 m) y los puntos de Stone Mountain y North Ray son aproximados.

## Encuentro después de un aborto o un despegue

`public/js/sim/rr.js` simula el radar de encuentro (antena con sus dos ejes, enganche, distancia y velocidad; constantes de `CONTROLLED_CONSTANTS.agc` y del modelo de NASSP) y el módulo de mando en su órbita. En los Apolos 11 y 12 esa órbita es la que lleva la memoria del ordenador; en los 13 a 17 se escribe al empezar, como haría P27. `public/js/sim/encounter.js` es la tripulación: teclea P20, P30, P32 a P35, P41 y P47, y los calcula el programa original. Las horas de CSI y TPI, y el encendido de fase cuando hace falta, las busca `plan()` en el papel de Houston.

Las esperas se saltan: se propagan las dos órbitas y se adelanta el reloj del AGC, sin ejecutar el programa. Gravedad central, sin mascones. Con el AGS al mando no hay encuentro. `node test/rendezvous.js` recorre seis casos hasta quedar parados a unos 45 m. `public/js/ui/orbit.js` dibuja el mapa y `public/js/ui/rrpanel.js`, el panel del radar. La aguja de señal usa la calibración de NASSP para la distancia; la caída al apartarse del eje es un lóbulo gaussiano de 3,5°, sin lóbulos laterales.

## Maniobras a mano

`public/js/sim/stunts.js` y `public/js/ui/acts.js`. Enlaces `#m1` a `#m9`.

| Maniobra | Qué se simula | En la prueba automática |
|---|---|---|
| Reentrada | Alabeo de la cápsula con sustentación real; la aguja es `ROLLC`, de Comanche 055 | Siguiendo la aguja, a unos 3 km; siempre hacia arriba, rebota; siempre hacia abajo, más de 20 g |
| Apolo 13, 105:18 | Las dos naves acopladas como un cuerpo, propulsores sin amortiguar y motor descentrado, con el ordenador apagado | 14 s a menos de 1° |
| Persecución | CSI, CDH, TPI, dos correcciones y frenado, con gravedad central y las dos órbitas integradas | Unos 32 m/s y 3 h 20 min (en 1969, 3 h 23 min) |
| A pie | Gravedad lunar, poca tracción y huellas | |
| Golf | Parábola en el vacío, botes en el polvo | 7,7 m/s a 45° dan 37 m, el segundo golpe de Shepard |
| SCE a AUX | Rayos a los 36,5 y 52 s y tablero simplificado | |
| Salida de la Tierra | Órbita a 110 km, objetivos de 80 y 250 mm | |

Los puntos de partida se crean con `node tools/make-acts.js`, y `node test/stunts.js` los comprueba. El tablero del Apolo 12 y la relación entre el encendido y el ángulo de entrada del Apolo 13 son simplificaciones.

## Entrenamiento y desafíos

Cinco lecciones y seis desafíos con nota, en `public/js/ui/goals.js`. No tocan ni el ordenador ni la física: solo miran. `node test/goals.js` los comprueba, junto con la puntería y el coche.

## Los programas del ordenador de mando

La pestaña «Programas» reúne los que acepta V37 en Comanche 055, y la tripulación los abre y contesta a sus pantallas. `node test/programs.js` los recorre.

| Prueba | Resultado |
|---|---|
| Regreso de urgencia: P37, P40, P61 a P67 | Amerizaje a 10 km del punto que calculó P37, trece horas antes |
| P52, con dos marcas de estrella | Corrige una desviación de 0,6° hasta 0,01° |
| P51 | Recupera la orientación desde cero, con 0,01° de error |
| P23, estrella y horizonte | Corrección de una milla náutica |
| P27 | Vector de estado por radio, por la interrupción UPRUPT |

## Qué incluye

| Parte | Detalle |
|---|---|
| CPU | Todas las instrucciones, interrupciones, contadores, alarmas de hardware y rearranque (GOJAM) |
| DSKY | Pantalla, luces y teclado completos, con explicación en español de cada dato |
| Módulo lunar | Plataforma inercial, acelerómetros, motores de descenso y ascenso, 16 propulsores RCS, radar de aterrizaje |
| Módulo de mando | Plataforma, propulsores, motor principal, sextante y telescopio |
| Saturn V | Tres etapas, LVDC, piloto analógico y detección de emergencias |
| Situaciones hipotéticas | Averías, abortos P70 y P71, gravedad, potencia, fugas y cortes de corriente en pleno vuelo |
| Retroceder | Un punto de retorno cada 10 segundos de vuelo |
| Gráficos | Escena 3D con cráteres calculados en la tarjeta gráfica, sombras, polvo, choques y separación de etapas |
| Sonido | Motor, propulsores, teclas y relés sintetizados; alarma maestra con las frecuencias de cada nave |
| Voces | 100 grabaciones originales (72 del Apolo 11 y 28 de los demás), que suenan cuando en el vuelo simulado ocurre lo que dicen |
| Código | 60.000 líneas del fuente original de cada nave, sincronizadas con la ejecución, con búsqueda y paso a paso |
| Telemetría | El enlace descendente que recibía Houston, descodificado |
| Referencia | Verbos, nombres, programas, alarmas e instrucciones; se teclean con un toque |

## Misiones

Cada una tiene enlace directo: `#pdi`, `#alarm`, `#p64`, `#launch`, `#tli`, `#dock`, `#loi`, `#redock`, `#tei`, `#entry`, `#final`, `#early`, `#ascent`, `#csm`, `#stars`, `#benchlm`, `#benchcm`.

Situaciones que nunca ocurrieron: `#xguid`, `#xstage`, `#xinhibit`, `#tli2`, `#rte`, `#rteentry`, `#xlaunch`, `#xsecond`, `#xlightning`, `#xsps`, `#xlift`, `#xchute`, `#xengine`, `#xfuel`, `#xradar`, `#xreset`, `#xjet`, `#xgravity`.

Con «Tripulación automática» activada, el simulador teclea los procedimientos. Desactívala para hacerlos tú: te irá diciendo el paso siguiente.

Lecciones: `#t1` a `#t5`. Desafíos: `#c1` a `#c6`. Coche lunar: `#a15rover`, `#a16rover`, `#a17rover`.

## Usarlo en tu ordenador

Son archivos estáticos, sin compilación. La única biblioteca, three.js, va incluida en `public/vendor`:

```sh
npm run dev      # http://localhost:8080
npm test         # vuela todas las misiones y comprueba el resultado
npm run sw       # tras cambiar cualquier archivo de public/: actualiza la copia sin conexión
npm run deploy   # publica en Cloudflare
```

## Como app en el iPhone

En Safari: Compartir, «Añadir a pantalla de inicio». Se abre a pantalla completa, funciona sin conexión y vuelve a la última misión. Cada versión se descarga entera antes de usarse, para no mezclar archivos con mala cobertura; si estás volando, avisa y tú decides cuándo actualizar. El icono, los arranques y la portada salen de `tools/make-images.py`.

En el teléfono la nave ocupa siempre la parte alta y los paneles suben como hojas desde una barra inferior (`public/js/ui/phone.js`), en vertical y tumbado. En «Datos», cada casilla se puede fijar sobre la imagen.

## Cómo se ha verificado

- **Memorias de cuerda:** ensambladas con yaYUL. Las 36.640 y 36.598 palabras de los volcados de referencia (`.binsource`) coinciden.
- **CPU:** comparada con yaAGC, el emulador de Virtual AGC. Durante 40 millones de ciclos de cada programa, registros, memoria borrable y canales coinciden en cada punto de control (cada 1.000 ciclos). También ciclo a ciclo en 300.000 ciclos de cada programa y en 6 millones de la batería *Validation*.
- **Misiones** (`npm test`):

| Misión | Resultado |
|---|---|
| Descenso | Alunizaje a unos 1 m/s, con unos 515 kg de combustible |
| Descenso con avería del radar | Alarmas 1202 y 1201, y alunizaje correcto |
| Motor muerto a 900 m | P71 devuelve la etapa de ascenso a la órbita |
| Un corte de corriente cada 15 s | 11 rearranques y alunizaje correcto |
| Un 5 % más de gravedad | El programa no se adapta y se estrella |
| Despegue | Órbita a 5.534 pies/s y 60.000 pies de altura |

Para repetir la comparación con yaAGC, con una copia de `virtualagc/virtualagc`:

```sh
gcc -O2 -w -I ruta/virtualagc/yaAGC -o reference test/reference.c
node test/compare.js ./reference public/roms/luminary099.bin 40000000 1000
```

## La alarma 1202

El 20 de julio de 1969, los acopladores del radar de encuentro pedían 12.800 incrementos de contador por segundo. Cada uno roba un ciclo de memoria: el 15 % de la CPU. La simulación aplica ese robo y nada más. Cuando la tripulación añade `V16 N68`, el Executive se queda sin *core sets*, da la alarma, descarta lo prescindible y sigue guiando la nave.

El robo se aplica desde el encendido del motor, no antes.

## El sistema de aborto (AGS)

El módulo lunar llevaba otro ordenador, el AEA de TRW, con 4.096 palabras de 18 bits. `aea.js` lo emula y ejecuta el Flight Program 6 (Apolos 11 y 12) y el 8 (15 a 17), los mismos bits que salen de ensamblar los listados de Virtual AGC. Comparado con yaAGS durante 40 millones de instrucciones de cada programa, los registros y la memoria coinciden.

Recibe pulsos de sus propios giróscopos y acelerómetros, escucha la telemetría del AGC (`414+10000` y `V47`) y se maneja con el DEDA. Con GUID CONT en AGS mueve los propulsores a través de una copia de la electrónica ATCA y apaga el motor. Matando el AGC a 2.000 metros, deja la etapa de ascenso en una órbita de unos 18 por 80 km.

Para repetir la comparación, compila `test/reference-ags.c` con `yaAGS` y usa `test/compare-ags.js`.

## El EMS y el SCS

`public/js/sim/ems.js` modela el monitor de reentrada del módulo de mando: arranque a 0,05 g, prueba del pasillo a los diez segundos, integrador de velocidad y contador de millas, con las constantes de NASSP. Es un aparato, no un ordenador, así que no hay programa original que ejecutar. El patrón de la cinta es el de vuelo; la fórmula del contador coincide con sus líneas de alcance al 1 % en los puntos leídos. En una reentrada automática se separa menos de 9 millas del valor real.

Con el ordenador muerto y SC CONT en SCS, un piloto automático que solo mira el EMS cae a entre 15 y 200 km del blanco. El [ensayo de la NASA](https://ntrs.nasa.gov/citations/19700025399) con pilotos da una media de unas 50 millas náuticas.

## Ajustes y unidades

`ui/settings.js` reúne unidades, voces, sonido, vuelo y pantalla. En metros (`ui/units.js`) se convierten las ventanillas y el teclado del DSKY, el DEDA del AGS y el contador del EMS; la cinta de papel del EMS sigue en pies, porque está impresa. La clase de cada registro sale de `PINBALL_NOUN_TABLES`, en el listado de cada vuelo, con `tools/make-nouns.py`. Al programa original le llegan siempre sus cifras: `test/units.js` teclea un impulso en m/s y comprueba lo que queda en su memoria.

## Menú de inicio, wiki y laboratorio

- **Menú de inicio** (`ui/home.js`): elegir misión, entrenamiento, desafíos, maniobras, wiki y laboratorio. Un enlace directo como `#pdi` lo salta. También valen `#misiones`, `#wiki`, `#wiki/aborto`, `#wiki/variables` y `#lab`.
- **Wiki** (`ui/wiki.js`, `ui/wiki-text.js`, `ui/listing.js`): veinte artículos sobre las condiciones del vuelo, escritos a partir del código, y todas las variables y banderas de los doce programas. El listado se lee en el navegador: dirección, comentario original, dónde se usa y valor en vivo. Unas cien están explicadas en español; el resto conserva el comentario en inglés.
- **Laboratorio** (`sim/lab.js`, `ui/lab.js`): cambia datos cargados en tierra, constantes de la memoria fija, instrucciones sueltas (con un ensamblador de una línea) y los objetivos del LVDC. `test/lab.js` comprueba el ensamblador contra más de 31.000 instrucciones de las cuerdas originales, y vuela cada experimento para confirmar lo que promete su texto.

## Simplificaciones

- El EMS solo funciona en la reentrada: no están el contador de ΔV de los encendidos ni sus cinco autopruebas. La cartilla con la velocidad y las millas la calcula la simulación, y el fallo lateral no se ve en ningún instrumento, como entonces.
- Del SCS está el control de actitud de la reentrada, no el del resto del vuelo.
- La Luna tiene relieve en los siete lugares de alunizaje y es una esfera lisa en el resto, sin achatamiento ni concentraciones de masa.
- Los daños de un choque son una estimación sencilla: a partir de 7 m/s de caída, 5 de lado o 35° la nave se destruye.
- El motor empuja sin desalineación y el combustible no chapotea.
- La retícula de la ventanilla (P53 y P54), las marcas del terreno (P22) y el radar VHF (P20) no están.
- Entre la Tierra y la Luna solo cuenta la gravedad de la Tierra; en el regreso de urgencia, Houston corrige la posición con P27 antes de la reentrada.
- El programa del LVDC es una reconstrucción, no el original.
- El AGS no usa el radar de encuentro, y sus giróscopos no derivan. Los Apolos 13 y 14 llevan el Flight Program 6 porque el 7 no se conserva; las constantes de carga del 13 al 17 se adaptan a cada lugar, y la posición del módulo de mando es aproximada fuera del Apolo 11.

## El final del módulo lunar y el suelo

`public/js/sim/p99.js` lleva el programa P99 del Apolo 15 (*Luminary Memo 211*, rev. 1, MIT, 1971), que Houston escribía por radio en la memoria borrable para estrellar la etapa de ascenso. Corre sin cambios sobre el Luminary 210. `tools/make-deorbit.mjs` genera el punto de partida y `node test/deorbit.js` lo vuela hasta el impacto.

`public/js/sim/ground.js` repite en JavaScript la cuenta de cráteres de la tarjeta gráfica, de modo que la nave se posa en el mismo suelo que se ve. `node test/ground.js` comprueba que la tripulación automática esquiva un cráter puesto en su camino. Los cráteres pequeños son inventados; los grandes de cada lugar vienen del relieve medido.

`node test/averias.js` provoca todas las averías en cada tipo de vuelo y comprueba que las voces no dicen que todo va bien cuando no es así.

## Programas por radio y experimentos

`public/js/sim/emp.js` lleva dos programas de memoria borrable del manual R-567 del MIT (1972): el EMP 100A, que convierte el interruptor ENG GMBL en una tecla rota del DSKY, y el EMP 102, que fuerza un rearranque. Corren sin cambios sobre el Luminary 210 y los comprueba `node test/emp.js`. La lección «La tecla rota» usa el primero.

Los paseos montan los instrumentos que llevó cada vuelo (`SITES`, en `acts.js`). Las formas y las distancias están simplificadas.

## Escuchar en cámara rápida

`ui/listen.js` baja el tiempo a 1× mientras alguien habla y lo devuelve poco a poco a 4× o 16×. Las alturas y velocidades se anuncian con la antelación que tarda en frenar. `test/listen.js` lo prueba con un reloj simulado, y `test/fps.js` comprueba que la tripulación automática vuela igual a 20, 60 y 120 pasos por segundo.

## El amerizaje y el rescate

`sim/rescue.js` lleva el reloj del rescate y `ui/splashview.js` lo dibuja: estable I o estable II según el vuelo real, los tres flotadores, los buceadores, el collarín, la balsa, el helicóptero, el barco y la grúa. Las horas salen de *Apollo by the Numbers* (NASA SP-4029), del informe de la misión del Apolo 13 y del de la Task Force 130; las marcadas con `~` en el código no constan ahí y están estimadas. Los flotadores siguen la nota técnica NASA TN D-7081, y el collarín, la pieza del Apolo 11 que guarda el Smithsonian. Lo prueba `test/rescue.js`.

El doblaje puede sonar con la grabación auténtica por debajo. Las voces dobladas son sintéticas y no imitan a nadie.

## El camino a la Luna

`ui/road.js` es una cronología del Sputnik al Apolo 11, con los cohetes a escala y los dos discursos de Kennedy. Los vídeos son de la NASA, de dominio público, y se cargan al pulsarlos desde [Internet Archive](https://archive.org/details/NIX-LV-1998-00007) y [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:President_Kennedy%27s_Speech_at_Rice_University.ogv); sin conexión queda la traducción.

`ui/pioneer.js` tiene tres misiones sin ordenador del Apolo, con su física en `sim/pioneer.js`: la Liberty Bell 7 (`#camino/lb7`), el encuentro de la Gemini 6 con las ecuaciones de Clohessy-Wiltshire (`#camino/g6`) y el giro de la Gemini 8 (`#camino/g8`). Los tiempos del agua y del giro están comprimidos. Lo prueba `test/pioneer.js`.

## Narrador e instructora

`ui/narrator.js` cuenta los vuelos reales donde no hay grabaciones y calla en cuanto el vuelo se aparta de la historia. La instructora lee los pasos de las lecciones. Son voces sintéticas de catálogo que genera `tools/make-guide-voices.py`: Kokoro (Apache 2.0) y Piper sharvard (CC BY 3.0).

## Lecciones

Trece (`t1` a `t13`), definidas en `ui/goals.js` como una lista de pasos con su comprobación. `tools/make-lessons.mjs` crea los puntos de partida de la 8 y la 11, y `test/lessons.js` juega de la 7 a la 13 tecleando lo que pide cada paso.

## Desafíos con programas de emergencia

`sim/crisis.js` lleva cuatro historias inventadas (`c8` a `c11`) sobre tres programas de memoria borrable reales: EMP 108 y 103A en Luminary 210 (R-567, sección 7) y EMP 523 en Artemis 72 (R-577, sección 7). Los listados están en `sim/emp.js`, los mandos en `ui/crisis.js` y los puntos de partida los crea `tools/make-crisis.mjs`. `test/crisis.js` los juega enteros, también cuando salen mal.

## Antenas

`public/js/ui/antennas.js` mueve la parabólica de banda S del módulo lunar y la de alta ganancia de la nave de mando, que siguen a la Tierra; el radar de encuentro, según sus dos ejes; y el de aterrizaje, con sus dos posiciones. Los topes son aproximados y perder la señal no corta voces ni telemetría.

## Estructura

```
public/js/agc/    CPU, DSKY y telemetría
public/js/sim/    Física de las naves, plataforma inercial, tripulación y misiones
public/js/ui/     Vistas, paneles y referencia
public/roms/      Memorias de cuerda originales
public/data/      Puntos de partida, símbolos, código fuente y listas de telemetría
tools/            Generación de datos a partir de Virtual AGC y NASSP
test/             Pruebas de misión y comparación con yaAGC
```

## Créditos y licencia

- Software de vuelo: MIT Instrumentation Laboratory para la NASA, 1969. Dominio público.
- Transcripción, ensamblador y emulador de referencia: [Virtual AGC](https://www.ibiblio.org/apollo/), de Ronald Burkey y colaboradores. `cpu.js` sigue el comportamiento de `agc_engine.c` (GPL-2.0-or-later).
- `aea.js` sigue el comportamiento de `aea_engine.c`, el yaAGS de Virtual AGC, en la versión de NASSP. Los programas FP6 y FP8 son de TRW para la NASA, dominio público.
- Cinta y constantes del EMS (`img/ems.png`, `ems.js`): NASSP, GPL-2.0-or-later.
- Ecuaciones del LVDC, datos de AS-506, memoria borrable inicial, orientación de la nave, modelo del radar de aterrizaje y señales, electrónica ATCA y cargas de memoria del AGS: [NASSP](https://github.com/orbiternassp/NASSP) (GPL-2.0-or-later).
- Costas: [Natural Earth](https://www.naturalearthdata.com), dominio público.
- Aerodinámica del módulo de mando: libro de datos del CSM, a través de NASSP.
- Datos de las maniobras: *Apollo Flight Journal* y SP-4029 (NASA), y el análisis de Andy Saunders para la USGA (golf).
- Gráficos 3D: [three.js](https://threejs.org) (MIT).
- Tipografías: Jost y Courier Prime (SIL Open Font License).

Creado por [wencescarlos](https://github.com/wencescarlos). Este proyecto se distribuye con licencia **GPL-2.0-or-later** (`LICENSE`). No tiene relación con la NASA ni con el MIT.
