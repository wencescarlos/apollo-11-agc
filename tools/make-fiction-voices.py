"""Voces ficticias para lo que nunca ocurrió: escribe public/audio/f_*.mp3 y public/js/ui/voices-fic-data.js.
Son voces sintéticas de catálogo, en castellano de España, con sonido de radio. No imitan a nadie de la tripulación ni de Houston.
Modelos de Piper davefx (CC0) y sharvard (CC BY 3.0, Aubanel, García Lecumberri y Cooke), de las publicaciones de sherpa-onnx, y Kokoro (Apache 2.0), con fonética de España.
Uso: python3 tools/make-fiction-voices.py carpeta-con-los-modelos   (necesita kokoro-onnx y ffmpeg; en la carpeta, también kokoro-v1.0.onnx y voices-v1.0.bin)."""
import json, os, subprocess, sys, zlib
import numpy as np
PUB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
VOICE = {'N': ('kokoro', 'em_santa', 1.08), 'H': ('davefx-medium', 0, 1.08), 'C': ('sharvard-medium', 0, 1.12), 'P': ('kokoro', 'em_alex', 1.08),
         'D': ('davefx-medium', 0, 1.0, 0.88), 'T': ('sharvard-medium', 0, 1.1, 1.09), 'M': ('kokoro', 'em_santa', 1.05, 0.94)} # el cuarto valor cambia el tono: hace otra persona de la misma voz
