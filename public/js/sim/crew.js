import { KEYS } from '../agc/dsky.js';
import { Encounter } from './encounter.js';

/**
 * Lista de procedimientos de la tripulación. next() mira el DSKY y la nave, y propone la
 * siguiente acción; el piloto automático de la interfaz se limita a ejecutarla.
 */
export class Crew {
  constructor(lm, dsky) { this.lm = lm; this.dsky = dsky; this.done = { ...lm.crewDone }; this.queue = []; this.wait = 0; this.enc = new Encounter(this); }

  /** En órbita y con el ordenador principal vivo, toca buscar al Columbia. */
  get chasing() { const { lm } = this; return !!(lm.orbit && lm.staged && lm.csm && this.sym && lm.guid === 'pgns' && !lm.fail.agc && !lm.docked && !lm.pilot && !lm.destroyed); }
  /** Lo que se hace con las manos, aunque el piloto automático de los procedimientos esté apagado. */
  manual(dt) {
    if (this.chasing) this.enc.fly(dt); const { lm } = this, a = this.sym?.CHANBKUP;
    // Apolo 16 llevaba grabado que el ordenador no hiciera caso a los botones de aborto: hay que pedir P70 o P71 por teclado
    if (a && lm.abort && !lm.landed && !lm.orbit && !this.asked && !lm.fail.agc && lm.guid === 'pgns' && lm.agc.erasable[a] & 9 && /^6[3-6]$/.test(this.dsky.read().prog)) { this.asked = true; this.queue = ['R', ...'V37E' + (lm.abort === 'stage' ? '71E' : '70E')]; this.wait = 0.5; lm.news = 'Este ordenador no escucha el botón: V37 para abortar'; }
  }
  /** Lee el DSKY. KEY REL y OPR ERR parpadean, así que cuentan como encendidas durante todo el ciclo. */
  look() {
    const d = this.dsky.read(), t = this.lm.t; for (const k of ['keyRel', 'oprErr']) { if (d[k]) this['on' + k] = t; else if (t - (this['on' + k] ?? -9) < 1.1 && t >= this['on' + k] && !this.queue.length) d[k] = true; }
    return d;
  }
  next() {
    const { lm, done } = this, d = this.look(), vn = d.verbRaw + d.nounRaw; let f = d.flashing;
    const act = (id, text, keys, extra) => ({ id, text, keys, ...extra });
    if (lm.destroyed) return null;
    if (lm.fail.agc || lm.guid === 'ags') return this.nextAGS(act);
    if (this.chasing) return this.enc.next(d, vn, act);
    if (lm.scenario === 'ascent') return this.nextAscent(d, vn, f, act);
    if (lm.scenario === 'pc2') return this.nextReturn(d, vn, f, act);
    // Decisiones de aborto: lo que harían Armstrong y Aldrin, o Houston
    if (!lm.landed && !lm.staged && !lm.orbit) {
      if (lm.fail.engine && lm.ignited && lm.thrust === 0) return act('ab-engine', 'El motor de descenso no responde. ABORT STAGE: soltar la etapa inferior y volver a órbita con P71.', null, { do: 'stageabort', fast: true });
      if (lm.ignited && lm.mass.descProp < 30 && lm.altitude() > 12) return act('ab-fuel', 'Sin combustible y aún en el aire. ABORT STAGE antes de que se pare el motor.', null, { do: 'stageabort', fast: true });
    }
    if (lm.staged && lm.abort && f && d.prog === '71' && ['0676', '0633'].includes(vn)) return act(vn, 'El ordenador espera confirmación. Pulsa PRO.', 'P');
    if (lm.staged) return d.oprErr ? act('rset', 'OPR ERR. Pulsa RSET.', 'R') : null;
    if (d.prog === '70') return f && ['1685', '1663', '0663', '1694'].includes(vn) && !lm.thrust && lm.altitude() > 12000 ? act('drop', 'En órbita. La etapa de descenso ya ha cumplido: a soltarla.', null, { do: 'drop', slow: true }) : null;
    if (lm.landed) {
      if (lm.touchdown && !lm.stopped) return act('stop', 'Contacto. Apaga el motor de descenso.', null, { do: 'stop' });
      if (d.prog !== '68') return act('p68', 'V37 E 68 E: confirma al ordenador que ya estáis en la superficie.', 'V37E68E');
      if (d.prog === '68' && vn === '0643' && f) return act('n43', 'P68 muestra latitud, longitud y altitud del lugar. Acepta con PRO.', 'P', { hold: true });
      return null;
    }
    if (lm.mode !== 'auto' && d.prog === '63') return act('auto', 'Pon el control PGNS en AUTO para que el ordenador mande sobre la actitud.', null, { do: 'auto' });
    if (!lm.armed) return act('arm', 'Arma el motor de descenso.', null, { do: 'arm' });
    if (f && vn === '5018') return act('5018', 'V50 N18 pide la maniobra de actitud. Ya estás en ella: pulsa ENTR para terminar.', 'E');
    if (f && vn === '5025') return act('5025', 'V50 N25 pide una tarea de lista de comprobación. Pulsa ENTR.', 'E');
    if (f && vn === '9962') return act('9962', 'V99 parpadea: el ordenador pide permiso para encender. PRO en menos de 5 segundos.', 'P', { fast: true });
    if (f && vn === '0509') return act('0509', 'Alarma de programa en pantalla. Léela y pulsa RSET para seguir.', 'R');
    if (f && d.prog === '64' && vn === '0664') return act('0664', 'P64: ya ves el lugar de alunizaje. PRO habilita la redesignación.', 'P');
    if (f && vn === '0668' && !done.v57ok) return act('v57ok', 'N68: distancia al lugar, tiempo que falta y diferencia de altura con el radar. Es pequeña: PRO y el ordenador la acepta.', 'P');
    if (f && done.v57ok && (vn === '5068' || vn === '0668')) return act('v50n68', 'V50 N68: la diferencia de altura ya se ha corregido. PRO cierra la vigilancia y devuelve la pantalla al descenso.', 'P', { slow: true });
    if (f && lm.ignited && (vn === '0663' || vn === '0660')) f = false;                  // los últimos programas dejan parpadeando N63 hasta que se acepta el radar, y N60 al final
    if (f && ['0661', '0633', '0662', '0663', '0660'].includes(vn)) return act(vn, 'El ordenador espera confirmación. Pulsa PRO.', 'P');
    if (d.prog === '63' && lm.radar.good && lm.thrust > 40000 && !d.alt && !done.v57 && !lm.noV57) {
      return act('v57', 'El radar ya mide altura. V57 ENTR autoriza al ordenador a usarla.', 'V57E');
    }
    if (lm.rrSteal && done.v57 && d.prog === '63' && !f && !d.progAlarm && lm.t > (this.n68T || 0) && (this.n68 || 0) < 3) {
      return act('n68', 'Como Aldrin: V16 N68 ENTR para vigilar la diferencia de altura con el radar. Es la carga que colma el ordenador.', 'V16N68E');
    }
    if (d.progAlarm && d.prog === '64' && this.alarmT && vn !== '0509') return act('alarmgo', 'Misma alarma: Houston responde «seguimos adelante». RSET y a continuar.', 'R');
    if (d.progAlarm && vn === '0509' && this.alarmT) return act('alarmok', 'Código leído. RSET apaga la luz y KEY REL devuelve la pantalla al ordenador.', 'RK');
    if (d.progAlarm && lm.t > (this.alarmT || 0)) return act('alarm', 'Luz PROG encendida. V05 N09 ENTR muestra el código de la alarma.', 'V05N09E', { alarm: true });
    if (d.keyRel && !f && !this.busyKeys) return act('krel', 'KEY REL: el ordenador quiere recuperar la pantalla.', 'K');
    if (d.oprErr) return act('rset', 'OPR ERR: tecla no válida en este momento. Pulsa RSET.', 'R');
    return null;
  }

