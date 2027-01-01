import { app, el } from '../app.js';
/*
 * Los ajustes. Se guardan en el dispositivo y se aplican al momento. La misma lista sale en el menú de inicio y en el panel de voces.
 */
const KEY = 'ajustes', BASE = { dsky: 'pies', words: true, vol: 1, vox: 1, clicks: true, haptic: true, subs: true, gfx: 'auto', big: false, invert: false, awake: true, crew: true, listen: true, asist: false, sitios: true };
export const prefs = { ...BASE }; try { Object.assign(prefs, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* sin almacenamiento */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* sin almacenamiento */ } };
/** Vibra solo si el teléfono sabe y el ajuste lo permite. */
export const buzz = (ms) => { if (prefs.haptic) navigator.vibrate?.(ms); };
export function apply() {
  document.documentElement.classList.toggle('grande', prefs.big); app.sound?.levels(prefs.vol, prefs.vox, prefs.clicks);
  const v = app.view, dpr = devicePixelRatio || 1; if (v && 'pr' in v) v.pr = { auto: Math.min(2.5, dpr), alta: Math.min(3, dpr), ahorro: Math.min(1.25, dpr) }[prefs.gfx]; app.wake?.();
}
export const set = (k, v) => { prefs[k] = v; save(); apply(); app.refresh?.(); };
const sw = (text, get, flip, note) => { const i = el('input', { type: 'checkbox', onchange: () => flip(i.checked) }); return { root: el('div', { class: 'aju' }, el('label', { class: 'switch' }, i, el('span'), text), note ? el('small', {}, note) : ''), update: () => { i.checked = get(); } }; };
const pick = (text, opts, get, flip, note) => { const b = opts.map(([v, t]) => el('button', { type: 'button', onclick: () => flip(v) }, t)); return { root: el('div', { class: 'aju' }, el('strong', {}, text), el('div', { class: 'chips', role: 'group', 'aria-label': text }, ...b), note ? el('small', {}, note) : ''), update: () => b.forEach((x, i) => x.setAttribute('aria-pressed', String(opts[i][0] === get()))) }; };
const slide = (text, get, flip) => { const i = el('input', { type: 'range', min: 0, max: 1, step: 0.05, 'aria-label': text, oninput: () => { flip(+i.value); o.textContent = Math.round(i.value * 100) + ' %'; } }), o = el('b'); return { root: el('div', { class: 'aju vol' }, el('span', {}, text), i, o), update: () => { i.value = get(); o.textContent = Math.round(get() * 100) + ' %'; } }; };
const P = (k) => [() => prefs[k], (v) => { set(k, v); }];
/** short: solo voces, sonido y unidades. */
export function settingsList(short) {
  const all = [], g = (t, ...x) => { all.push(...x); return el('section', {}, short ? '' : el('h3', {}, t), ...x.map((y) => y.root)); }, wrap = (f) => (v) => { f(v); api.update(); };
  const mk = (f, ...a) => { const i = a.findIndex((x) => typeof x === 'function') + 1; a[i] = wrap(a[i]); return f(...a); };
  const units = [mk(pick, 'Datos de la nave', [[false, 'Metros y kilos'], [true, 'Pies y libras']], () => !!app.nasa, (v) => app.units(v)),
    mk(pick, 'Pantallas y teclado de los ordenadores', [['pies', 'Pies, como el original'], ['metros', 'Metros']], ...P('dsky'), 'Vale para el DSKY, el AGS y el contador del EMS. En metros, lo que ves y lo que tecleas se convierte; al programa original le llegan sus cifras de siempre.'),
    mk(sw, 'Leer las ventanillas con su unidad', ...P('words'), 'Debajo del DSKY, en vez de solo el nombre de cada dato: «Altitud 14.520 m».')];
  const voices = [mk(pick, 'Voces de la NASA', [[false, 'Originales, en inglés'], [true, 'Dobladas al español'], ['fondo', 'Doblaje con la original de fondo']], () => app.voices.dub, (v) => { app.voices.setDub(v); api.onDub?.(); }), mk(sw, 'Voces durante el vuelo', () => app.voices.on, () => app.voices.toggle()), mk(sw, 'Narrador, e instructora en las lecciones', () => app.voices.guide, (v) => app.voices.setGuide(v), 'Cuenta en español lo que pasa cuando no hay grabaciones, y lee en voz alta los pasos del entrenamiento.'), mk(sw, 'A 4× y 16×, frenar el tiempo para escuchar', ...P('listen'), 'Cuando alguien habla, el tiempo baja poco a poco a 1×, y al callarse vuelve a acelerar. Si lo quitas, en cámara rápida no se oyen las voces.'), mk(sw, 'Mostrar lo que dicen', ...P('subs'))];
  const snd = [slide('Volumen general', ...P('vol')), slide('Volumen de las voces', ...P('vox')), mk(sw, 'Ruido de motores y propulsores', () => app.sound.motors, () => app.sound.hush()), mk(sw, 'Teclas y relés del DSKY', ...P('clicks'))];
  const fly = [mk(sw, 'Empezar con la tripulación automática', ...P('crew'), 'Si lo quitas, cada misión empieza con los mandos en tus manos. No afecta a las lecciones ni a los desafíos.'), mk(sw, 'Invertir la palanca: arriba levanta', ...P('invert'), 'Cambia adelante y atrás en la palanca de actitud.'),
    mk(pick, 'Palanca al aterrizar', [[false, 'Real: gira la nave'], [true, 'Asistida: elige el rumbo']], ...P('asist'), 'Con la asistida empujas hacia donde quieres ir y, al soltar, la nave se para sola. Más fácil con el pulgar. En lecciones y desafíos es siempre la real.'), mk(sw, 'Señalar dónde hay suelo llano', ...P('sitios'), 'Una marca azul, cuando vas hacia un cráter o hacia rocas. Sin ella hay que buscar a ojo, como ellos.')];
  const scr = [mk(pick, 'Calidad de los gráficos', [['ahorro', 'Ahorrar batería'], ['auto', 'Normal'], ['alta', 'Máxima']], ...P('gfx')), mk(sw, 'Letra más grande', ...P('big'), 'En el menú, la wiki y los paneles de texto.')];
  if (navigator.wakeLock) scr.push(mk(sw, 'No apagar la pantalla durante el vuelo', ...P('awake'))); if (navigator.vibrate) scr.push(mk(sw, 'Vibrar al pulsar', ...P('haptic')));
  const api = { root: null, update() { for (const x of all) x.update(); } };
  api.root = el('div', { class: 'ajustes' }, ...(short ? [g('', ...voices, ...snd, units[0], units[1])] : [g('Unidades', ...units), g('Voces', ...voices), g('Sonido', ...snd), g('Vuelo', ...fly), g('Pantalla', ...scr)])); api.update(); return api;
}
/** Un botón que pide confirmación con un segundo toque. */
export const sure = (text, ask, done, f) => { let t = 0; const b = el('button', { class: 'btn', onclick: () => { if (!t) { b.textContent = ask; t = setTimeout(() => { t = 0; b.textContent = text; }, 4000); return; } clearTimeout(t); t = 0; f(); b.textContent = done; } }, text); return b; };
export function reset() { Object.assign(prefs, BASE); save(); if (app.nasa) app.units(false); if (app.voices.dub) app.voices.setDub(false); if (!app.voices.on) app.voices.toggle(); if (!app.voices.guide) app.voices.setGuide(true); if (!app.sound.motors) app.sound.hush(); apply(); app.refresh?.(); }
