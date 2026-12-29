"""Corta las grabaciones originales de los Apolos (NASA, dominio público) que recopila NASSP y escribe public/audio y public/js/ui/voices-data.js.
Uso: python3 tools/make-voices.py ruta/NASSP/Sound/ProjectApollo   (necesita ffmpeg). El audio no se altera: solo se corta y se iguala el volumen."""
import json, os, re, subprocess, sys
src = sys.argv[1]; pub = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
L = lambda n: 'ap11landingmono%02d' % n
A, B, C, D, P = 'Armstrong', 'Aldrin', 'Collins', 'Duke', 'Comentarista de la NASA'; M = 'McCandless'; K = 'Jack King'
# nombre, archivo, desde, hasta, cuándo suena, quién habla, qué dice, en español.   t: segundos desde el encendido; h: altitud en pies; m: segundos desde el despegue; e: suceso
V = [
 ('antena', L(88), 0, None, 't-93', D + ' y ' + B, 'If you\'d like to try high gain, pitch 212, yaw 37. — I think I\'ve got you on high gain now.', 'Probad la antena de alta ganancia: cabeceo 212, guiñada 37. — Creo que ya os tengo por ella.'),
 ('t2m20', L(5), 0, None, 't145', P, 'Two minutes, 20 seconds. Everything looking good. We show altitude about 47,000 feet.', 'Dos minutos y 20 segundos. Todo va bien. Altitud, unos 47.000 pies (14.300 m).'),
 ('tension', L(6), 0, None, 't167', B + ' y ' + D, 'We\'ve been getting a little fluctuation in the AC voltage now. — Looking good to us. You\'re still looking good at 3.', 'La tensión alterna fluctúa un poco. — Aquí se ve bien. Seguís bien a los tres minutos.'),
 ('go4', L(8), 0, None, 't243', D, 'Eagle, Houston. You are Go. Take it all at 4 minutes. Roger, you are Go.', 'Eagle, aquí Houston. Adelante. A los cuatro minutos, seguís adelante.'),
 ('continuar', L(9), 0, None, 't250', D, 'You are Go to continue powered descent.', 'Adelante para continuar el descenso.'),
 ('h40000', L(10), 0, None, 'h40000', P + ' y ' + D, 'Altitude 40,000. — Eagle, Houston. We\'ve got data dropout. You\'re still looking good.', 'Altitud, 40.000 pies (12.190 m). — Eagle, aquí Houston. Hemos perdido los datos un momento. Seguís bien.'),
 ('radar', L(11), 0, None, 'e:radar', B, 'We got good lock-on.', 'El radar ya ha enganchado el suelo.'),
 ('luzalt', L(12), 0, None, 'e:radar', B, 'Altitude light\'s out.', 'La luz de altitud se ha apagado.'),
 ('deltah', L(13), 0, None, 'e:radar', B, 'Delta-H is minus 2,900.', 'La diferencia de altura con el radar es de 2.900 pies (884 m).'),
 ('tierra', L(14), 0, 3.4, 't315', B, 'Got the Earth straight out our front window.', 'Tenemos la Tierra justo delante de la ventanilla.'),
 ('h33500', L(15), 0, None, 'h33500', P, 'Good radar data. Altitude now 33,500 feet.', 'Buenos datos del radar. Altitud, 33.500 pies (10.210 m).'),
 ('alarma1', L(14), 6.95, None, 'e:1202a', A + ' y ' + D, 'Program alarm. — It\'s looking good to us. — It\'s a 1202. — 1202.', 'Alarma de programa. — Aquí se ve bien. — Es una 1202. — 1202.'),
 ('alarma2', L(16), 0, None, 'e:1202a', A + ' y ' + D, 'Give us a reading on the 1202 program alarm. — Roger. We got you. We\'re Go on that alarm.', 'Decidnos qué es la alarma 1202. — Recibido. Seguimos adelante con esa alarma.'),
 ('misma', L(19), 2.75, None, 'e:1202b', B + ' y ' + D, 'Same alarm, and it appears to come up when we have a 16 68 up. — Roger. Copy.', 'La misma alarma. Parece salir cuando tenemos un 16 68 en pantalla. — Recibido.'),
 ('copiada', L(42), 0, 2.75, 'e:1202c', D, 'Roger. 1202. We copy it.', 'Recibido. 1202. La vemos.'),
 ('a1201', L(37), 0, None, 'e:1201', B + ' y ' + D, '1201. — 1201. — Roger, 1201 alarm. We\'re Go. Same type. We\'re Go.', '1201. — 1201. — Recibido, alarma 1201. Adelante. Es del mismo tipo. Adelante.'),
 ('seis25', L(17), 0, None, 't355', D, 'Six plus 25, throttle down.', 'A los seis minutos y 25 segundos, el motor bajará de potencia.'),
 ('h27000', L(19), 0, 2.75, 'h27000', P, 'We\'re still Go. Altitude 27,000 feet.', 'Seguimos adelante. Altitud, 27.000 pies (8.230 m).'),
 ('vigila', L(20), 0, None, 't377', D + ' y ' + B, 'Eagle, Houston. We\'ll monitor your Delta-H. — It\'s coming down beautifully.', 'Eagle, aquí Houston. Vigilamos vuestra diferencia de altura. — Baja de maravilla.'),
 ('bien', L(21), 0, None, 't384', D, 'Roger. Delta-H is looking good to us.', 'Recibido. La diferencia de altura nos parece bien.'),
 ('gases', L(22), 0, None, 'e:gases', B + ' y ' + A, 'Throttle down… — Throttle down on time. — You can feel it in here when it throttles down. Better than the simulator.', 'Baja la potencia. — A su hora. — Se nota aquí dentro cuando baja. Mejor que en el simulador.'),
 ('v1200', L(24), 0, None, 'v1200', P + ' y ' + D, 'Velocity down now to 1,200 feet per second. — You\'re looking great to us, Eagle.', 'La velocidad ha bajado a 1.200 pies por segundo (366 m/s). — Os vemos estupendamente, Eagle.'),
 ('antena2', L(25), 0, None, 't428', B + ' y ' + D, 'I\'m still on Slew, so we may tend to lose as we gradually pitch over. — Looks like it\'s holding. — Roger. We got good data.', 'Sigo con la antena a mano, puede que perdamos señal al inclinarnos. — Parece que aguanta. — Recibido. Buenos datos.'),
 ('h16300', L(26), 0, None, 'h16300', P, 'Seven minutes, 30 seconds into the burn. Altitude 16,300 feet.', 'Siete minutos y medio de encendido. Altitud, 16.300 pies (4.970 m).'),
 ('monitor', L(27), 0, None, 't462', D, 'Eagle, Houston. It\'s Descent 2 fuel to Monitor. Over.', 'Eagle, aquí Houston. Poned el indicador en el depósito 2.'),
 ('h13500', L(28), 0, None, 'h13500', A + ' y ' + P, 'Going to 2. — Altitude 13,500 feet.', 'Paso al 2. — Altitud, 13.500 pies (4.115 m).'),
 ('v760', L(30), 0, None, 'v760', P + ' y ' + D, 'A correction on that velocity, now reading 760 feet per second. — You\'ve got 30 seconds to P64.', 'Corrección: la velocidad es de 760 pies por segundo (232 m/s). — Treinta segundos para P64.'),
 ('h9200', L(31), 0, None, 'h9200', P + ' y ' + D, 'Altitude 9,200 feet. — Coming up 8:30. You\'re looking great.', 'Altitud, 9.200 pies (2.804 m). — Ocho minutos y medio. Vais de maravilla.'),
 ('p64', L(32), 0, None, 'e:p64', P + ' y ' + D, 'Descent rate 129 feet per second. — We copy.', 'Baja a 129 pies por segundo (39 m/s). — Recibido.'),
 ('nueve', L(33), 0, None, 'h6650', D, 'Eagle, you\'re looking great. Coming up 9 minutes.', 'Eagle, vais de maravilla. Casi nueve minutos.'),
 ('h5200', L(34), 0, None, 'h5200', P, 'We\'re now in the approach phase. Everything looking good. Altitude 5,200 feet.', 'Fase de aproximación. Todo va bien. Altitud, 5.200 pies (1.585 m).'),
 ('go', L(35), 2.45, None, 'h4200', P + ' y ' + D, 'Altitude 4,200. — Eagle, Houston. You\'re Go for landing. Over.', 'Altitud, 4.200 pies (1.280 m). — Eagle, aquí Houston. Adelante para aterrizar.'),
 ('h3000', L(36), 0, None, 'h3000', B, 'Roger. Understand. Go for landing. 3,000 feet.', 'Recibido. Entendido, adelante para aterrizar. 3.000 pies (914 m).'),
 ('h2000', L(38), 0, None, 'h2000', B, '2,000 feet. Into the AGS. 47 degrees.', '2.000 pies (610 m). 47 grados.'),
 ('h1600', L(40), 0, None, 'h1600', P, 'Altitude 1,600.', 'Altitud, 1.600 pies (488 m).'),
 ('h1400', L(41), 0, None, 'h1400', P, '1,400 feet, still looking very good.', '1.400 pies (427 m), y todo sigue muy bien.'),
 ('h700', L(43), 0, None, 'h700', B, '700 feet, 21 down, 33 degrees.', '700 pies (213 m), bajamos a 21 pies por segundo (6,4 m/s), 33 grados.'),
 ('h600', L(44), 0, None, 'h600', B, '600 feet, down at 19.', '600 pies (183 m), bajamos a 19 (5,8 m/s).'),
 ('h540', L(45), 0, None, 'h540', B, '540 feet, down at 30… down at 15.', '540 pies (165 m), bajamos a 30… a 15 (4,6 m/s).'),
 ('h400', L(46), 0, None, 'h400', B, '400 feet, down at 9.', '400 pies (122 m), bajamos a 9 (2,7 m/s).'),
 ('h350', L(47), 0, None, 'h350', B, '350 feet, down at 4.', '350 pies (107 m), bajamos a 4 (1,2 m/s).'),
 ('h300', L(50), 0, None, 'h300', B, '300 feet, down 3½, 47 forward.', '300 pies (91 m), bajamos a 3,5 (1,1 m/s), 47 hacia delante (14 m/s).'),
 ('h250', L(53), 0, None, 'h250', B, 'I got the shadow out there. 250, down at 2½, 19 forward.', 'Ya veo nuestra sombra. 250 pies (76 m), bajamos a 2,5 (0,8 m/s), 19 hacia delante (5,8 m/s).'),
 ('h200', L(56), 0, None, 'h200', B, '11 forward. Coming down nicely. 200 feet, 4½ down.', '11 hacia delante (3,4 m/s). Bajamos muy bien. 200 pies (61 m), a 4,5 (1,4 m/s).'),
 ('h160', L(57), 0, None, 'h160', B, '160 feet, 6½ down. 5½ down, 9 forward. You\'re looking good.', '160 pies (49 m), bajamos a 6,5 (2 m/s). A 5,5 (1,7 m/s), 9 hacia delante (2,7 m/s). Vas bien.'),
 ('h100', L(59), 0, None, 'h100', B, '100 feet, 3½ down, 9 forward.', '100 pies (30 m), bajamos a 3,5 (1,1 m/s), 9 hacia delante (2,7 m/s).'),
 ('h75', L(61), 0, None, 'h75', B, '75 feet, and it\'s looking good. Down a half, 6 forward.', '75 pies (23 m), y va bien. Bajamos a medio pie (0,15 m/s), 6 hacia delante (1,8 m/s).'),
 ('polvo', L(64), 0, None, 'h40', B, '40 feet, down 2½. Picking up some dust.', '40 pies (12 m), bajamos a 2,5 (0,8 m/s). Levantamos algo de polvo.'),
 ('h30', L(65), 0, None, 'h30', B, '30 feet, 2½ down. Shadow.', '30 pies (9 m), bajamos a 2,5 (0,8 m/s). La sombra.'),
 ('derecha', L(72), 0, None, 'h16', B, '4 forward, drifting to the right a little.', '4 hacia delante (1,2 m/s), nos vamos un poco a la derecha.'),
 ('cantidad', L(60), 0, None, 'e:cantidad', B, 'Five percent. Quantity light.', 'Cinco por ciento. Luz de combustible.'),
 ('f60', L(62), 0, 1.25, 'e:60s', D, '60 seconds.', '60 segundos para el «bingo» de combustible.'),
 ('f30', L(74), 0, None, 'e:30s', D, '30 seconds.', '30 segundos para el «bingo» de combustible.'),
 ('contacto', L(67), 0, None, 'e:contacto', B, 'Contact light. Okay, engine stop. ACA out of detent. Mode control, both auto. Descent engine command override, off. Engine arm, off. 413 is in.', 'Luz de contacto. Motor parado. Palanca fuera del centro. Los dos controles, en automático. Motor de descenso, desarmado. 413, dentro.'),
 ('aguila', L(68), .8, 28.6, 'e:posado', D + ' y ' + A, 'We copy you down, Eagle. — Houston, Tranquility Base here. The Eagle has landed. — Roger, Tranquility. We copy you on the ground. You got a bunch of guys about to turn blue. We\'re breathing again. Thanks a lot.', 'Os vemos abajo, Eagle. — Houston, aquí Base Tranquilidad. El Eagle ha aterrizado. — Recibido, Tranquilidad. Tenéis aquí a unos cuantos a punto de ponerse azules. Ya respiramos otra vez. Muchas gracias.'),
 ('cuenta', 'T-00-00-40', 10.95, None, 'm-29', K, '30 seconds and counting. Astronauts report it feels good. T minus 25 seconds. 20 seconds and counting. T minus 15 seconds. Guidance is internal.', '30 segundos. Los astronautas dicen que va bien. 25 segundos. 20 segundos. 15 segundos. El guiado ya es interno.'),
 ('giro', 'saturn-launch', 13.9, 17.5, 'm13.9', A + ' y ' + M, 'Roger. We got a roll program. — Roger. Roll.', 'Tenemos programa de alabeo. — Recibido, alabeo.'),
 ('girado', 'saturn-launch', 34.7, 37.5, 'm34.7', A, 'Roll\'s complete and the pitch is programmed.', 'Alabeo terminado y cabeceo en marcha.'),
 ('minuto', 'saturn-launch', 61.7, 66, 'm61.7', M, 'Apollo 11, Houston. You\'re good at 1 minute.', 'Apolo 11, aquí Houston. Todo bien al minuto.'),
 ('charlie', 'saturn-launch', 114.4, None, 'm114.4', M, 'Stand by for Mode 1 Charlie. Mark. Mode 1 Charlie.', 'Atentos al modo de aborto 1 Charlie. Ya. Modo 1 Charlie.'),
 ('etapas', 'MSC-S1-Staging-Check', 0, 2.9, 'm123', M, 'Apollo 11, this is Houston. You are Go for staging.', 'Apolo 11, aquí Houston. Adelante para separar la etapa.'),
 ('interior', 'MSC-S1-Staging-Check', 13.3, 17.5, 'e:ceco', A + ' y ' + M, 'Inboard cutoff. — We confirm inboard cutoff.', 'Motor central apagado. — Confirmado.'),
 ('segunda', 'MSC-S1-Staging-Check', 42, None, 'e:ign2', A, 'Staging… and ignition.', 'Separación… y encendido.'),
 ('empuje', 'MSC-S1-Staging-Check2', 0, None, 'm180', M + ' y ' + A, 'Eleven, Houston. Thrust is Go, all engines. You\'re looking good. — Roger. You\'re loud and clear, Houston.', 'Empuje correcto en todos los motores. Vais bien. — Recibido. Os oímos alto y claro, Houston.'),
 ('visual', 'MSC-S2-Converged-Check', 0, None, 'm214', A + ' y ' + M, 'Houston, be advised the visual is Go today. — Eleven, Houston. Your guidance is converged. You\'re looking good.', 'Houston, os informamos de que hoy las vistas son excelentes. — Vuestro guiado ha convergido. Vais bien.'),
 ('cuatro', 'MSC-Good-4-Minutes', 0, None, 'm248', M, 'Eleven, Houston. You are Go at 4 minutes.', 'Adelante a los cuatro minutos.'),
 ('cinco', 'MSC-T+00-05-00', 0, None, 'm303', M + ' y ' + A, 'Eleven, Houston. You are Go at 5 minutes. — Roger. Eleven\'s Go.', 'Adelante a los cinco minutos. — Recibido. El Once sigue.'),
 ('coi', 'MSC-SIVB-COI', 0, None, 'm318', M, 'Stand by for S-IVB to COI capability. Mark.', 'Desde ahora, la tercera etapa sola ya puede llegar a órbita.'),
 ('orbita', 'go-for-orbit', 0, None, 'e:seco', A + ' y ' + M, 'Shutdown. — Shutdown right on time. We copy 101.4 by 103.6. — Apollo 11, this is Houston. You are confirmed Go for orbit.', 'Motor apagado. — A su hora. Os leemos 101,4 por 103,6 millas náuticas (188 por 192 km). — Apolo 11, confirmado: estáis en órbita.'),
 ('gotli', 'go-for-tli', 0, None, 'e:tli', C + ' y Houston', 'Apollo 11, this is Houston. You are Go for TLI. Over. — Apollo 11. Thank you.', 'Apolo 11, aquí Houston. Adelante para salir hacia la Luna. — Aquí Apolo 11. Gracias.'),
 ('igntli', 'tli-start', 0, None, 'e:reign', A + ' y Houston', 'Ignition. — We confirm ignition, and the thrust is Go.', 'Encendido. — Confirmamos encendido, y el empuje es correcto.'),
 ('paso', 'LEVA', 0, None, '', A, 'That\'s one small step for man, one giant leap for mankind.', 'Es un pequeño paso para un hombre, un gran salto para la humanidad.'),
]
# Los demás vuelos: número, y lo mismo que arriba.   x: segundos desde la explosión del Apolo 13. Lo que no se entiende va con puntos suspensivos
H = 'Houston'; W = [
 (8, 'a8torre', 'saturn-launch', 0, None, 'm0.3', P, 'Zero. We have commit… We have liftoff… We have cleared the tower.', 'Cero. Suelta… Despegue… Hemos librado la torre.'),
 (10, 'a10gotli', 'go-for-tli', 0, None, 'e:tli', H, 'Roger, 10. You\'re Go for TLI. The S-IVB is looking as planned.', 'Recibido, Diez. Adelante para salir hacia la Luna. La tercera etapa va como estaba previsto.'),
 (10, 'a10seco', 'seco', 0, None, 'e:seco', 'Stafford y ' + H, 'SECO! — Roger, SECO.', '¡Motor apagado! — Recibido, apagado.'),
 (12, 'a12torre', 'saturn-launch', 14.3, 18.75, 'm14.3', 'Conrad', 'I\'ve got a pitch and a roll program, and this baby\'s really going.', 'Tengo cabeceo y alabeo, y esta criatura va lanzada.'),
 (12, 'a12luces', 'saturn-launch', 70.7, 78.7, 'm70.7', 'Conrad', 'I got three fuel cell lights, an AC bus light, a fuel cell disconnect, AC bus overload 1 and 2, main bus A and B out.', 'Tengo tres luces de células de combustible, una del bus de alterna, células desconectadas, sobrecarga en los buses 1 y 2, y los buses principales A y B fuera.'),
 (12, 'a12sce', 'saturn-launch', 95.4, 105.1, 'm95.4', 'Carr y Conrad', 'Apollo 12, Houston. Try SCE to auxiliary. Over. — NCE to auxiliary… — SCE. SCE to auxiliary.', 'Apolo 12, aquí Houston. Probad el SCE en auxiliar. — ¿NCE en auxiliar…? — SCE. SCE en auxiliar.'),
 (12, 'a12contacto', 'Contact', 0, None, 'e:contacto', 'Bean y Conrad', 'Contact light! … Outstanding! … Beautiful!', '¡Luz de contacto! … ¡Magnífico! … ¡Precioso!'),
 (13, 'a13treinta', 'saturn-launch', 30, 35.7, 'm30', 'Kerwin y Lovell', '13, Houston. Go at 30 seconds. — Roll complete, and we\'re pitching.', 'Trece, aquí Houston. Todo bien a los 30 segundos. — Alabeo completo, y cabeceando.'),
 (13, 'a13central', 'sii-cutoff', 0, None, 'm337', P + ', Lovell y Kerwin', 'Booster reports that the inboard engine shutdown was a bit early. We\'re continuing to burn on the four outboard engines. — Houston, what\'s the story on engine 5? — Jim, Houston. We don\'t have a story on why the inboard out was early, but the other engines are Go and you\'re Go.', 'El motor central se ha parado un poco antes de tiempo. Seguimos con los cuatro exteriores. — Houston, ¿qué pasa con el motor 5? — Jim, aquí Houston. No sabemos por qué se ha parado antes, pero los demás van bien y podéis seguir.'),
 (13, 'a13tanques', 'cryo-stir', 0, None, 'x-115', 'Lousma', '13, we\'ve got one more item for you when you get a chance. We\'d like you to stir up your cryo tanks.', 'Trece, una cosa más, cuando podáis. Queremos que remováis los tanques criogénicos.'),
 (13, 'a13problema', 'we-have-a-problem', 0, 6.7, 'x42', 'Lovell y Lousma', 'Houston, we\'ve had a problem. We\'ve had a main B bus undervolt. — Roger. Main B undervolt.', 'Houston, hemos tenido un problema. Tensión baja en el bus principal B. — Recibido. Tensión baja en el B.'),
 (13, 'a13golpe', 'we-have-a-problem', 7, 12.65, 'x80', 'Haise', 'We had a pretty large bang associated with the caution and warning there.', 'Hemos oído un estallido bastante fuerte a la vez que saltaban las alarmas.'),
 (13, 'a13busa', 'we-have-a-problem', 12.75, 16.3, 'x212', 'Haise', 'We got a main bus A undervolt now, too, showing.', 'Ahora también marca tensión baja en el bus principal A.'),
 (13, 'a13gas', 'we-have-a-problem', 16.4, None, 'x226', 'Lovell y Lousma', 'We are venting something out into space. — Roger. We copy your venting.', 'Estamos soltando algo al espacio. — Recibido. Estáis perdiendo gas.'),
 (13, 'a13kranz', 'kranz', 8.2, 19, 'x240', 'Kranz', 'Okay, now, let\'s everybody keep cool. We got LM still attached. LM spacecraft\'s good, so if we need to get back home, we got a LM to do a good portion of it with.', 'Bien, que todo el mundo mantenga la calma. Seguimos con el módulo lunar acoplado y está sano: si hay que volver a casa, puede hacer buena parte del camino.'),
 (13, 'a13peor', 'kranz', 37.2, None, 'x262', 'Kranz', 'Let\'s solve the problem, but let\'s not make it any worse by guessing.', 'Resolvamos el problema, pero sin empeorarlo por andar adivinando.'),
 (14, 'a14despegue', 'saturn-launch', 0, 9.4, 'm0.3', P, 'Zero. Launch commit. Liftoff! We have liftoff with Apollo 14, three minutes past the hour.', 'Cero. Suelta. ¡Despegue! El Apolo 14 ha despegado, tres minutos después de la hora.'),
 (14, 'a14orbita', 'go-for-orbit', 0, None, 'e:seco', H + ' y Shepard', '14, Houston. The booster is safe and your orbit is Go. — Roger. Good show. Go orbit; booster\'s safe.', 'Catorce, aquí Houston. El cohete está asegurado y vuestra órbita es buena. — Recibido, estupendo.'),
 (14, 'a14contacto', 'Contact', 0, None, 'e:contacto', 'Mitchell, Shepard y ' + H, 'Contact! … Stop. … We\'re on the surface. … That was a beautiful one.', '¡Contacto! … Parado. … Estamos en la superficie. … Ha sido precioso.'),
 (14, 'a14paso', 'LEVA', 0, None, '', H + ' y Shepard', '… And it\'s been a long way, but we\'re here.', '… Ha sido un camino muy largo, pero aquí estamos.'),
 (15, 'a15despegue', 'saturn-launch', 0, 15.6, 'm0.3', P + ' y Scott', 'All engines running. Launch commit. Liftoff! We have liftoff at 9:34 AM Eastern Daylight Time. The tower\'s clear. — And we have a roll program.', 'Todos los motores en marcha. Suelta. ¡Despegue! Son las 9:34 en la costa este. La torre queda atrás. — Y tenemos alabeo.'),
 (15, 'a15contacto', 'Contact', 0, None, 'e:contacto', 'Irwin, Scott y Mitchell', 'Contact! — Bam! … Okay, Houston. The Falcon is on the Plain at Hadley. — Roger. Roger, Falcon.', '¡Contacto! — ¡Pum! … Houston, el Falcon está en la llanura de Hadley. — Recibido, Falcon.'),
 (15, 'a15paso', 'LEVA', 0, None, '', 'Scott', 'As I stand out here in the wonders of the unknown at Hadley, I sort of realize there\'s a fundamental truth to our nature. Man must explore.', 'Aquí de pie, entre las maravillas de lo desconocido de Hadley, comprendo una verdad fundamental de nuestra naturaleza. El ser humano tiene que explorar.'),
 (16, 'a16despegue', 'saturn-launch', 0, 10.6, 'm0.3', P, 'We have a launch commit, and we have a liftoff. The swing arms moving back, the Saturn V lifting off the pad, building up thrust. We\'ve cleared the tower.', 'Suelta y despegue. Los brazos se apartan, el Saturn V se levanta de la rampa y gana empuje. Hemos librado la torre.'),
 (16, 'a16contacto', 'Contact', 0, None, 'e:contacto', 'Young y Duke', 'Contact! Stop! … Fantastic! Percy Precision has planted one on the Plains at Descartes! … Just like flying the LLTV. Piece of cake.', '¡Contacto! ¡Parado! … ¡Fantástico! ¡Don Precisión la ha clavado en las llanuras de Descartes! … Igual que en el simulador volante. Pan comido.'),
 (17, 'a17despegue', 'saturn-launch', 0, 13.3, 'm0.3', P, 'We have a liftoff, and it\'s lighting up the area. It\'s just like daylight here at Kennedy Space Center as the Saturn V is moving off the pad. It has now cleared the tower.', 'Despegue, y lo ilumina todo. Parece de día aquí, en el Centro Espacial Kennedy, mientras el Saturn V se aleja de la rampa. Ya ha librado la torre.'),
 (17, 'a17bravo', 'saturn-launch', 60.4, None, 'm60.4', H + ' y Cernan', 'Mark. Mode 1 Bravo. — Roger, 1 Bravo. We\'re Go at 1 minute. — Roger, Gene. You\'re looking great, right on the line.', 'Ya. Modo de aborto 1 Bravo. — Recibido, 1 Bravo. Todo bien al minuto. — Vais estupendamente, Gene, justo en la línea.'),
 (17, 'a17contacto', 'Contact', 0, None, 'e:contacto', 'Schmitt y Cernan', 'Contact! — Stop, push. Engine stop. Engine arm… Okay, Houston, the Challenger has landed!', '¡Contacto! — Parada, pulsado. Motor parado. Armado… Houston, ¡el Challenger ha aterrizado!'),
]
V = [(*v, 11) for v in V] + [(*w[1:], w[0]) for w in W]
os.makedirs(pub + '/audio', exist_ok=True)
for f in os.listdir(pub + '/audio'): os.remove(pub + '/audio/' + f)
out = []; tot = 0
for n, f, a, b, w, who, en, es, fl in V:
    p = f'{src}/Apollo{fl}/{f}.wav'; cut = ['-ss', str(a)] + (['-to', str(b)] if b else [])
    r = subprocess.run(['ffmpeg', '-v', 'info', *cut, '-i', p, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    gain = min(14, -1.5 - float(re.search(r'max_volume: (-?[\d.]+)', r)[1])); o = f'{pub}/audio/{n}.mp3'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', *cut, '-i', p, '-af', f'volume={gain}dB', '-ar', '16000', '-ac', '1', '-b:a', '32k', '-map_metadata', '-1', o], check=True)
    d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', o], capture_output=True, text=True).stdout); tot += d
    out.append([n, round(d, 1), w, who, en, es] + ([fl] if fl != 11 else []))
open(pub + '/js/ui/voices-data.js', 'w').write('// Lo escribe tools/make-voices.py. [archivo, segundos, cuándo suena, quién habla, original, traducción, vuelo si no es el 11]\nexport const VOICES = [\n' + ',\n'.join('  ' + json.dumps(x, ensure_ascii=False) for x in out) + ',\n];\n')
print(len(out), 'cortes,', round(tot), 's')
