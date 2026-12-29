import { KEYS } from '../agc/dsky.js';
import { Crew } from './crew.js';

/** La tripulación en el lanzamiento, el viaje, el acoplamiento y la reentrada. Misma interfaz que Crew. */
export class FlightCrew extends Crew {
  constructor(craft, dsky) { super(craft, dsky); this.flight = true; }
  next() {
    const { lm: c, done } = this, d = this.dsky.read(), vn = d.verbRaw + d.nounRaw, f = d.flashing, act = (id, text, keys, extra) => ({ id, text, keys, ...extra });
    if (c.destroyed || c.abortT != null) return null;
    if (d.oprErr) return act('rset', 'OPR ERR. Pulsa RSET.', 'R');
    if (c.phase === 'launch') {
      if (c.dead && c.stack === 'S4') return act('abort', 'La tercera etapa no responde. Aborto: separar la nave y volver.', null, { do: 'abort', fast: true });
      if (c.stack === 'S1' && c.out > 1 && c.met > 1) return act('abort', 'Dos motores fuera en la primera etapa. ¡Aborto!', null, { do: 'abort', fast: true });
      if (c.ended && c.met > c.ended + 8) {
        if (!done.v82) return act('v82', 'V82 ENTR: pide al ordenador el apogeo y el perigeo de la órbita.', 'V82E');
        if (f && vn === '1644' && c.met > c.ended + 45) return act('1644', 'Apogeo y perigeo, en millas náuticas. PRO para seguir.', 'P');
      }
    } else if (c.phase === 'tli') {
      if (d.prog !== '47') return act('p47', 'V37 E 47 E: P47 mide el empuje de la tercera etapa con los acelerómetros.', 'V37E47E');
      if (!done.n83 && !f) return act('n83', 'V16 N83 ENTR: velocidad ganada en los tres ejes de la nave.', 'V16N83E');
      if (c.ended && c.met > c.ended + 8 && !done.n62) return act('n62', 'V16 N62 ENTR: velocidad total, velocidad vertical y altitud.', 'V16N62E');
    } else if (c.phase === 'dock') return this.nextDock(d, vn, f, act);
    else if (c.phase === 'redock') { if (!c.docked) return act('fly', this.hint(), null, { fly: true }); } else if (c.phase === 'burn') return this.nextBurn(d, vn, f, act);
    else if (c.phase === 'entry') { if (c.landed && f && vn === '1667' && !done['1667']) return act('1667', 'N67: distancia al objetivo, latitud y longitud según el ordenador. PRO.', 'P'); }
    return null;
  }
  nextDock(d, vn, f, act) {
    const { lm: c, done } = this;
    if (c.docked) return null;
    if (c.stack === 'S4') return act('sep', 'Separa la nave de la tercera etapa y aléjate un poco.', null, { do: 'sep' });
    if (c.t < c.marks.sepT + 1.6) return act('away', 'Propulsores hacia delante: la nave se aleja despacio.', null, { fly: true });
    if (!done.m1) return act('mode', 'CMC en AUTO: el ordenador tomará la actitud.', null, { do: 'auto', mark: 'm1' });
    if (f && vn === '0622') return act('0622', 'V06 N22 muestra los ángulos para mirar hacia el módulo lunar. PRO.', 'P');
    if (f && vn === '5018') return done.m2 ? act('5018e', 'La nave ya está encarada. ENTR termina la maniobra.', 'E') : act('5018', 'V50 N18: PRO y el ordenador da la media vuelta él solo.', 'P', { mark: 'm2' });
    if (d.keyRel) return act('krel', 'KEY REL: el ordenador quiere la pantalla.', 'K');
    if (vn === '0618' || c.probe().ang > 25) return act('turn', 'El ordenador da la vuelta a la nave: 180 grados.', null, {});
    return act('fly', this.hint(), null, { fly: true });
  }
  hint() { const p = this.lm.probe(); return !p ? '' : p.d < 0 ? 'Te has pasado del blanco. Retrocede.' : p.off > 1 ? `Centra la nave: ${p.off.toFixed(1).replace('.', ',')} m de desvío.` : `Blanco a ${p.d.toFixed(1).replace('.', ',')} m. Contacto entre 0,03 y 0,5 m/s, a menos de 30 cm del centro.`; }
  nextBurn(d, vn, f, act) {
    const { lm: c, done } = this;
    if (c.ended && f && d.verbRaw === '37' && d.prog !== '00') return act('oo', 'V37 parpadea: el ordenador pregunta qué programa quieres ahora. 00 ENTR.', '00E');
    if (c.ended && done.n85) return d.prog === '00' ? null : c.met > c.ended + 30 ? act('p00', 'V37 E 00 E: maniobra terminada, el ordenador queda en reposo.', 'V37E00E') : null;
    if (d.prog !== '40' && !c.ended) return act('p40', 'V37 E 40 E: programa de encendido del motor principal.', 'V37E40E');
    if (!f) return null;
    if (vn === '5018') return done.m2 ? act('5018e', 'Ya estáis en la actitud correcta. ENTR.', 'E') : act('5018', 'V50 N18: PRO y el ordenador orienta la nave.', 'P', { mark: 'm2' });
    if (vn === '5025') return act('5025', 'V50 N25 204: prueba de la tobera. ENTR.', 'E');
    if (vn === '9940') return act('9940', 'V99 parpadea: el ordenador pide permiso para encender. PRO.', 'P', { fast: true });
    if (vn === '9740') return act('9740', 'V97: el ordenador no nota el empuje. PRO para insistir.', 'P');
    if (vn === '0640' || vn === '1640') return act('0640', 'Motor apagado. PRO para ver lo que ha faltado.', 'P');
    if (vn === '1685') return act('n85', 'V16 N85: la velocidad que ha faltado, en pies por segundo. PRO.', 'P', { slow: true });
    return ['0509'].includes(vn) ? act('0509', 'Alarma de programa. RSET.', 'R') : null;
  }
  tick(dt) {
    const c = this.lm, a = super.tick(dt);
    if (c.destroyed || c.docked) return a;
    const n = this.queue.length ? null : this.next();
    if (n?.fly) this.fly(dt, n.id); else if (this.flying) { this.flying = false; c.setTHC(0, 0, 0); }
    return a;
  }
  /** Aproximación: velocidad deseada según la distancia y pulsos de la palanca de traslación. */
  fly(dt, id) {
    const c = this.lm, p = c.probe(); this.flying = true; this.pw = (this.pw || 0) - dt; if (this.pw > 0) return; this.pw = 0.25;
    if (id === 'away') { c.setTHC(1, 0, 0); return; }
    const cl = (x, m) => Math.max(-m, Math.min(m, x)), aligned = p.off < 0.16 + p.d * 0.05, want = aligned || p.d > 25 ? cl(p.d * 0.035 + 0.09, 0.75) : p.d < 6 ? -0.05 : 0;
    const vc = -p.vm[0], ey = p.vm[1] + cl(p.me[1] * 0.14, 0.4), ez = p.vm[2] + cl(p.me[2] * 0.14, 0.4), db = p.d < 8 ? 0.02 : 0.04;
    const s = (e, q = db) => (Math.abs(e) > q ? Math.sign(e) : 0);
    c.setTHC(s(want - vc), s(ey, 0.016), s(ez, 0.016));
  }
  perform(a) {
    const c = this.lm; if (a.mark) this.done[a.mark] = true;
    if (a.do === 'sep') { c.separate(); this.done[a.id] = true; return; }
    if (a.do === 'abort') { c.abortLaunch(); this.done[a.id] = true; return; }
    super.perform(a);
  }
}
