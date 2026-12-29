/*
 * Coche lunar de los Apolos 15, 16 y 17. Se mueve sobre el relieve medido, con la gravedad de la Luna.
 * Coordenadas de la escena, en metros desde la nave: x al norte y z hacia atrás del rumbo de llegada (el este, en estos tres vuelos).
 */
const G = 1.62, { sin, cos, hypot, abs, max, min, sign, atan, PI } = Math, clamp = (v, a, b) => max(a, min(b, v));
/** Baches que el altímetro no ve: unos centímetros, siempre los mismos en el mismo sitio. */
const bump = (x, z) => 0.045 * sin(x * 0.83 + 1.3 * sin(z * 0.31)) * sin(z * 0.71 + sin(x * 0.27)) + 0.022 * sin(x * 2.1 + z * 1.4) + 0.016 * sin(z * 2.9 - x * 1.7);
export class Rover {
  /** height(x, z): altura del suelo respecto a la nave. */
  constructor(height, x, z, yaw) { Object.assign(this, { height, x, z, yaw, home: [x, z, yaw], v: 0, thr: 0, steer: 0, brake: false, odo: 0, bat: 100, up: 0, vy: 0, pitch: 0, roll: 0, top: 0, t: 0, air: 0, turn: 0, stuck: 0 }); this.y = this.ground(x, z); }
  ground(x, z) { return this.height(x, z) + bump(x, z); }
  slope(x, z, dx, dz, d = 1.3) { return (this.ground(x + dx * d, z + dz * d) - this.ground(x - dx * d, z - dz * d)) / (2 * d); }
  /** thr: palanca adelante o atrás; steer: a los lados. */
  step(dt) {
    for (let left = dt; left > 1e-6; left -= 0.02) this.sub(min(0.02, left));
  }
  sub(dt) {
    this.t += dt; const fx = sin(this.yaw), fz = cos(this.yaw), sf = this.slope(this.x, this.z, fx, fz), ss = this.slope(this.x, this.z, -fz, fx), on = this.y <= this.ground(this.x, this.z) + 0.02, c = 1 / hypot(1, sf), live = this.bat > 0;
    let a = -G * sf * c; // la cuesta
    if (on) {
      const back = this.thr < 0 && this.v <= 0.05, vm = back ? 1.4 : 3.9, k = live ? this.thr : 0, room = max(0, 1 - abs(this.v) / vm);
      if (this.brake || (k < 0 && this.v > 0.05)) a -= sign(this.v) * 1.1 * (this.brake ? 1 : abs(k)); else a += k * 1.15 * (sign(k) === sign(this.v) || !this.v ? room : 1);
      const drag = 0.07 + 0.03 * abs(this.v) + (k ? 0 : 0.25), v1 = this.v + a * dt, f = (this.brake ? 0.9 : drag) * dt; this.v = abs(v1) <= f ? 0 : v1 - sign(v1) * f;
      // Ruedas delanteras y traseras giran a la vez: 3,1 m de radio despacio; deprisa, el suelo no agarra más
      const want = this.steer / 3.1, grip = 0.85 / max(0.05, this.v * this.v); this.turn += (clamp(want, -grip, grip) - this.turn) * min(1, dt * 6); this.yaw -= this.turn * this.v * dt;
    }
    if (abs(this.v) > 5.6) this.v = sign(this.v) * 5.6;
    const d = this.v * c * dt; this.x += fx * d; this.z += fz * d; this.odo += abs(d); this.top = max(this.top, abs(this.v));
    if (live) this.bat = max(0, this.bat - (abs(d) / 920 + abs(this.thr) * dt * 0.0002) * (1 + max(0, sf) * 5));
    // suspensión: el suelo empuja hacia arriba; en los badenes, a esta gravedad, las ruedas se despegan
    const g = this.ground(this.x, this.z), rise = clamp((g - (this.gy ?? g)) / dt, -2, 2); this.gy = g; this.vy -= G * dt; this.y += this.vy * dt;
    if (this.y <= g) { this.y = g; this.vy = max(this.vy * -0.1, rise * 0.75); this.air = 0; } else this.air += dt;
    const e = min(1, dt * 7); if (on) { this.pitch += (atan(sf) - this.pitch) * e; this.roll += (atan(ss) - this.roll) * e; }
    this.grade = max(abs(this.pitch), abs(this.roll)) * 180 / PI;
  }
  reset() { const [x, z, yaw] = this.home; Object.assign(this, { x, z, yaw, v: 0, thr: 0, steer: 0, vy: 0, pitch: 0, roll: 0, gy: null }); this.y = this.ground(x, z); }
  /** Distancia y rumbo relativo (0 delante, positivo a la derecha) hacia un punto, como el navegador del coche. */
  to(x, z) { const dx = x - this.x, dz = z - this.z, a = this.yaw - Math.atan2(dx, dz); return { d: hypot(dx, dz), a: Math.atan2(sin(a), cos(a)) }; }
}
