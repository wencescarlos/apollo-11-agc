import * as T from '../../vendor/three.module.min.js';
import { rotateBasis, unit, dot, cross, mulS, add, sub, len } from '../sim/math.js';
import { geo, surface, gravity, OMEGA_EARTH } from '../sim/earth.js';
import { Kit, box, cyl, ball, lathe, canvasTex, plume, descentStage, ascentStage, csmModel, brokenBay, moonBall } from './view3d.js';

/*
 * Escena de la Tierra: el planeta y el cielo se calculan rayo a rayo en la tarjeta gráfica, desde la rampa
 * hasta el espacio con la misma fórmula. Las naves van en metros alrededor del punto de referencia de la nave.
 */
const { PI, sin, cos, min, max, sqrt, exp, hypot, abs, tan } = Math;
const V = (v) => new T.Vector3(v[1], v[0], -v[2]);          // v = [arriba, norte, adelante]
const REF = 103, CSM_REF = 99.7, PAD_Y = 14;                 // estación del punto de referencia, desde la base del cohete
const clamp01 = (x) => max(0, min(1, x)), smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const SKY_F = `
precision highp float; varying vec2 q; uniform mat4 uInv; uniform mat3 uCam,uGeo; uniform vec3 uP,uSun; uniform float uC,uR,uH,uNear,uLon,uHeat,uCloud,uExp; uniform sampler2D uW,uN; uniform vec4 uB;
const vec3 BR=vec3(.0058,.0135,.0331); const float BM=.0035;
float h1(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p,int o){ float a=.5,s=0.; for(int i=0;i<6;i++){ if(i>=o) break; s+=a*n3(p); p=p*2.03+7.1; a*=.5; } return s; }
void main(){ vec4 e=uInv*vec4(q,1.,1.); vec3 d=normalize(uCam*(e.xyz/e.w)); float b=dot(d,uP),D=b*b-uC; float tg=-1.; if(D>0.&&b<0.){ tg=uC/(-b+sqrt(D)); }
  float top=70.,ct=dot(uP,uP)-(uR+top)*(uR+top),Dt=b*b-ct; float t0=0.,t1=0.; if(Dt>0.){ float s=sqrt(Dt); t0=max(0.,-b-s); t1=max(0.,-b+s); } if(tg>0.) t1=min(t1,tg);
  vec3 col=vec3(0.); float hit=0.;
  if(tg>0.){ hit=1.; vec3 n=normalize(uP+d*tg); vec3 g=uGeo*n; float la=atan(g.z*1.0067395,length(g.xy))*57.29578,lo=atan(g.y,g.x)*57.29578; vec2 uv=vec2(lo/360.+.5,la/180.+.5);
    float px=max(uH*.0015,tg*.0012); vec4 w=texture2D(uW,uv); vec2 nu=(vec2(lo-uLon,la)-uB.xy)/(uB.zw-uB.xy); float in1=step(0.,min(min(nu.x,nu.y),min(1.-nu.x,1.-nu.y)))*uNear; if(in1>0.){ vec2 k=smoothstep(vec2(0.),vec2(.06),nu)*smoothstep(vec2(0.),vec2(.06),1.-nu); w=mix(w,texture2D(uN,nu),k.x*k.y*(1.-smoothstep(60.,260.,uH))); }
    float land=w.a; vec3 al=w.rgb; float nz=fb(g*uR*.09,4)*smoothstep(14.,2.,px)+.5*(1.-smoothstep(14.,2.,px)); float fine=px<1.2?fb(g*uR*2.3,4):.5; al*=mix(1.,.55+.9*nz,land*.8)*mix(1.,.7+.6*fine,land); al*=mix(.93+.14*fb(g*uR*.02,3),1.,land);
    float nl=dot(n,uSun); float day=smoothstep(-.1,.25,nl); vec3 lit=al*(max(nl,0.)*1.35+.10*day)+vec3(.004,.007,.012)*(1.-day)*step(uH,30.);
    if(land<.5){ vec3 h=normalize(uSun-d); vec3 nn=n; if(px<.6){ float a=(1.-px/.6)*.05; nn=normalize(n+a*(vec3(n3(g*uR*9.),n3(g*uR*9.+31.),n3(g*uR*9.+57.))-.5)); } float sp=pow(max(dot(nn,h),0.),px<2.?180.:70.); lit+=vec3(1.,.93,.8)*sp*1.1*day; lit+=vec3(.10,.17,.25)*pow(1.-max(dot(n,-d),0.),4.)*day; }
    // nubes
    if(uCloud>0.){ float c=fb(g*9.+vec3(0.,0.,3.),5); float c2=fb(g*41.+c*2.,5); float cv=smoothstep(.50,.72,c*.62+c2*.44+.06*sin(la*.13)); float c3=px<3.?fb(g*uR*.35,4):.5; cv*=.75+.5*c3; cv=clamp(cv,0.,1.)*uCloud; vec3 cc=vec3(1.,.985,.96)*(max(nl,0.)*1.25+.09*day)*(.72+.45*c2); lit=mix(lit,cc,cv*.92); }
    col=lit; }
  if(t1>t0){ float mu=dot(d,uSun),pr=.0597*(1.+mu*mu),gm=.76,pm=.1194*(1.-gm*gm)*(1.+mu*mu)/((2.+gm*gm)*pow(1.+gm*gm-2.*gm*mu,1.5)); vec3 L=vec3(0.),od=vec3(0.); float L0=t1-t0;
    for(int i=0;i<14;i++){ float a=float(i)/14.,b2=float(i+1)/14.; if(t0<.5){ a*=a; b2*=b2; } float s0=t0+L0*a,ds=L0*(b2-a); vec3 p=uP+d*(s0+ds*.5); float r=length(p),h=max(r-uR,0.); float m=dot(p,uSun)/r; float dr=exp(-h/8.),dm=exp(-h/1.4);
      vec3 st=BR*dr*ds+BM*dm*ds; float am=1./(max(m,0.)+.055+.5*exp(-14.*max(m+.02,0.))*.2); vec3 sun=exp(-(BR*8.*dr+BM*1.4*dm)*am)*smoothstep(-.12,.04,m); vec3 T=exp(-(od+st*.5)); L+=T*sun*(BR*dr*pr+vec3(BM*dm*pm))*ds; L+=T*(BR*dr*.013+BM*dm*.02)*ds*smoothstep(-.1,.3,m)*sun; od+=st; }
    col=col*exp(-od)+L*15.; }
  if(hit<.5){ float s=dot(d,uSun); col+=vec3(1.,.96,.88)*(smoothstep(.99994,.99998,s)*6.+.55*pow(max(s,0.),1400.)+.10*pow(max(s,0.),90.)); }
  col+=uHeat*vec3(.9,.28,.12)*.5;
  col=1.-exp(-col*1.25*uExp); float gr=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5)-.5; gl_FragColor=vec4(pow(max(col,0.),vec3(.82))+gr*.008,1.); }`;

