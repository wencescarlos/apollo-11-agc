/*
 * Escuchar en cámara rápida. A 4× o 16×, cuando alguien va a hablar, el tiempo baja poco a poco a 1×, y al callarse vuelve a la velocidad elegida.
 * No se para del todo: la nave sigue volando, y las cifras que se oyen son las que se ven.
 */
const DOWN = 0.8, UP = 2.2, HOLD = 0.9, { min, max, exp, log } = Math, smooth = (x) => x * x * (3 - 2 * x);
export class Listen {
  constructor() { this.rate = 1; this.goal = 1; this.k = 1; this.quiet = 9; }
  /** La velocidad elegida a mano entra al momento, salvo que alguien esté hablando. */
  pick(s, busy) { if (busy && s > 1) { this.rate = min(this.rate || 1, s); this.goal = -1; this.quiet = 0; } else { this.rate = this.goal = s; this.k = 1; this.quiet = 9; } }
  /** dt: segundos de reloj. speed: la elegida. busy: hay voz sonando o esperando. Devuelve la velocidad de ahora. */
  step(dt, speed, busy) {
    if (speed <= 1) { this.rate = this.goal = speed; this.k = 1; return speed; }
    this.quiet = busy ? 0 : this.quiet + dt; const goal = busy || this.quiet < HOLD ? 1 : speed;
    if (goal !== this.goal) { this.goal = goal; this.from = max(0.5, this.rate); this.k = this.from === goal ? 1 : 0; }
    if (this.k < 1) { this.k = min(1, this.k + dt / (goal === 1 ? DOWN : UP)); this.rate = this.k === 1 ? goal : exp(log(this.from) + (log(goal) - log(this.from)) * smooth(this.k)); } else this.rate = goal;
    return this.rate;
  }
  /** Segundos de vuelo que pasarán mientras frena: con esa antelación hay que empezar a hablar. */
  lead() { if (this.rate <= 1.05) return 0; let s = 0; const L = log(this.rate); for (let i = 0; i < 16; i++) s += exp(L * (1 - smooth((i + 0.5) / 16))); return s / 16 * DOWN; }
  /** ¿Va ya lo bastante despacio para entender lo que se dice? */
  calm() { return this.rate <= 1.6; }
}
