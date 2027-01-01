import { VOICES } from './voices-data.js';
import { SAID } from './voices-num.js';
import { DUBS } from './voices-dub-data.js';
import { FICTION } from './voices-fic-data.js';
import { Drama, invented, danger, scary, navigation, lost, late, below, shipOf, motherOf, rushed } from './drama.js';
import { GUIDE } from './voices-guide-data.js';
import { narrate } from './narrator.js';
import { BANG } from '../sim/apollo.js';
/*
 * Las voces de cada vuelo. Las originales suenan en el momento equivalente del vuelo simulado. Solo suenan si lo que dicen está pasando:
 * las alarmas, cuando el ordenador las da; los avisos de combustible, cuando de verdad queda ese combustible.
 * En las misiones inventadas, con el programa modificado o cuando el vuelo se aparta de lo que ocurrió, callan y entran las voces ficticias (drama.js).
 */
const PLAN = VOICES.map((v) => { const w = v[2], k = w[0]; return { id: v[0], len: v[1], kind: k, at: k === 'e' ? w.slice(2) : +w.slice(1), flight: v[6] || 11, v, o: SAID[v[0]]?.[0] || 0 }; }), FT = 3.28084;
for (const v of FICTION) PLAN.push({ id: v[0], len: v[1], kind: 'f', at: '', flight: 0, v, o: 0 });
// Narrador (kind 'n') e instructora de las lecciones (kind 'i')
const TEACH = /^t\d+_/; for (const [k, [n, x]] of Object.entries(GUIDE)) PLAN.push({ id: 'g_' + k, len: n, kind: TEACH.test(k) ? 'i' : 'n', at: '', flight: 0, v: ['g_' + k, n, 'g', 'Narrador', x, ''], o: 0 });
export class Voices {
  constructor(sound, caption) { Object.assign(this, { sound, caption, on: true, cache: {}, queue: [], said: new Set(), playing: null }); this.dub = false; this.guide = true; try { this.on = localStorage.getItem('voces') !== 'no'; this.guide = localStorage.getItem('narrador') !== 'no'; this.dub = { si: true, fondo: 'fondo' }[localStorage.getItem('doblaje')] || false; } catch { /* sin almacenamiento */ } }
  toggle() { this.on = !this.on; try { localStorage.setItem('voces', this.on ? 'si' : 'no'); } catch { /* */ } if (!this.on) this.stop(); }
  setGuide(on) { this.guide = on; try { localStorage.setItem('narrador', on ? 'si' : 'no'); } catch { /* */ } if (!on) this.drop((p) => p.kind === 'i' || p.kind === 'n'); }
  /** Quita de la cola, y de los altavoces, lo que cumpla la condición. */
  drop(f) { this.queue = this.queue.filter((q) => !f(q.p)); if (this.playing && f(this.playing.p)) this.cut(); }
  /** En una lección manda la instructora: los demás callan, salvo que la cosa acabe mal. */
  teaching(c) { return this.guide && this.on && /^t\d/.test(this.id) && !c.destroyed && !c.damaged; }
  /** Un paso de una lección: corta lo que suene. */
  lesson(key) { if (!this.guide) return; const id = 'g_' + key; if (!GUIDE[key]) return; this.drop((p) => p.id !== id); this.said.delete(id); this.say(id, true); }
  /** El narrador. now: aunque ya esté sonando otra cosa. */
  narr(key, now) { if (!this.guide || !GUIDE[key]) return; if (now) this.drop(() => true); this.say('g_' + key, true); }
  /** Grabaciones originales (false), su doblaje al castellano (true), o el doblaje con la voz auténtica por debajo, como en un documental ('fondo'). */
  setDub(on) { this.dub = on === 'fondo' ? on : !!on; try { localStorage.setItem('doblaje', on === 'fondo' ? on : on ? 'si' : 'no'); } catch { /* */ } this.stop(); }
  dubbed(p) { return this.dub && DUBS[p.id]; }
  /** Segundo en que se oye la cifra. */
  at(p) { const D = this.dubbed(p); return D ? (D[2] ? D[2] + this.late : 0) : p.o; }
  /** Con la original de fondo, el doblaje entra un poco después. */
  get late() { return this.dub === 'fondo' ? 0.8 : 0; }
  /** Archivo, rótulo y cifra según el idioma elegido. */
  take(p) { const D = this.dubbed(p), n = SAID[p.id]; return D ? { file: 'd_' + p.id, under: this.dub === 'fondo' ? p.id : null, v: [p.id, D[0], p.v[2], p.v[3] + ' (doblaje)', D[1], ''], said: n && D[2] ? [D[2] + this.late, n[1]] : null } : { file: p.id, v: p.v, said: n }; }
  /** Empieza otra misión, o se retrocede: lo ya pasado no se repite. */
  reset(craft, id, altered) { this.stop(); this.fic = !!altered || invented(id); this.drama = new Drama(craft); this.wreck = false; this.said = new Set(); this.id = id; this.n0 = this.lit = undefined; this.top = 0; this.fresh = true; this.n1202 = 0; this.tig = null; this.peak = 0; this.wait = 0; this.fail = craft?.agc.erasable[this.reg]; }
  stop() { this.queue = []; clearTimeout(this.timer); try { this.playing?.src?.stop(); } catch { /* ya parado */ } this.playing = null; this.caption(null); }
  async load(id) { return (this.cache[id] ??= fetch(`audio/${id}.mp3`).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => this.sound.ctx.decodeAudioData(b, ok, no))).catch((e) => { delete this.cache[id]; throw e; })); }
  /** Altura y velocidad que tendrá la nave cuando se pronuncie la cifra, «o» segundos después de empezar la grabación. */
  ahead(p) { const m = this.m; return !m ? NaN : p.kind === 'h' ? m.h + m.vd * this.at(p) : m.v + m.a * this.at(p); }
  /** Pone una grabación en la cola. Las cifras que llegan tarde se callan. */
  say(id, keep) { const p = PLAN.find((x) => x.id === id); if (!p || this.said.has(id)) return; this.said.add(id); this.queue.push({ p, t: performance.now(), keep, long: 'fin'.includes(p.kind) }); this.next(); }
  /** ¿Hay alguien hablando o a punto? Una grabación que no llega no cuenta. */
  busy() { if (!this.on || !this.sound.ready) return false; if (this.playing) return !!this.playing.src || performance.now() - this.playing.t0 < 4000; return this.queue.some((q) => performance.now() - q.t < 5000); }
  next() {
    if (this.hold?.()) return; // en cámara rápida: espera a que el tiempo se calme
    if (this.playing || !this.on || !this.sound.ready) return; let q; do q = this.queue.shift(); while (q && (q.keep ? q.long && performance.now() - q.t > 14000 : performance.now() - q.t > (q.long ? 2500 : 5000) || this.off(q.p))); if (!q) return;
    const me = (this.playing = { t0: performance.now(), p: q.p, id: q.p.id, level: q.level }), k = this.take(q.p); let low = null; (k.under ? this.load(k.under).then((b) => { low = b; }, () => {}).then(() => this.load(k.file)) : this.load(k.file)).then((buf) => { if (this.playing !== me) return; const w = low ? this.late : 0; me.src = this.sound.voice(buf, w, low); this.caption(q.p.kind === 'i' ? null : k.v, q.solo ? null : k.said); this.timer = setTimeout(() => { this.playing = null; this.caption(null); this.next(); }, (buf.duration + w) * 1000 + (/^f_[hs]_/.test(q.p.id) ? 40 : 300)); }).catch(() => { if (this.playing === me) this.playing = null; });
  }
  /** Si la cifra ya no coincidiría con la nave, mejor callar. */
  off(p) { return (p.kind === 'h' || p.kind === 'v') && this.at(p) > 0 && Math.abs(this.ahead(p) - p.at) > Math.max(12, p.at * 0.06); }
  /** Escuchar una suelta, desde la lista. */
  solo(id) { this.stop(); this.said.delete(id); this.sound.unlock(); this.say(id, true); const q = this.queue.at(-1); if (q) q.solo = true; }
  /** Llamar unas diez veces por segundo. */
  update(c, d, speed) {
    if (this.teaching(c)) { if (speed > 1 && this.playing && this.playing.p.kind !== 'i') this.stop(); this.drama?.step(c, d, this.reg, (id, urgent) => { if (speed === 1 && /^(sink|brace|tilt|over|spin|dry)/.test(id)) this.talk(id, urgent, c); }, this.sym); /* los gritos de peligro pasan siempre */ this.fresh = false; this.next(); return; }
    const F = c.flight || 11; if (!this.fic && this.strays(c, d)) { this.fic = true; this.queue = []; if (this.playing) this.stop(); }
    if (c.destroyed && this.fic && !this.wreck) { this.wreck = true; this.queue = []; if (this.playing) this.stop(); }
    if (this.drama) this.drama.lead = this.lead || 0;
    this.drama?.step(c, d, this.reg, (id, urgent) => { if (!this.fic || this.fresh || speed !== 1) return; this.talk(id, urgent, c); }, this.sym);
    if (this.fic) { this.fresh = speed !== 1; if (speed > 1 && this.playing) this.stop(); this.next(); return; }
    if (speed !== 1 || c.destroyed) { if (this.playing && (speed > 1 || c.destroyed)) this.stop(); this.fresh = true; if (speed !== 1) return; }
    if (c.destroyed) return; if (this.guide) { if (!this.fresh) narrate(this, c, d); else narrate(this, c, d, true); } const say = (id, keep) => { if (!this.fresh) this.say(id, keep); else this.said.add(id); };
    const upto = (kind, x, down) => { for (const p of PLAN) if (p.flight === F && p.kind === kind && !this.said.has(p.id) && (down ? this.ahead(p) + (kind === 'h' ? this.m.vd : this.m.a) * (this.lead || 0) <= p.at : x + (this.lead || 0) >= p.at)) { const late = down ? p.at - x > 90 + p.at * 0.02 : x - p.at > 4; if (this.fresh || late) this.said.add(p.id); else this.say(p.id); } };
    if (F !== 11) this.others(c, F, say, upto); else if (c.stage && c.scenario !== 'ascent') this.eagle(c, d, say, upto); else if (c.apollo && !c.stage) this.columbia(c, say, upto); this.fresh = false; this.next();
  }
  /** Una voz ficticia. urgent: 0, si no hay nada mejor; 1, espera su turno; 2, corta a quien esté hablando. */
  talk(id, urgent, c) {
    const f = 'f_' + id, p = PLAN.find((x) => x.id === f); if (!p) return; if (urgent) this.queue = this.queue.filter((q) => q.keep && urgent < 2); if (urgent === 2 && this.playing?.level !== 2) this.cut();
    // de vez en cuando se llaman por el nombre de la nave, como en la radio de verdad
    const who = p.v[7]?.[0] || '', n = shipOf(c), call = id === 'lost3' && c.stage ? 'f_h_' + motherOf(c) : /^lost[45]|^down|^hard|^stay/.test(id) ? '' : n && urgent < 2 && (this.calls = (this.calls ?? 2) + 1) % 3 === 0 && !/Houston/.test(p.v[4].split(' — ')[0]) ? /^Houston/.test(who) ? 'f_h_' + n : /^Comandante/.test(who) ? 'f_s_' + n : '' : '';
    if (call) { this.said.delete(call); this.say(call, true); } this.said.delete(f); this.say(f, !!urgent); const q = this.queue.at(-1); if (q) q.level = urgent;
  }
  /** Corta lo que suena sin vaciar la cola. */
  cut() { clearTimeout(this.timer); try { this.playing?.src?.stop(); } catch { /* ya parado */ } this.playing = null; this.caption(null); }
  /** El vuelo ya no es el que fue: avería, aborto, golpe o una manera de volar que no tiene nada que ver con aquella. */
  strays(c, d) {
    if (c.tank) return false; const f = c.fail || {}, y = this.sym, bolt = c.agc.restarts > (this.drama?.rst ?? 0); if (c.scenario === 'ascent') return !!(f.agc || c.abort || bolt || late(c, y));
    if (c.end || late(c, y)) return true;
    if (c.stage && lost(c, navigation(c, y))) { this.wrong ??= c.t; if (c.t - this.wrong > (c.altitude() < 9000 && c.radar.good ? 40 : 6) || (navigation(c, y).own < -20 && c.t - this.wrong > 2)) return true; } else this.wrong = undefined;
    if (c.stage && c.altitude?.() < 28 && !c.landed && c.t > (this.lookT || 0)) { this.lookT = c.t + 0.5; const q = below(c); this.pits = q && !q.ok ? (this.pits || 0) + 1 : 0; if (this.pits > 8) return true; }
    // con los motores callados cuando tendrían que empujar, aquello tampoco pasó
    if (c.stage && c.scenario === 'descent' && c.ignited && !c.landed && !c.contact && c.thrust < 100) { this.mute ??= c.t; if (c.t - this.mute > 2) return true; } else this.mute = undefined;
    if (c.stage && scary(danger(c))) { this.odd ??= c.t; if (c.t - this.odd > 0.4) return true; } else this.odd = undefined;
    if (c.stage) return !!(c.abort || c.staged || f.agc || f.engine || f.power < 1 || f.leak || f.jet >= 0 || f.radar || f.gravity !== 1 || (f.drift > 0 && c.ignited) || c.noV57 || c.destroyed || bolt || (c.touchdown && !c.touchdown.ok));
    return !!(c.out > (c.flight === 13 ? 1 : 0) /* el Apolo 13 perdió uno de verdad */ || c.abortT != null || c.lv?.lvfail || c.lv?.cmcGuid || c.held || c.dead || f.sps || f.jet >= 0 || (bolt && !(c.flight === 12 && c.phase === 'launch')) || f.roll || f.chute || f.chutes || f.agc || c.destroyed || rushed(c));
  }
  /** Los demás vuelos: menos grabaciones, con las mismas reglas. */
  others(c, F, say, upto) {
    const ev = (name) => { for (const p of PLAN) if (p.flight === F && p.kind === 'e' && p.at === name) say(p.id, true); }, m = c.marks;
    if (c.tank) { upto('x', c.met - BANG); return; }
    if (c.stage) { if (c.contact && !c.staged && c.scenario === 'descent') ev('contacto'); return; }
    if (c.abortT != null || c.dead || c.held || c.lv?.lvfail) { this.queue = []; return; }
    if (c.phase === 'launch') { if (!c.ended) upto('m', c.met); if (m.seco !== undefined) ev('seco'); }
    if (c.phase === 'tli' && !this.fresh && m.reign === undefined && (this.wait = (this.wait || 0) + 1) > 25) ev('tli');
  }
  eagle(c, d, say, upto) {
    const h = c.altitude() * FT, gv = c.groundVelocity(), R = Math.hypot(...c.r), vd = gv.reduce((n, x, i) => n + x * c.r[i], 0) / R * FT, v = Math.hypot(...gv) * FT, old = this.m, dt = old ? c.t - old.t : 0;
    this.m = { t: c.t, h, vd, v, a: dt > 0 && dt < 2 ? old.a + ((v - old.v) / dt - old.a) * Math.min(1, dt) : old?.a || 0 };
    const tig = this.tig, calm = !c.staged && !c.abort && !c.fail.agc && !c.fail.engine && c.fail.gravity === 1 && c.fail.power === 1 && c.fail.jet < 0 && !c.fail.radar && !c.noV57 && d.prog !== '70' && d.prog !== '71';
    if (c.thrust > 1000 && this.tig == null && !c.landed) this.tig = c.t; if (!calm) { this.queue = []; if (c.staged || c.abort || c.fail.agc) return; }
    if (calm && !c.landed) { const t = this.tig != null ? c.t - this.tig : null; if (d.prog === '63' && t !== null) upto('t', t); if (c.r && c.thrust > 0) { upto('h', h, true); if (d.prog === '63' && t > 60) upto('v', this.m.v, true); } }
    if (calm && c.radar.good && !this.said.has('radar') && d.prog === '63') { say('radar', true); say('luzalt', true); say('deltah', true); }
    if (calm && d.prog === '64' && !this.said.has('p64')) say('p64');
    if (calm && d.prog === '63' && tig != null && c.t - tig > 330 && this.peak > 40000 && c.thrust < 32000 && !this.said.has('gases')) say('gases', true); this.peak = Math.max((this.peak || 0) * 0.999, c.thrust);
    const f = c.agc.erasable[this.reg] & 0o7777; if (f !== this.fail) { this.fail = f; if (f === 0o1202) { const n = ++this.n1202; if (n === 1) { say('alarma1', true); say('alarma2', true); } else if (n === 2) say('misma', true); else if (n === 3) say('copiada', true); } else if (f === 0o1201) say('a1201', true); }
    // combustible: el «bingo» llega cuando quedan veinte segundos de vuelo estacionario
    if (!c.landed && !c.staged && c.thrust > 3000 && h < 3000) { const p = c.mass.descProp, s = p / Math.max(3, c.thrust / 2980) - 20; if (p / 8248 < 0.056) say('cantidad', true); if (p / 8248 < 0.12) { if (s < 61 && s > 40) say('f60', true); if (s < 31 && s > 12) say('f30', true); if (s < 0.5 && !this.said.has('bingo')) { this.said.add('bingo'); this.bingo?.(); } } }
    if (c.contact && !this.said.has('contacto') && !c.staged) { this.queue = []; say('contacto', true); }
    if (c.landed && c.touchdown?.ok && !this.said.has('aguila') && c.t - c.touchdown.t > 3) say('aguila', true);
  }
  columbia(c, say, upto) {
    const ok = !c.out && c.abortT == null && !c.lv?.lvfail && !c.lv?.cmcGuid && !c.agc.restarts && !c.held && !c.dead, m = c.marks; if (!ok) { this.queue = []; return; }
    if (c.phase === 'launch') { if (!c.ended) upto('m', c.met); if (m.ceco1 !== undefined) say('interior'); if (m.ign2 !== undefined) say('segunda'); if (m.seco !== undefined) say('orbita', true); }
    if (c.phase === 'tli' && this.id === 'tli') { if (!this.fresh && c.met < 9853 && !this.said.has('gotli') && (this.wait = (this.wait || 0) + 1) > 25) say('gotli', true); if (m.reign !== undefined) say('igntli', true); }
  }
}
