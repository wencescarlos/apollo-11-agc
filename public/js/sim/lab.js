/*
 * El laboratorio: cambia datos y código del software original antes de volar.
 * Los números se escriben en la memoria como los guardaba el AGC (complemento a uno, fracción con escala); después corre el programa de siempre.
 */
const G = 16384;
const one = (n) => (n < 0 ? 0o77777 & ~-n : n), signed = (w) => (w & 0o40000 ? -(0o37777 & ~w) : w);
/** Valor real -> palabras de 15 bits. prec: 1 o 2 palabras. scale: lo que vale la fracción 1. */
export function encode(v, scale, prec) {
  const max = prec === 2 ? G * G - 1 : G - 1, n = Math.max(-max, Math.min(max, Math.round((v / scale) * (max + 1)))); if (prec !== 2) return [one(n)];
  const s = n < 0 ? -1 : 1, a = Math.abs(n); return [one(s * Math.floor(a / G)), one(s * (a % G))].map((w, i) => (s < 0 && w === 0 ? 0o77777 : w));
}
export const decode = (w, scale) => (w.length === 2 ? signed(w[0]) / G + signed(w[1]) / G / G : signed(w[0]) / G) * scale;
const P = (sys, sym, name, unit, scale, prec, o = {}) => ({ id: `${sys}.${sym}${o.off ? '+' + o.off : ''}`, sys, sym, name, unit, scale, prec, off: 0, k: 1, ...o });
/*
 * Parámetros con nombre. scale convierte la fracción en la unidad que se enseña; F: está en la memoria fija (cuerda).
 * Longitudes en metros, velocidades en m/s, tiempos en segundos: el AGC usa metros y centisegundos.
 */
