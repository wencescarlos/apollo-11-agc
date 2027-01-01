import { PIONEERS, best, openPioneer } from './pioneer.js';
/*
 * «El camino a la Luna»: del Sputnik al Apolo 11, qué falló y qué se aprendió, con los dos discursos de Kennedy.
 * Los vídeos son de la NASA, de dominio público, y se cargan de Internet Archive y de Wikimedia Commons al pulsarlos.
 */
const WM = 'https://upload.wikimedia.org/wikipedia/commons/transcoded/1/16/President_Kennedy%27s_Speech_at_Rice_University.ogv/President_Kennedy%27s_Speech_at_Rice_University.ogv';
/** cues: [segundo del vídeo, texto, grabación]. */
const TALKS = {
  congreso: { title: 'La promesa', when: '25 de mayo de 1961, ante el Congreso', src: [['https://archive.org/download/NIX-LV-1998-00007/LV-1998-00007.mp4', 'video/mp4']], from: 0, to: 20.4, cues: [[0.6, 'Creo que esta nación debe comprometerse a alcanzar esta meta, antes de que acabe la década: llevar a un hombre a la Luna y devolverlo sano y salvo a la Tierra.', 'k_61']],
    note: 'Estados Unidos solo llevaba quince minutos de experiencia en el espacio: los de Alan Shepard, tres semanas antes.', credit: ['NASA Langley, en Internet Archive', 'https://archive.org/details/NIX-LV-1998-00007'] },
  rice: { title: '«Elegimos ir a la Luna»', when: '12 de septiembre de 1962, en la Universidad Rice, en Houston', src: [[WM + '.360p.vp9.webm', 'video/webm; codecs="vp9, opus"'], [WM + '.360p.mpeg4.mov', 'video/quicktime']], from: 527.3, to: 585.5, cues: [[527.6, 'Pero ¿por qué la Luna?, preguntan algunos. ¿Por qué elegir esa meta? También podrían preguntar por qué subir la montaña más alta.', 'k_1'], [537.6, '¿Por qué, hace 35 años, cruzar el Atlántico en avión? ¿Por qué juega Rice contra Texas?', 'k_2'], [543.5, 'Elegimos ir a la Luna.', 'k_3'], [551, 'Elegimos ir a la Luna en esta década, y hacer todo lo demás,', 'k_4'], [558.9, 'no porque sea fácil, sino porque es difícil;', 'k_5'], [562.6, 'porque esa meta servirá para organizar y medir lo mejor de nuestras energías y de nuestra capacidad;', 'k_6'], [570.1, 'porque es un desafío que estamos dispuestos a aceptar, y que no queremos aplazar.', 'k_7'], [577, 'Un desafío que pensamos ganar.', 'k_8']],
    note: 'Lo de Rice contra Texas lo escribió a mano sobre el discurso. Era un guiño al público: los dos equipos de fútbol eran grandes rivales.', credit: ['NASA, en Wikimedia Commons', 'https://commons.wikimedia.org/wiki/File:President_Kennedy%27s_Speech_at_Rice_University.ogv'] },
};
/** [fecha, título, qué pasó, qué se aprendió, { clase, juego, vuelo }] */
const ROAD = [
  ['Salir de la Tierra'],
  ['4 oct 1957', 'Sputnik 1', 'La Unión Soviética pone en órbita el primer satélite. Una esfera de 84 kilos que solo sabe emitir pitidos.', 'Se puede llegar a la órbita. Y los soviéticos van por delante.'],
  ['31 ene 1961', 'Ham', 'Un chimpancé vuela 16 minutos en una Mercury y trabaja con dos palancas durante todo el viaje. El cohete corre demasiado y cae lejos.', 'Se puede pensar y moverse sin peso.'],
  ['12 abr 1961', 'Yuri Gagarin', 'Primer ser humano en el espacio. Una vuelta a la Tierra en 108 minutos, a bordo de la Vostok 1.', 'Una persona aguanta el despegue, la órbita y el regreso.', { k: 'rojo' }],
  ['5 may 1961', 'Alan Shepard, Freedom 7', 'El primer estadounidense. Sube a 187 kilómetros y cae al Atlántico: 15 minutos, sin llegar a dar la vuelta al planeta.', 'La cápsula se puede manejar a mano.'],
  ['talk', 'congreso'],
  ['21 jul 1961', 'Gus Grissom, Liberty Bell 7', 'El vuelo sale perfecto. Ya en el agua, la escotilla salta antes de tiempo, la cápsula se inunda y se hunde a casi cinco mil metros. Grissom está a punto de ahogarse.', 'La misión no acaba al tocar el agua. Nacen los collarines flotantes que has visto en los Apolos.', { k: 'mal', game: 'lb7' }],
  ['20 feb 1962', 'John Glenn, Friendship 7', 'Tres vueltas a la Tierra. Una señal avisa de que el escudo térmico está suelto. Era falsa, pero nadie lo supo hasta el final.', 'En órbita también se pueden tomar decisiones con calma.'],
  ['talk', 'rice'],
  ['15 may 1963', 'Gordon Cooper, Faith 7', 'Día y medio en el espacio. Falla casi todo lo eléctrico, y Cooper vuelve con las manos, un reloj y unas marcas en la ventanilla.', 'Hace falta un plan para cuando se apague todo. El Apolo 13 lo agradecerá.'],
  ['Aprender a viajar'],
  ['18 mar 1965', 'Alexéi Leónov', 'Primer paseo espacial: 12 minutos. El traje se hincha tanto que no cabe por la escotilla, y tiene que soltar aire para entrar.', 'Salir es fácil. Trabajar fuera y volver, no.', { k: 'rojo' }],
  ['23 mar 1965', 'Gemini 3', 'Grissom vuelve a volar, ahora con John Young. Por primera vez, una tripulación cambia su órbita.', 'Ya no solo se cae: se pilota. Lleva un ordenador a bordo.'],
  ['3 jun 1965', 'Gemini 4', 'Ed White flota 23 minutos fuera de la nave. Antes, McDivitt intenta acercarse a su propio cohete, y cuanto más acelera, más se aleja.', 'En órbita, acelerar hacia algo te aparta de ello.'],
  ['ago 1965', 'Gemini 5', 'Ocho días, lo que se tarda en ir a la Luna y volver. Estrena las células de combustible.', 'Se puede fabricar electricidad, y agua, durante una semana.'],
  ['15 dic 1965', 'Gemini 6 y Gemini 7', 'Dos naves se encuentran en órbita y se ponen a 30 centímetros. La 7, además, pasa dos semanas en el espacio.', 'Encontrarse es posible, con un ordenador. Sin eso, el Eagle no habría podido volver.', { game: 'g6' }],
  ['16 mar 1966', 'Gemini 8', 'Armstrong y Scott logran el primer acoplamiento. Media hora después, un propulsor atascado los hace girar casi una vuelta por segundo.', 'Acoplarse funciona. Y Armstrong no pierde la cabeza.', { k: 'mal', game: 'g8' }],
  ['1966', 'Surveyor y Lunar Orbiter', 'Una sonda se posa en la Luna con suavidad, y otras la fotografían entera desde arriba.', 'El suelo aguanta. Ya hay mapas para elegir dónde bajar.'],
  ['nov 1966', 'Gemini 12', 'Buzz Aldrin trabaja fuera cinco horas y media en tres salidas. Había ensayado bajo el agua, en una piscina.', 'Con asideros, calma y ensayo, se puede trabajar en el vacío.'],
  ['El precio'],
  ['27 ene 1967', 'Apolo 1', 'Gus Grissom, Ed White y Roger Chaffee mueren en la rampa, en un ensayo. Un incendio, con la cabina llena de oxígeno puro y una escotilla que se abría hacia dentro.', 'La nave se rediseña: escotilla que se abre hacia fuera en segundos, materiales que no arden y otro aire en la rampa. Sin esos veinte meses de trabajo, quizá nadie habría llegado.', { k: 'mal' }],
  ['Rumbo a la Luna'],
  ['9 nov 1967', 'Apolo 4', 'Primer Saturn V. Vuela sin nadie, y vuela entero a la primera.', 'El cohete más grande funciona.'],
  ['ene 1968', 'Apolo 5', 'El módulo lunar se prueba en órbita, sin tripulación.', 'Sus motores encienden en el espacio.'],
  ['oct 1968', 'Apolo 7', 'Once días alrededor de la Tierra con la nave rediseñada.', 'La nave de mando está lista.'],
  ['dic 1968', 'Apolo 8', 'Los primeros en dejar la Tierra. Diez vueltas a la Luna en Nochebuena.', 'Se puede ir y volver.', { fly: 'a8launch' }],
  ['mar 1969', 'Apolo 9', 'El módulo lunar vuela con gente, sin salir de la órbita terrestre.', 'Las dos naves saben separarse y encontrarse.', { fly: 'a9launch' }],
  ['may 1969', 'Apolo 10', 'Ensayo general: bajan hasta 15 kilómetros de la Luna y vuelven.', 'Solo falta posarse.', { fly: 'a10loi' }],
  ['20 jul 1969', 'Apolo 11', 'Armstrong y Aldrin se posan en la Luna. Kennedy lo había prometido ocho años antes, y quedaban cinco meses de década.', '', { k: 'fin', fly: 'pdi' }],
];
/** Cohetes a la misma escala. [nombre, metros, toneladas de empuje, ancho, dibujo] */
const ROCKETS = [['Redstone', 25.4, 35, 1.8], ['Atlas', 29, 163, 3], ['Titan II', 33, 195, 3], ['Saturn IB', 68, 726, 6.6], ['Saturn V', 110.6, 3440, 10]];
function scale(el, num) {
  const H = 300, k = (H - 30) / 110.6, P = []; let x = 26; const y = (m) => H - 8 - m * k, r = (x0, w, a, b, f) => `<rect x="${(x0 - w * k / 2).toFixed(1)}" y="${y(b).toFixed(1)}" width="${(w * k).toFixed(1)}" height="${((b - a) * k).toFixed(1)}" fill="${f}"/>`, cone = (x0, w, v, a, b, f) => `<path d="M${x0 - w * k / 2} ${y(a)}L${x0 - v * k / 2} ${y(b)}H${x0 + v * k / 2}L${x0 + w * k / 2} ${y(a)}Z" fill="${f}"/>`, W = '#eceae2', B = '#15181a', S = '#b9bfc2';
  const D = { Redstone: (c) => r(c, 1.8, 0, 17.5, W) + r(c, 1.8, 2, 4.5, B) + cone(c, 1.9, 0.8, 17.8, 20.3, B) + r(c, 0.5, 20.3, 25.4, '#c2402e'), Atlas: (c) => cone(c, 4.4, 3, 0, 4, S) + r(c, 3, 4, 18.5, S) + cone(c, 3, 1.9, 18.5, 21, S) + cone(c, 1.9, 0.8, 21, 23.8, B) + r(c, 0.5, 23.8, 29, '#c2402e'), 'Titan II': (c) => r(c, 3.05, 0, 27, S) + r(c, 3.05, 20.5, 21.6, B) + cone(c, 3.05, 2.3, 27, 29.2, W) + cone(c, 2.3, 0.8, 29.2, 33, B), 'Saturn IB': (c) => r(c, 6.6, 0, 24.5, W) + [-2.2, 0, 2.2].map((q) => r(c + q * k, 1, 0, 23, B)).join('') + r(c, 6.6, 24.5, 43, W) + r(c, 6.6, 25, 27, B) + cone(c, 6.6, 3.9, 43, 51.5, W) + r(c, 3.9, 51.5, 56, S) + cone(c, 3.9, 0.8, 56, 59.3, W) + r(c, 0.7, 59.3, 68, W), 'Saturn V': (c) => cone(c, 14, 10, 0, 6, B) + r(c, 10, 3, 42, W) + r(c - 2.5 * k, 5, 3, 11, B) + r(c + 2.5 * k, 5, 17, 24, B) + r(c, 10, 38, 42, B) + r(c, 10, 42, 67, W) + cone(c, 10, 6.6, 67, 71, B) + r(c, 6.6, 71, 86, W) + cone(c, 6.6, 3.9, 86, 94, W) + r(c, 3.9, 94, 98.6, S) + cone(c, 3.9, 0.8, 98.6, 101.9, W) + r(c, 0.7, 101.9, 110.6, W) };
  const step = [0, 62, 64, 72, 86]; ROCKETS.forEach(([n], i) => { x += step[i]; P.push(D[n](x)); }); const box = el('figure', { class: 'cohetes' }); x = 26; const lab = ROCKETS.map(([n, m, t], i) => { x += step[i]; return `<text x="${x}" y="${H + 14}" text-anchor="middle">${n}</text><text x="${x}" y="${H + 31}" text-anchor="middle" class="s">${num(m)} m</text><text x="${x}" y="${H + 48}" text-anchor="middle" class="s">${num(t)} t</text>`; }).join('');
  box.innerHTML = `<svg viewBox="-8 0 350 ${H + 56}" role="img" aria-label="Cohetes a escala: Redstone, 25 metros; Atlas, 29; Titan II, 33; Saturn IB, 68; Saturn V, 111"><path d="M-8 ${H - 8}H342" stroke="#7d8684" stroke-width="1.5"/>${P.join('')}${lab}</svg><figcaption>Todos a la misma escala, con su altura y su empuje al despegar. Entre el primero y el último pasaron seis años y medio.</figcaption>`; return box;
}
export function makeRoad({ app, el, num, fly, goto, titles, sound }) {
  let playing = null, game = null; const quiet = () => { playing?.(); playing = null; };
  function talk(key) {
    const K = TALKS[key], v = el('video', { playsinline: '', preload: 'none', 'aria-label': K.title }), sub = el('p', { class: 'subt', 'aria-live': 'off' }), fail = el('p', { class: 'note', hidden: true }, 'El vídeo necesita conexión a internet y ahora no carga. La traducción está justo arriba.'), full = el('p', { class: 'cita' }, K.cues.map((c) => c[1]).join(' ')); let voice = false, last = -1, on = false;
    for (const [s, t] of K.src) v.append(el('source', { src: `${s}#t=${K.from}`, type: t }));
    const box = el('div', { class: 'cine' }, v, sub), a = el('button', { type: 'button', class: 'btn go' }, 'Ver y oír a Kennedy'), b = el('button', { type: 'button', class: 'btn' }, 'Oírlo en español'); box.hidden = true;
    const halt = () => { on = false; v.pause(); app.voices?.stop?.(); a.textContent = 'Ver y oír a Kennedy'; b.textContent = 'Oírlo en español'; sub.textContent = ''; }, bad = () => { if (!v.error && v.networkState !== 3) return; halt(); box.hidden = true; fail.hidden = false; };
    const go = (es, btn) => { const was = on && voice === es; quiet(); if (was) return; playing = halt; voice = es; last = -1; on = true; box.hidden = false; fail.hidden = true; v.muted = es; sound.unlock?.(); const run = () => { v.currentTime = K.from; v.play().catch(bad); }; if (v.readyState >= 1) run(); else { v.addEventListener('loadedmetadata', run, { once: true }); v.load(); v.play().catch(() => {}); } btn.textContent = 'Parar'; };
    a.onclick = () => go(false, a); b.onclick = () => go(true, b); v.onclick = () => (v.paused ? v.play() : v.pause()); v.addEventListener('error', bad, true); v.lastChild.addEventListener('error', bad);
    v.ontimeupdate = () => { if (!on) return; if (v.currentTime >= K.to) { halt(); if (playing === halt) playing = null; return; } let i = -1; K.cues.forEach((c, j) => { if (v.currentTime >= c[0]) i = j; }); if (i !== last && v.currentTime >= K.from - 1) { last = i; sub.textContent = i < 0 ? '' : K.cues[i][1]; if (voice && i >= 0) app.voices?.solo?.('g_' + K.cues[i][2]); } }; v.onended = halt;
    return el('section', { class: 'kennedy' }, el('h3', {}, K.title), el('p', { class: 'cuando' }, `John F. Kennedy, ${K.when}`), full, box, el('div', { class: 'duo' }, a, b), fail, el('p', { class: 'note' }, K.note), el('p', { class: 'note' }, 'Vídeo: ', el('a', { href: K.credit[1], target: '_blank', rel: 'noopener' }, K.credit[0]), '. La voz en español es sintética y no imita a la suya.'));
  }
  const open = (id) => { quiet(); game?.stop(false); game = openPioneer(id, { app, sound, close: () => { game = null; goto('camino'); } }); };
  function page(path) {
    quiet(); const B = best(), root = el('article', { class: 'camino' }, el('h2', { class: 'wt' }, 'El camino a la Luna'), el('p', { class: 'lead' }, 'Entre el primer satélite y la primera huella pasaron menos de doce años. Cada vuelo respondió a una pregunta, y varios salieron mal. Tres de ellos puedes vivirlos.'));
    root.append(el('div', { class: 'vividas' }, ...['lb7', 'g6', 'g8'].map((k) => el('button', { type: 'button', class: 'pt', onclick: () => goto('camino', k) }, el('strong', {}, PIONEERS[k].title), el('span', {}, PIONEERS[k].when + (B[k] ? `. Tu mejor nota, ${num(B[k], 1)}` : '')))))); let list = null;
    for (const [d, t, p, q, o = {}] of ROAD) {
      if (!t) { root.append(el('h3', { class: 'epoca' }, d)); if (d === 'Aprender a viajar') root.append(scale(el, num)); list = null; continue; } if (d === 'talk') { root.append(talk(t)); list = null; continue; } if (!list) root.append(list = el('ol', { class: 'hitos' }));
      list.append(el('li', { class: o.k || '' }, el('time', {}, d), el('div', {}, el('h4', {}, t), el('p', {}, p), q ? el('p', { class: 'leccion' }, q) : '', o.game ? el('button', { type: 'button', class: 'btn go', onclick: () => goto('camino', o.game) }, 'Vívelo tú') : '', o.fly && titles(o.fly) ? el('button', { type: 'button', class: 'btn', onclick: () => fly(o.fly) }, 'Volar: ' + titles(o.fly)) : '')));
    }
    if (PIONEERS[path]) setTimeout(() => open(path), 30); else if (game) { game.stop(false); game = null; } return root;
  }
  return { page, leave() { quiet(); game?.stop(false); game = null; } };
}
