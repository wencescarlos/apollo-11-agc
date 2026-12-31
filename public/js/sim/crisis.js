import { emp108, EMP103, EMP523 } from './emp.js';
import { keysOf, loaded } from './p99.js';
/*
 * Desafíos con los programas de emergencia del MIT. La historia es inventada; el programa, los octales y el ordenador que los ejecuta son los originales.
 * Todo el estado va en c.crisis, para poder guardarlo y retroceder. Lo que hay que decir o enseñar sale por c.crisis.out.
 */
export const KIND = { c8: 'angulo', c9: 'ciegas', c10: 'ciegas', c11: 'guardia', t11: 'ciegas' };
/** Nombre de cada propulsor del módulo de servicio, en el orden de los canales 5 y 6: grupo y número. */
export const SM_NAMES = ['C3', 'C4', 'A4', 'A3', 'D3', 'D4', 'B4', 'B3', 'B1', 'B2', 'D1', 'D2', 'A1', 'A2', 'C1', 'C2'];
/** Cuentas por segundo que mete el lector averiado: medio grado por segundo. */
const RUN = 48, DEG = 180 / Math.PI, turn = (x) => ((x % 360) + 540) % 360 - 180;
export const cdu = (e, a) => { const v = e[a]; return (v > 16383 ? v - 32768 : v) * 360 / 32768; };
export function open(c, id) { c.crisis = { id, kind: KIND[id], step: 0, at: c.t, said: {}, out: [] }; if (c.crisis.kind === 'guardia') { const J = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 13]; c.crisis.jet = J[Math.floor(Math.random() * J.length)]; } if (id === 'c10' || id === 't11') Object.assign(c.crisis, { step: 6, lit: c.t - 400, dead: true }); return c; }
/** ¿Corre el programa? El 108 y el 103A se enganchan a la telemetría; el 523 cuenta sus vueltas. */
export const alive = (c, q = c.crisis) => { const e = c.agc.erasable; return q.kind === 'angulo' ? e[0o335] === 0o661 : q.kind === 'ciegas' ? e[0o335] === 0o250 : !!q.beat && c.t - q.beat < 2.5; };
/** Cabeceo y alabeo que pide el guiado (nombre 87) y lo que falta para llegar, en grados. La bola de actitud, alimentada por el AGS, sigue siendo buena. */
export function needles(c) { const e = c.agc.erasable, a = c.imu.angles, p = cdu(e, 740), r = cdu(e, 741); return { p, r, ap: a.inner * DEG, ar: a.middle * DEG, dp: turn(p - a.inner * DEG), dr: turn(r - a.middle * DEG), on: !!c.crisis?.lit && c.t > c.crisis.lit + 34 && alive(c) }; }
const LOADS = { angulo: emp108(2), guardia: EMP523 };
const say = (q, id, urgent = 1) => { if (q.said[id]) return false; q.said[id] = 1; q.out.push(['say', id, urgent]); return true; };
const end = (q, h, p, pts, bad) => { if (q.over) return; q.over = true; q.out.push(['end', { h, p, pts: Math.max(0.5, Math.min(10, pts)), bad: !!bad }]); };
const one = (x) => x.toFixed(1).replace('.', ',');

/** Unas diez veces por segundo, desde la tripulación. */
export function runCrisis(w, dt) {
  const c = w.lm, q = c.crisis; if (q.over || (q.clock = (q.clock || 0) + dt) < 0.1) return; q.clock = 0;
  const d = w.look(); if (q.kind === 'guardia') { const n = c.agc.erasable[0o771]; if (n !== q.count) { if (q.count !== undefined && ((n - q.count) & 0o77777) === 1) q.beat = c.t; q.count = n; } }
  ({ angulo, ciegas, guardia })[q.kind](q, c, d, w);
}
/** Houston escribe por radio las cargas que faltan. Devuelve si ya están todas. */
function uplink(q, c, d, w) {
  const e = c.agc.erasable, L = LOADS[q.kind].find((x) => !loaded(e, x)); if (!L) return d.prog !== '27' && !w.queue.length;
  const i = LOADS[q.kind].indexOf(L); if (w.queue.length || c.t < (i === q.last ? q.next || 0 : (w.sent || 0) + 1.5)) return false; if (d.prog === '27') { w.queue = [...'V34E']; w.radio = true; w.wait = 0; q.next = c.t + 4; return false; }
  w.queue = [...keysOf(L)]; w.radio = true; w.wait = 0; q.last = i; q.next = c.t + 32; return false;
}
const address = (d, a) => d.nounRaw === '26' && d.r2.trim() === a;

