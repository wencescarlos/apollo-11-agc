import * as T from '../../vendor/three.module.min.js';
import { OMEGA, MU_MOON } from '../sim/lm.js';
import { rotateBasis, tmv, unit, dot, cross, mulS, add, sub, len } from '../sim/math.js';
import { View } from './view.js';
import { Surface } from './surface.js';
import { EarthView, reticle } from './earthview.js';
import { lmAntennas, landingRadar, csmAntenna, turn, inside, lmReach, csmReach, earthFrom } from './antennas.js';
import { Ground, SITE } from '../sim/ground.js';

/*
 * Escena en 3D. El origen es el centro de masas de la nave; el eje Y apunta hacia arriba,
 * X al norte y -Z en el sentido de avance. Así todo lo cercano tiene precisión de sobra.
 */
const V = (v) => new T.Vector3(v[1], v[0], -v[2]);
const SUN = unit([0.2, 0.06, -0.978]);                 // Sol a unos 11 grados sobre el horizonte este
const L3 = V(SUN), LON = -0.55;
const { PI, sin, cos, min, max, sqrt, exp, hypot } = Math;
const rnd = ((s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296))(1969);

// ---- Suelo: cráteres calculados en la tarjeta gráfica ------------------------------------------
const OCT = 18;
/* Relieve medido: altura, pendientes y luz (albedo por sombra), con tres mallas que se funden en los bordes */
const RELIEF = `uniform sampler2D uT0,uT1,uT2; uniform vec4 uL0,uL1,uL2; uniform vec2 uS0,uS1,uS2,uPos; uniform float uTer;
vec4 lev(sampler2D s,vec4 L,vec2 z,vec2 p){ return texture2D(s,((p-L.xy)*L.z+.5)/z); }
float edge(vec4 L,vec2 z,vec2 p){ vec2 q=abs(p)*L.z*2./z; return 1.-smoothstep(.8,.97,max(q.x,q.y)); }
vec4 relief(vec2 d){ vec2 p=uPos+d; vec4 v=lev(uT0,uL0,uS0,p); float e=edge(uL1,uS1,p); if(e>0.) v=mix(v,lev(uT1,uL1,uS1,p),e); if(uTer>1.){ e=edge(uL2,uS2,p); if(e>0.) v=mix(v,lev(uT2,uL2,uS2,p),e); } return v; }
float cell(vec2 d){ vec2 p=uPos+d; float c=mix(1./uL0.z,1./uL1.z,edge(uL1,uS1,p)); return uTer>1.?mix(c,1./uL2.z,edge(uL2,uS2,p)):c; }`;
const GROUND_V = `
uniform float uAlt, uR, uMin, uMax, uHg, uYaw, uSpan; uniform vec2 uCam; varying vec2 vP; varying vec3 vW;
${RELIEF}
void main(){ float t=position.y; float r=t<=0.?0.:uMin*pow(uMax/uMin,t); float an=uYaw+position.x*uSpan; vP=uCam+vec2(sin(an),-cos(an))*r; float ds=length(vP);
  float hh=uTer>0.?mix(uHg,relief(vP).x,smoothstep(20.,110.,ds)):0.; vec3 w=vec3(vP.x,-uAlt-ds*ds/(2.*uR)+hh,-vP.y); vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position.z=0.; }`;
const GROUND_F = `
precision highp float; varying vec2 vP; varying vec3 vW;
uniform vec4 uOff[${OCT}]; uniform vec3 uSun; uniform vec2 uHit; uniform vec4 uPit; uniform float uCrash, uGlow, uAlt;
${RELIEF}
vec4 h4(vec2 p,float s){ vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)+s*.317); q+=dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); 
  float a=h4(mod(i,256.),3.).x,b=h4(mod(i+vec2(1,0),256.),3.).x,c=h4(mod(i+vec2(0,1),256.),3.).x,d=h4(mod(i+1.,256.),3.).x; return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
/* gradiente analítico del ruido: cuatro lecturas en vez de doce */
vec2 vg(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),du=6.*f*(1.-f);
  float a=h4(mod(i,256.),3.).x,b=h4(mod(i+vec2(1,0),256.),3.).x,c=h4(mod(i+vec2(0,1),256.),3.).x,d=h4(mod(i+1.,256.),3.).x; float k=a-b-c+d; return du*vec2(b-a+k*u.y,c-a+k*u.x); }
vec2 bowl(vec2 d,float r,float k){ float l=length(d)+1e-6,t=l/r; if(t>1.8) return vec2(0.);
  // cuenco: pendiente máxima cerca del borde; fuera, un reborde suave que decae
  float g=t<1.?.62*sin(3.14159*pow(t,1.7)):-.17*sin(3.14159*(t-1.)/.8)*(1.8-t)*1.2; return d/l*g*k; }
void main(){
  vec2 dx=dFdx(vP),dy=dFdy(vP); float lx=length(dx),ly=length(dy); float px=max(pow(max(lx,ly),.62)*pow(min(lx,ly)+1e-6,.38),1e-5); vec2 g=vec2(0.); float alb=1., cl=1e9, lit=1.; if(uTer>0.){ vec4 q=relief(vP); g=q.yz; lit=q.w; cl=cell(vP); }
  for(int l=0;l<${OCT};l++){ float c=uOff[l].z; float w=smoothstep(1.6,6.,c*.2/px)*(1.-smoothstep(1.5,4.,c/cl)); if(w<=0.) continue;
    vec2 p=vP/c+uOff[l].xy; float s=float(l);
    for(int j=0;j<2;j++){ vec2 q=p+(j==0?vec2(0.):vec2(.5,.5)); vec2 id=mod(floor(q),256.); vec4 h=h4(id,s+float(j)*7.); if(h.w<.5){
      float r=.05+.21*h.z*h.z*h.z; vec2 ct=(h.xy-.5)*(1.-3.5*r); vec2 d=fract(q)-.5-ct; float fresh=h.w/.5; fresh*=fresh; g+=bowl(d,r,(.22+.78*fresh))*w;
      float t=length(d)/r; alb+=w*.22*smoothstep(.6,.9,fresh)*smoothstep(1.8,.8,t); } }
    g+=w*.034*vg(p*2.7); }
  if(uPit.z>0.){ vec2 d=vP-uPit.xy; float t=length(d)/uPit.z; g+=bowl(d,uPit.z,.22+.78*uPit.w); alb+=.16*smoothstep(1.8,.8,t); }
  if(uCrash>0.){ vec2 d=vP-uHit; float r=uCrash; g+=bowl(d,r,1.1); float l=length(d); float a=atan(d.x,d.y); float ray=vn(vec2(a*9.+40.,3.))*vn(vec2(a*23.+90.,1.)); alb*=mix(1.,.42+.9*ray,exp(-l/(r*4.))); }
  alb*=.86+.28*vn(vP/uOff[10].z+uOff[10].xy)+.1*vn(vP/uOff[6].z+uOff[6].xy);
  vec3 n=normalize(vec3(-g.x,1.,g.y)); vec3 v=normalize(cameraPosition-vW); float nl=max(dot(n,uSun),0.);
  alb*=lit; float b=pow(nl/.2,.85)*.33; b=b/(1.+b*.75)*1.3; b+=.2*pow(max(dot(v,uSun),0.),10.)*nl/.2*.6;
  b+=.012+uGlow*exp(-dot(vP,vP)/(12.+uAlt*uAlt*.9))*.55*max(n.y,0.);
  float gr=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5)-.5; b*=alb; b=b<.45?b:.45+.36*(1.-exp((.45-b)/.36)); vec3 col=vec3(1.02,.985,.93)*b+gr*.012;
  gl_FragColor=vec4(pow(max(col,0.),vec3(.88)),1.); }`;
/** Sectores del suelo: pocos en el abanico de delante, que con triángulos finos la tarjeta repite cálculo en los bordes, y más si se ve el círculo entero. */
const FAN = 28, RING = 220;
function groundGeo(S) {
  const R = 220, p = [], ix = [];
  for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) { p.push(j / S * 2 - 1, i / R, 0); }
  for (let i = R - 1; i >= 0; i--) for (let j = 0; j < S; j++) { // de lejos a cerca: las montañas se tapan entre sí
    const a = i * (S + 1) + j, b = a + S + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}

// ---- Texturas dibujadas -----------------------------------------------------------------------
export function canvasTex(w, h, f, srgb) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; }
const crinkle = () => canvasTex(256, 256, (g, w) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); for (let i = 0; i < 420; i++) { const x = rnd() * w, y = rnd() * w, r = 8 + rnd() * 30, v = 70 + rnd() * 130 | 0; for (const ox of [0, -w]) for (const oy of [0, -w]) { g.fillStyle = `rgba(${v},${v},${v},.55)`; g.beginPath(); for (let k = 0; k < 3; k++) { const a = i + k * 2.1; g.lineTo(x + ox + cos(a) * r, y + oy + sin(a) * r * 0.7); } g.fill(); } } });
const panels = () => canvasTex(256, 256, (g, w) => { g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, w, w); g.strokeStyle = '#4a4a4a'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const v = 165 + rnd() * 50 | 0; g.fillStyle = `rgb(${v},${v},${v})`; const x = (rnd() * 4 | 0) * 64, y = (rnd() * 4 | 0) * 64, a = 64 * (1 + (rnd() * 2 | 0)), b = 64 * (1 + (rnd() * 2 | 0)); g.fillRect(x, y, a, b); g.strokeRect(x, y, a, b); } g.fillStyle = '#555'; for (let i = 0; i < 256; i += 8) for (const k of [3, 67, 131, 195]) { g.fillRect(i, k, 2, 2); g.fillRect(k, i, 2, 2); } });
const earthTex = () => canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#1c4f9c'; g.fillRect(0, 0, w, h); const blob = (n, c, sx, sy, r) => { for (let i = 0; i < n; i++) { g.fillStyle = c; g.beginPath(); g.ellipse(sx + (rnd() - 0.5) * r * 2, sy + (rnd() - 0.5) * r, 6 + rnd() * 20, 4 + rnd() * 12, rnd() * 3, 0, 7); g.fill(); } }; blob(40, '#8a7442', 130, 110, 50); blob(26, '#5f7a45', 330, 120, 45); blob(30, '#9b8350', 400, 80, 40); g.fillStyle = '#f4f8ff'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 20, w, 20); for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.45})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 50, 2 + rnd() * 7, (rnd() - 0.5) * 0.9, 0, 7); g.fill(); } }, true);
/**
 * Mancha redonda y suave, calculada punto a punto. No se dibuja en un lienzo: Safari añade ruido a los lienzos para que no se pueda rastrear a
 * nadie, y en las zonas casi transparentes ese ruido se veía como motas de colores.
 */
