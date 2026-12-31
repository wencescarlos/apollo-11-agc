import * as T from '../../vendor/three.module.min.js';
/*
 * Las antenas que se movían. Módulo lunar: la parabólica de banda S sigue a la Tierra, el radar de encuentro mira a donde dice su mecanismo y
 * el radar de aterrizaje tiene dos posiciones. Nave de mando: cuatro parabólicas juntas, plegadas dentro del cohete, que también siguen a la Tierra.
 * Ejes del modelo: X a la derecha, Y hacia el morro o el techo, -Z al frente.
 */
const RAD = Math.PI / 180, F = new T.Vector3(0, 0, -1), dish = (lathe, r) => lathe([[0.001, 0], [r * 0.55, r * 0.1], [r * 0.95, r * 0.4], [r, r * 0.43], [r * 0.55, r * 0.16], [0.001, r * 0.06]], 24);
/** Pieza que gira sobre un punto. Apuntando a -Z cuando no está girada. */
const pivot = (kit, at) => { const g = kit.build(); g.position.set(...at); g.aim = F.clone(); return g; };
export function lmAntennas(M, { Kit, lathe, box, cyl }) {
  const sband = pivot(new Kit().add(M.white, dish(lathe, 0.34), [0, 0, -0.06], [-Math.PI / 2, 0, 0]).rod(M.alu, [0, 0, -0.06], [0, 0, -0.3], 0.014, 5).add(M.white, cyl(0.035, 0.035, 0.06, 10), [0, 0, -0.3], [Math.PI / 2, 0, 0]).add(M.dark, box(0.13, 0.13, 0.16), [0, 0, 0.05]), [1.6, 2.86, -0.32]);
  const rr = pivot(new Kit().add(M.white, dish(lathe, 0.31), [0, 0, -0.1], [-Math.PI / 2, 0, 0]).rod(M.alu, [0, 0, -0.1], [0, 0, -0.42], 0.012, 5).add(M.white, cyl(0.05, 0.03, 0.05, 10), [0, 0, -0.42], [Math.PI / 2, 0, 0]).add(M.dark, box(0.3, 0.16, 0.16), [0, 0, 0.04]), [0, 2.56, -1.32]);
  return { sband, rr };
}
/** Radar de aterrizaje, bajo la etapa de descenso. */
export const landingRadar = (M, { Kit, box }) => pivot(new Kit().add(M.white, box(0.62, 0.07, 0.52), [0, -0.05, 0]).add(M.dark, box(0.5, 0.05, 0.4), [0, 0.02, 0]).add(M.alu, box(0.04, 0.02, 0.5), [0.12, -0.095, 0]), [0.95, -1.95, 1.0]);
export function csmAntenna(M, { Kit, lathe, box, cyl }) {
  const k = new Kit().add(M.dark, box(0.3, 0.3, 0.22), [0, 0, 0.1]).add(M.white, cyl(0.12, 0.12, 0.14, 12), [0, 0, -0.05], [Math.PI / 2, 0, 0]); for (const [x, y] of [[-0.42, 0.42], [0.42, 0.42], [-0.42, -0.42], [0.42, -0.42]]) k.add(M.white, dish(lathe, 0.4), [x, y, -0.06], [-Math.PI / 2, 0, 0]).rod(M.alu, [x, y, -0.06], [x, y, -0.26], 0.012, 4).rod(M.alu, [0, 0, 0.05], [x, y, 0], 0.025, 5);
  return pivot(k, [0, -3.95, 3.25]);
}
const q = new T.Quaternion(), q1 = new T.Quaternion(), v = new T.Vector3();
/** Gira la pieza hacia dir (ejes del modelo) a unos grados por segundo como mucho. ok: si esa dirección está dentro de su recorrido. */
export function turn(g, dir, dt, ok = true, speed = 14) { if (ok && dir) { v.copy(dir).normalize(); const a = g.aim.angleTo(v); if (a > 1e-4) { const k = Math.min(1, speed * RAD * Math.max(0, dt) / a, 1); q.setFromUnitVectors(g.aim, v); g.aim.applyQuaternion(q1.identity().slerp(q, g.set0 ? k : 1)).normalize(); } } g.set0 = true; g.quaternion.setFromUnitVectors(F, g.aim); }
/** Dirección del mundo a los ejes de un modelo girado con Q. */
export const inside = (dir, Q) => dir.clone().applyQuaternion(Q.clone().invert());
/** La parabólica del módulo lunar no llega a mirar a través de la nave: ni hacia abajo ni hacia el otro costado bajo. */
export const lmReach = (d) => d.y > -0.35 && !(d.x < -0.75 && d.y < 0.25);
/** La de la nave de mando va atrás y a un lado: la tapa el propio cilindro cuando la Tierra queda al otro costado. */
export const csmReach = (d) => !(d.z < -0.12 && d.y > -0.3) && d.y < 0.95;
/** Hacia la Tierra desde el lugar de alunizaje, en los ejes de la plataforma: arriba, norte y adelante (al oeste). */
const SITE = { 11: [0.67, 23.47], 12: [-3.01, -23.42], 13: [-3.65, -17.47], 14: [-3.65, -17.47], 15: [26.13, 3.63], 16: [-8.97, 15.5], 17: [20.19, 30.77] };
export function earthFrom(flight) { const [a, b] = (SITE[flight] || SITE[11]).map((x) => x * RAD), c = Math.cos; return [c(a) * c(b), -Math.sin(a) * c(b), Math.sin(b)]; }
