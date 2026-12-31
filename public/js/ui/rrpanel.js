/*
 * Panel del radar de encuentro, como el de la cabina: la luz NO TRACK, encendida mientras no hay enganche; la aguja de intensidad de señal;
 * y los indicadores de distancia y de velocidad.
 */
const num = (x, n = 0) => x.toLocaleString('es-ES', { minimumFractionDigits: n, maximumFractionDigits: n });
export class RadarPanel {
  constructor(root) {
    this.root = root; const ticks = Array.from({ length: 6 }, (_, i) => { const a = (-50 + i * 20) * Math.PI / 180, p = (r) => `${(32 + Math.sin(a) * r).toFixed(1)} ${(37 - Math.cos(a) * r).toFixed(1)}`; return `M${p(25)}L${p(30)}`; }).join('');
    root.innerHTML = `<div class="nt" role="status">NO<br>TRACK</div><div class="sg"><svg viewBox="0 0 64 40" aria-hidden="true"><path d="M9 17.700A30 30 0 0 1 55 17.700" class="arc"/><path d="${ticks}" class="arc"/><path d="M32 37V11" class="ndl"/><circle cx="32" cy="37" r="3"/></svg><small>Señal</small></div><div class="rd"><small>Distancia</small><b></b></div><div class="rd"><small></small><b></b></div>`;
    this.nt = root.querySelector('.nt'); this.needle = root.querySelector('.ndl'); [this.d, this.v] = root.querySelectorAll('b'); this.vt = root.querySelectorAll('.rd small')[1]; this.a = -50;
  }
  /** show: si toca enseñarlo. unit: pasa una fila de datos a las unidades elegidas. */
  update(c, show, unit) {
    this.root.hidden = !show; if (!show) return; const r = c.rr, s = r.signal(c); this.a += (-50 + 100 * s - this.a) * 0.35; this.needle.setAttribute('transform', `rotate(${this.a.toFixed(1)} 32 37)`);
    this.nt.classList.toggle('on', !r.good); const put = (e, t) => { if (e.textContent !== t) e.textContent = t; }, D = r.range, V = r.rate;
    put(this.d, r.good ? unit(['', D >= 1000 ? num(D / 1000, D < 1e5 ? 1 : 0) + ' km' : num(D) + ' m'])[1] : '–'); put(this.v, r.good ? unit(['', num(Math.abs(V), Math.abs(V) < 20 ? 1 : 0) + ' m/s'])[1] : '–'); put(this.vt, !r.good ? 'Velocidad' : V <= 0 ? 'Se acercan a' : 'Se alejan a');
  }
}