WHO = {'H': 'Houston', 'C': 'Comandante', 'P': 'Piloto', 'D': 'Director de vuelo', 'T': 'Control de la misión', 'M': 'Módulo de mando'}
# id, [(quién, lo que dice y lo que se ve en pantalla, cómo se escribe para que lo pronuncie bien, si cambia)]
L = [
 # --- Módulo lunar
 ('ign', [('C', 'Encendido. Al diez por ciento.'), ('H', 'Recibido, encendido.')]),
 ('thr', [('C', 'Pleno gas. Ahora sí que empuja.')]),
 ('nothr', [('P', 'Houston, seguimos al diez por ciento. Ya deberíamos ir a pleno gas.'), ('H', 'Recibido, lo vemos. Esperad.')]),
 ('radar', [('P', 'El radar ya ve el suelo. Tenemos altura.')]),
 ('noradar', [('H', 'No vemos que uséis el radar. Vuestra altura puede estar mal.'), ('P', 'Recibido. Lo vigilamos.')]),
 ('radarout', [('P', 'Hemos perdido el radar de aterrizaje.'), ('H', 'Recibido, sin radar. Fiaos de la ventanilla.')]),
 ('alarmok', [('P', 'Alarma de programa. Es la 1202.', 'Alarma de programa. Es la mil doscientos dos.'), ('H', 'La vemos. El guiado sigue en marcha. Continuad.')]),
 ('alarm1', [('P', 'Alarma de programa. 1201.', 'Alarma de programa. Mil doscientos uno.'), ('H', 'Recibido. El ordenador sigue pilotando. Continuad.')]),
 ('alarmagain', [('P', 'Otra vez la alarma.'), ('H', 'Recibido. Seguimos con vosotros.')]),
 ('alarmdead', [('P', 'Alarma de programa. 1202… ¡y el guiado se ha parado!', 'Alarma de programa. Mil doscientos dos. ¡Y el guiado se ha parado!'), ('H', '¿Podéis repetir?'), ('C', '¡Estamos sin guiado! ¡El ordenador ha abandonado el alunizaje!'), ('H', '¡Abortad! ¡Soltad la etapa de abajo y salid de ahí!')]),
 ('restart', [('P', '¡Luz de rearranque! El ordenador se ha reiniciado.'), ('H', 'Recibido. Ha seguido justo donde estaba.')]),
 ('restart2', [('P', 'Otro rearranque.'), ('H', 'Recibido. Aguanta bien. Seguid.')]),
 ('dead', [('C', 'Houston, la pantalla está en blanco. ¡Hemos perdido el ordenador principal!'), ('H', 'Recibido. Pasad al de reserva. Guiado en AGS.', 'Recibido. Pasad al de reserva. Guiado en a, ge, ese.')]),
 ('engine', [('C', '¡Se ha parado el motor! ¡No tenemos empuje!'), ('H', '¡Abortad! ¡Soltad la etapa de abajo!')]),
 ('lowthrust', [('C', 'El motor no me da todo el empuje.'), ('H', 'Recibido. Vemos poca presión en la cámara.')]),
 ('leak', [('P', 'El combustible baja muy deprisa. Creo que hay una fuga.'), ('H', 'Confirmado. No tenéis mucho tiempo.')]),
 ('jet', [('C', 'Algo nos empuja. Creo que hay un propulsor atascado.'), ('H', 'Recibido. Lo vemos disparar. El piloto automático lo está compensando.')]),
 ('gravity', [('H', 'Gastáis más combustible del previsto y no sabemos por qué.'), ('C', 'Aquí abajo todo parece más pesado.')]),
 ('p64', [('C', 'Programa 64. Ahí está el suelo.', 'Programa sesenta y cuatro. Ahí está el suelo.'), ('H', 'Recibido, 64.', 'Recibido, sesenta y cuatro.')]),
 ('p64high', [('C', '¿El 64 ya? Todavía estamos muy arriba.', '¿El sesenta y cuatro ya? Todavía estamos muy arriba.'), ('H', 'También lo vemos. Va adelantado.')]),
 ('p64low', [('C', 'Programa 64, por fin. ¡Y el suelo está muy cerca!', 'Programa sesenta y cuatro, por fin. ¡Y el suelo está muy cerca!')]),
 ('toofast', [('P', '¡Vamos demasiado rápido para esta altura!'), ('H', 'Lo vemos. Os recomendamos abortar. ¡Ya!')]),
 ('p65high', [('P', 'El ordenador cree que casi hemos llegado. ¡Y no! ¡Mira ahí fuera!'), ('C', 'Lo veo. Estamos demasiado altos.')]),
 ('p66', [('C', 'La tengo. Desde aquí piloto yo.'), ('H', 'Recibido. La nave es tuya.')]),
 ('fuel60', [('H', 'Os quedan sesenta segundos de combustible.')]), ('fuel30', [('H', 'Treinta segundos.')]),
 ('bingo', [('H', 'Se acaba el combustible. Posadla ya o abortad.')]),
 ('abort', [('C', '¡Abortamos! Programa 70.', '¡Abortamos! Programa setenta.'), ('H', 'Recibido, abortáis. Pleno empuje.')]),
 ('stage', [('C', '¡Abortamos! Hemos soltado la etapa de abajo.'), ('H', 'Recibido, separación. Volved a casa.')]),
 ('orbit', [('P', 'Motor apagado. Houston, ¿cómo lo veis?'), ('H', 'Tenéis una buena órbita. El módulo de mando irá a buscaros.')]),
 # --- En órbita, buscando al módulo de mando
 ('orbit2', [('P', 'Motor apagado. Houston, ¿cómo lo veis?'), ('H', 'Tenéis una buena órbita. Ya podéis ir a buscar al módulo de mando.')]),
 ('rrlock', [('P', '¡Lo tengo! El radar ha enganchado al módulo de mando.'), ('H', 'Recibido. Es una gran noticia.')]),
 ('rrspiral', [('P', 'No está donde esperábamos. La antena lo está buscando.'), ('C', 'Tranquilo. Aparecerá.')]),
 ('rrtimes', [('H', 'Tenemos las horas de vuestros encendidos. ¿Listos para copiar?'), ('P', 'Listos. Adelante, Houston.')]),
 ('rrphase', [('H', 'No podéis ir directos. Primero hay que cambiar la órbita y esperar a que se coloque delante.'), ('C', 'Entendido. No tenemos prisa.')]),
 ('rrcsi', [('C', 'Encendido con los propulsores. Hacia delante.'), ('P', 'Los números bajan. Bien. Ya casi. ¡Cero!')]),
 ('rrcdh', [('P', 'Segundo encendido.'), ('H', 'Recibido. Lo vemos muy limpio.')]),
 ('rrtpi', [('C', 'Vamos a por él.'), ('M', 'Os espero. No me muevo de aquí.')]),
 ('rrsee', [('P', '¡Ya lo veo! Una luz que parpadea.'), ('M', 'Y yo a vosotros. ¡Qué alegría!')]),
 ('rrbrake', [('P', 'Novecientos metros. Hay que frenar.'), ('C', 'Frenando.')]),
 ('rrnear', [('P', 'Cien metros, y despacio.'), ('M', 'Os veo perfectos.')]),
 ('rrdone', [('C', 'Houston, estamos parados a su lado.'), ('M', 'Bienvenidos a casa, chicos.'), ('H', 'Recibido. Aquí abajo respiramos todos.')]),
 ('noorbit', [('P', 'Motor apagado, justo en las cifras.'), ('H', '¡Negativo! Eso no es una órbita. Vais a chocar con la Luna. ¡Encended otra vez!')]),
 ('contact', [('P', '¡Luz de contacto!'), ('C', 'Motor apagado.')]),
 ('down', [('C', 'Houston, estamos abajo y a salvo.'), ('H', '¡Estupendo! Habéis asustado a mucha gente aquí abajo.')]),
 ('hard', [('C', 'Qué golpe. Algo se ha roto.'), ('H', 'Recibido. No os mováis y revisad la etapa de subida.')]),
 # --- El ordenador se equivoca, o nadie ha dado la orden
 ('navneg', [('P', '¡El ordenador dice que estamos bajo tierra! ¡Altura negativa!'), ('H', 'Se equivoca. No le hagáis caso. Mirad por la ventanilla.')]),
 ('v57', [('H', 'El radar ve el suelo, pero vuestro ordenador no lo usa. Teclead verbo cincuenta y siete.', 'El radar ve el suelo, pero vuestro ordenador no lo usa. Teclead verbo cincuenta y siete.'), ('P', 'Tienes razón. Se nos había pasado.')]),
 ('navoff', [('H', 'Vuestra altura no coincide con el radar. Hay cientos de metros de diferencia.'), ('C', 'Entonces, me fío del radar.')]),
 ('navdrift', [('H', 'Vuestra posición no cuadra con la nuestra. Creemos que la plataforma se está desviando.'), ('P', 'Aquí dentro, los números parecen normales.'), ('H', 'Ese es el problema.')]),
 ('noign', [('H', 'Ha pasado la hora del encendido y no vemos empuje.'), ('C', 'No hemos encendido. Seguimos en órbita.'), ('H', 'Recibido. Tendréis otra oportunidad dentro de dos horas.')]),
 ('nolift', [('H', 'Ha pasado la hora del despegue. ¿Qué ocurre?'), ('C', 'Nada. No hemos dado la orden.')]),
 ('gravlow', [('C', 'La nave casi no quiere bajar. Es como si pesáramos menos.'), ('H', 'Vuestros números no se parecen a los previstos. Estad atentos.')]),
 ('orbithigh', [('P', 'Motor apagado. Houston, ¿cómo lo veis?'), ('H', 'Vais demasiado rápidos. Os alejáis mucho de la Luna.')]),
 ('noburn', [('P', 'Ha pasado la hora del encendido.'), ('C', 'Nadie le ha dado permiso al ordenador. Pasamos de largo.')]),
 ('noburn2', [('P', 'Ha pasado la hora y el motor sigue callado.'), ('C', 'No le hemos dado permiso. Habrá que volver a intentarlo.')]),
 ('spscut', [('P', '¡Se ha parado antes de tiempo!'), ('C', 'Apunta la hora. Hay que volver a encenderlo.')]),
 ('jetcm', [('P', 'Un propulsor no para de disparar.'), ('C', 'Lo noto. El ordenador intenta compensarlo.')]),
 ('rtego', [('H', 'Volvéis a casa. Poned el programa treinta y siete.'), ('C', 'Recibido. Media vuelta.')]),
 ('rtedone', [('C', 'Motor parado. Ya caemos hacia la Tierra.'), ('H', 'Ha salido muy bien. Os esperamos.')]),
 # --- Cráteres y rocas
 ('crater', [('P', '¡Eso es un cráter! ¡Ahí no!'), ('C', 'Lo veo. Sigo hacia delante.')]),
 ('rocks', [('P', '¡Rocas! ¡Está lleno de rocas!'), ('C', 'Paso por encima.')]),
 ('clear', [('C', 'Ese sitio parece llano.'), ('P', 'Me gusta. Adelante.')]),
 ('fuelcrater', [('H', 'Os queda poco combustible.'), ('C', 'Necesito un poco más. Aún no hay dónde posarse.')]),
 ('hardcrater', [('C', 'Una pata ha caído en un cráter. Estamos muy inclinados.'), ('H', 'Recibido. No os mováis. Estudiamos si podéis despegar así.')]),
 ('hardrock', [('P', '¡Hemos dado contra una roca!'), ('H', 'Recibido. Mirad si pierde algo la etapa de abajo.')]),
 # --- El final del módulo lunar, ya vacío
 ('end1', [('T', 'Vuelo, ya no queda nadie dentro. La nave es nuestra.'), ('D', 'Bien. Mandadle el programa.')]),
 ('end2', [('T', 'Programa noventa y nueve en marcha. El ordenador lo ha aceptado.'), ('D', 'Adelante.')]),
 ('end3', [('T', 'Ya está girando. Obedece como si llevara un piloto dentro.')]),
 ('end4', [('T', 'Encendido. Cuatro propulsores.'), ('D', 'Lo veo. Está frenando.')]),
 ('end5', [('T', 'Corte automático, sin error. La órbita ya toca el suelo.'), ('D', 'Ha sido una buena nave.')]),
 ('end6', [('H', 'Vuestro módulo lunar está a punto de caer.'), ('C', 'Lo echaremos de menos. Nos trajo de vuelta.')]),
 ('end7', [('T', 'Señal perdida, a su hora.'), ('D', '¿Y los sismómetros?')]),
 ('end8', [('T', '¡Ahí está! Las agujas se mueven. La Luna suena como una campana.')]),
 # --- Desafíos con los programas de emergencia del MIT
 ('b1', [('H', 'Falcon, aquí Houston. Todo tranquilo por aquí. Echad un vistazo a los ángulos cuando podáis.'), ('C', 'Recibido, Houston.')]),
 ('b2', [('P', 'Oye, el tercer ángulo está subiendo. Y yo no he tocado nada.'), ('C', '¡La nave está girando sola!')]),
 ('b3', [('H', 'Es el lector, Falcon. El ordenador persigue un ángulo que no existe. Quitadle los propulsores, ya.')]),
 ('b4', [('C', 'Hecho, control apagado. La nave se queda quieta, pero el número sigue subiendo.'), ('H', 'Si llega a ochenta y cinco, el ordenador soltará la plataforma y os quedaréis sin norte. Tenemos un programa para esto. Dadnos unos segundos.')]),
 ('b5', [('H', 'Ahí va, Falcon. Veréis la luz de datos. No toquéis el teclado.')]),
 ('b6', [('H', 'Está dentro. Comprobad la dirección antes de lanzarlo.'), ('P', 'Lo estoy mirando.')]),
 ('b7', [('P', '¡Se ha quedado clavado en cero!'), ('H', '¡Aquí también lo vemos! Buen trabajo, Falcon.'), ('C', 'Decidle al que ha escrito eso que le debo una cena.')]),
 ('bhurry', [('P', '¡Cincuenta grados, y subiendo!')]),
 ('bhurry2', [('P', '¡Setenta! ¡No nos queda tiempo!')]),
 ('bfail', [('P', 'Se acabó. Hemos perdido la plataforma.'), ('H', 'Recibido, Falcon. Hoy no hay alunizaje. Sacad el telescopio: toca empezar por las estrellas.')]),
 ('ci1', [('P', '¡Houston, se han parado los tres lectores de ángulos!'), ('H', 'Lo vemos, Falcon. Esto lo hemos ensayado. Pasad el control al sistema de reserva.')]),
 ('ci2', [('C', 'Hecho. La nave está quieta.'), ('H', 'Bien. Ahora lanzad el programa. Él calculará los ángulos por vosotros.')]),
 ('ci3', [('H', 'Está en marcha. Sois los primeros que lo usan de verdad.'), ('C', 'Habría preferido ser el segundo.')]),
 ('ci4', [('H', 'Falcon, tenéis permiso para encender. Esta vez el botón lo pulsas tú.'), ('C', 'Tengo el dedo encima.')]),
 ('ci5', [('C', '¡Encendido!'), ('P', 'Diez por ciento. A mano y a ciegas. Mi madre no se lo va a creer.')]),
 ('ci6', [('P', 'Pleno gas. Ya tengo números. El ordenador dice hacia dónde apuntar.'), ('C', 'Tú me los cantas y yo los sigo.')]),
 ('ci7', [('H', 'Vuestro radar ya ve el suelo, y los datos son buenos. Podéis aceptarlo.'), ('P', 'Recibido, vamos a usarlo.')]),
 ('ci8', [('P', 'Ahí está el suelo. ¡Se endereza!'), ('H', 'No le deis permiso para cambiar de sitio, Falcon. Confundiría vuestra palanca con una orden.')]),
 ('ci9', [('P', 'El ordenador quiere posarse recto. Sigue así, que casi estamos.')]),
 ('gdown', [('C', 'Motor parado. Houston, el Falcon está en la Luna. Y todavía no me creo cómo.'), ('H', 'Aquí hay gente llorando, Falcon. Nadie había hecho eso fuera de un simulador.')]),
 ('gabort', [('C', 'No lo veo claro. Nos vamos de aquí con el sistema de reserva.'), ('H', 'Buena decisión. Os esperan arriba.')]),
 ('gok_a', [('P', 'Vas muy bien. Solo medio grado de error.')]), ('gok_b', [('P', 'Clavado. Sigue así.')]), ('gok_c', [('H', 'Desde aquí se os ve muy bien, Falcon.')]),
 ('goff_a', [('P', 'Te desvías un poco. Mira los números.')]), ('goff_b', [('P', 'Corrige un poco, y con calma.')]), ('goff_c', [('P', 'Unos grados más. Eso es.')]),
 ('gfar_a', [('P', '¡Te estás yendo! ¡Vuelve a los números!')]), ('gfar_b', [('H', 'Falcon, os estáis desviando mucho.')]), ('gfar_c', [('P', '¡No es ahí! ¡Busca la cruz!')]),
 ('n1', [('H', 'Endeavour, aquí Houston. Ayer se te quedó abierto un propulsor un par de segundos. Queremos que duermas con un vigilante.'), ('M', 'Me parece muy bien. ¿Qué vigilante?'), ('H', 'Un programa. Danos permiso para escribir en tu ordenador.')]),
 ('n2', [('H', 'Ya está dentro, Endeavour. Compruébalo y lánzalo.'), ('M', 'Voy a ello.')]),
 ('n3', [('M', 'Está contando. Un latido por segundo.'), ('H', 'Perfecto. Buenas noches, Endeavour.'), ('M', 'Buenas noches, Houston. Dejad una luz encendida.')]),
 ('n4', [('M', '¿Qué pasa? ¡Alarma maestra! ¡La nave está girando!'), ('H', 'Lo vemos, Endeavour. Hay un propulsor abierto. ¡Búscalo!')]),
 ('nqA', [('H', 'Baja la presión en el grupo A. Es uno de esos.', 'Baja la presión en el grupo a. Es uno de esos.')]), ('nqB', [('H', 'Baja la presión en el grupo B. Es uno de esos.', 'Baja la presión en el grupo be. Es uno de esos.')]),
 ('nqC', [('H', 'Baja la presión en el grupo C. Es uno de esos.', 'Baja la presión en el grupo ce. Es uno de esos.')]), ('nqD', [('H', 'Baja la presión en el grupo D. Es uno de esos.', 'Baja la presión en el grupo de. Es uno de esos.')]),
 ('nwrong', [('M', 'Ese no era. Sigue girando.')]),
 ('n5', [('M', '¡Ese era! Ya no empuja.'), ('H', 'Confirmado, está cerrado. Sujeta la nave y apaga la alarma cuando puedas.')]),
 ('n6', [('M', 'Ya está, silencio. Creo que no voy a poder dormir.'), ('H', 'Nosotros tampoco. Gran trabajo, Endeavour.')]),
 ('nslow', [('H', 'Endeavour, apaga los dieciséis. Todos. Ya averiguaremos cuál era.'), ('M', 'Todos fuera. Vaya noche.')]),
 ('nfail1', [('H', '¡Endeavour! ¡Endeavour, despierta! ¡Llevas minutos dando vueltas!'), ('M', '¿Qué? ¡Si no ha sonado nada!')]),
 ('nfail2', [('H', 'Para la nave como puedas, Endeavour. Luego miramos las estrellas y empezamos de cero.'), ('M', 'Recibido. La próxima vez no me acuesto sin el vigilante.')]),
 # --- Saturn V y nave de mando
 ('liftoff', [('C', '¡Despegue! El reloj está en marcha.'), ('H', 'Habéis librado la torre. Buena suerte.')]),
 ('out1', [('C', '¡Acabamos de perder un motor!'), ('H', 'Recibido, un motor menos. Seguid, los demás van bien.')]),
 ('out2', [('C', '¡Se ha ido otro!'), ('H', 'Vemos dos motores parados. Preparados para abortar.')]),
 ('blind', [('C', '¡Se ha encendido la luz de guiado del cohete!'), ('H', 'El Saturn se ha quedado ciego. Pasad el guiado a vuestro ordenador.')]),
 ('cmcguid', [('C', 'Pilotamos el Saturn desde aquí dentro.'), ('H', 'Recibido. De momento va bien.')]),
 ('zap', [('C', '¿Qué ha sido eso? ¡Se han encendido todas las luces!'), ('H', 'Esperad. El Saturn sigue recto.')]),
 ('tower', [('C', '¡Aborto! ¡Aborto! ¡La torre nos lleva!'), ('H', 'Recibido. Os vemos lejos del cohete.')]),
 ('aborthi', [('C', '¡Aborto! Nos hemos soltado del cohete.'), ('H', 'Recibido. Girad, con el escudo por delante. El rescate va de camino.')]),
 ('stage2', [('C', 'Separación. Y encendido de la segunda etapa.')]),
 ('cutgood', [('C', '¡Motor apagado!'), ('H', 'Lo habéis conseguido. Estáis en órbita.')]),
 ('cutlow', [('C', 'Motor apagado, a su hora.'), ('H', 'Negativo. Vais demasiado lentos. No estáis en órbita. ¡Separaos y usad vuestro motor!')]),
 ('cuthigh', [('C', 'Motor apagado. Se me ha hecho largo.'), ('H', 'Lo ha sido. El otro lado de vuestra órbita está demasiado alto.')]),
 ('nogo', [('H', 'No podéis salir hacia la Luna. Repito, no podéis salir.'), ('C', 'Entendido. Nos quedamos en órbita terrestre.')]),
 ('nosps', [('C', '¡Nada! ¡El motor no ha encendido!'), ('P', 'No frenamos. Vamos a pasar de largo.')]),
 ('eigs', [('P', 'Allá vamos. Empieza a pesar.')]), ('g8', [('C', '¡Más de ocho g! ¡Cuesta respirar!', '¡Más de ocho ges! ¡Cuesta respirar!')]),
 ('noroll', [('C', 'Los propulsores no responden. No puedo dirigirla.')]),
 ('drogue', [('P', 'Paracaídas de frenado fuera.')]), ('mains', [('P', '¡Tres paracaídas perfectos!')]),
 ('two', [('P', '¡Solo dos paracaídas! ¡Uno no se ha abierto!'), ('C', 'Con dos basta. Agarraos.')]),
 ('nochute', [('P', '¡Los paracaídas no se han abierto!')]),
 ('splash', [('C', '¡Al agua! Hemos amerizado.'), ('H', 'Bienvenidos a casa. El barco os tiene a la vista.')]),
 ('splashfar', [('C', 'Al agua. Aquí no se ve a nadie.'), ('H', 'Estáis muy lejos del barco. Esperad, los aviones van hacia allá.')]),
]
ALT = {12000: 'Doce mil', 9000: 'Nueve mil', 6000: 'Seis mil', 3000: 'Tres mil', 1500: 'Mil quinientos', 1000: 'Mil', 700: 'Setecientos', 500: 'Quinientos', 300: 'Trescientos', 200: 'Doscientos', 150: 'Ciento cincuenta', 100: 'Cien', 75: 'Setenta y cinco', 50: 'Cincuenta', 30: 'Treinta', 20: 'Veinte', 10: 'Diez', 5: 'Cinco'}
for n, t in ALT.items(): L.append((f'a{n}', [('P', (f'{n:,}'.replace(',', '.') if n > 9999 else str(n)) + ' metros.', t + ' metros.')]))

