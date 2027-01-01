import { makeWiki } from './wiki.js';
import { makeLab } from './lab.js';
import { makeRoad } from './road.js';
import { LAB } from '../sim/lab.js';
import { settingsList, sure, reset } from './settings.js';
/* El menú de inicio: misiones, wiki y laboratorio, por encima de la nave. */
export function makeHome({ app, $, el, num, titles, start, setSpeed, sound, banner, missions, last }) {
  const root = $('#home'), view = $('#hview'), title = $('#htitle'), backB = $('#hback'), shut = $('#hclose'); let where = null, was = 1, y = {};
  const api = { get open() { return !root.hidden; } };
  const fly = (id, tour) => { app.tour = !!tour; api.close(true); scrollTo(0, 0); start(id); };
  const mark = () => { const on = !!app.altered; $('#lab-on').hidden = !on; };
  const goto = (sec, path = '') => { const h = '#' + (sec || 'inicio') + (path && sec !== 'lab' ? '/' + path : ''); history.pushState({ sec, path }, '', h); show(sec, path); };
  const ctx = { app, el, num, titles, fly, goto, banner, onChange: mark, close: () => api.close() }, wiki = makeWiki(ctx), lab = makeLab(ctx), road = makeRoad({ ...ctx, sound });
  const entry = (t, s, f, cls) => el('button', { type: 'button', class: 'pt ' + (cls || ''), onclick: f }, el('strong', {}, t), el('span', {}, s));

  function cover() {
    const l = last(), n = LAB.active ? LAB.size : 0;
    return el('div', { class: 'cover' }, el('div', { class: 'cv' }, el('h1', {}, 'Apollo 11'), el('p', {}, 'Pilota la misión con el software original de 1969'),
      el('div', { class: 'puertas' },
        app.craft ? entry('Volver a la nave', titles(app.id), () => api.close(), 'uno') : l ? entry('Continuar', titles(l), () => fly(l), 'uno') : entry('Empezar', 'La misión completa, desde Cabo Kennedy', () => fly('launch', true), 'uno'),
        entry('Misiones', 'Diez Apolos, del 8 al 17, y lo que nunca ocurrió', () => goto('misiones')), entry('El camino a la Luna', 'Antes del Apolo: Kennedy, Gemini y la cápsula hundida', () => goto('camino')), entry('Entrenamiento', 'Trece lecciones cortas, del teclado a las estrellas', () => goto('misiones', 'entrenamiento')), entry('Desafíos', 'Pruebas con nota', () => goto('misiones', 'desafios')), entry('Maniobras', 'Diez momentos a mano', () => goto('misiones', 'maniobras')),
        entry('Wiki del software', 'Cómo decidía el ordenador, variable a variable', () => goto('wiki')), entry('Laboratorio', n ? `${n} ${n === 1 ? 'cambio activo' : 'cambios activos'} en el programa` : 'Cambia el programa y mira qué habría pasado', () => goto('lab')), entry('Ajustes', 'Unidades, voces, sonido, vuelo y pantalla', () => goto('ajustes')), entry('Acerca de', 'Código abierto en GitHub, autor y licencia', () => goto('acerca')))));
  }
  const REPO = 'https://github.com/wencescarlos/apollo-11-agc';
  function about() {
    const a = (h, t, cls) => el('a', { href: h, target: '_blank', rel: 'noopener', class: cls }, t), row = (t, ...x) => el('tr', {}, el('td', {}, t), el('td', {}, ...x));
    return el('article', { class: 'prose wk' }, el('h2', {}, 'Código abierto'), el('p', {}, 'Todo el simulador está publicado en GitHub. Puedes leerlo, copiarlo, cambiarlo y publicar tu versión.'),
      el('table', {}, row('Creador', a('https://github.com/wencescarlos', 'wencescarlos')), row('Repositorio', a(REPO, 'wencescarlos/apollo-11-agc')), row('Licencia', a(REPO + '/blob/main/LICENSE', 'GPL-2.0 o posterior'))),
      el('p', { class: 'enlaces' }, a(REPO, 'Abrir en GitHub', 'btn go'), a(REPO + '/issues/new', 'Avisar de un fallo', 'btn')),
      el('h2', {}, 'Qué pide la licencia'), el('p', {}, 'Puedes usarlo para lo que quieras, también cobrar por él. Si publicas una versión tuya, tiene que ir con la misma licencia y con su código. Es la que llevan Virtual AGC y NASSP, de los que derivan partes de este proyecto.'),
      el('h2', {}, 'Con el trabajo de'), el('ul', {}, ...[
        ['MIT Instrumentation Laboratory y NASA', 'el software de vuelo original, de dominio público'], [a('https://www.ibiblio.org/apollo/', 'Virtual AGC'), 'la transcripción de los programas y el emulador de referencia'], [a('https://github.com/orbiternassp/NASSP', 'NASSP'), 'el ordenador del Saturn V, las memorias de cada misión y la electrónica de las naves'],
        [a('https://threejs.org', 'three.js'), 'los gráficos en 3D, con licencia MIT'], ['Archivos de sonido de la NASA', 'las voces de los vuelos'], ['NASA, Biblioteca Kennedy, Internet Archive y Wikimedia Commons', 'los vídeos de los discursos de Kennedy, de dominio público'], ['LOLA y LRO, de la NASA', 'el relieve de los lugares de alunizaje']].map(([x, t]) => el('li', {}, x, ': ' + t + '.'))),
      el('p', { class: 'note' }, 'No tiene relación con la NASA ni con el MIT. Las voces en español son sintéticas y no imitan a nadie.'));
  }
  function settings() {
    const s = settingsList(), hear = el('button', { class: 'btn', onclick: () => { if (!sound.on) $('#snd').click(); app.voices.solo('aguila'); } }, 'Escuchar una muestra');
    s.root.children[1].append(el('p', {}, hear), el('small', {}, 'El doblaje traduce lo que dijeron de verdad, con las medidas en metros. Son voces sintéticas: no imitan a los astronautas. En las misiones inventadas las voces hablan siempre en español.'));
    return el('div', { class: 'aj' }, s.root, el('section', { class: 'fin' }, el('h3', {}, 'Empezar de cero'), sure('Volver a los ajustes de fábrica', '¿Seguro? Toca otra vez', 'Ajustes de fábrica puestos', () => { reset(); s.update(); }), sure('Borrar mis notas y récords', '¿Seguro? No se pueden recuperar', 'Notas borradas', () => app.forget())));
  }
  function show(sec, path) {
    if (sec !== 'camino') road.leave();
    if (where) y[where] = view.scrollTop; where = sec + '/' + path; root.dataset.sec = sec || 'inicio'; let p;
    if (sec === 'misiones') { missions.pick(path); p = missions.root; } else if (sec === 'wiki') p = wiki.page(path); else if (sec === 'lab') p = lab.page(path); else if (sec === 'ajustes') p = settings(); else if (sec === 'acerca') p = about(); else if (sec === 'camino') p = road.page(path); else p = cover();
    title.textContent = sec === 'misiones' ? 'Elige misión' : sec === 'wiki' ? 'Wiki' : sec === 'lab' ? 'Laboratorio' : sec === 'ajustes' ? 'Ajustes' : sec === 'acerca' ? 'Acerca de' : sec === 'camino' ? 'Antes del Apolo' : ''; const up = sec === 'wiki' ? wiki.up(path) : null;
    backB.textContent = up === null ? '‹ Inicio' : up ? '‹ Variables' : '‹ Wiki'; backB.onclick = () => (up === null ? goto('') : goto('wiki', up)); shut.hidden = !app.craft;
    const box = el('div', { class: 'hin' }, p); view.replaceChildren(box); root.hidden = false; document.documentElement.classList.add('menu'); view.scrollTop = 0;
    if (!api.paused) { was = app.speed || 0; api.paused = true; if (app.craft) { setSpeed(0); sound.update(app.craft, true); app.voices?.stop?.(); } } backB.hidden = !sec; $('.hbar').hidden = !sec;
  }
  const FROM = { misiones: 'misiones', wiki: 'wiki', lab: 'lab', ajustes: 'ajustes', acerca: 'acerca', camino: 'camino', inicio: '' };
  /** Abre lo que diga la dirección. Devuelve falso si no es una página del menú. */
  const route = () => { const [s, ...r] = location.hash.slice(1).split('/'); if (!(s in FROM)) return false; show(FROM[s], history.state?.sec === 'lab' ? history.state.path : r.join('/')); return true; };
  addEventListener('popstate', () => { if (!route() && !root.hidden) api.close(); });
  shut.onclick = () => api.close(); addEventListener('keydown', (e) => { if (e.key === 'Escape' && api.open && app.craft) api.close(); });
  Object.assign(api, { show: goto, route, mark, fly,
    close(starting) { road.leave(); if (root.hidden) return; root.hidden = true; document.documentElement.classList.remove('menu'); view.replaceChildren(); where = null; api.paused = false; if (starting) return; if (app.craft) { history.replaceState(null, '', '#' + app.id); setSpeed(was); } } });
  return api;
}
