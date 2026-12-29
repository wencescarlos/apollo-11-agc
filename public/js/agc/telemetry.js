/** Recompone el enlace descendente digital: 50 pares de palabras por segundo, listas de 100 pares. */
const c15 = (x) => (x & 0o40000 ? -(0o37777 & ~x) : x);
export class Downlink {
  constructor(lists) { this.lists = lists; this.words = []; this.last = null; this.count = 0; this.recent = []; }
  push(ch, v) {
    if (ch === 0o34) { this.hi = v; return; }
    if (this.hi === undefined) return;
    this.count += 2;
    this.recent.push(this.hi, v);
    if (this.recent.length > 60) this.recent.splice(0, 2);
    if (v === 0o77340) {                               // palabra de sincronismo: empieza una lista
      if (this.words.length >= 40) this.last = { id: this.words[0].toString(8), words: this.words, n: (this.last?.n || 0) + 1 };
      this.words = [];
    }
    if (this.words.length < 260) this.words.push(this.hi, v);
    this.hi = undefined;
  }
  decode() {
    const l = this.last, def = l && this.lists[l.id];
    if (!def) return null;
    return { id: l.id, title: def.title, n: l.n, fields: def.fields.filter((f) => f[0] < l.words.length).map(([i, name, scale, fmt]) => {
      const a = l.words[i], b = l.words[i + 1] ?? 0, k = scale[0] === 'B' ? 2 ** scale.slice(1) : +scale || 1;
      let value;
      if (fmt === 'DP') value = (c15(a) / 16384 + c15(b) / 268435456) * k;
      else if (fmt === 'SP') value = (c15(a) / 16384) * (scale === '360' ? 180 : k);
      else if (fmt === 'DEC') value = c15(a);
      const oct = (w) => w.toString(8).padStart(5, '0');
      return { name, value, raw: fmt === 'DP' || fmt === '2OCT' ? `${oct(a)} ${oct(b)}` : oct(a) };
    }) };
  }
}