# --- Situaciones que nadie programó. Con el mismo nombre y una letra al final, son variantes: suena una distinta cada vez.
URGENT = set('b2 bhurry bhurry2 ci1 gfar n4 nfail1 sink brace tilt over spin cut dry gimbal nogimbal skip dockfast dockhit launchabort chutehand'.split()) # más deprisa, con el ruido de la cabina de fondo
N = [
 ('sink_a', [('P', '¡Demasiado rápido! ¡Frena, frena!')]), ('sink_b', [('P', '¡Más gas! ¡Nos vamos al suelo!')]), ('sink_c', [('H', 'Bajáis muy deprisa. ¡Frenad!'), ('C', '¡Eso intento!')]),
 ('brace_a', [('C', '¡Nos estrellamos!')]), ('brace_b', [('P', '¡No, no, no!')]), ('brace_c', [('P', '¡Agárrate!')]),
 ('tilt_a', [('P', '¡Estamos muy inclinados! ¡Endereza!')]), ('tilt_b', [('C', '¡No consigo enderezarla!')]), ('tilt_c', [('H', 'Vemos mucha inclinación. ¡Nivelad la nave!')]), ('over', [('P', '¡Nos hemos dado la vuelta!'), ('C', '¡Ya lo sé! ¡Sujétate!')]),
 ('spin_a', [('P', '¡Estamos girando! ¡Para el giro!')]), ('spin_b', [('C', '¡No puedo pararla!'), ('H', '¡Suelta la palanca! ¡Déjasela al ordenador!')]),
 ('drift_a', [('P', 'Vamos de lado. ¡Así no la poses!')]), ('drift_b', [('H', 'Todavía lleváis mucha velocidad horizontal.'), ('C', 'Lo veo. La estoy quitando.')]),
 ('climb_a', [('H', 'Estáis subiendo. ¿Va todo bien?'), ('C', 'Quería ver mejor el terreno.')]), ('climb_b', [('P', 'Subimos otra vez. Cuidado con el combustible.')]),
 ('hover_a', [('P', 'Llevamos mucho rato parados. Hay que bajar.'), ('C', 'Un momento. No me gusta ese suelo.')]), ('hover_b', [('H', 'Seguís sin bajar. Vigilad el combustible.')]),
 ('cut_a', [('P', '¡Has apagado el motor!'), ('C', '¡Ya lo sé! ¡Vuelve a encenderlo!')]), ('cut_b', [('H', 'No vemos empuje. ¿Qué ha pasado?'), ('P', '¡Motor parado!')]), ('dry', [('C', '¡Sin combustible! ¡El motor se ha parado!'), ('H', '¡Tenéis que abortar ya!')]),
 ('far', [('H', 'Os estáis alejando mucho del punto previsto.'), ('C', 'Lo sabemos. Busco un sitio más llano.')]), ('redes_a', [('C', 'Muevo el punto de alunizaje.'), ('H', 'Recibido. Lo vemos en las cifras.')]), ('redes_b', [('C', 'Ahí hay rocas. Me voy a otro sitio.')]),
 ('gimbal', [('P', '¡Luz de bloqueo de cardanes!'), ('H', '¡Cuidado! Si seguís girando, perderéis la plataforma.')]), ('nogimbal', [('P', 'Hemos perdido la plataforma. El ordenador ya no sabe hacia dónde miramos.')]), ('rcs', [('P', 'Queda muy poco en los propulsores.'), ('H', 'Recibido. Menos palanca y más paciencia.')]),
 ('recover_a', [('C', 'Ya la tengo. Está controlada.'), ('H', 'Recibido. Aquí hemos vuelto a respirar.')]), ('recover_b', [('P', 'Eso ha estado cerca.'), ('C', 'Demasiado.')]),
 ('advise_a', [('H', 'No nos gusta lo que vemos. Estad listos para abortar.')]), ('advise_b', [('D', 'Diles que aborten.'), ('H', 'Os recomendamos abortar. Repito: abortad.'), ('C', 'Todavía no.')]),
 ('work_a', [('H', 'Lo estamos mirando. Dadnos un minuto.'), ('C', 'No sé si tenemos un minuto.')]), ('work_b', [('T', 'Vuelo, esto no lo hemos visto nunca en las simulaciones.'), ('D', 'Pues pensad deprisa.')]), ('work_c', [('H', 'Olvidad lo demás. Vosotros, pilotad.')]),
 ('calm_a', [('H', 'De momento, todo correcto.'), ('P', 'Recibido.')]), ('calm_b', [('H', '¿Cómo lo veis ahí arriba?'), ('C', 'Movido, pero bien.')]), ('calm_c', [('P', 'Oxígeno y eléctrico, bien. Presión, bien.')]), ('calm_d', [('T', 'Vuelo, los datos llegan claros.'), ('D', 'Bien. Seguimos.')]),
 ('down_b', [('C', 'Estamos en la superficie. Motor apagado.'), ('H', 'Recibido, en la superficie. Buen trabajo, los dos.')]), ('downscary', [('C', 'Estamos abajo. No preguntéis cómo.'), ('H', 'No pensábamos preguntar. Nos alegra oíros.')]), ('downfar', [('C', 'Estamos abajo, aunque no donde queríais.'), ('H', 'Da igual. Ya os encontraremos en el mapa.')]), ('downdry', [('H', 'Os quedaba combustible para unos segundos.'), ('C', 'Entonces, ha sobrado.')]), ('stay', [('H', 'Tenéis permiso para quedaros. Revisad la nave.'), ('P', 'Recibido. Empezamos la lista.')]),
 ('hardtilt', [('P', 'Nos hemos quedado torcidos.'), ('H', '¿Cuánto?'), ('P', 'Bastante. Veo el suelo por mi ventanilla.')]), ('hardslide', [('P', '¡Hemos arrastrado una pata!'), ('C', 'Quieto todo el mundo. A ver si se sostiene.')]), ('hardfall', [('C', 'Hemos caído a plomo. Una pata ha cedido.'), ('H', 'Recibido. No os mováis.')]),
 ('hard2', [('H', '¿Estáis bien los dos?'), ('C', 'Magullados, pero enteros.'), ('H', 'Buscad fugas. Quizá tengáis que salir antes de tiempo.')]), ('hard3', [('D', '¿Pueden despegar así?'), ('T', 'Si la etapa de subida está entera, sí. Pero no me gusta el ángulo.')]),
 ('lost1_a', [('H', 'Aquí Houston. ¿Nos recibís? Contestad.')]), ('lost1_b', [('T', 'Vuelo, he perdido los datos. Todos.'), ('D', '¿Es la antena?'), ('T', 'No, señor. Se han cortado a la vez.')]), ('lost2', [('H', 'Aquí Houston. Si nos oís, probad con la otra antena. Esperamos.')]), ('lost3', [('H', '¿Los ves desde la órbita?'), ('M', 'Negativo, Houston. Los llamo y no contestan.')]), ('lost4', [('D', 'Atención, sala. Cerrad las puertas y guardad todos los datos. Que nadie llame fuera.')]), ('lost5', [('H', 'Seguimos aquí. Si nos oís, seguimos aquí.')]),
 ('abortlow', [('H', '¡Estáis muy bajos! ¡Arriba, arriba!')]), ('behind', [('H', 'Ya deberían haber salido de detrás de la Luna.'), ('T', 'Nada, vuelo. Ni una señal.')]),
 ('deadcm', [('C', '¡Se ha muerto el ordenador!'), ('H', 'Recibido. Tenéis los instrumentos de reserva. Seguid a mano.')]), ('blackout', [('H', 'Vamos a perderos unos minutos. Suerte.'), ('P', 'Nos vemos en el agua.')]), ('skip', [('C', '¡Rebotamos! ¡Nos vamos otra vez al espacio!'), ('P', '¡Dale la vuelta! ¡Fuerza hacia abajo!')]), ('chutehand', [('C', '¡Suéltalos a mano! ¡Otra vez!'), ('P', '¡No salen!')]),
 ('nosea1', [('H', 'Aquí Houston. ¿Nos recibís? El silencio de radio ya debería haber terminado.')]), ('nosea2', [('T', 'Vuelo, el portaaviones no los ve. Ni en el radar ni en el cielo.')]),
 ('launchabort', [('H', '¡Aborto! ¡Aborto! ¡Girad la palanca!')]), ('launchlost', [('T', 'Vuelo, no hay señal. El radar ve muchos trozos.'), ('D', '¿Ha salido la torre de escape?'), ('T', 'No la vemos.')]), ('tlishort', [('C', 'El motor se ha parado antes de tiempo.'), ('H', 'No tenéis velocidad para llegar a la Luna. Preparamos el regreso.')]),
 ('dockfast', [('P', '¡Vas muy rápido! ¡Frena!')]), ('dockoff', [('P', 'Nos estamos desviando. Corrige.')]), ('docked', [('C', '¡Captura! La tenemos.'), ('H', 'Recibido. Buen enganche.')]), ('dockhit', [('P', '¡Hemos chocado! ¡Perdemos presión!')]),
]
L += N
# Llamadas con el nombre de la nave: van delante de otra frase
SHIPS = {'eagle': 'Eagle', 'intrepid': 'Intrepid', 'aquarius': 'Aquarius', 'antares': 'Antares', 'falcon': 'Falcon', 'orion': 'Orion', 'challenger': 'Challenger', 'columbia': 'Columbia', 'apolo8': 'Apolo 8', 'gumdrop': 'Gumdrop', 'charlie': 'Charlie Brown', 'yankee': 'Yankee Clipper', 'odyssey': 'Odyssey', 'kitty': 'Kitty Hawk', 'endeavour': 'Endeavour', 'casper': 'Casper', 'america': 'América'}
for k, n in SHIPS.items(): L += [('h_' + k, [('H', n + ', aquí Houston.')]), ('s_' + k, [('C', 'Houston, aquí ' + n + '.')])]

