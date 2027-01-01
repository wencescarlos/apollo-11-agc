import * as T from '../../vendor/three.module.min.js';
import { heel, air } from '../sim/rescue.js';
/*
 * El mar alrededor de la cápsula y su rescate. Medidas: dos flotadores de 109 cm y uno de 86 (NASA TN D-7081); colores y forma del collarín,
 * los de la pieza del Apolo 11 que guarda el Smithsonian: naranja, franja roja a un lado y verde al otro, abierto delante de la escotilla.
 */
const { PI, sin, cos, min, max } = Math, cl = (x) => max(0, min(1, x)), ease = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const LIFT = [3.4, 7.85 + 1.36, -18.6];
const mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.75, ...o }), UP = new T.Vector3(0, 1, 0), strapM = mat(0xe6e4dc);
const WAVE = 'float wv(vec2 p){ return .16*sin(p.x*.55+uT*1.1)+.11*sin(p.y*.8-p.x*.25+uT*1.45)+.05*sin(p.x*1.9+p.y*1.3+uT*2.3)+.03*sin(p.y*3.1-p.x*1.7+uT*3.1); }';
export const wave = (x, z, t) => 0.16 * sin(x * 0.55 + t * 1.1) + 0.11 * sin(z * 0.8 - x * 0.25 + t * 1.45) + 0.05 * sin(x * 1.9 + z * 1.3 + t * 2.3);

export function man(suit, skin, mask) {
  const g = new T.Group(), m = mat(suit), b = new T.Mesh(new T.CapsuleGeometry(0.2, 0.38, 4, 10), m), h = new T.Mesh(new T.SphereGeometry(0.135, 14, 10), mat(skin)); h.position.y = 0.48; g.add(b, h);
  for (const s of [-1, 1]) { const a = new T.Mesh(new T.CapsuleGeometry(0.06, 0.42, 3, 6), m); a.position.set(s * 0.25, 0.05, 0.1); a.rotation.set(-0.7, 0, s * 0.25); g.add(a); }
  if (mask) { const q = new T.Mesh(new T.BoxGeometry(0.19, 0.09, 0.06), mat(mask, { roughness: 0.2 })); q.position.set(0, 0.5, 0.11); g.add(q); }
  g.traverse((x) => { if (x.isMesh) x.castShadow = true; }); return g;
}
/** Helicóptero SH-3 Sea King, con el morro hacia +X. */
export function seaKing(dark, n = '66', who = 'NAVY') {
  const g = new T.Group(), white = mat(0xe6e8e6), grey = mat(0x6e7a82), add = (geo, m, x, y, z) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; }, log = (r, l) => new T.CapsuleGeometry(r, l, 8, 20).rotateZ(PI / 2);
  add(log(1.25, 9), white, 0, 0, 0); add(log(1.1, 8), grey, 0, -0.35, 0); add(new T.CylinderGeometry(0.35, 0.95, 6, 14).rotateZ(PI / 2), white, -8.2, 0.55, 0); add(new T.BoxGeometry(1.5, 2.6, 0.2), white, -11, 1.7, 0).rotation.z = 0.35; add(log(0.6, 2.6), grey, 1.4, 1.5, 0); add(new T.SphereGeometry(1.1, 18, 12), mat(0x1a242c, { roughness: 0.2 }), 5, 0.25, 0).scale.set(0.9, 0.7, 1);
  const k = document.createElement('canvas'); k.width = 512; k.height = 128; const x = k.getContext('2d'); x.fillStyle = '#e6e8e6'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#16181a'; x.textBaseline = 'middle'; x.font = '700 92px Arial, sans-serif'; x.fillText(n, 20, 70); x.font = '700 62px Arial, sans-serif'; x.fillText(who, 230, 70); const tx = new T.CanvasTexture(k); tx.colorSpace = T.SRGBColorSpace;
  for (const s of [-1, 1]) { const p = add(new T.PlaneGeometry(5.6, 1.4), mat(0xffffff, { map: tx }), 0, 0.25, s * 1.27); if (s < 0) p.rotation.y = PI; add(log(0.35, 1.5), grey, 1.5, -1.1, s * 1.9); }
  const r = new T.Group(), air1 = new T.MeshBasicMaterial({ color: 0x30363a, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false }); for (let i = 0; i < 5; i++) { const b = new T.Mesh(new T.BoxGeometry(9.2, 0.05, 0.42).translate(4.7, 0, 0), dark); b.rotation.y = i * 2 * PI / 5; r.add(b); } r.add(new T.Mesh(new T.CircleGeometry(9.3, 40).rotateX(-PI / 2), air1)); r.position.set(1, 2.35, 0); g.add(r); const t = new T.Mesh(new T.CircleGeometry(1.6, 24), air1); t.position.set(-11.4, 2.9, 0.4); g.add(t); g.rotor = r; return g;
}

