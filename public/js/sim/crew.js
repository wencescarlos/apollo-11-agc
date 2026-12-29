import { KEYS } from '../agc/dsky.js';

/**
 * Lista de procedimientos de la tripulación. next() mira el DSKY y la nave, y propone la
 * siguiente acción; el piloto automático de la interfaz se limita a ejecutarla.
 */
export class Crew {
  constructor(lm, dsky) { this.lm = lm; this.dsky = dsky; this.done = { ...lm.crewDone }; this.queue = []; this.wait = 0; }

  /** Lee el DSKY. KEY REL y OPR ERR parpadean, así que cuentan como encendidas durante todo el ciclo. */
  look() {
    const d = this.dsky.read(), t = this.lm.t; for (const k of ['keyRel', 'oprErr']) { if (d[k]) this['on' + k] = t; else if (t - (this['on' + k] ?? -9) < 1.1 && t >= this['on' + k] && !this.queue.length) d[k] = true; }
    return d;
  }
  next() {
    const { lm, done } = this, d = this.look(), vn = d.verbRaw + d.nounRaw; let f = d.flashing;
    const act = (id, text, keys, extra) => ({ id, text, keys, ...extra });
    if (lm.destroyed) return null;
    if (lm.scenario === 'ascent') return this.nextAscent(d, vn, f, act);
    // Decisiones de aborto: lo que harían Armstrong y Aldrin, o Houston
    if (!lm.landed && !lm.staged && !lm.orbit) {
      if (lm.fail.engine && lm.ignited && lm.thrust === 0) return act('ab-engine', 'El motor de descenso no responde. ABORT STAGE: soltar la etapa inferior y volver a órbita con P71.', null, { do: 'stageabort', fast: true });
      if (lm.ignited && lm.mass.descProp < 30 && lm.altitude() > 12) return act('ab-fuel', 'Sin combustible y aún en el aire. ABORT STAGE antes de que se pare el motor.', null, { do: 'stageabort', fast: true });
    }
    if (lm.staged) return d.oprErr ? act('rset', 'OPR ERR. Pulsa RSET.', 'R') : null;
    if (d.prog === '70') return null;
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
    if (f && vn === '0668') return act('v57ok', 'N68: distancia al lugar, tiempo que falta y diferencia de altura con el radar. Es pequeña: PRO y el ordenador la acepta.', 'P');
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

  /** Ejecuta en tiempo simulado lo que toque; se llama tras cada avance de la simulación. */
  tick(dt) {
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
    this.done[a.id] = true;
    if (a.id === 'n68') { this.n68 = (this.n68 || 0) + 1; this.n68T = lm.t + 30; }
    if (a.alarm) this.alarmT = lm.t + 8;
    if (a.do === 'auto') lm.setMode('auto');
    else if (a.do === 'arm') lm.arm(true);
    else if (a.do === 'stageabort') lm.abortStage();
    else if (a.do === 'stage') lm.stage();
    else if (a.do === 'stop') { lm.stopped = true; lm.arm(false); }
    if (a.keys) { this.queue = [...a.keys]; this.wait = 0; }
  }
  type(k) {
    const agc = this.lm.agc;
    if (k === 'P') { agc.pro(true); this.lm.proUntil = this.lm.t + 0.2; }
    else agc.key(KEYS[k]);
  }
}