// ---- Mapas ------------------------------------------------------------------------------------
/** Mapa del mundo, para la Tierra vista desde la Luna. */
let world; export const worldMap = () => (world ??= fetch('data/earth.json').then((x) => x.json()).then((d) => flip(paint(2048, 1024, [-180, -90, 180, 90], unpack(d.world, d.k)))));
function unpack(list, k) { return list.map((r) => { let x = 0, y = 0; const o = []; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; o.push([x / k, y / k]); } return o; }); }
function paint(w, h, box4, sets, detail) {
  const [x0, y0, x1, y1] = box4, X = (l) => (l - x0) / (x1 - x0) * w, Y = (l) => (y1 - l) / (y1 - y0) * h;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.beginPath(); for (const r of sets) { r.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])))); g.closePath(); } g.fillStyle = '#fff'; g.fill('evenodd'); if (detail) { g.beginPath(); g.ellipse(X(-80.655), Y(28.61), 0.0607 / (x1 - x0) * w, 0.13 / (y1 - y0) * h, -0.12, 0, 7); g.fill(); } // la isla Merritt, que el mapa simplifica
  const mask = g.getImageData(0, 0, w, h), blur = document.createElement('canvas'); blur.width = w; blur.height = h; const bg = blur.getContext('2d'); bg.filter = `blur(${detail ? 9 : 5}px)`; bg.drawImage(c, 0, 0); const soft = bg.getImageData(0, 0, w, h).data;
  const d = mask.data, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let j = 0; j < h; j++) { const lat = y1 - (j + 0.5) / h * (y1 - y0), al = abs(lat); for (let i = 0; i < w; i++) { const o = (j * w + i) * 4, land = d[o + 3] / 255, lon = x0 + (i + 0.5) / w * (x1 - x0), s = soft[o + 3] / 255; let t;
    if (detail) t = mix([0.30, 0.37, 0.18], [0.50, 0.47, 0.32], clamp01((1 - s) * 1.6 + 0.2 * sin(lon * 31) * sin(lat * 27))); else {
      const desert = smooth(8, 18, al) * (1 - smooth(30, 40, al)) * ((lon > -18 && lon < 78 && lat > 0) || (lon > 112 && lon < 146 && lat < 0) || (lon > -118 && lon < -100 && lat > 0) || (lon > 12 && lon < 26 && lat < 0) || (lon < -68 && lon > -74 && lat < 0) ? 1 : 0.1);
      t = mix([0.12, 0.22, 0.08], [0.24, 0.29, 0.13], smooth(5, 28, al)); t = mix(t, [0.60, 0.48, 0.31], desert); t = mix(t, [0.22, 0.27, 0.16], smooth(45, 58, al)); t = mix(t, [0.86, 0.89, 0.93], smooth(62, 74, al + (lon < -15 && lon > -60 && lat > 0 ? 9 : 0))); }
    const sea = mix([0.012, 0.055, 0.13], detail ? [0.05, 0.24, 0.27] : [0.04, 0.19, 0.24], clamp01(s * (detail ? 1.7 : 1.1))), ice = !detail && land < 0.5 && (lat > 78 || lat < -68) ? 0.8 : 0, v = land > 0.5 ? t : mix(sea, [0.85, 0.89, 0.93], ice);
    d[o] = v[0] * 255; d[o + 1] = v[1] * 255; d[o + 2] = v[2] * 255; d[o + 3] = land > 0.5 ? 255 : 1; } }
  const tx = new T.DataTexture(new Uint8Array(d.buffer), w, h, T.RGBAFormat); tx.flipY = true; tx.magFilter = T.LinearFilter; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.anisotropy = 4; if (!detail) tx.wrapS = T.RepeatWrapping; tx.needsUpdate = true; return tx;
}
const flip = (t) => { const { data, width: w, height: h } = t.image, o = new Uint8Array(data.length); for (let j = 0; j < h; j++) o.set(data.subarray((h - 1 - j) * w * 4, (h - j) * w * 4), j * w * 4); t.image.data = o; t.flipY = false; return t; };