/** Agua con olas. u: tiempo, sol, luz del día, espuma, su radio y el radio de lo que flota. */
export const seaU = () => ({ uT: { value: 0 }, uS: { value: new T.Vector3() }, uD: { value: 1 }, uF: { value: 0 }, uC: { value: 0 }, uR: { value: 2.05 } });
export function seaMesh(u) {
  const m = new T.Mesh(new T.PlaneGeometry(150, 150, 110, 110).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, uniforms: u,
      vertexShader: `uniform float uT; varying vec3 p; varying vec3 w; ${WAVE} void main(){ p=position; float k=1.-smoothstep(30.,70.,length(p.xz)); p.y=wv(p.xz)*k; w=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform float uT,uD,uF,uC,uR; uniform vec3 uS; varying vec3 p; varying vec3 w; ${WAVE}
      float h(vec2 q){ return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5); } float n(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 q=p.xz; float e=.12; float d=length(q),soft=1.-smoothstep(12.,60.,d); vec2 s=vec2(wv(q+vec2(e,0.))-wv(q),wv(q+vec2(0.,e))-wv(q))/e; s+=soft*.35*(vec2(n(q*3.+uT*.8),n(q*3.+40.-uT*.7))-.5)+soft*.22*(vec2(n(q*9.-uT),n(q*9.+17.+uT))-.5);
        vec3 N=normalize(vec3(-s.x,1.,-s.y)),V=normalize(cameraPosition-w),H=normalize(V+uS); float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.),df=max(dot(N,uS),0.);
        vec3 deep=vec3(.012,.085,.15),sky=mix(vec3(.10,.15,.21),vec3(.34,.5,.62),uD); vec3 c=mix(deep*(.35+.9*df+.5*uD),sky*.75,min(fr,.75)); c+=vec3(1.,.9,.72)*pow(max(dot(N,H),0.),160.)*1.3*uD*step(0.,uS.y);
        float f=smoothstep(.9,0.,d-uR+.5*n(q*3.+uT*.6))*.55*(.5+n(q*7.+uT)); f+=uF*smoothstep(1.,0.,abs(d-uC)/2.2)*n(q*2.2+uT)*1.1; c=mix(c,vec3(.85,.92,.95)*(.15+.85*uD),clamp(f,0.,.85)); c*=.06+.94*uD;
        float a=1.-smoothstep(34.,72.,d); if(a<.01) discard; gl_FragColor=vec4(pow(c,vec3(.72)),a); }` })); m.renderOrder = 1; return m;
}
/** El barco, con el costado hacia +Z y el elevador fuera de borda. n: número de la proa. */
function carrier(n, mqf) {
  const g = new T.Group(), grey = mat(0x8a949a), low = mat(0x6d777d), deck = mat(0x4a5054), dark = mat(0x1b2024), red = mat(0x6b2a24), add = (geo, m, x, y, z) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; }, B = (a, b, c) => new T.BoxGeometry(a, b, c);
  const hull = new T.Shape([[-118, -11], [92, -11], [128, 0], [92, 11], [-118, 11]].map((p) => new T.Vector2(...p))), solid = (h, k, m, y) => { const e = new T.ExtrudeGeometry(hull, { depth: h, bevelEnabled: false }); e.rotateX(-PI / 2); e.scale(k, 1, k); return add(e, m, 0, y, 0); };
  solid(1.4, 0.97, red, -1); solid(7.4, 1, grey, 0.4); solid(8.6, 0.985, low, 7.8); add(B(250, 1.1, 32), deck, 0, 17, 0); add(B(250, 0.5, 32.6), grey, 0, 16.3, 0);
  for (let i = 0; i < 9; i++) add(B(15, 5.4, 0.3), dark, -92 + i * 21, 12, 10.95); for (let i = 0; i < 24; i++) add(B(0.5, 0.5, 0.2), dark, -108 + i * 8.4, 4.8, 11.03);
  add(B(34, 9, 7), grey, 22, 22, -11); add(B(16, 6, 6), grey, 20, 29, -11); add(new T.CylinderGeometry(3, 3.6, 9, 16), low, 30, 33, -11); add(new T.CylinderGeometry(0.4, 0.6, 20, 8), low, 15, 40, -11); add(B(7, 2.4, 0.3), low, 15, 47, -11);
  const k = document.createElement('canvas'); k.width = k.height = 256; const x = k.getContext('2d'); x.fillStyle = '#8a949a'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#f2f4f2'; x.strokeStyle = '#15181a'; x.lineWidth = 10; x.font = '700 200px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText(n, 128, 138); x.fillText(n, 128, 138); const tx = new T.CanvasTexture(k); tx.colorSpace = T.SRGBColorSpace; const m = mat(0xffffff, { map: tx }); add(new T.PlaneGeometry(6.4, 6.4), m, 60, 4, 11.06); add(new T.PlaneGeometry(7, 7), m, 22, 22.4, -7.45);
  // elevador del costado, a la altura del hangar, con la boca abierta detrás
  add(B(24, 0.7, 13), deck, 0, 7.5, 17.4); add(B(24, 0.35, 13.1), grey, 0, 7.1, 17.4); add(B(25, 7.8, 0.5), dark, 0, 12, 10.9); for (const s of [-1, 1]) { add(B(0.5, 9.5, 0.5), grey, s * 12, 12, 11.4); for (let i = 0; i < 7; i++) add(B(0.05, 1.1, 0.05), strapM, s * 11.9, 8.4, 11.6 + i * 2); add(B(0.05, 0.05, 12), strapM, s * 11.9, 8.9, 17.4); }
  for (let i = 0; i < 9; i++) { const q = man(i % 3 ? 0x2d3c55 : 0xf1f2ee, 0xc99a78); q.position.set((i - 4) * 2.1 + (i % 2) * 0.6, 8.42, 12.4 + (i % 3) * 0.5); g.add(q); }
  if (mqf) { const t = new T.Group(), al = mat(0xd5dade, { metalness: 0.75, roughness: 0.28 }); const b = new T.Mesh(new T.CapsuleGeometry(1.3, 8.2, 8, 20).rotateZ(PI / 2), al); b.scale.set(1, 1, 0.95); b.castShadow = true; t.add(b); for (const u of [-2.6, 2.6]) { const w = new T.Mesh(B(1.3, 0.62, 0.1), mat(0x20282e, { roughness: 0.2 })); w.position.set(u, 0.35, 1.2); t.add(w); } const bar = new T.Mesh(B(10.5, 0.25, 2.3), low); bar.position.y = -1.35; t.add(bar); t.position.set(-6.3, 9.4, 15.4); t.rotation.y = 0.42; g.add(t); }
  return g;
}
export class SplashView {
  constructor() {
    const G = (this.g = new T.Group()); this.u = seaU();
    this.at = new T.Vector4(); this.sea = seaMesh(this.u); G.add(this.sea);
    // lo que va sujeto a la cápsula
    const K = (this.k = new T.Group()), orange = mat(0xe8683c), strap = mat(0xf3efe6), dark = mat(0x15171a), steel = mat(0x9aa0a4, { metalness: 0.5, roughness: 0.4 }); G.add(K);
    this.bags = [[0.66, 2.62, 0.1, 0.546], [-0.66, 2.62, 0.1, 0.546], [0, 2.6, -0.72, 0.43]].map(([x, y, z, r]) => { const b = new T.Group(), s = new T.Mesh(new T.SphereGeometry(r, 28, 18), orange); s.castShadow = true; b.add(s); for (let i = 0; i < 4; i++) { const t = new T.Mesh(new T.TorusGeometry(r * 1.004, 0.014, 5, 36), strap); t.rotation.y = i * PI / 4; b.add(t); } b.home = [x, y, z]; K.add(b); return b; });
    const loop = new T.Mesh(new T.TorusGeometry(0.3, 0.025, 6, 20, PI), steel); loop.position.y = 2.45; K.add(loop, new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.55, 5).translate(0.3, 2.46, 0.45), steel)); this.lamp = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); this.lamp.position.set(0.3, 2.75, 0.45); K.add(this.lamp);
    // escotilla lateral: el cono se inclina 28,6 grados
    const H = new T.Group(); H.position.set(0, 0.8, 1.27); H.rotation.x = -0.5; const hole = new T.Mesh(new T.BoxGeometry(0.86, 0.78, 0.02), dark); hole.position.z = -0.01; H.add(hole); this.door = new T.Group(); this.door.position.set(-0.45, 0, 0.02); const dm = new T.Mesh(new T.BoxGeometry(0.9, 0.82, 0.06), mat(0x6f6257)); dm.position.x = 0.45; const pane = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.02, 20).rotateX(PI / 2), mat(0x0b0d10, { roughness: 0.15 })); pane.position.set(0.45, 0.12, 0.035); this.door.add(dm, pane); H.add(this.door); K.add(H);
    // collarín: dos mitades, con el hueco delante de la escotilla (+Z)
    const C = (this.collar = new T.Group()), gap = 0.36, arc = PI - gap - 0.06;
    for (const [s, col] of [[1, 0xc3222c], [-1, 0x1d8a5e]]) {
      // el toro recorre ángulos de 0 a «arc» en XZ; se coloca cada mitad a un lado del eje de la escotilla
      const a0 = s > 0 ? PI / 2 - gap - arc : PI / 2 + gap, tube = (R, r) => { const g = new T.TorusGeometry(R, r, 12, 40, arc); g.rotateX(PI / 2); g.rotateY(-a0); return g; };
      for (const m of [new T.Mesh(tube(2.26, 0.34), orange), new T.Mesh(tube(2.57, 0.06), mat(col))]) { m.castShadow = m.receiveShadow = true; C.add(m); }
      for (const a of [a0, a0 + arc]) { const q = new T.Mesh(new T.SphereGeometry(0.34, 14, 10), orange); q.position.set(2.26 * cos(a), 0, 2.26 * sin(a)); C.add(q); }
    }
    for (let i = 0; i < 6; i++) { const a = PI / 2 + 0.75 + i * 0.96, m = new T.Mesh(new T.BoxGeometry(0.07, 1.05, 0.02), strap); m.position.set(1.83 * cos(a), 0.36, 1.83 * sin(a)); m.rotation.y = PI / 2 - a; m.rotateX(-0.5); C.add(m); } C.position.y = -0.42; K.add(C);
    // balsa, buceadores y paracaídas caídos sobre el agua
    const R = (this.raft = new T.Group()), ring = new T.Mesh(new T.TorusGeometry(1.35, 0.27, 12, 36).rotateX(PI / 2), mat(0xe9742a)), floor = new T.Mesh(new T.CircleGeometry(1.35, 32).rotateX(-PI / 2), mat(0x2a2c2e)); ring.castShadow = true; floor.position.y = -0.05; R.add(ring, floor); G.add(R);
    this.div = [0, 1, 2].map(() => { const g = man(0x1d2126, 0xc99a78, 0x8fd0e6); G.add(g); return g; });
    this.ch = [0, 1, 2].map(() => { const g = new T.CircleGeometry(7, 24).toNonIndexed(), c = [], o = new T.Color(); for (let i = 0; i < g.attributes.position.count / 3; i++) { o.set(i % 4 < 2 ? 0xe0592a : 0xf3f1ec); for (let j = 0; j < 3; j++) c.push(o.r, o.g, o.b); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.rotateX(-PI / 2); const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.9, transparent: true })); m.renderOrder = 2; G.add(m); return m; });
    this.crane = new T.Group(); G.add(this.crane); const yel = mat(0xc9a227); this.boom = new T.Group(); for (const s of [-1, 1]) for (const u of [0, 1]) { const b = new T.Mesh(new T.BoxGeometry(0.16, 0.16, 27).translate(0, 0, 13.5), yel); b.position.set(s * 0.55, u * 0.9, 0); b.castShadow = true; this.boom.add(b); } for (let i = 0; i < 14; i++) { const b = new T.Mesh(new T.BoxGeometry(0.09, 0.09, 2.3), yel); b.position.set((i % 2 ? 1 : -1) * 0.55, 0.45, 1 + i * 1.9); b.rotation.x = i % 2 ? 0.42 : -0.42; this.boom.add(b); } const mast = new T.Mesh(new T.CylinderGeometry(0.9, 1.2, 7, 14), yel); mast.position.y = -3; this.crane.add(this.boom, mast);
    this.cable = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 1, 6), dark); this.haul = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 1, 5), strap); G.add(this.cable, this.haul);
    this.heli = seaKing(dark); G.add(this.heli); this.rope = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 1, 5), dark); this.net = new T.Mesh(new T.CylinderGeometry(0.55, 0.45, 0.9, 12, 1, true), new T.MeshBasicMaterial({ color: 0xe9742a, wireframe: true })); G.add(this.rope, this.net);
  }
  /** Coloca todo. cmg: la cápsula. y: altura del agua. Devuelve la distancia de cámara que conviene. */
  draw(R, cmg, y, t, sun, day) {
    const { S, T: q } = R, G = this.g, W = (x, z) => wave(x, z, t); G.visible = true; G.position.y = y; this.u.uT.value = t; this.u.uS.value.copy(sun).normalize(); this.u.uD.value = day; this.u.uC.value = 2 + q * 2.6; this.u.uF.value = q < 9 ? 1 - q / 9 : 0;
    // actitud: se vuelca de lado y el morro queda hacia abajo
    const a = heel(R) * PI / 180, up = 1 - cl((a * 180 / PI - 6) / 114), firm = S.collar ? ease(S.collar - 60, S.collar, q) : 0, sw = 1 - 0.55 * firm, yaw = 0.35, rot = (x, yy, z, g) => new T.Quaternion().setFromAxisAngle(new T.Vector3(x, yy, z).normalize(), g);
    cmg.quaternion.copy(rot(0, 1, 0, yaw)).multiply(rot(0.25, 0, 1, -a + sin(t * 0.9) * 0.07 * sw)).multiply(rot(1, 0, 0, sin(t * 0.7 + 1) * 0.08 * sw)); cmg.position.set(0, y + W(0, 0) * 0.9 + 0.1 + 0.4 * up + 0.1 * firm, 0); this.k.quaternion.copy(cmg.quaternion); this.k.position.copy(cmg.position); this.k.position.y -= y;
    const f = air(R), k = Math.cbrt(f); this.bags.forEach((b) => { b.visible = f > 0.005; b.scale.set(0.25 + 0.75 * k, max(0.08, k), 0.25 + 0.75 * k); const m = 0.45 + 0.55 * k; b.position.set(b.home[0] * m, 2.1 + (b.home[1] - 2.1) * k, b.home[2] * m); });
    const ci = S.collar ? ease(S.collar - 75, S.collar, q) : 0; this.lamp.visible = t % 1.5 < 0.12; this.collar.visible = !!S.collar && q > S.collar - 110; this.collar.scale.set(0.93 + 0.07 * ci, 0.12 + 0.88 * ci, 0.93 + 0.07 * ci); this.door.rotation.y = S.hatch ? -2.1 * ease(S.hatch, S.hatch + 8, q) : 0;
    const front = new T.Vector3(sin(yaw), 0, cos(yaw)), side = new T.Vector3(cos(yaw), 0, -sin(yaw)), put = (o, fz, sx, dy) => { o.position.copy(front).multiplyScalar(fz).addScaledVector(side, sx); o.position.y = W(o.position.x, o.position.z) + dy; };
    const ri = S.raft ? ease(S.raft - 50, S.raft, q) : 0; this.raft.visible = ri > 0.01; put(this.raft, 4.15, 0, 0.14); this.raft.rotation.set(W(2, 4) * 0.5, yaw, W(4, 2) * 0.5); this.raft.scale.set(1.25 * (0.3 + 0.7 * ri), 0.2 + 0.8 * ri, 0.92 * (0.3 + 0.7 * ri));
    // helicóptero: llega, suelta a los buceadores, se aparta, y vuelve a por la tripulación
    const h = this.heli, lift = S.hatch ? max(S.hatch + 90, S.ship - 900) : 1e9, gone = S.ship ? S.ship - 420 : 1e9; let near = 0; h.visible = !!S.swim && q > S.swim - 40;
    if (h.visible) { const inn = ease(S.swim - 40, S.swim - 4, q), out = ease(S.swim + 30, S.swim + 70, q) * (1 - ease(lift - 120, lift, q)), bye = ease(gone, gone + 130, q); near = inn * (1 - out) * (1 - bye); h.position.set(-9 * inn - 95 * (1 - inn) - 34 * out + 130 * bye, 8.6 + 8 * out + 16 * (1 - inn) + 18 * bye + sin(t * 0.8) * 0.2, -5 - 18 * out - 40 * (1 - inn) - 50 * bye + 5 * ease(lift - 60, lift, q)); h.rotation.set(0, 0.25 - 0.5 * bye, -0.12 * (1 - inn) - 0.14 * bye + sin(t * 0.6) * 0.02); h.rotor.rotation.y = t * 17; h.visible = bye < 0.99; } this.near = near;
    this.div.forEach((d, i) => { const e = q - (S.swim + i * 5); d.visible = !!S.swim && e > 0; if (!d.visible) return; const p = new T.Vector3(-7 - i, 0, -4).lerp(front.clone().applyAxisAngle(UP, [2.4, -2.3, 0.75][i]).multiplyScalar(3.05), ease(3, 40 + i * 8, e)), fall = e < 1.25 ? 7.6 - 4.9 * e * e : 0; d.position.set(p.x, fall > 0 ? fall : W(p.x, p.z) + 0.02, p.z); d.rotation.set(0, Math.atan2(-p.x, -p.z), 0); });
    if (!this.crew || this.crew.grey !== !!S.grey) { if (this.crew) G.remove(...this.crew); this.crew = [0, 1, 2].map(() => (S.grey ? man(0x6d7468, 0x6d7468, 0x1c1f20) : man(0xe9eaea, 0xc99a78))); G.add(...this.crew); this.crew.grey = !!S.grey; }
    let hoist = null; const hook = new T.Vector3(h.position.x + 1, h.position.y - 1.6, h.position.z + 1.3); this.crew.forEach((m, i) => { const e = S.hatch ? q - S.hatch - 15 - i * 14 : -1, u = lift + i * 90, b = ease(u, u + 60, q), o = ease(0, 12, e); m.visible = e > 0 && b < 1; if (!m.visible) return; put(m, 1.9 + 2.1 * o, (i - 1) * 0.75 * o, 0.77 - 0.35 * o); m.rotation.y = yaw + (i - 1) * 0.5; if (q > u - 25) { m.position.lerp(hook, b); hoist = m.position; } });
    this.rope.visible = this.net.visible = !!hoist && h.visible; if (hoist) { const from = new T.Vector3(hoist.x, hoist.y + 0.5, hoist.z), v = new T.Vector3(hook.x, hook.y + 0.7, hook.z).sub(from), l = max(0.05, v.length()); this.net.position.copy(hoist); this.rope.position.copy(from).addScaledVector(v, 0.5); this.rope.scale.y = l; this.rope.quaternion.setFromUnitVectors(UP, v.normalize()); }
    // el barco se arrima, los buceadores enganchan el cable y la grúa deja la cápsula en el elevador
    this.wide = 0; this.at.set(0, 0, 0, 0); if (S.lift && q > S.dock - 260) {
      if (!this.boat || this.boat.n !== S.hull) { if (this.boat) G.remove(this.boat); this.boat = carrier(S.hull, S.mqf); this.boat.n = S.hull; G.add(this.boat); } const B = this.boat, inn = ease(S.dock - 260, S.hook - 120, q), zs = -35.4 - 190 * (1 - inn); B.visible = true; B.position.set(-330 * (1 - inn) ** 1.5, sin(t * 0.5) * 0.12, zs); B.rotation.set(sin(t * 0.42) * 0.004, 0, 0); this.wide = ease(S.dock - 200, S.hook - 120, q);
      const up1 = ease(S.lift, S.lift + 50, q), over = ease(S.lift + 45, S.lift + 95, q), dn = ease(S.lift + 92, S.deck, q), yc = cmg.position.y - y, px = LIFT[0] * over, pz = LIFT[2] * over, py = yc + (13.5 - yc) * up1 + (LIFT[1] - 13.5) * dn, sw1 = sin(t * 1.1) * 0.05 * up1 * (1 - dn);
      if (up1 > 0) { cmg.position.set(px, y + py, pz); const flat = rot(0, 1, 0, yaw).multiply(rot(0, 0, 1, sw1)); cmg.quaternion.slerp(flat, min(1, up1 * 4)); this.k.quaternion.copy(cmg.quaternion); this.k.position.set(px, py, pz); this.at.set(px, (py - yc) * (1 - 0.4 * (1 - over)), pz, over); }
      const cr = this.crane; cr.visible = true; cr.position.set(B.position.x + 15, B.position.y + 24, B.position.z + 12); const tip = new T.Vector3(px + sin(t * 0.7) * 0.05, 31, pz), d = tip.clone().sub(cr.position), aim = new T.Vector3(40, 30, 6), sl = ease(S.hook - 130, S.hook - 30, q), v = aim.sub(new T.Vector3(15, 24, 12)).lerp(d, sl); this.boom.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), v.clone().normalize()); this.boom.scale.z = v.length() / 27;
      const link = (m, a, b) => { const w = b.clone().sub(a), l = max(0.05, w.length()); m.visible = true; m.position.copy(a).addScaledVector(w, 0.5); m.scale.y = l; m.quaternion.setFromUnitVectors(UP, w.normalize()); }, end = cr.position.clone().add(v), nose = new T.Vector3(0, 2.78, 0).applyQuaternion(cmg.quaternion).add(this.k.position), low = ease(S.hook - 60, S.hook, q); link(this.cable, end, sl > 0.98 ? end.clone().lerp(nose, 0.25 + 0.75 * low) : end.clone().add(new T.Vector3(0, -6, 0)));
      if (q > S.dock + 120 && up1 < 0.5) link(this.haul, new T.Vector3(B.position.x - 8, 8, B.position.z + 23.6), this.k.position.clone().add(new T.Vector3(-1, 0.4, -1.6))); else this.haul.visible = false; if (up1 > 0) this.u.uF.value = 0.5 * (1 - over); this.u.uC.value = up1 > 0 ? 1.5 : this.u.uC.value;
      if (inn > 0.3) this.raft.visible = false; this.div.forEach((d1, i) => { if (q > S.lift + 20) { d1.position.x += 3 * (i - 1); d1.position.z += 2.5; } });
    } else { if (this.boat) this.boat.visible = false; this.crane.visible = this.cable.visible = this.haul.visible = false; }
    this.ch.forEach((m, i) => { const o = ease(0.5, 9, q), fade = 1 - ease(90, 170, q); m.visible = fade > 0.01; if (!m.visible) return; m.position.set(-10 - 3 * o - q * 0.06 - i * 2.4, 0.16 + 9 * (1 - o) ** 2, -5 + i * 6.5); m.scale.set(0.55 + 0.45 * o, 1, 0.5 + 0.3 * o); m.rotation.set((1 - o) * 0.9, i * 1.1, (1 - o) * 0.8 + sin(t + i) * 0.02); m.material.opacity = fade; });
    return 12.5 + 9 * near + (ri > 0 ? 2.5 : 0) + (14 - 9 * this.at.w) * this.wide;
  }
}
