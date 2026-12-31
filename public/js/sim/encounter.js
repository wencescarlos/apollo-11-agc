import { RAD, add, cross, dot, len, mulS, mv, sub, unit } from './math.js';
import { MU, apsides, clock, coast, dp, hidden, period } from './rr.js';
/*
 * De la órbita al Columbia, con los programas que llevaba el Eagle: P20 lo busca con el radar y corrige la posición propia; P32, P33, P34 y P35
 * calculan los encendidos; P41 los vigila mientras el comandante los da con los propulsores. La tripulación solo recibe de Houston dos horas:
 * la del primer encendido y la de la subida final. Lo demás lo calcula el ordenador original.
 */
const FT = 0.3048, ELEV = 26.6, sin = Math.sin, cos = Math.cos, abs = Math.abs;
export const STAGES = { search: 'Buscar al Columbia', phase: 'Encendido de fase', csi: 'CSI: redondear la órbita', cdh: 'CDH: altura constante', tpi: 'TPI: subir a su encuentro', mc1: 'Primera corrección', mc2: 'Segunda corrección', brake: 'Frenado', done: 'Junto al Columbia' };
const PROG = { phase: '30', csi: '32', cdh: '33', tpi: '34', mc1: '35', mc2: '35' }, AFTER = { csi: 'cdh', cdh: 'tpi', tpi: 'mc1', mc1: 'mc2', mc2: 'brake' };
const hms = (s) => { s = Math.round(s * 100); const p = (x) => '+' + String(x).padStart(5, '0') + 'E', h = Math.floor(s / 360000), m = Math.floor(s / 6000) % 60; return p(h) + p(m) + p(s % 6000); };
/** Adelanto del Columbia, en grados: positivo si va por delante. */
export function lead(a, b) { const n = unit(cross(a.r, a.v)), u = unit(a.r), f = cross(n, u), q = unit(b.r); return Math.atan2(dot(q, f), dot(q, u)) / RAD; }
/** Altura del Columbia sobre el horizonte del Eagle, en grados, contada desde el rumbo. */
export function elevation(a, b) { const d = unit(sub(b.r, a.r)), u = unit(a.r), f = cross(unit(cross(a.r, a.v)), u); return Math.atan2(dot(d, u), dot(d, f)) / RAD; }
/** Velocidad de acercamiento de la cartilla de frenado, en m/s. */
export const gate = (d) => (d > 900 ? 9.1 : d > 450 ? 6.1 : d > 180 ? 3 : d > 60 ? 1.5 : 0.3);

/**
 * Lo que calculaba Houston: con las dos órbitas, a qué hora redondear la propia y a qué hora estará el Columbia a 26,6 grados sobre el horizonte.
 * Prueba órbitas intermedias a distintas alturas por debajo del Columbia y elige la que se parece más a la de siempre: 28 km y una hora de espera.
 */