export const PARAMS = [
  P('LM', 'TENDBRAK', 'Cuándo empieza P64', 's', 1310.72, 1, { min: 20, max: 200, step: 1, g: 'Bajada a la Luna', what: 'P63 acaba cuando a su objetivo le faltan estos segundos. Entonces la nave se endereza y se ve el suelo.' }),
  P('LM', 'TENDAPPR', 'Cuándo acaba P64', 's', 1310.72, 1, { min: 4, max: 60, step: 1, g: 'Bajada a la Luna', what: 'Segundos que le faltan al objetivo de P64 cuando entra P65, la bajada vertical automática.' }),
  P('LM', 'ZOOMTIME', 'Segundos a poco gas', 's', 163.84, 1, { min: 5, max: 150, step: 1, g: 'Bajada a la Luna', what: 'El motor de descenso arranca al 10 % para que el ordenador centre su empuje. Pasado este tiempo, pleno gas.' }),
  P('LM', 'RAPFG', 'Altura a la que apunta P64', 'm', 2 ** 24, 2, { alt: ['RAPFGX'], min: 10, max: 600, step: 1, g: 'Bajada a la Luna', what: 'Altura sobre el lugar de alunizaje donde P64 quiere dejar la nave. El resto lo baja P65 o el piloto.' }),
  P('LM', 'RBRFG', 'Altura a la que apunta P63', 'm', 2 ** 24, 2, { alt: ['RBRFGX'], min: -3000, max: 3000, step: 10, g: 'Bajada a la Luna', what: 'La frenada apunta a un lugar imaginario a esta altura. P64 entra antes de llegar.' }),
  P('LM', 'V2FG', 'Velocidad vertical de P65', 'm/s', 2 ** 10 * 100, 2, { min: -8, max: -0.2, step: 0.1, g: 'Bajada a la Luna', what: 'La bajada automática final. Negativa, hacia abajo.' }),
  P('LM', 'RODSCALE', 'Cada toque de «Bajar más»', 'm/s', 0.78125, 1, { min: 0.05, max: 0.75, step: 0.05, g: 'Bajada a la Luna', what: 'Lo que cambia la velocidad de caída en P66 con cada toque del interruptor ROD. El original es un pie por segundo.' }),
  P('LM', 'LRHMAX', 'Altura máxima del radar', 'm', G, 1, { min: 500, max: 16000, step: 100, g: 'Radar de aterrizaje', what: 'Por encima de esta altura el ordenador no usa la altura del radar. Por debajo, le hace más caso cuanto más bajo está.' }),
  P('LM', 'LRWH', 'Confianza en el radar', '', 1, 1, { min: 0, max: 0.95, step: 0.01, g: 'Radar de aterrizaje', what: 'Qué parte de la diferencia entre el radar y su propia cuenta corrige en cada medida, a ras de suelo. 0,35 es el 35 %.' }),
  P('LM', 'DELQFIX', 'Diferencia que acepta', 'm', 2 ** 24, 2, { min: 0, max: 3000, step: 1, g: 'Radar de aterrizaje', what: 'Desde P64, si el radar y la cuenta difieren en más de esto y un octavo de la altura, descarta la medida.' }),
  P('LM', 'ABTCOF', 'Velocidad de aborto, término fijo', 'm/s', 12800, 2, { off: 6, min: 1300, max: 1900, step: 1, g: 'Aborto', what: 'P70 calcula la velocidad de su órbita con una fórmula que depende de cuándo abortas. Este es su término principal.' }),
  P('LM', 'VMIN', 'Velocidad mínima de aborto', 'm/s', 12800, 2, { min: 1300, max: 1900, step: 1, g: 'Aborto', what: 'Si la fórmula da menos que esto, P70 y P71 usan este valor.' }),
  P('LM', 'ABTRDOT', 'Subida al llegar a la órbita', 'm/s', 12800, 2, { min: -30, max: 60, step: 0.5, g: 'Aborto', what: 'Velocidad vertical que buscan P70 y P71 en el momento de apagar el motor.' }),
  P('LM', 'ELEACH', 'Un toque adelante o atrás en P64', '°', 180 / Math.PI, 1, { F: 1, min: 0, max: 5, step: 0.1, g: 'Grabado en la memoria fija', what: 'Cuánto se mueve el lugar de alunizaje, visto desde la ventanilla, con cada toque de palanca.' }),
  P('LM', 'AZEACH', 'Un toque a los lados en P64', '°', 180 / Math.PI, 1, { F: 1, min: 0, max: 8, step: 0.1, g: 'Grabado en la memoria fija', what: 'Lo mismo, hacia los lados.' }),
  P('CM', 'LAD', 'Planeo que espera de la cápsula', '', 1, 2, { min: 0.02, max: 0.6, step: 0.01, g: 'Reentrada', what: 'Relación entre sustentación y resistencia. La cápsula cae, pero también planea un poco, y el ordenador cuenta con ello para llegar al blanco.' }),
  P('CM', 'VQUIT', 'Velocidad a la que deja de guiar', 'm/s', 15707.07, 2, { F: 1, min: 100, max: 9000, step: 10, g: 'Reentrada', what: 'Por debajo de esta velocidad P67 ya no corrige el rumbo. Está en la memoria fija.' }),
  P('SV', 'V_T', 'Velocidad de la órbita terrestre', 'm/s', 0, 0, { min: 7000, max: 8800, step: 1, g: 'Ordenador del Saturn V', what: 'El LVDC apaga la tercera etapa al llegar a esta velocidad.' }),
  P('SV', 'R_T', 'Altura de la órbita terrestre', 'km', 0, 0, { min: 120, max: 500, step: 1, g: 'Ordenador del Saturn V', what: 'Altura a la que el LVDC quiere entrar en órbita, contada desde el radio de la Tierra en Cabo Kennedy.' }),
];
export const param = (id) => PARAMS.find((p) => p.id === id);
/** LM o CM, según el programa. */
export const sysOf = (rom) => (/^(lum|lm)/.test(rom) ? 'LM' : 'CM');

