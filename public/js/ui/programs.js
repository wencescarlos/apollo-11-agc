import { app, el, start, setSpeed, banner } from '../app.js';
import { CATALOG, PROGRAM } from '../sim/programs.js';
import { SCENARIOS } from '../sim/scenarios.js';
/** El catálogo de programas de Comanche 055, con un botón para verlos funcionar. */
export function programsPanel(root) {
  const now = el('div'), rows = {}; let built = false, key = null;
  const home = (p) => { const c = app.craft, s = SCENARIOS[app.id]; if (!p[3]) return true; if (app.rom !== 'comanche055' || c.destroyed || c.landed) return false; if (p[3] === 'csm') return app.id === 'csm'; if (p[3] === 'stars') return s.file === 'stars'; return app.id === p[3] || (p[3] === 'launch' && c.phase === 'launch' && c.met < 0); };
  const go = async (n) => {
    const p = PROGRAM[n], own = ['csm', 'stars'].includes(p[3]); if (!home(p)) await start(p[3]);
    if (own) { app.crew.try(n); if (!app.auto) document.querySelector('#auto').click(); }
    if (!app.speed) setSpeed(1); scrollTo({ top: 0, behavior: 'smooth' }); app.hojas.keys(); if (!own) banner(p[5] ? `P${n} entra solo en este vuelo. La tripulación se encarga.` : `P${n}: la tripulación lo abre en este vuelo.`);
  };
  const build = () => {
    built = true; root.append(el('p', { class: 'note' }, 'Los programas que la tripulación podía pedir con V37, también los que ningún vuelo necesitó. Pulsa «Ver» y la tripulación lo abre, contesta a lo que pide y te explica cada pantalla. Con la tripulación automática apagada, tecleas tú.'), now,
      ...CATALOG.map(([t, l]) => el('section', { class: 'group' }, el('h3', {}, t), el('ul', { class: 'prog' }, ...l.map((p) => { const b = p[3] ? el('button', { class: 'btn small', 'aria-label': 'Ver P' + p[0], onclick: () => go(p[0]) }, 'Ver') : null; return (rows[p[0]] = el('li', {}, el('b', {}, 'P' + p[0]), el('span', {}, el('strong', {}, p[1]), el('small', {}, p[2] + (p[6] ? ` Antes hay que pasar por P${p[6]}.` : ''))), b)); })))),
      el('div', { class: 'prose' }, el('h2', {}, 'Lo que no se puede probar entero'), el('p', {}, 'P01 solo sirve con la plataforma apagada en la rampa. P53 y P54 piden la retícula de la ventanilla, que no está en el simulador. P20 y P22 esperan marcas del Eagle o del terreno, que tampoco. Y P66 solo entra si la cápsula rebota fuera de la atmósfera, algo que aquí no ocurre. P32 y P73 acaban en una alarma verdadera: con el Eagle camino del suelo, no hay encuentro que valga. Los demás llegan hasta el final.')));
  };
  return { reset: () => { key = null; }, show: () => { if (!built) build(); }, update() {
    const c = app.craft; if (!c || !built) return; const k = app.rom === 'comanche055' && !c.destroyed ? app.dsky.read().prog.trim() : ''; if (k === key) return; key = k; for (const n in rows) rows[n].classList.toggle('on', n === k);
  } };
}
