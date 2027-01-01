/*
 * Tres momentos anteriores al Apolo, con su física simplificada. No llevan ordenador de a bordo del Apolo: son de otra época.
 * Liberty Bell 7 (julio de 1961), Gemini 6 (diciembre de 1965) y Gemini 8 (marzo de 1966).
 */
const { min, max, sin, cos, hypot, abs, PI } = Math, clamp = (v, a, b) => max(a, min(b, v));

/**
 * Gemini 8. El propulsor 8 se queda abierto con la nave unida al Agena. Giro en grados por segundo: [alabeo, guiñada, cabeceo].
 * Los dos sistemas: OAMS, el de maniobra, que es el averiado, y RCS, el de la reentrada, que hay que guardar para volver.
 * La NASA: separadas las naves, el giro llegó cerca de una vuelta por segundo, y pararlo gastó el 75 % del RCS.
 */
export class Spin {
  constructor() { Object.assign(this, { t: 0, docked: true, oams: true, rcs: false, w: [0, 0, 0], fuel: 30, left: 100, hold: false, top: 0, dizzy: 0, calm: 0, log: [], over: null }); }
  get rate() { return hypot(...this.w); }
  undock() { if (this.docked) { this.docked = false; this.freed = this.t; } }
  step(dt) {
    if (this.over) return; this.t += dt; const S = this, stuck = S.oams && S.fuel > 0, k = S.docked ? [1.5, 0.9, 0.5] : [7.5, 2.2, 1.2];
    if (stuck) { S.w = S.w.map((x, i) => x + k[i] * dt); S.fuel = max(0, S.fuel - 0.16 * dt); }
    S.firing = null; const r = S.rate;
    if (S.hold && r > 0) {
      let a = 0; if (S.rcs && S.left > 0) { a = S.docked ? 4 : 13; S.firing = 'rcs'; } else if (stuck) { a = S.docked ? 2.6 : 7; S.firing = 'oams'; S.fuel = max(0, S.fuel - 0.5 * dt); }
      if (a) { const d = min(r, a * dt); S.w = S.w.map((x) => x * (1 - d / r)); if (S.firing === 'rcs') S.left = max(0, S.left - 0.235 * a * dt); }
    }
    S.top = max(S.top, S.rate); S.dizzy = clamp(S.dizzy + (S.rate > 250 ? (S.rate - 250) / 110 : -0.5) * dt, 0, 16);
    if (S.dizzy >= 16) S.over = 'inconsciente'; else if (!stuck && !S.docked && S.rate < 2) { S.calm += dt; if (S.calm > 2.5) S.over = 'a salvo'; } else S.calm = 0;
    if (!S.over && S.left <= 0 && S.rate > 12) { S.dry = (S.dry || 0) + dt; if (S.dry > 6) S.over = 'sin combustible'; }
    if (!S.over && S.docked && S.rate > 42) S.over = 'rotas';
  }
  /** Nota: cuenta el RCS que queda, porque con él se vuelve a casa, y lo rápido que se ha reaccionado. */
  get points() { return this.over === 'a salvo' ? clamp(4.5 + this.left / 16 - max(0, this.t - 60) * 0.02, 1, 10) : 0; }
}

/**
 * Gemini 6 persigue a Gemini 7. Ecuaciones de Clohessy-Wiltshire: x, hacia delante; y, hacia arriba. En metros, con la otra nave en el origen.
 * A 300 km de altura, una órbita dura 90 minutos y medio.
 */
export const N = 2 * PI / 5431;
export function drift([x, y, u, v], t) { // u: velocidad hacia delante; v: hacia arriba
  const s = sin(N * t), c = cos(N * t); return [x + 6 * (s - N * t) * y + (4 * s / N - 3 * t) * u + 2 * (c - 1) / N * v, (4 - 3 * c) * y + 2 * (1 - c) / N * u + s / N * v, 6 * N * (c - 1) * y + (4 * c - 3) * u - 2 * s * v, 3 * N * s * y + 2 * s * u + c * v];
}
/** El impulso que pide el ordenador para llegar a la otra nave dentro de T segundos. */
export function solve([x, y, u, v], T) {
  const s = sin(N * T), c = cos(N * T), A = 4 * s / N - 3 * T, B = 2 * (c - 1) / N, C = 2 * (1 - c) / N, D = s / N, ex = -(x + 6 * (s - N * T) * y), ey = -(4 - 3 * c) * y, det = A * D - B * C;
  return [(ex * D - B * ey) / det - u, (A * ey - C * ex) / det - v];
}
export class Chase6 {
  constructor() { Object.assign(this, { t: 0, s: [-38000, -9000, 1.5 * N * 9000, 0], used: 0, over: null, T: 1960, trail: [], best: 1e9, burns: 0 }); }
  get d() { return hypot(this.s[0], this.s[1]); }
  get v() { return hypot(this.s[2], this.s[3]); }
  /** Tamaño de un toque, según lo cerca que esté. */
  get pulse() { return this.d > 4000 ? 0.5 : this.d > 700 ? 0.25 : 0.1; }
  burn(a, b) { if (this.over) return; const p = this.pulse; this.s = [this.s[0], this.s[1], this.s[2] + a * p, this.s[3] + b * p]; this.used += hypot(a, b) * p; this.burns++; if (this.hit == null && this.d > 700) this.lock ??= this.t; }
  /** Lo que falta por empujar para llegar. Muy cerca, lo que hay que frenar. */
  get wants() {
    if (this.d < 700) { const k = clamp(this.d / 150, 0.15, 3.2), [x, y, u, v] = this.s; return this.d < 38 ? [-u, -v] : [-x / this.d * k - u, -y / this.d * k - v]; }
    const left = this.at ? max(150, this.at - this.t) : this.T; return solve(this.s, left);
  }
  /** Al pedir la solución, la hora de llegada queda fijada. */
  commit() { this.at ??= this.t + this.T; }
  step(dt) {
    if (this.over) return; for (let left = dt; left > 1e-6; left -= 2) { const h = min(2, left); this.s = drift(this.s, h); this.t += h; this.best = min(this.best, this.d); if (this.d < 45 && this.v < 0.35) { this.over = 'juntas'; break; } if (this.d < 9 && this.v >= 1.2) { this.over = 'choque'; break; } }
    if (!this.trail.length || this.t - this.trail.at(-1)[2] > 20) this.trail.push([this.s[0], this.s[1], this.t]); if (this.trail.length > 900) this.trail.shift();
    if (!this.over && (this.used > 130 || this.d > 160000 || this.t > 6 * 3600)) this.over = 'lejos';
  }
  get points() { return this.over === 'juntas' ? clamp(10.6 - max(0, this.used - 22) * 0.11, 1, 10) : 0; }
}