// ---- La brújula loca: EMP 108 ----------------------------------------------------------------
export const ghost = (c) => Math.abs(cdu(c.agc.erasable, 0o34));
function angulo(q, c, d, w) {
  const e = c.agc.erasable, t = c.t - q.at, A = ghost(c); if (t > 2) say(q, 'b1');
  if (d.verb === '16' && d.noun === '20') q.see ??= c.t;
  if (!q.f0 && ((q.see && c.t > q.see + 7) || t > 40)) { q.f0 = c.t; q.rcs = c.mass.rcs; c.fail.cdu = [null, null, RUN]; q.step = 1; q.out.push(['sheet', 'mandos']); }
  if (!q.f0) return; const s = c.t - q.f0;
  if (c.agc.io[0o12] & 0o10) { say(q, 'bfail', 2); q.lost ??= c.t; if (c.t > q.lost + 11) end(q, 'Plataforma perdida', 'El ángulo falso ha llegado a 85° y el ordenador ha soltado la plataforma para protegerla de un bloqueo que no existía. Sin ella no hay descenso: toca volver a alinearla con las estrellas.', 0.5, true); return; }
  if (s > 3) say(q, 'b2', 2); if (q.step === 1 && s > 15) say(q, 'b3');
  if (q.step < 5) { if (A > 70) say(q, 'bhurry2', 2); else if (A > 48) say(q, 'bhurry'); }
  if (q.step === 1 && c.mode === 'off') { q.step = 2; q.off = c.t; q.spent = q.rcs - c.mass.rcs; say(q, 'b4'); }
  if (q.step === 2 && c.t > q.off + 7) { say(q, 'b5'); if (uplink(q, c, d, w)) { q.step = 3; q.next = 0; say(q, 'b6'); q.out.push(['sheet', 'dsky']); } }
  if (q.step > 2 && q.step < 5 && LOADS.angulo.some((L) => !loaded(e, L))) q.step = 2; // un rearranque ha pisado la memoria: Houston repite
  if (q.step === 3 && address(d, '00674')) q.step = 4;
  if (q.step > 1 && q.step < 5 && alive(c)) { q.step = 5; q.run = c.t; q.stop = q.peak; say(q, 'b7', 2); }
  if (q.step < 5) q.peak = A;
  if (q.step === 5 && ((d.verb === '16' && d.noun === '20' && c.t > q.run + 9) || c.t > q.run + 45)) end(q, 'Brújula sujeta', `El ángulo falso se ha quedado en ${Math.round(q.stop)}°, a ${Math.round(85 - q.stop)}° del desastre, y los propulsores han malgastado ${one(q.spent)} kg. El lector sigue roto, pero el programa le escribe un cero cincuenta veces por segundo. Es el EMP 108 del MIT: 21 palabras.`, 10 - Math.max(0, q.stop - 38) * 0.11 - q.spent * 0.6);
}