SR = 22050
def beep(f): n = int(.22 * SR); t = np.arange(n) / SR; return .13 * np.sin(2 * np.pi * f * t) * np.minimum(1, np.minimum(t, .22 - t) / .01)
def voices(base):
    import espeakng_loader, onnxruntime as ort, re
    from phonemizer.backend import EspeakBackend
    from phonemizer.backend.espeak.wrapper import EspeakWrapper
    EspeakWrapper.set_library(espeakng_loader.get_library_path())
    if hasattr(EspeakWrapper, 'set_data_path'): EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
    es = EspeakBackend('es', preserve_punctuation=True, with_stress=True)
    def one(name, sid, speed):
        if name == 'kokoro':
            from kokoro_onnx import Kokoro
            k = Kokoro(base + '/kokoro-v1.0.onnx', base + '/voices-v1.0.bin')
            def tell(x): y, r = k.create(x, voice=sid, speed=speed, lang='es'); y = np.asarray(y, float); return np.interp(np.arange(0, len(y) / r, 1 / SR), np.arange(len(y)) / r, y)
            return tell
        d = f'{base}/vits-piper-es_ES-{name}/es_ES-{name}.onnx'; cfg = json.load(open(d + '.json')); net = ort.InferenceSession(d); M = cfg['phoneme_id_map']; inf = cfg['inference']; many = cfg['num_speakers'] > 1; ort.set_seed(11)
        def say(x):
            out = []
            for f in re.findall(r'[^.!?…]+[.!?…]*', x): # frase a frase, como hace Piper
                if not f.strip(' ¡¿'): continue
                ids = M['^'] + M['_'] + [i for c in es.phonemize([f.strip()], strip=True)[0] for i in (M[c] + M['_'] if c in M else [])] + M['$']
                feed = {'input': np.array([ids], np.int64), 'input_lengths': np.array([len(ids)], np.int64), 'scales': np.array([inf['noise_scale'], inf['length_scale'] / speed, inf['noise_w']], np.float32)}
                if many: feed['sid'] = np.array([sid], np.int64)
                out += [net.run(None, feed)[0].squeeze().astype(float), np.zeros(int(.12 * cfg['audio']['sample_rate']))]
            y = np.concatenate(out[:-1]); r = cfg['audio']['sample_rate']; return np.interp(np.arange(0, len(y) / r, 1 / SR), np.arange(len(y)) / r, y)
        return say
    def other(say, pitch): return lambda x: (lambda y: np.interp(np.arange(0, len(y) - 1, pitch), np.arange(len(y)), y))(say(x)) # más grave o más aguda
    done = {}
    def person(v):
        if v[:3] not in done: done[v[:3]] = one(*v[:3])
        return other(done[v[:3]], v[3]) if len(v) > 3 else done[v[:3]]
    return {k: person(v) for k, v in VOICE.items()}