/** Dirección lineal de un símbolo: borrable por debajo de 2048, fija por encima (como en map.json). */
export const where = (p, sym, labels) => { for (const n of [p.sym, ...(p.alt || [])]) { const a = p.F ? labels.find((l) => l[1] === n)?.[0] : sym[n]; if (a !== undefined) return a + p.off; } return null; };
const R_PAD = 6373338, LV = { V_T: [(v) => v, (v) => v], R_T: [(v) => v * 1000 + R_PAD, (v) => (v - R_PAD) / 1000] };
/** Dirección de la memoria fija tal como la escribe una instrucción (12 bits). */
export const s12 = (p) => { const b = p >> 10, o = p & 1023; return b === 2 ? 0o4000 + o : b === 3 ? 0o6000 + o : 0o2000 + o; };
/** Cambios de código con nombre: buscan la instrucción en la cuerda de cada versión. */
export const PATCHES = {
  /** Las alarmas 1201 y 1202 dejan de rearrancar (BAILOUT) y pasan a abandonar el programa (POODOO). */
  poodoo: { sys: 'LM', name: 'Cambiar BAILOUT1 por POODOO1 en el Executive', find(fixed, at) {
    const from = at('BAILOUT1'), to = at('POODOO1'), o = []; if (from === undefined || to === undefined) return o;
    for (let a = 0; a < fixed.length - 1; a++) if (fixed[a] === s12(from) && (fixed[a + 1] === 0o1201 || fixed[a + 1] === 0o1202)) o.push([a, s12(to)]);
    return o;
  } },
};
/** Escribe los cambios en una nave recién cargada. edits: { params: {id: valor}, words: [{ sys, rom, a, w, F }], patches: [] }. Devuelve cuántas palabras ha tocado. */
export function apply(craft, rom, edits, sym, labels, fixedOnly) {
  let n = 0; const agc = craft.agc, sys = sysOf(rom), put = (a, w, F) => { if (F) agc.fixed[a] = w; else if (fixedOnly) return; else agc.erasable[a] = w; n++; };
  for (const [id, v] of Object.entries(edits.params || {})) {
    const p = param(id); if (!p) continue;
    if (p.sys === 'SV') { if (!fixedOnly && craft.lv?.lvdc && craft.phase === 'launch') { craft.lv.lvdc[p.sym] = LV[p.sym][0](v); n++; } continue; }
    if (p.sys !== sys) continue; const a = where(p, sym, labels); if (a !== null) encode(v, p.scale, p.prec).forEach((w, i) => put(a + i, w, p.F));
  }
  const map = new Map(labels.map(([a, l]) => [l, a]));
  for (const k of edits.patches || []) if (PATCHES[k]?.sys === sys) for (const [a, w] of PATCHES[k].find(agc.fixed, (l) => map.get(l))) put(a, w, 1);
  for (const e of edits.words || []) if (e.rom === rom) put(e.a, e.w & 0o77777, e.F);
  return n;
}
export const read = (mem, p, sym, labels) => { const a = where(p, sym, labels); return a === null ? null : decode(Array.from({ length: p.prec }, (_, i) => (p.F ? mem.fixed : mem.erasable)[a + i]), p.scale); };
export const readLv = (state, p) => LV[p.sym][1](state[p.sym]);

// ---- Un ensamblador de una línea ---------------------------------------------------------------
const Z = { EXTEND: 6, INHINT: 4, RELINT: 3, RESUME: 0o50017, RETURN: 2, NOOP: 0, COM: 0o40000, DDOUBL: 0o20001, DOUBLE: 0o60000, OVSK: 0o54000, TCAA: 0o54005, ZL: 0o22007, ZQ: 0o22007, XLQ: 1, XXALQ: 0, SQUARE: 0o70000, DCOM: 0o40001 };
// [código, tipo]: 12 = operando de 12 bits, 10 = solo memoria borrable, f = solo memoria fija, d = dirección más uno
const OPS = { TC: [0, 12], TCR: [0, 12], CCS: [0o10000, 10], TCF: [0o10000, 'f'], DAS: [0o20000, 10, 1], LXCH: [0o22000, 10], INCR: [0o24000, 10], ADS: [0o26000, 10], CA: [0o30000, 12], CAF: [0o30000, 'f'], CAE: [0o30000, 10], CS: [0o40000, 12], INDEX: [0o50000, 10], NDX: [0o50000, 10], DXCH: [0o52000, 10, 1], TS: [0o54000, 10], XCH: [0o56000, 10], AD: [0o60000, 12], MASK: [0o70000, 12], MSK: [0o70000, 12],
  DV: [0o10000, 10], BZF: [0o10000, 'f'], MSU: [0o20000, 10], QXCH: [0o22000, 10], AUG: [0o24000, 10], DIM: [0o26000, 10], DCA: [0o30000, 12, 1], DCS: [0o40000, 12, 1], SU: [0o60000, 10], BZMF: [0o60000, 'f'], MP: [0o70000, 12] };