// ---- Alunizar a ciegas: EMP 103A -------------------------------------------------------------
const radarFed = (c, y) => !!(y?.FLAGWRD0 && c.agc.erasable[y.FLAGWRD0 + 11] & 0o200);
function ciegas(q, c, d, w) {
  const e = c.agc.erasable, t = c.t - q.at, eng = ((c.agc.io[0o11] >> 12) & 3) === 1; if (c.landed || c.staged || c.abort) { if (c.landed && c.touchdown?.ok && c.t > c.touchdown.t + 2) say(q, 'gdown', 2); if (c.abort) say(q, 'gabort', 2); q.step = 9; return; }
  if (!q.dead && t > 4) { q.dead = true; c.fail.cdu = [0, 0, 0]; q.step = 1; say(q, 'ci1', 2); }
  if (q.step === 1 && c.guid === 'ags') { q.step = 2; if (c.mode !== 'hold') c.setMode('hold'); say(q, 'ci2'); }
  if (q.step === 2 && alive(c)) { q.step = 3; say(q, 'ci3'); }
  if (q.step === 3) { if (d.flashing && d.verbRaw === '99') say(q, 'ci4'); if (c.engineOn) { q.step = 4; q.lit = c.t; say(q, 'ci5', 2); } }
  if (q.step === 3 && eng && c.guid === 'ags') q.go = true;
  if (q.step === 4 && c.thrust > 30000 && c.t > q.lit + 30) { say(q, 'ci6'); if (d.nounRaw === '87' || c.t > q.lit + 75) q.step = 5; }
  if (q.step === 5) { const ok = radarFed(c, w.sym); if (!ok && c.radar.good && c.altitude() < 14600 && c.t > q.lit + 200) say(q, 'ci7'); if (ok) q.step = 6; }
  if (q.step >= 4 && d.prog === '64') { q.step = 7; say(q, 'ci8'); } if (q.step >= 4 && d.prog === '66') { q.step = 8; say(q, 'ci9'); }
  const n = needles(c); if (n.on) {
    const x = Math.hypot(n.dp, n.dr); q.sum = (q.sum || 0) + Math.min(20, x); q.n = (q.n || 0) + 1; if (w.crewFlies) q.lent = (q.lent || 0) + 0.1;
    if (c.t > (q.call || q.lit + 60)) { const k = x > 14 ? 'gfar' : x > 4.5 ? 'goff' : 'gok', i = (q.turn = (q.turn || 0) + 1) % 3; if (k !== 'gok' || c.t > (q.calm || 0)) { q.out.push(['say', `${k}_${'abc'[i]}`, k === 'gfar' ? 1 : 0]); q.call = c.t + (k === 'gok' ? 30 : k === 'gfar' ? 9 : 15); if (k === 'gok') q.calm = c.t + 55; } }
  }
}
/** Nota de un alunizaje a ciegas. */
export function blindNote(c, fine) {
  const q = c.crisis, m = q.n ? q.sum / q.n : 9; if (c.orbit) return [4, 'Habéis vuelto a la órbita con el sistema de reserva. Nadie os lo reprochará: hasta ahí llegaba lo ensayado.'];
  const n = fine * 0.5 + 5 * Math.max(0, 1 - Math.max(0, m - 1) / 9), lent = (q.lent || 0) > 25; return [lent ? Math.min(5, n) : n, `Habéis alunizado sin saber el ordenador cómo estaba la nave. De media, a ${one(m)}° de lo que pedía.${lent ? ' La tripulación automática ha llevado la palanca buena parte del camino: la nota no pasa de 5.' : ''} Es el EMP 103A. Se ensayó en los simuladores del Cabo y de Grumman, y nunca hizo falta.`];
}
/** El piloto automático de los procedimientos, siguiendo la cruz. */
export function follow(w) { const c = w.lm, n = needles(c); w.crewFlies = false; if (c.landed || c.staged || c.guid !== 'ags' || c.contact) return; if (!n.on) { if (c.rhc.some((x) => x)) c.setRHC(0, 0, 0); return; } w.crewFlies = true; const L = (x) => Math.max(-1, Math.min(1, Math.abs(x) < 0.6 ? 0 : x * 0.12)); c.setRHC(L(n.dp), 0, L(n.dr)); }
export function nextCrisis(w, d, act) {
  const c = w.lm, q = c.crisis; if (q.kind !== 'ciegas' || q.over) return null; const vn = d.verbRaw + d.nounRaw;
  if (c.landed) return c.touchdown && !c.stopped ? act('stop', 'Contacto. Apaga el motor.', null, { do: 'stop' }) : null; if (c.staged || c.abort || !q.dead) return null;
  if (q.step === 1) return act('guid', 'Los tres lectores han muerto. GUID CONT a AGS: el sistema de reserva sujeta la nave.', null, { do: 'guid', fast: true });
  if (q.step === 2) return act('v31', 'V31 ENTR: arranca el EMP 103A, cargado una órbita antes.', 'V31E', { fast: true });
  if (d.flashing && d.verbRaw === '99') return act('9962', 'V99 parpadea: PRO.', 'P', { fast: true });
  if (q.step === 3 && q.go) return act('start', 'El ordenador ha dado la orden, pero con el AGS no llega al motor. Enciéndelo tú: START.', null, { do: 'start', fast: true });
  if (q.step === 4 && c.t > q.lit + 34) return act('v87', 'V16 N87 ENTR: R1 es el cabeceo que pide el ordenador, y R2 el alabeo.', 'V16N87E', { fast: true });
  if (q.step === 5 && q.said.ci7) return act('v57' + Math.floor(c.t / 30), 'V57 ENTR: el radar corrige la altura.', 'V57E');
  if (d.flashing && ['0668', '5068'].includes(vn)) return act(vn, 'N68: diferencia con el radar. PRO.', 'P'); if (d.oprErr) return act('rset', 'OPR ERR. RSET.', 'R');
  return null;
}

