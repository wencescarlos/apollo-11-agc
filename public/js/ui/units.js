import { TYPES, CHANGED } from './noun-types.js';
import { unitOf } from '../sim/ags.js';
/*
 * Pies y metros en las pantallas de los ordenadores. El programa original trabaja por dentro en metros, pero enseña y pide pies, millas y libras.
 * Aquí se convierte solo lo que se ve y lo que se teclea: al ordenador le llegan siempre las cifras originales.
 */
// clase: [lo que vale una unidad del registro en metros, kilos o m/s; lo mismo en modo métrico; decimales, unidad original y factor para escribirla; decimales y unidad métrica]
const K = {
  V2: { f: 0.3048, m: 1, o: [1, 0, 'pies/s'], n: [1, 0, 'm/s'] }, V3: { f: 0.03048, m: 0.1, o: [0.1, 1, 'pies/s'], n: [1, 1, 'm/s'] },
  D1: { f: 185.2, m: 100, o: [0.1, 1, 'millas n.'], n: [0.001, 1, 'km'] }, D2: { f: 18.52, m: 10, o: [0.01, 2, 'millas n.'], n: [0.001, 2, 'km'] },
  H: { f: 0.3048, m: 1, o: [1, 0, 'pies'], n: [1, 0, 'm'] }, W: { f: 0.45359237, m: 1, o: [1, 0, 'libras'], n: [1, 0, 'kg'] },
  // las del AGS
  a100: { f: 30.48, m: 10, o: [100, 0, 'pies'], n: [1, 0, 'm'] }, a01: { f: 0.03048, m: 0.1, o: [0.1, 1, 'pies/s'], n: [1, 1, 'm/s'] }, amn: { f: 185.2, m: 100, o: [0.1, 1, 'millas n.'], n: [0.001, 1, 'km'] },
};
export const convertible = (t) => t in K;
const FULL = /^([+-])(\d{5})$/, five = (n) => String(n).padStart(5, '0');
/** Registro original -> [cifras en metros, valor, por cuánto se ha multiplicado la última cifra si no cabía]. */
export function toMetric(reg, t) {
  const r = FULL.exec(reg), k = K[t]; if (!r || !k) return null; const v = +r[2] * k.f; let w = k.m, n = Math.round(v / w); while (n > 99999) { w *= 10; n = Math.round(v / w); } return { text: r[1] + five(n), value: (r[1] === '-' ? -1 : 1) * v, step: w };
}
/** Lo tecleado en metros -> cifras que espera el ordenador, o null si no caben. */
export function fromMetric(sign, digits, t) { const k = K[t], n = Math.round(+digits * k.m / k.f); return n > 99999 ? null : sign + five(n); }
/** Clases de los tres registros de un nombre en un programa. */
export function typesOf(rom, noun) { const r = rom.replace('nby71', ''), c = CHANGED[r]?.[noun], x = c ?? TYPES[/^l/.test(r) ? 'L' : 'C'][noun]; return x ? x.split(' ') : []; }
const num = (v, d) => (Math.abs(v) < 0.5 / 10 ** d ? 0 : v).toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
/** Un registro con su unidad. feet: en las originales. */
export function say(reg, t, feet) {
  const r = FULL.exec(reg); if (!r) return null; const s = r[1] === '-' ? -1 : 1, n = +r[2];
  if (t === 'A') return num(s * n / 100, 2) + '°'; if (t === 'G') return num(s * n / 100, 2) + ' g'; if (t === 'M') return null; const k = K[t]; if (!k) return null;
  if (feet) return `${num(s * n * k.o[0], k.o[1])} ${k.o[2]}`; const v = s * n * k.f; return t === 'H' && Math.abs(v) >= 1e5 ? num(v / 1000, 1) + ' km' : `${num(v * k.n[0], k.n[1])} ${k.n[2]}`;
}
const minsec = (reg) => { const m = /^([+-])(\d\d)[ \d](\d\d)$/.exec(reg); return m ? `${m[1] === '-' ? '−' : ''}${+m[2]}:${m[3]}` : null; };
const XYZ = ['Eje X', 'Eje Y', 'Eje Z'], TW = 'Hasta encender o apagar', HV = ['Distancia', 'Se acerca a', 'Ángulo'];
const NAMES = {
  L: { 40: [TW, 'Falta por ganar', 'Ganada'], 42: ['Punto alto', 'Punto bajo', 'Impulso'], 43: ['Latitud', 'Longitud', 'Altitud'], 44: ['Punto alto', 'Punto bajo', 'Caída libre'], 47: ['Módulo lunar', 'Nave de mando'], 49: ['Corrige posición', 'Corrige velocidad'], 54: HV, 58: ['Punto bajo', 'Impulso TPI', 'Impulso TPF'],
    60: ['Horizontal', 'Vertical', 'Altitud'], 61: ['Frenado', 'Desde el encendido', 'Desvío lateral'], 62: ['Velocidad', 'Encendido', 'Ganada'], 63: ['Velocidad', 'Vertical', 'Altitud'], 64: ['', 'Vertical', 'Altitud'], 66: ['Radar'], 67: ['Radar X', 'Radar Y', 'Radar Z'], 68: ['Al lugar', 'Frenado', 'Radar menos cálculo'],
    69: ['Lugar, adelante', 'Lugar, al lado', 'Lugar, altura'], 75: ['Diferencia de altura'], 76: ['Horizontal', 'Vertical', 'Desvío lateral'], 77: ['Hasta apagar', 'De lado'], 78: ['Distancia del radar', 'Velocidad del radar'], 89: ['', '', 'Altitud'], 90: ['Desvío', 'Velocidad', 'Ángulo'], 91: ['Altitud', 'Velocidad', 'Trayectoria'], 92: ['', 'Vertical', 'Altitud'], 99: ['Error de posición', 'Error de velocidad'] },
  C: { 40: [TW, 'Falta por ganar', 'Ganada'], 42: ['Punto alto', 'Punto bajo', 'Impulso'], 43: ['Latitud', 'Longitud', 'Altitud'], 44: ['Punto alto', 'Punto bajo', 'Caída libre'], 47: ['Nave de mando', 'Módulo lunar'], 49: ['Corrige posición', 'Corrige velocidad'], 50: ['Error del amerizaje', 'Punto bajo', 'Caída libre'], 53: HV, 54: HV, 56: ['Ángulo de entrada', 'Impulso'], 58: ['Punto bajo', 'Impulso TPI', 'Impulso TPF'],
    60: ['', 'Velocidad prevista', 'Ángulo'], 62: ['Velocidad', 'Vertical', 'Altitud'], 63: ['Al amerizaje', 'Velocidad', 'Hasta 0,05 g'], 64: ['Frenado', 'Velocidad', 'Al amerizaje'], 66: ['Alabeo', 'Desvío lateral', 'Desvío de alcance'], 67: ['Al blanco', 'Latitud', 'Longitud'], 68: ['Alabeo', 'Velocidad', 'Vertical'], 69: ['Alabeo', 'Frenado', 'Velocidad'],
    73: ['Altitud', 'Velocidad', 'Trayectoria'], 74: ['Alabeo', 'Velocidad', 'Frenado'], 75: ['Diferencia de altura'], 80: [TW, 'Falta por ganar', 'Ganada'], 89: ['', '', 'Altitud'], 90: ['Desvío', 'Velocidad', 'Ángulo'], 95: [TW, 'Falta por ganar', 'Velocidad'], 99: ['Error de posición', 'Error de velocidad'] },
};
/** El contenido de las ventanillas del DSKY, en palabras. Vacío si no hay nada con medida. */
export function readout(rom, d, feet) {
  const T = typesOf(rom, d.nounRaw), r = rom.replace('nby71', ''); if (!T.length) return ''; let N = NAMES[/^l/.test(r) ? 'L' : 'C'][d.nounRaw] || (T.every((t) => /^V/.test(t)) ? XYZ : []);
  if (CHANGED[r]?.[d.nounRaw] !== undefined && !['60', '69', '78', '92', '95'].includes(d.nounRaw)) N = [];
  return T.map((t, i) => { const reg = d['r' + (i + 1)], v = t === 'M' ? minsec(reg) : say(reg, t, feet); return v ? `${N[i] || 'R' + (i + 1)} ${v}` : ''; }).filter(Boolean).join('. ');
}
/** Clase de una dirección del AGS. */
export const agsType = (addr) => { const u = unitOf(parseInt(addr, 8)); return u[0] === 'ft' ? 'a100' : u[0] === 'fps' ? 'a01' : u[0] === 'nmi' ? 'amn' : ''; };