/** Traduce una línea a una palabra. at: dirección donde se va a escribir (null si es borrable). Lanza un Error con el motivo. */
export function assemble(line, at, sym, labels) {
  const t = line.trim().toUpperCase().split(/\s+/), op = t[0], arg = t.slice(1).join(' '), bad = (m) => { throw new Error(m); };
  if (/^[0-7]{5}$/.test(op) && !arg) return parseInt(op, 8);
  if (op === 'OCT' || op === 'OCTAL') { if (!/^-?[0-7]{1,5}$/.test(arg)) bad('OCT necesita hasta cinco cifras del 0 al 7.'); const v = parseInt(arg.replace('-', ''), 8); return (arg[0] === '-' ? ~v : v) & 0o77777; }
  if (op === 'DEC') { const m = /^([+-]?\d*\.?\d+|[+-]?\d+\.?)(?:\s*E\s*([+-]?\d+))?(?:\s*B\s*([+-]?\d+))?$/.exec(arg); if (!m) bad('DEC necesita un número, como DEC 24 o DEC .00873.'); if (/^-0*\.?0*$/.test(m[1])) return 0o77777; let v = +m[1] * 10 ** (+m[2] || 0) * 2 ** (+m[3] || 0); if (/\./.test(m[1]) || m[3]) v *= G; v = Math.round(v); if (Math.abs(v) > 16383) bad('El número no cabe en una palabra: el máximo es 16.383, o una fracción menor que 1.'); return one(v); }
  if (op in Z && !arg) { if (op === 'NOOP') return at === null || at === undefined ? bad('NOOP solo vale en la memoria fija.') : 0o10000 + s12(at) + 1; return Z[op]; }
  const o = OPS[op]; if (!o) bad(`No conozco «${op}». Escribe una instrucción, OCT o DEC.`); if (!arg) bad(`${op} necesita una dirección.`);
  const known = (n) => n in sym || labels.find((l) => l[1] === n), m = known(arg) ? [arg, arg] : /^(\S+?)(?:\s*([+-])\s*(\d+)D?)?$/.exec(arg.replace(/\s+([+-])\s*/, ' $1')) || bad('No entiendo la dirección.'), plus = m[3] ? (m[2] === '-' ? -1 : 1) * +m[3] : 0; let a, fixed;
  const f = labels.find((l) => l[1] === m[1])?.[0], e = sym[m[1]], reg = { A: 0, L: 1, Q: 2, EB: 3, FB: 4, Z: 5, BB: 6 }[m[1]];
  if (f !== undefined) { const p = f + plus, b = p >> 10; if (b !== 2 && b !== 3 && (at == null || b !== at >> 10)) bad(`${m[1]} está en el banco ${b.toString(8)} y desde aquí no se llega. Usa una etiqueta de este banco o de los bancos 2 y 3.`); a = s12(p); fixed = true; }
  else if (reg !== undefined || e !== undefined) { const p = (reg ?? e) + plus; a = p < 768 ? p : 0o1400 + (p & 255); }
  else if (/^[0-7]{1,4}$/.test(m[1])) { a = parseInt(m[1], 8) + plus; fixed = a >= 1024; } else bad(`No encuentro «${m[1]}» en este programa.`);
  if (o[1] === 'f' && !fixed) bad(`${op} solo salta o lee en la memoria fija.`); if (o[1] === 10 && fixed) bad(`${op} solo trabaja con la memoria borrable.`);
  return o[0] + a + (o[2] || 0);
}

