/*
 * Después del amerizaje: la cápsula flota derecha («estable I») o boca abajo («estable II»), tres flotadores se hinchan en el morro,
 * y los buceadores de la Marina le ponen un collarín, una balsa y abren la escotilla. Tiempos en segundos desde el amerizaje.
 * Fuentes: Apollo by the Numbers (NASA SP-4029), informe de la misión del Apolo 13, informe de la Task Force 130 y NASA TN D-7081 (flotadores).
 * ~: momentos que no constan en esas fuentes y se han estimado con los otros vuelos.
 */
export const SEA = {
  8: { up: 363, dawn: 2580, swim: 2640 /*~*/, collar: 3000 /*~*/, raft: 3120 /*~*/, hatch: 3900 /*~*/, ship: 5280, lift: 8880, boat: 'Yorktown', hull: 10 },
  10: { bag: 600 /*~*/, swim: 480 /*~*/, collar: 900 /*~*/, raft: 990 /*~*/, hatch: 1320 /*~*/, ship: 2340, lift: 5760, boat: 'Princeton', hull: 5 },
  11: { up: 460, swim: 462, collar: 805, raft: 865, hatch: 1765, ship: 3780, lift: 11280, boat: 'Hornet', hull: 12, grey: true, mqf: true },
  12: { up: 266, swim: 455, collar: 995, raft: 1090 /*~*/, hatch: 1620 /*~*/, ship: 3600, lift: 6480, boat: 'Hornet', hull: 12, mqf: true },
  13: { bag: 470, swim: 500, collar: 980, raft: 1100 /*~*/, hatch: 1460, ship: 2700, lift: 5280, boat: 'Iwo Jima', hull: 2 },
};
const { min, max, PI } = Math, ease = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const KM = (c) => (c.aim && c.splash ? Math.hypot(c.splash[0] - c.aim[0], (c.splash[1] - c.aim[1]) * Math.cos(c.aim[0] * PI / 180)) * 111 : 9999);
/** Lo que pasará con esta cápsula. Solo hay horas de verdad si el vuelo cayó donde el real. */
export function plan(c) {
  const real = c.phase === 'entry' && c.abortT == null && c.marks?.smsep === undefined && !c.fail.chute && !c.fail.roll && !c.fail.agc && KM(c) < 40, S = real && SEA[c.flight || 11];
  if (S) return { ...S, real: true, dock: S.lift - 700, hook: S.lift - 160, deck: S.lift + 130, over: !!S.up, bag: S.up ? max(30, S.up - 290) : S.bag, full: S.up ? S.up + 120 : S.bag + 420 };
  const over = !!(c.fail.chute || c.touchdown?.vs < -10.5); return over ? { over, up: 350, bag: 60, full: 470 } : { over, bag: 600, full: 1020 };
}
/** Avanza el reloj del rescate. busy: alguien habla, y se espera. Las esperas largas se pasan deprisa y lo que hay que ver, despacio. */
export function rescue(c, busy) {
  if (!c.landed || c.destroyed || !c.splash || !c.touchdown) { c.rec = null; return null; }
  const R = (c.rec ??= { T: 0, t: c.t, S: plan(c) }), S = R.S, dt = max(0, min(2, c.t - R.t)); R.t = c.t; if (c.t - c.touchdown.t < 9) { R.T = c.t - c.touchdown.t; return R; }
  const marks = [S.bag, S.up, S.dawn, S.swim, S.collar, S.raft, S.hatch, S.ship, S.dock, S.hook, S.lift, S.deck].filter((x) => x !== undefined), next = min(...marks.filter((x) => x > R.T).map((x) => x - R.T), 1e9);
  let k = 12 + max(0, min(190, (next - 60) * 0.2)); for (const [a, b, v] of [[S.up - 16, S.up + 5, 1.6], [S.swim - 12, S.swim + 26, 2.2], [S.collar - 60, S.collar + 4, 7], [S.hatch - 4, S.hatch + 50, 7], [S.ship - 420, S.ship, 14], [S.dock - 30, S.hook - 40, 22], [S.hook - 40, S.lift, 9], [S.lift, S.deck, 7]]) if (R.T >= a && R.T < b) k = min(k, v); else if (R.T < a) k = min(k, max(v, (a - R.T) / max(dt, 0.016)));
  if (busy) k = min(k, 3); const end = S.deck ? S.deck + 90 : S.full + 30; R.T = min(end, R.T + dt * k); R.done = R.T >= end; return R;
}
/** Escora en grados: 6 derecha, 120 boca abajo. */
export function heel({ S, T }) { return S.over ? 6 + 114 * ease(2, 8, T) * (1 - ease(S.up - 13, S.up, T)) : 6; }
/** Cuánto aire tienen los flotadores, de 0 a 1. */
export const air = ({ S, T }) => max(0, min(1, (T - S.bag) / (S.full - S.bag)));
const clock = (T) => (T < 90 ? `${Math.round(T)} s` : `${Math.round(T / 60)} min`);
/** Lo que se está viendo, en una línea. */
export function tell(R) {
  const { S, T } = R, a = `${clock(T)} tras el amerizaje. `;
  if (S.deck && T >= S.deck) return a + (S.mqf ? 'La cápsula ya está en el barco. La tripulación, en la caravana de aluminio: pasarán tres semanas en cuarentena.' : `La cápsula ya está a bordo del ${S.boat}. Ahora, a estudiarla.`);
  if (S.lift && T >= S.lift) return a + `La grúa del ${S.boat} saca del agua cinco toneladas de nave.`;
  if (S.hook && T >= S.hook) return a + 'Los buceadores enganchan el cable de la grúa a la argolla del morro.';
  if (S.dock && T >= S.dock) return a + `Llega el ${S.boat}. Se pone al lado despacio y lanza un cabo a los buceadores.`;
  if (S.ship && T >= S.ship) return `${a}Los tres están a bordo del ${S.boat}. El barco se acerca ahora a por la cápsula.`;
  if (S.hatch && T >= S.hatch) return a + (S.grey ? 'Salen a la balsa con trajes de aislamiento, por si traían microbios de la Luna. El helicóptero los sube uno a uno.' : 'Escotilla abierta. Salen a la balsa, y el helicóptero los sube uno a uno.');
  if (S.raft && T >= S.raft) return a + 'La balsa está atada al collarín. Los buceadores preparan la salida.';
  if (S.collar && T >= S.collar) return a + 'Collarín hinchado: aunque entrara agua, la nave ya no se hunde.';
  if (S.swim && T >= S.swim) return a + 'Buceadores de la Marina saltan del helicóptero y rodean la nave con un collarín.' + (air(R) > 0 && air(R) < 1 ? ' Arriba, los tres flotadores siguen hinchándose.' : '');
  if (S.dawn && T >= S.up) return a + 'Aún es de noche. Los buceadores esperan a que amanezca para saltar.';
  if (S.over && T < 8) return 'Amerizaje. El viento tira de los paracaídas y vuelca la cápsula.';
  if (S.over && T < S.bag) return a + 'Boca abajo: es la posición «estable II». Las antenas y la escotilla del morro quedan bajo el agua.';
  if (S.over && T < S.up) return a + 'Dos compresores hinchan tres flotadores en el morro. Con ellos llenos, la nave se dará la vuelta sola.';
  if (S.over) return a + 'Derecha otra vez, gracias a los flotadores.';
  if (T < 30) return 'Amerizaje. La cápsula flota derecha: es la posición «estable I».';
  if (T < S.bag) return a + 'Derecha. Esperan a que se enfríe el morro: el calor estropearía los flotadores.';
  return a + (air(R) < 1 ? 'Dos compresores hinchan los tres flotadores, por si una ola vuelca la nave.' : 'Flotadores llenos. Los aviones de rescate vienen de camino.');
}
