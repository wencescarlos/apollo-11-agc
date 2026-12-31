import { SCENARIOS } from '../sim/scenarios.js';
import { running } from '../sim/emp.js';
import { advice, blindNote } from '../sim/crisis.js';
import { Rover } from '../sim/rover.js';
/*
 * Entrenamiento, desafíos y paseos en coche. Cada lección es una lista de pasos: qué hacer y cómo saber que está hecho.
 * No tocan el ordenador ni la física: solo miran.
 */
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const flat = (c) => { const v = c.groundVelocity(), u = c.r.map((x) => x / Math.hypot(...c.r)), vv = v[0] * u[0] + v[1] * u[1] + v[2] * u[2]; return { vv, vh: Math.hypot(...v.map((x, i) => x - u[i] * vv)) }; };
const hold = (s, on, t, T) => { if (!on) { s.since = null; return false; } s.since ??= t; return t - s.since > T; };
/** Punto del suelo bajo la nave, en metros desde el lugar previsto: a la derecha del rumbo y hacia delante. */
export const spot = (c) => { const p = c.place(); return [p[0] - c.land[0], p[1] - c.land[1]]; };

export const LESSONS = {
  t1: { end: 'Ya sabes hablar con el ordenador: un verbo dice qué hacer y un nombre dice con qué dato.', steps: [
    ['Enciende todas las luces. Pulsa VERB 3 5 y ENTR.', (c, d) => d.verbRaw === '35' || d.verb === '88'],
    ['Eso es la prueba de lámparas. Espera a que termine: dura unos segundos.', (c, d, s) => hold(s, d.verb !== '88', c.t, 1.5)],
    ['Ahora pide la hora. VERB 1 6, NOUN 3 6 y ENTR: el verbo 16 vigila un dato y el nombre 36 es el reloj.', (c, d) => d.verbRaw === '16' && d.nounRaw === '36' && /\d/.test(d.r3)],
    ['Mira cómo avanza R3: son los segundos, con dos decimales. Pídelo quieto, con VERB 0 6, NOUN 3 6 y ENTR.', (c, d) => d.verbRaw === '06' && d.nounRaw === '36'],
    ['Por último, cambia de programa: VERB 3 7 ENTR, y después 0 0 ENTR. P00 es el programa de espera.', (c, d, s) => { if (d.verbRaw === '37') s.seen = true; return s.seen && d.prog === '00' && d.verbRaw !== '37'; }]] },
  t2: { end: 'En la Luna nada te frena: para dejar de moverte hay que inclinarse hacia el otro lado.', steps: [
    ['Vas hacia delante a 70 km/h. Lleva la palanca abajo un momento: la nave se echa atrás y empieza a frenar.', (c, d, s, app) => c.rhc?.some((x) => x) || flat(c).vh < 14],
    ['Suelta la palanca y espera. Baja de 10 m/s en «Horizontal».', (c) => flat(c).vh < 10],
    ['Vas bien. Antes de llegar a cero, endereza con un toque hacia arriba. Baja de 4 m/s.', (c) => flat(c).vh < 4],
    ['Ahora, toques cortos. Deja el círculo en verde, por debajo de 1,2 m/s, durante cuatro segundos.', (c, d, s) => hold(s, flat(c).vh < 1.22, c.t, 4)]] },
  t3: { end: 'Contacto, y sin romper nada. Con más suavidad sube la nota.', land: true, steps: [
    ['Toca «Frenar» hasta que «Bajada pedida» quede en −2 m/s o menos.', (c, d, s, app) => (app.asked ?? -9) > -2.15],
    ['Mientras bajas, quita la deriva con la palanca. El círculo tiene que ponerse verde antes de los 25 metros.', (c) => flat(c).vh < 1.22 && c.altitude() < 70],
    ['A 25 metros, pide −1 m/s. El polvo lo tapará todo: fíjate en los números.', (c, d, s, app) => c.altitude() < 28 && (app.asked ?? -9) > -1.25],
    ['Sin tocar nada más, espera la luz de contacto.', (c) => c.landed]] },
  t4: { end: 'Así lo hacían ellos: el punto se mueve por el ángulo de visión, medio grado adelante o atrás y dos a los lados.', land: true, steps: [
    ['La tripulación teclea PRO para que el ordenador acepte cambios. La marca verde es el lugar al que apunta.', (c, d, s, app) => app.redes],
    ['Pulsa la flecha de arriba: el punto se aleja y el guiado recalcula la trayectoria.', (c) => c.nudged?.mas],
    ['Ahora una flecha lateral. Desde aquí, cada toque son cientos de metros; más abajo, unos pocos.', (c) => c.nudged?.dcha || c.nudged?.izda],
    ['Eso es todo. Deja que la nave se pose en el sitio que has elegido, o acelera el tiempo.', (c) => c.landed]] },
  t6: { end: 'Cincuenta y dos palabras de código, y un interruptor del motor hace de tecla. Es el EMP 100A, del manual del MIT de 1972. Gasta un 1,5 % del ordenador.', steps: [
    ['Pide la hora: VERB 1 6, NOUN 3 6 y ENTR.', (c) => c.tecla.hits > 0],
    ['ENTR no responde, y sin ella no hay forma de dar una orden. Houston prepara una solución. Mira la luz UPLINK ACTY.', (c, d, s) => { s.t ??= c.t; if (c.t > s.t + 3) c.tecla.asked = true; return running(c.agc.erasable); }],
    ['Ya está: el interruptor ENG GMBL es ahora la tecla ENTR. Teclea VERB 1 6, NOUN 3 6 y toca ENG GMBL.', (c, d) => d.verb === '16' && d.noun === '36' && /\d/.test(d.r3)],
    ['El reloj corre. Prueba a cambiar de programa: VERB 3 7, ENG GMBL, 3 0 y otra vez ENG GMBL.', (c, d) => d.prog === '30'],
    ['P30 pregunta la hora de un encendido. Déjalo: VERB 3 4 y ENG GMBL.', (c, d) => d.verbRaw === '37' || d.prog === '00']] },
  t5: { end: 'Doce pestillos cerrados: las dos naves son una.', steps: [
    ['Pulsa «Avanzar» uno o dos segundos. Con 0,3 m/s de acercamiento basta.', (c) => -(c.probe()?.v[0] ?? 0) > 0.12],
    ['Centra la cruz del blanco con «Mover». «Desvío» debe bajar de 0,5 m.', (c, d, s) => { const p = c.probe(); return c.docked || (p && hold(s, p.off < 0.5, c.t, 1.5)); }],
    ['Sigue así hasta los 5 metros. No pases de 0,4 m/s.', (c) => c.docked || (c.probe()?.d ?? 99) < 5],
    ['Entra despacio, entre 0,1 y 0,4 m/s, con el desvío por debajo de 0,3 m.', (c) => c.docked]] },
};
const fine = (T) => Math.max(0, 10 - Math.max(0, -T.vs - 0.9) * 2.2 - T.hs * 2.5 - T.tilt * 0.12), one = (x) => x.toFixed(1).replace('.', ',');
const SURPRISES = [
  { name: 'un propulsor atascado', fail: { jet: 5 }, below: 1500 }, { name: 'cortes de corriente cada 12 segundos', glitch: 12 }, { name: 'la plataforma derivando 2,5 grados por minuto', fail: { drift: 2.5 }, below: 1800 },
  { name: 'una fuga de combustible', fail: { leak: 3 }, below: 1900 }, { name: 'el motor parado', fail: { engine: true }, below: 700, abort: true }];