SPOKEN = [('Houston', 'Jiúston'), ('Eagle', 'Íguel'), ('Charlie', 'Charli'), ('Falcon', 'Fálcon'), ('Challenger', 'Chálenyer'), ('Hadley', 'Jádli'), ('Intrepid', 'Íntrepid'), ('Aquarius', 'Acuárius'), ('Orion', 'Oráion'), ('Gumdrop', 'Gámdrop'), ('Charlie Brown', 'Charli Braun'), ('Yankee Clipper', 'Yanqui Clíper'), ('Odyssey', 'Ódisi'), ('Kitty Hawk', 'Quiti Joc'), ('Endeavour', 'Endévor'), ('Casper', 'Cásper'), ('Jim', 'Yim'), ('Gene', 'Yin'), ('SCE', 'ese ce e'), ('NCE', 'ene ce e'), ('P64', 'pe sesenta y cuatro'), ('16 68', 'dieciséis sesenta y ocho')]
def spoken(x):
    import re
    for a, b in SPOKEN: x = re.sub(r'\b' + a + r'\b', b, x)
    return re.sub(r'(\d)\.(\d{3})\b', r'\1\2', x)
def length(dst): return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', dst], capture_output=True, text=True).stdout)
def trim(s): on = np.flatnonzero(abs(s) > .01); return s[max(0, on[0] - 500):on[-1] + 1500]
def render(dst, turns, say, longest=None, stress=False):
    """Genera una conversación con sonido de radio. turns: [(voz, frase)]. Un «|» en la frase marca dónde acaba la cifra: devuelve en qué segundo cae. longest: si dura más, se acelera un poco."""
    a = []; mark = None; at = .08
    for w, x in turns:
        s = trim(say[w](spoken(x.replace('|', '')))); pre = 0
        if '|' in x:
            p, q = x.split('|'); d = [len(trim(say[w](spoken(y)))) if any(c.isalnum() for c in y) else 0 for y in (p, q)]; pre = d[0] / (d[0] + d[1]) * len(s) / SR
        s = s / (max(.05, np.sqrt(np.mean(s[abs(s) > .02] ** 2))) / .16); lead = .31 if w == 'H' else 0
        if '|' in x: mark = at + lead + pre
        if w == 'H': s = np.concatenate([beep(2525), np.zeros(int(.09 * SR)), s, np.zeros(int(.07 * SR)), beep(2475)])
        if stress and w in 'CP': # la cabina: el motor retumba por la estructura
            z = np.random.default_rng(len(s)).normal(0, 1, len(s) + 400); s = s * 1.12 + np.convolve(z, np.ones(24) / 24, 'same')[:len(s)] * .16
        a += [s, np.zeros(int((.12 if stress else .3) * SR))]; at += len(s) / SR + (.12 if stress else .3)
    s = np.concatenate([np.zeros(int(.08 * SR))] + a[:-1] + [np.zeros(int(.12 * SR))]); fast = 1.05 if stress else 1 if not longest else min(1.22, max(1, len(s) / SR / longest))
    r = np.random.default_rng(zlib.crc32(os.path.basename(dst)[2:-4].encode())); s = np.tanh(s * 1.5) * .66 + r.normal(0, .009, len(s)); n = np.arange(len(s)); s *= np.minimum(1, np.minimum(n, n[::-1]) / (.03 * SR))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'atempo={fast:.3f},highpass=f=280,highpass=f=280,lowpass=f=3500,lowpass=f=3500,acompressor=threshold=-20dB:ratio=3:attack=4:release=90,loudnorm=I=-17:TP=-2:LRA=6', '-ar', '16000', '-b:a', '32k', dst], input=s.astype('<f4').tobytes(), check=True)
    return length(dst), mark and mark / fast
