import { len, cross, dot } from '../sim/math.js';
import { MU_MOON } from '../sim/lm.js';
/*
 * Guion de las voces ficticias: mira lo que le pasa a la nave y dice qué frase toca. No sabe qué misión es ni qué va a ocurrir.
 */
const ALT = [12000, 9000, 6000, 3000, 1500, 1000, 700, 500, 300, 200, 150, 100, 75, 50, 30, 20, 10, 5];
/** Misiones que nunca ocurrieron así. */
export const invented = (id) => /^x/.test(id || '') || ['c3', 'm1', 'm8', 'm9', 'a13pdi', 'a13final', 'rte', 'rteentry'].includes(id);
/** Altura más baja y más alta de la órbita, en km. */
export function orbit(c) { const mu = c.earth ? 3.986004418e14 : MU_MOON, R = c.earth ? 6373338 : c.moonRadius, r = len(c.r), v = len(c.v), a = 1 / (2 / r - v * v / mu), h = len(cross(c.r, c.v)), e = Math.sqrt(Math.max(0, 1 - h * h / mu / a)); return [(a * (1 - e) - R) / 1000, a > 0 ? (a * (1 + e) - R) / 1000 : Infinity]; }
export class Drama {
  constructor(c) { this.done = new Set(); this.tig = c?.ignited ? -1e9 : null; this.rst = c?.agc.restarts || 0; this.code = 0; this.alarms = 0; this.zaps = 0; this.pend = null; this.t = c?.t; }
  /** say(id, urgente) solo se llama una vez por frase. reg: dirección de la última alarma. */
  step(c, d, reg, out) {
    const say = (id, urgent) => { if (this.done.has(id)) return; this.done.add(id); out(id, !!urgent); }, F = c.fail || {}, n = c.agc.restarts - this.rst; this.rst = c.agc.restarts;
    if (c.destroyed) { this.gone ??= performance.now(); if (performance.now() - this.gone > 3500 && !c.earth) say('silence', true); return; }
    if (F.agc) say('dead', true);
    if (c.stage) this.lunar(c, d, reg, say, F, n); else if (c.apollo) this.mother(c, d, say, F, n);
  }
  lunar(c, d, reg, say, F, n) {
    const h = c.altitude(), up = len(c.r), g = c.groundVelocity(), vd = dot(g, c.r) / up, v = len(g), p = d.prog, down = !c.abort && !c.staged && !c.landed && c.scenario !== 'ascent';
    if (n > 0 && !F.agc) { if (++this.zaps === 1) say('restart'); else if (this.zaps === 3) say('restart2'); }
    if (c.landed) { const T = c.touchdown; if (c.scenario === 'ascent' || !T || c.t - T.t < 3) return; if (T.ok) say('down', true); else say('hard', true); return; }
    if (down) {
      const f = c.agc.erasable[reg] & 0o7777; if (f !== this.code) { this.code = f; if (f === 0o1202 || f === 0o1201) { this.alarms++; this.pend = { t: c.t, f }; } }
      if (this.pend && d.verb === '37') this.pend.lost = true; // POODOO acaba pidiendo programa nuevo: V37
      if (this.pend && c.t - this.pend.t > 1.5) { // hay que esperar a ver si el guiado sobrevive a la alarma
        if (this.pend.lost) say('alarmdead', true); else if (this.alarms === 1) say(this.pend.f === 0o1201 ? 'alarm1' : 'alarmok', true); else if (this.alarms === 3) say('alarmagain'); this.pend = null; }
      if (F.engine && this.lit) say('engine', true); if (F.power < 0.95 && this.lit) say('lowthrust'); if (F.leak) say('leak'); if (F.radar && h < 11000) say('radarout'); if (F.jet >= 0) { this.jt ??= c.t; if (c.t - this.jt > 6) say('jet'); }
      if (F.gravity > 1) { this.gt ??= c.t; if (c.t - this.gt > 25) say('gravity'); }
      if (c.thrust > 1000) { this.lit = true; if (this.tig === null) { this.tig = c.t; say('ign'); } if (c.thrust > 30000) say('thr'); else if (this.tig > -1e8 && c.t - this.tig > 36 && c.thrust < 9000 && h > 9000) say('nothr'); }
      if (c.radar?.good && p === '63' && !F.radar && !c.noV57) say('radar'); if (c.noV57 && h < 9500 && p === '63') say('noradar');
      if (p === '64' && this.p === '63') say(h > 3500 ? 'p64high' : h < 1400 ? 'p64low' : 'p64', true); if (p) this.p = p; if (p === '65' && h > 150) say('p65high', true); if (p === '66') say('p66', true);
      if (h < 2500 && (v > 170 || (h < 700 && vd < -26))) say('toofast', true);
      if (c.thrust > 3000 && h < 3000) { const s = c.mass.descProp / Math.max(3, c.thrust / 2980) - 20; if (s < 61) say('fuel60', true); if (s < 31) say('fuel30', true); if (s < 0.5) say('bingo', true); }
      if (c.contact) { if (vd > -4) say('contact', true); return; }
      if (this.h !== undefined) for (const a of ALT) if (this.h > a && h <= a && c.t - this.t < 5) say('a' + a); this.h = h;
    }
    this.t = c.t;
    if (c.staged && c.abort) say('stage', true); else if (c.abort) say('abort', true);
    if (c.abort) { if (c.thrust > 1000) { this.off = null; this.push = true; } else if (this.push) { this.off ??= c.t; if (c.t - this.off > 4 && h > 9000) say(orbit(c)[0] > 5 ? 'orbit' : 'noorbit', true); } }
  }
  mother(c, d, say, F, n) {
    const m = c.marks || {}, G = c.gload || 0, S = c.lv || {};
    if (c.phase === 'launch') {
      if (c.abortT != null) { this.way ??= c.les ? 'tower' : 'aborthi'; say(this.way, true); }
      else { if (c.met > 1 && !c.fixed) say('liftoff'); if (n > 0) say('zap', true); if (c.out >= 1) say('out1', true); if (c.out >= 2) say('out2', true); if (S.cmcGuid) say('cmcguid', true); else if (S.lvfail) say('blind', true); if (m.ign2 !== undefined) say('stage2');
        if (c.ended && c.met - c.ended > 1) { const [a, b] = orbit(c); say(a < 130 ? 'cutlow' : b > 300 ? 'cuthigh' : 'cutgood', true); } }
    } else if (n > 0) say('restart', true);
    if (c.held) say('nogo', true);
    if (F.sps && c.phase !== 'entry' && c.spsOn) { this.sps ??= c.t; if (c.t - this.sps > 3) say('nosps', true); }
    if (c.phase === 'entry' || c.chute) {
      if (G > 0.3 && !c.chute) say('eigs'); if (F.roll && G > 0.05) say('noroll', true); if (G > 8) say('g8', true); if (F.chutes && c.altitude() < 6500 && G > 0) say('nochute', true); if (m.drogue !== undefined) say('drogue'); if (c.chute?.mt && c.t - c.chute.mt > 12) say(F.chute ? 'two' : 'mains', true);
      if (c.landed && c.touchdown && c.t - c.touchdown.t > 1) { const far = c.aim && c.splash ? Math.hypot(c.splash[0] - c.aim[0], (c.splash[1] - c.aim[1]) * Math.cos(c.aim[0] * Math.PI / 180)) * 111 : 999; say(far < 40 && c.phase === 'entry' ? 'splash' : 'splashfar', true); }
    }
  }
}