export const DARES = {
  c1: { // pocos kilos
    note: (c, T) => { const k = Math.min(1, T.prop / 110); return [fine(T) * 0.5 + 5 * k, `Te quedaban ${Math.round(T.prop)} kg. Con 110 o más, cinco puntos; el resto lo pone la suavidad.`]; } },
  c2: { ring: (c) => { const p = spot(c); return [p[0] + 60, p[1] + 260, 12]; }, note: (c, T, g) => { const d = near(spot(c), g); return [fine(T) * 0.4 + 6 * Math.max(0, 1 - Math.max(0, d - 4) / 45), `Has tocado a ${Math.round(d)} m del centro.`]; } },
  c3: { start: (c) => { const s = (c.surprise = SURPRISES[Math.floor(Math.random() * SURPRISES.length)]); c.what = { ...(s.below ? { below: s.below } : {}), ...(s.fail ? { fail: s.fail } : {}), ...(s.glitch ? { glitch: s.glitch } : {}) }; },
    note: (c, T) => { const s = c.surprise; if (c.orbit) return [s?.abort ? 10 : 6, s?.abort ? 'Era el motor. Abortar era la única salida, y habéis vuelto a la órbita.' : `Era ${s?.name}. Os habéis salvado abortando, pero se podía aterrizar.`]; return [Math.min(10, fine(T) + 1), `La avería era ${s?.name}. Te has posado igualmente.`]; } },
  c4: { ring: (c) => { const p = spot(c); return [p[0] - 70, p[1] + 170, 10]; }, note: (c, T, g) => { const d = near(spot(c), g); return [fine(T) * 0.4 + 6 * Math.max(0, 1 - Math.max(0, d - 4) / 35), `Has tocado a ${Math.round(d)} m del centro, con ${Math.round(T.prop)} kg de sobra.`]; } },
  c5: { ring: () => [-780, -70, 35], note: (c, T, g) => { const d = near(spot(c), g); return [fine(T) * 0.3 + 7 * Math.max(0, 1 - Math.max(0, d - 25) / 300), `Has tocado a ${Math.round(d)} m del centro, sin salir de los programas de 1969.`]; } },
  c7: { note: (c, T) => { const s = Math.max(0, 1 - (T.slope || 0) / 10); return [fine(T) * 0.4 + 3 * s + 3 * Math.min(1, T.prop / 250), `Suelo ${T.why === 'fair' ? 'pasable' : 'llano'}, ${one(T.slope || 0)}° de cuesta y ${Math.round(T.prop)} kg en los depósitos. A Armstrong le quedaban unos 350.`]; } },
  c8: { note: () => [0, ''] }, c11: { note: () => [0, ''] }, c9: { note: (c, T) => blindNote(c, T ? fine(T) : 0) }, c10: { note: (c, T) => blindNote(c, T ? fine(T) : 0) }, // el 8 y el 11 ponen su nota en sim/crisis.js
  c6: { dock: true, note: (c) => { const [v, off, ang] = c.dockV; return [Math.max(0, 10 - off * 14 - ang * 0.5 - Math.abs(v - 0.15) * 9), `${one(v)} m/s, ${Math.round(off * 100)} cm de desvío y ${one(ang)}° de ángulo.`]; } },
};
/** Destinos del coche: metros al norte y hacia delante (al oeste) desde el lugar previsto. */
export const DRIVES = {
  15: [[0, 1930, 'Borde de la grieta Hadley', 'Un cañón de 250 metros de hondo, abierto por la lava hace más de tres mil millones de años. Scott e Irwin llegaron hasta aquí.'], [-1500, 1000, 'Recodo de la grieta', 'Aquí la grieta gira hacia el sureste, al pie del monte Hadley Delta.']],
  16: [[-2200, -1500, 'Ladera de Stone Mountain', 'Young y Duke subieron por esta montaña y vieron todo el valle a sus pies.'], [4300, 550, 'Borde del cráter North Ray', 'Un kilómetro de ancho. Fue el punto más lejano del Apolo 16.']],
  17: [[-170, 1090, 'Borde del cráter Camelot', 'Seiscientos metros de diámetro. Cernan y Schmitt recogieron muestras en este borde.'], [2900, 0, 'Falda del Macizo Norte', 'Rocas grandes como casas bajaron rodando desde arriba y dejaron el surco marcado.']],
};
export class Goals {
  constructor(app) { this.app = app; }
  begin(id, c) {
    const s = SCENARIOS[id]; Object.assign(this, { id, lesson: LESSONS[id] || null, dare: DARES[id] || null, step: 0, mem: {}, over: false, ring: null, drive: null, fly: null });
    if (this.dare) { this.dare.start?.(c); this.ring = this.dare.ring?.(c) || null; if (this.ring && c.ground && !c.smooth) { const [y, z, R] = this.ring, q = c.ground.find(y + c.land[0], z + c.land[1], 120); if (q && q.r) this.ring = [q.y - c.land[0], q.z - c.land[1], R]; } }
  }
  text(d) { const c = this.app.craft; if (c?.crisis && !c.crisis.over) return advice(c, d || this.app.dsky.read()); const L = this.lesson; return L && !this.over ? `${this.step + 1} de ${L.steps.length}. ${L.steps[this.step][0]}` : null; }
  /** Unas diez veces por segundo. Devuelve 'paso' al superar uno y 'fin' al acabar la lección. */
  update(c, d) {
    const L = this.lesson; if (!L || this.over) return null; if (c.destroyed || c.damaged) return null;
    if (L.land && c.landed) { this.over = true; return 'fin'; }
    if (!L.steps[this.step][1](c, d, this.mem, this.app)) return null; this.mem = {}; this.step++; if (this.step < L.steps.length) return 'paso'; this.over = true; return 'fin';
  }
  // ---- Coche ----
  ride(c, view) {
    const F = c.flight, p = view.surf.park(view.surf.g.rotation.y); this.list = DRIVES[F].map(([n, w, t, x]) => { const q = spot(c); return [n - q[0], -(w - q[1]), t, x]; }); this.at = 0; this.drive = new Rover(view.field(c), p.x, p.z, p.yaw); return this.drive;
  }
  get dest() { return this.drive ? this.list[this.at] || [0, 0, 'La nave', ''] : null; }
  arrived() { const d = this.dest, k = this.drive.to(d[0], d[1]).d; if (this.at >= this.list.length || k > 45) return null; this.at++; return d; }
}