  nextAscent(d, vn, f, act) {
    const { lm } = this;
    if (lm.orbit) return null;
    if (lm.mode !== 'auto') return act('auto', 'Pon el control PGNS en AUTO.', null, { do: 'auto' });
    if (!lm.staged) return act('stage', 'Separa la etapa de descenso: se queda en la Luna como plataforma de lanzamiento.', null, { do: 'stage' });
    if (!lm.armed) return act('arm', 'Arma el motor de ascenso.', null, { do: 'arm' });
    if (f && vn === '9974') return act('9974', 'V99 N74: permiso para despegar. Pulsa PRO.', 'P', { fast: true });
    if (f && ['0633', '0676', '0674', '0694', '0663'].includes(vn)) return act(vn, 'El ordenador espera confirmación. Pulsa PRO.', 'P');
    if (f && vn === '5025') return act('5025', 'V50 N25 pide una tarea de lista. Pulsa ENTR.', 'E');
    if (f && vn === '1685') return act('1685', 'V16 N85: velocidad que falta por ganar. El motor ya está apagado.', null);
    if (d.oprErr) return act('rset', 'OPR ERR. Pulsa RSET.', 'R');
    return null;
  }

  /** Con el AGS al mando, o con el ordenador principal muerto. */
  nextAGS(act) {
    const { lm } = this; if (lm.solo) return null;
    if (lm.guid !== 'ags') return lm.ags && !lm.landed ? act('guid', 'El ordenador principal ha muerto. GUID CONT a AGS: el sistema de aborto sujeta la nave.', null, { do: 'guid', fast: true }) : null;
    if (lm.landed && lm.touchdown) return lm.stopped ? null : act('stop', 'Contacto. Apaga el motor de descenso. «413 dentro»: el AGS ya sabe que está en el suelo.', null, { do: 'stop' });
    if (lm.staged && lm.scenario === 'ascent' && !lm.abort && !lm.orbit) return act('ab-asc', 'El AGS solo corta el motor si ABORT STAGE está pulsado. En los despegues también se pulsaba.', null, { do: 'stageabort', fast: true });
    if (lm.staged || !lm.fail.agc) return null;
    if (lm.abort) return lm.mass.descProp < 30 ? act('ab-dps', 'Se acaba el combustible de descenso. ABORT STAGE y sigue el motor de ascenso.', null, { do: 'stageabort', fast: true }) : null;
    return lm.altitude() > 9000 ? act('ab-ags', 'El AGS no sabe aterrizar, pero sabe volver. ABORT: a órbita con el motor de descenso.', null, { do: 'agsabort', fast: true }) : act('ab-ags', 'El AGS no sabe aterrizar, pero sabe volver. ABORT STAGE: a órbita con el motor de ascenso.', null, { do: 'stageabort', fast: true });
  }

