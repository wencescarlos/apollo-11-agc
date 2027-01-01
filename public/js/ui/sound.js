/**
 * Sonidos de cabina, sintetizados con Web Audio: no hay grabaciones.
 * En el vacío no se oye nada fuera; esto es lo que llega por la estructura y por los auriculares.
 */
const KEY = 'agc-sonido';
export class Sound {
  constructor() {
    this.on = true; this.motors = true; this.jets = 0; this.lastRelay = 0; this.lastJet = 0;
    try { this.on = localStorage.getItem(KEY) !== 'no'; this.motors = localStorage.getItem('motores') !== 'no'; } catch { /* sin almacenamiento */ }
    // El navegador solo permite audio después de un gesto
    for (const e of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, () => this.unlock(), { passive: true });
    document.addEventListener('visibilitychange', () => { if (this.ctx) document.hidden ? this.ctx.suspend() : this.on && this.ctx.resume(); });
  }
  unlock() {
    if (!this.on) return;
    if (!this.ctx) this.build();
    if (this.ctx.state !== 'running') this.ctx.resume();
  }
  toggle() {
    this.on = !this.on;
    try { localStorage.setItem(KEY, this.on ? 'si' : 'no'); } catch { /* sin almacenamiento */ }
    if (this.on) this.unlock(); else this.ctx?.suspend();
    return this.on;
  }
  /** Ruido de motores y propulsores, aparte de las voces y las alarmas. */
  hush() { this.motors = !this.motors; try { localStorage.setItem('motores', this.motors ? 'si' : 'no'); } catch { /* sin almacenamiento */ } }
  build() {
    const C = window.AudioContext || window.webkitAudioContext; const c = (this.ctx = new C());
    const comp = c.createDynamicsCompressor(); this.bus = c.createGain(); this.bus.gain.value = this.vol ?? 1; this.bus.connect(c.destination); comp.connect(this.bus);
    this.out = c.createGain(); this.out.gain.value = 0.8; this.out.connect(comp);
    const n = c.sampleRate * 3, b = (this.noise = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => {
      const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
      s.buffer = b; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0;
      s.connect(fl).connect(g).connect(this.out); s.start(0, Math.random() * 2); return { f: fl.frequency, g: g.gain };
    };
    this.low = loop('lowpass', 90, 0.8); this.mid = loop('bandpass', 260, 0.6);
  }
  get ready() { return this.on && this.ctx?.state === 'running'; }
  burst(type, freq, q, gain, len, at = 0) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 2, len + 0.02);
  }
  tone(freq, gain, at, len) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.setValueAtTime(gain, t + len - 0.008); g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len);
  }
  /** Volumen general, volumen de las voces y ruido de teclas. */
  levels(vol, vox, clicks) { this.vol = vol; this.vox = vox; this.clicks = clicks; this.bus?.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.05); }
  key() { if (this.ready && this.clicks !== false) { this.burst('bandpass', 1900, 1.2, 0.5, 0.025); this.burst('lowpass', 320, 1, 0.5, 0.05, 0.012); } }
  /** Los relés que mueven los segmentos del DSKY. */
  relay() {
    const t = performance.now(); if (!this.ready || this.clicks === false || t - this.lastRelay < 70) return; this.lastRelay = t;
    for (let i = 0; i < 3; i++) this.burst('bandpass', 2600 + Math.random() * 1500, 3, 0.09, 0.012, i * 0.013 + Math.random() * 0.006);
  }
  /** Tono Quindar: el pitido que abría cada transmisión de Houston. */
  quindar() { if (this.ready && !this.talking) this.tone(2525, 0.25, 0, 0.18); }
  /** Una grabación original. El motor baja un poco mientras alguien habla. */
  voice(buf, wait = 0, low = null) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = buf; g.gain.value = 1.1 * (this.vox ?? 1); s.connect(g).connect(this.bus); const t = this.ctx.currentTime; s.start(t + wait); this.talking = true; let u = null;
    if (low) { u = this.ctx.createBufferSource(); const q = this.ctx.createGain(), e = t + wait + buf.duration, v = 1.1 * (this.vox ?? 1); u.buffer = low; q.gain.setValueAtTime(0.9 * v, t); q.gain.setValueAtTime(0.9 * v, t + wait - 0.3); q.gain.linearRampToValueAtTime(0.17 * v, t + wait + 0.1); q.gain.setValueAtTime(0.17 * v, e - 0.3); q.gain.linearRampToValueAtTime(0, e); u.connect(q).connect(this.bus); u.start(t); u.stop(e); }
    this.out.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.1); s.onended = () => { try { u?.stop(); } catch { /* ya parado */ } this.talking = false; this.out.gain.setTargetAtTime(0.8, this.ctx.currentTime, 0.4); }; return s;
  }
  /** Palas del helicóptero de rescate: cinco golpes por vuelta. near: de 0 a 1. */
  chop(near) { if (!this.ready || !this.motors || near < 0.05) return; const n = performance.now(); if (n - (this.chopT || 0) < 95) return; this.chopT = n; this.burst('lowpass', 130, 1.1, 0.16 * near, 0.09); this.burst('bandpass', 620, 0.8, 0.035 * near, 0.06); }
  /** Alarma maestra. En la nave de mando, onda cuadrada de 750 y 2.000 Hz que cambia 2,5 veces por segundo; en el módulo lunar, 3.000 Hz fijos. Suena hasta que se pulsa la luz. */
  master(eagle, on) {
    if (this.ma) { try { this.ma.stop(); } catch { /* */ } this.ma = null; } if (!on || !this.ready) return;
    const c = this.ctx, o = (this.ma = c.createOscillator()), g = c.createGain(), t = c.currentTime; g.gain.value = eagle ? 0.13 : 0.05; o.type = eagle ? 'sine' : 'square'; o.frequency.value = eagle ? 3000 : 750; if (!eagle) for (let i = 1; i < 75; i++) o.frequency.setValueAtTime(i % 2 ? 2000 : 750, t + i * 0.4);
    o.connect(g).connect(this.bus); o.start(); o.stop(t + 30);
  }
  /** Impacto: el golpe llega por la estructura; después, nada. */
  crash() {
    if (!this.ready) return; const t = this.ctx.currentTime;
    for (const l of [this.low, this.mid]) { l.g.cancelScheduledValues(t); l.g.setTargetAtTime(0, t, 0.02); }
    this.burst('lowpass', 70, 1.2, 3, 1.6); this.burst('lowpass', 500, 0.7, 1.4, 0.5); this.burst('bandpass', 1700, 0.7, 0.8, 0.28);
    for (let i = 0; i < 7; i++) this.burst('bandpass', 500 + Math.random() * 2400, 7, 0.55, 0.12, 0.05 + Math.random() * 0.45);
    this.burst('highpass', 2500, 0.5, 0.1, 1.5, 0.6);                            // la portadora, perdida
  }
  /** Pernos pirotécnicos de la separación de etapas. */
  bang() { if (this.ready) { this.burst('lowpass', 150, 1, 2, 0.35); this.burst('bandpass', 1100, 0.8, 0.6, 0.09); } }
  thud() { if (this.ready) { this.burst('lowpass', 85, 1, 1.6, 0.7); this.burst('lowpass', 400, 1, 0.35, 0.25); } }

  /** Una vez por fotograma. */
  update(craft, paused) {
    if (!this.ready || craft.destroyed) return;
    if (craft.staged && this.wasStaged === false) this.bang(); this.wasStaged = !!craft.staged;
    let k = paused ? 0 : 1; const run = k, t = this.ctx.currentTime, set = (p, v, s = 0.12) => p.setTargetAtTime(v, t, s);
    const big = craft.apollo && craft.thrust ? { S1: 1.5, S2: 0.75, S4: 0.6, CSM: 0.5, CM: 1.2 }[craft.stack] * Math.min(1, craft.throttle || 1) : 0, air = craft.apollo && craft.q ? Math.min(1.1, craft.q / 26000) * (craft.earth && !craft.landed ? 1 : 0) : 0;
    const th = craft.apollo ? Math.max(big, air > 0.02 ? air * 0.7 : 0) : craft.stage && !(craft.landed && !craft.staged) ? Math.min(1, craft.thrust / (craft.staged ? 22000 : 43904)) : 0;
    // Solo suena lo que empuja: con el motor parado, silencio. Entre medias sube poco a poco, sin umbral
    k *= this.motors ? Math.min(1, th / 0.08) : 0;
    set(this.low.g, k * (0.2 + 0.7 * th)); set(this.low.f, 70 + (craft.apollo ? 45 : 80) * th);
    set(this.mid.g, k * 0.28 * th);
    const fired = craft.fired || 0;
    const fresh = fired & ~this.jets; this.jets = fired;
    const now = performance.now();
    if (run && this.motors && fresh && now - this.lastJet > 60 && !craft.landed) { this.lastJet = now; this.burst('lowpass', 210, 1.5, 0.55, 0.11); this.burst('bandpass', 900, 0.8, 0.09, 0.07); }
  }
}