const roundTex = (n, f) => { const d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = (y * n + x) * 4, r = hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2); d[q] = d[q + 1] = d[q + 2] = 255; d[q + 3] = r >= 1 ? 0 : max(0, min(255, f(r) * 255 + ((x * 7 + y * 13) % 8) / 8)); } const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };
const softTex = () => roundTex(64, (r) => (r < 0.35 ? 1 - r / 0.35 * 0.58 : 0.42 * (1 - (r - 0.35) / 0.65)));
/** El Sol sin atmósfera: un disco de medio grado y el destello del objetivo de la cámara. */
const sunTex = () => roundTex(512, (r) => (r < 0.026 ? 1 : (0.75 * exp(-(r - 0.026) * 34) + 0.2 * exp(-r * 9) + 0.05 * exp(-r * 3)) * (1 - r) ** 2));

// ---- Construcción de modelos, agrupando por material -------------------------------------------
export class Kit {
  constructor() { this.b = new Map(); }
  add(mat, geo, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), new T.Vector3(...scl)));
    if (!this.b.has(mat)) this.b.set(mat, []); this.b.get(mat).push(g); return this;
  }
  /** Tubo entre dos puntos. */
  rod(mat, a, b, r, n = 6) {
    const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), e = new T.Euler().setFromQuaternion(q);
    return this.add(mat, new T.CylinderGeometry(r, r, d.length(), n), A.addScaledVector(d, 0.5).toArray(), [e.x, e.y, e.z]);
  }
  build() {
    const out = new T.Group();
    for (const [m, gs] of this.b) {
      const g = new T.BufferGeometry();
      for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(gs.reduce((n, x) => n + x.attributes[k].array.length, 0)); let o = 0; for (const x of gs) { a.set(x.attributes[k].array, o); o += x.attributes[k].array.length; } g.setAttribute(k, new T.BufferAttribute(a, s)); }
      const mesh = new T.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; out.add(mesh);
    }
    return out;
  }
}
export const box = (x, y, z) => new T.BoxGeometry(x, y, z), cyl = (a, b, h, n = 20, open = false) => new T.CylinderGeometry(a, b, h, n, 1, open), ball = (r, a = 18, b = 12) => new T.SphereGeometry(r, a, b);
const poly = (pts, z0, z1) => { const s = new T.Shape(pts.map((p) => new T.Vector2(...p))); const g = new T.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }); g.translate(0, 0, z0); return g; };
export const lathe = (p, n = 28) => new T.LatheGeometry(p.map((q) => new T.Vector2(...q)), n);

function materials(env) {
  const cr = crinkle(), pn = panels(), S = (o) => new T.MeshStandardMaterial({ envMap: env, envMapIntensity: 0.9, ...o });
  const rep = (t, a, b) => { const c = t.clone(); c.repeat.set(a, b); c.needsUpdate = true; return c; };
  return {
    gold: S({ color: 0xd9a441, metalness: 0.8, roughness: 0.4, bumpMap: rep(cr, 5, 1), bumpScale: 4 }),
    amber: S({ color: 0x9a5b1e, metalness: 0.75, roughness: 0.42, bumpMap: rep(cr, 1.2, 1), bumpScale: 5 }),
    black: S({ color: 0x24262a, metalness: 0.45, roughness: 0.55, bumpMap: rep(cr, 1, 1), bumpScale: 2 }),
    alu: S({ color: 0xa9adb0, metalness: 0.55, roughness: 0.5, map: rep(pn, 1, 1) }),
    dark: S({ color: 0x565b60, metalness: 0.5, roughness: 0.55, map: rep(pn, 1, 1) }),
    white: S({ color: 0xe6e6e0, metalness: 0.05, roughness: 0.7 }),
    bell: S({ color: 0x55504c, metalness: 0.7, roughness: 0.45, side: T.DoubleSide }),
    glass: S({ color: 0x0b1014, metalness: 0.2, roughness: 0.08, envMapIntensity: 2 }),
    chrome: S({ color: 0xc4cad0, metalness: 0.6, roughness: 0.32, map: rep(pn, 6, 3) }),
  };
}
const QZ = 1.68;
export function descentStage(M, legs = true) {
  const k = new Kit(), oct = 2.12;
  k.add(M.gold, new T.CylinderGeometry(oct, oct, 1.55, 8, 3), [0, -0.92, 0], [0, PI / 8, 0]);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4, r = oct * cos(PI / 8) + 0.02; k.add(i % 2 ? M.amber : M.black, box(i % 2 ? 1.25 : 1.45, i % 2 ? 1.2 : 0.62, 0.05), [r * sin(a), i % 2 ? -0.9 : -0.5, r * cos(a)], [0, a, 0]); }
  k.add(M.black, cyl(2.0, 2.0, 0.06, 8), [0, -0.12, 0], [0, PI / 8, 0]).add(M.black, cyl(1.9, 1.2, 0.25, 8), [0, -1.8, 0], [0, PI / 8, 0]);
  k.add(M.bell, lathe([[0.18, 0], [0.24, -0.15], [0.42, -0.45], [0.6, -0.8], [0.74, -1.15]]), [0, -1.7, 0]);
  if (!legs) return k.build();
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2, s = sin(a), c = cos(a), P = (r, y, t = 0) => [r * s + t * c, y, r * c - t * s];
    k.rod(M.gold, P(1.95, -0.25), P(3.95, -2.3), 0.12, 10).rod(M.alu, P(3.7, -2.05), P(4.2, -2.86), 0.075, 8);
    for (const t of [-1, 1]) k.rod(M.gold, P(1.75, -1.62, t * 0.85), P(3.55, -1.9), 0.06).rod(M.black, P(1.9, -0.3, t * 0.55), P(2.85, -1.17), 0.035);
    k.add(M.gold, lathe([[0.001, 0.12], [0.3, 0.1], [0.46, 0], [0.4, -0.09], [0.001, -0.11]], 20), P(4.22, -2.92));
    if (i !== 2) k.rod(M.alu, P(4.3, -2.95), P(4.42, -4.55), 0.018, 4);         // sondas de contacto
  }
  // escalerilla y porche, en la pata delantera (-z)
  k.add(M.alu, box(0.95, 0.05, 0.8), [0, -0.1, -2.35]);
  for (const x of [-0.22, 0.22]) k.rod(M.alu, [x, -0.35, -2.45], [x, -2.05, -3.95], 0.02, 4); for (let i = 0; i < 8; i++) { const t = i / 8; k.rod(M.alu, [-0.22, -0.4 - t * 1.6, -2.5 - t * 1.42], [0.22, -0.4 - t * 1.6, -2.5 - t * 1.42], 0.016, 4); }
  return k.build();
}
/** bare: sin las antenas que giran, que van aparte. */
export function ascentStage(M, bare) {
  const k = new Kit();
  k.add(M.alu, cyl(1.17, 1.17, 1.15, 22), [0, 1.05, -0.62], [PI / 2, 0, 0]);                       // cabina cilíndrica
  const face = [[-1.12, 0.55], [-0.95, 1.5], [-0.35, 2.12], [0.35, 2.12], [0.95, 1.5], [1.12, 0.55], [0.72, 0.02], [-0.72, 0.02]];
  k.add(M.dark, poly(face, -1.42, -1.12)).add(M.alu, poly([[-0.5, 0.05], [0.5, 0.05], [0.42, 1.25], [-0.42, 1.25]], -1.72, -1.4)).add(M.black, box(0.78, 0.8, 0.05), [0, 0.52, -1.75]);
  for (const s of [-1, 1]) {
    const tri = new T.Shape([[s * 0.42, 1.78], [s * 0.98, 1.42], [s * 0.5, 1.12]].map((p) => new T.Vector2(...p))); const g = new T.ShapeGeometry(tri); if (s > 0) g.index.array.reverse(); g.rotateY(PI); g.scale(-1, 1, 1);
    const e = new T.ExtrudeGeometry(tri, { depth: 0.03, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.02, bevelSegments: 1 }); k.add(M.black, e, [0, 0, -1.46]);
    const e2 = new T.ExtrudeGeometry(tri, { depth: 0.02, bevelEnabled: false }); k.add(M.glass, e2, [0, 0, -1.5]);
  }
  k.add(M.dark, box(1.5, 1.75, 1.35), [0, 1.02, 0.6]).add(M.black, box(1.75, 1.3, 0.75), [0, 1.0, 1.62]).add(M.alu, box(1.2, 0.35, 0.9), [0, 2.05, 0.35]);
  k.add(M.black, ball(0.68), [-1.42, 0.72, 0.25]).add(M.black, ball(0.68), [1.42, 0.72, 0.25]).add(M.dark, cyl(0.68, 0.68, 0.55, 18), [-1.42, 0.98, 0.25]).add(M.dark, cyl(0.68, 0.68, 0.55, 18), [1.42, 0.98, 0.25]);
  k.add(M.dark, ball(0.68), [-1.42, 1.2, 0.25]).add(M.dark, ball(0.68), [1.42, 1.2, 0.25]).add(M.alu, ball(0.32), [-0.95, 1.75, 0.95]).add(M.alu, ball(0.32), [0.95, 1.75, 0.95]);
  k.add(M.alu, cyl(0.42, 0.5, 0.32, 20), [0, 2.3, 0.1]).add(M.black, cyl(0.36, 0.36, 0.05, 20), [0, 2.47, 0.1]);
  k.add(M.bell, lathe([[0.1, 0], [0.16, -0.1], [0.3, -0.35], [0.4, -0.62]]), [0, 0.1, 0]);
  // radar de encuentro, antena de banda S y varillas VHF
  k.rod(M.alu, [0, 2.1, -1.0], [0, 2.5, -1.3], 0.07); if (!bare) k.add(M.white, lathe([[0.001, 0], [0.18, 0.03], [0.32, 0.12], [0.33, 0.13], [0.18, 0.05], [0.001, 0.02]], 24), [0, 2.5, -1.3], [-PI / 2 + 0.2, 0, 0]).rod(M.alu, [0, 2.5, -1.3], [0, 2.56, -1.62], 0.012, 4);
  k.rod(M.alu, [0.9, 2.0, -0.4], [1.57, 2.8, -0.32], 0.035); if (!bare) k.add(M.white, lathe([[0.001, 0], [0.2, 0.04], [0.34, 0.15], [0.35, 0.16], [0.2, 0.06], [0.001, 0.02]], 24), [1.6, 2.85, -0.3], [0.5, 0, -0.4]);
  k.rod(M.alu, [-0.8, 1.9, 0.7], [-1.2, 3.1, 0.9], 0.02, 4).rod(M.alu, [0.8, 1.9, 0.9], [1.0, 2.9, 1.2], 0.02, 4);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    k.rod(M.alu, [x * 0.95, 0.75, z * 0.95], [x * QZ, 0.95, z * QZ], 0.05).rod(M.alu, [x * 0.95, 1.4, z * 0.95], [x * QZ, 0.98, z * QZ], 0.035).add(M.alu, box(0.24, 0.26, 0.24), [x * QZ, 0.95, z * QZ]);
    const n = cyl(0.045, 0.1, 0.2, 10, true);
    k.add(M.bell, n, [x * QZ, 1.17, z * QZ], [PI, 0, 0]).add(M.bell, n, [x * QZ, 0.73, z * QZ]).add(M.bell, n, [x * (QZ + 0.2), 0.95, z * QZ], [0, 0, x * PI / 2]).add(M.bell, n, [x * QZ, 0.95, z * (QZ + 0.2)], [-z * PI / 2, 0, 0]);
  }
  return k.build();
}
export function csmModel(M, bare) {
  const k = new Kit(); // morro hacia +Y
  k.add(M.chrome, cyl(1.95, 1.95, 7.4, 48), [0, 0, 0]).add(M.white, cyl(1.96, 1.96, 1.5, 48, true), [0, -2.4, 0]).add(M.dark, cyl(1.97, 1.97, 0.12, 48), [0, 3.66, 0]).add(M.dark, cyl(1.8, 1.95, 0.2, 48), [0, -3.78, 0]);
  k.add(M.chrome, lathe([[1.93, 3.75], [1.95, 3.9], [0.42, 6.75], [0.4, 7.1], [0.001, 7.12]], 48), [0, 0, 0]).add(M.alu, cyl(0.3, 0.38, 0.35, 20), [0, 7.25, 0]).rod(M.alu, [0, 7.3, 0], [0, 7.75, 0], 0.06);
  k.add(M.bell, lathe([[0.3, 0], [0.42, -0.3], [0.8, -1.2], [1.1, -2.2], [1.24, -3]], 36), [0, -3.8, 0]);
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; k.add(M.glass, box(0.34, 0.3, 0.05), [sin(a) * 1.33, 5.05, cos(a) * 1.33], [-0.49, a, 0, 'YXZ']); }
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, s = sin(a), c = cos(a); k.add(M.alu, box(0.5, 0.8, 0.12), [s * 2, 1.8, c * 2], [0, a, 0]); const n = cyl(0.05, 0.12, 0.25, 10, true); k.add(M.bell, n, [s * 2.13, 2.1, c * 2.13], [PI, 0, 0]).add(M.bell, n, [s * 2.13, 1.5, c * 2.13]).add(M.bell, n, [s * 2.13 + c * 0.3, 1.8, c * 2.13 - s * 0.3], [0, 0, 1.57]).add(M.bell, n, [s * 2.13 - c * 0.3, 1.8, c * 2.13 + s * 0.3], [0, 0, -1.57]); }
  if (!bare) k.rod(M.alu, [0, -3.4, 1.9], [0, -3.9, 3.2], 0.05); if (!bare) for (const [x, y] of [[-0.42, 0.42], [0.42, 0.42], [-0.42, -0.42], [0.42, -0.42]]) k.add(M.white, lathe([[0.001, 0], [0.25, 0.06], [0.4, 0.18], [0.25, 0.08], [0.001, 0.02]], 20), [x, -3.9 + y, 3.3], [PI / 2, 0, 0]);
  return k.build();
}

