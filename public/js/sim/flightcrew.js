import { KEYS } from '../agc/dsky.js';
import { EmsPilot } from './ems.js';
import { Crew } from './crew.js';
import { RAD, add, mulS, dot, cross, unit, mv, tmv, len } from './math.js';
import { altitude } from './earth.js';
import { stateVector, send } from './uplink.js';
import { guide, PROGRAM } from './programs.js';
import { angles, starDir, visible, horizonDir } from './optics.js';

// Cartilla para llevar el Saturn a mano: velocidad inercial, cabeceo sobre el horizonte, altitud en km y velocidad vertical
const CARD = [[2610, 23, 63, 850], [2820, 23.4, 92, 630], [3076, 33.2, 114, 484], [3374, 30.5, 132, 371], [3725, 27.7, 145, 277], [4135, 24.7, 154, 202], [4613, 21.5, 161, 152], [5176, 18.4, 167, 131], [5770, 14, 172, 136], [6394, 9.8, 178, 133], [6750, 8.5, 181, 136], [6988, 6.9, 185, 88], [7215, 4.1, 188, 47], [7457, 1.6, 189.4, 17], [7717, 0, 189.7, -2], [7800, 0, 189.6, -3]];
export const V_ORBIT = 7793;

/** La tripulación en el lanzamiento, el viaje, el acoplamiento y la reentrada. Misma interfaz que Crew. */
export class FlightCrew extends Crew {
  constructor(craft, dsky) { super(craft, dsky); this.flight = true; }
  next() {
    const { lm: c, done } = this, d = this.look(), vn = d.verbRaw + d.nounRaw, f = d.flashing, act = (id, text, keys, extra) => ({ id, text, keys, ...extra });
    if (c.destroyed || c.abortT != null) return null;
    if (c.solo) return null;
    if (c.fail?.agc) return c.phase === 'entry' && !c.scs && !c.chute ? act('scs', 'El ordenador ha muerto. SC CONT a SCS: la palanca gobierna la cápsula, y el EMS dice cómo.', null, { do: 'scs', fast: true }) : null;
    if (d.oprErr) return act('rset', 'OPR ERR. Pulsa RSET.', 'R');
    if (this.run) return this.nextProgram(d, act);
    const lv = c.lv;
    if ((c.phase === 'launch' || c.phase === 'tli') && lv) {
      if (lv.lvfail && !lv.cmcGuid) return act('lvguid', 'Luz LV GUID: la plataforma del Saturn ha fallado. Interruptor LV GUIDANCE a CMC: ahora gobierna el ordenador de la nave.', null, { do: 'lvguid', fast: true });
      if (c.phase === 'launch' && lv.cmcGuid && !c.ended && !c.dead && c.stack !== 'S1' && c.engines) {
        if (!done.v46) return act('v46', 'V46 ENTR: la palanca de Armstrong pasa a gobernar el Saturn a través del ordenador.', 'V46E', { fast: true });
        if (c.stack === 'S4' && len(c.v) >= V_ORBIT) return act('cut', `Velocidad de órbita. Corte manual de la tercera etapa.`, null, { do: 'cut', fast: true });
        return act('steer', 'A mano: la palanca sigue la cartilla de cabeceo, altitud y velocidad vertical.', null, { steer: true });
      }
    }
    if (c.phase === 'launch') {
      if (c.dead && c.stack === 'S4') return act('abort', 'La tercera etapa no responde. Aborto: separar la nave y volver.', null, { do: 'abort', fast: true });
      if (c.stack === 'S2' && c.out > 1 && c.met > 380 && !done.stage2) return act('stage2', 'Dos motores J-2 parados. S-II/S-IVB LV STAGE: soltar ya la segunda etapa y seguir con la tercera.', null, { do: 'stage2', fast: true });
      if (c.stack === 'S1' && c.out > 1 && c.met > 1) return act('abort', 'Dos motores fuera en la primera etapa. ¡Aborto!', null, { do: 'abort', fast: true });
      if (c.ended && c.met > c.ended + 8) {
        if (!done.v82) return act('v82', 'V82 ENTR: pide al ordenador el apogeo y el perigeo de la órbita.', 'V82E');
        if (f && vn === '1644' && c.met > c.ended + 45) return act('1644', 'Apogeo y perigeo, en millas náuticas. PRO para seguir.', 'P');
      }
    } else if (c.phase === 'tli') {
      if (d.prog !== '47') return act('p47', 'V37 E 47 E: P47 mide el empuje de la tercera etapa con los acelerómetros.', 'V37E47E');
      if (!done.n83 && !f) return act('n83', 'V16 N83 ENTR: velocidad ganada en los tres ejes de la nave.', 'V16N83E');
      if (c.ended && c.met > c.ended + 8 && !done.n62) return act('n62', 'V16 N62 ENTR: velocidad total, velocidad vertical y altitud.', 'V16N62E');
    } else if (c.phase === 'rte') return c.homing ? this.nextHoming(d, vn, f, act) : this.nextReturn(d, vn, f, act);
    else if (c.phase === 'dock') return this.nextDock(d, vn, f, act);
    else if (c.tank?.bang) {
      if (d.restart && c.t > c.tank.bang + 14) return act('rst', 'Luz RESTART: la sacudida ha rearrancado el ordenador, y sigue gobernando la nave. RSET.', 'R');
      if (!done.n20 && !d.restart && c.t > c.tank.bang + 30) return act('n20', 'V16 N20 ENTR: los tres ángulos de la plataforma. Hay que evitar que se bloquee.', 'V16N20E');
    }
    else if (c.phase === 'redock') { if (!c.docked) return act('fly', this.hint(), null, { fly: true }); } else if (c.phase === 'burn') return this.nextBurn(d, vn, f, act);
    else if (c.phase === 'entry') {
      if (d.prog === '00' && !c.landed) return act('p61', 'V37 E 61 E: P61 prepara la reentrada.', 'V37E61E');
      if (f && d.prog === '61' && vn === '0661') return act('e61', 'N61: el punto de amerizaje que leyó Houston, 21,65 sur y 165 oeste. PRO.', 'P');
      if (f && d.prog === '61' && vn === '0660') return act('e60', 'N60: deceleración máxima, velocidad y ángulo de entrada. PRO.', 'P');
      if (f && d.prog === '61' && (vn === '0663' || vn === '1663')) return act('e63', 'N63: distancia, velocidad y tiempo hasta la atmósfera. PRO.', 'P');
      if (f && d.prog === '62' && vn === '5025' && c.marks.smsep === undefined) return act('smya', 'V50 N25, código 41: soltar el módulo de servicio. Lo hicisteis hace cuatro horas y media. PRO.', 'P');
      if (f && vn === '5025' && c.marks.smsep !== undefined) return act('smgo', 'Módulo de servicio fuera. PRO.', 'P'); if (f && d.prog === '62' && vn === '0661') return act('e61b', 'N61 otra vez: el blanco queda fijado. PRO y el ordenador gira la cápsula con el escudo por delante.', 'P'); if (c.landed && f && vn === '1667' && !done['1667']) return act('1667', 'N67: distancia al objetivo, latitud y longitud según el ordenador. PRO.', 'P');
    }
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
  /** Prueba un programa del catálogo: lo abre, contesta a lo que pide y, si hace falta, pasa antes por el que lo precede. */
  try(n) { const pre = PROGRAM[n]?.[6]; this.run = { list: pre ? [pre, n] : [n], done: {}, open: false }; this.queue = []; this.lm.pickStar = null; }
  nextProgram(d, act) {
    const R = this.run, n = R.list[0], c = this.lm, p = PROGRAM[n], t = c.t;
    if (n === '27') return this.nextRadio(d, act, R, t);
    if (!R.open && d.prog === n) R.open = t;
    if (!R.open) return { ...act('open' + n, `V37 E ${n} E. ${p[1]}.`, 'V37E' + n + 'E'), step: () => { R.open = t; } };
    if (t < R.open + 5) return null;
    if (R.marking && t < R.marking) return null;
    if (d.nounRaw === '92' && d.verbRaw === '06' && !d.flashing) { R.n92 ??= t; return t - R.n92 > 14 ? { ...act('opt', 'El ordenador ya apunta el sextante. Pásalo a manual para centrar la estrella.', null, { do: 'optman' }), step: () => { R.n92 = undefined; } } : act('n92', 'N92: el ordenador mueve el sextante hacia la estrella.', null); }
    const g = guide(d, R.done, c); if (!g) return null; g.slow = true;
    g.step = () => { if (g.mark) R.done[g.mark] = true; if (g.star) c.pickStar = null, R.star = g.star; if (g.end && !g.keys) this.endProgram(); };
    if (g.end) { if (R.list.length > 1) return { ...act('next' + R.list[1], `Terminado. Ahora P${R.list[1]}.`, 'R'), step: () => { R.list.shift(); R.open = false; } }; this.over = t; if (!g.keys) return { ...g, over: true }; g.step = () => this.endProgram(); }
    if (g.do === 'mark') { const code = d.prog === '51' || d.prog === '53'; if (code) { const v = visible(c), one = R.first && v.find((x) => x.n === R.first), far = one ? v.filter((x) => x.n !== one.n).sort((a, b) => sep(c, b, one) - sep(c, a, one))[0] : v[0]; if (far) c.pickStar = [far.n, far.name]; } g.text = `V51: centra ${c.pickStar ? c.pickStar[1] : 'la estrella'} en el sextante y pulsa MARK.`; }
    if (d.verbRaw === '50' && d.r1.trim().slice(-2) === '16') g.step = () => { R.first ??= c.pickStar?.[0]; c.optics.set('cmc'); };
    return g;
  }
  /** P27: Houston manda el vector de estado por radio, una tecla cada décima de segundo. */
  nextRadio(d, act, R, t) {
    if (!R.radio) { if (d.prog !== '00') return act('p00', 'V37 E 00 E: el ordenador solo acepta órdenes de tierra en reposo.', 'V37E00E'); return { ...act('radio', 'Houston, recibido. El conmutador UP TLM, en ACCEPT.', null, { do: 'radio' }), step: () => { R.radio = [...stateVector(this.lm)]; R.n = R.radio.length; } }; }
    if (R.radio.length) return act('radio2', `Houston teclea por radio: ${R.n - R.radio.length} de ${R.n} teclas. Es la posición, la velocidad y la hora, en octal.`, null);
    R.end ??= t; if (t > R.end + 8) this.endProgram(); return act('radio3', 'V33 desde tierra: datos aceptados. El ordenador ya usa la posición corregida.', null);
  }
  /** Marca con la óptica donde esté, si el programa la ha pedido. */
  sight() { const c = this.lm, v = this.dsky.read().verbRaw; if (v !== '51' && v !== '59') return; c.optics.set('man'); c.optics.mark(); if (this.run) this.run.marking = c.t + 3; }
  endProgram() { this.run = null; }
  /** Regreso de urgencia: P37 calcula la vuelta sin ayuda de tierra y P40 la ejecuta. */
  nextReturn(d, vn, f, act) {
    const { lm: c, done } = this;
    if (c.stack === 'S4') return act('sep', 'El módulo lunar no sirve y la misión se cancela. Separad la nave de la tercera etapa.', null, { do: 'sep' });
    if (c.t < c.marks.sepT + 16) return act('away', 'Propulsores hacia delante, para alejarse del cohete.', null, { fly: true });
    if (!done.m1) return act('mode', 'CMC en AUTO.', null, { do: 'auto', mark: 'm1' });
    if (d.prog === '40' || done.p40) return this.nextBurn(d, vn, f, act);
    if (d.prog !== '37') return act('p37', 'V37 E 37 E: P37, regreso a la Tierra. El ordenador lo calcula todo él solo.', 'V37E37E');
    if (!f) return null;
    if (d.verbRaw === '37') return act('p40', '40 ENTR: P40, encendido del motor principal.', '40E', { mark: 'p40' });
    if (vn === '0633') return !done.tig ? act('tig', 'N33: hora de encendido. V25 ENTR y 3 horas, 30 minutos, 0 segundos.', 'V25E+00003E+00030E+00000E', { mark: 'tig' }) : done.opt ? act('n33b', 'P37 adelanta la hora para centrar el encendido. PRO.', 'P') : act('n33', 'Hora aceptada. PRO.', 'P');
    if (vn === '0660') return !done.dv ? act('dv', 'N60: velocidad que estáis dispuestos a gastar. V22 ENTR, 4.200 pies por segundo.', 'V22E+04200E', { mark: 'dv' }) : act('n60', 'N60: velocidad y ángulo de reentrada previstos. PRO.', 'P');
    if (vn === '0661') return act('n61', 'N61: latitud y longitud donde caeréis. PRO.', 'P');
    if (vn === '0639') return act('n39', 'N39: horas, minutos y segundos de viaje. PRO.', 'P');
    if (vn === '0681') { const again = done.n81; return act('n81', again ? 'Solución precisa, integrando la órbita paso a paso. PRO.' : 'N81: el impulso necesario. PRO y el ordenador lo repite con precisión, un par de minutos de cálculo.', 'P'); }
    if (vn === '0406') return act('opt', 'V04 N06: qué motor. 1, el principal. PRO.', 'P', { mark: 'opt' });
    if (vn === '1645') return act('n45', 'N45: tiempo que falta para encender. PRO.', 'P');
    return null;
  }
  /** Última hora del regreso: P61 y P62 preparan la reentrada. */
  nextHoming(d, vn, f, act) {
    const { lm: c, done } = this;
    if (!done.m1) return act('mode', 'CMC en AUTO.', null, { do: 'auto', mark: 'm1' });
    if (!['61', '62'].includes(d.prog)) return act('p61', 'V37 E 61 E: P61 prepara la reentrada.', 'V37E61E');
    if (!f) return null;
    if (vn === '0661') return act('e61', 'N61: el punto de amerizaje. PRO.', 'P');
    if (vn === '0660') return act('e60', 'N60: deceleración máxima, velocidad y ángulo de entrada. PRO.', 'P');
    if (vn === '0663') return act('e63', 'N63: distancia, velocidad y tiempo hasta la atmósfera. PRO.', 'P');
    if (vn === '5025') return act('smsep', 'V50 N25, código 41: soltad el módulo de servicio.', null, { do: 'smsep' });
    return null;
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
  /** Las teclas de P27, también con la tripulación automática apagada. */
  houston(dt) { const q = this.run?.radio; if (q?.length && (this.beat = (this.beat || 0) + dt) > 0.12) { this.beat = 0; send(this.lm.agc, q[0]); this.run.radio = q.slice(1); } return null; }
  tick(dt) {
    const c = this.lm, a = super.tick(dt); this.houston(dt);
    if (c.fail?.agc && c.scs && c.ems && !c.solo) c.scs.stick = (this.hands ??= new EmsPilot()).stick(c);
    if (c.destroyed || c.docked) return a;
    const n = this.queue.length ? null : this.next();
    if (n?.steer) this.steer(); else if (this.steering) { this.steering = false; c.setRHC(0, 0, 0); }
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
  /** Vuelo manual del Saturn: compara con la cartilla y da toques de palanca de medio grado por segundo. */
  steer() {
    const c = this.lm, e = steerError(c), last = c.rhc, s = (x, l) => (Math.abs(x) > (l ? 0.15 : 0.8) ? Math.sign(x) : 0); this.steering = true;
    const p = s(e[1], last[0]), y = s(e[2], last[1]); if (p !== last[0] || y !== last[1]) c.setRHC(p, y, 0);
  }
  perform(a) {
    const c = this.lm; a.step?.(); if (a.mark) this.done[a.mark] = true;
    if (a.do === 'radio') return;
    if (a.do === 'optman') { c.optics.set('man'); this.run.marking = c.t + 2; return; }
    if (a.do === 'mark0') { c.optics.set('man'); c.optics.aim(c.optics.shaft, 0); c.optics.mark(); this.run.marking = c.t + 3; return; }
    if (a.do === 'mark') { const n = c.pickStar?.[0] || this.run?.star; if (n) { c.optics.set('man'); const st = starDir(c, n), o = angles(st); if (this.dsky.read().prog === '23') o[1] = Math.acos(dot(st, horizonDir(c, n))) / RAD; c.optics.aim(...o); c.optics.mark(); if (this.run) this.run.marking = c.t + 3; } return; }
    if (a.do === 'sep') { c.separate(); this.done[a.id] = true; return; }
    if (a.do === 'abort') { c.abortLaunch(); this.done[a.id] = true; return; }
    if (a.do === 'smsep') { c.separateSM(); this.done[a.id] = true; return; }
    if (a.do === 'stage2') { c.stageEarly(); this.done[a.id] = true; return; }
    if (a.do === 'lvguid') { c.lvGuidance(true); this.done[a.id] = true; return; }
    if (a.do === 'cut') { c.lv.manualCutoff(); this.done[a.id] = true; return; }
    if (a.do === 'scs') this.lm.setSCS(true);
    super.perform(a);
  }
}
const sep = (c, a, b) => Math.acos(dot(starDir(c, a.n), starDir(c, b.n)));
/** Error de apuntado, en grados y ejes de la nave, respecto a la cartilla de vuelo manual. */
export function steerError(c) {
  const V = len(c.v), u = unit(c.r), i = Math.max(1, CARD.findIndex((r) => r[0] > V) < 0 ? CARD.length - 1 : CARD.findIndex((r) => r[0] > V)), a = CARD[i - 1], b = CARD[i], f = Math.max(0, Math.min(1, (V - a[0]) / (b[0] - a[0]))), at = (k) => a[k] + f * (b[k] - a[k]);
  const lim = (x, m) => Math.max(-m, Math.min(m, x)), n = unit(tmv(c.lv.plat, PLANE)), h = altitude(c.r, c.pole) / 1000;
  const th = lim(at(1) + lim(0.3 * (at(2) - h) + 0.06 * (at(3) - dot(c.v, u)), 25), 50) * RAD, ps = lim(-0.05 * dot(c.v, n), 8) * RAD, hd = unit(cross(n, u));
  const d = add(mulS(u, Math.sin(th)), mulS(add(mulS(hd, Math.cos(ps)), mulS(n, Math.sin(ps))), Math.cos(th))), e = mulS(mv(c.body, cross(c.body[0], d)), 1 / RAD);
  return dot(c.body[0], d) < 0 ? mulS(unit(e), 90) : e;
}
const PLANE = [0.01059, -0.99985, 0.01398]; // normal del plano de la órbita, en ejes de la plataforma del Saturn