export function plan(L, C, now, first = 0, skip = 0) {
  let t1 = first; if (!t1) { const P = period(L); let best = -1; for (let t = 600; t < 600 + P; t += 20) { const h = len(coast(L, t, 20).r); if (h > best) { best = h; t1 = t; } } if (t1 > 4200) t1 = 1500; }
  const a = coast(L, t1, 10), c = coast(C, t1, 10), u = unit(a.r), f = cross(unit(cross(a.r, a.v)), u); const all = [];
  for (let dv = -30; dv <= 45; dv += 1.5) {
    const o = { r: a.r, v: add(mulS(f, dot(a.v, f) + dv), mulS(u, dot(a.v, u))) }, per = apsides(o, 1737400)[0]; if (per < 14000) continue; const t2 = period(o) / 2;
    let x = coast(o, t2, 20), y = coast(c, t2, 20); const dh = len(y.r) - len(x.r); if (dh < 12000 || dh > 75000) continue;
    const ux = unit(x.r), fx = cross(unit(cross(x.r, x.v)), ux), ay = 1 / (2 / len(y.r) - dot(y.v, y.v) / MU), vr = dot(y.v, unit(y.r)) * (ay / (ay - dh)) ** 1.5; const xv = x.v; x = { r: x.r, v: add(mulS(fx, Math.sqrt(Math.max(0, MU * (2 / len(x.r) - 1 / (ay - dh)) - vr * vr))), mulS(ux, vr)) };
    const d2 = len(sub(x.v, xv)); let t = 0, was = null; for (; t < 14000; t += 40) { const l = lead(x, y), e = elevation(x, y); if (l > 0 && l < 30 && was !== null && was < ELEV && e >= ELEV) break; was = l > 0 && l < 30 ? e : null; x = coast(x, 40, 20); y = coast(y, 40, 20); }
    if (t >= 14000 || t < 900) continue; const cost = abs(dh - 28000) / 1000 + abs(t - 2700) / 100 + abs(dv) * 0.3 + d2 * 0.5; all.push({ cost, d2, dh, dv, csi: now + t1, cdh: now + t1 + t2, tpi: now + t1 + t2 + t });
  }
  all.sort((x, y) => x.cost - y.cost); return all[skip * 2] || null;
}

/**
 * Si no hay solución directa (el Eagle ha quedado por delante, o demasiado lejos), Houston dictaba antes un encendido de fase: cambia el tamaño de la
 * propia órbita para que, unas vueltas después, el Columbia quede unos diez grados por delante.
 */
export function phasing(L, C, now) {
  const P = period(L), list = []; let hi = [0, 0], lo = [0, 1e12]; for (let t = 1500; t < 1500 + P; t += 20) { const h = len(coast(L, t, 20).r); if (h > hi[1]) hi = [t, h]; if (h < lo[1]) lo = [t, h]; }
  for (const [t0] of [hi, lo]) {
    const a = coast(L, t0, 10), c = coast(C, t0, 10), u = unit(a.r), f = cross(unit(cross(a.r, a.v)), u);
    for (let dv = -30; dv <= 60; dv += 1) { let o = { r: a.r, v: add(a.v, mulS(f, dv)) }; const [per, apo] = apsides(o, 1737400); if (per < 16000 || apo > 420000) continue; const half = period(o) / 2; let m = c;
      for (let k = 1; k <= 8; k++) { o = coast(o, half, 30); m = coast(m, half, 30); const l = lead(o, m), h = len(o.r) - 1737400; if (l > 6 && l < 17 && h > 30000) list.push({ cost: abs(dv) * 0.5 + k * 6 + abs(l - 10.5) * 2, dv, t: now + t0, csi: now + t0 + k * half, o, m }); } }
  }
  list.sort((x, y) => x.cost - y.cost); let best = null; for (const x of list.slice(0, 16)) { const p = plan(x.o, x.m, x.csi, 1), c = p && x.cost + p.cost * 0.6; if (p && (!best || c < best.c)) best = { c, dv: x.dv, t: x.t, csi: x.csi }; } return best;
}

export class Encounter {
  constructor(crew) { this.crew = crew; this.lm = crew.lm; }
  get s() { return (this.lm.rdv ??= { stage: 'search', t0: this.lm.t, used: 0, burns: [], step: {} }); }
  get now() { return clock(this.lm.agc.erasable); }
  /** Velocidad que falta por ganar, en los ejes de la nave y en m/s: el N85 de P41. */
  vg() { const y = this.crew.sym, e = this.lm.agc.erasable; return [0, 2, 4].map((i) => dp(e, y.VGBODY + i) * 12800); }
  marks() { return this.lm.agc.erasable[this.crew.sym.MARKCTR]; }
  range() { const l = this.lm, d = sub(l.csm.r, l.r), D = len(d); return { d: D, v: dot(d, sub(l.csm.v, l.v)) / D, los: mv(l.body, mulS(d, 1 / D)) }; }
  sight() { const l = this.lm; return !hidden(l.r, l.csm.r, l.moonRadius) && len(sub(l.csm.r, l.r)) < 735000; }
  /** Segundos hasta que el Columbia esté a la vista y a menos de 740 km. */
  until() { const l = this.lm; let a = { r: l.r, v: l.v }, b = { r: l.csm.r, v: l.csm.v }; for (let t = 0; t < 30000; t += 60) { if (!hidden(a.r, b.r, l.moonRadius) && len(sub(a.r, b.r)) < 700000) return t; a = coast(a, 60, 20); b = coast(b, 60, 20); } return 0; }