  /** Apolo 13: P30 recibe el impulso que ha calculado Houston y P40 lo da con el motor de descenso, empujando a las dos naves. */
  nextReturn(d, vn, f, act) {
    const { lm, done } = this, b = lm.burn, on = b?.on != null;
    if (d.oprErr) return act('rset', 'OPR ERR. Pulsa RSET.', 'R');
    if (on && b.off != null && d.prog === '00') lm.crewOver ??= lm.t;
    if (on && b.off == null) {
      if (lm.t > b.on + 5 && !lm.manualThrottle && lm.t < b.on + 25) return act('t40', 'Cinco segundos al 10 %. Lovell sube el mando a mano hasta el 40 %.', null, { do: 'throttle40', fast: true });
      return act('burning', lm.t < b.on + 26 ? 'Al 40 %, para que la tobera encuentre el centro de masas de las dos naves.' : 'El ordenador ha subido a toda potencia y corta él solo cuando se gane la velocidad pedida.', null);
    }
    if (d.prog !== '40' && !on) {
      if (d.prog !== '30' && !done.p30) return act('p30', 'V37 E 30 E: P30 recibe por teclado la maniobra que ha dictado Houston.', 'V37E30E');
      if (done.p30 && !f && d.prog !== '30') return act('p40', 'V37 E 40 E: P40, encendido del motor de descenso.', 'V37E40E');
      if (f && vn === '0633') return done.tig ? act('n33b', 'La hora está bien: 79 horas, 27 minutos y 38,30 segundos. PRO.', 'P') : act('tig', 'N33, hora de encendido. V25 ENTR: 79 horas, 27 minutos y 38,30 segundos.', 'V25E+00079E+00027E+03830E');
      if (f && vn === '0681') return done.dv ? act('n81b', 'N81 correcto: +833,0, −50,9 y −213,9 pies por segundo. PRO.', 'P') : act('dv', 'N81, el impulso. V25 ENTR: +833,0 hacia delante, −50,9 de lado y −213,9 hacia fuera, en pies por segundo.', 'V25E+08330E-00509E-02139E');
      if (f && vn === '0642') return act('n42', 'N42: el tercer número es el impulso total, 861,5 pies por segundo, el mismo que leyó Houston. PRO.', 'P', { slow: true });
      if (f && vn === '1645') return act('n45', 'N45: tiempo que falta para el encendido. PRO.', 'P', { slow: true });
      if (f && d.verbRaw === '37') return act('p40b', '40 ENTR: P40, encendido del motor de descenso.', '40E');
      return null;
    }
    if (!lm.armed && !on) return act('arm', 'Arma el motor de descenso.', null, { do: 'arm' });
    if (!f) return on && done.n85 && d.prog === '40' && b.off != null && lm.t > b.off + 45 ? act('p00', 'V37 E 00 E: maniobra terminada. Toca apagar todo lo posible.', 'V37E00E') : null;
    if (vn === '5018') return done.turn && lm.t > done.turn + 20 ? act('5018e', 'Las dos naves ya apuntan bien. ENTR.', 'E') : done.turn ? null : act('5018', 'V50 N18: PRO y el Aquarius gira arrastrando al Odyssey.', 'P', { turn: true });
    if (vn === '5025') return act('5025', 'V50 N25: tarea de la lista de comprobación. ENTR.', 'E');
    if (vn === '9940') return act('9940', 'V99 parpadea: el ordenador pide permiso para encender. PRO.', 'P', { fast: true });
    if (vn === '9740') return act('9740', 'V97: el ordenador no nota el empuje. PRO para insistir.', 'P');
    if (vn === '0640' || vn === '1640') return act('0640', 'Motor apagado. PRO para ver lo que ha faltado.', 'P');
    if (vn === '1685') return act('n85', 'V16 N85: la velocidad que ha faltado en cada eje. PRO.', 'P', { slow: true });
    if (vn === '0509') return act('0509', 'Alarma de programa. RSET.', 'R');
    if (d.verbRaw === '37') return on ? act('00', '00 ENTR: el ordenador queda en reposo.', '00E') : null;
    return null;
  }