def main():
    say = voices(sys.argv[1]); out = []; only = set(sys.argv[2:]); new = only == {'nuevas'}
    for i, turns in L:
        dst = f'{PUB}/audio/f_{i}.mp3'
        n = length(dst) if only and (new or i not in only) and os.path.exists(dst) else render(dst, [(t[0], t[2] if len(t) > 2 else t[1]) for t in turns], say, stress=i.split('_')[0] in URGENT)[0]
        who = list(dict.fromkeys(WHO[t[0]] for t in turns)); out.append(['f_' + i, round(n, 1), 'f', ' y '.join([', '.join(who[:-1]), who[-1]] if len(who) > 1 else who) + ' (voz ficticia)', ' — '.join(t[1] for t in turns), '', 0, [WHO[t[0]] + ' (voz ficticia)' for t in turns]])
    open(PUB + '/js/ui/voices-fic-data.js', 'w', encoding='utf8').write('// Lo escribe tools/make-fiction-voices.py. Voces sintéticas: nadie dijo esto. [archivo, segundos, clase, quién habla, lo que dice, -, -, quién dice cada parte]\nexport const FICTION = [\n' + ''.join('  ' + json.dumps(x, ensure_ascii=False) + ',\n' for x in out) + '];\n'); print(len(out), 'voces,', round(sum(x[1] for x in out)), 's')
if __name__ == '__main__': main()
