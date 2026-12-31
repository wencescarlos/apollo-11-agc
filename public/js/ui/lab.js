import { LAB, PARAMS, PATCHES, EXPERIMENTS, read, readLv, encode, assemble, sysOf, param } from '../sim/lab.js';
import { AGC } from '../agc/cpu.js';
import { ROMS, book, json, address } from './listing.js';
import { alterNow } from '../sim/scenarios.js';
/* El laboratorio: cambiar los datos y el código del software original, y volar con ello. */
const oct = (n) => (n & 0o77777).toString(8).padStart(5, '0'), signed = (w) => (w & 0o40000 ? -(0o37777 & ~w) : w), ropes = {};
const ropeOf = (r) => (ropes[r] ??= fetch(`roms/${r === 'artemis072' ? 'artemis072' : r}.bin`).then((x) => x.arrayBuffer()).then((b) => new AGC(new Uint8Array(b)).fixed));

export function makeLab({ app, el, num, titles, fly, onChange, banner, close }) {
  const E = () => LAB.edits, save = () => { LAB.save(); onChange(); }; let wrom = 'luminary099', wname = '', refresh = () => {};
  const fmt = (v, p) => num(v, p.step >= 1 ? 0 : p.step >= 0.1 ? 1 : 2) + (p.unit ? ' ' + p.unit : '');
  const originals = (async () => { const [l, c, sv, ls, lm, cs, cm, lr, cr] = await Promise.all([json('pdi'), json('entry'), json('as506'), json('luminary099.sym'), json('luminary099.map'), json('comanche055.sym'), json('comanche055.map'), ropeOf('luminary099'), ropeOf('comanche055')]);
    return Object.fromEntries(PARAMS.map((p) => [p.id, p.sys === 'SV' ? readLv(sv.state, p) : p.sys === 'LM' ? read({ erasable: l.agc.erasable, fixed: lr }, p, ls, lm.labels) : read({ erasable: c.agc.erasable, fixed: cr }, p, cs, cm.labels)])); });
  let orig = null;

  /** Una misión donde se note lo que hay cambiado. */
  function suggest() { const x = EXPERIMENTS.find((q) => same(q)); if (x) return x.go; const ks = Object.keys(E().params); if (ks.some((k) => k.startsWith('SV'))) return 'launch'; if (ks.some((k) => k.startsWith('CM'))) return 'entry'; if (E().patches.length) return 'alarm'; const w = E().words[0]; if (w) return sysOf(w.rom) === 'CM' ? (w.rom === 'comanche055' ? 'csm' : ROMS[w.rom]?.[1]) : ROMS[w.rom]?.[1]; return 'pdi'; }
  const same = (x) => JSON.stringify([x.edits.params || {}, x.edits.patches || []]) === JSON.stringify([E().params, E().patches]) && !E().words.length;
  function list() { // lo que hay cambiado, con su botón para quitarlo
    const off = (f) => el('button', { class: 'btn small', onclick: () => { f(); save(); refresh(); } }, 'Quitar'), o = [];
    for (const [k, v] of Object.entries(E().params)) { const p = param(k); if (p) o.push(el('li', {}, el('span', {}, `${p.name}: ${fmt(v, p)}${orig ? `, en vez de ${fmt(orig[k], p)}` : ''}`), off(() => delete E().params[k]))); }
    for (const k of E().patches) o.push(el('li', {}, el('span', {}, PATCHES[k].name), off(() => { E().patches = E().patches.filter((x) => x !== k); })));
    for (const w of E().words) o.push(el('li', {}, el('span', {}, `${w.name}: ${w.txt}`, el('small', {}, ' ' + (ROMS[w.rom]?.[0] || w.rom))), off(() => { E().words = E().words.filter((x) => x !== w); })));
    return o;
  }
  function page(path) {
    const root = el('div', { class: 'lab' }), state = el('div', { class: 'estado' }), exps = el('div', { class: 'exps' }), groups = el('div', { class: 'nums' }), free = el('div', { class: 'libre' });
    root.append(el('p', { class: 'lead' }, 'Aquí se cambia el programa de verdad: las palabras de memoria con las que volaron. Después eliges una misión y el ordenador hace lo que le has dicho.'), state,
      el('h3', {}, 'Experimentos preparados'), el('p', { class: 'note' }, 'Cada uno sustituye a lo que tengas cambiado. Lo que ocurre está comprobado con la tripulación automática.'), exps,
      el('h3', {}, 'Cambia los datos'), el('p', { class: 'note' }, 'Valores del Apolo 11. El cambio vale para todas las misiones cuyo programa tenga ese dato.'), groups,
      el('h3', {}, 'Cambia cualquier palabra'), el('p', { class: 'note' }, 'Una variable o una instrucción, por su nombre. Se puede escribir una instrucción del ordenador, un número decimal (DEC) o uno octal (OCT).'), free);
    const flying = () => app.craft && !app.craft.destroyed && (app.craft.agc) && app.id;
    refresh = () => {
      const n = LAB.size, L = list(), go = suggest();
      state.replaceChildren(...(n ? [el('label', { class: 'switch' }, (() => { const i = el('input', { type: 'checkbox', onchange: () => { E().on = i.checked; save(); refresh(); } }); i.checked = E().on; return i; })(), el('span'), E().on ? `${n} ${n === 1 ? 'cambio activo' : 'cambios activos'}` : `${n} ${n === 1 ? 'cambio guardado' : 'cambios guardados'}, sin usar`), el('ul', {}, ...L),
        el('div', { class: 'acc' }, el('button', { class: 'btn go', onclick: () => { E().on = true; save(); fly(go); } }, `Volar con esto: ${titles(go)}`), flying() ? el('button', { class: 'btn', onclick: async () => { E().on = true; save(); const k = await alterNow(app.craft, app.rom); banner(k ? `Escrito en la memoria: ${k} ${k === 1 ? 'palabra' : 'palabras'}.` : 'Nada de esto existe en el programa que vuela ahora.'); if (k) { app.altered = true; app.voices.fic = true; } onChange(); close(); } }, 'Escribirlo en la nave que vuela ahora') : '', el('button', { class: 'btn', onclick: () => { LAB.reset(); save(); refresh(); } }, 'Volver al original'))] : [el('p', {}, 'Ahora mismo vuelas con el software original, sin tocar.')]));
      exps.replaceChildren(...EXPERIMENTS.map((x) => { const on = LAB.active && same(x), d = el('details', { class: 'exp' + (on ? ' on' : ''), id: 'x-' + x.id, open: path === x.id }, el('summary', {}, x.title, on ? el('em', {}, 'Cargado') : ''), el('p', {}, x.text), el('p', {}, el('strong', {}, 'Qué pasa. '), x.see), el('p', {}, el('button', { class: 'btn go', onclick: () => { LAB.use(x); save(); fly(x.go); } }, 'Cargarlo y volar'))); return d; }));
      const by = {}; for (const p of PARAMS) (by[p.g] ??= []).push(p);
      const open = new Set([...groups.querySelectorAll('details[open]')].map((d) => d.dataset.g)); groups.replaceChildren(...Object.entries(by).map(([g, ps]) => el('details', { class: 'ref', 'data-g': g, open: open.has(g) || ps.some((p) => path === 'p:' + p.id || p.id in E().params) }, el('summary', {}, g), ...ps.map(control))));
    };
    function control(p) {
      const cur = () => E().params[p.id] ?? orig?.[p.id], box = el('div', { class: 'par1' + (p.id in E().params ? ' mod' : ''), id: 'p-' + p.id });
      const i = el('input', { type: 'number', inputmode: p.min < 0 ? 'text' : 'decimal', min: p.min, max: p.max, step: 'any', 'aria-label': p.name }), r = el('input', { type: 'range', min: p.min, max: p.max, step: p.step, 'aria-label': p.name }), o = el('small', {}), u = el('button', { class: 'btn small', onclick: () => { delete E().params[p.id]; save(); refresh(); } }, 'Original');
      const paint = () => { const v = cur(); if (v === undefined) return; if (document.activeElement !== i) i.value = +v.toFixed(p.step >= 1 ? 0 : 3); r.value = v; u.hidden = !(p.id in E().params); box.classList.toggle('mod', p.id in E().params); o.textContent = orig ? `Original: ${fmt(orig[p.id], p)}. Variable ${p.sym}${p.off ? ' +' + p.off : ''}.` : ''; };
      const set = (v, done) => { v = Math.max(p.min, Math.min(p.max, v)); if (!Number.isFinite(v)) return paint(); if (orig && Math.abs(v - orig[p.id]) < p.step / 2) delete E().params[p.id]; else E().params[p.id] = v; paint(); if (done) { save(); refreshState(); } };
      r.oninput = () => set(+r.value); r.onchange = () => set(+r.value, 1); i.onchange = () => { set(+i.value.replace(',', '.'), 1); i.blur(); paint(); };
      box.append(el('label', {}, el('strong', {}, p.name), el('span', {}, p.what)), el('div', { class: 'ajuste' }, r, i, el('i', {}, p.unit)), el('div', { class: 'pie' }, o, u)); paint(); return box;
    }
    const refreshState = () => { const y = root.closest('#hview')?.scrollTop; const keep = groups.replaceChildren; groups.replaceChildren = () => {}; refresh(); groups.replaceChildren = keep; if (y !== undefined) root.closest('#hview').scrollTop = y; };
    if (path?.startsWith('v:')) { const [, r, ...n] = path.split(':'); wrom = r; wname = n.join(':'); }
    words(free); refresh();
    (orig ? Promise.resolve(orig) : originals()).then((o) => { orig = o; refresh(); const t = path && root.querySelector(path.startsWith('p:') ? '#' + CSS.escape('p-' + path.slice(2)) : path.startsWith('v:') ? '.libre' : '#x-' + path); t?.scrollIntoView({ block: 'center' }); }).catch(() => {});
    return root;
  }
  /** El editor de palabras sueltas. */
  function words(box) {
    const sel = el('select', { 'aria-label': 'Programa', onchange: () => { wrom = sel.value; look(); } }, ...Object.entries(ROMS).map(([k, [n]]) => el('option', { value: k }, n))); sel.value = wrom;
    const name = el('input', { class: 'search', placeholder: 'Nombre o dirección, como TENDBRAK, ELEACH o P66VERT +1', 'aria-label': 'Variable o etiqueta', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', autocomplete: 'off', value: wname, oninput: () => { wname = name.value; look(); } });
    const val = el('input', { class: 'search', placeholder: 'DEC 24, OCT 1202, CAF FOUR…', 'aria-label': 'Contenido nuevo', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false', autocomplete: 'off', oninput: () => check() }), info = el('div', { class: 'ahora' }), msg = el('p', { class: 'note' }), ok = el('button', { class: 'btn', disabled: true, onclick: () => add() }, 'Guardar el cambio');
    let spot = null, word = null, k = 0;
    async function look() {
      const id = ++k; spot = null; info.replaceChildren(); check(); if (!wname.trim()) return; try {
        const b = await book(wrom); if (id !== k) return; const t = wname.trim().toUpperCase(), f = (n) => { const q = b.labels.find((l) => l[1] === n); return q ? { F: 1, a: q[0] } : n in b.sym ? { a: b.sym[n] } : null; };
        let s = f(t), plus = 0; const m = /^(\S+?)\s*([+-])\s*(\d+)$/.exec(t); if (!s && m) { s = f(m[1]); plus = (m[2] === '-' ? -1 : 1) * m[3]; }
        const c = /^([0-7]{1,2}),([0-7]{4})$/.exec(t), e = /^E([0-7]),([0-7]{3,4})$/.exec(t); if (!s && c) s = { F: 1, a: parseInt(c[1], 8) * 1024 + ((parseInt(c[2], 8) - 0o2000) & 1023) }; if (!s && e) s = { a: +e[1] * 256 + (parseInt(e[2], 8) & 255) };
        if (!s) { const like = [...b.labels.map((l) => l[1]), ...Object.keys(b.sym)].filter((n) => n.startsWith(t)).slice(0, 8); info.append(el('p', { class: 'note' }, like.length ? 'Quizá: ' : 'No hay nada con ese nombre en este programa.'), ...like.map((n) => el('button', { class: 'btn small', onclick: () => { name.value = wname = n; look(); } }, n))); return; }
        s.a += plus; const mem = s.F ? await ropeOf(wrom) : (await json(ROMS[wrom][1])).agc.erasable; if (id !== k || !(s.a >= 0 && s.a < mem.length)) return; spot = { ...s, name: t, was: mem[s.a], at: s.F ? s.a : null, b };
        const line = s.F ? b.lines.find((l) => l.startsWith(s.a.toString(16) + '\t')) : null; info.append(el('p', {}, `${s.F ? `Memoria fija ${(s.a >> 10).toString(8)},${((s.a & 1023) + 0o2000).toString(8)}` : `Memoria borrable ${address(s.a)}`}. Ahora contiene `, el('b', {}, oct(spot.was)), ` en octal, ${num(signed(spot.was))} en decimal.`), line ? el('pre', {}, line.slice(line.indexOf('\t') + 1).replace(/\t/g, '    ').trim()) : ''); if (!s.F) info.append(el('p', { class: 'note' }, 'Se escribe al empezar la misión. Si el programa vuelve a calcular esta variable, tu valor durará poco.')); check();
      } catch (e) { info.replaceChildren(el('p', {}, e.message)); }
    }
    function check() { word = null; ok.disabled = true; if (!spot || !val.value.trim()) { msg.textContent = ''; return; } try { word = assemble(val.value, spot.at, spot.b.sym, spot.b.labels); msg.textContent = `Se guardará ${oct(word)} en octal, ${num(signed(word))} en decimal.${word === spot.was ? ' Es lo que ya había.' : ''}`; ok.disabled = word === spot.was; } catch (e) { msg.textContent = e.message; } }
    function add() { const w = { rom: wrom, a: spot.a, w: word, F: spot.F, name: spot.name, txt: val.value.trim().toUpperCase() }; E().words = E().words.filter((x) => !(x.rom === w.rom && x.a === w.a && !!x.F === !!w.F)); E().words.push(w); E().on = true; save(); val.value = ''; check(); refresh(); msg.textContent = 'Guardado. Lo tienes arriba, en la lista de cambios.'; }
    box.append(sel, name, info, val, msg, ok); if (wname) look();
  }
  return { page };
}
