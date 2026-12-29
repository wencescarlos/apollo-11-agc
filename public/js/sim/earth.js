import { add, mulS, dot, cross, len, unit } from './math.js';

/** Tierra: gravedad con achatamiento, elipsoide y atmósfera estándar. */
export const MU_EARTH = 3.986004418e14, R_EARTH = 6378137, OMEGA_EARTH = 7.292115e-5, G0 = 9.80665;
const F = 1 / 298.257, J2 = 1.08263e-3;
export function gravity(r, pole) {
  const R = len(r), z = dot(r, pole) / R, k = 1.5 * J2 * (R_EARTH / R) ** 2, m = -MU_EARTH / R ** 3;
  return add(mulS(r, m * (1 + k * (1 - 5 * z * z))), mulS(pole, m * 2 * k * z * R));
}
/** Radio del elipsoide bajo un punto. */
export const surface = (r, pole) => { const s = dot(r, pole) / len(r); return R_EARTH * (1 - F * s * s); };
export const altitude = (r, pole) => len(r) - surface(r, pole);
/** Latitud y longitud geodésicas; prime es el meridiano de Greenwich en t = 0. */
export function geo(r, pole, prime, t) {
  const u = unit(r), s = dot(u, pole), e = cross(pole, prime), lat = Math.atan(Math.tan(Math.asin(s)) / (1 - F) ** 2);
  let lon = Math.atan2(dot(u, e), dot(u, prime)) - OMEGA_EARTH * t; lon = Math.atan2(Math.sin(lon), Math.cos(lon));
  return [lat * 180 / Math.PI, lon * 180 / Math.PI];
}
const D = [[0, 1.225], [2, 1.007], [5, 0.7364], [8, 0.5258], [11, 0.3648], [15, 0.1948], [20, 0.0889], [25, 0.04008], [30, 0.01841], [40, 0.003996], [50, 0.001027], [60, 3.097e-4], [70, 8.28e-5], [80, 1.846e-5],
  [90, 3.416e-6], [100, 5.6e-7], [110, 9.7e-8], [120, 2.2e-8], [150, 2.1e-9], [200, 2.5e-10], [300, 1.9e-11], [500, 5e-13], [900, 0]];
export function density(h) {
  const k = h / 1000; if (k <= 0) return 1.225; if (k >= 500) return 0;
  let i = 1; while (D[i][0] < k) i++;
  const [a, p] = D[i - 1], [b, q] = D[i]; return p * (q / p) ** ((k - a) / (b - a));
}
export const pressure = (h) => (h > 60000 ? 0 : Math.exp(-Math.max(0, h) / 7200));
/** Velocidad del sonido, en m/s. */
export const sound = (h) => { const k = h / 1000; return k < 11 ? 340 - 4.1 * k : k < 20 ? 295 : k < 50 ? 295 + 1.15 * (k - 20) : k < 85 ? 330 - 1.5 * (k - 50) : 277; };
