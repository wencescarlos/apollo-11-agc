import * as T from '../../vendor/three.module.min.js';
import { heel, air } from '../sim/rescue.js';
/*
 * El mar alrededor de la cápsula y su rescate. Medidas: dos flotadores de 109 cm y uno de 86 (NASA TN D-7081); colores y forma del collarín,
 * los de la pieza del Apolo 11 que guarda el Smithsonian: naranja, franja roja a un lado y verde al otro, abierto delante de la escotilla.
 */
const { PI, sin, cos, min, max } = Math, cl = (x) => max(0, min(1, x)), ease = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mat = (color, o) => new T.MeshStandardMaterial({ color, roughness: 0.75, ...o }), UP = new T.Vector3(0, 1, 0);
const WAVE = 'float wv(vec2 p){ return .16*sin(p.x*.55+uT*1.1)+.11*sin(p.y*.8-p.x*.25+uT*1.45)+.05*sin(p.x*1.9+p.y*1.3+uT*2.3)+.03*sin(p.y*3.1-p.x*1.7+uT*3.1); }';
const wave = (x, z, t) => 0.16 * sin(x * 0.55 + t * 1.1) + 0.11 * sin(z * 0.8 - x * 0.25 + t * 1.45) + 0.05 * sin(x * 1.9 + z * 1.3 + t * 2.3);

function man(suit, skin, mask) {
  const g = new T.Group(), m = mat(suit), b = new T.Mesh(new T.CapsuleGeometry(0.2, 0.38, 4, 10), m), h = new T.Mesh(new T.SphereGeometry(0.135, 14, 10), mat(skin)); h.position.y = 0.48; g.add(b, h);
  for (const s of [-1, 1]) { const a = new T.Mesh(new T.CapsuleGeometry(0.06, 0.42, 3, 6), m); a.position.set(s * 0.25, 0.05, 0.1); a.rotation.set(-0.7, 0, s * 0.25); g.add(a); }
  if (mask) { const q = new T.Mesh(new T.BoxGeometry(0.19, 0.09, 0.06), mat(mask, { roughness: 0.2 })); q.position.set(0, 0.5, 0.11); g.add(q); }
  g.traverse((x) => { if (x.isMesh) x.castShadow = true; }); return g;
}
/** Helicóptero SH-3 Sea King, con el morro hacia +X. */
function seaKing(dark) {
  const g = new T.Group(), white = mat(0xe6e8e6), grey = mat(0x6e7a82), add = (geo, m, x, y, z) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; }, log = (r, l) => new T.CapsuleGeometry(r, l, 8, 20).rotateZ(PI / 2);
  add(log(1.25, 9), white, 0, 0, 0); add(log(1.1, 8), grey, 0, -0.35, 0); add(new T.CylinderGeometry(0.35, 0.95, 6, 14).rotateZ(PI / 2), white, -8.2, 0.55, 0); add(new T.BoxGeometry(1.5, 2.6, 0.2), white, -11, 1.7, 0).rotation.z = 0.35; add(log(0.6, 2.6), grey, 1.4, 1.5, 0); add(new T.SphereGeometry(1.1, 18, 12), mat(0x1a242c, { roughness: 0.2 }), 5, 0.25, 0).scale.set(0.9, 0.7, 1);
  const k = document.createElement('canvas'); k.width = 512; k.height = 128; const x = k.getContext('2d'); x.fillStyle = '#e6e8e6'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#16181a'; x.textBaseline = 'middle'; x.font = '700 92px Arial, sans-serif'; x.fillText('66', 20, 70); x.font = '700 62px Arial, sans-serif'; x.fillText('NAVY', 230, 70); const tx = new T.CanvasTexture(k); tx.colorSpace = T.SRGBColorSpace;
  for (const s of [-1, 1]) { const p = add(new T.PlaneGeometry(5.6, 1.4), mat(0xffffff, { map: tx }), 0, 0.25, s * 1.27); if (s < 0) p.rotation.y = PI; add(log(0.35, 1.5), grey, 1.5, -1.1, s * 1.9); }
  const r = new T.Group(), air1 = new T.MeshBasicMaterial({ color: 0x30363a, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false }); for (let i = 0; i < 5; i++) { const b = new T.Mesh(new T.BoxGeometry(9.2, 0.05, 0.42).translate(4.7, 0, 0), dark); b.rotation.y = i * 2 * PI / 5; r.add(b); } r.add(new T.Mesh(new T.CircleGeometry(9.3, 40).rotateX(-PI / 2), air1)); r.position.set(1, 2.35, 0); g.add(r); const t = new T.Mesh(new T.CircleGeometry(1.6, 24), air1); t.position.set(-11.4, 2.9, 0.4); g.add(t); g.rotor = r; return g;
}

