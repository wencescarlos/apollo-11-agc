import { app, el, num, banner, type, digits } from '../app.js';
import { unitOf } from '../sim/ags.js';
import { prefs } from './settings.js';
import { agsType, toMetric, fromMetric } from './units.js';
/*
 * Lo que se toca del sistema de aborto: el interruptor GUID CONT y el DEDA, el teclado del AGS.
 * Todo lo que sale en sus ventanillas lo escribe el programa original; aquí solo se traduce debajo.
 */
const MODES = ['mantener la actitud', 'guiar la nave', 'apuntar al Columbia', 'copiar los ejes del AGC', 'alinear en la superficie', 'alinear en órbita', 'calibrar giróscopos', 'calibrar todo'], GUIDE = ['entrar en órbita', 'maniobra CSI', 'maniobra CDH', 'buscar la TPI', 'ejecutar la TPI', 'impulso dictado'];
const CELLS = { 337: 'Altura', 367: 'Velocidad vertical', 403: 'Punto más bajo de la órbita', 315: 'Punto más alto de la órbita', 317: 'Distancia al módulo de mando', 440: 'Velocidad respecto al módulo de mando', 377: 'Reloj del AGS', 500: 'Velocidad que falta por ganar', 433: 'Velocidad total', 427: 'Velocidad horizontal', 360: 'Velocidad, eje X', 361: 'Velocidad, eje Y', 362: 'Velocidad, eje Z', 340: 'Posición, eje X', 341: 'Posición, eje Y', 342: 'Posición, eje Z', 231: 'Radio de la Luna en el lugar de alunizaje', 232: 'Altura de la órbita de destino', 465: 'Velocidad vertical al llegar a la órbita', 370: 'Velocidad por ganar', 347: 'Altura prevista al cortar', 412: 'Autocomprobación: 1 es que todo va bien', 411: 'Selector 411', 413: 'Guardar el azimut: ya estamos en el suelo', 414: 'Cargar la navegación' };
/** Qué significa lo que hay en las ventanillas. */
export function explain(a) {
  const { addr, sign, data } = a.shown; if (a.deda.err) return 'OPR ERR: esa tecla no tocaba. Pulsa CLR y empieza.'; if (/ /.test(addr)) return addr.trim() ? 'Tres cifras, del 0 al 7: la dirección de memoria.' : 'Toca Altura, Subida, Falta u Órbita. O teclea CLR, tres cifras y READ OUT.';
  const n = parseInt(addr, 8), t = CELLS[addr], u = unitOf(n); if (/ /.test(data)) return `${t || 'Dirección ' + addr}. READ OUT la lee; con signo y cinco cifras, ENTR la cambia.`;
  if (n === 0o400) return `Modo ${data[0]}: ${MODES[+data[0]]}.`; if (n === 0o410) return `Guiado ${data[0]}: ${GUIDE[+data[0]] || 'sin uso'}.`; if (u[0] === 'oct') return `${t || 'Dirección ' + addr}, en octal.`;
  const v = (sign === '-' ? -1 : 1) * +data * u[1], s = { ft: () => [num(v) + ' pies', Math.abs(v) > 3e4 ? num(v * 0.0003048, 1) + ' km' : num(v * 0.3048) + ' m'], fps: () => [num(v, 1) + ' pies/s', num(v * 0.3048, 1) + ' m/s'], nmi: () => [num(v, 1) + ' millas náuticas', num(v * 1.852, 1) + ' km'], min: () => [num(v, u[1] < 0.1 ? 2 : 1) + ' min'], deg: () => [num(v, 2) + '°'], acc: () => [num(v, 3) + ' pies/s²'], dph: () => [num(v, 2) + '° por hora'], n: () => [num(v)] }[u[0]]?.() || [''];
  return `${t || 'Dirección ' + addr}: ${s.join(', ')}. CLR para leer otra.`;
}
const KEYS = [['+', '+', 'Más'], ['7'], ['8'], ['9'], ['C', 'CLR', 'Borrar'], ['-', '−', 'Menos'], ['4'], ['5'], ['6'], ['R', 'READ OUT', 'Leer'], ['0'], ['1'], ['2'], ['3'], ['E', 'ENTR', 'Entrar'], ['q337', 'Altura'], ['q367', 'Subida'], ['H', 'HOLD', 'Congelar la lectura'], ['q500', 'Falta'], ['q403', 'Órbita']];   // las cuatro claras no existían: teclean la lectura por ti
/** El DEDA: ventanillas, luz de error y teclas, con la disposición del de verdad. */
export function makeDeda(onRead) {
  const A = digits(3), D = digits(5, 1), err = el('div', { class: 'opr' }, 'OPR ERR'), txt = el('p', { class: 'dice', 'aria-live': 'polite' }), keys = {}; let told = '', buf = null;
  const metres = () => prefs.dsky === 'metros', dv = el('div', { class: 'v d' }, D.svg);
  /** En metros, el dato se completa aquí y se convierte al pulsar ENTR. Devuelve si la tecla ya está atendida. */
  const local = (a, k) => {
    const s = a.shown, t = metres() && !/ /.test(s.addr) ? agsType(s.addr) : ''; if (!t || a.deda.err) { buf = null; return false; }
    if ((k === '+' || k === '-') && / /.test(s.data)) { buf = { t, addr: s.addr, sign: k, s: '' }; return true; } if (!buf) return false;
    if (/^\d$/.test(k)) { if (buf.s.length < 5) buf.s += k; return true; } if (k !== 'E') { buf = null; return false; }
    if (buf.s.length < 5) { banner('Faltan cifras: son cinco.', true); return true; } const o = fromMetric(buf.sign, buf.s, buf.t); if (!o) { buf.s = ''; banner('Ese valor no cabe en el ordenador.', true); return true; }
    buf.sent = true; a.enter('C' + buf.addr + o + 'E'); banner(`Al AGS le llega ${o.replace('-', '−')}.`); return true;
  };
  const hit = (k) => { const b = keys[k]; b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 140); app.click?.(); }, push = (k) => { const a = app.craft?.ags; if (!a) return; if (!app.speed) app.setSpeed(1); a.feed.length = 0; hit(k); if (k[0] === 'q') { buf = null; a.enter(`C${k.slice(1)}R`); } else if (!local(a, k)) a.press(k); };
  const pad = el('div', { class: 'teclas' }, ...KEYS.map(([k, t, n]) => (keys[k] = el('button', { class: (t?.length > 1 ? 't ' : '') + (k[0] === 'q' ? 'q' : ''), 'aria-label': n || k, onpointerdown: (e) => { e.preventDefault(); push(k); }, onclick: (e) => { if (e.detail === 0) push(k); } }, t || k))));
  const e = el('div', { class: 'deda' }, el('div', { class: 'vent' }, el('div', { class: 'v' }, A.svg), dv, err), txt, pad);
  return { e, update() { const a = app.craft?.ags; if (!a) return; a.onKey = hit; const s = a.shown; A.set(s.addr); if (buf?.sent && !a.feed.length || !metres()) buf = null; const mt = buf ? { text: buf.sign + buf.s.padEnd(5, ' ') } : metres() && !/ /.test(s.addr) ? toMetric(s.sign + s.data, agsType(s.addr)) : null; dv.classList.toggle('met', !!mt); D.set(mt ? mt.text : s.sign + s.data); err.classList.toggle('on', a.deda.err); const t = buf ? `En metros: ${{ a100: 'decenas de metro', a01: 'décimas de metro por segundo', amn: 'décimas de kilómetro' }[buf.t]}. Cinco cifras y ENTR.` : explain(a); if (t !== told) txt.textContent = told = t; if (onRead && !/ /.test(s.data) && !a.deda.err) onRead(s.addr); } };
}
export const guidSwitch = () => {
  const b = ['pgns', 'ags'].map((g) => el('button', { 'data-v': g, onclick: () => { const c = app.craft; if (!c?.ags || c.landed && c.scenario === 'descent') return; c.setGuid(g); app.click?.(); banner(g === 'ags' ? 'GUID CONT a AGS: manda el sistema de aborto' : c.fail.agc ? 'GUID CONT a PGNS: ahí no hay nadie' : 'GUID CONT a PGNS: manda el ordenador principal', g === 'pgns' && c.fail.agc); } }, g.toUpperCase()));
  const e = el('div', { class: 'seg', role: 'group', 'aria-label': 'GUID CONT, quién gobierna la nave' }, ...b); return { e, update() { for (const x of b) x.setAttribute('aria-pressed', x.dataset.v === app.craft?.guid); } };
};
const enter = (s) => () => { const a = app.craft?.ags; if (!a) return; if (!app.speed) app.setSpeed(1); a.feed.length = 0; a.enter(s); };
const READ = [['337', 'Altura'], ['367', 'Subida'], ['403', 'Órbita, abajo'], ['315', 'Órbita, arriba'], ['500', 'Falta por ganar'], ['317', 'Al Columbia'], ['377', 'Reloj'], ['400', 'Modo']];
export function agsPanel(root) {
  const group = (t, ...k) => el('section', { class: 'group' }, el('h3', {}, t), ...k), sw = guidSwitch(), deda = makeDeda(), row = (t) => { const b = el('b'); return { e: el('div', {}, t, b), b }; }, R = { p: row('Programa'), h: row('Altura'), v: row('Vertical'), o: row('Órbita'), m: row('Motor'), t: row('Autotest') };
  const mode = el('div', { class: 'seg', role: 'group' }, ...[['auto', 'Auto'], ['hold', 'Hold']].map(([v, t]) => el('button', { 'data-v': v, onclick: () => app.craft.setMode(v) }, t))), gas = el('input', { type: 'range', min: 0, max: 0.9, step: 0.01, 'aria-label': 'Mando de gases', oninput: () => { if (app.craft.guid === 'ags') app.craft.manualThrottle = +gas.value; } }), gasT = el('b'), gasR = el('div', { class: 'range' }, el('span', {}, 'Gases, a mano'), gasT, gas);
  const none = el('p', { class: 'note' }, 'El AGS va en el módulo lunar. Elige un descenso, un despegue desde la Luna o la maniobra «Sin ordenador principal».');
  const all = el('div', {}, el('p', { class: 'note' }, 'El sistema de aborto: otro ordenador, otros giróscopos y otro programa, por si moría el principal. Vuela callado todo el descenso y sabe hacer una cosa: devolveros a la órbita.'),
    group('GUID CONT: quién gobierna la nave', sw.e, el('p', { class: 'note', style: 'margin:.8rem 0 .3rem' }, 'Actitud'), mode, gasR), group('DEDA', deda.e, el('div', { class: 'lee' }, ...READ.map(([a, t]) => el('button', { class: 'btn small', onclick: enter(`C${a}R`) }, t)))),
    group('Lo que cree el AGS', el('div', { class: 'regs' }, ...Object.values(R).map((x) => x.e))),
    group('Preparar el AGS', el('div', { class: 'prep' }, el('button', { class: 'btn', onclick: () => { if (app.craft?.fail.agc) { banner('El ordenador principal está muerto: no hay de quién copiar', true); return; } enter('C414+10000E')(); setTimeout(() => type('V47E'), 2500); } }, 'Copiar la navegación del AGC'), el('p', { class: 'note' }, 'Teclea 414+10000 en el DEDA y V47 en el DSKY. Acepta con PRO: el ordenador principal le dicta posición y velocidad por el cable de telemetría, como antes de cada descenso. Con el motor en marcha no conviene.'),
      el('button', { class: 'btn', onclick: enter('C400+30000E') }, 'Alinear con la plataforma'), el('button', { class: 'btn', onclick: enter('C400+10000E') }, 'Listo para guiar'), el('p', { class: 'note' }, '400+30000 copia los ejes de la plataforma del AGC. Después hay que volver a 400+10000: sin eso, el AGS solo sujeta la nave.'))));
  root.append(none, all);
  return { update() {
    const c = app.craft, a = c?.ags; none.hidden = !!a; all.hidden = !a; if (!a) return; sw.update(); deda.update(); for (const b of mode.children) b.setAttribute('aria-pressed', b.dataset.v === c.mode);
    const n = a.nav, o = a.orbit, ags = c.guid === 'ags'; gasR.hidden = !ags || c.staged || c.landed; if (document.activeElement !== gas) gas.value = c.manualThrottle; gasT.textContent = num(Math.min(100, 10 + c.manualThrottle * 100)) + ' %';
    R.p.b.textContent = 'FP ' + a.fp; R.h.b.textContent = num(n.h) + ' m'; R.v.b.textContent = num(n.hdot, 1) + ' m/s'; R.o.b.textContent = o.lo > 0 ? `${num(o.lo / 1000)} × ${num(o.hi / 1000)} km` : 'cae a la Luna'; R.m.b.textContent = a.engine ? 'encendido' : 'apagado'; R.t.b.textContent = a.fault ? 'fallo' : 'bien';
  } };
}