// ---- Guardia de noche: EMP 523 ---------------------------------------------------------------
/** Error de actitud del piloto automático, en grados. */
const att = (c, y, i) => { const v = c.agc.erasable[(y?.ERRORX ?? 0o3167) + i]; return (v & 0o40000 ? -(0o77777 & ~v) : v) * 180 / 16384; };
function guardia(q, c, d, w) {
  const t = c.t - q.at; if (t > 2) say(q, 'n1'); const on = alive(c);
  if (q.step === 0 && q.accept) { q.step = 1; q.next0 = c.t + 3; }
  if (q.step === 1 && c.t > q.next0 && uplink(q, c, d, w)) { q.step = 2; say(q, 'n2'); q.out.push(['sheet', 'dsky']); }
  if (q.step === 2 && address(d, '00605')) q.step = 3; if ((q.step === 2 || q.step === 3) && on) q.step = 4;
  if (q.step === 4 && d.verb === '16' && d.noun === '45' && say(q, 'n3')) q.out.push(['sheet', 'mandos']);
  if (q.sleep && !q.bad) { q.night = q.step; q.step = 5; q.bad = c.t + 22 + Math.random() * 30; }
  if (q.bad && !q.f0 && c.t > q.bad) { q.f0 = c.t; q.rcs = c.rcs; c.stuck = q.jet; }
  if (!q.f0) return;
  if (d.iss && !q.woke) { q.woke = c.t; q.step = 6; q.out.push(['wake']); say(q, 'n4', 2); }
  if (q.woke && !q.cut && c.t > q.woke + 150) { q.slow ??= c.t; say(q, 'nslow', 2); if (c.t > q.slow + 8) { c.shut = 0xffff; end(q, 'Todos cerrados', `Dos minutos y medio buscando, y ${one(q.rcs - c.rcs)} kg perdidos. Houston te ha mandado apagar los dieciséis. Era el ${SM_NAMES[q.jet]}.`, 0.5, true); } return; }
  if (d.noAtt && !q.cut || (!q.woke && c.t > q.f0 + 150)) { if (!q.lost) { q.lost = c.t; q.out.push(['wake']); q.step = 8; if (!q.woke) say(q, 'nfail1', 2); } if (c.t > q.lost + (q.woke ? 1 : 10)) say(q, 'nfail2'); if (c.t > q.lost + (q.woke ? 9 : 18)) end(q, q.woke ? 'Plataforma perdida' : 'Nadie te ha despertado', q.woke ? 'La nave ha girado hasta bloquear los cardanes antes de que cerraras el propulsor. Sin plataforma, Worden tendrá que alinear con las estrellas.' : `Te has dormido sin el vigilante en marcha. El propulsor ${SM_NAMES[q.jet]} se ha quedado abierto dos minutos y medio, y ninguna alarma lo miraba.`, 0.5, true); return; }
  if (q.step === 6) { if (c.t > q.woke + 15) say(q, 'nq' + SM_NAMES[q.jet][0]); const n = [...Array(16).keys()].filter((i) => c.shut & 1 << i && i !== q.jet).length; if (n > (q.wrong || 0)) { q.wrong = n; if (!(c.shut & 1 << q.jet) && c.t > (q.sorry || 0)) { q.sorry = c.t + 12; q.out.push(['say', 'nwrong', 1]); } } if (c.shut & 1 << q.jet) { q.cut = c.t; q.step = 7; q.used = q.rcs - c.rcs; say(q, 'n5', 2); } }
  if (q.step === 7) q.far = Math.max(...[0, 1, 2].map((i) => Math.abs(att(c, w.sym, i)))) > 5.9; if (q.step === 7 && !q.far && !q.desk) { q.desk = true; q.out.push(['sheet', 'dsky']); }
  if (q.step === 7 && !d.iss && c.t > q.cut + 4) { q.quiet ??= c.t; say(q, 'n6'); if (c.t > q.quiet + 11) end(q, 'Todo en orden', `Era el propulsor ${SM_NAMES[q.jet]}. Lo has cerrado ${Math.round(q.cut - q.woke)} segundos después de la alarma${q.wrong ? `, con ${q.wrong} ${q.wrong > 1 ? 'interruptores' : 'interruptor'} de más` : ''}, y se han ido ${one(q.used)} kg. El vigilante es el EMP 523 del MIT: 36 palabras que miran la nave una vez por segundo.`, 10 - Math.max(0, q.cut - q.woke - 12) * 0.07 - (q.wrong || 0) * 0.8); }
}