/** Teclado en metros: guarda lo que se teclea en un registro y, con ENTR, devuelve las cifras originales. */
export class Metric {
  constructor() { this.b = null; }
  clear() { this.b = null; }
  /** d: lo que marca el DSKY. Devuelve null si la tecla es para el ordenador; si no, { send, error }. */
  key(k, d, rom) {
    const i = d.flashing ? ['21', '22', '23'].indexOf(d.verbRaw) : -1, t = i < 0 ? '' : typesOf(rom, d.nounRaw)[i]; if (this.b?.sent) return this.b.i === i ? {} : (this.b = null, this.key(k, d, rom));
    if (!convertible(t)) { this.b = null; return null; }
    if (k === '+' || k === '-') { this.b = { i, t, sign: k, s: '' }; return {}; } const b = this.b; if (!b) return null; if (b.i !== i) { this.b = null; return null; }
    if (/^\d$/.test(k)) { if (b.s.length < 5) b.s += k; return {}; } if (k === 'C') { this.b = null; return {}; } if (k !== 'E') { this.b = null; return null; }
    if (b.s.length < 5) return { error: 'Faltan cifras: son cinco, como en el DSKY.' }; const o = fromMetric(b.sign, b.s, t); if (!o) { b.s = ''; return { error: 'Ese valor no cabe en el ordenador.' }; } b.sent = true; return { send: o + 'E', value: o, type: t };
  }
  /** Las ventanillas en metros. busy: todavía se están tecleando las cifras convertidas. */
  show(d, rom, busy) {
    const T = typesOf(rom, d.nounRaw), o = { ...d, met: [false, false, false] }; if (this.b?.sent && !busy) this.b = null;
    T.forEach((t, i) => { const m = toMetric(d['r' + (i + 1)], t); if (m) { o['r' + (i + 1)] = m.text; o.met[i] = true; } }); const b = this.b; if (b) { o['r' + (b.i + 1)] = b.sign + b.s.padEnd(5, ' '); o.met[b.i] = true; } return o;
  }
}
