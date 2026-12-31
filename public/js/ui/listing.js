/*
 * Lee el listado original que acompaña a cada programa y saca de él las variables, las banderas y sus comentarios.
 */
const texts = {}, books = {};
export const source = (f) => (texts[f] ??= fetch(`data/${f}.src.txt`).then((r) => { if (!r.ok) throw new Error('No se ha podido cargar el listado. Comprueba la conexión.'); return r.text(); }).catch((e) => { delete texts[f]; throw e; }));
const data = {}; export const json = (f) => (data[f] ??= fetch(`data/${f}.json`).then((r) => { if (!r.ok) throw new Error('No se han podido cargar los datos. Comprueba la conexión.'); return r.json(); }).catch((e) => { delete data[f]; throw e; }));
/** Programa -> nombre y una misión cuya memoria inicial sirve de ejemplo. */
export const ROMS = {
  luminary099: ['Luminary 099, Eagle (Apolo 11)', 'pdi'], comanche055: ['Comanche 055, Columbia (Apolo 11)', 'entry'], luminary116: ['Luminary 116, Intrepid (Apolo 12)', 'a12pdi'], comanche067: ['Comanche 67, Yankee Clipper (Apolo 12)', 'a12entry'],
  lm131r1: ['Luminary 131, Aquarius (Apolo 13)', 'a13pdi'], manche72r3: ['Manche 72, Odyssey (Apolo 13)', 'a13entry'], luminary178: ['Luminary 178, Antares (Apolo 14)', 'a14pdi'], luminary210: ['Luminary 210, Apolos 15 a 17', 'a15pdi'],
  artemis072: ['Artemis 72, Apolos 14 a 17', 'a15launch'], colossus237: ['Colossus 237, Apolo 8', 'a8entry'], colossus249: ['Colossus 249, Apolo 9', 'a9launch'], manche45r2: ['Manche 45, Charlie Brown (Apolo 10)', 'a10entry'],
};
const clean = (s) => s.replace(/\s+/g, ' ').trim();
/** Columnas reales de una línea con tabuladores de ocho. */
const expand = (s) => { let o = ''; for (const c of s) o += c === '\t' ? ' '.repeat(8 - (o.length % 8)) : c; return o; };
export function parse(text, sym) {
  const vars = new Map(), flags = new Map(); let seen = 0, mod = '', head = '', last = null, gap = true;
  const lines = text.split('\n');
  for (const l of lines) {
    if (l[0] === '@') { mod = l.slice(1); if (/^(ERASABLE|FLAGWORD)_ASS/.test(mod)) seen++; last = null; head = ''; continue; }
    if (mod !== 'ERASABLE_ASSIGNMENTS' && mod !== 'FLAGWORD_ASSIGNMENTS') { if ((seen > 1 && vars.size) || (vars.size > 900 && flags.size > 40)) break; continue; }
    const t = l.slice(l.indexOf('\t') + 1), f = /^(\S+)\s+=\s+0*(\d+)D?\b\s*(?:#(.*))?$/.exec(t);
    if (f && +f[2] < 210 && /[A-Z]/.test(f[1]) && /^\S+\s+=\s+\d{3}D/.test(t)) { const n = +f[2]; last = { name: f[1], flag: n, word: Math.floor(n / 15), bit: 15 - (n % 15), rows: [expand(t).split('#').slice(1).join('#')], col: expand(t).indexOf('#') + 1 }; if (!flags.has(last.name)) flags.set(last.name, last); gap = false; continue; }
    const m = /^([^\s#]\S*)\s+(ERASE|EQUALS|=)([^#]*)(?:#(.*))?$/.exec(t);
    if (m) { if (last?.flag !== undefined && /BIT\d/.test(m[3])) { if (m[4] && /\S/.test(m[4])) { const x = expand(t); last.rows.push(' '.repeat(Math.max(0, x.indexOf('#') + 1 - last.col)) + x.slice(x.indexOf('#') + 1)); } continue; } last = null; if (m[1] in sym && !vars.has(m[1])) { last = { name: m[1], at: sym[m[1]], def: clean(m[2] + ' ' + m[3]), note: clean(m[4] || ''), head }; vars.set(m[1], last); } gap = false; continue; }
    const c = /^\s*#(.*)$/.exec(t); if (!c || !clean(c[1])) { gap = true; if (last?.flag !== undefined && !clean(t)) last = null; continue; }
    if (last?.flag !== undefined) { if (/BIT\s+\d+\s+FLAG/.test(c[1])) { last = null; continue; } const x = expand(t); last.rows.push(' '.repeat(Math.max(0, x.indexOf('#') + 1 - last.col)) + x.slice(x.indexOf('#') + 1)); continue; }
    if (last && !gap && x8(t) >= 24) { last.note = clean(last.note + ' ' + c[1]); continue; }
    if (x8(t) < 24) { head = gap ? clean(c[1]) : clean(head + ' ' + c[1]); if (head.length > 160) head = clean(c[1]); gap = false; last = null; }
  }
  for (const f of flags.values()) { // dos columnas: encendida y apagada
    const cut = Math.max(...f.rows.map((r) => { const m = /\S(\s{2,}|\t)(?=\S)/.exec(r.trimEnd()); return m ? m.index + m[0].length : 0; })), L = [], R = []; for (const r of f.rows) { const k = r.search(/\S/); if (k < 0) continue; const parts = r.trim().split(/\s{2,}/); if (parts.length > 1) { L.push(parts[0]); R.push(parts.slice(1).join(' ')); } else (cut && k >= cut - 3 ? R : L).push(parts[0]); }
    f.set = clean(L.join(' ')); f.reset = clean(R.join(' ')); delete f.rows; delete f.col;
  }
  for (const [k, a] of Object.entries(sym)) if (!vars.has(k) && !flags.has(k)) vars.set(k, { name: k, at: a, def: '', note: '', head: '' });
  return { vars, flags, lines };
}
const x8 = (t) => expand(t).indexOf('#');
export const book = (rom) => (books[rom] ??= Promise.all([source(rom), json(rom + '.sym'), json(rom + '.map')]).then(([t, sym, map]) => ({ rom, sym, labels: map.labels, ...parse(t, sym) })).catch((e) => { delete books[rom]; throw e; }));
/** Dónde se usa un nombre: módulo -> líneas. */
export function uses(lines, name) {
  const out = new Map(), esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp(`(^|[\\s,])${esc}(?=$|[\\s,+-])`); let mod = '';
  for (const l of lines) { if (l[0] === '@') { mod = l.slice(1); continue; } if (/_ASSIGNMENTS$|^ASSEMBLY/.test(mod) || !l.includes(name)) continue; const t = l.slice(l.indexOf('\t') + 1), code = t.split('#')[0]; if (!re.test(code)) continue; if (!out.has(mod)) out.set(mod, []); out.get(mod).push(t.replace(/\t/g, '    ').trimEnd()); }
  return out;
}
export const address = (a) => (a < 768 ? a.toString(8).padStart(4, '0') : `E${a >> 8},${(0o1400 + (a & 255)).toString(8)}`);