/** El costado del Apolo 13: falta el panel del sector 4 y se ven las tripas. */
export function brokenBay(M) {
  const k = new Kit(), a = 5 * PI / 4, arc = 0.52; k.add(new T.MeshBasicMaterial({ color: 0x0a0908 }), new T.CylinderGeometry(1.962, 1.962, 4.3, 10, 1, true, a - arc, 2 * arc), [0, -0.35, 0]);
  const at = (r, t) => [sin(a + t) * r, cos(a + t) * r]; for (const [t, y, r, m] of [[-0.2, 0.9, 0.3, M.alu], [0.2, 0.9, 0.3, M.alu], [0.12, -0.35, 0.36, M.chrome], [-0.05, -1.7, 0.38, M.gold]]) { const [x, z] = at(1.83, t); k.add(m, ball(r), [x, y, z], [0, 0, 0], [1, 1, 1]); }
  for (let i = 0; i < 9; i++) { const t = (i / 8 - 0.5) * 2 * arc, [x, z] = at(1.98, t), y = -0.35 + (i % 2 ? 2.15 : -2.15); k.add(M.amber, box(0.22, 0.12 + (i % 3) * 0.12, 0.03), [x, y, z], [0.3, a + t, 0.2 * (i % 3)]); }
  return k.build();
}
/** La Luna entera, vista desde lejos: mares, cráteres y su fase real. */
export function moonBall() {
  const m = new T.Mesh(ball(1, 64, 40), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { s: { value: new T.Vector3(1, 0, 0) } }, vertexShader: 'varying vec3 n,p; void main(){ p=position; n=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `precision highp float; uniform vec3 s; varying vec3 n,p; float h(vec3 q){return fract(sin(dot(q,vec3(41.3,289.1,97.7)))*4375.5);} float v(vec3 q){vec3 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
      vec2 cr(vec3 q,float k){ vec3 i=floor(q),f=fract(q); float b=0.,r=0.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 g=vec3(x,y,z),c=g+vec3(h(i+g),h(i+g+7.),h(i+g+13.))-f; float R=.12+.33*h(i+g+3.),d=length(c)/R; if(d<1.35){ b+=dot(c,s)/R*smoothstep(1.,.6,d)*k; r+=(smoothstep(.8,1.,d)-smoothstep(1.,1.35,d))*.12*k; } } return vec2(b,r); }
      void main(){ float d=dot(normalize(n),s),f=v(p*2.3)*.6+v(p*5.)*.28+v(p*11.)*.12,mar=smoothstep(.5,.62,f); vec2 c=cr(p*5.,.5)+cr(p*11.,.6)+cr(p*23.,.6); float a=mix(.62,.34,mar)*(.86+.28*v(p*38.)); float t=max(0.,d+c.x*.32*smoothstep(0.,.15,d+.1)); gl_FragColor=vec4(vec3(1.,.97,.92)*(a+c.y)*pow(t,.75)*smoothstep(-.04,.08,d),1.); }` }));
  m.renderOrder = -7; m.frustumCulled = false; return m;
}

// ---- Efectos ------------------------------------------------------------------------------------
const plumeMat = (c) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 }, t: { value: 0 }, c: { value: new T.Color(c) } },
  vertexShader: 'varying float y; varying vec3 n,v; void main(){ y=uv.y; vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
  fragmentShader: 'uniform float k,t; uniform vec3 c; varying float y; varying vec3 n,v; void main(){ float f=pow(abs(dot(normalize(n),v)),1.6); float s=pow(y,2.6); float w=.88+.12*sin(y*46.+t*41.); gl_FragColor=vec4(c*(1.+2.2*pow(y,9.)),f*s*w*k); }' });
export const plume = (r0, r1, h, c) => { const g = new T.CylinderGeometry(r0, r1, h, 24, 1, true); g.translate(0, -h / 2, 0); const m = new T.Mesh(g, plumeMat(c)); m.renderOrder = 6; return m; };

/** Nube balística: cada mota sigue su parábola y se posa. Sin aire no hay humo que flote. */
class Burst {
  constructor(scene, n, tex) {
    this.n = n; const g = new T.BufferGeometry(); this.g = g;
    for (const [k, s] of [['position', 3], ['vel', 3], ['inf', 3]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s));
    this.m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, y0: { value: 0 }, h: { value: 800 }, a: { value: 1 }, c: { value: new T.Color() }, map: { value: tex }, cap: { value: 70 }, gv: { value: 1.62 }, o: { value: new T.Vector3() } },
      vertexShader: 'attribute vec3 vel,inf; uniform float t,y0,h,gv,cap; uniform vec3 o; varying float al; void main(){ float tt=max(t-inf.z,0.); vec3 p=position; float yy=max(p.y,0.); float tl=(vel.y+sqrt(vel.y*vel.y+2.*gv*yy))/gv; float q=min(tt,tl); p+=vel*q; p.y-=.5*gv*q*q; al=t<inf.z?0.:(1.-smoothstep(tl*.7,tl*1.02,tt))*inf.y; vec4 mv=viewMatrix*vec4(p+o,1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(inf.x*(1.+q*.5)*h/max(-mv.z,1.5),cap); }',
      fragmentShader: 'uniform sampler2D map; uniform vec3 c; uniform float a; varying float al; void main(){ float m=texture2D(map,gl_PointCoord).a; if(al*m<.004) discard; gl_FragColor=vec4(c,al*m*a); }' }));
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 5; scene.add(this.m);
  }
  fire(f, color) { const { position: p, vel: v, inf: q } = this.g.attributes; for (let i = 0; i < this.n; i++) { const r = f(i); p.setXYZ(i, ...r.p); v.setXYZ(i, ...r.v); q.setXYZ(i, r.s, r.a, r.t || 0); } p.needsUpdate = v.needsUpdate = q.needsUpdate = true; this.m.material.uniforms.c.value.set(color); this.m.visible = true; }
  at(t, o, h, g) { const u = this.m.material.uniforms; u.t.value = t; u.o.value.copy(o); u.h.value = h; u.gv.value = g; }
}

export class View3D {
  constructor(glCanvas, overlay) {
    this.r = new T.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance' });
    this.c = glCanvas; this.o = new View(overlay); this.mode = 'auto'; this.az = 1.02; this.el = 0.2; this.zoom = 1; this.pr = min(2.5, devicePixelRatio || 1);
    const r = this.r; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.setClearColor(0);
    const S = (this.s = new T.Scene()); this.cam = new T.PerspectiveCamera(40, 1, 0.12, 9000);
    this.M = materials(this.environment());
    const sun = (this.sun = new T.DirectionalLight(0xfff4e2, 4.2)); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 60 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; sun.position.copy(L3).multiplyScalar(30);
    S.add(sun, sun.target, new T.HemisphereLight(0x0a0c12, 0x8d887c, 0.75));
    this.fire = new T.PointLight(0xffb070, 0, 60, 1.6); S.add(this.fire);
    // cielo
    this.sky = new T.Group(); S.add(this.sky);
    const sp = [], sc = []; for (let i = 0; i < 1500; i++) { const a = rnd() * 2 * PI, z = rnd() * 2 - 1, q = sqrt(1 - z * z), m = 0.1 + 0.9 * rnd() ** 5; sp.push(q * cos(a) * 7000, z * 7000, q * sin(a) * 7000); const t = rnd(); sc.push(m * (t < 0.2 ? 0.8 : 1), m * 0.95, m * (t > 0.8 ? 0.8 : 1)); }
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new T.Float32BufferAttribute(sc, 3));
    this.stars = new T.Points(sg, new T.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, depthTest: false, depthWrite: false, toneMapped: false })); this.stars.renderOrder = -10; this.sky.add(this.stars);
    this.tex = softTex();
    const earth = new T.Mesh(ball(1, 64, 48), new T.ShaderMaterial({ uniforms: { m: { value: null }, s: { value: L3 }, k: { value: 0 } }, depthWrite: false, vertexShader: 'varying vec3 n,p; varying vec2 u; varying vec3 e; void main(){ n=normalize(mat3(modelMatrix)*normal); p=normal; u=uv; vec4 w=modelMatrix*vec4(position,1.); e=normalize(w.xyz-cameraPosition); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `precision highp float; uniform sampler2D m; uniform vec3 s; uniform float k; varying vec3 n,p,e; varying vec2 u; float h(vec3 q){ q=fract(q*.3183099+.1); q*=17.; return fract(q.x*q.y*q.z*(q.x+q.y+q.z)); } float v(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); } float fb(vec3 q){ float a=.5,r=0.; for(int i=0;i<5;i++){ r+=a*v(q); q=q*2.03+7.1; a*=.5; } return r; }
      void main(){ vec3 N=normalize(n); float d=max(dot(N,s),0.); vec3 c=mix(vec3(.02,.09,.2),texture2D(m,u).rgb,k); float w=fb(p*vec3(3.,5.,3.)+fb(p*4.)*1.6); float cl=smoothstep(.46,.68,w*.7+fb(p*11.)*.4+.07*cos(p.y*9.)); c=mix(c*1.25,vec3(.93,.95,.97),cl*.9); c*=pow(d,.7)*1.25; float r=pow(1.-max(-dot(N,normalize(e)),0.),2.6); c+=vec3(.16,.36,.75)*r*smoothstep(0.,.35,d+.08); gl_FragColor=vec4(pow(c,vec3(.72)),1.); }` })); import('./earthview.js').then((x) => x.worldMap()).then((t) => { earth.material.uniforms.m.value = t; earth.material.uniforms.k.value = 1; }).catch(() => {}); earth.scale.setScalar(118); earth.position.copy(V([cos(0.414), -0.01, sin(0.414)])).multiplyScalar(7000); earth.material.depthTest = false; earth.renderOrder = -9; this.sky.add(earth); this.earthM = earth; this.earth0 = earth.position.clone();
    this.glare = new T.Sprite(new T.SpriteMaterial({ map: sunTex(), color: 0xfff6e0, blending: T.AdditiveBlending, depthTest: true, depthWrite: false, toneMapped: false })); this.glare.scale.setScalar(2600); this.glare.position.copy(L3).multiplyScalar(6500); this.glare.renderOrder = -8; S.add(this.glare);
    // suelo
    this.gu = { uAlt: { value: 0 }, uR: { value: 1737400 }, uMin: { value: 0.5 }, uMax: { value: 1e5 }, uOff: { value: Array.from({ length: OCT }, () => new T.Vector4()) }, uSun: { value: L3 }, uHit: { value: new T.Vector2() }, uPit: { value: new T.Vector4() }, uCrash: { value: 0 }, uGlow: { value: 0 }, uYaw: { value: 0 }, uSpan: { value: PI }, uCam: { value: new T.Vector2() }, uTer: { value: 0 }, uHg: { value: 0 }, uPos: { value: new T.Vector2() } }; for (let i = 0; i < 3; i++) Object.assign(this.gu, { ['uT' + i]: { value: null }, ['uL' + i]: { value: new T.Vector4(0, 0, 1, 0) }, ['uS' + i]: { value: new T.Vector2(1, 1) } });
    this.ground = new T.Mesh(groundGeo(FAN), new T.ShaderMaterial({ uniforms: this.gu, vertexShader: GROUND_V, fragmentShader: GROUND_F, depthTest: false, depthWrite: false, side: T.DoubleSide })); this.ground.frustumCulled = false; this.ground.renderOrder = -5; S.add(this.ground);
    // naves
    const M = this.M; this.lm = new T.Group(); this.desc = descentStage(M); this.asc = ascentStage(M, true); this.lm.add(this.desc, this.asc); this.csm = csmModel(M, true); this.hga = csmAntenna(M, { Kit, lathe, box, cyl }); this.csm.add(this.hga, new Kit().rod(M.alu, [0, -3.4, 1.9], [0, -3.95, 3.2], 0.05).build()); this.base = this.desc.clone(); S.add(this.lm, this.csm, this.base);
    const black = new T.MeshBasicMaterial({ color: 0x090807, depthTest: false, depthWrite: false, toneMapped: false });
    const shade = this.shade = (g) => { const h = new T.Group(); g.children.forEach((m) => { const q = new T.Mesh(m.geometry, black); q.matrixAutoUpdate = false; q.frustumCulled = false; q.renderOrder = -4; h.add(q); }); S.add(h); return h; };
    this.shD = shade(this.desc); this.shA = shade(this.asc); this.shB = shade(this.desc);
    // antenas que giran
    const kit = this.kit = { Kit, lathe, box, cyl }; this.ant = lmAntennas(M, kit); this.ant.lr = landingRadar(M, kit); this.lm.add(this.ant.sband, this.ant.rr, this.ant.lr); this.antSh = Object.values(this.ant).map((g) => shade(g));
    // toberas
    this.main = plume(0.7, 3.4, 11, 0xffc890); this.main.position.y = -2.85; this.core = plume(0.55, 0.9, 5, 0xfff0d8); this.core.position.y = -2.8; this.up = plume(0.38, 2.2, 8, 0xffd0a0); this.up.position.y = -0.5; this.lm.add(this.main, this.core, this.up);
    this.jets = ['4U','4D','3U','3D','2U','2D','1U','1D','3A','4F','1F','2A','2L','3R','4R','1L'].map((n) => {
      const p = plume(0.09, 0.62, 2.6, 0xdfe8ff), x = n[0] > 2 ? 1 : -1, z = n[0] === '1' || n[0] === '4' ? -1 : 1, d = n[1], R = { U: [PI, 0, 0], D: [0, 0, 0], F: [PI / 2, 0, 0], A: [-PI / 2, 0, 0], L: [0, 0, -PI / 2], R: [0, 0, PI / 2] }[d], o = { U: [0, 0.3, 0], D: [0, -0.3, 0], F: [0, 0, -0.3], A: [0, 0, 0.3], L: [-0.3, 0, 0], R: [0.3, 0, 0] }[d];
      p.position.set(x * QZ + o[0], 0.95 + o[1], z * QZ + o[2]); p.rotation.set(...R); this.lm.add(p); return p; });
    this.cjets = Array.from({ length: 16 }, (_, i) => { const a = (i >> 2) * PI / 2 + PI / 4, p = plume(0.1, 0.8, 3.4, 0xdfe8ff), roll = i > 7, s = i & 1; p.position.set(sin(a) * 2.13, 1.8 + (roll ? 0 : s ? -0.35 : 0.35), cos(a) * 2.13); if (roll) { p.rotation.order = 'YXZ'; p.rotation.set(0, a, s ? 1.57 : -1.57); } else p.rotation.x = s ? 0 : PI; this.csm.add(p); return p; });
    // polvo, explosión y restos
    this.dust = new T.Mesh(new T.RingGeometry(1.2, 70, 72, 1).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec3 p; void main(){ p=position; vec3 q=position; q.y+=length(p.xz)*.03; gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }',
      fragmentShader: 'precision highp float; uniform float k,t; varying vec3 p; float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*4375.5);} float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);} void main(){ float r=length(p.xz),a=atan(p.x,p.z)/6.28318+.5; float s=n(vec2(a*64.,r*.09-t*3.2))*.6+n(vec2(a*170.,r*.16-t*5.))*.5; float e=smoothstep(1.2,5.,r)*(1.-smoothstep(16.+34.*k,20.+50.*k,r)); float al=smoothstep(.28,1.,s)*e*k; gl_FragColor=vec4(vec3(.80,.78,.73),min(al*1.9,.8)); }' })); this.dust.renderOrder = 3; S.add(this.dust);
    this.ejecta = new Burst(S, 5200, this.tex); this.foil = new Burst(S, 260, this.tex); this.blaze = new Burst(S, 420, this.tex); this.blaze.m.material.blending = T.AdditiveBlending; this.blaze.m.material.uniforms.cap.value = 420; this.blaze.m.renderOrder = 7;
    this.flash = new T.Sprite(new T.SpriteMaterial({ map: this.tex, color: 0xffe2b0, blending: T.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false })); this.flash.renderOrder = 8; S.add(this.flash);
    this.chunks = Array.from({ length: 54 }, (_, i) => { const q = 0.15 + rnd() ** 2 * 0.8, g = [box(q, q * 0.15, q * 0.8), new T.IcosahedronGeometry(q * 0.6, 0), cyl(0.05, 0.05, q * 3, 6), new T.TetrahedronGeometry(q * 0.8)][i % 4], m = new T.Mesh(g, [M.gold, M.alu, M.amber, M.dark, M.black][i % 5]); m.castShadow = true; m.visible = false; S.add(m); return m; });
    const rk = new T.DodecahedronGeometry(1, 0), rp = rk.attributes.position; for (let i = 0; i < rp.count; i++) { const h = 0.8 + 0.35 * Math.abs(sin(rp.getX(i) * 12.9 + rp.getY(i) * 78.2 + rp.getZ(i) * 37.7)); rp.setXYZ(i, rp.getX(i) * h, rp.getY(i) * h * 0.72, rp.getZ(i) * h); } rk.computeVertexNormals();
    this.rocks = new T.InstancedMesh(rk, new T.MeshStandardMaterial({ color: 0x8b867b, roughness: 1, flatShading: true }), 700); this.rocks.frustumCulled = false; this.rocks.renderOrder = -2; S.add(this.rocks);
    this.rockSh = new T.InstancedMesh(rk, black, 700); this.rockSh.frustumCulled = false; this.rockSh.renderOrder = -4; S.add(this.rockSh);
    this.controls();
  }
  /** Entorno para los reflejos: cielo negro, suelo gris y un Sol. */
  environment() {
    const s = new T.Scene(), p = new T.PMREMGenerator(this.r);
    s.add(new T.Mesh(new T.SphereGeometry(50, 32, 24), new T.ShaderMaterial({ side: T.BackSide, uniforms: { L: { value: L3 } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 L; varying vec3 d; void main(){ vec3 n=normalize(d); float g=smoothstep(.03,-.04,n.y); vec3 c=mix(vec3(.012,.014,.02),vec3(.52,.5,.46)*(.55+.45*max(0.,1.-n.y*-.6)),g); c+=vec3(1.,.95,.85)*14.*pow(max(dot(n,L),0.),220.); gl_FragColor=vec4(c,1.); }' })));
    const t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
  }
  controls() {
    const el = this.o.c, P = new Map(); let d0 = 0;
    el.style.touchAction = 'pan-y';
    el.addEventListener('pointerdown', (e) => { P.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture?.(e.pointerId); d0 = 0; });
    el.addEventListener('pointermove', (e) => { const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 2) { const [a, b] = [...P.values()], d = hypot(a[0] - b[0], a[1] - b[1]); if (d0) this.zoom = max(0.45, min(6, this.zoom * d0 / d)); d0 = d; } else { this.az += dx * 0.008; this.el = max(-0.35, min(1.45, this.el + dy * 0.006)); this.touched = true; } this.moved = performance.now(); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { P.delete(e.pointerId); d0 = 0; });
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom = max(0.45, min(6, this.zoom * exp(e.deltaY * 0.001))); }, { passive: false });
  }
  fit() {
    const w = this.c.clientWidth, h = this.c.clientHeight; this.o.fit(); this.w = w; this.h = h;
    if (this.lw !== w || this.lh !== h || this.lp !== this.pr) { this.lw = w; this.lh = h; this.lp = this.pr; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); }
  }
  /** Dirección del Sol en la escena. */
  sunDir() { return [L3.x, L3.y, L3.z]; }
  /** Punto de la escena en la pantalla, o nada si queda detrás. */
  toScreen(x, y, z) { const q = (this.tmp ??= new T.Vector3()).set(x, y, z), d = this.cam.getWorldDirection(new T.Vector3()); if (q.clone().sub(this.cam.position).dot(d) < 0.2) return null; q.project(this.cam); return [(q.x + 1) / 2 * this.w, (1 - q.y) / 2 * this.h]; }
  reset() { this.last = null; for (const g of [...Object.values(this.ant || {}), this.hga]) if (g) g.set0 = false; this.eva = false; this.shot = null; this.spots = null; this.surf?.clear?.(); this.drive = null; this.cy = undefined; this.goal = null; this.aimAt = null; if (this.far) this.far.visible = false; this.hitT = null; this.baseS = null; this.gcam = null; this.foil.m.visible = this.ejecta.m.visible = false; this.glow = null; this.zoom = 1; this.earth?.reset(); }

  draw(craft) {
    this.fit(); const o = this.o, bench = !!craft.bench; this.c.style.visibility = bench ? 'hidden' : 'visible';
    o.g.clearRect(0, 0, this.w, this.h); o.prog = this.prog; o.lpd = this.lpd;
    if (bench) { o.core(craft); return; }
    if (craft.apollo && craft.earth) { this.earth ??= new EarthView(this); this.earth.manual = this.manual; this.earth.draw(craft, this); return; }
    const t = craft.t, R = craft.moonRadius, r = craft.r, u = unit(r), hs = len(r) - R, csm = !craft.stage, rel = craft.terrain && craft.relief ? craft.relief() : 0, alt = hs - rel, G = MU_MOON / (R * R) * (craft.fail?.gravity || 1);
    const a = unit(cross([0, 1, 0], u)).map((x) => -x), n = cross(a, u), loc = (v) => [dot(v, u), dot(v, n), dot(v, a)], B = craft.body.map(loc);
    const s = tmv(rotateBasis([[1, 0, 0], [0, 1, 0], [0, 0, 1]], mulS(craft.omega || OMEGA, -t)), u), gz = R * Math.atan2(s[2], s[0]), gy = R * Math.asin(s[1]);
    const dt = this.last === null || this.last === undefined ? 0 : max(0, t - this.last); this.last = t; this.rh = craft.terrain ? (y, z) => craft.terrain.height(y - craft.land[0], z - craft.land[1]) - rel : () => 0; const wall = performance.now() / 1000;
    this.sky.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(loc([0, 1, 0])), V(loc([1, 0, 0])), V(loc([0, 0, 1])).negate()));

    { // la Tierra enseña siempre la misma cara de aquel momento: el Atlántico, con el norte hacia el norte de la Luna
      const E = this.earthM, e = this.earthAt, qi = this.sky.quaternion.clone().invert(), d = e ? new T.Vector3(...e.dir).normalize() : (craft.stage && craft.flight && craft.flight !== 11 ? V(earthFrom(craft.flight)) : this.earth0.clone()).normalize().applyQuaternion(this.sky.quaternion), N = V(loc([0, 1, 0])), y = N.addScaledVector(d, -N.dot(d)).normalize(), f = d.clone().negate(), x = f.clone().multiplyScalar(cos(LON)).addScaledVector(y.clone().cross(f), sin(LON) * -1);
      E.position.copy(d).multiplyScalar(7000).applyQuaternion(qi); E.scale.setScalar(e ? 7000 * Math.tan(e.size * PI / 360) : 118); this.toEarth = d.clone(); E.quaternion.copy(qi).multiply(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)))); }
    // nave
    const ship = csm ? this.csm : this.lm, tq = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(B[1]), V(B[0]), V(B[2]).negate()));
    this.csm.visible = csm && !craft.destroyed; this.lm.visible = !csm; this.extras(craft, csm, loc, r); ship.quaternion.copy(tq); ship.position.set(0, 0, 0);
    const dead = !!craft.destroyed, crashT = dead ? t - craft.touchdown.t : -1;
    this.desc.visible = !craft.staged; this.asc.visible = true; this.asc.position.y = craft.staged ? 0 : 0;
    if (craft.damaged && !dead) { ship.rotateZ(0.2); ship.rotateX(0.07); ship.position.y -= 0.75; }
    if (dead) this.lm.visible = false;
    // motores
    const th = craft.thrust || 0, k = craft.staged ? 0 : min(1, th / 43904), fl = 0.94 + 0.06 * Math.random();
    const set = (m, v) => { m.visible = v > 0.004; m.material.uniforms.k.value = v; m.material.uniforms.t.value = wall; };
    set(this.main, k ? (0.13 + 0.2 * k) * fl : 0); set(this.core, k ? (0.3 + 0.5 * k) * fl : 0); set(this.up, craft.staged && th ? 0.5 * fl : 0); this.main.scale.set(1, 0.55 + 0.6 * k, 1);
    this.glow ??= new Array(16).fill(0); (csm ? this.cjets : this.jets).forEach((p, i) => { const q = max(craft.jetLevel[i], (craft.fired >> i) & 1 ? 0.8 : 0, this.glow[i] * 0.8); this.glow[i] = q; set(p, q > 0.06 ? min(1, q) * 0.75 : 0); });
    // etapa abandonada
    this.stageBase(craft, dt, R, G, u, n, a, gy, gz, alt);
    // suelo
    const gnd = -alt, camInfo = this.camera(craft, B, alt, dt, gy, gz, R, crashT), h = max(1, this.cam.position.y - gnd - (this.drive ? this.drive.height(this.cam.position.x, this.cam.position.z) : 0));
    const U = this.gu; this.relief(craft, gy, gz); U.uHg.value = rel; { const p = craft.ground?.extra?.[0]; p ? U.uPit.value.set(p[0] - gy, p[1] - gz, p[2], p[3]) : U.uPit.value.set(0, 0, 0, 0); } this.soil = craft.ground || (this.soil0 ??= new Ground(null)); U.uAlt.value = hs; U.uR.value = R; U.uMin.value = max(0.4, h * 0.015); U.uMax.value = sqrt(2 * R * h) * 1.25 + (craft.terrain ? 7e4 : 200); this.fan(U);
    for (let i = 0; i < OCT; i++) { const c = 0.8 * 2 ** i, m = 256; U.uOff.value[i].set(((gy / c) % m + m) % m, ((gz / c) % m + m) % m, c, 0); }
    const low = alt - 3; U.uGlow.value = th && low < 90 ? min(1, k * 2.4 + (craft.staged ? 0.8 : 0)) * exp(-low / 28) : 0;
    const dv0 = this.drive; if (dv0) this.rockField(gy + dv0.x, gz - dv0.z, gnd, 1, alt, dv0); else this.rockField(gy, gz, gnd, camInfo.window ? 0 : 1, alt);
    this.antennas(craft, csm, tq, dt, u); const antOn = !csm && alt < 900 && !dead; Object.values(this.ant).forEach((g, i) => this.project(this.antSh[i], g, gnd, antOn && (g !== this.ant.lr || !craft.staged)));
    // sombras planas sobre el terreno
    const show = !csm && alt < 900; this.project(this.shD, this.desc, gnd, show && !craft.staged && !dead); this.project(this.shA, this.asc, gnd, show && !dead); this.project(this.shB, this.base, gnd, this.base.visible && this.base.position.y - gnd < 900);
    this.lm.visible = !csm && !dead && !camInfo.window; if (csm) this.csm.visible = !camInfo.window && !dead;
    // polvo levantado por el chorro
    const dk = th && !craft.landed && low < 32 ? (1 - low / 32) ** 1.3 * min(1, 0.35 + k * 1.6) : max(0, (this.dk || 0) - dt * 1.2); this.dk = dk;
    if (crashT >= 0) this.dk = 0;
    const dv = crashT >= 0 ? 1.1 * exp(-crashT * 0.75) : dk; this.dust.visible = dv > 0.01; this.dust.position.y = gnd + 0.15; this.dust.material.uniforms.k.value = dv; this.dust.material.uniforms.t.value = t;
    this.fire.intensity = th && !dead ? 30 * k + 6 : 0; this.fire.position.copy(new T.Vector3(0, -3.4, 0).applyQuaternion(tq));
    // lejos de la Luna no hay suelo: se ve entera, y el CSM va acoplado delante del Aquarius
    const away = alt > 1.5e6; this.ground.visible = !away; if (away) { this.far ??= (this.s.add(this.farM = moonBall()), this.farM); this.far.visible = true; this.far.position.set(0, -7000, 0); this.far.scale.setScalar(7000 * R / len(r)); this.far.material.uniforms.s.value.copy(this.sun.position).sub(this.sun.target.position).normalize(); this.rocks.visible = this.rockSh.visible = false; } else if (this.far) this.far.visible = false;
    if (!csm && craft.mate) { this.col ??= (this.s.add(this.colM = csmModel(this.M)), this.colM); const m = craft.mate.body.map(loc); this.col.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(m[1]), V(m[0]), V(m[2]).negate())); this.col.position.copy(V(loc(sub(craft.mate.r, r)))); this.col.visible = this.col.position.length() < 9000; } else if (this.col) this.col.visible = false;
    if (craft.docked && !csm) { if (!this.mate) { this.mate = csmModel(this.M); this.mate.add(brokenBay(this.M)); this.mate.rotation.x = PI; this.mate.position.y = 10.25; this.lm.add(this.mate); } } if (this.mate) this.mate.visible = !!craft.docked;
    if (this.eva && !this.surf) this.surf = new Surface(this); this.surf?.draw(!!this.eva && craft.landed && !dead && !camInfo.window, craft, V([0, B[2][1], B[2][2]]), gnd, wall, this.drive, dt); if (this.drive) { const p = this.drive; this.sun.target.position.set(p.x, gnd + p.y, p.z); this.sun.position.copy(L3).multiplyScalar(30).add(this.sun.target.position); this.moved3 = true; } else if (this.moved3) { this.moved3 = false; this.sun.target.position.set(0, 0, 0); this.sun.position.copy(L3).multiplyScalar(30); } if (this.surf && this.eva) this.rocks.count = this.rockSh.count = min(this.rocks.count, 400);
    this.effects(craft, crashT, gnd, gy, gz, G);
    this.r.render(this.s, this.cam);
    if (this.manual && !csm && craft.scenario === 'descent' && !craft.landed && !craft.staged && !camInfo.window && this.mode !== 'ground') { this.gyz = [gy, gz]; this.guide(craft, u, n, a, alt, gnd); }
    this.marks(craft, u, n, a, r, gy, gz, alt, gnd);
    if (camInfo.coas) reticle(o.g, this.w, this.h, craft.probe()); else if (camInfo.window && !camInfo.bare) { o.w = this.w; o.h = this.h; o.f = camInfo.f; o.frame(); }
    if (dead && crashT > 0.25) this.noise(crashT);
  }

  /** Mueve las antenas. La parabólica solo sigue a la Tierra si la ve: ni la Luna ni la propia nave en medio. */
  antennas(c, csm, tq, dt, u) {
    const E = this.toEarth; if (!E || c.destroyed) return; const R = c.moonRadius, h = len(c.r), seen = !(c.landed ? E.y < 0 : E.y < -sqrt(max(0, 1 - (R / h) ** 2))), A = this.ant;
    if (!csm) { const d = inside(E, tq), off = c.dark && !c.solo, ok = seen && lmReach(d) && !off; turn(A.sband, d, dt, ok); c.link = off ? 'apagada' : !seen ? 'la Luna tapa la Tierra' : ok ? A.sband.aim.angleTo(d) < 0.09 ? 'sigue a la Tierra' : 'buscando la Tierra' : 'la tapa la nave';
      const r = c.rr, on = r?.on, D = on ? new T.Vector3(-sin(r.t), sin(r.s) * cos(r.t), -cos(r.s) * cos(r.t)) : new T.Vector3(0, 0.35, -1); turn(A.rr, D, dt, true, on ? 60 : 10); A.lr.visible = !c.staged; A.lr.quaternion.setFromAxisAngle(new T.Vector3(1, 0, 0), (c.antenna ?? 24) * PI / 180); return; }
    const d = inside(E, tq), ok = seen && csmReach(d); turn(this.hga, d, dt, ok); c.link = !seen ? 'la Luna tapa la Tierra' : ok ? this.hga.aim.angleTo(d) < 0.09 ? 'sigue a la Tierra' : 'buscando la Tierra' : 'la tapa la nave'; return;
  }
  /** Lo que acompaña al Columbia: motor principal, módulo lunar acoplado y el Eagle como blanco. */
  extras(c, csm, loc, r) {
    if (!csm) { if (this.xt) this.xt.visible = this.xl.visible = this.sps.visible = false; return; } this.craftCSM = csm;
    if (!this.sps) { this.sps = plume(1.2, 8, 34, 0xffd2a8); this.sps.position.y = -6.7; this.csm.add(this.sps); this.xl = new T.Group(); this.xl.add(descentStage(this.M), ascentStage(this.M)); this.xl.rotation.x = PI; this.xl.position.y = 10.25; this.csm.add(this.xl); this.xt = new T.Group(); this.xt.add(ascentStage(this.M)); this.s.add(this.xt); }
    const k = c.throttle || 0; this.sps.visible = k > 0.01; this.sps.material.uniforms.k.value = k * 0.5 * (0.92 + 0.08 * Math.random()); this.sps.material.uniforms.t.value = performance.now() / 1000; this.xl.visible = !!c.lem;
    const g = c.target; this.xt.visible = g?.kind === 'lm'; if (this.xt.visible) { const m = g.body.map(loc), d = loc(sub(g.r, r)); this.xt.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(m[1]), V(m[0]), V(m[2]).negate())); this.xt.position.copy(V(d)); }
  }
  project(sh, src, y, on) {
    sh.visible = on; if (!on) return; src.updateWorldMatrix(true, true); const a = L3.x / L3.y, b = L3.z / L3.y;
    const P = new T.Matrix4().set(1, -a, 0, a * y, 0, 0, 0, y + 0.01, 0, -b, 1, b * y, 0, 0, 0, 1);
    sh.children.forEach((m, i) => { m.matrix.multiplyMatrices(P, src.children[i].matrixWorld); m.matrixWorldNeedsUpdate = true; });
  }
  stageBase(c, dt, R, G, u, n, a, gy, gz, alt) {
    const b = this.base; if (!c.staged || c.destroyed || !c.stage) { b.visible = false; this.baseS = null; return; }
    if (!this.baseS) {
      if (c.sepState) { const s = c.sepState, up = unit(s.r); this.baseS = { r: s.r, v: s.v, q: null, spin: 0 }; for (let k = 0, e = c.t - c.sep; k < e && k < 400; k += 0.1) this.fall(0.1, R, G); dt = 0; }
      else this.baseS = { rest: [this.restY ?? gy, this.restZ ?? gz] };
      if (c.landed || (c.sep && c.t - c.sep < 1)) this.sepBurst = null;
    }
    const s = this.baseS; if (s.r) this.fall(dt, R, G);
    if (s.r) { const d = sub(s.r, c.r), p = V([dot(d, u), dot(d, n), dot(d, a)]); b.position.copy(p); b.quaternion.setFromEuler(new T.Euler(0.12 + s.spin * 0.13, 0, s.spin * 0.21)); b.visible = p.length() < 6000;
      if (len(s.r) - R - this.rh(gy + p.x, gz - p.z) - (len(c.r) - R - alt) < 2) this.baseS = { rest: [gy + p.x, gz - p.z], tilt: s.spin };
    } else { b.position.set(s.rest[0] - gy, -alt + 3 + this.rh(s.rest[0], s.rest[1]), -(s.rest[1] - gz)); b.rotation.set(s.tilt ? 1.1 : 0, 0, s.tilt ? 0.5 : 0); b.visible = b.position.length() < 9000; }
  }
  fall(dt, R, G) { const s = this.baseS; if (!s.r) return; const u = unit(s.r); s.v = add(s.v, mulS(u, -G * dt)); s.r = add(s.r, mulS(s.v, dt)); s.spin += dt; }

  camera(c, B, alt, dt, gy, gz, R, crashT) {
    const cam = this.cam, W = this.w, H = this.h, csm = !c.stage, auto = this.mode === 'auto', pr = c.target?.kind === 'lm' ? c.probe() : null;
    if (pr && (this.mode === 'window' || (auto && this.manual && !c.docked))) { cam.clearViewOffset(); cam.aspect = W / H; const e = V(add(mulS(B[0], 6.2), mulS(B[2], -0.9))); cam.position.copy(e); cam.up.copy(V(B[2])).negate(); cam.lookAt(e.clone().add(V(B[0]))); cam.fov = 44; cam.updateProjectionMatrix(); return { window: true, coas: true }; }
    const win = !this.drive && !csm && !c.destroyed && (this.mode === 'window' || (auto && !c.landed && c.scenario === 'descent' && !c.staged && this.prog === '64' && alt > 60));
    cam.clearViewOffset(); cam.aspect = W / H;
    const loc = (b) => add(add(mulS(B[0], b[0]), mulS(B[1], b[1])), mulS(B[2], b[2]));
    if (win) {
      const f = max(W, H * 1.3) / 2 / Math.tan(0.625); cam.fov = 2 * Math.atan(H / 2 / f) * 180 / PI; const e = V(loc([1.45, -0.55, 1.6])); cam.position.copy(e); cam.up.copy(V(B[0])); cam.lookAt(e.clone().add(V(add(mulS(B[2], 0.8), mulS(B[0], -0.6))))); cam.updateProjectionMatrix(); return { window: true, f };
    }
    cam.up.set(0, 1, 0);
    if (this.shot) { // cámara de una maniobra
      const s = this.shot; cam.fov = s.fov; cam.up.set(...(s.up || [0, 1, 0])); if (s.pos) { cam.position.set(...s.pos); cam.lookAt(...s.at); return cam.updateProjectionMatrix(), {}; } cam.position.set(0, 0, 0); cam.lookAt(...s.dir); if (this.h !== this.w && this.craftCSM) cam.setViewOffset(W, H, 0, -0.12 * H, W, H); cam.updateProjectionMatrix(); return { window: true, bare: true };
    }
    if (this.drive) { // detrás del coche, o en el asiento del comandante
      const d = this.drive, y = -alt + d.y; if (this.mode === 'window') { const e = new T.Vector3(d.foot ? 0 : 0.36, d.foot ? 1.68 : 1.72, d.foot ? 0.2 : -0.05).applyEuler(new T.Euler(-d.pitch, d.yaw, -d.roll, 'YXZ')); cam.position.set(d.x + e.x, y + e.y, d.z + e.z); cam.up.set(0, 1, 0).applyEuler(new T.Euler(-d.pitch, d.yaw, -d.roll, 'YXZ')); cam.fov = 58; cam.lookAt(d.x + sin(d.yaw) * 30, y + 1.2 + Math.tan(d.pitch) * 30, d.z + cos(d.yaw) * 30); cam.updateProjectionMatrix(); return {}; }
      this.cy ??= d.yaw; const k = 1 - exp(-min(0.1, dt || 0.016) * 2.4), w = Math.atan2(sin(d.yaw - this.cy), cos(d.yaw - this.cy)); this.cy += w * k; const A = this.cy + PI + this.az, E = max(0.02, this.el), D = (this.drive.foot ? 4.6 : 8.2) * this.zoom * max(1, 0.8 * H / W); cam.position.set(d.x + sin(A) * cos(E) * D, y + 1 + sin(E) * D, d.z + cos(A) * cos(E) * D);
      cam.position.y = max(cam.position.y, -alt + d.height(cam.position.x, cam.position.z) + 0.7); cam.fov = 46; cam.lookAt(d.x, y + 1.3, d.z); const cx = W < 600 ? 0.02 : 0.06; cam.setViewOffset(W, H, -cx * W, -0.45 * (this.inset || 0), W, H); cam.updateProjectionMatrix(); return {}; }
    if (this.mode === 'ground' && !csm) {
      if (!this.gcam || hypot(this.gcam[0] - gy, this.gcam[1] - gz) > max(700, alt * 1.2)) { const v = c.groundVelocity(), k = !c.landed && c.scenario === 'descent' ? min(26, alt / 9) : 0; this.gcam = [gy + 30 + v[1] * k, gz + 14 + v[2] * k * 0.55]; }
      const p = new T.Vector3(this.gcam[0] - gy, -alt + 1.7 + this.rh(this.gcam[0], this.gcam[1]), -(this.gcam[1] - gz)), d = p.length(); cam.position.copy(p); cam.fov = max(1.2, min(52, 2 * Math.atan(7.5 / d) * 180 / PI * 1.6)); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); return {};
    }
    let D = (csm ? (pr && !c.docked ? 25 + pr.range * 1.05 : c.lem ? 34 : 25) : c.docked ? 36 : 15.5) * this.zoom * max(W / H < 1.2 ? 1.12 : 1, 1.12 * H / W) * (1 + (this.inset || 0) / H); if (c.destroyed) D *= 1 + 1.5 * min(1, crashT / 5); if (c.staged && c.sep && c.t - c.sep < 6) D *= 1.5;
    if (!this.touched && c.destroyed) this.az += dt * 0.03;
    // a mano, la cámara se pone detrás: palanca arriba, la nave se va hacia el fondo de la imagen
    if (!this.touched && this.manual && auto && !csm && !c.landed && !c.staged && c.scenario === 'descent') { const f = V([0, B[2][1], B[2][2]]), w = Math.atan2(-f.x, -f.z) + 0.16, d = Math.atan2(sin(w - this.az), cos(w - this.az)), k = 1 - exp(-min(0.1, dt) * 2.2); this.az += d * k; const q = max(0, min(1, (alt - 9) / 45)) * max(0, min(1, (420 - alt) / 200)); this.el += (0.36 + 0.5 * q - this.el) * k; const vg = c.groundVelocity(), dq = q * (1 - min(0.75, hypot(dot(vg, c.body[1]), dot(vg, c.body[2])) / 9)); this.dip = (this.dip || 0) + (dq - (this.dip || 0)) * k; }
    const e = new T.Vector3(sin(this.az) * cos(this.el), sin(this.el), cos(this.az) * cos(this.el)).multiplyScalar(D);
    e.y = max(e.y, -alt + 0.9); const foc = c.docked && !csm ? V(B[0]).multiplyScalar(5.2) : pr && !c.docked ? V(B[0]).multiplyScalar(pr.range * 0.5 + 6) : this.eva && c.landed ? V([0, B[2][1], B[2][2]]).normalize().multiplyScalar(4.6).setY(-1) : new T.Vector3(0, c.destroyed ? -1.5 : 0, 0); cam.position.copy(e).add(pr || (c.docked && !csm) || (this.eva && c.landed) ? foc : new T.Vector3()); cam.fov = 42; if (this.dip > 0.01 && this.manual && !c.landed && !c.staged && !this.touched && !csm && auto) { cam.fov = 42 + 8 * this.dip; foc.y -= D * 0.42 * this.dip; } cam.lookAt(foc);
    const sh = crashT >= 0 ? 0.9 * exp(-crashT * 2.2) : (c.thrust > 0 ? 0.012 * min(1, c.thrust / 43904) : 0) + (c.landed && c.touchdown ? 0.25 * exp(-(c.t - c.touchdown.t) * 5) : 0);
    if (sh > 0.002) { const w = performance.now() / 1000; cam.position.x += sin(w * 61) * sh; cam.position.y += sin(w * 73) * sh; cam.rotateZ(sin(w * 47) * sh * 0.02); }
    const cx = W < 600 ? (W < H * 0.8 ? 0.03 : 0.12) : 0.07; cam.setViewOffset(W, H, -cx * W, -0.45 * (this.inset || 0), W, H); cam.updateProjectionMatrix(); return {};
  }

  /** Solo se dibuja el suelo que cabe en la imagen: el abanico gira a saltos de un sector, para que los montes no tiemblen. */
  fan(U) {
    const c = this.cam; c.updateMatrixWorld(); U.uCam.value.set(c.position.x, -c.position.z); const q = new T.Vector3(), f = c.getWorldDirection(new T.Vector3()), yaw = Math.atan2(f.x, f.z); let span = 0;
    for (const x of [-1, 0, 1]) for (const y of [-1, -0.5, 0, 0.5, 1]) { q.set(x, y, 0.5).unproject(c).sub(c.position).normalize(); if (q.y < -0.85) span = PI; else if (q.y < 0.5) { let d = Math.atan2(q.x, q.z) - yaw; d = Math.abs(Math.atan2(sin(d), cos(d))); span = max(span, d); } }
    span = span > 1.2 ? PI : Math.ceil(span * 1.06 / 0.1) * 0.1; const n = span < PI ? FAN : RING, st = 2 * span / n; this.fans ??= { [FAN]: this.ground.geometry }; this.ground.geometry = this.fans[n] ??= groundGeo(n); U.uSpan.value = span + (span < PI ? 2 * st : 0); const s2 = 2 * U.uSpan.value / n; U.uYaw.value = Math.round(yaw / s2) * s2;
  }
  /** Marcas sobre el terreno: el lugar al que apunta el ordenador, el objetivo de un desafío y el destino del coche. */
  marks(c, u, n, a, r, gy, gz, alt, gnd) {
    const g = this.o.g, W = this.w, H = this.h, q = new T.Vector3(), look = this.cam.getWorldDirection(new T.Vector3()), P = (x, y, z) => { q.set(x, y, z).sub(this.cam.position); if (q.dot(look) < 0.5) return null; q.set(x, y, z).project(this.cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; };
    const ht = (x, z) => gnd + (c.terrain ? this.rh(gy + x, gz - z) * min(1, hypot(x, z) / 110) : 0) - (x * x + z * z) / (2 * c.moonRadius), label = (p, t, col, up = 14) => { g.font = '600 15px Jost, sans-serif'; g.textAlign = 'center'; const w = g.measureText(t).width + 14, X = max(w / 2 + 4, min(W - w / 2 - 4, p[0])), Y = max(this.hud && X - w / 2 < this.hud[0] && p[1] - up < this.hud[1] + 22 ? this.hud[1] + 22 : 24, p[1] - up); g.fillStyle = 'rgba(12,14,14,.72)'; g.fillRect(X - w / 2, Y - 17, w, 23); g.fillStyle = col; g.fillText(t, X, Y); };
    const ring = (x, z, R, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); let on = false; for (let i = 0; i <= 40; i++) { const X = x + sin(i * PI / 20) * R, Z = z + cos(i * PI / 20) * R, p = P(X, ht(X, Z), Z); if (!p) { on = false; continue; } on ? g.lineTo(...p) : g.moveTo(...p); on = true; } g.stroke(); }, m = (d) => (d < 950 ? Math.round(d / 5) * 5 + ' m' : (d / 1000).toFixed(1).replace('.', ',') + ' km');
    g.save();
    if (this.aimAt && !c.landed && !c.staged) { const d = sub(this.aimAt, r), x = dot(d, n), z = -dot(d, a), y = ht(x, z), p = P(x, y, z); if (p) { const R = max(6, hypot(x, y, z) * 0.012); const j = alt < 1500 ? this.judge(c, gy + x, gz - z) : null, col = j && !j.ok ? '#ff6b57' : '#8dff7a'; ring(x, z, R, col, 2.5); g.beginPath(); for (const [i, j] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { g.moveTo(p[0] + i * 4, p[1] + j * 4); g.lineTo(p[0] + i * 13, p[1] + j * 13); } g.stroke(); label([p[0], p[1] - 12], m(hypot(x, z)) + (j ? j.ok ? ', ' + SITE[j.why] : ', ' + SITE[j.why] : ''), col); } }
    if (this.goal) { const x = this.goal[0] - (gy - c.land[0]), z = -(this.goal[1] - (gz - c.land[1])), p = P(x, ht(x, z), z); ring(x, z, this.goal[2], '#ffd166', 3); if (p && !c.landed) label(p, 'Objetivo, a ' + m(hypot(x, z)), '#ffd166', this.aimAt ? 58 : 14); }
    if (this.spots) for (const [x, z] of this.spots) ring(x, z, 0.7, '#ffd16699', 2);
    if (this.drive && this.dest) { const [x, z, t] = this.dest, y = gnd + this.drive.height(x, z), p = P(x, y + 3, z); if (p) { g.strokeStyle = '#ffd166'; g.lineWidth = 2; const b = P(x, y, z); if (b) { g.beginPath(); g.moveTo(...b); g.lineTo(...p); g.stroke(); } label(p, `${t}, a ${m(hypot(x - this.drive.x, z - this.drive.z))}`, '#ffd166'); } }
    g.restore();
  }
  /** Altura del suelo respecto a la nave, tal como se dibuja: llano alrededor de ella y relieve medido más allá. */
  field(c) { const [gy, gz] = c.place(), rel = c.relief(), R = c.moonRadius; return (x, z) => { const d = hypot(x, z), t = max(0, min(1, (d - 20) / 90)), k = t * t * (3 - 2 * t); return (c.terrain ? (c.terrain.height(gy - c.land[0] + x, gz - c.land[1] - z) - rel) * k : 0) - d * d / (2 * R); }; }
  /** A mano: dónde vas a tocar si no cambias nada. Verde si la deriva cabe en el tren de aterrizaje. */
  guide(c, u, n, a, alt, gnd) {
    const v = c.groundVelocity(), y = dot(v, n), z = dot(v, a), vv = dot(v, u), h = alt - 3, hs = hypot(y, z); if (h > 350 || h < 0.3) return; const T0 = min(14, h / max(0.6, -vv)), g = this.o.g, W = this.w, H = this.h, q = new T.Vector3();
    const P = (x, zz) => { q.set(x, gnd + this.rh(this.gyz[0] + x, this.gyz[1] - zz) * min(1, hypot(x, zz) / 60), zz).project(this.cam); return q.z < 1 ? [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H] : null; }, X = y * T0, Z = -z * T0, q0 = this.judge(c, this.gyz[0] + X, this.gyz[1] - Z), col = q0 && !q0.ok ? '#ff6b57' : hs < 1.22 ? '#8dff7a' : hs < 3 || h > 60 ? '#f2b134' : '#ff6b57';
    const ring = (cx, cz, r, dash) => { g.beginPath(); let on = false; for (let i = 0; i <= 36; i++) { const p = P(cx + sin(i * PI / 18) * r, cz + cos(i * PI / 18) * r); if (!p) { on = false; continue; } on ? g.lineTo(...p) : g.moveTo(...p); on = true; } g.setLineDash(dash); g.stroke(); g.setLineDash([]); };
    g.save(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.55)'; ring(0, 0, 4.6, [3, 5]); g.strokeStyle = col; g.lineWidth = 3; ring(X, Z, 4.6, []); const A = P(0, 0), B = P(X, Z); if (A && B && hs > 0.4) { g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.stroke(); g.beginPath(); g.arc(...B, 4, 0, 7); g.fillStyle = col; g.fill(); }
    if (q0 && B) { this.tag(B, q0.ok ? (h < 120 ? 'Suelo ' + SITE[q0.why] : '') : this.fault(q0), q0.ok ? '#8dff7a' : '#ff6b57', 26); if (!q0.ok || this.good && hypot(this.good.y - this.gyz[0] - X, this.good.z - this.gyz[1] + Z) > 12) this.show(c, g, ring, P); }
    g.restore();
  }
  /** Qué tal es el suelo en un punto, sin repetir la cuenta en cada fotograma. */
  judge(c, y, z) { if (!c.ground || c.smooth || !c.land) return null; const j = this.jd; if (j && j.g === c.ground && hypot(j.y - y, j.z - z) < 0.6) return j.q; const q = c.ground.site(y, z, c.heading().yaw); this.jd = { g: c.ground, y, z, q }; return q; }
  fault(q) { return q.why === 'crater' ? `Cráter, ${Math.round(q.slope)}° de cuesta` : q.why === 'rock' ? `Roca de ${q.rock.toFixed(1).replace('.', ',')} m` : 'Bulto bajo la nave'; }
  tag(p, t, col, up) { if (!t) return; const g = this.o.g; g.font = '600 15px Jost, sans-serif'; g.textAlign = 'center'; const w = g.measureText(t).width + 14, X = max(w / 2 + 4, min(this.w - w / 2 - 4, p[0])), Y = p[1] + up; g.fillStyle = 'rgba(12,14,14,.72)'; g.fillRect(X - w / 2, Y - 17, w, 23); g.fillStyle = col; g.fillText(t, X, Y); }
  /** Si lo de abajo no vale, señala el sitio llano más cercano a donde vas. */
  show(c, g, ring, P) {
    if (this.hints === false) return; const now = performance.now(), [gy, gz] = this.gyz; if (!this.good || now > this.goodT || this.goodG !== c.ground) { const v = c.groundVelocity(), { n, a } = c.heading(), k = hypot(...v) / 0.9 + 2; this.good = c.ground.find(gy + dot(v, n) * k, gz + dot(v, a) * k, 200); this.goodT = now + 1500; this.goodG = c.ground; }
    const s = this.good; if (!s) return; const X = s.y - gy, Z = gz - s.z, p = P(X, Z); g.strokeStyle = '#7fd4ff'; g.lineWidth = 2; ring(X, Z, 6, [6, 4]); if (p && p[0] > 0 && p[0] < this.w) this.tag(p, `Llano, a ${Math.round(hypot(X, Z) / 5) * 5} m`, '#7fd4ff', -14);
  }
  /** Pasa el relieve del vuelo a la tarjeta gráfica, una vez, y dice dónde está la nave. */
  relief(c, gy, gz) {
    const U = this.gu, t = c.terrain; U.uTer.value = t ? t.levels.length - 1 : 0; if (!t) return; U.uPos.value.set(gy - c.land[0], gz - c.land[1]); if (this.terr === t) return; this.terr = t;
    t.levels.forEach((l, i) => {
      const { w, h, H, S, step } = l, a = new Uint16Array(w * h * 4), F = T.DataUtils.toHalfFloat;
      for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) { const e = H[k + (x < w - 1 ? 1 : 0)], o = H[k - (x ? 1 : 0)], n = H[k + (y < h - 1 ? w : 0)], s = H[k - (y ? w : 0)]; a[k * 4] = F(H[k]); a[k * 4 + 1] = F((e - o) / (2 * step)); a[k * 4 + 2] = F((n - s) / (2 * step)); a[k * 4 + 3] = F(S[k] / 70); }
      const x = new T.DataTexture(a, w, h, T.RGBAFormat, T.HalfFloatType); x.minFilter = x.magFilter = T.LinearFilter; x.needsUpdate = true; U['uT' + i].value?.dispose?.(); U['uT' + i].value = x; U['uL' + i].value.set(l.x0, l.y0, 1 / step, 0); U['uS' + i].value.set(w, h);
    });
  }
  rockField(gy, gz, y, on, alt, dv) {
    const near = on !== undefined && alt < 420; this.rocks.visible = this.rockSh.visible = near; if (!near) return;
    // cerca, todas; lejos, solo las grandes, que son las que hay que esquivar
    const C = 9, N = 11, F = 26, ci = Math.floor(gy / C), cj = Math.floor(gz / C), key = ci + ',' + cj; if (this.rk !== key || this.rg !== this.soil) { this.rk = key; if (this.rg !== this.soil) this.rm = new Map(); this.rg = this.soil; this.rl = []; if (this.rm.size > 9000) this.rm.clear(); const far = alt > 12 && !dv ? F : N;
      for (let i = -far; i <= far; i++) for (let j = -far; j <= far; j++) { const k = (ci + i) * 65536 + cj + j; let r = this.rm.get(k); if (r === undefined) this.rm.set(k, r = this.soil.rock(ci + i, cj + j)); if (r && this.rl.length < 700 && (r[2] > 0.4 || max(Math.abs(i), Math.abs(j)) <= N)) this.rl.push(r); } }
    const m = new T.Matrix4(), q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), a = L3.x / L3.y, b = L3.z / L3.y, P = new T.Matrix4().set(1, -a, 0, a * y, 0, 0, 0, y + 0.01, 0, -b, 1, b * y, 0, 0, 0, 1);
    this.rl.forEach(([p, z, s, r], i) => { if (dv) { const X = p - gy + dv.x, Z = -(z - gz) + dv.z, near = hypot(X, Z) < 7 || hypot(p - gy, z - gz) < 1.7, d = near ? 0.0001 : s, yy = y + dv.height(X, Z), Pd = P.clone(); Pd.elements[12] = a * yy; Pd.elements[13] = yy + 0.01; Pd.elements[14] = b * yy; m.compose(new T.Vector3(X, yy + d * 0.3, Z), q.setFromAxisAngle(Y, r), new T.Vector3(d, d, d)); this.rocks.setMatrixAt(i, m); this.rockSh.setMatrixAt(i, m.premultiply(Pd)); return; }
      const d = hypot(p - gy, z - gz) < 4.6 ? 0.0001 : s; m.compose(new T.Vector3(p - gy, y + d * 0.3, -(z - gz)), q.setFromAxisAngle(Y, r), new T.Vector3(d, d, d)); this.rocks.setMatrixAt(i, m); this.rockSh.setMatrixAt(i, m.premultiply(P)); });
    this.rocks.count = this.rockSh.count = this.rl.length; this.rocks.instanceMatrix.needsUpdate = this.rockSh.instanceMatrix.needsUpdate = true;
  }

  effects(c, ct, y, gy, gz, G) {
    const fh = this.h * this.pr / (2 * Math.tan(this.cam.fov * PI / 360)), dead = ct >= 0;
    this.gu.uCrash.value = dead ? 5.5 : 0; this.gu.uHit.value.set(0, 0);
    if (dead && this.hitT !== c.touchdown.t) {
      this.hitT = c.touchdown.t; const v = c.impactV || [0, 0, 0], sp = min(1.5, hypot(c.touchdown.vs, c.touchdown.hs) / 40), hv = [v[1], -v[2]], hl = hypot(...hv) || 1, dv = [hv[0] / hl, hv[1] / hl], push = min(26, hl * 0.45);
      this.ejecta.fire((i) => { const a = rnd() * 2 * PI, ring = i < 3400, s = ring ? 6 + rnd() ** 2 * 46 * (0.6 + sp) : 3 + rnd() * 24, e = ring ? 0.35 + rnd() * 0.5 : 0.8 + rnd() * 0.75; return { p: [sin(a) * rnd() * 3, 0.1, cos(a) * rnd() * 3], v: [sin(a) * cos(e) * s + dv[0] * push * rnd(), sin(e) * s, cos(a) * cos(e) * s + dv[1] * push * rnd()], s: 0.09 + rnd() * 0.42, a: 0.3 + rnd() * 0.6, t: rnd() * 0.12 }; }, 0xc2bdb0);
      this.blaze.fire(() => { const a = rnd() * 2 * PI, e = rnd() * 1.5, s = 3 + rnd() ** 1.5 * 34; return { p: [rnd() * 2 - 1, 0.6, rnd() * 2 - 1], v: [sin(a) * cos(e) * s + dv[0] * push * 0.7, sin(e) * s, cos(a) * cos(e) * s + dv[1] * push * 0.7], s: 0.8 + rnd() * 2.6, a: 0.1 + rnd() * 0.3 }; }, 0xffa050);
      this.cd = this.chunks.map((m, i) => { const a = rnd() * 2 * PI, s = 3 + rnd() * 17 * (0.5 + sp), e = 0.4 + rnd() * 0.9; return { v: [sin(a) * cos(e) * s + dv[0] * push, sin(e) * s, cos(a) * cos(e) * s + dv[1] * push], w: [rnd() * 9 - 4, rnd() * 9 - 4, rnd() * 9 - 4], y: 0.12 + rnd() * 0.1, big: 0 }; });
      if (!this.wreck) { this.wreck = new T.Group(); this.wD = this.desc.clone(); this.wA = this.asc.clone(); this.wreck.add(this.wD, this.wA); this.s.add(this.wreck); } this.wv = [dv[0] * push * 0.6 + 3, 5 + 5 * sp, dv[1] * push * 0.6 - 2];
    }
    const arc = (v, t) => { const tl = 2 * v[1] / G, q = min(t, tl); return [v[0] * q, v[1] * q - 0.5 * G * q * q, v[2] * q, q]; };
    this.chunks.forEach((m, i) => { m.visible = dead; if (!dead) return; const k = this.cd[i], p = arc(k.v, ct); m.position.set(p[0], y + k.y + max(0, p[1]), p[2]); m.rotation.set(k.w[0] * p[3], k.w[1] * p[3], k.w[2] * p[3]); });
    if (this.wreck) { this.wreck.visible = dead; if (dead) { this.wD.visible = !c.staged; this.wD.position.set(0.6, y + 1.35, 0.4); this.wD.scale.set(1.08, 0.42, 1.02); this.wD.rotation.set(0.22, 0.5, 0.3); const p = arc(this.wv, ct); this.wA.position.set(p[0], y + 0.65 + max(0, p[1]), p[2]); this.wA.rotation.set(p[3] * 0.55 + 0.3, p[3] * 0.2, p[3] * 0.9 + 0.5); this.wA.scale.set(1, 0.86, 1); } }
    this.ejecta.m.visible = dead && ct < 70; if (dead) this.ejecta.at(ct, new T.Vector3(0, y, 0), fh, G);
    this.blaze.m.visible = dead && ct < 3.5; if (dead) { this.blaze.at(ct, new T.Vector3(0, y, 0), fh, G); const b = this.blaze.m.material.uniforms; b.a.value = 1.3 * exp(-ct * 1.5); b.c.value.setRGB(1, 0.32 + 0.45 * exp(-ct * 2.5), 0.1 + 0.4 * exp(-ct * 4)); }
    const f = dead ? exp(-ct * 2.6) : 0; this.flash.visible = f > 0.01; if (f) { this.flash.position.set(0, y + 2, 0); this.flash.scale.setScalar(12 + min(ct, 1.2) * 40); this.flash.material.opacity = f; this.fire.intensity = 900 * f; this.fire.position.set(0, y + 4, 0); }
    // láminas arrancadas al separar etapas
    const st = c.staged && c.stage ? (c.sep ?? c.liftoff) : undefined, age = st === undefined ? -1 : c.t - st;
    if (age >= 0 && age < 8 && !dead) { if (this.sepT !== st) { this.sepT = st; this.sepAt = [gy, gz, y]; this.foil.fire(() => { const a = rnd() * 2 * PI, s = 4 + rnd() * 22, e = rnd() * 0.7 - 0.1; return { p: [sin(a) * 1.8, 2.8, cos(a) * 1.8], v: [sin(a) * cos(e) * s, sin(e) * s, cos(a) * cos(e) * s], s: 0.05 + rnd() * 0.16, a: 0.95 }; }, 0xe8bd62); }
      this.foil.m.visible = true; const d = this.sepAt; this.foil.at(age, new T.Vector3(d[0] - gy, c.sep ? min(0, y - d[2]) : y, -(d[1] - gz)), fh, G);
    } else this.foil.m.visible = false;
  }
  /** Se perdió la señal: nieve en la imagen que se desvanece. */
  noise(t) { const g = this.o.g, k = max(0, 0.55 - (t - 0.25) * 0.5); if (k <= 0) return; for (let i = 0; i < 160 * k; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.35 * k})`; g.fillRect(Math.random() * this.w, Math.random() * this.h, 20 + Math.random() * 130, 1.4); } }
}
