import { app, el } from '../app.js';
import { VOICES } from './voices-data.js';
import { FICTION } from './voices-fic-data.js';
import { DUBS } from './voices-dub-data.js';
/** Las grabaciones, para escucharlas sueltas, y los tonos de alarma. */
const GROUPS = [['Descenso', (v) => /^(t|h)/.test(v[2]) || ['e:radar', 'e:gases', 'e:p64'].includes(v[2])], ['Alarmas del ordenador', (v) => /^e:120/.test(v[2])], ['Combustible', (v) => ['e:cantidad', 'e:60s', 'e:30s'].includes(v[2])], ['En la Luna', (v) => ['e:contacto', 'e:posado', ''].includes(v[2])], ['Subida del Saturn V', (v) => /^m/.test(v[2]) || ['e:ceco', 'e:ign2', 'e:seco'].includes(v[2])], ['Rumbo a la Luna', (v) => ['e:tli', 'e:reign'].includes(v[2])]];
export function voicesPanel(root) {
  let panel, flight; // el vuelo en curso va primero
  return { show: () => { const f = app.craft?.flight || 11; if (!panel || f !== flight) { flight = f; root.replaceChildren(); panel = fill(root); } panel.show(); } };
}
/** Los ajustes de voz y sonido: se usan aquí y en el menú de inicio. */
export function voiceSettings() {
  const sw = (text, get, flip) => { const i = el('input', { type: 'checkbox', onchange: () => { flip(i.checked); api.update(); } }); return { i, get, root: el('label', { class: 'switch' }, i, el('span'), text) }; };
  const L = [sw('Voces durante el vuelo', () => app.voices.on, () => app.voices.toggle()), sw('Ruido de motores y propulsores', () => app.sound.motors, () => app.sound.hush()), sw('Datos en pies y libras, como hablaban ellos', () => !!app.nasa, (v) => app.units(v))];
  const lang = [[false, 'Originales, en inglés'], [true, 'Dobladas al español']].map(([v, t]) => el('button', { type: 'button', onclick: () => { app.voices.setDub(v); api.update(); api.onDub?.(); } }, t));
  const api = { root: el('div', { class: 'ajustes' }, el('strong', { id: 'voz-lang' }, 'Voces de la NASA'), el('div', { class: 'chips', role: 'group', 'aria-labelledby': 'voz-lang' }, ...lang), ...L.map((x) => x.root)), update() { lang.forEach((b, i) => b.setAttribute('aria-pressed', String(!!i === app.voices.dub))); for (const x of L) x.i.checked = x.get(); } };
  api.update(); return api;
}
function fill(root) {
  const set = voiceSettings(), group = (t, ...k) => el('section', { class: 'group' }, el('h3', {}, t), ...k);
  const play = (id) => { if (!app.sound.on) document.querySelector('#snd').click(); app.voices.solo(id); }, tone = (eagle) => { if (!app.sound.on) document.querySelector('#snd').click(); app.sound.unlock(); app.sound.master(eagle, true); setTimeout(() => app.sound.master(eagle, false), 3000); };
  const lines = [], item = (v) => {
    const text = el('span'), b = el('button', { class: 'btn small', onclick: () => play(v[0]) }, 'Oír');
    const draw = () => { const D = app.voices.dub && DUBS[v[0]]; b.setAttribute('aria-label', 'Escuchar: ' + (D ? D[1] : v[4]).slice(0, 60)); text.replaceChildren(...(D ? [el('strong', { lang: 'es' }, D[1]), el('small', {}, `${v[3]} (doblaje), ${Math.round(D[0])} s`)] : [el('strong', { lang: v[5] ? 'en' : 'es' }, v[4]), el('span', {}, v[5]), el('small', {}, `${v[3]}, ${Math.round(v[1])} s`)])); };
    lines.push(draw); draw(); return el('li', {}, text, b);
  };
  root.append(el('p', { class: 'note' }, 'Grabaciones originales de la NASA. Suenan solas a velocidad 1×, cuando en tu vuelo ocurre lo mismo que ocurrió entonces: las alarmas, solo si tu ordenador las da; los avisos de combustible, solo si te queda ese combustible. Cuando dicen una altura, la frase empieza un poco antes para que la cifra caiga justo cuando pasas por ella, y debajo ves lo que marca tu nave en ese momento.'),
    set.root,
    ...[...new Set(VOICES.map((v) => v[6]).filter(Boolean))].sort((a, b) => (b === app.craft?.flight) - (a === app.craft?.flight) || a - b).map((n) => ['Apolo ' + n, n]).map(([t, n]) => { const g = group(t, el('ul', { class: 'voz' }, ...VOICES.filter((v) => v[6] === n).map(item))); return g; }), el('h2', { class: 'once' }, 'Apolo 11'),
    ...GROUPS.map(([t, f]) => group(t, el('ul', { class: 'voz' }, ...VOICES.filter((v) => !v[6] && f(v)).map(item)))),
    group('Voces ficticias', el('p', { class: 'note' }, 'Suenan en las misiones inventadas, con el programa modificado o cuando tu vuelo se aparta de lo que ocurrió. Son voces sintéticas en castellano: nadie de la NASA dijo esto.'), el('ul', { class: 'voz' }, ...FICTION.map(item))),
    group('Alarma maestra', el('ul', { class: 'voz' }, el('li', {}, el('span', {}, el('strong', {}, 'Columbia'), el('span', {}, 'Dos tonos, 750 y 2.000 Hz, que cambian 2,5 veces por segundo. Así lo describe el manual de la nave.')), el('button', { class: 'btn small', 'aria-label': 'Oír la alarma del Columbia', onclick: () => tone(false) }, 'Oír')), el('li', {}, el('span', {}, el('strong', {}, 'Eagle'), el('span', {}, 'Un tono fijo de 3.000 Hz.')), el('button', { class: 'btn small', 'aria-label': 'Oír la alarma del Eagle', onclick: () => tone(true) }, 'Oír')))),
    el('div', { class: 'prose' }, el('h2', {}, 'Lo que oirás y lo que no'), el('p', {}, 'La alarma maestra se reproduce aquí con sus frecuencias: no es una grabación. Suena cuando el ordenador se rearranca por un corte de corriente. Una 1202 solo encendía la luz PROG, según los esquemas, aunque Charlie Duke recordaba haber oído también la alarma.'), el('p', {}, '«Bingo» era el momento de posarse o abortar, con veinte segundos de combustible. Nadie llegó a decirlo: Armstrong se posó antes. Por eso aparece escrito, sin voz.'), el('p', {}, 'En algunas llamadas de altitud, la velocidad que oyes es la del Eagle de verdad, no la tuya. Faltan los diez segundos finales de la cuenta atrás, que no están en la colección.'), el('p', {}, 'Las recopiló el proyecto NASSP. Aquí solo están cortadas y con el volumen igualado.'), el('p', {}, 'El doblaje traduce lo que se dijo de verdad y pasa las medidas a metros. Las voces son sintéticas y no imitan a nadie.')));
  let was = app.voices.dub; set.onDub = () => { if (was !== app.voices.dub) { was = app.voices.dub; lines.forEach((f) => f()); } };
  return { show: () => { set.update(); set.onDub(); } };
}