/** Qué hay que hacer ahora, para el texto de debajo de la nave. */
export function advice(c, d) {
  const q = c.crisis, s = q.step; if (q.over) return ''; const vn = d.verbRaw + d.nounRaw;
  if (q.kind === 'angulo') { const A = Math.round(ghost(c)); if (q.lost) return 'NO ATT: el ordenador ha soltado la plataforma.'; return [
    'En órbita, todo tranquilo. Mira los ángulos de la plataforma: VERB 1 6, NOUN 2 0 y ENTR.',
    `¡El tercer ángulo sube solo y la nave gira! El ordenador persigue un ángulo que no existe. Quítale los propulsores: MODE CONTROL a OFF, en «Mandos».`,
    `La nave se queda quieta, pero el número va por ${A}°. A los 85°, el ordenador soltará la plataforma. Houston escribe un programa por radio: no toques el DSKY.`,
    `Van ${A}°. El EMP 108 está dentro. Comprueba la dirección: VERB 0 5, NOUN 2 6 y ENTR. Tiene que salir 00001, 00674 y 10100.`,
    `Coincide. Van ${A}°. Lánzalo: VERB 3 1 y ENTR.`,
    '¡Clavado! Compruébalo: VERB 1 6, NOUN 2 0 y ENTR. R3 no se mueve del cero.'][s]; }
  if (q.kind === 'ciegas') {
    if (c.abort || c.staged) return 'El AGS os lleva de vuelta a la órbita.'; if (c.landed) return 'Abajo.'; if (d.flashing && ['0668', '5068'].includes(vn)) return 'N68, la diferencia entre el radar y lo que cree el ordenador. Acéptala con PRO.';
    return ['Todo listo para encender. El Falcon, a 11 km del suelo.', '¡Los tres lectores de ángulos se han parado! El ordenador no sabe cómo está la nave. GUID CONT a AGS: el sistema de reserva la sujeta.',
      'Houston cargó un programa hace una órbita, por si acaso. Lánzalo: V31 ENTR.', d.flashing && d.verbRaw === '99' ? 'V99 pide permiso para encender. ¡PRO!' : q.go ? 'El ordenador da la orden, pero con el AGS no llega al motor. ¡START!' : 'Programa en marcha. Espera a que parpadee V99. Entonces, PRO, y después START.',
      c.t > q.lit + 34 ? 'Pleno gas. V16 N87 ENTR para ver los ángulos que pide el ordenador. Lleva la cruz al centro con la palanca y no la sueltes.' : 'Encendido al 10 %. A los 26 segundos entra a pleno gas, y empieza lo difícil.',
      q.said.ci7 ? 'Sigue la cruz. El radar ya ve el suelo: V57 ENTR para que el ordenador lo use.' : 'Sigue la cruz. Los números cambian despacio: puedes ir a 4×, con cuidado.', 'Sigue la cruz. Al llegar P64, la nave se endereza de golpe: el cabeceo baja más de veinte grados.',
      'P64. Sigue la cruz y no pulses PRO: el ordenador tomaría tu palanca por un cambio de sitio.', 'P66: el ordenador quita la deriva y tú la obedeces. Con «Frenar» y «Bajar más» eliges a qué velocidad llegas. Alrededor de 1 m/s está bien.', ''][s];
  }
  if (q.kind === 'guardia') return ['Worden, solo en el Endeavour. Ayer se quedó abierto un propulsor un par de segundos. Houston quiere cargarte un vigilante: pon UP TLM en ACCEPT, en «Mandos».', 'Houston escribe el programa por radio, tecla a tecla. Tarda medio minuto. No toques el DSKY.',
    'El EMP 523 está dentro. Comprueba la dirección: VERB 0 5, NOUN 2 6 y ENTR. Tiene que salir 00001, 00605 y 00006.', 'Coincide. Lánzalo: VERB 3 1 y ENTR.', d.noun === '45' && d.verb === '16' ? 'Las dos primeras cifras de R1 suben una vez por segundo: el vigilante está despierto. Ya puedes apagar la luz, en «Mandos».' : 'Mira si late: VERB 1 6, NOUN 4 5 y ENTR.',
    'Buenas noches.', q.said['nq' + SM_NAMES[q.jet][0]] ? `¡Un propulsor abierto! Houston ve que baja la presión del grupo ${SM_NAMES[q.jet][0]}. Mira hacia dónde gira la nave y apaga el suyo.` : '¡MASTER ALARM! Hay un propulsor abierto. Mira hacia dónde gira la nave y apaga el que la empuja, en «Mandos».',
    q.far ? `Era ese.${q.wrong ? ' Vuelve a encender los que no eran.' : ''} El piloto automático quiere volver a la postura de antes, y está lejos. CMC MODE a FREE y otra vez a HOLD: sujetará la nave como está ahora.` : c.agc.io[0o11] & 1 ? 'Quieta. Queda apagar la luz ISS: VERB 2 5, NOUN 0 7, ENTR, 1 1 ENTR, 1 ENTR y ENTR.' : 'Silencio.', 'La nave lleva minutos dando vueltas.'][s];
}
