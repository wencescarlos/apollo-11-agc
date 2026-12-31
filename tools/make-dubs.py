"""Doblaje al castellano de las grabaciones originales, con las mismas voces sintéticas de make-fiction-voices.py: escribe public/audio/d_*.mp3 y public/js/ui/voices-dub-data.js.
Traduce lo que se dijo de verdad y pasa las medidas a metros. No imita la voz de nadie. El «|» marca dónde acaba la cifra que se compara con la nave.
Uso: python3 tools/make-dubs.py carpeta-con-los-modelos [solo-estos…]"""
import importlib, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); V = importlib.import_module('make-fiction-voices')
# N comentarista, H Houston, C comandante, P el otro piloto
D = {
 'antena': 'H Probad la antena de alta ganancia. Cabeceo 212, guiñada 37. — P Creo que ya os tengo por ella.',
 't2m20': 'N Dos minutos y 20 segundos. Todo va bien. Altitud, unos 14.300 metros.|',
 'tension': 'P La tensión alterna fluctúa un poco. — H Aquí se ve bien. Seguís bien a los tres minutos.',
 'go4': 'H Eagle, aquí Houston. Adelante. A los cuatro minutos, seguís adelante.', 'continuar': 'H Adelante para continuar el descenso.',
 'h40000': 'N Altitud, 12.200 metros.| — H Eagle, aquí Houston. Hemos perdido los datos un momento. Seguís bien.',
 'radar': 'P El radar ha enganchado bien.', 'luzalt': 'P Se ha apagado la luz de altitud.', 'deltah': 'P La diferencia de altura es de menos 880 metros.',
 'tierra': 'P Tenemos la Tierra justo delante de la ventanilla.', 'h33500': 'N Buenos datos del radar. Altitud, 10.200 metros.|',
 'alarma1': 'C Alarma de programa. — H Aquí se ve bien. — C Es una 1202. — P 1202.', 'alarma2': 'C Decidnos qué es la alarma 1202. — H Recibido. Seguimos adelante con esa alarma.',
 'misma': 'P La misma alarma. Parece salir cuando tenemos un 16 68 en pantalla. — H Recibido.', 'copiada': 'H Recibido. 1202. La vemos.', 'a1201': 'P 1201. — H Recibido, alarma 1201. Adelante. Es del mismo tipo. Adelante.',
 'seis25': 'H A los seis minutos y 25 segundos, bajará la potencia.', 'h27000': 'N Seguimos adelante. Altitud, 8.200 metros.|',
 'vigila': 'H Eagle, aquí Houston. Vigilamos vuestra diferencia de altura. — P Baja de maravilla.', 'bien': 'H Recibido. La diferencia de altura nos parece bien.',
 'gases': 'P Baja la potencia. — C A su hora. — P Se nota aquí dentro cuando baja. Mejor que en el simulador.',
 'v1200': 'N La velocidad ha bajado a 366 metros por segundo.| — H Os vemos estupendamente, Eagle.',
 'antena2': 'P Sigo con la antena a mano. Puede que perdamos señal al inclinarnos. — P Parece que aguanta. — H Recibido. Buenos datos.',
 'h16300': 'N Siete minutos y medio de encendido. Altitud, 4.970 metros.|', 'monitor': 'H Eagle, aquí Houston. Poned el indicador en el depósito 2.', 'h13500': 'C Paso al 2. — N Altitud, 4.115 metros.|',
 'v760': 'N Corrección: la velocidad es de 232 metros por segundo.| — H Treinta segundos para P64.', 'h9200': 'N Altitud, 2.800 metros.| — H Ocho minutos y medio. Vais de maravilla.',
 'p64': 'N Baja a 39 metros por segundo.| — H Recibido.', 'nueve': 'H Eagle, vais de maravilla. Casi nueve minutos.', 'h5200': 'N Estamos en la fase de aproximación. Todo va bien. Altitud, 1.585 metros.|',
 'go': 'N Altitud, 1.280 metros.| — H Eagle, aquí Houston. Adelante para aterrizar.', 'h3000': 'P Recibido. Adelante para aterrizar. 914 metros.|', 'h2000': 'P 610 metros.| Al AGS. 47 grados.',
 'h1600': 'N Altitud, 488 metros.|', 'h1400': 'N 427 metros,| y todo sigue muy bien.', 'h700': 'P 213 metros,| bajando a 6,4. 33 grados.', 'h600': 'P 183 metros,| bajando a 5,8.',
 'h540': 'P 165 metros,| bajando a 9. A 4,6.', 'h400': 'P 122 metros,| bajando a 2,7.', 'h350': 'P 107 metros,| bajando a 1,2.', 'h300': 'P 91 metros,| bajando a 1,1. 14 adelante.',
 'h250': 'P Ya veo nuestra sombra. 76 metros,| bajando a 0,8. 5,8 adelante.', 'h200': 'P 3,4 adelante. Bajamos muy bien. 61 metros,| a 1,4.', 'h160': 'P 49 metros,| bajando a 2. A 1,7. 2,7 adelante. Vas bien.',
 'h100': 'P 30 metros,| bajando a 1,1. 2,7 adelante.', 'h75': 'P 23 metros,| y va bien. Bajando a 0,15. 1,8 adelante.', 'polvo': 'P 12 metros,| a 0,8. Levantamos algo de polvo.', 'h30': 'P 9 metros,| a 0,8. La sombra.',
 'derecha': 'P 1,2 adelante,| nos vamos un poco a la derecha.', 'cantidad': 'P Cinco por ciento.| Luz de combustible.', 'f60': 'H Sesenta segundos.', 'f30': 'H Treinta segundos.',
 'contacto': 'P Luz de contacto. — P Motor parado. Palanca fuera del centro. Los dos controles, en automático. Mando del motor de descenso, apagado. Motor, desarmado. 413, dentro.',
 'aguila': 'H Os vemos abajo, Eagle. — C Houston, aquí Base Tranquilidad. El Eagle ha aterrizado. — H Recibido, Tranquilidad. Os vemos en el suelo. Tenéis aquí a unos cuantos a punto de ponerse azules. Ya respiramos otra vez. Muchas gracias.',
 'cuenta': 'N 30 segundos y contando. Los astronautas dicen que va bien. — N Menos 25 segundos. — N 20 segundos y contando. — N Menos 15 segundos. El guiado ya es interno.',
 'giro': 'C Recibido. Tenemos programa de alabeo. — H Recibido, alabeo.', 'girado': 'C Alabeo terminado y cabeceo en marcha.', 'minuto': 'H Apolo 11, aquí Houston. Todo bien al minuto.', 'charlie': 'H Atentos al modo 1 Charlie. ¡Ya! Modo 1 Charlie.',
 'etapas': 'H Apolo 11, aquí Houston. Adelante para separar la etapa.', 'interior': 'C Motor central apagado. — H Confirmado, motor central apagado.', 'segunda': 'C Separación. Y encendido.',
 'empuje': 'H Once, aquí Houston. Empuje correcto en todos los motores. Vais bien. — C Recibido. Os oímos alto y claro, Houston.', 'visual': 'C Houston, os informamos de que hoy las vistas son excelentes. — H Once, aquí Houston. Vuestro guiado ha convergido. Vais bien.',
 'cuatro': 'H Once, aquí Houston. Adelante a los cuatro minutos.', 'cinco': 'H Once, aquí Houston. Adelante a los cinco minutos. — C Recibido. El Once sigue.', 'coi': 'H Atentos. ¡Ya! La tercera etapa sola ya puede llegar a órbita.',
 'orbita': 'C Motor apagado. — H Apagado a su hora. Os leemos 188 por 192 kilómetros. — H Apolo 11, aquí Houston. Confirmado: estáis en órbita.', 'gotli': 'H Apolo 11, aquí Houston. Adelante para salir hacia la Luna. — P Aquí Apolo 11. Gracias.', 'igntli': 'C Encendido. — H Confirmamos encendido, y el empuje es correcto.',
 'paso': 'C Es un pequeño paso para un hombre, un gran salto para la humanidad.',
 'a8torre': 'N Cero. ¡Allá va! — N ¡Despegue! — N Hemos librado la torre.', 'a10gotli': 'H Recibido, Diez. Adelante para salir hacia la Luna. La tercera etapa va como estaba previsto.', 'a10seco': 'C ¡Motor apagado! — H Recibido, apagado.',
 'a12torre': 'C Tengo cabeceo y alabeo, y esta criatura va lanzada.', 'a12luces': 'C Tengo tres luces de células de combustible, una del bus de alterna, células desconectadas, sobrecarga en los buses 1 y 2, y los buses principales A y B fuera.',
 'a12sce': 'H Apolo 12, aquí Houston. Probad el SCE en auxiliar. — C ¿NCE en auxiliar? — H SCE. SCE en auxiliar.', 'a12contacto': 'P ¡Luz de contacto! — C ¡Magnífico! — P ¡Precioso!',
 'a13treinta': 'H Trece, aquí Houston. Todo bien a los 30 segundos. — C Alabeo completo, y cabeceando.',
 'a13central': 'N El motor central se ha parado un poco antes de tiempo. Seguimos con los cuatro exteriores. — C Houston, ¿qué pasa con el motor 5? — H Jim, aquí Houston. No sabemos por qué se ha parado antes, pero los demás van bien y podéis seguir.',
 'a13tanques': 'H Trece, una cosa más, cuando podáis. Queremos que remováis los tanques criogénicos.', 'a13problema': 'C Houston, hemos tenido un problema. Tensión baja en el bus principal B. — H Recibido. Tensión baja en el B.',
 'a13golpe': 'P Hemos oído un estallido bastante fuerte a la vez que saltaban las alarmas.', 'a13busa': 'P Ahora también marca tensión baja en el bus principal A.', 'a13gas': 'C Estamos soltando algo al espacio. — H Recibido. Estáis perdiendo gas.',
 'a13kranz': 'H Bien, que todo el mundo mantenga la calma. Seguimos con el módulo lunar acoplado, y está sano. Si hay que volver a casa, puede hacer buena parte del camino.', 'a13peor': 'H Resolvamos el problema, pero sin empeorarlo por andar adivinando.',
 'a14despegue': 'N Cero. ¡Allá va! ¡Despegue! El Apolo 14 ha despegado, tres minutos después de la hora.', 'a14orbita': 'H Catorce, aquí Houston. El cohete está asegurado y vuestra órbita es buena. — C Recibido, estupendo.',
 'a14contacto': 'P ¡Contacto! — C Parado. — C Estamos en la superficie. — P Ha sido precioso.', 'a14paso': 'C Ha sido un camino muy largo, pero aquí estamos.',
 'a15despegue': 'N Todos los motores en marcha. ¡Allá va! ¡Despegue! Son las 9 y 34 en la costa este. La torre queda atrás. — C Y tenemos alabeo.', 'a15contacto': 'P ¡Contacto! — C ¡Pum! — C Houston, el Falcon está en la llanura de Hadley. — H Recibido, Falcon.',
 'a15paso': 'C Aquí de pie, entre las maravillas de lo desconocido de Hadley, comprendo una verdad fundamental de nuestra naturaleza. El ser humano tiene que explorar.',
 'a16despegue': 'N Allá va, ¡despegue! Los brazos se apartan, el Saturn se levanta de la rampa y gana empuje. Hemos librado la torre.', 'a16contacto': 'C ¡Contacto! ¡Parado! — C ¡Fantástico! ¡Don Precisión la ha clavado en las llanuras de Descartes! — H Igual que en el simulador volante. Pan comido.',
 'a17despegue': 'N Despegue, y lo ilumina todo. Parece de día aquí, en el Centro Espacial Kennedy, mientras el Saturn se aleja de la rampa. Ya ha librado la torre.', 'a17bravo': 'H Ya. Modo 1 Bravo. — C Recibido, 1 Bravo. Todo bien al minuto. — H Vais estupendamente, Gene, justo en la línea.',
 'a17contacto': 'P ¡Contacto! — C Parada, pulsado. Motor parado. — C Houston, ¡el Challenger ha aterrizado!',
}
V.SPOKEN += [('Kennedy', 'Quénedi'), ('9 y 34', 'nueve y treinta y cuatro'), ('Descartes', 'Decart')]
def main():
    js = V.PUB + '/js/ui/voices-data.js'; orig = {m[0]: float(m[1]) for m in re.findall(r'^  \["(\w+)", ([\d.]+)', open(js, encoding='utf8').read(), re.M)}; assert set(orig) == set(D), set(orig) ^ set(D)
    say = V.voices(sys.argv[1]); only = set(sys.argv[2:]); out = V.PUB + '/js/ui/voices-dub-data.js'; old = dict(re.findall(r'^  (\w+): (.*),$', open(out, encoding='utf8').read(), re.M)) if only else {}; rows = []
    for i, x in D.items():
        turns = [(t[0], t[2:]) for t in x.split(' — ')]
        if only and i not in only and i in old: rows.append(f'  {i}: {old[i]},\n'); continue
        n, at = V.render(f'{V.PUB}/audio/d_{i}.mp3', turns, say, max(1.6, orig[i])); rows.append(f'  {i}: {json.dumps([round(n, 1), " — ".join(t[1] for t in turns).replace("|", "")] + ([round(at, 2)] if at else []), ensure_ascii=False)},\n')
        if n > orig[i] + 1: print(i, 'dura', round(n, 1), 'y el original', orig[i])
    open(out, 'w', encoding='utf8').write('// Lo escribe tools/make-dubs.py: doblaje con voces sintéticas de lo que se dijo de verdad. id: [segundos, lo que dice, segundo en que acaba la cifra]\nexport const DUBS = {\n' + ''.join(rows) + '};\n'); print(len(rows), 'doblajes')
if __name__ == '__main__': main()