// ---- Cohete --------------------------------------------------------------------------------------
const wrap = (h, f, w = 1024) => canvasTex(w, h, f, true);
const letters = (g, t, x, y0, dy, size, color) => { g.fillStyle = color; g.font = `700 ${size}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; [...t].forEach((c, i) => g.fillText(c, x, y0 + i * dy)); };
function rocketParts(M) {
  const S = (o) => new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0.05, envMapIntensity: 0.35, envMap: M.white.envMap, ...o }), white = S({ color: 0xe9e9e4 }), black = S({ color: 0x17181a }), steel = S({ color: 0x8c8f92, metalness: 0.5, roughness: 0.4 }), bell = S({ color: 0x4a4644, metalness: 0.6, roughness: 0.45, side: T.DoubleSide }), silver = S({ color: 0xb8bdc0, metalness: 0.55, roughness: 0.36 });
  // Primera etapa: 42 m. Bloques negros en cuartos, bandera y letras
  const s1 = wrap(1024, (g, w, h) => { g.fillStyle = '#ebebe6'; g.fillRect(0, 0, w, h); const Y = (m) => h * (1 - m / 42), blk = (a, b, k, o = 0) => { g.fillStyle = '#17181a'; for (let i = 0; i < 4; i++) if ((i + o) % 2 === k) g.fillRect(i * w / 4, Y(b), w / 4, Y(a) - Y(b)); }; blk(0, 11, 0); blk(17.6, 24, 1); blk(38.3, 42, 0); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; for (let i = 0; i < 96; i++) for (const [a, b] of [[11, 17.6], [24, 26], [36.5, 42]]) { g.beginPath(); g.moveTo(i * w / 96, Y(a)); g.lineTo(i * w / 96, Y(b)); g.stroke(); }
    for (const x of [w * 0.125, w * 0.625]) letters(g, 'USA', x, Y(35), h * 0.062, 66, '#b3271e'); for (const x of [w * 0.375, w * 0.875]) { const fw = 84, fh = 50, fx = x - fw / 2, fy = Y(35.5); for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#b22234'; g.fillRect(fx, fy + i * fh / 13, fw, fh / 13 + 0.5); } g.fillStyle = '#2c2f6b'; g.fillRect(fx, fy, fw * 0.42, fh * 0.54); } });
  const s2 = wrap(1024, (g, w, h) => { g.fillStyle = '#ecece8'; g.fillRect(0, 0, w, h); const Y = (m) => h * (1 - m / 25); g.fillStyle = '#17181a'; for (let i = 0; i < 4; i++) if (i % 2) g.fillRect(i * w / 4, Y(3.2), w / 4, Y(0) - Y(3.2)); for (const x of [w * 0.125, w * 0.625]) letters(g, 'UNITEDSTATES', x, Y(21.5), h * 0.052, 44, '#b3271e'); g.strokeStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < 80; i++) { g.beginPath(); g.moveTo(i * w / 80, Y(21.8)); g.lineTo(i * w / 80, Y(25)); g.stroke(); } });
  const s4 = wrap(512, (g, w, h) => { g.fillStyle = '#ecece8'; g.fillRect(0, 0, w, h); const Y = (m) => h * (1 - m / 13); g.fillStyle = '#17181a'; for (let i = 0; i < 4; i++) if (i % 2) g.fillRect(i * w / 4, Y(3), w / 4, Y(0) - Y(3)); for (const x of [w * 0.125, w * 0.625]) letters(g, 'USA', x, Y(9), h * 0.1, 44, '#b3271e'); });
  const G = {}, k = () => new Kit(), tube = (kit, tex, r, y0, y1) => kit.add(S({ map: tex }), cyl(r, r, y1 - y0, 64, true), [0, (y0 + y1) / 2, 0]);
  const f1 = lathe([[0.45, 3.2], [0.62, 2.6], [1.15, 1.2], [1.62, 0], [1.86, -1.6]], 28), j2 = lathe([[0.2, 1.7], [0.3, 1.2], [0.75, 0.3], [1.02, -0.9]], 24);
  let q = k(); tube(q, s1, 5.03, 0, 42); q.add(black, cyl(5, 5, 0.3, 48), [0, 0.1, 0]).add(steel, cyl(4.7, 4.9, 0.5, 48), [0, 42.1, 0]);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, s = sin(a), c = cos(a); q.add(bell, f1, [s * 4.6, -2.6, c * 4.6]).add(white, lathe([[1.9, 0], [1.6, 3.4], [0.3, 6.6], [0.001, 6.8]], 20), [s * 4.5, -1.2, c * 4.5]); const fin = new T.Shape([[0, 0], [2.9, -0.4], [2.9, 1.6], [0, 5.4]].map((p) => new T.Vector2(...p))); const fg = new T.ExtrudeGeometry(fin, { depth: 0.22, bevelEnabled: false }); fg.translate(5.4, 0, -0.11); q.add(white, fg, [0, 0.6, 0], [0, a - PI / 2, 0]); } q.add(bell, f1, [0, -2.6, 0]); G.S1 = q.build();
  q = k(); q.add(white, cyl(5.035, 5.035, 5, 64, true), [0, 44.6, 0]).add(steel, cyl(4.95, 4.95, 5, 48, true), [0, 44.6, 0]); for (let i = 0; i < 8; i++) { const a = i * PI / 4 + 0.2; q.add(white, box(0.5, 3.4, 0.5), [sin(a) * 5.2, 44.4, cos(a) * 5.2], [0, a, 0]); } G.ring = q.build();
  q = k(); tube(q, s2, 5.03, 47.1, 72); q.add(black, lathe([[0.001, 45.6], [2.5, 45.9], [4.3, 46.6], [5, 47.4]], 48)).add(silver, lathe([[5, 71.9], [4.2, 73.4], [2.4, 74.6], [0.001, 75]], 48)); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; q.add(bell, j2, [sin(a) * 2.7, 44.2, cos(a) * 2.7]); } q.add(bell, j2, [0, 44.2, 0]); G.S2 = q.build();
  q = k(); q.add(black, cyl(3.32, 5.03, 3.6, 64, true), [0, 73.8, 0]).add(white, cyl(3.33, 5.04, 1.3, 64, true), [0, 74.95, 0], [0, 0, 0], [0.9, 1, 0.9]); G.cone = q.build();
  q = k(); tube(q, s4, 3.32, 75.6, 88.6); q.add(black, lathe([[0.001, 74.9], [1.6, 75.1], [3.2, 75.8]], 40)).add(bell, j2, [0, 73.6, 0]).add(silver, cyl(3.33, 3.33, 0.9, 64, true), [0, 89, 0]).add(black, cyl(3.34, 3.34, 0.12, 64, true), [0, 88.5, 0]); for (const s of [-1, 1]) q.add(white, box(0.9, 2.4, 0.8), [s * 3.6, 77.4, 0]).add(black, cyl(0.15, 0.3, 0.5, 10, true), [s * 3.7, 76, 0]); q.add(steel, lathe([[3.3, 89.4], [2.4, 89.2], [0.001, 88.6]], 40)); G.S4 = q.build();
  q = k(); q.add(S({ color: 0xe9e9e4, side: T.DoubleSide }), cyl(1.98, 3.32, 7.1, 64, true), [0, 93, 0]); for (let i = 0; i < 4; i++) { const a = i * PI / 2; q.rod(black, [sin(a) * 3.34, 89.5, cos(a) * 3.34], [sin(a) * 1.99, 96.5, cos(a) * 1.99], 0.03, 4); } G.SLA = q.build();
  // torre de escape con la cubierta protectora blanca
  q = k(); const y0 = 103.35; q.add(white, lathe([[1.97, y0 - 0.02], [1.95, y0 + 0.2], [0.5, y0 + 2.85], [0.001, y0 + 2.95]], 40)); for (const x of [-1, 1]) for (const z of [-1, 1]) q.rod(steel, [x * 0.55, y0 + 2.5, z * 0.55], [x * 0.3, y0 + 5.8, z * 0.3], 0.05); for (const y of [3.4, 4.3, 5.2]) for (const [a, b] of [[[-1, -1], [1, 1]], [[1, -1], [-1, 1]]]) { const r = 0.55 - (y - 2.5) * 0.075; q.rod(steel, [a[0] * r, y0 + y, a[1] * r], [b[0] * r, y0 + y + 0.6, b[1] * r], 0.03, 4); }
  q.add(white, cyl(0.33, 0.33, 4.7, 24), [0, y0 + 8.3, 0]).add(black, cyl(0.34, 0.42, 0.5, 24), [0, y0 + 5.8, 0]).add(white, new T.ConeGeometry(0.33, 0.9, 24), [0, y0 + 11.1, 0]); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; q.add(bell, cyl(0.1, 0.3, 0.7, 14, true), [sin(a) * 0.5, y0 + 5.75, cos(a) * 0.5], [cos(a) * -0.55, 0, sin(a) * 0.55]); } G.les = q.build();
  for (const g of Object.values(G)) g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return G;
}
function launchTower(M) {
  const k = new Kit(), red = new T.MeshStandardMaterial({ color: 0xa8331f, roughness: 0.75 }), grey = new T.MeshStandardMaterial({ color: 0x9b9a93, roughness: 0.95 }), dark = new T.MeshStandardMaterial({ color: 0x55554f, roughness: 0.9 }), W = 6, H = 116, cx = 24;
  k.add(grey, box(120, PAD_Y - 6, 105), [8, (PAD_Y - 6) / 2 - PAD_Y, 0]).add(dark, box(49, 6, 41), [14, -4.4, 0]); for (const s of [-1, 1]) k.add(grey, box(150, 1.2, 40), [8, -PAD_Y + 0.7, s * 70]);
  for (const x of [-W, W]) for (const z of [-W, W]) k.rod(red, [cx + x, -2, z], [cx + x * 0.92, H, z * 0.92], 0.42, 5);
  for (let i = 0; i < 17; i++) { const y = i * 6.8, b = y + 6.8, c = [[-W, -W], [W, -W], [W, W], [-W, W]]; k.add(red, box(W * 2, 0.35, W * 2), [cx, y, 0]); c.forEach((p, j) => { const n = c[(j + 1) % 4]; k.rod(red, [cx + p[0], i % 2 ? y : b, p[1]], [cx + n[0], i % 2 ? b : y, n[1]], 0.17, 4); }); }
  k.rod(red, [cx, H, 0], [cx, H + 9, 0], 0.7, 6).rod(red, [cx + 9, H + 5, 0], [cx - 21, H + 5, 0], 0.5, 6).rod(red, [cx, H + 9, 0], [cx - 20, H + 5.4, 0], 0.12, 4);
  const tower = k.build(), arms = [20, 38, 46, 58, 71, 77, 88, 95, 101].map((y, i) => { const a = new Kit(), L = i === 1 ? 9 : y > 74 ? 13.5 : 12; a.add(red, box(L, 0.25, 1.5), [-L / 2, 0, 0]).rod(red, [0, 2.4, 0.7], [-L, 2, 0.7], 0.13, 4).rod(red, [0, 2.4, -0.7], [-L, 2, -0.7], 0.13, 4); for (let j = 0; j < 6; j++) for (const z of [-0.7, 0.7]) a.rod(red, [-j * L / 6, j % 2 ? 0 : 2.3, z], [-(j + 1) * L / 6, j % 2 ? 2.2 : 0, z], 0.08, 4); if (i === 8) a.add(M.white, box(2.6, 2.6, 2.6), [-L, 1.4, 0]); const g = a.build(); g.position.set(cx - W, y, 0); return g; });
  const g = new T.Group(); g.add(tower, ...arms); g.arms = arms; g.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return g;
}
function capsule(M) {
  const k = new Kit(), heat = new T.MeshStandardMaterial({ color: 0x6a5038, roughness: 0.95 }); // origen en el centro de masas, morro hacia +Y
  k.add(M.chrome, lathe([[1.955, -0.72], [1.95, -0.5], [0.42, 2.3], [0.4, 2.45], [0.001, 2.5]], 48)).add(heat, lathe([[0.001, -1.32], [0.9, -1.22], [1.6, -1.02], [1.9, -0.85], [1.955, -0.7]], 48));
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; k.add(M.glass, box(0.34, 0.3, 0.05), [sin(a) * 1.33, 0.62, cos(a) * 1.33], [-0.49, a, 0]); } const g = k.build(); g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); return g;
}
function chuteMesh(r, n, colors) {
  const g = new T.SphereGeometry(r, n, 10, 0, 2 * PI, 0, PI * 0.46).toNonIndexed(), p = g.attributes.position, c = [], o = new T.Color(); for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3, s = Math.floor((Math.atan2(z, x) + PI) / (2 * PI) * n / 2) % colors.length; o.set(colors[s]); for (let j = 0; j < 3; j++) c.push(o.r, o.g, o.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.9 })); const l = []; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, y = r * cos(PI * 0.46), s = r * sin(PI * 0.46); l.push(sin(a) * s, y, cos(a) * s, 0, -r * 2.1, 0); }
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(l, 3)); const q = new T.Group(), w = new T.Group(); w.position.y = r * 2.1; q.add(w); w.add(m, new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xdedede, transparent: true, opacity: 0.55 }))); return q;
}

/** Nubes de humo, vapor y fuego: motas grandes con posición propia. */
class Puffs {
  constructor(scene, tex, n = 420) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: -1 })); const g = (this.g = new T.BufferGeometry()); for (const [k, s] of [['position', 3], ['inf', 2], ['col', 3]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s).setUsage(T.DynamicDrawUsage));
    this.m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: tex }, h: { value: 800 }, nr: { value: 1 } }, vertexShader: 'attribute vec2 inf; attribute vec3 col; uniform float h,nr; varying float a; varying vec3 c; void main(){ a=inf.y; c=col; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; a*=clamp((-mv.z-nr*.25)/nr,0.,1.); gl_PointSize=a>0.?min(inf.x*h/max(-mv.z,1.),900.):0.; }', fragmentShader: 'uniform sampler2D map; varying float a; varying vec3 c; void main(){ float m=texture2D(map,gl_PointCoord).a; if(a*m<.004) discard; gl_FragColor=vec4(c,a*m); }' })); this.m.frustumCulled = false; this.m.renderOrder = 5; scene.add(this.m);
  }
  add(o) { this.p[this.i] = { age: 0, ...o }; this.i = (this.i + 1) % this.n; }
  clear() { for (const p of this.p) p.life = -1; }
  /** shift: desplazamiento del origen desde el fotograma anterior. */
  step(dt, shift, h) {
    const { position: P, inf: I, col: C } = this.g.attributes; this.m.material.uniforms.h.value = h; let any = false;
    this.p.forEach((q, i) => { if (q.life <= 0) { I.setXY(i, 0, 0); return; } q.age += dt; if (q.age > q.life) { q.life = -1; I.setXY(i, 0, 0); return; } any = true; const f = q.age / q.life, dr = exp(-(q.drag || 0) * dt); for (let k = 0; k < 3; k++) { q.x[k] += q.v[k] * dt - shift[k]; q.v[k] *= dr; } P.setXYZ(i, ...q.x); I.setXY(i, q.s0 + (q.s1 - q.s0) * f ** 0.6, q.a * min(1, q.age * 8 + 0.2) * (1 - f) ** 1.3); const m = q.c1 ? min(1, f * (q.cf || 3)) : 0; C.setXYZ(i, ...q.c.map((v, k) => v + ((q.c1 || q.c)[k] - v) * m)); });
    P.needsUpdate = I.needsUpdate = C.needsUpdate = true; this.m.visible = any;
  }
}

export class EarthView {
  constructor(host) {
    this.h = host; const r = host.r, M = host.M, S = (this.s = new T.Scene()); this.cam = new T.PerspectiveCamera(42, 1, 0.5, 60000); this.q = new T.Scene(); this.qc = new T.Camera();
    this.u = { uInv: { value: new T.Matrix4() }, uCam: { value: new T.Matrix3() }, uGeo: { value: new T.Matrix3() }, uP: { value: new T.Vector3() }, uSun: { value: new T.Vector3() }, uC: { value: 0 }, uR: { value: 6378 }, uH: { value: 1 }, uNear: { value: 0 }, uLon: { value: 0 }, uHeat: { value: 0 }, uCloud: { value: 0 }, uExp: { value: 1 }, uW: { value: null }, uN: { value: null }, uB: { value: new T.Vector4() } };
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=vec4(position.xy,1.,1.); }', fragmentShader: SKY_F })); quad.frustumCulled = false; this.q.add(quad); this.quad = quad; quad.visible = false;
    this.stars = host.stars.clone(); this.stars.material = host.stars.material.clone(); this.stars.material.transparent = true; this.stars.renderOrder = 2; this.stars.frustumCulled = false; this.sg = new T.Scene(); this.sg.add(this.stars); this.moon = new T.Mesh(ball(1, 32, 20), new T.MeshBasicMaterial({ color: 0xd8d4c8, depthTest: false })); this.sg.add(this.moon);
    this.sun = new T.DirectionalLight(0xfff4e2, 3.6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0006; this.hemi = new T.HemisphereLight(0x9cc0e8, 0x6b6a55, 1); S.add(this.sun, this.sun.target, this.hemi); this.glow = new T.PointLight(0xffa050, 0, 900, 1.4); S.add(this.glow);
    this.G = rocketParts(M); this.rk = new T.Group(); this.rk.add(...Object.values(this.G)); this.cs = csmModel(M); this.cs.position.y = CSM_REF; this.rk.add(this.cs); this.lmIn = new T.Group(); this.lmIn.add(descentStage(M, false), ascentStage(M)); this.lmIn.position.y = 91.45 - 2.5; this.rk.add(this.lmIn); S.add(this.rk);
    this.cm = capsule(M); this.cl = this.G.les.clone(); this.cl.position.y = -REF - 1.6; this.cmg = new T.Group(); this.cmg.add(this.cm, this.cl); S.add(this.cmg);
    this.csm = new T.Group(); this.csm.add(csmModel(M)); this.lm2 = this.lmIn.clone(); this.lm2.rotation.set(PI, 0, 0); this.lm2.position.y = 7.75 + 2.5; this.csm.add(this.lm2); this.sps = plume(1.2, 8, 34, 0xffd2a8); this.sps.position.y = -6.7; this.csm.add(this.sps); S.add(this.csm);
    this.s4b = new T.Group(); this.s4m = this.G.S4.clone(); this.s4l = this.lmIn.clone(); this.s4b.add(this.s4m, this.s4l); S.add(this.s4b);
    this.panels = Array.from({ length: 4 }, (_, i) => { const g = new T.CylinderGeometry(1.98, 3.32, 7.1, 14, 1, true, i * PI / 2, PI / 2), m = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xe4e4df, side: T.DoubleSide, roughness: 0.6 })); S.add(m); return m; });
    this.drops = {}; for (const n of ['S1', 'ring', 'S2', 'les']) { const g = new T.Group(); g.add(this.G[n].clone()); if (n === 'S2') g.add(this.G.cone.clone()); this.drops[n] = g; S.add(g); }
    this.wreck = new T.Group(); this.wreck.add(...['S1', 'ring', 'S2', 'cone', 'S4', 'SLA'].map((n) => this.G[n].clone())); S.add(this.wreck);
    this.tower = launchTower(M); S.add(this.tower);
    this.f1 = [plume(4.6, 9, 70, 0xffb060), plume(3.6, 4.2, 34, 0xfff0c8), plume(3, 34, 190, 0xffa060)]; for (const f of this.f1) { f.position.y = -4; this.rk.add(f); } this.f2 = plume(2.8, 15, 60, 0x9fc0ff); this.f2.position.y = 43; this.f4 = plume(0.95, 8, 34, 0xa9c4ff); this.f4.position.y = 72.8; this.rk.add(this.f2, this.f4);
    this.lf = [0, 1, 2, 3].map((i) => { const a = i * PI / 2 + PI / 4, f = plume(0.28, 1.6, 13, 0xffb878); f.position.set(sin(a) * 0.72, 7.05, cos(a) * 0.72); f.rotation.order = 'YXZ'; f.rotation.set(-0.5, a, 0); this.cmg.add(f); return f; });
    this.sj = Array.from({ length: 16 }, (_, i) => { const a = (i >> 2) * PI / 2 + PI / 4, p = plume(0.1, 0.8, 3.4, 0xdfe8ff), roll = i > 7, s = i & 1; p.position.set(sin(a) * 2.13, 1.8 + (roll ? 0 : s ? -0.35 : 0.35), cos(a) * 2.13); if (roll) { p.rotation.order = 'YXZ'; p.rotation.set(0, a, s ? 1.57 : -1.57); } else p.rotation.x = s ? 0 : PI; this.csm.add(p); return p; }); this.jg = new Array(16).fill(0);
    // plasma: una envoltura brillante que arrastra la cápsula
    this.pl = [plume(2.4, 5.5, 26, 0xff7a3a), plume(2.05, 2.6, 9, 0xffd9b0), plume(1.4, 9, 60, 0xff4f5a)]; this.plg = new T.Group(); this.plg.add(...this.pl); S.add(this.plg); this.shock = new T.Sprite(new T.SpriteMaterial({ map: host.tex, color: 0xffa070, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); S.add(this.shock); this.flash = this.shock.clone(); this.flash.material = this.shock.material.clone(); S.add(this.flash);
    this.dr = [0, 1].map(() => chuteMesh(2.4, 16, ['#f2f0ea'])); this.mn = [0, 1, 2].map(() => chuteMesh(11, 24, ['#e0592a', '#f3f1ec'])); S.add(...this.dr, ...this.mn);
    this.sea = new T.Mesh(new T.CircleGeometry(26, 48).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0x0d1c2b, transparent: true, alphaMap: canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 8, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(0.25, '#fff'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), toneMapped: false })); this.sea.visible = false; this.sea.renderOrder = 1; S.add(this.sea);
    this.puffs = new Puffs(S, host.tex); this.reset();
    fetch('data/earth.json').then((x) => x.json()).then((d) => { this.u.uW.value = flip(paint(2048, 1024, [-180, -90, 180, 90], unpack(d.world, d.k))); this.u.uN.value = flip(paint(2048, 2048, d.box, unpack(d.near, d.nk), true)); this.u.uB.value.set(...d.box); quad.visible = true; });
  }
  reset() { this.last = null; this.puffs.clear(); this.lp = null; this.foc = null; this.boom = null; this.panT = null; this.cut = null; }

  draw(c, H) {
    const t = c.t, dt = this.last === null ? 0 : max(0, min(3, t - this.last)); if (this.last !== null && t < this.last) this.puffs.clear(); this.last = t; const wall = performance.now() / 1000, r = c.r, u = unit(r), ph = c.phase;
    const Rs = surface(r, c.pole) + (ph === 'launch' && !c.landed && c.abortT == null ? -8 - PAD_Y : 0), alt = len(r) - Rs;
    // ejes locales: arriba, norte y adelante
    const fw = ph === 'launch' ? (c.lframe || c.imu.platform)[0] : c.landed ? cross(u, c.pole).map((x) => -x) : c.v, a = unit(sub(fw, mulS(u, dot(fw, u)))), n = cross(a, u), loc = (v) => [dot(v, u), dot(v, n), dot(v, a)], P3 = (v) => V(loc(v)), B = c.body.map(loc);
    const quat = (b) => { const m = b.map(loc); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(m[1]), V(m[0]), V(m[2]).negate())); }, tq = quat(c.body), rel = (p) => P3(sub(p, r));
    const sunL = P3(c.sun).normalize(), sunH = sunL.y; this.sun.target.position.set(0, 0, 0);
    const day = smooth(-0.12 - alt / 2.5e6, 0.1, sunH), sky = exp(-alt / 11000) * day; this.sun.intensity = 3.9 * day * (0.78 + 0.22 * (1 - sky)); this.hemi.intensity = 0.6 + 1.3 * sky + 0.2 * day; this.hemi.color.setRGB(0.45 + 0.1 * sky, 0.6 + 0.12 * sky, 0.9); this.hemi.groundColor.setRGB(0.28, 0.33, 0.38);
    const X = P3(c.body[0]), S = c.stack, ab = c.abortT != null, cap = S === 'CM', dock = ph === 'dock' || ph === 'rte' || ph === 'coast';
    // cohete
    const rk = this.rk, G = this.G; rk.visible = !cap && !(dock && S === 'CSM') && !c.destroyed; const ref = dock ? CSM_REF : REF; rk.quaternion.copy(tq); rk.position.copy(X).multiplyScalar(-ref);
    G.S1.visible = S === 'S1'; G.ring.visible = S === 'S1' || (S === 'S2' && !!c.inter); G.S2.visible = S === 'S1' || S === 'S2'; G.cone.visible = G.S2.visible; G.S4.visible = true; G.SLA.visible = true; G.les.visible = !!c.les; this.lmIn.visible = false;
    const thr = c.engines ? c.throttle : 0, fl = 0.92 + 0.08 * Math.random(), set = (m, k) => { m.visible = k > 0.004; m.material.uniforms.k.value = k; m.material.uniforms.t.value = wall; }, press = exp(-alt / 9000), en = c.engines / 5;
    set(this.f1[0], S === 'S1' ? thr * (0.35 + 0.65 * press) * fl * (0.6 + 0.4 * en) : 0); set(this.f1[1], S === 'S1' ? thr * fl : 0); set(this.f1[2], S === 'S1' ? thr * 0.42 * (1 - press) * fl : 0); this.f1[0].scale.set(1 + 1.6 * (1 - press), 1 + 0.6 * (1 - press), 1 + 1.6 * (1 - press)); const cut = ph === 'launch' && !cap ? min(1, max(0.12, (alt - REF + 6) / 95)) : 1; this.f1[0].scale.y *= cut; this.f1[1].scale.y = max(0.3, cut); set(this.f2, S === 'S2' ? min(1, thr) * 0.42 * fl * (0.5 + en / 2) : 0); set(this.f4, S === 'S4' ? thr * 0.42 * fl : 0);
    // cápsula y torre de escape
    this.cmg.visible = cap && !c.destroyed; this.cmg.quaternion.copy(tq); this.cl.visible = !!c.les; const ls = c.les && c.thrust ? min(1, c.thrust / 500000) : 0; for (const f of this.lf) set(f, ls * fl); if (ph === 'entry') { const v = clamp01((c.peakG || 0) / 3); this.cm.children.forEach((m) => { if (m.material.name !== 'q') { m.material = m.material.clone(); m.material.name = 'q'; m.userData.c = m.material.color.clone(); } m.material.color.copy(m.userData.c).multiplyScalar(1 - 0.55 * v); }); }
    // nave suelta y tercera etapa con el módulo lunar
    this.csm.visible = dock && S === 'CSM' && !c.destroyed; this.csm.quaternion.copy(tq); this.lm2.visible = !!c.extracted; set(this.sps, S === 'CSM' && c.thrust ? (c.throttle || 0) * 0.5 * fl : 0); this.sj.forEach((p, i) => { const q = max(c.jetLevel[i], (c.fired >> i) & 1 ? 0.8 : 0, this.jg[i] * 0.8); this.jg[i] = q; set(p, q > 0.06 ? min(1, q) * 0.7 : 0); });
    const tg = c.target; this.s4b.visible = dock && tg?.kind === 'sivb'; if (this.s4b.visible) { const q = quat(tg.body), ax = P3(tg.body[0]), o = rel(tg.r).addScaledVector(ax, -(CSM_REF - 16.85)); this.s4b.quaternion.copy(q); this.s4b.position.copy(o); this.s4l.visible = !c.extracted; }
    const pt = dock && c.marks.sepT != null ? t - c.marks.sepT : -1; this.panels.forEach((m, i) => { m.visible = pt >= 0 && pt < 90 && !!tg; if (!m.visible) return; const ang = i * PI / 2 + PI / 4, q = quat(tg.body), out = new T.Vector3(sin(ang), 0.35, cos(ang)).applyQuaternion(q), ax = P3(tg.body[0]); m.position.copy(this.s4b.position).addScaledVector(ax, 93).addScaledVector(out, pt * 1.9); m.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(cos(ang), 0, -sin(ang)), pt * 0.35)); });
    // Apolo 13: el estallido, el panel que falta y el oxígeno que se escapa
    if (c.tank && !this.bay) { this.bay = brokenBay(H.M); this.csm.add(this.bay); this.sg.add(this.far = moonBall()); this.far.renderOrder = 3; } if (this.bay) { this.bay.visible = !!c.tank?.bang; this.far.visible = !!c.tank; }
    if (c.tank?.bang) {
      const e = t - c.tank.bang, out = P3(add(mulS(c.body[1], -0.707), mulS(c.body[2], 0.707))), side = X.clone().cross(out), hole = out.clone().multiplyScalar(2.1).addScaledVector(X, -0.3), rn = () => Math.random() * 2 - 1;
      if (e < 1.5 && this.blew !== c.tank.bang) { this.blew = c.tank.bang; for (let i = 0; i < 260; i++) { const s = 4 + Math.random() * 26, d = out.clone().addScaledVector(X, rn() * 0.9).addScaledVector(side, rn() * 0.9).multiplyScalar(s); this.puffs.add({ x: hole.clone().addScaledVector(X, rn() * 2).toArray(), v: d.toArray(), drag: 0.02, s0: 0.5, s1: 7 + Math.random() * 16, a: 0.5, life: 2 + Math.random() * 6, c: [1, 0.96, 0.9], c1: [0.7, 0.8, 0.95], cf: 1 }); } this.panel ??= (() => { const m = new T.Mesh(new T.CylinderGeometry(1.95, 1.95, 4.2, 10, 1, true, -0.5, 1), new T.MeshStandardMaterial({ color: 0xc4cad0, metalness: 0.5, roughness: 0.4, side: T.DoubleSide })); this.s.add(m); return m; })(); }
      if (this.panel) { this.panel.visible = e < 60; this.panel.position.copy(hole).addScaledVector(out, e * 6.5).addScaledVector(X, -e * 1.4).addScaledVector(side, e * 0.8); this.panel.rotation.set(e * 1.9, e * 0.7, e * 1.1); }
      if (dt > 0) for (let i = 0, n = min(6, Math.ceil(dt * 90)); i < n; i++) { const s = 7 + Math.random() * 10; this.puffs.add({ x: hole.clone().addScaledVector(X, rn() * 0.8).toArray(), v: out.clone().addScaledVector(X, rn() * 0.28).addScaledVector(side, rn() * 0.28).multiplyScalar(s).toArray(), drag: 0, s0: 0.25, s1: 5 + Math.random() * 5, a: 0.16 * exp(-e / 1500), life: 1.6 + Math.random() * 1.6, c: [0.86, 0.93, 1], c1: [0.7, 0.82, 1], cf: 2 }); }
    } else if (this.panel) this.panel.visible = false;
    // etapas soltadas
    const grav = gravity(r, c.pole); for (const k in this.drops) this.drops[k].visible = false; for (const d of c.dropped || []) { const g = this.drops[d.kind], e = t - d.t; if (!g || e > 90 || e < 0) continue; const p = add(d.r, add(mulS(d.v, e), mulS(gravity(d.r, c.pole), e * e / 2))), q = quat(d.body), ax = P3(d.body[0]); if (d.kind === 'les' && e < 6) { const s = min(e, 1.2); p.splice(0, 3, ...add(p, add(mulS(d.body[0], 55 * s * e), mulS(d.body[2], 14 * e * e * 0.5)))); } const o = rel(p); if (o.length() > 9000) continue; g.visible = true; g.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), e * e * 0.0016)); const back = cap && d.kind === 'les' ? -REF - 1.6 : -REF; g.position.copy(o).addScaledVector(ax, back);
      const Y = { S1: 42, ring: 47, S2: 70 }[d.kind]; if (Y && e < 0.8 && dt > 0 && dt < 0.5) for (let i = 0; i < (e < 0.15 ? 14 : 6); i++) { // carga que corta la unión y retrocohetes de la etapa que se queda
        const an = Math.random() * 2 * PI, side = new T.Vector3(sin(an), 0, cos(an)).applyQuaternion(q), cut = e < 0.15, s = cut ? 16 + Math.random() * 22 : 7; this.puffs.add({ x: g.position.clone().addScaledVector(ax, cut || d.kind === 'ring' ? Y : Y - 6).addScaledVector(side, 5.2).toArray(), v: P3(sub(d.v, c.v)).addScaledVector(side, s).addScaledVector(ax, cut ? 0 : d.kind === 'ring' ? 0 : 38).toArray(), drag: 0, s0: 0.8, s1: cut ? 6 : 9, a: cut ? 0.55 : 0.3, life: 0.7 + Math.random() * 1.1, c: [1, 0.85, 0.6], c1: [0.75, 0.75, 0.78], cf: 3 }); } }
    this.wreck.visible = false; if (tg?.kind === 'saturn') { const o = rel(tg.r), e = t - tg.t; if (o.length() < 20000 && e < 1.6) { this.wreck.visible = true; this.wreck.quaternion.copy(quat(tg.body)); this.wreck.position.copy(o).addScaledVector(P3(tg.body[0]), -REF); const w = this.wreck.children; w[0].visible = w[1].visible = tg.stack === 'S1'; w[2].visible = w[3].visible = tg.stack !== 'S4'; } if (e >= 1.5 && !this.boom) { this.boom = t; const at = o.clone().addScaledVector(P3(tg.body[0]), -REF + 45), vr = P3(sub(tg.v, c.v)); for (let i = 0; i < 90; i++) { const d = new T.Vector3().randomDirection(), s = 10 + Math.random() * 90; this.puffs.add({ x: at.clone().addScaledVector(d, 12).toArray(), v: vr.clone().addScaledVector(d, s).toArray(), drag: 0.8, s0: 26, s1: 110, a: 0.9, life: 5 + Math.random() * 9, c: [1, 0.72, 0.3], c1: [0.13, 0.11, 0.1], cf: 2.6 }); } } }
    // rampa
    const padr = c.fixed ? r : c.padr && rotateBasis([[1, 0, 0], [0, 1, 0], [0, 0, 1]], mulS(c.pole, 0)) && rotAbout(c.padr, c.pole, OMEGA_EARTH * (t - c.padt)), tw = this.tower; tw.visible = ph === 'launch' && !!padr && alt < 16000; if (tw.visible) { const pu = unit(padr), E = unit(cross(c.pole, pu)), N = cross(pu, E), b = [pu, E, N].map(P3); tw.position.copy(rel(padr)).addScaledVector(b[0], -REF); tw.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(N3(b[2]), b[0], N3(new T.Vector3().crossVectors(b[2], b[0])))); tw.arms.forEach((g, i) => { const go = i === 8 ? clamp01((c.met + 200) / 1) : i < 2 ? clamp01((c.met + 14) / 9) : clamp01((c.met + 0.2) / 3.2); g.rotation.y = -go * (i === 8 ? 2.8 : 1.9); }); }
    // humo
    const gv = P3(sub(mulS(cross(c.pole, r), OMEGA_EARTH), c.v)), shift = [0, 0, 0], rnd = () => Math.random() * 2 - 1; if (S === 'S1' && c.engines && dt > 0) {
      const tail = X.clone().multiplyScalar(-REF - 8 - 34 * smooth(60, 400, alt)); const cnt = min(8, Math.ceil(dt * 45)); if (alt < 380) for (let i = 0; i < cnt; i++) { const an = Math.random() * 2 * PI, side = alt < 240 ? 1 : 0.4, sp = 26 + Math.random() * 48, y0 = -alt + 6; this.puffs.add({ x: [sin(an) * 22, y0, cos(an) * 22], v: [sin(an) * sp * side + (Math.abs(sin(an)) > 0.7 ? sin(an) * 26 : 0), 3 + Math.random() * 13, cos(an) * sp * side * 0.6], drag: 0.55, s0: 18, s1: 105 + Math.random() * 60, a: 0.5, life: 8 + Math.random() * 9, c: [1, 0.86, 0.62], c1: [0.8, 0.78, 0.75], cf: 9, gnd: 1 }); }
      if (alt < 26000 && alt > 160) for (let i = 0; i < min(3, cnt); i++) { const k = Math.random(), at = tail.clone().addScaledVector(gv, -k * dt); this.puffs.add({ x: at.add(new T.Vector3(rnd() * 3, rnd() * 3, rnd() * 3)).toArray(), v: gv.clone().multiplyScalar(1).add(new T.Vector3(rnd() * 5, rnd() * 5, rnd() * 5)).toArray(), drag: 0, s0: 11, s1: 34 + alt / 220, a: 0.5 * exp(-alt / 16000), life: 6 + Math.random() * 5, c: [1, 0.72, 0.4], c1: [0.74, 0.72, 0.7], cf: 10 }); } }
    if (c.touchdown && this.cut !== c.touchdown.t) { this.cut = c.touchdown.t; if (t - this.cut < 3) for (let i = 0; i < 70; i++) { const an = Math.random() * 2 * PI, s = 2 + Math.random() * 11; this.puffs.add({ x: [sin(an) * 2, -1, cos(an) * 2], v: [sin(an) * s, 5 + Math.random() * 13, cos(an) * s], drag: 0.3, s0: 1, s1: 5, a: 0.8, life: 1.6 + Math.random() * 1.6, c: [0.9, 0.95, 1], g: 1 }); } }
    for (const p of this.puffs.p) if (p.life > 0 && p.g) p.v[1] -= 9.8 * dt; else if (p.life > 0 && p.gnd && alt < 9000) p.x[1] = max(p.x[1], -alt + 8);
    const dv = alt < 60000 && this.lp ? gv : null; if (dv) for (const p of this.puffs.p) if (p.life > 0 && p.gnd) for (let k = 0; k < 3; k++) p.x[k] += dv.getComponent(k) * dt; this.lp = 1;
    // plasma
    const heat = cap && !c.destroyed ? clamp01(c.heat * 0.85) : 0, va = P3(c.groundAir()), vd = va.clone().normalize(); this.plg.visible = heat > 0.02; this.plg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vd); this.plg.position.copy(vd).multiplyScalar(1.3); set(this.pl[0], heat * 0.65 * fl); set(this.pl[1], heat * 0.6 * fl); set(this.pl[2], heat * 0.35 * fl); this.shock.visible = heat > 0.02; this.shock.position.copy(vd).multiplyScalar(2.2); this.shock.scale.setScalar(11 + 5 * heat); this.shock.material.opacity = heat * (0.75 + 0.2 * Math.random());
    // paracaídas
    const ch = c.chute, up3 = new T.Vector3(0, 1, 0), hang = (m, k, tx, tz) => { m.visible = k > 0.01; if (!m.visible) return; m.scale.set(sqrt(k), 0.9 + 0.1 * k, sqrt(k)); m.rotation.set(tz, 0, -tx); m.position.copy(X).multiplyScalar(2.3); }; const sw = sin(wall * 0.7) * 0.6; this.dr.forEach((m, i) => hang(m, ch?.drogue || 0, (i ? 0.38 : -0.38) + sw * 0.06, sw * 0.05)); this.mn.forEach((m, i) => hang(m, c.fail.chute && i === 2 ? 0.02 * (ch?.main || 0) : ch?.main || 0, sin(i * 2.094 + 0.5) * 0.5 * sqrt(ch?.main || 0) + sw * 0.04, cos(i * 2.094 + 0.5) * 0.5 * sqrt(ch?.main || 0)));
    if (c.landed && !c.destroyed) { this.cmg.rotation.set(sin(wall * 0.9) * 0.09, 0.5, sin(wall * 0.7 + 1) * 0.11); this.cmg.position.y = -alt + 0.55 + sin(wall * 1.1) * 0.35; } else this.cmg.position.set(0, 0, 0);
    this.sea.visible = !!c.landed && !c.destroyed; this.sea.position.y = -alt; if (this.sea.visible) this.sea.material.color.setRGB(0.006 + 0.01 * day, 0.012 + 0.05 * day, 0.024 + 0.09 * day);
    // destello del abandono o del choque
    const bt = c.destroyed ? t - (c.touchdown?.t ?? t) : this.boom !== null && tg ? t - this.boom : -1; this.flash.visible = bt >= 0 && bt < 2.5; if (this.flash.visible) { this.flash.scale.setScalar(c.destroyed ? 60 + 200 * bt : 700); this.flash.material.opacity = exp(-bt * 2); this.flash.position.copy(c.destroyed ? new T.Vector3() : rel(tg.r)); }
    if (c.destroyed && this.dead !== c.touchdown?.t) { this.dead = c.touchdown?.t; for (let i = 0; i < 120; i++) { const d = new T.Vector3().randomDirection(), s = 5 + Math.random() * 60; d.y = abs(d.y) * (alt < 500 ? 1 : 1); this.puffs.add({ x: d.clone().multiplyScalar(4).toArray(), v: d.multiplyScalar(s).toArray(), drag: 0.9, s0: 9, s1: 60, a: 0.9, life: 3 + Math.random() * 8, c: [1, 0.7, 0.3], c1: [0.12, 0.11, 0.1], cf: 3 }); } }
    const info = this.camera(c, H, alt, X, tq, B, tg, P3, rel, padr, dt, vd);
    // luz y sombras según el tamaño de lo que se ve
    const sz = S === 'S1' && !cap ? 75 : S === 'S2' && !cap ? 45 : S === 'S4' ? 26 : 13, mid = info.focus; this.sun.position.copy(mid).addScaledVector(sunL, 260); this.sun.target.position.copy(mid); const sc = this.sun.shadow.camera; if (sc.right !== sz) { Object.assign(sc, { left: -sz, right: sz, top: sz, bottom: -sz, near: 20, far: 520 }); sc.updateProjectionMatrix(); }
    this.glow.intensity = S === 'S1' && thr && !cap ? 26000 * thr * press : heat * 60; this.glow.position.copy(S === 'S1' && !cap ? X.clone().multiplyScalar(-REF - 22) : vd.clone().multiplyScalar(3.5)); this.glow.distance = S === 'S1' ? 500 : 40;
    this.puffs.m.material.uniforms.nr.value = S === 'S1' && !cap ? 190 : 1;
    this.puffs.step(dt, shift, H.h * H.pr / (2 * tan(this.cam.fov * PI / 360)));
    // cielo
    const U = this.u, cam = this.cam; cam.updateMatrixWorld(); U.uInv.value.copy(cam.projectionMatrixInverse); U.uCam.value.setFromMatrix4(cam.matrixWorld); const kR = Rs / 1000, hy = (alt + cam.position.y) / 1000, cxz = (cam.position.x ** 2 + cam.position.z ** 2) / 1e6, hh = max(0.0012, hy); U.uP.value.set(cam.position.x / 1000, kR + hh, cam.position.z / 1000); U.uC.value = 2 * kR * hh + hh * hh + cxz; U.uR.value = kR; U.uH.value = hh; U.uSun.value.copy(sunL);
    const th = OMEGA_EARTH * t, e2 = cross(c.pole, c.prime), pm = add(mulS(c.prime, cos(th)), mulS(e2, sin(th))), pe = cross(c.pole, pm), b0 = P3(pm), b1 = P3(pe), b2 = P3(c.pole); U.uGeo.value.set(b0.x, b0.y, b0.z, b1.x, b1.y, b1.z, b2.x, b2.y, b2.z); U.uNear.value = 1; U.uLon.value = ph === 'launch' ? -0.0079 : 0; U.uHeat.value = heat * 0.35 * (info.window ? 1.6 : 0.25); const tw2 = (1 - smooth(-0.14, 0.06, sunH)) * exp(-alt / 40000); U.uExp.value = 1 + 6 * tw2; this.hemi.intensity += 1.3 * tw2; U.uCloud.value = smooth(5, 16, hh);
    const R = H.r; R.autoClear = false; R.clear(); R.render(this.q, this.qc);
    const dark = clamp01(1 - sky * 1.6); this.stars.visible = dark > 0.05; this.stars.material.opacity = dark * 0.9; this.stars.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(P3([1, 0, 0]), P3([0, 1, 0]), N3(P3([0, 0, 1]).negate()).negate())); this.occlude(cam, kR, hh); const md = P3(c.moon).normalize(); this.moon.position.copy(md).multiplyScalar(7000); this.moon.scale.setScalar(32); this.moon.visible = (dark > 0.2) && md.y > -sqrt(2 * hh / kR);
    if (this.far?.visible) { this.moon.visible = false; this.far.position.copy(md).multiplyScalar(7000); this.far.scale.setScalar(185); this.far.material.uniforms.s.value.copy(sunL); }
    const far = cam.far; cam.far = 9000; const p0 = cam.position.clone(); R.render(this.sg, cam); cam.far = far; cam.position.copy(p0);
    R.clearDepth(); R.render(this.s, cam); R.autoClear = true;
    if (info.window) info.window(); if (c.destroyed) H.noise(bt);
  }
  /** Las estrellas que quedan detrás del planeta no se dibujan: se recorta la mitad inferior con un plano. */
  occlude(cam, R, h) { const s = R / (R + h), d = new T.Vector3(0, 1, 0), m = this.stars.material; if (!m.defines?.EV) { m.defines = { EV: 1 }; m.onBeforeCompile = (sh) => { sh.uniforms.uS = this.us = { value: 0 }; sh.vertexShader = 'uniform float uS; varying float vH;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n vec3 wd=normalize((modelMatrix*vec4(position,0.)).xyz); vH=wd.y+uS;'); sh.fragmentShader = 'varying float vH;\n' + sh.fragmentShader.replace('void main() {', 'void main() { if(vH<0.004) discard;'); }; m.needsUpdate = true; } if (this.us) this.us.value = sqrt(max(0, 1 - s * s)); }

  camera(c, H, alt, X, tq, B, tg, P3, rel, padr, dt, vd) {
    const cam = this.cam, W = H.w, h = H.h, mode = H.mode, auto = mode === 'auto', S = c.stack, cap = S === 'CM', dock = c.phase === 'dock' || c.phase === 'rte' || c.phase === 'coast'; cam.clearViewOffset(); cam.aspect = W / h; cam.up.set(0, 1, 0); const wide = max(W / h < 1.2 ? 1.12 : 1, S === 'CSM' || S === 'CM' ? 1.12 * h / W : 0) * (1 + (H.inset || 0) / h);
    const st = cap ? 0 : dock ? (S === 'CSM' ? 0 : -8) : { S1: 38 - REF, S2: 70 - REF, S4: 86 - REF }[S], D0 = cap ? (c.chute && !c.chute.cut ? 92 : c.les ? 26 : 11) : dock ? (S === 'CSM' ? 24 : 46) : { S1: 250, S2: 128, S4: 62 }[S]; this.foc ??= [st, D0]; const k = 1 - exp(-max(dt, 0.004) * 0.9); this.foc[0] += (st - this.foc[0]) * k; this.foc[1] += (D0 - this.foc[1]) * k;
    const foc = X.clone().multiplyScalar(this.foc[0]); if (c.chute && !c.chute.cut) foc.y += 19; let D = this.foc[1] * H.zoom * wide, info = { focus: foc };
    const pr = dock || c.target?.kind === 'lm' ? c.probe?.() : null, near = pr && !c.docked && pr.ang < 40;
    if (mode === 'window' || (auto && near && this.manual)) {
      if (dock && S === 'CSM') { const e = new T.Vector3(0, 6.2, 0.9).applyQuaternion(tq); cam.position.copy(e); cam.up.copy(P3(c.body[2])).negate(); cam.lookAt(e.clone().add(X)); cam.fov = 44; cam.near = 0.3; info.window = () => reticle(H.o.g, W, h, pr); this.csm.visible = false; }
      else if (cap) { const e = new T.Vector3(0, 0.5, 0).applyQuaternion(tq); cam.position.copy(e); cam.up.copy(new T.Vector3(0, 0, -1).applyQuaternion(tq)); cam.lookAt(e.clone().add(new T.Vector3(0, 1, -0.35).applyQuaternion(tq))); cam.fov = 60; this.cm.visible = false; info.window = () => porthole(H.o.g, W, h); }
      else { const e = new T.Vector3(4.6, (S === 'S1' ? 93 : 94.5) - REF, -4.6).applyQuaternion(tq); cam.position.copy(e); cam.up.copy(new T.Vector3(1, 0, -1).normalize().applyQuaternion(tq)); cam.lookAt(X.clone().multiplyScalar((S === 'S1' ? 20 : S === 'S2' ? 52 : 74) - REF)); cam.fov = 62; }
      if (!cap) this.cm.visible = true; cam.updateProjectionMatrix(); return info;
    }
    this.cm.visible = true; cam.near = cap ? 0.3 : 0.8;
    if (c.phase === 'launch' && padr && !cap && (mode === 'ground' || (auto && alt < 1500))) { // cámara de seguimiento junto a la rampa y después teleobjetivo
      const pu = P3(unit(padr)), tele = mode === 'ground' && alt > 1500, base = rel(padr).addScaledVector(pu, -REF - PAD_Y + 2), az = H.az + 0.55, dist = tele ? 5200 : (300 + 160 * smooth(-10, 12, c.met)) * min(2.2, H.zoom); cam.position.copy(base).add(new T.Vector3(sin(az) * dist, tele ? 30 : 9 + 30 * max(0, H.el), cos(az) * dist)); const look = foc.clone().addScaledVector(X, -8), d = cam.position.distanceTo(look); cam.fov = max(1.1, min(46, 2 * Math.atan(86 / d) * 180 / PI * (tele ? 1.1 : 1.02) * (W / h < 1.3 ? 1 : 1))); cam.lookAt(look);
      const sh = c.engines ? 0.0014 : 0; cam.rotateZ((Math.random() - 0.5) * sh); cam.rotateX((Math.random() - 0.5) * sh); cam.far = 60000; const cx = W < 600 ? (W < h * 0.8 ? 0.03 : 0.1) : 0.05; cam.setViewOffset(W, h, -cx * W, -0.45 * (H.inset || 0), W, h); cam.updateProjectionMatrix(); return info;
    }
    const e = new T.Vector3(sin(H.az) * cos(H.el), sin(H.el), cos(H.az) * cos(H.el)).multiplyScalar(D); if (c.phase === 'dock' && S === 'CSM' && pr && !c.docked) { const mid = rel(tg.r).multiplyScalar(0.42 * clamp01(1 - pr.range / 400)); foc.copy(mid); e.multiplyScalar(1 + min(2.4, pr.range / 38)); info.focus = foc; } cam.position.copy(foc).add(e); cam.position.y = max(cam.position.y, -alt + (c.landed ? 1.6 : 2.5)); cam.fov = 42; cam.lookAt(foc); const s2 = (c.engines && S !== 'CSM' ? 0.0012 : 0) + min(0.004, (c.gload > 1.5 && cap ? c.gload : 0) * 0.0005); cam.rotateZ((Math.random() - 0.5) * s2); cam.rotateX((Math.random() - 0.5) * s2);
    const cx = W < 600 ? (W < h * 0.8 ? 0.03 : 0.1) : 0.05; cam.setViewOffset(W, h, -cx * W, -0.45 * (H.inset || 0), W, h); cam.updateProjectionMatrix(); return info;
  }
}
const N3 = (v) => v.normalize();
const rotAbout = (v, k, a) => add(add(mulS(v, cos(a)), mulS(cross(k, v), sin(a))), mulS(k, dot(k, v) * (1 - cos(a))));
/** Retícula de alineación óptica (COAS) con las cifras de la aproximación. */
export function reticle(g, W, H, p) {
  if (!p) return; const x = W / 2, y = H / 2, r = min(W, H) * 0.24; g.save(); g.strokeStyle = 'rgba(255,170,80,.85)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r, 0, 2 * PI); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); for (let i = -4; i <= 4; i++) { g.moveTo(x + i * r / 5, y - 4); g.lineTo(x + i * r / 5, y + 4); g.moveTo(x - 4, y + i * r / 5); g.lineTo(x + 4, y + i * r / 5); } g.stroke();
  // punto que marca hacia dónde hay que mover la nave
  const k = r / 5, dx = max(-r, min(r, p.me[1] * k * 1.6)), dy = max(-r, min(r, p.me[2] * k * 1.6)); g.fillStyle = p.off < 0.3 ? '#7dff9b' : '#ff6b4a'; g.beginPath(); g.arc(x + dx, y + dy, 6, 0, 2 * PI); g.fill();
  g.restore();
}
function porthole(g, W, H) { g.save(); g.fillStyle = '#26292b'; g.beginPath(); g.rect(0, 0, W, H); const w = min(W * 0.84, H * 1.1), h = H * 0.8, x = (W - w) / 2, y = (H - h) / 2; g.roundRect ? g.roundRect(x, y, w, h, 60) : g.rect(x, y, w, h); g.fill('evenodd'); g.strokeStyle = '#4a4e50'; g.lineWidth = 8; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 60) : g.rect(x, y, w, h); g.stroke(); g.restore(); }