  next(d, vn, act) {
    const { lm } = this, s = this.s, q = s.step, f = d.flashing, now = this.now, go = (id, text, keys, x) => act('r' + s.stage + id, text, keys, x);
    if (s.stage === 'done' || lm.leap) return null;
    if (d.prog !== '00' && lm.t < (q.p00 || -99) + 25) return null;
    if (d.oprErr) return go('rset', 'OPR ERR. Pulsa RSET.', 'R');
    if (lm.mode !== 'auto' && s.stage !== 'brake') return go('auto', 'Control PGNS en AUTO: el ordenador va a girar la nave.', null, { do: 'auto' });
    // El haz no ha dado con el Columbia en 45 segundos: PRO a la alarma 503 y la antena busca en espiral (R24)
    if (f && vn === '0509' && / ?00503/.test(d.r1 + d.r2 + d.r3) && d.prog !== '41') return go('srch' + Math.floor(lm.t / 5), 'Alarma 503: el Columbia no está donde el ordenador creía. PRO: la antena lo busca en espiral.', 'P');
    if (f && vn === '1680') return / ?11111/.test(d.r1) ? go('found', 'V16 N80: 11111. ¡Encontrado! PRO.', 'P') : go('spiral', `V16 N80: la antena barre el cielo en espiral. Le faltan unos ${lm.rr.off.toFixed(0)} grados.`, null);
    if (f && vn === '0509' && lm.t < (q.re || -99) + 12) return null;
    if (f && vn === '0509' && (q.bad || 0) > 3) return go('alx', 'La alarma no se va. V37 E 00 E y se empieza de nuevo.', 'V37E00E', { do: 'again' });
    if (f && vn === '0509') { const a = d.r1 + d.r2 + d.r3; if (/006\d\d/.test(a) && PROG[s.stage] && d.prog === PROG[s.stage]) { return go('alt' + (s.tries || 0) + s.csi, 'Con esas horas no hay solución: el ordenador lo dice con una alarma 600. Houston busca otras.', 'E', { do: 'replan' }); } if (/00525/.test(a)) return go('a525', 'Alarma 525: el radar mira a más de tres grados de donde el ordenador esperaba. PRO.', 'P', { do: 'bad' }); return go('al' + a, 'Alarma de programa. RSET.', 'R', { do: 'bad' }); }
    if (f && vn === '1685' && d.prog !== '41') return go('res', 'V16 N85: la velocidad que ha faltado por ganar. PRO.', 'P', { slow: true });
    if (s.stage === 'brake') return this.brake(d, vn, f, go);
    // Giros que pide el ordenador, y pantallas de P20
    if (f && vn === '5018' && d.prog === '41' && (s.stage === 'mc1' || s.stage === 'mc2') && len(s.dv || [9]) < 1.5) return go('noturn', 'V50 N18: la corrección es tan pequeña que no compensa girar. ENTR, y se da eje por eje.', 'E');
    if (f && vn === '5018') return q.turn && lm.t > q.turn + 8 && len(lm.w) < 0.003 && lm.t > q.settle ? go('ent' + q.turn, d.prog === '41' ? 'La nave ya apunta. ENTR.' : 'El Eagle ya apunta al Columbia. ENTR y el radar lo busca.', 'E', { do: 'turned', fast: true }) : q.turn ? null : go('turn', d.prog === '41' ? 'V50 N18: PRO y el ordenador apunta los propulsores.' : 'V50 N18: el ordenador ha calculado dónde está el Columbia. PRO y gira la nave hacia él.', 'P', { do: 'turning' });
    if (f && vn === '5072') return go('lobe', 'V50 N72: ¿es el haz principal? La luz NO TRACK se ha apagado y la aguja de señal está arriba: PRO.', 'P', { slow: true });
    if (f && vn === '0649') return go('n49' + this.marks(), `V06 N49: el radar no coincide con lo que creía el ordenador: ${(abs(+d.r1.replace(/\D/g, '')) * 0.1852).toFixed(1).replace('.', ',')} km de diferencia. Es normal tras un ascenso: PRO, que se corrija.`, 'P', { slow: true });
    if (f && vn === '0605') return go('n05', 'V06 N05: diferencia entre el radar y el cálculo. PRO.', 'P');
    if (d.prog === '41') return this.burn(d, vn, f, go, now);
    const st = PROG[s.stage], early = s.tig && s.tig - now > (s.stage === 'csi' ? 1500 : 1000), away = !this.sight();
    // Fuera de alcance, o falta mucho: esperar en reposo
    if (s.stage !== 'search' && early && d.prog !== st) {
      if (d.prog !== '00') return f && d.verbRaw === '37' ? go('00', '00 ENTR: a esperar.', '00E') : go('p00', 'V37 E 00 E: hasta el próximo encendido, el ordenador descansa.', 'V37E00E', { do: 'p00' });
      return go('wait', `Falta mucho para el siguiente encendido. ${STAGES[s.stage]}.`, null, { do: 'leap', T: s.tig - now - (s.stage === 'csi' ? 1200 : 700) });
    }
    if (d.prog !== '20' && !(st && d.prog === st)) {
      if (d.prog !== '00') return f && d.verbRaw === '37' ? go('00', '00 ENTR: el ordenador cierra el programa y guarda la posición del Eagle.', '00E') : go('p00', 'V37 E 00 E: motor parado. El ordenador guarda la posición a la que ha llegado.', 'V37E00E', { do: 'p00' });
      if (!q.idle) { q.idle = lm.t; } if (lm.t < q.idle + 25) return go('idle', 'El ordenador calcula las dos órbitas: la suya y la del Columbia, que Houston le dictó antes de bajar.', null);
      // Si la etapa de ascenso no se estrenó con P12 o P71, hay que decirle al autopiloto que la nave ha cambiado
      const y = this.crew.sym, e = lm.agc.erasable; if (!(e[y.FLAGWRD0 + 10] & 0o10000) || q.dap) {
        if (f && (vn === '0146' || vn === '0446')) return q.dap > 1 ? go('n46b', 'N46 correcto: PRO.', 'P') : go('n46', 'N46: la configuración. La primera cifra pasa a ser 1, etapa de ascenso sola.', 'V21E1' + d.r1.replace(/\D/g, '').slice(-4) + 'E', { do: 'n46' });
        if (f && vn === '0647') return q.dap > 2 ? go('n47b', 'N47 correcto: PRO.', 'P', { do: 'dapok' }) : go('n47', 'N47: el peso de la nave, en libras.', 'V21E+' + String(Math.round(lm.totalMass / 0.45359237)).padStart(5, '0') + 'E', { do: 'n47' });
        if (!q.dap) return go('v48', 'V48 ENTR: el autopiloto aún cree que lleváis la etapa de descenso.', 'V48E', { do: 'v48' }); if (f) return go('n48', 'PRO.', 'P'); if (lm.t < q.dapT + 40) return null; q.dap = 0;
      }
      if (away) return go('far', 'La Luna tapa al Columbia, o está a más de 740 km: el radar no llega. Hay que esperar.', null, { do: 'leap', T: Math.max(60, this.until()) });
      if (lm.rr.on && !lm.rr.auto && lm.t < (s.rrT || 0) + 14) return go('zero', 'El ordenador pone a cero los ángulos de la antena. Diez segundos.', null);
      if (!lm.rr.on || lm.rr.auto) return go('rr', 'Radar de encuentro encendido y en LGC: el ordenador moverá la antena.', null, { do: 'rr' });
      if (!s.v80) return go('v80', 'V80 ENTR: autoriza a corregir la posición del Eagle con lo que mida el radar.', 'V80E', { do: 'v80' });
      return go('p20' + q.idle, 'V37 E 20 E: P20, buscar al Columbia.', 'V37E20E', { do: 'p20' });
    }
    if (d.prog === '20') {
      if (!lm.rr.good) return go('seek', lm.rr.lock ? 'La aguja sube: el Columbia contesta. El radar tarda doce segundos en medir la distancia, y entonces se apaga NO TRACK.' : 'P20 lleva la antena hacia donde debería estar el Columbia.', null);
      if ((this.marks() < (s.stage === 'search' ? 8 : 4) || lm.t < (q.p20 || 0) + 100) && lm.t < (q.p20 || 0) + (s.stage === 'search' ? 900 : 480) && (!s.tig || s.tig - now > 540)) return go('marks', `Radar enganchado, ${this.marks() === 1 ? '1 medida' : this.marks() + ' medidas'} dentro. Con cada una, el ordenador corrige dónde cree que está el Eagle.`, null);
      if (s.stage === 'search') return go('ask', 'Houston, con el rastreo desde la Tierra, dicta las horas de los encendidos.', null, { do: 'plan' });
      return go('prog' + q.idle, { phase: 'V37 E 30 E: P30 recibe por teclado el encendido de fase que ha dictado Houston.', csi: 'V37 E 32 E: P32 calcula el encendido que redondea la órbita.', cdh: 'V37 E 33 E: P33 calcula cómo volar a altura constante bajo el Columbia.', tpi: 'V37 E 34 E: P34 calcula la subida al encuentro.', mc1: 'V37 E 35 E: P35 corrige el rumbo con lo que ha medido el radar.', mc2: 'V37 E 35 E: P35, segunda corrección.' }[s.stage], 'V37E' + st + 'E');
    }
    if (q.f === undefined) q.f = lm.t; if (!f && lm.t > (q.f ?? lm.t) + 420) return go('lost' + q.f, 'El ordenador se ha quedado sin tiempo entre cálculo y radar. V37 E 00 E y otra vez.', 'V37E00E', { do: 'again' }); if (f) q.f = lm.t;
    if (!f) return go('calc', 'El ordenador calcula el encendido con las dos órbitas.', null);
    if (d.verbRaw === '37') return go('41', '41 ENTR: P41, para dar el impulso con los propulsores.', '41E', { do: 'p41' });
    if (s.stage === 'phase' && vn === '0633') return q.n33 ? go('n33b', 'La hora está bien: PRO.', 'P') : go('n33', 'N33, hora del encendido de fase. V25 ENTR y la que ha dictado Houston.', 'V25E' + hms(s.tig), { do: 'n33' });
    if (s.stage === 'phase' && vn === '0681') return q.n81 ? go('n81b', 'N81 correcto: PRO.', 'P') : go('n81l', `N81, el impulso: ${(abs(s.pdv)).toFixed(0)} metros por segundo ${s.pdv > 0 ? 'hacia delante' : 'hacia atrás'}. El ordenador lo quiere en pies.`, 'V25E' + (s.pdv < 0 ? '-' : '+') + String(Math.round(abs(s.pdv) / FT * 10)).padStart(5, '0') + 'E+00000E+00000E', { do: 'n81l' });
    if (s.stage === 'phase' && vn === '0642') return go('n42', 'N42: punto más alto y más bajo de la órbita que quedará, en millas. PRO.', 'P', { slow: true });
    if (vn === '0611') return q.n11 ? go('n11b', 'Hora de CSI correcta: PRO.', 'P') : go('n11', 'N11, hora del primer encendido. V25 ENTR y la que ha dictado Houston.', 'V25E' + hms(s.csi), { do: 'n11' });
    if (vn === '0637' && s.stage === 'csi') return q.n37 ? go('n37b', 'Hora de TPI correcta: PRO.', 'P') : go('n37', 'N37, hora de la subida final. V25 ENTR y la que ha dictado Houston.', 'V25E' + hms(s.tpi), { do: 'n37' });
    if (vn === '0655' && !q.n55 && s.stage === 'csi') return go('n55', 'N55: en el primer cruce, y el Columbia a 26,60 grados sobre el horizonte. V25 ENTR.', 'V25E+00001E+02660E+00000E', { do: 'n55' });
    if (vn === '1645') return q.final ? go('n45b', 'N45: tiempo que falta. PRO.', 'P') : go('n45', 'N45: medidas del radar y tiempo que falta. PRO: solución definitiva.', 'P', { do: 'final', slow: true });
    const say = { '0613': 'N13: hora de CDH, calculada por el ordenador. PRO.', '0637': 'N37: hora de TPI. PRO.', '0655': 'N55: el Columbia a 26,60 grados sobre el horizonte y 130 de viaje hasta alcanzarlo. PRO.', '0675': 'N75: millas que volaréis por debajo del Columbia y minutos entre encendidos. PRO.', '0681': 'N81: el impulso, en pies por segundo. PRO.', '0682': 'N82: impulso de CDH previsto. PRO.', '0658': 'N58: altura mínima e impulsos de la subida. PRO.', '0659': 'N59: impulso en la línea de visión. PRO.' }[vn];
    return say ? go(vn + (q.final || ''), say, 'P', { slow: true, do: vn === '0681' ? 'n81' : undefined }) : go('ok' + vn, 'El ordenador espera confirmación. PRO.', 'P');
  }