  /** Ejecuta en tiempo simulado lo que toque; se llama tras cada avance de la simulación. */
  /** P66 con la palanca en la mano: quita la deriva y baja cada vez más despacio con el interruptor ROD. */
  land(dt) {
    const { lm } = this; if (lm.scenario !== 'descent' || lm.landed || lm.staged || lm.mode === 'auto' || lm.docked || this.dsky.read().prog !== '66') { this.cmd = null; return; }
    if ((this.flyT = (this.flyT || 0) + dt) < 0.1) return; this.flyT = 0;
    const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], up = lm.r.map((x) => x / Math.hypot(...lm.r)), gv = lm.groundVelocity(), vv = d(gv, up), lim = (v, m) => Math.max(-m, Math.min(m, v)), q = (x) => (Math.abs(x) < 0.02 ? 0 : lim(x, 0.5));
    const vb = lm.body.map((b) => d(b, gv)), tl = lm.body.map((b) => d(b, up)), h = lm.altitude();
    lm.setRHC(q(2 * (lim(0.05 * vb[2], 0.2) - tl[2]) - lm.w[1] * 3), 0, q(-2 * (lim(0.05 * vb[1], 0.2) - tl[1]) - lm.w[2] * 3));
    if (this.cmd == null) { const e = lm.agc.erasable, o = (x) => (x & 0o40000 ? -(0o77777 & ~x) : x); this.cmd = this.vdg ? (o(e[this.vdg]) + o(e[this.vdg + 1]) / 16384) * 0.78125 : vv; }
    if ((this.rodN = (this.rodN || 0) + 1) % 15 === 0) { const vh = Math.hypot(vb[1], vb[2]), want = vh > 1 && h < 25 ? 0 : -Math.max(0.8, Math.min(2.5, h / 25)); if (this.cmd < want - 0.2) { lm.rod(1); this.cmd += 0.305; } else if (this.cmd > want + 0.2) { lm.rod(-1); this.cmd -= 0.305; } }
  }
  tick(dt) {
    if (this.lm.hand > this.lm.t + 3) this.lm.hand = this.lm.t + 3;
    this.land(dt); this.manual(dt);
    this.release -= dt;
    if (this.queue.length) {
      this.wait -= dt;
      if (this.wait <= 0) { this.type(this.queue.shift()); this.wait = 0.35; }
      return null;
    }
    const a = this.next();
    if (!a || (!a.keys && !a.do)) { this.seen = a ? a.id : null; return null; }
    if (this.seen !== a.id) { this.seen = a.id; this.think = a.id === '9940' ? 0.5 : a.fast ? 1 : a.alarm ? 2 : a.slow ? 5 : 3; }
    this.think -= dt;
    if (this.think > 0) return null;
    this.think = 5;
    this.perform(a);
    return a;
  }
  perform(a) {
    const { lm } = this;
    if (a.do && this.chasing) this.enc.perform(a);
    this.done[a.id] = true; if (a.turn) this.done.turn = lm.t;
    if (a.do === 'throttle40') lm.manualThrottle = 0.3;
    if (a.id === 'n68') { this.n68 = (this.n68 || 0) + 1; this.n68T = lm.t + 22; }
    if (a.alarm) this.alarmT = lm.t + 8;
    if (a.do === 'auto') lm.setMode('auto');
    else if (a.do === 'arm') lm.arm(true);
    else if (a.do === 'stageabort') lm.abortStage();
    else if (a.do === 'stage') lm.stage();
    else if (a.do === 'drop') { lm.sep = lm.t; lm.sepState = { r: lm.r, v: lm.v, body: lm.body }; lm.stage(); lm.abort = ''; lm.setSwitches(); }
    else if (a.do === 'guid') lm.setGuid('ags');
    else if (a.do === 'agsabort') lm.abortDescent();
    else if (a.do === 'stop') { lm.stopped = true; lm.arm(false); lm.ags?.enter('C413+10000E'); }
    if (a.keys) { this.queue = [...a.keys]; this.wait = 0; }
  }
  type(k) {
    const agc = this.lm.agc;
    if (k === 'P') { agc.pro(true); this.lm.proUntil = this.lm.t + 0.2; }
    else agc.key(KEYS[k]);
  }
}