// ---- Experimentos preparados -------------------------------------------------------------------
/** edits se suma a lo que haya; go: misión donde probarlo; see: lo que ocurre, comprobado con la tripulación automática. */
export const EXPERIMENTS = [
  { id: 'poodoo', title: 'La alarma 1202, sin rearranque', go: 'alarm', edits: { patches: ['poodoo'] },
    text: 'El Executive del Apolo 11 respondía a la 1202 con BAILOUT: borrar lo prescindible y seguir. Aquí se cambia por POODOO, la respuesta de los errores graves: abandonar el programa.', see: 'A los siete minutos salta la 1202 y el guiado se apaga en plena frenada. La nave cae y hay que abortar demasiado bajo y demasiado lento.' },
  { id: 'gas', title: 'Un minuto a poco gas', go: 'pdi', edits: { params: { 'LM.ZOOMTIME': 60 } }, text: 'El motor arranca al 10 % durante 26 segundos. Con 60, la nave recorre mucho más antes de frenar en serio.', see: 'P64 entra dos minutos antes, todavía muy rápido, y el ordenador nunca recupera la diferencia. Se estrella a más de 190 m/s.' },
  { id: 'antes', title: 'Ver el suelo mucho antes', go: 'pdi', edits: { params: { 'LM.TENDBRAK': 120 } }, text: 'P64 pone la nave de pie para que los pilotos vean el lugar. ¿Y si lo hiciera un minuto antes?', see: 'La nave se endereza a 5.100 m en vez de a 2.300. Aluniza bien, pero gasta unos 120 kg más de combustible.' },
  { id: 'tarde', title: 'Ver el suelo demasiado tarde', go: 'pdi', edits: { params: { 'LM.TENDBRAK': 30 } }, text: 'Lo contrario: seguir frenando tumbado hasta el final.', see: 'P64 entra a 950 m y no le da tiempo a perder la velocidad que queda. Toca el suelo a 11 m/s y se rompe.' },
  { id: 'alto', title: 'P64 se planta a 300 metros', go: 'p64', edits: { params: { 'LM.RAPFG': 300 } }, text: 'P64 deja la nave a unos 30 metros del suelo. Con 300, el piloto automático baja el resto a un metro por segundo.', see: 'El combustible no alcanza: la tripulación aborta. Prueba a tomar el control con P66 y bajar más deprisa.' },
  { id: 'radar', title: 'El ordenador no se cree al radar', go: 'pdi', edits: { params: { 'LM.LRWH': 0 } }, text: 'La cuenta del ordenador arrastra un error de altura desde la órbita. El radar lo corrige, si se le da algún peso.', see: 'El ordenador cree que ha llegado abajo cuando está a más de 500 m de altura. Empieza la bajada final demasiado alto, el combustible no alcanza y la tripulación aborta.' },
  { id: 'palanca', title: 'Una palanca cuatro veces más sensible', go: 'p64', edits: { params: { 'LM.ELEACH': 2 } }, text: 'Cada toque de la palanca en P64 mueve el lugar de alunizaje medio grado. Aquí, dos.', see: 'Con las flechas de la pantalla, un solo toque desplaza el blanco cuatro veces más lejos que en 1969.' },
  { id: 'golpe', title: 'Bajar a cuatro metros por segundo', go: 'p64', edits: { params: { 'LM.V2FG': -4 } }, text: 'P65 baja los últimos metros a poco menos de un metro por segundo.', see: 'El tren aguanta 3 m/s. Si dejas que aterrice solo, toca a 3,6 y se daña.' },
  { id: 'aborto', title: 'Abortar a una órbita que no lo es', go: 'pdi', edits: { params: { 'LM.ABTCOF+6': 1500, 'LM.VMIN': 1550 } }, text: 'Las dos cifras dicen a P70 a qué velocidad hay que ir para no volver a caer. Aquí se quedan cortas.', see: 'Aborta tú, hacia el minuto cuatro, en Datos, ABORT. El programa cumple, apaga el motor tan tranquilo y la nave queda en una curva que choca con la Luna.' },
  { id: 'corto', title: 'Un Saturn que corta antes', go: 'launch', edits: { params: { 'SV.V_T': 7593 } }, text: 'Doscientos metros por segundo menos de los 7.793 que hacen falta.', see: 'El LVDC apaga la tercera etapa a su hora, convencido de haber acertado. El punto más bajo de la órbita queda 446 km bajo tierra.' },
  { id: 'largo', title: 'Un Saturn que corta después', go: 'launch', edits: { params: { 'SV.V_T': 8193 } }, text: 'Cuatrocientos metros por segundo de más.', see: 'La órbita, que debía ser casi redonda a 185 km, se estira hasta los 1.700.' },
  { id: 'plomo', title: 'Una cápsula que no planea', go: 'entry', edits: { params: { 'CM.LAD': 0.02 } }, text: 'El Columbia planeaba un poco: 27 metros adelante por cada 100 de resistencia. Aquí el ordenador cree que cae como una piedra.', see: 'Cae a unos 1.700 km del portaaviones y soporta casi 10 g, en vez de 7.' },
];
const KEY = 'lab', blank = () => ({ on: true, params: {}, words: [], patches: [] });
/** Lo que el usuario tiene cambiado. Se guarda en el dispositivo. */
export const LAB = { edits: blank(),
  load() { try { this.edits = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* sin almacenamiento */ } return this; },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.edits)); } catch { /* sin almacenamiento */ } },
  reset() { this.edits = blank(); this.save(); },
  get size() { const e = this.edits; return Object.keys(e.params).length + e.words.length + e.patches.length; },
  get active() { return this.edits.on && this.size > 0; },
  use(x) { this.edits = { ...blank(), ...JSON.parse(JSON.stringify(x.edits)) }; this.save(); },
};
