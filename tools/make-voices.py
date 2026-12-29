"""Corta las grabaciones originales del Apolo 11 (NASA, dominio público) que recopila NASSP y escribe public/audio y public/js/ui/voices-data.js.
Uso: python3 tools/make-voices.py ruta/NASSP/Sound/ProjectApollo/Apollo11   (necesita ffmpeg). El audio no se altera: solo se corta y se iguala el volumen."""
import json, os, re, subprocess, sys
src = sys.argv[1]; pub = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
L = lambda n: 'ap11landingmono%02d' % n
A, B, C, D, P = 'Armstrong', 'Aldrin', 'Collins', 'Duke', 'Comentarista de la NASA'; M = 'McCandless'; K = 'Jack King'
# nombre, archivo, desde, hasta, cuándo suena, quién habla, qué dice, en español.   t: segundos desde el encendido; h: altitud en pies; m: segundos desde el despegue; e: suceso
V = [
 ('antena', L(88), 0, None, 't-93', D + ' y ' + B, 'If you\'d like to try high gain, pitch 212, yaw 37. — I think I\'ve got you on high gain now.', 'Probad la antena de alta ganancia: cabeceo 212, guiñada 37. — Creo que ya os tengo por ella.'),
 ('t2m20', L(5), 0, None, 't145', P, 'Two minutes, 20 seconds. Everything looking good. We show altitude about 47,000 feet.', 'Dos minutos y 20 segundos. Todo va bien. Altitud, unos 47.000 pies.'),
 ('tension', L(6), 0, None, 't167', B + ' y ' + D, 'We\'ve been getting a little fluctuation in the AC voltage now. — Looking good to us. You\'re still looking good at 3.', 'La tensión alterna fluctúa un poco. — Aquí se ve bien. Seguís bien a los tres minutos.'),
 ('go4', L(8), 0, None, 't243', D, 'Eagle, Houston. You are Go. Take it all at 4 minutes. Roger, you are Go.', 'Eagle, aquí Houston. Adelante. A los cuatro minutos, seguís adelante.'),
 ('continuar', L(9), 0, None, 't250', D, 'You are Go to continue powered descent.', 'Adelante para continuar el descenso.'),
 ('h40000', L(10), 0, None, 'h40000', P + ' y ' + D, 'Altitude 40,000. — Eagle, Houston. We\'ve got data dropout. You\'re still looking good.', 'Altitud, 40.000 pies. — Eagle, aquí Houston. Hemos perdido los datos un momento. Seguís bien.'),
 ('radar', L(11), 0, None, 'e:radar', B, 'We got good lock-on.', 'El radar ya ha enganchado el suelo.'),
 ('luzalt', L(12), 0, None, 'e:radar', B, 'Altitude light\'s out.', 'La luz de altitud se ha apagado.'),
 ('deltah', L(13), 0, None, 'e:radar', B, 'Delta-H is minus 2,900.', 'La diferencia de altura con el radar es de 2.900 pies.'),
 ('tierra', L(14), 0, 3.4, 't315', B, 'Got the Earth straight out our front window.', 'Tenemos la Tierra justo delante de la ventanilla.'),
 ('h33500', L(15), 0, None, 'h33500', P, 'Good radar data. Altitude now 33,500 feet.', 'Buenos datos del radar. Altitud, 33.500 pies.'),
 ('alarma1', L(14), 6.95, None, 'e:1202a', A + ' y ' + D, 'Program alarm. — It\'s looking good to us. — It\'s a 1202. — 1202.', 'Alarma de programa. — Aquí se ve bien. — Es una 1202. — 1202.'),
 ('alarma2', L(16), 0, None, 'e:1202a', A + ' y ' + D, 'Give us a reading on the 1202 program alarm. — Roger. We got you. We\'re Go on that alarm.', 'Decidnos qué es la alarma 1202. — Recibido. Seguimos adelante con esa alarma.'),
 ('misma', L(19), 2.75, None, 'e:1202b', B + ' y ' + D, 'Same alarm, and it appears to come up when we have a 16 68 up. — Roger. Copy.', 'La misma alarma. Parece salir cuando tenemos un 16 68 en pantalla. — Recibido.'),
 ('copiada', L(42), 0, 2.75, 'e:1202c', D, 'Roger. 1202. We copy it.', 'Recibido. 1202. La vemos.'),
 ('a1201', L(37), 0, None, 'e:1201', B + ' y ' + D, '1201. — 1201. — Roger, 1201 alarm. We\'re Go. Same type. We\'re Go.', '1201. — 1201. — Recibido, alarma 1201. Adelante. Es del mismo tipo. Adelante.'),
 ('seis25', L(17), 0, None, 't355', D, 'Six plus 25, throttle down.', 'A los seis minutos y 25 segundos, el motor bajará de potencia.'),
 ('h27000', L(19), 0, 2.75, 'h27000', P, 'We\'re still Go. Altitude 27,000 feet.', 'Seguimos adelante. Altitud, 27.000 pies.'),
 ('vigila', L(20), 0, None, 't377', D + ' y ' + B, 'Eagle, Houston. We\'ll monitor your Delta-H. — It\'s coming down beautifully.', 'Eagle, aquí Houston. Vigilamos vuestra diferencia de altura. — Baja de maravilla.'),
 ('bien', L(21), 0, None, 't384', D, 'Roger. Delta-H is looking good to us.', 'Recibido. La diferencia de altura nos parece bien.'),
 ('gases', L(22), 0, None, 'e:gases', B + ' y ' + A, 'Throttle down… — Throttle down on time. — You can feel it in here when it throttles down. Better than the simulator.', 'Baja la potencia. — A su hora. — Se nota aquí dentro cuando baja. Mejor que en el simulador.'),
 ('v1200', L(24), 0, None, 't415', P + ' y ' + D, 'Velocity down now to 1,200 feet per second. — You\'re looking great to us, Eagle.', 'La velocidad ha bajado a 1.200 pies por segundo. — Os vemos estupendamente, Eagle.'),
 ('antena2', L(25), 0, None, 't428', B + ' y ' + D, 'I\'m still on Slew, so we may tend to lose as we gradually pitch over. — Looks like it\'s holding. — Roger. We got good data.', 'Sigo con la antena a mano, puede que perdamos señal al inclinarnos. — Parece que aguanta. — Recibido. Buenos datos.'),
 ('h16300', L(26), 0, None, 'h16300', P, 'Seven minutes, 30 seconds into the burn. Altitude 16,300 feet.', 'Siete minutos y medio de encendido. Altitud, 16.300 pies.'),
 ('monitor', L(27), 0, None, 't462', D, 'Eagle, Houston. It\'s Descent 2 fuel to Monitor. Over.', 'Eagle, aquí Houston. Poned el indicador en el depósito 2.'),
 ('h13500', L(28), 0, None, 'h13500', A + ' y ' + P, 'Going to 2. — Altitude 13,500 feet.', 'Paso al 2. — Altitud, 13.500 pies.'),
 ('v760', L(30), 0, None, 't478', P + ' y ' + D, 'A correction on that velocity, now reading 760 feet per second. — You\'ve got 30 seconds to P64.', 'Corrección: la velocidad es de 760 pies por segundo. — Treinta segundos para P64.'),
 ('h9200', L(31), 0, None, 'h9200', P + ' y ' + D, 'Altitude 9,200 feet. — Coming up 8:30. You\'re looking great.', 'Altitud, 9.200 pies. — Ocho minutos y medio. Vais de maravilla.'),
 ('p64', L(32), 0, None, 'e:p64', P + ' y ' + D, 'Descent rate 129 feet per second. — We copy.', 'Baja a 129 pies por segundo. — Recibido.'),
 ('nueve', L(33), 0, None, 'h6300', D, 'Eagle, you\'re looking great. Coming up 9 minutes.', 'Eagle, vais de maravilla. Casi nueve minutos.'),
 ('h5200', L(34), 0, None, 'h5200', P, 'We\'re now in the approach phase. Everything looking good. Altitude 5,200 feet.', 'Fase de aproximación. Todo va bien. Altitud, 5.200 pies.'),
 ('go', L(35), 2.45, None, 'h4400', P + ' y ' + D, 'Altitude 4,200. — Eagle, Houston. You\'re Go for landing. Over.', 'Altitud, 4.200 pies. — Eagle, aquí Houston. Adelante para aterrizar.'),
 ('h3000', L(36), 0, None, 'h3000', B, 'Roger. Understand. Go for landing. 3,000 feet.', 'Recibido. Entendido, adelante para aterrizar. 3.000 pies.'),
 ('h2000', L(38), 0, None, 'h2000', B, '2,000 feet. Into the AGS. 47 degrees.', '2.000 pies. 47 grados.'),
 ('h1600', L(40), 0, None, 'h1600', P, 'Altitude 1,600.', 'Altitud, 1.600.'),
 ('h1400', L(41), 0, None, 'h1400', P, '1,400 feet, still looking very good.', '1.400 pies, y todo sigue muy bien.'),
 ('h700', L(43), 0, None, 'h700', B, '700 feet, 21 down, 33 degrees.', '700 pies, bajamos a 21 pies por segundo, 33 grados.'),
 ('h600', L(44), 0, None, 'h600', B, '600 feet, down at 19.', '600 pies, bajamos a 19.'),
 ('h540', L(45), 0, None, 'h540', B, '540 feet, down at 30… down at 15.', '540 pies, bajamos a 30… a 15.'),
 ('h400', L(46), 0, None, 'h400', B, '400 feet, down at 9.', '400 pies, bajamos a 9.'),
 ('h350', L(47), 0, None, 'h350', B, '350 feet, down at 4.', '350 pies, bajamos a 4.'),
 ('h300', L(50), 0, None, 'h300', B, '300 feet, down 3½, 47 forward.', '300 pies, bajamos a tres y medio, 47 hacia delante.'),
 ('h250', L(53), 0, None, 'h250', B, 'I got the shadow out there. 250, down at 2½, 19 forward.', 'Ya veo nuestra sombra. 250, bajamos a dos y medio, 19 hacia delante.'),
 ('h200', L(56), 0, None, 'h200', B, '11 forward. Coming down nicely. 200 feet, 4½ down.', '11 hacia delante. Bajamos muy bien. 200 pies, a cuatro y medio.'),
 ('h160', L(57), 0, None, 'h160', B, '160 feet, 6½ down. 5½ down, 9 forward. You\'re looking good.', '160 pies, bajamos a seis y medio. A cinco y medio, 9 hacia delante. Vas bien.'),
 ('h100', L(59), 0, None, 'h100', B, '100 feet, 3½ down, 9 forward.', '100 pies, bajamos a tres y medio, 9 hacia delante.'),
 ('h75', L(61), 0, None, 'h75', B, '75 feet, and it\'s looking good. Down a half, 6 forward.', '75 pies, y va bien. Bajamos a medio pie, 6 hacia delante.'),
 ('polvo', L(64), 0, None, 'h40', B, '40 feet, down 2½. Picking up some dust.', '40 pies, bajamos a dos y medio. Levantamos algo de polvo.'),
 ('h30', L(65), 0, None, 'h28', B, '30 feet, 2½ down. Shadow.', '30 pies, bajamos a dos y medio. La sombra.'),
 ('derecha', L(72), 0, None, 'h16', B, '4 forward, drifting to the right a little.', '4 hacia delante, nos vamos un poco a la derecha.'),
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
 ('orbita', 'go-for-orbit', 0, None, 'e:seco', A + ' y ' + M, 'Shutdown. — Shutdown right on time. We copy 101.4 by 103.6. — Apollo 11, this is Houston. You are confirmed Go for orbit.', 'Motor apagado. — A su hora. Os leemos 101,4 por 103,6 millas. — Apolo 11, confirmado: estáis en órbita.'),
 ('gotli', 'go-for-tli', 0, None, 'e:tli', C + ' y Houston', 'Apollo 11, this is Houston. You are Go for TLI. Over. — Apollo 11. Thank you.', 'Apolo 11, aquí Houston. Adelante para salir hacia la Luna. — Aquí Apolo 11. Gracias.'),
 ('igntli', 'tli-start', 0, None, 'e:reign', A + ' y Houston', 'Ignition. — We confirm ignition, and the thrust is Go.', 'Encendido. — Confirmamos encendido, y el empuje es correcto.'),
 ('paso', 'LEVA', 0, None, '', A, 'That\'s one small step for man, one giant leap for mankind.', 'Es un pequeño paso para un hombre, un gran salto para la humanidad.'),
]
os.makedirs(pub + '/audio', exist_ok=True)
for f in os.listdir(pub + '/audio'): os.remove(pub + '/audio/' + f)
out = []; tot = 0
for n, f, a, b, w, who, en, es in V:
    p = f'{src}/{f}.wav'; cut = ['-ss', str(a)] + (['-to', str(b)] if b else [])
    r = subprocess.run(['ffmpeg', '-v', 'info', *cut, '-i', p, '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    gain = min(14, -1.5 - float(re.search(r'max_volume: (-?[\d.]+)', r)[1])); o = f'{pub}/audio/{n}.mp3'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', *cut, '-i', p, '-af', f'volume={gain}dB', '-ar', '16000', '-ac', '1', '-b:a', '32k', '-map_metadata', '-1', o], check=True)
    d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', o], capture_output=True, text=True).stdout); tot += d
    out.append([n, round(d, 1), w, who, en, es])
open(pub + '/js/ui/voices-data.js', 'w').write('// Lo escribe tools/make-voices.py. [archivo, segundos, cuándo suena, quién habla, original, traducción]\nexport const VOICES = [\n' + ',\n'.join('  ' + json.dumps(x, ensure_ascii=False) for x in out) + ',\n];\n')
print(len(out), 'cortes,', round(tot), 's')
