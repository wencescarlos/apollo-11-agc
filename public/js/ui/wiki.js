import { GROUPS, ARTICLES, CONDITIONS, VARS, REGS, FLAGS_ES } from './wiki-text.js';
import { ROMS, book, json, uses, address } from './listing.js';
import { PARAMS, EXPERIMENTS, read, sysOf } from '../sim/lab.js';
import { VERBS, EXT_VERBS, NOUNS, PROGRAMS, ALARMS } from './reference.js';
/* La wiki: artículos sobre las condiciones del vuelo y todas las variables y banderas de cada programa. */
const oct = (n) => (n & 0o77777).toString(8).padStart(5, '0'), signed = (w) => (w & 0o40000 ? -(0o37777 & ~w) : w), norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

export function makeWiki({ app, el, num, fly, goto }) {
  let rom = 'luminary099', timer = 0; const state = { q: '', kind: 'es', n: 60 };
  const link = (path, text, cls) => el('a', { href: '#wiki' + (path ? '/' + path : ''), class: cls, onclick: (e) => { e.preventDefault(); goto('wiki', path); } }, text);
  const pads = async (r) => { return { erasable: (await json(ROMS[r][1])).agc.erasable }; };
  const par = (name) => PARAMS.find((p) => (p.sym === name || p.alt?.includes(name)) && p.sys === sysOf(rom));
  const es = (name) => VARS[name]?.[0] || par(name)?.what || (FLAGS_ES[name] ? `${FLAGS_ES[name][0]} Apagada: ${FLAGS_ES[name][1].charAt(0).toLowerCase() + FLAGS_ES[name][1].slice(1)}` : '');
  const at = (b, name) => REGS[name] ?? b.sym[name];
  /** Un valor de la memoria, con unidades si se conoce la escala. */
  function show(mem, b, name) {
    const a = at(b, name), v = VARS[name], p = par(name); if (a === undefined || !mem) return null;
    if (p && !p.F && !(v?.[4] > 1)) { const x = read(mem, p, b.sym, b.labels); if (x !== null) return `${pretty(x)} ${p.unit}`.trim(); }
    const m = mem.erasable; if (!v?.[2]) return `${oct(m[a])} en octal`;
    const n = Math.min(v[4] || 1, 3), o = []; for (let i = 0; i < n; i++) { const k = a + i * (v[3] === 2 ? 2 : 1); o.push((v[3] === 'a' ? ((m[k] & 0o40000 ? m[k] - 32768 : m[k]) / 16384) : v[3] === 2 ? signed(m[k]) / 16384 + signed(m[k + 1]) / 16384 / 16384 : signed(m[k]) / 16384) * v[2]); }
    return (o.map(pretty).join(', ') + (v[4] > 3 ? '…' : '') + ' ' + v[1]).trim();
  }
  const pretty = (x) => num(x, Math.abs(x) >= 1000 || Number.isInteger(x) ? 0 : Math.abs(x) >= 100 ? 1 : 2);
  const flagOn = (mem, b, f) => { const w = b.sym.FLAGWRD0 ?? b.sym.STATE; return w === undefined || !mem ? null : !!(mem.erasable[w + f.word] & (1 << (f.bit - 1))); };
  const live = () => (app.craft && app.rom.replace('nby71', '') === rom && !app.craft.destroyed ? app.craft.agc : null);

  // ---- Piezas dentro de los artículos ----------------------------------------------------------
  async function fill(root) {
    const has = [...root.querySelectorAll('[data-vars]')]; for (const a of root.querySelectorAll('a[data-v]')) { a.href = '#wiki/var/' + encodeURIComponent(a.dataset.v); a.onclick = (e) => { e.preventDefault(); const n = a.dataset.v; pick(n); goto('wiki', 'var/' + encodeURIComponent(n)); }; }
    for (const g of root.querySelectorAll('[data-go]')) { const id = g.dataset.go; g.replaceWith(el('p', {}, el('button', { class: 'btn go', onclick: () => fly(id) }, g.textContent))); }
    for (const g of root.querySelectorAll('[data-exp]')) { const x = EXPERIMENTS.find((e) => e.id === g.dataset.exp); g.replaceWith(el('p', { class: 'probar' }, el('strong', {}, '¿Y si lo cambias? '), x.text + ' ', el('a', { href: '#lab', onclick: (e) => { e.preventDefault(); goto('lab', x.id); } }, 'Verlo en el laboratorio'))); }
    for (const g of root.querySelectorAll('[data-ref]')) g.replaceWith(reference(g.dataset.ref));
    for (const d of has) { const names = d.dataset.vars.split(','); pick(names[0]); const r = rom, t = el('div', { class: 'vlist' }); d.replaceWith(t); try { const [b, m] = await Promise.all([book(r), pads(r)]); if (rom !== r) rom = r; t.append(...names.map((n) => { const f = b.flags.get(n), on = f && flagOn(m, b, f), pp = par(n), v = f ? (on ? 'encendida' : 'apagada') : pp?.F ? `${pretty(FIXED[pp.sym])} ${pp.unit}` : ownPad(b, n) ? show(m, b, n) : ''; return build(n, es(n) || b.vars.get(n)?.note || '', v); }), el('small', { class: 'pie' }, `A la derecha, lo que llevaba cargado ${ROMS[r][0]}.`)); } catch (e) { t.append(el('p', {}, e.message)); } }
  }
  const FIXED = { ELEACH: 0.5, AZEACH: 2, VQUIT: 304.8 };
  /** Solo se enseña el valor inicial de lo que se cargaba en tierra: en lo demás no significa nada. */
  const LOADED = /^(R[BA]..G|V[BA]..G|A[BA]..G|VIGN|RIGN|KIGN|TEND|ZOOM|DELQ|LRH|LRWH|LRVMAX|LRALPHA|LRBETA1|LOWC|HIGHC|V2FG|RODSC|ABTCOF|VMIN|YLIM|ABTRDOT|RLS|TLAND|LAD|EMSALT|REFSMMAT|LEMMASS|CSMMASS|MASS|DVTH|DVCN|TIG|LAT\(|LNG\()/, ownPad = (b, n) => LOADED.test(n) || /\bPL\b|PAD LOAD/.test(b.vars.get(n)?.note || '');
  /** Elige el programa de la nave que tiene esa variable. */
  function pick(n) { const lm = PARAMS.find((p) => p.sym === n); if (lm && lm.sys !== sysOf(rom)) rom = lm.sys === 'LM' ? 'luminary099' : 'comanche055'; else if (['D', 'ROLLC', 'LATANG', 'THETAH', 'EMSALT', 'LADPAD', 'HEADSUP', 'DVTHRESH', 'LAT(SPL)', 'LNG(SPL)'].includes(n)) rom = 'comanche055'; else if (sysOf(rom) === 'CM' && (VARS[n] || FLAGS_ES[n])) rom = 'luminary099'; }
  function build(n, text, v) { const a = link('var/' + encodeURIComponent(n), '', 'vr'); a.append(el('strong', {}, n), el('span', {}, text), v ? el('b', {}, v) : ''); return a; }
  function reference(k) {
    const t = (title, rows) => el('details', { class: 'ref' }, el('summary', {}, title), el('table', {}, ...rows.map(([a, b]) => el('tr', {}, el('td', {}, a), el('td', {}, b)))));
    if (k === 'verbs') return t('Verbos', [...VERBS, ...EXT_VERBS].map((v) => ['V' + v[0], v[1] + (v[3] === 'L' ? ' (módulo lunar)' : v[3] === 'C' ? ' (módulo de mando)' : '')]));
    if (k === 'nouns') return t('Nombres más usados', NOUNS.map((n) => ['N' + n[0], n[1] + (n[3] === 'L' ? ' (módulo lunar)' : n[3] === 'C' ? ' (módulo de mando)' : '')]));
    if (k === 'alarms') return t('Alarmas', Object.entries(ALARMS).sort());
    return el('div', {}, t('Programas del módulo lunar', PROGRAMS.L.map((p) => ['P' + p[0], p[1]])), t('Programas del módulo de mando', PROGRAMS.C.map((p) => ['P' + p[0], p[1]])));
  }

  // ---- Páginas ---------------------------------------------------------------------------------
  function index() {
    return el('div', { class: 'wk' },
      el('p', { class: 'lead' }, 'Cómo pensaba el software del Apolo: qué miraba, qué comparaba y cuándo decidía. Las cifras salen del código y de la memoria que voló.'),
      el('div', { class: 'wcols' }, ...GROUPS.map(([g, list]) => el('section', {}, el('h3', {}, g), ...list.map((k) => { const a = link(k, '', 'wa'); a.append(el('strong', {}, ARTICLES[k][0]), el('span', {}, ARTICLES[k][1])); return a; })))),
      el('h3', {}, 'Todas las variables'), el('p', {}, 'Las 1.600 variables y banderas de cada programa, con su dirección, su comentario original, dónde se usan y lo que valen ahora mismo si estás en vuelo.'), el('p', {}, el('button', { class: 'btn', onclick: () => goto('wiki', 'variables') }, 'Abrir la lista de variables')),
      el('h3', {}, 'Las condiciones, de un vistazo'), el('p', { class: 'note' }, 'En el Apolo 11. Toca una para ver la explicación.'),
      el('div', { class: 'vlist' }, ...CONDITIONS.map(([w, c, v, art]) => { const a = link(art, '', 'vr cond'); a.append(el('strong', {}, w), el('span', {}, c), v ? el('b', {}, v) : ''); return a; })));
  }
  function article(k) {
    const [t, sub, html] = ARTICLES[k], d = el('article', { class: 'prose wk' }); d.innerHTML = html; fill(d);
    const all = GROUPS.flatMap((g) => g[1]), nx = all[all.indexOf(k) + 1];
    return el('div', {}, el('h2', { class: 'wt' }, t), el('p', { class: 'lead' }, sub), d, nx ? el('p', { class: 'sig' }, 'Sigue: ', link(nx, ARTICLES[nx][0])) : '');
  }
  const romSel = (then) => { const s = el('select', { 'aria-label': 'Programa', onchange: () => { rom = s.value; then(); } }, ...Object.entries(ROMS).map(([k, [n]]) => el('option', { value: k }, n))); s.value = rom; return s; };
  function variables() {
    const list = el('div', { class: 'vlist' }), count = el('p', { class: 'note' }), kinds = el('div', { class: 'chips' }), q = el('input', { class: 'search', type: 'search', placeholder: 'Nombre, palabra o dirección', 'aria-label': 'Buscar variable', value: state.q, oninput: () => { state.q = q.value; state.n = 60; if (state.q && state.kind === 'es') state.kind = 'all'; draw(); } });
    const K = { es: 'Explicadas', pl: 'Cargadas en tierra', fl: 'Banderas', all: 'Todas' };
    async function draw() {
      const r = rom; kinds.replaceChildren(...Object.entries(K).map(([k, t]) => el('button', { type: 'button', 'aria-pressed': String(state.kind === k), onclick: () => { state.kind = k; state.n = 60; draw(); } }, t))); if (!list.children.length) count.textContent = 'Cargando el listado original…';
      try {
        const [b, m] = await Promise.all([book(r), pads(r)]); if (r !== rom) return; const s = norm(state.q.trim());
        let L = [...Object.keys(REGS).filter((n) => !b.vars.has(n)).map((n) => ({ name: n, at: REGS[n], note: '' })), ...b.vars.values(), ...b.flags.values()];
        L = L.filter((v) => (state.kind === 'all' || (state.kind === 'es' ? es(v.name) : state.kind === 'fl' ? v.flag !== undefined : v.flag === undefined && ownPad(b, v.name))));
        if (s) L = L.map((v) => [norm(v.name) === s ? 0 : norm(v.name).startsWith(s) ? 1 : norm(v.name).includes(s) ? 2 : norm([es(v.name), v.note, v.head, v.set, v.reset, v.at !== undefined ? address(v.at) : ''].join(' ')).includes(s) ? 3 : 9, v]).filter((x) => x[0] < 9).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
        else if (state.kind === 'es') L.sort((x, y) => x.name.localeCompare(y.name));
        count.textContent = L.length ? `${num(L.length)} ${L.length === 1 ? 'resultado' : 'resultados'}.` : 'Nada con ese nombre. Prueba con otra palabra: los comentarios están en inglés.';
        list.replaceChildren(...L.slice(0, state.n).map((v) => build(v.name, es(v.name) || (v.flag !== undefined ? v.set : v.note || (v.head ? 'Grupo: ' + v.head : 'Sin comentario en el listado')), v.flag !== undefined ? '' : ownPad(b, v.name) ? show(m, b, v.name) : '')), L.length > state.n ? el('button', { class: 'btn', onclick: () => { state.n += 200; draw(); } }, `Mostrar más, quedan ${num(L.length - state.n)}`) : '');
      } catch (e) { count.textContent = e.message; }
    }
    draw(); return el('div', {}, el('h2', { class: 'wt' }, 'Variables'), el('p', { class: 'lead' }, 'Las explicadas están en español. Las demás conservan el comentario que dejaron los programadores, en inglés.'), romSel(() => { list.replaceChildren(); draw(); }), q, kinds, count, list);
  }
  function variable(name) {
    const d = el('div', {}, el('h2', { class: 'wt mono' }, name), el('p', { class: 'note' }, 'Cargando…')); const draw = async () => {
      try {
        const r = rom, [b, m] = await Promise.all([book(r), pads(r)]); if (r !== rom || !d.isConnected) return; const f = b.flags.get(name), v = b.vars.get(name), a = f ? undefined : at(b, name), p = par(name), fl = b.labels.find((l) => l[1] === name);
        const now = el('b'), out = [el('h2', { class: 'wt mono' }, name), romSel(draw)];
        if (!f && a === undefined && !fl) { d.replaceChildren(...out, el('p', {}, `Este programa no tiene ${name}. Elige otro arriba.`)); return; }
        const T = es(name); if (T && !f) out.push(el('p', { class: 'lead' }, T));
        const rows = []; let tick = null;
        if (f) { const E = FLAGS_ES[name]; rows.push(['Encendida', E ? E[0] : f.set || '—'], ['Apagada', E ? E[1] : f.reset || '—'], ['Dónde está', `Bandera ${f.flag}: bit ${f.bit} de FLAGWRD${f.word}`]); if (E) rows.push(['Comentario original', `(SET) ${f.set}  (RESET) ${f.reset}`]); tick = (g) => { const o = flagOn(g, b, f); return o === null ? null : o ? 'Encendida' : 'Apagada'; }; }
        else if (a !== undefined) {
          const same = [...b.vars.values()].filter((x) => x.at === a && x.name !== name).map((x) => x.name); rows.push(['Dirección', `${address(a)} en octal${a >= 768 ? `, banco borrable ${a >> 8}` : ''}`]);
          if (v?.def) rows.push(['Definición', v.def]); if (v?.note) rows.push(['Comentario original', v.note]); if (v?.head) rows.push(['Grupo', v.head]); if (ownPad(b, name)) rows.push(['Al empezar', `${show(m, b, name)}`]);
          if (same.length) rows.push(['Comparte sitio con', same.slice(0, 12).join(', ') + (same.length > 12 ? ` y ${same.length - 12} más` : '')]); tick = (g) => show(g, b, name);
        } else rows.push(['Dónde está', `Memoria fija, banco ${(fl[0] >> 10).toString(8)}, dirección ${((fl[0] & 1023) + 0o2000).toString(8)}`]);
        const g = live(); if (g && tick) rows.unshift(['Ahora mismo', now]);
        out.push(el('dl', { class: 'dat' }, ...rows.flatMap(([k, x]) => [el('dt', {}, k), el('dd', {}, x)])));
        if (!f && (p || a !== undefined)) out.push(el('p', {}, el('button', { class: 'btn', onclick: () => goto('lab', p ? 'p:' + p.id : 'v:' + rom + ':' + name) }, 'Cambiarla en el laboratorio')));
        const U = uses(b.lines, name), tot = [...U.values()].reduce((s, x) => s + x.length, 0); out.push(el('h3', {}, 'Dónde se usa')); if (!tot) out.push(el('p', {}, 'No aparece por su nombre en ninguna instrucción. Suele leerse como parte de un grupo, o desde otra dirección.'));
        else out.push(el('p', { class: 'note' }, `${num(tot)} ${tot === 1 ? 'vez' : 'veces'} en ${num(U.size)} ${U.size === 1 ? 'módulo' : 'módulos'}.`), ...[...U].sort((x, y) => y[1].length - x[1].length).map(([mod, L], i) => el('details', { class: 'ref', open: i === 0 }, el('summary', {}, `${mod.replace(/_/g, ' ')} (${L.length})`), el('pre', {}, L.slice(0, 40).join('\n') + (L.length > 40 ? `\n… y ${L.length - 40} más` : '')))));
        d.replaceChildren(...out); clearInterval(timer); const up = () => { const q = live(); if (!d.isConnected) return clearInterval(timer); if (q && tick) now.textContent = tick(q); }; up(); if (g) timer = setInterval(up, 500);
      } catch (e) { d.replaceChildren(el('h2', { class: 'wt mono' }, name), el('p', {}, e.message)); }
    }; setTimeout(draw); return d;
  }
  return { page(path) { const [a, b] = [path.split('/')[0], path.split('/').slice(1).join('/')]; return a === 'variables' ? variables() : a === 'var' ? variable(decodeURIComponent(b)) : ARTICLES[a] ? article(a) : index(); }, title: (path) => (path === 'variables' ? 'Variables' : path.startsWith('var/') ? 'Variables' : ARTICLES[path] ? ARTICLES[path][0] : 'Wiki'), up: (path) => (path.startsWith('var/') ? 'variables' : path ? '' : null), setRom(r) { if (ROMS[r]) rom = r; } };
}