/**
 * Liberty Bell 7. La escotilla salta antes de tiempo y la cápsula se inunda. Grissom sale al agua con la toma de oxígeno del traje abierta.
 * La espera real fue de varios minutos; aquí dura unos dos.
 */
export class Swim {
  constructor() { Object.assign(this, { t: 0, out: null, water: 0, valve: true, air: 1, force: 1, d: 24, waves: 0, news: [], lift: 0, sink: 0, over: null, said: {} }); }
  say(k, x) { if (!this.said[k]) { this.said[k] = 1; this.news.push(x); } }
  exit() { if (this.out === null) { this.out = this.t; this.say('out', '¡Fuera! La cápsula se hunde detrás de ti'); } }
  close() { if (this.out !== null && this.valve) { this.valve = false; this.say('valve', 'Toma de oxígeno cerrada. El traje deja de perder aire'); } }
  stroke() { if (this.out === null || this.over || this.force < 0.05) return; this.force = max(0, this.force - 0.045); this.d = max(0, this.d - (this.ring ? 1.7 : 0.5) * (0.45 + 0.55 * this.air)); this.splash = this.t; }
  wave() { if (this.out === null) return; this.waves++; this.say('wave' + min(3, this.waves), ['Mueves los brazos. El piloto cree que le dices que todo va bien', 'Otra vez creen que estás saludando', 'Nadie entiende la señal'][min(2, this.waves - 1)]); }
  /** El primer helicóptero se ocupa de la cápsula; el segundo viene a por ti. */
  get ring() { return this.t > 62; }
  step(dt) {
    if (this.over) return; this.t += dt; const T = this.t, S = this; S.water = min(1, S.water + dt * (T < 12 ? 0.07 : 0.03)); if (S.out === null && T > 12) { S.over = 'dentro'; return; }
    if (T > 16) S.say('h1', 'El primer helicóptero engancha la cápsula'); S.lift = clamp((T - 20) / 14, 0, 1) * clamp((46 - T) / 3, 0, 1); if (T > 34) S.say('chip', 'Luz de avería en el helicóptero: el motor no puede con tanto peso'); if (T > 44) S.say('drop', 'Sueltan la cápsula. Se hunde a casi cinco mil metros'); S.sink = clamp((T - 45) / 12, 0, 1); if (T > 62) S.say('h2', 'El segundo helicóptero te lanza un arnés. ¡Nada hacia él!');
    if (S.out === null) return; const wash = T > 20 && T < 62 ? 1.7 : T >= 62 ? 1.2 : 1; // el viento de las palas
    S.air = clamp(S.air - dt * (S.valve ? 0.0078 : 0.0022) * wash, 0, 1); S.force = clamp(S.force + dt * (0.046 - 0.04 * (1 - S.air) * wash), 0, 1); if (T < 62) S.d = min(34, S.d + dt * 0.1 * wash); else S.d = min(34, S.d + dt * 0.1);
    if (S.air < 0.55 && S.valve) S.say('heavy', 'Cada vez flotas menos. El traje pierde aire por algún sitio'); if (S.ring && S.d <= 0.6) S.over = 'a salvo'; else if (S.air <= 0.06 || (S.force <= 0 && S.air < 0.3)) S.over = 'ahogado'; else if (T > 150) S.over = 'ahogado';
  }
  get points() { return this.over === 'a salvo' ? clamp(3.5 + this.air * 5 + this.force * 2 - max(0, this.t - 82) * 0.05, 1, 10) : 0; }
}