  burn(d, vn, f, go, now) {
    const { lm } = this, s = this.s, q = s.step, vg = this.vg();
    if (q.fire) { if (f && vn === '1685' && !s.null) return go('cut', 'N85 a cero. PRO.', 'P', { do: 'after' }); return go('firing', 'El comandante empuja la palanca de traslación hasta poner a cero los tres números.', null); }
    if (f && d.verbRaw === '37') return go('00', '00 ENTR.', '00E');
    if (f && vn === '1685' && q.tig0 && now >= q.tig0 - 0.5) return go('burn', '¡Encendido! Palanca de traslación hasta que N85 marque cero.', null, { do: 'burn', fast: true });
    const left = (q.tig0 || s.tig) - now;
    return go('count', `P41: N85 da el impulso que falta en cada eje. ${left > 0 ? `Encendido dentro de ${Math.floor(left / 60)} min ${Math.floor(left % 60)} s.` : ''}`, null);
  }
  brake(d, vn, f, go) {
    const { lm } = this, s = this.s, q = s.step, R = this.range();
    if (!q.eta) { let a = { r: lm.r, v: lm.v }, b = { r: lm.csm.r, v: lm.csm.v }, t = 0, D = R.d; for (; t < 3000; t += 5) { a = coast(a, 5); b = coast(b, 5); const e = len(sub(a.r, b.r)); if (e < 4500 || e > D) break; D = e; } q.eta = lm.t + t; }
    if (lm.t < q.eta - 60 && !s.fly) return d.prog !== '00' ? f && d.verbRaw === '37' ? go('00', '00 ENTR.', '00E') : go('p00', 'V37 E 00 E: a esperar la fase final.', 'V37E00E', { do: 'p00' }) : go('coast', 'Rumbo de encuentro. Falta el frenado.', null, { do: 'leap', T: q.eta - lm.t - 20 });
    if (d.prog !== '47' && !s.fly) return f && d.verbRaw === '37' ? go('47b', '47 ENTR.', '47E') : go('p47', 'V37 E 47 E: P47 cuenta los impulsos que se dan a mano.', 'V37E47E');
    if (!s.fly) return go('fly', 'Radar en AUTO TRACK y frenado a mano: 9 metros por segundo a los 900 metros, 6 a los 450, 3 a los 180.', null, { do: 'brake' });
    return go('braking', `Columbia a ${R.d > 1500 ? (R.d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(R.d) + ' metros'}, acercándose a ${Math.max(0, -R.v).toFixed(1).replace('.', ',')} m/s.`, null);
  }

