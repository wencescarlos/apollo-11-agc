export const RAD = Math.PI / 180;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mulS = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => mulS(a, 1 / (len(a) || 1));
/** Matrices como tres filas. */
export const mv = (m, v) => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
export const tmv = (m, v) => [0, 1, 2].map((i) => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]);
export const transpose = (m) => [0, 1, 2].map((i) => [m[0][i], m[1][i], m[2][i]]);
export const mm = (a, b) => { const t = transpose(b); return a.map((r) => t.map((c) => dot(r, c))); };
export const I3 = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Gira una base (filas = ejes del cuerpo) un vector de rotación th expresado en el cuerpo. */
export function rotateBasis(m, th) {
  const a = len(th);
  if (a < 1e-15) return m;
  const u = mulS(th, 1 / a), s = Math.sin(a), c = 1 - Math.cos(a);
  const [x, y, z] = u;
  const r = [[1 - c * (y * y + z * z), c * x * y - s * z, c * x * z + s * y],
    [c * x * y + s * z, 1 - c * (x * x + z * z), c * y * z - s * x],
    [c * x * z - s * y, c * y * z + s * x, 1 - c * (x * x + y * y)]];
  // Columnas de r = nuevos ejes en el cuerpo antiguo
  return mm(transpose(r), m);
}
export function orthonormalize(m) {
  const x = unit(m[0]); const z = unit(cross(x, m[1])); return [x, cross(z, x), z];
}
/** Ángulos de los cardanes (externo X, interno Y, medio Z) a partir de la matriz plataforma -> base de navegación. */
export function gimbalAngles(t) {
  return {
    outer: Math.atan2(-t[2][1], t[1][1]),
    inner: Math.atan2(-t[0][2], t[0][0]),
    middle: Math.asin(Math.max(-1, Math.min(1, t[0][1]))),
  };
}
export function fromGimbals(o, i, m) {
  const [ci, si, cm, sm, co, so] = [Math.cos(i), Math.sin(i), Math.cos(m), Math.sin(m), Math.cos(o), Math.sin(o)];
  return [[ci * cm, sm, -si * cm],
    [-ci * sm * co + si * so, cm * co, si * sm * co + ci * so],
    [ci * sm * so + si * co, -cm * so, -si * sm * so + ci * co]];
}