export class SplashView {
  constructor() {
    const G = (this.g = new T.Group()); this.u = { uT: { value: 0 }, uS: { value: new T.Vector3() }, uD: { value: 1 }, uF: { value: 0 }, uC: { value: 0 } };
    this.sea = new T.Mesh(new T.PlaneGeometry(150, 150, 110, 110).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, uniforms: this.u,
      vertexShader: `uniform float uT; varying vec3 p; varying vec3 w; ${WAVE} void main(){ p=position; float k=1.-smoothstep(30.,70.,length(p.xz)); p.y=wv(p.xz)*k; w=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform float uT,uD,uF,uC; uniform vec3 uS; varying vec3 p; varying vec3 w; ${WAVE}
      float h(vec2 q){ return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5); } float n(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 q=p.xz; float e=.12; float d=length(q),soft=1.-smoothstep(12.,60.,d); vec2 s=vec2(wv(q+vec2(e,0.))-wv(q),wv(q+vec2(0.,e))-wv(q))/e; s+=soft*.35*(vec2(n(q*3.+uT*.8),n(q*3.+40.-uT*.7))-.5)+soft*.22*(vec2(n(q*9.-uT),n(q*9.+17.+uT))-.5);
        vec3 N=normalize(vec3(-s.x,1.,-s.y)),V=normalize(cameraPosition-w),H=normalize(V+uS); float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.),df=max(dot(N,uS),0.);
        vec3 deep=vec3(.012,.085,.15),sky=mix(vec3(.10,.15,.21),vec3(.34,.5,.62),uD); vec3 c=mix(deep*(.35+.9*df+.5*uD),sky*.75,min(fr,.75)); c+=vec3(1.,.9,.72)*pow(max(dot(N,H),0.),160.)*1.3*uD*step(0.,uS.y);
        float f=smoothstep(.9,0.,d-2.05+.5*n(q*3.+uT*.6))*.55*(.5+n(q*7.+uT)); f+=uF*smoothstep(1.,0.,abs(d-uC)/2.2)*n(q*2.2+uT)*1.1; c=mix(c,vec3(.85,.92,.95)*(.15+.85*uD),clamp(f,0.,.85)); c*=.06+.94*uD;
        float a=1.-smoothstep(34.,72.,d); if(a<.01) discard; gl_FragColor=vec4(pow(c,vec3(.72)),a); }` })); this.sea.renderOrder = 1; G.add(this.sea);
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
    this.ch.forEach((m, i) => { const o = ease(0.5, 9, q), fade = 1 - ease(90, 170, q); m.visible = fade > 0.01; if (!m.visible) return; m.position.set(-10 - 3 * o - q * 0.06 - i * 2.4, 0.16 + 9 * (1 - o) ** 2, -5 + i * 6.5); m.scale.set(0.55 + 0.45 * o, 1, 0.5 + 0.3 * o); m.rotation.set((1 - o) * 0.9, i * 1.1, (1 - o) * 0.8 + sin(t + i) * 0.02); m.material.opacity = fade; });
    return 12.5 + 9 * near + (ri > 0 ? 2.5 : 0);
  }
}