  perform(a) {
    const { lm } = this, s = this.s, q = s.step;
    const D = { rr: () => { lm.rr.on = true; lm.rr.auto = false; s.rrT = lm.t; }, p00: () => { q.p00 = lm.t; }, v80: () => { s.v80 = 1; }, p20: () => { q.p20 = lm.t; q.turn = 0; }, turning: () => { q.turn = lm.t; q.settle = lm.t + 10; }, turned: () => { q.turn = 0; q.turned = lm.t; }, leap: () => { lm.leap = a.T; lm.leap0 = a.T; q.idle = 0; q.turn = 0; },
      v48: () => { q.dap = 1; q.dapT = lm.t; }, n46: () => { q.dap = 2; }, n47: () => { q.dap = 3; }, dapok: () => { q.dap = 0; },
      n33: () => { q.n33 = 1; }, n81l: () => { q.n81 = 1; },
      plan: () => { const p = plan({ r: lm.r, v: lm.v }, { r: lm.csm.r, v: lm.csm.v }, this.now); if (p) { Object.assign(s, p); this.stage('csi', p.csi); return; } const h = phasing({ r: lm.r, v: lm.v }, { r: lm.csm.r, v: lm.csm.v }, this.now); if (h) { s.pdv = h.dv; s.csi = h.csi; this.stage('phase', h.t); } else { lm.leap = lm.leap0 = 1800; q.idle = 0; } },
      replan: () => { q.re = lm.t; const p = (s.tries = (s.tries || 0) + 1) < 4 && plan({ r: lm.r, v: lm.v }, { r: lm.csm.r, v: lm.csm.v }, this.now, Math.max(600, s.csi - this.now), s.tries); if (p) Object.assign(s, p); else { s.tries = 0; this.stage('search', 0); s.step.re = lm.t; } q.n11 = q.n37 = q.n55 = q.final = 0; },
      n11: () => { q.n11 = 1; }, n37: () => { q.n37 = 1; }, n55: () => { q.n55 = 1; }, final: () => { q.final = 1; }, n81: () => { s.dv = this.dsky81(); },
      bad: () => { q.bad = (q.bad || 0) + 1; }, again: () => { q.bad = 0; q.p00 = lm.t; q.idle = q.final = q.n11 = q.n37 = q.n55 = q.n33 = q.n81 = 0; q.f = lm.t; }, p41: () => { q.tig0 = this.tig(); q.turn = 0; }, burn: () => { q.fire = lm.t; lm.gain = [0, 0, 0]; s.null = { t: lm.t, v: len(this.vg()), goal: this.vg(), quiet: lm.t, pass: 0 }; }, after: () => { s.burns.push({ stage: s.stage, t: this.now, dv: s.last }); const n = AFTER[s.stage], y = this.crew.sym, e = lm.agc.erasable, T = (k) => dp(e, y[k]) * 2 ** 28 / 100;
        if (s.stage === 'phase') { const p = plan({ r: lm.r, v: lm.v }, { r: lm.csm.r, v: lm.csm.v }, this.now, Math.max(700, s.csi - this.now)); if (p) { Object.assign(s, p); this.stage('csi', p.csi); } else this.stage('search', 0); } else if (n === 'cdh') this.stage(n, s.cdh = T('TCDH')); else if (n === 'tpi') this.stage(n, s.tpi = T('TTPI') || s.tpi); else if (n === 'mc1') { s.meet = this.now + 2600; this.stage(n, this.now + 900); } else if (n === 'mc2') this.stage(n, this.now + 900); else this.stage(n, 0); },
      brake: () => { s.fly = 1; lm.rr.on = lm.rr.auto = true; lm.setMode('hold'); } }[a.do]; if (D) D();
  }
  dsky81() { const d = this.crew.dsky.read(), n = (x) => +x.replace(/ /g, '') / 10 * FT; return [n(d.r1), n(d.r2), n(d.r3)]; }
  tig() { return dp(this.lm.agc.erasable, this.crew.sym.TIG) * 2 ** 28 / 100; }
  stage(n, tig) { const s = this.s; s.stage = n; s.tig = tig; s.step = { idle: 0 }; s.null = null; }

