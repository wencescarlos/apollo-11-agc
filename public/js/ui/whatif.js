import { app, el, num, banner, start } from '../app.js';
import { SCENARIOS } from '../sim/scenarios.js';
import { abortButtons } from './panels.js';

const group = (t, ...k) => el('section', { class: 'group' }, el('h3', {}, t), ...k);
/** Averías y condiciones que nunca se dieron, aplicables en pleno vuelo. */
export function whatPanel(root) {
  let sync = [];
  const f = () => app.craft.fail;
  const sw = (t, get, set) => { const i = el('input', { type: 'checkbox', onchange: (e) => { set(e.target.checked); if (e.target.checked) banner(t, true); } }); sync.push(() => { i.checked = get(); }); return el('label', { class: 'switch' }, i, el('span'), t); };
  const range = (t, lo, hi, st, get, set, fmt) => { const b = el('b'), i = el('input', { type: 'range', min: lo, max: hi, step: st, 'aria-label': t, oninput: () => { set(+i.value); b.textContent = fmt(+i.value); } }); sync.push(() => { if (document.activeElement !== i) i.value = get(); b.textContent = fmt(get()); }); return el('div', { class: 'range' }, el('span', {}, t), b, i); };
  const build = () => {
    sync = []; const c = app.craft; root.replaceChildren();
    if (c.stage && c.scenario === 'descent') root.append(
      el('p', { class: 'note' }, 'Cambia la historia en pleno vuelo. El software original no sabe qué has roto: tiene que apañarse con lo que miden sus sensores.'),
      group('Averías', el('div', { class: 'fails' },
        sw('Motor de descenso parado', () => f().engine, (v) => { f().engine = v; }), sw('Radar de aterrizaje averiado', () => f().radar, (v) => { f().radar = v; }),
        sw('Propulsor 2D atascado', () => f().jet === 5, (v) => { f().jet = v ? 5 : -1; }), sw('Radar de encuentro robando ciclos', () => c.rrSteal, (v) => { app.craft.rrSteal = v; }),
        sw('Fuga de combustible, 3 kg por segundo', () => f().leak > 0, (v) => { f().leak = v ? 3 : 0; })),
        c.ags ? el('button', { class: 'btn', style: 'margin-top:.7rem;width:100%', onclick: () => { const k = app.craft; if (k.destroyed || k.fail.agc) return; k.killAGC(); app.alarm?.(); banner('El ordenador principal ha muerto. Pasa GUID CONT a AGS', true); } }, 'Matar el ordenador principal') : null,
        el('button', { class: 'btn', style: 'margin-top:.7rem;width:100%', onclick: () => { if (!app.craft.destroyed) app.craft.powerGlitch(); banner('Corte de corriente: el ordenador rearranca.', true); } }, 'Cortar la corriente un instante')),
      group('Condiciones',
        range('Gravedad', 0.5, 1.5, 0.01, () => f().gravity, (v) => { f().gravity = v; }, (v) => num(v * 100) + ' % de la lunar'),
        range('Potencia del motor', 0.3, 1.2, 0.05, () => f().power, (v) => { f().power = v; }, (v) => num(v * 100) + ' %'),
        range('Deriva de la plataforma', 0, 5, 0.1, () => f().drift, (v) => { f().drift = v; }, (v) => num(v, 1) + '° por minuto'),
        range('Combustible de descenso', 0, 8248, 50, () => app.craft.mass.descProp, (v) => { app.craft.mass.descProp = v; }, (v) => num(v) + ' kg'),
        el('button', { class: 'btn', style: 'width:100%;margin-top:.5rem', onclick: () => { Object.assign(f(), { engine: false, power: 1, leak: 0, jet: -1, radar: false, gravity: 1, drift: 0 }); app.craft.rrSteal = false; api.update(); banner('Todo vuelve a la normalidad.'); } }, 'Arreglarlo todo')),
      group('Aborto', abortButtons()));
    else if (c.apollo) {
      const btn = (t, fn) => el('button', { class: 'btn', style: 'width:100%', onclick: () => { if (!app.speed) app.setSpeed(1); fn(app.craft); } }, t), L = [];
      if (c.phase === 'launch') L.push(btn('Parar un motor del cohete', (k) => k.engineOut()), btn('Averiar la plataforma del Saturn', (k) => k.platformFail()), btn('Soltar ya la segunda etapa', (k) => k.stack === 'S2' ? k.stageEarly() : banner('Espera a la segunda etapa.')), btn('¡Rayo! Rearrancar el ordenador', (k) => { k.powerGlitch(); banner('Rayo: el ordenador se rearranca.', true); }), btn('Abortar con la torre de escape', (k) => k.abortLaunch()));
      if (c.phase === 'tli') L.push(btn('Parar la tercera etapa a medias', (k) => { if (k.engines) k.engineOut(); else banner('Espera a que el motor esté encendido.'); }), btn('TLI INHIBIT: cancelar la salida', (k) => k.engines ? banner('Demasiado tarde: el motor ya empuja.') : k.inhibitTLI()));
      if (c.phase === 'burn') L.push(sw('Motor principal averiado', () => f().sps, (v) => { f().sps = v; }));
      if (c.phase === 'dock' || c.phase === 'redock' || c.phase === 'burn') L.push(sw('Propulsor atascado', () => f().jet === 0, (v) => { f().jet = v ? 0 : -1; }));
      if (c.phase === 'entry') L.push(btn('Matar el ordenador', (k) => { if (k.fail.agc || k.chute || k.stack !== 'CM') { banner(k.stack !== 'CM' ? 'Espera a soltar el módulo de servicio.' : 'Ya no hay nada que matar.'); return; } k.killAGC(); app.alarm?.(); banner('El ordenador ha muerto. SC CONT a SCS y mira el EMS', true); }), sw('Propulsores de la cápsula averiados', () => !!f().roll, (v) => { f().roll = v; }), sw('Un paracaídas no se abre', () => !!f().chute, (v) => { f().chute = v; }), sw('Ningún paracaídas se abre', () => !!f().chutes, (v) => { f().chutes = v; }));
      if (c.phase !== 'launch') L.push(btn('Cortar la corriente un instante', (k) => { k.powerGlitch(); banner('Corte de corriente: el ordenador rearranca.', true); }));
      root.append(el('p', { class: 'note' }, 'Cambia la historia en pleno vuelo. El software original no sabe qué has roto.'), group('Averías', el('div', { class: 'fails' }, ...L)));
    } else root.append(el('p', { class: 'note' }, 'Las averías se provocan durante un descenso. Elige una de estas situaciones para empezar.'));
    root.append(group('Situaciones preparadas', el('div', {}, ...Object.entries(SCENARIOS).filter(([k]) => k[0] === 'x' || k === 'final' || k === 'tli2').map(([id, s]) => el('button', { class: 'mi', onclick: () => { scrollTo(0, 0); start(id); } }, el('strong', {}, s.title), el('small', {}, s.when), el('span', {}, s.text))))));
  };
  const api = { reset: () => { built = null; }, show: () => { if (built !== app.craft) { build(); built = app.craft; } }, update: () => { if (built === app.craft && app.craft.fail) sync.forEach((g) => g()); } };
  let built = null;
  return api;
}
