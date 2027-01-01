import { len, cross, dot, mulS } from '../sim/math.js';
import { MU_MOON } from '../sim/lm.js';
/*
 * Guion de las voces ficticias: mira lo que le pasa a la nave y dice qué frase toca. No sabe qué misión es ni qué va a ocurrir.
 */
const ALT = [12000, 9000, 6000, 3000, 1500, 1000, 700, 500, 300, 200, 150, 100, 75, 50, 30, 20, 10, 5];
/** Misiones que nunca ocurrieron así. */
export const invented = (id) => /^x/.test(id || '') || ['c3', 'm1', 'm8', 'm9', 'a13pdi', 'a13final', 'rte', 'rteentry', 'a15deorbit', 'c7', 'c8', 'c9', 'c10', 'c11', 't11'].includes(id);
/** Altura más baja y más alta de la órbita, en km. */
export function orbit(c) { const mu = c.earth ? 3.986004418e14 : MU_MOON * (c.stage && c.fail?.gravity || 1), R = c.earth ? 6373338 : c.moonRadius, r = len(c.r), v = len(c.v), a = 1 / (2 / r - v * v / mu), h = len(cross(c.r, c.v)), e = Math.sqrt(Math.max(0, 1 - h * h / mu / a)); return [(a * (1 - e) - R) / 1000, a > 0 ? (a * (1 + e) - R) / 1000 : Infinity]; }
/** Cuántas variantes hay de cada frase. */
const MANY = { sink: 3, brace: 3, tilt: 3, spin: 2, drift: 2, climb: 2, hover: 2, cut: 2, redes: 2, recover: 2, advise: 2, work: 3, calm: 4, lost1: 2 }, RAD = Math.PI / 180;
/** Nombre con el que llaman a cada nave por radio. */
const LEM = { 9: '', 10: '', 11: 'eagle', 12: 'intrepid', 13: 'aquarius', 14: 'antares', 15: 'falcon', 16: 'orion', 17: 'challenger' }, CSM = { 8: 'apolo8', 9: 'gumdrop', 10: 'charlie', 11: 'columbia', 12: 'yankee', 13: 'odyssey', 14: 'kitty', 15: 'endeavour', 16: 'casper', 17: 'america' };
export const motherOf = (c) => CSM[c.flight || 11] || '';
export const shipOf = (c) => (c.stage ? LEM : CSM)[c.flight || 11] || '';
/** Peligros de un descenso, mirando cómo se mueve la nave y no lo que cree su ordenador. En un vuelo normal no salta ninguno. */
export function danger(c) {
  const o = {}; if (!c.stage || c.landed || c.destroyed || c.staged || c.abort || c.docked || c.scenario !== 'descent' || !c.ignited) return o;
  const h = c.altitude(), R = len(c.r), g = c.groundVelocity(), vd = dot(g, c.r) / R, vh = Math.sqrt(Math.max(0, dot(g, g) - vd * vd)), tilt = Math.acos(Math.max(-1, Math.min(1, dot(c.body[0], c.r) / R))) / RAD, w = len(c.w) / RAD; o.h = h; o.vd = vd; o.vh = vh; o.tilt = tilt;
  if (h > 2600) { if (w > 16) o.spin = 1; if (tilt > 125) o.over = 1; return o; }
  if (vd < -(6 + 0.045 * h)) o.sink = 1; if (vd < -7 && h / -vd < 3.2) o.brace = 1; if (tilt > 95) o.over = 1; else if (tilt > (h < 150 ? 28 : 68)) o.lean = 1; if (w > 16) o.spin = 1;
  if (h < 45 && vh > 4 + 0.13 * h) o.drift = 1; if (vd > 3.5) o.climb = 1; if (h > 3 && c.thrust < 400) { if (c.mass.descProp < 1) o.dry = 1; else if (!c.contact) o.cut = 1; }
  return o;
}
/** Lo que se equivoca el ordenador del módulo lunar en su altura, en metros, y la altura que él cree tener. Se compara con el suelo y con la cota del lugar: vale la menor diferencia. */
export function navigation(c, y) {
  if (!y?.R || !y.LAND || !c.stage || c.landed || c.staged || c.abort || c.destroyed || c.docked || c.fail?.agc || c.scenario !== 'descent' || !c.ignited) return null;
  const own = len(c.aim(y.R)) - len(c.aim(y.LAND)), a = own - (len(c.r) - c.moonRadius - 3), b = own - c.altitude(); return { own, err: Math.abs(a) < Math.abs(b) ? a : b, fed: !!(c.agc.erasable[y.FLAGWRD0 + 11] & 0o200) && !c.fail.radar && c.radar.good }; // fed: alguien ha tecleado V57 y el radar corrige
}
/** La plataforma se ha ido, o el ordenador no usa el radar: sus números ya no valen. */
export const lost = (c, n) => !!n && (Math.abs(n.err) > (n.fed ? 4000 : 1500) || (n.own < -20 && c.altitude() > 15) || (!n.fed && c.altitude() < 9000 && Math.abs(n.err) > 250)); // con el radar en marcha, al cruzar montañas la altura baila cientos de metros, y es normal
/** Encendido que no llega: ha pasado la hora y nadie lo ha autorizado. */
export function late(c, y) {
  if (c.stage) { if (c.docked || c.staged && c.scenario !== 'ascent' || c.abort || c.end || c.ignited || c.thrust || c.pilot || c.fail?.agc || !y?.TIG || !/^(ascent|descent)$/.test(c.scenario) || (c.scenario === 'ascent') !== !!c.landed || c.stopped) return false; const e = c.agc.erasable, T = (a) => e[a] * 16384 + e[a + 1], k = (T(20) - T(y.TIG)) / 100; return k > 12 && k < 4000; }
  return c.phase === 'burn' && c.ignT != null && !c.ended && c.marks.sps === undefined && !c.spsOn && c.met > c.ignT + 12;
}
/** El suelo adonde va la nave si no cambia nada, cuando ya está cerca. */
export function below(c) {
  if (!c.ground || c.smooth || !c.stage || c.landed || c.staged || c.abort || c.destroyed || c.contact || !c.place || c.scenario !== 'descent') return null; const h = c.altitude(); if (h > 130 || h < 2) return null;
  const v = c.groundVelocity(), up = mulS(c.r, 1 / len(c.r)), vd = dot(v, up), { n, a, yaw } = c.heading(), T = Math.min(12, h / Math.max(0.7, -vd)), p = c.place(); return c.ground.site(p[0] + dot(v, n) * T, p[1] + dot(v, a) * T, yaw);
}
const GRAVE = ['brace', 'over', 'dry', 'cut', 'sink', 'lean', 'spin', 'drift', 'climb'];
export const scary = (o) => GRAVE.some((k) => o[k]);
/** Acoplarse demasiado deprisa. */
export const rushed = (c) => { if (!/^(re)?dock$/.test(c.phase) || c.docked || !c.probe || !c.target || c.target.kind === 'saturn') return false; const q = c.probe(); return !!q && q.d < 14 && q.v[0] < -0.75; };
/** En los desafíos con programas de emergencia hay guion propio: estas frases sobran. */
const HUSH = /^(ign|thr|nothr|radar|noradar|v57|nav\w+|p64\w*|p65\w*|p66|down\w*|stay|abort|stage|gimbal|nogimbal|work_.|calm_.|recover_.|late|noign|restart2?)$/;
export class Drama {
  constructor(c) { this.next = {}; this.last = {}; this.count = {}; this.spoke = performance.now(); this.since = {}; this.scare = 0; this.done = new Set(); this.tig = c?.ignited ? -1e9 : null; this.rst = c?.agc.restarts || 0; this.code = 0; this.alarms = 0; this.zaps = 0; this.pend = null; this.t = c?.t; }
  /** y: los símbolos del programa, para leer lo que cree el ordenador. say(id, urgente) solo se llama una vez por frase. reg: dirección de la última alarma. */
  step(c, d, reg, out, y) {
    this.y = y;
    const send = (id, urgent) => { if (c.crisis && HUSH.test(id)) return; this.spoke = performance.now(); out(id, +urgent || 0, c); }, say = (id, urgent) => { if (this.done.has(id)) return; this.done.add(id); send(id, urgent); }, F = c.fail || {}, n = c.agc.restarts - this.rst; this.rst = c.agc.restarts;
    /** Una frase con variantes: cada vez la siguiente, y no antes de «every» segundos. */
    const vary = (k, urgent, every) => { if (c.t - (this.last[k] ?? -1e9) < every * (1 + 0.5 * Math.min(4, this.count[k] || 0))) return false; this.last[k] = c.t; const i = this.next[k] ??= Math.floor(Math.random() * MANY[k]); this.next[k] = (i + 1) % MANY[k]; this.count[k] = (this.count[k] || 0) + 1; send(k + '_' + 'abcd'[i], urgent); return true; };
    if (c.destroyed) { this.gone ??= performance.now(); this.after(c, (performance.now() - this.gone) / 1000, say, vary); return; }
    if (c.crisis && c.crisis.kind !== 'ciegas') return;
    if (c.end) { this.farewell(c, d, say); return; }
    if (late(c, y)) say(c.stage ? c.scenario === 'ascent' ? 'nolift' : 'noign' : dot(c.v, c.v) / 2 > 4.9028e12 / len(c.r) && !c.earth ? 'noburn' : 'noburn2', 1);
    if (F.agc) say(c.stage ? 'dead' : 'deadcm', true);
    if (c.stage) this.lunar(c, d, reg, say, F, n, vary); else if (c.apollo) this.mother(c, d, say, F, n);
  }
  /** Se ha perdido la nave: en la sala tardan en creérselo. */
  after(c, s, say, vary) {
    if (c.end) { if (s > 3) say('end7', 1); if (s > 14) say('end8', 1); return; }
    if (!c.stage && /dock$/.test(c.phase)) { if (s < 3) { say('dockhit', 2); return; } } if (c.stage || /dock$/.test(c.phase)) { if (s > 3 && !this.last.lost1) vary('lost1', 1, 1e9); if (s > 13) say('lost2', 1); if (s > 23 && c.stage) say('lost3', 1); if (s > 35) say('lost5', 1); if (s > 46) say('lost4', 1); return; }
    if (!c.earth) { if (s > 4) say('behind', 1); if (s > 16) say('lost2', 1); if (s > 28) say('lost4', 1); return; }
    if (c.phase === 'launch' && c.abortT == null) { if (s > 2) say('launchlost', 1); if (s > 18) say('lost4', 1); return; } if (s > 4) say('nosea1', 1); if (s > 16) say('nosea2', 1); if (s > 27) say('lost5', 1); if (s > 38) say('lost4', 1);
  }
  /** Lo que se dice cuando el peligro es la manera de volar. */
  hazards(c, say, vary, trouble) {
    const o = danger(c), T = this.since, hold = (k, s) => { if (!o[k]) { delete T[k]; return false; } T[k] ??= c.t; return c.t - T[k] >= s; }; if (o.h === undefined) return o;
    if (hold('brace', 0.2)) { say('brace_' + 'abc'[this.pick ??= Math.floor(Math.random() * 3)], 2); this.scare = c.t; return o; }
    if (hold('dry', 0.4)) say('dry', 2); else if (hold('cut', 0.6)) vary('cut', 2, 12); else if (hold('over', 0.3)) say('over', 2); else if (hold('sink', 0.6)) vary('sink', 2, 5); else if (hold('spin', 1)) vary('spin', 2, 9); else if (hold('lean', 0.8)) vary('tilt', 2, 7); else if (hold('drift', 0.8)) vary('drift', 1, 8); else if (hold('climb', 2)) vary('climb', 1, 20);
    const bad = o.dry || o.cut || o.over || o.sink || o.spin || o.lean; if (bad) { this.badT ??= c.t; this.scare = c.t; if (c.t - this.badT > 7 && o.h > 120) vary('advise', 1, 22); } else { if (this.badT !== undefined && this.scare && c.t - this.scare > 4) { vary('recover', 1, 15); this.badT = undefined; } }
    if (o.h < 160 && Math.abs(o.vd) < 0.5 && o.vh < 2.5) { this.still ??= c.t; if (c.t - this.still > 22) { vary('hover', 1, 30); this.still = c.t; } } else this.still = undefined;
    if (o.h < 1200 && c.land && c.place) { const q = c.place(), far = Math.hypot(q[0] - c.land[0], q[1] - c.land[1]); this.far0 ??= far; if (far > 2500 && far > this.far0 + 800) say('far', 1); }
    if (!bad && !o.drift && !o.climb && c.thrust > 0) { if (trouble) { if (this.quiet(14)) vary('work', 0, 40); } else if (this.quiet(20)) vary('calm', 0, 45); } return o;
  }
  /** El final del módulo lunar, ya sin nadie dentro. */
  farewell(c, d, say) {
    const s = c.end, k = (c.agc.erasable[0o24] * 16384 + c.agc.erasable[0o25]) / 100 - s.tig; if (c.leap) return; this.t0 ??= c.t; if (c.t - this.t0 > 4) say('end1'); if (d.prog === '99') { say('end2', 1); if (len(c.w) > 0.02) say('end3', 1); }
    if (s.on != null && c.t - s.on > 1.5 && s.cut == null) say('end4', 1); if (s.cut != null) { this.cutT ??= c.t; if (c.t - this.cutT > 3) say('end5', 1); if (k > 600) say('end6', 1); }
  }
  quiet(s) { return performance.now() - this.spoke > s * 1000; }
  lunar(c, d, reg, say, F, n, vary) {
    const h = c.altitude(), up = len(c.r), g = c.groundVelocity(), vd = dot(g, c.r) / up, v = len(g), p = d.prog, down = !c.abort && !c.staged && !c.landed && c.scenario !== 'ascent';
    if (n > 0 && !F.agc) { if (++this.zaps === 1) say('restart'); else if (this.zaps === 3) say('restart2'); }
    if (c.landed) { const T = c.touchdown; if (c.scenario === 'ascent' || !T || c.t - T.t < 3) return; const q = c.place && c.land ? Math.hypot(...c.place().map((x, i) => x - c.land[i])) : 0;
      this.end ??= T.ok ? (this.scare ? 'downscary' : c.mass.descProp < 250 ? 'downdry' : q > 1500 ? 'downfar' : ['down', 'down_b'][Math.floor(Math.random() * 2)]) : /crater|bump/.test(T.why) && T.vs > -3.05 ? 'hardcrater' : T.why === 'rock' && T.vs > -3.05 ? 'hardrock' : T.tilt >= 12 ? 'hardtilt' : T.hs >= 1.22 ? 'hardslide' : ['hard', 'hardfall'][Math.floor(Math.random() * 2)];
      say(this.end, true); if (c.t - T.t > 13) say(T.ok ? 'stay' : 'hard2', true); if (!T.ok && c.t - T.t > 27) say('hard3', true); return; }
    if (down) {
      const z = this.hazards(c, say, vary, F.engine || F.power < 0.95 || F.leak || F.radar || F.jet >= 0 || F.gravity > 1 || F.agc || this.alarms > 0 || this.zaps > 0); if (z.brace) { this.h = undefined; return; }
      if (d.gimbal && !d.noAtt) say('gimbal', 2); if (d.noAtt && !F.agc) say('nogimbal', 2); if (c.mass.rcs < 40) say('rcs', 1); const LD = c.land; if (LD && this.land && Math.hypot(LD[0] - this.land[0], LD[1] - this.land[1]) > 5) vary('redes', 1, 14); if (LD) this.land = [LD[0], LD[1]];
      const f = c.agc.erasable[reg] & 0o7777; if (f !== this.code) { this.code = f; if (f === 0o1202 || f === 0o1201) { this.alarms++; this.pend = { t: c.t, f }; } }
      if (this.pend && d.verb === '37') this.pend.lost = true; // POODOO acaba pidiendo programa nuevo: V37
      if (this.pend && c.t - this.pend.t > 1.5) { // hay que esperar a ver si el guiado sobrevive a la alarma
        if (this.pend.lost) say('alarmdead', true); else if (this.alarms === 1) say(this.pend.f === 0o1201 ? 'alarm1' : 'alarmok', true); else if (this.alarms === 3) say('alarmagain'); this.pend = null; }
      if (F.engine && this.lit) { say('engine', 2); this.last.cut = c.t; } if (F.power < 0.95 && this.lit) say('lowthrust'); if (F.leak) say('leak'); if (F.radar && h < 11000) say('radarout'); if (F.jet >= 0) { this.jt ??= c.t; if (c.t - this.jt > 6) say('jet'); }
      const N = navigation(c, this.y); this.nav0 ??= c.t; if (N && lost(c, N)) { this.navT ??= c.t; if (c.t - this.navT > (N.own < -20 && h > 15 ? 3 : h < 9000 && c.radar.good ? 41 : 7)) { if (N.own < -20 && h > 15) say('navneg', 1); else if (F.drift > 0 || Math.abs(N.err) > 1500) say('navdrift', 1); else if (c.radar.good && !c.noV57 && !F.radar && p === '63') say('v57', 1); else if (c.radar.good && !c.noV57 && !F.radar) say('navoff', 1); } } else this.navT = undefined;
      if (c.t > (this.siteT || 0)) { this.siteT = c.t + 0.5; const q = below(c); if (q && !q.ok) { this.badN = (this.badN || 0) + 1; this.okN = 0; if (this.badN === 3) { say(q.why === 'rock' ? 'rocks' : 'crater', 1); this.pit = true; } if (this.badN > 4 && c.thrust > 1000 && c.mass.descProp / Math.max(3, c.thrust / 2980) < 75) say('fuelcrater', 1); } else if (q) { this.badN = 0; this.okN = (this.okN || 0) + 1; if (this.pit && this.okN > 5) { say('clear', 1); this.pit = false; } } }
      if (F.gravity < 1 && this.lit) { this.gl ??= c.t; if (c.t - this.gl > 60) say('gravlow'); }
      if (F.gravity > 1) { this.gt ??= c.t; if (c.t - this.gt > 25) say('gravity'); }
      if (c.thrust > 1000) { this.lit = true; if (this.tig === null) { this.tig = c.t; say('ign'); } if (c.thrust > 30000) say('thr'); else if (this.tig > -1e8 && c.t - this.tig > 36 && c.thrust > 3500 && c.thrust < 9000 && h > 9000 && !F.engine) say('nothr'); }
      if (c.radar?.good && p === '63' && !F.radar && !c.noV57) say('radar'); if (c.noV57 && h < 9500 && p === '63') say('noradar');
      if (p === '64' && this.p === '63') say(h > 3500 ? 'p64high' : h < 1400 ? 'p64low' : 'p64', true); if (p) this.p = p; if (p === '65' && h > 150) say('p65high', true); if (p === '66') say('p66', true);
      if (h < 2500 && (v > 170 || (h < 700 && vd < -24 - 0.02 * h))) say('toofast', true);
      if (c.thrust > 3000 && h < 3000) { const s = c.mass.descProp / Math.max(3, c.thrust / 2980) - 20; if (s < 61) say('fuel60', true); if (s < 31) say('fuel30', true); if (s < 0.5) say('bingo', true); }
      if (c.contact) { if (vd > -4) say('contact', true); return; }
      if (this.h !== undefined && !z.lean && !z.over && !(this.scare && c.t - this.scare < 3)) for (const a of ALT) if (this.h > a && h + vd * (this.lead || 0) <= a && c.t - this.t < 5) say('a' + a); { const x = h + vd * (this.lead || 0); this.h = this.lead !== undefined && x > this.h && x < this.h * 1.3 + 20 ? this.h : x; } // lead: en cámara rápida, lo que tarda en frenar el tiempo
    }
    this.t = c.t;
    if (c.abort && !this.done.has('stage') && !this.done.has('abort') && h < 100) say('abortlow', 1); if (c.staged && c.abort) say('stage', true); else if (c.abort) say('abort', true);
    if (c.abort) { if (c.thrust > 1000) { this.off = null; this.push = true; } else if (this.push) { this.off ??= c.t; if (c.t - this.off > 4 && h > 9000) say(orbit(c)[1] > 400 ? 'orbithigh' : orbit(c)[0] > 5 ? c.csm && c.guid === 'pgns' && !F.agc ? 'orbit2' : 'orbit' : 'noorbit', true); } }
    if (c.rdv && c.csm) this.chase(c, d, say);
  }
  /** Camino del módulo de mando. */
  chase(c, d, say) {
    const s = c.rdv, D = len(c.csm.r.map((x, i) => x - c.r[i])); if (c.leap) return;
    if (c.rr?.good) say('rrlock', 1); if (d.verb === '16' && d.noun === '80') say('rrspiral'); if (s.stage === 'phase') say('rrphase', 1); if (s.stage === 'csi') say('rrtimes');
    if (s.null) { if (s.stage === 'csi' || s.stage === 'phase') say('rrcsi', 1); if (s.stage === 'cdh') say('rrcdh', 1); if (s.stage === 'tpi') say('rrtpi', 1); }
    if (s.stage === 'brake' || s.stage === 'done') { if (D < 5000) say('rrsee', 1); if (D < 950 && s.fly) say('rrbrake', 1); if (D < 110) say('rrnear', 1); if (s.stage === 'done') say('rrdone', 1); }
  }
  mother(c, d, say, F, n) {
    const m = c.marks || {}, G = c.gload || 0, S = c.lv || {};
    if (c.phase === 'launch') {
      if (c.abortT != null) { this.way ??= c.les ? 'tower' : 'aborthi'; say(this.way, true); }
      else { if (c.met > 1 && !c.fixed) say('liftoff'); if (n > 0) say('zap', true); if (c.out >= 1) say('out1', true); if (c.out >= 2) { say('out2', true); this.two ??= c.t; if (c.t - this.two > 9 && c.met < 200) say('launchabort', 2); } if (S.cmcGuid) say('cmcguid', true); else if (S.lvfail) say('blind', true); if (m.ign2 !== undefined) say('stage2');
        if (c.ended && c.met - c.ended > 1) { const [a, b] = orbit(c); say(b > 300 ? 'cuthigh' : a < 130 ? 'cutlow' : 'cutgood', true); } }
    } else if (n > 0) say('restart', true);
    if (c.phase === 'tli' && c.dead) say('tlishort', true);
    if ((c.phase === 'dock' || c.phase === 'redock') && c.probe) { if (c.docked) { if (!this.dk) say('docked', 1); this.dk = true; } else if (c.target && c.target.kind !== 'saturn') { this.dk = false; const q = c.probe(); if (rushed(c)) say('dockfast', 2); else if (q && q.d < 5 && q.off > 1.2) say('dockoff', 1); } }
    if (c.held) say('nogo', true);
    if (F.sps && c.phase !== 'entry' && c.spsOn) { this.sps ??= c.t; if (c.t - this.sps > 3) say(this.ran ? 'spscut' : 'nosps', true); } else if (c.spsOn && c.thrust > 1000) { this.ranT ??= c.t; if (c.t - this.ranT > 4) this.ran = true; }
    if (F.jet >= 0 && c.phase !== 'launch') { this.jt ??= c.t; if (c.t - this.jt > 5) say('jetcm', 1); }
    if (c.phase === 'rte') { this.r0 ??= c.t; if (c.t - this.r0 > 5) say('rtego'); if (c.ended && c.thrust === 0 && this.ran) say('rtedone', 1); }
    if (c.phase === 'entry' || c.chute) {
      if (G > 0.3 && !c.chute) { say('eigs'); this.air = true; } if (this.air && G > 0.5) say('blackout'); { const up = dot(c.v, c.r) / len(c.r); if (this.air && up > 60 && G < 0.4 && c.altitude() > 70000) say('skip', 2); } if (F.roll && G > 0.05) say('noroll', true); if (G > 8) say('g8', true); if (F.chutes && c.altitude() < 6500 && G > 0) { say('nochute', true); this.nc ??= c.t; if (c.t - this.nc > 6) say('chutehand', 2); } if (m.drogue !== undefined) say('drogue'); if (c.chute?.mt && c.t - c.chute.mt > 12) say(F.chute ? 'two' : 'mains', true);
      if (c.landed && c.touchdown && c.t - c.touchdown.t > 1) { const far = c.aim && c.splash ? Math.hypot(c.splash[0] - c.aim[0], (c.splash[1] - c.aim[1]) * Math.cos(c.aim[0] * Math.PI / 180)) * 111 : 999; say(far < 40 && c.phase === 'entry' ? 'splash' : 'splashfar', true); }
    }
  }
}