  /** Las manos del comandante en la palanca de traslación y, al final, también en la de giro. */
  fly(dt) {
    const { lm } = this, s = lm.rdv; if (!s || lm.leap) return; this.k = (this.k || 0) + dt; if (this.k < 0.1) return; this.k = 0;
    if (lm.t < (lm.hand || 0) && s.stage !== 'brake') return;
    if (s.null) {
      // El DSKY renueva N85 cada dos segundos: entre lectura y lectura, el comandante cuenta los segundos de empuje
      const N = s.null, left = sub(N.goal, lm.gain), o = left.map((x, i) => (abs(x) > (lm.thc[i] ? 0.04 : 0.1) && (!lm.thc[i] || Math.sign(x) === lm.thc[i]) ? Math.sign(x) : 0));
      if (o.some(Boolean)) { N.quiet = lm.t; if (o.some((x, i) => x !== lm.thc[i])) lm.push(...o); } else { if (lm.thc.some(Boolean)) lm.push(0, 0, 0); if (lm.t > N.quiet + 6) { if (N.pass++ < 2 && len(this.vg()) > 0.12) { N.goal = this.vg(); lm.gain = [0, 0, 0]; N.quiet = lm.t; } else { s.used += N.v; s.last = N.v; s.null = null; lm.gain = null; } } }
      return;
    }
    if (!s.fly || s.stage !== 'brake') return; const R = this.range(), l = R.los, rel = mv(lm.body, sub(lm.csm.v, lm.v)), lim = (x, m) => Math.max(-m, Math.min(m, x));
    if (R.d < 50 && abs(R.v) < 0.25) { lm.push(0, 0, 0); lm.setRHC(0, 0, 0); s.fly = 0; s.end = this.now; s.stage = 'done'; return; }
    if (lm.t < (lm.hand || 0)) { s.used += (abs(lm.thc[0]) + abs(lm.thc[1]) + abs(lm.thc[2])) * 0.33 * 0.2; return; }
    const n = Math.hypot(l[0], l[1]) || 1, ang = Math.acos(Math.max(-1, Math.min(1, l[2]))) * 1.6, a0 = -l[1] / n * ang, a1 = l[0] / n * ang; lm.setRHC(lim(a1 - lm.w[1] * 4, 0.6), lim(a0 - lm.w[0] * 4, 0.6), lim(-lm.w[2] * 4, 0.6));
    if (l[2] < 0.94) { lm.push(0, 0, 0); return; }
    // De lado: anular la deriva de la línea de visión. De frente: la velocidad de la cartilla
    const want = R.d < 45 ? 0 : gate(R.d), side = (i) => { const drift = rel[i] - l[i] * R.v, off = lm.thc[i]; return abs(drift) > (off ? 0.06 : 0.25 + R.d / 9000) ? Math.sign(drift) : 0; }, over = -R.v - want, z = over > (lm.thc[2] < 0 ? 0.03 : 0.25) ? -1 : over < (lm.thc[2] > 0 ? -0.03 : R.d < 45 ? -0.15 : -want * 0.35) ? 1 : 0, o = [side(0), side(1), z];
    if (o.some((x, i) => x !== lm.thc[i])) lm.push(...o); s.used += (abs(o[0]) + abs(o[1]) + abs(o[2])) * 0.33 * 0.2;
  }
}
