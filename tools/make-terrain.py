#!/usr/bin/env python3
"""Relieve real de los lugares de alunizaje, en los ejes de llegada de cada nave: x, a la izquierda del rumbo (norte si se va al oeste); y, hacia delante.
Uso: make-terrain.py carpeta   (con Perilune/t: teselas LOLA + LROC WAC; mr/: modelos NAC de Hadley y Taurus-Littrow)
Datos: NASA/GSFC/LOLA, SELENE, LROC/Arizona State University. Troceados por github.com/AlexCMarty/Perilune y github.com/vanguar/moon-rover."""
import io, json, os, struct, subprocess, sys, zlib
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
D = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'data')
R = 1737400.0; G, P = 129, 384
SITES = {11: (0.67416, 23.47314, 269.03), 12: (-3.0128, -23.4219, 285.12), 13: (-3.64589, -17.47194, 266.12), 14: (-3.64589, -17.47194, 283.69), 15: (26.13224, 3.6340, 269), 16: (-8.9734, 15.5011, 270), 17: (20.19091, 30.771682, 270)}
FACES = [((1, 0, 0), (0, 1, 0), (0, 0, 1)), ((0, 1, 0), (-1, 0, 0), (0, 0, 1)), ((-1, 0, 0), (0, -1, 0), (0, 0, 1)), ((0, -1, 0), (1, 0, 0), (0, 0, 1)), ((0, 0, 1), (0, 1, 0), (-1, 0, 0)), ((0, 0, -1), (0, 1, 0), (1, 0, 0))]
cache = {}
def blob(p):
    if p not in cache: cache[p] = np.asarray(Image.open(io.BytesIO(subprocess.run(['git', '-C', f'{D}/Perilune', 'show', 'HEAD:t/' + p], capture_output=True, check=True).stdout)).convert('L'))
    return cache[p]
def tile(f, L, x, y, kind):
    """Tesela del nivel L (4, 5 o 6), con la fila 0 arriba."""
    k = (kind, f, L, x, y)
    if k in cache: return cache[k]
    s = {4: 1, 5: 2, 6: 3}[L]; n = 8; name = f"{'abc'[L - 4]}/{f}_{x // n}_{y // n}"; cx, cy = x % n, 7 - y % n
    if kind == 'img': a = blob(name + '.webp')[cy * P:(cy + 1) * P, cx * P:(cx + 1) * P].astype(np.float32)
    else:
        q = blob(name + '.png')[cy * 2 * G:(cy + 1) * 2 * G, cx * G:(cx + 1) * G].ravel().astype(np.int64); z = (q[:G * G] << 8) | q[G * G:]
        r = np.where(z & 1, -(z + 1) // 2, z // 2).reshape(G, G); a = np.cumsum(np.cumsum(r, 0), 1).astype(np.float32)
    cache[k] = a; return a
def globe(d, L, kind):
    """Valor en las direcciones d (…, 3) de la Luna."""
    N = G if kind == 'dem' else P; out = np.zeros(d.shape[:-1], np.float32); w = np.stack([d @ np.array(F[0], float) for F in FACES], -1).argmax(-1)
    for f in np.unique(w):
        m = w == f; n, r, u = (np.array(v, float) for v in FACES[f]); q = d[m]; c = q @ n; S = np.arctan2(q @ r, c) * 4 / np.pi; T = np.arctan2(q @ u, c) * 4 / np.pi
        K = 1 << L; sx = (S + 1) / 2 * K; ty = (T + 1) / 2 * K; X = np.clip(sx.astype(int), 0, K - 1); Y = np.clip(ty.astype(int), 0, K - 1); v = np.zeros(len(q), np.float32)
        for x, y in set(zip(X.tolist(), Y.tolist())):
            k = (X == x) & (Y == y); v[k] = map_coordinates(tile(f, L, x, y, kind), [(1 - (ty[k] - y)) * (N - 1), (sx[k] - x) * (N - 1)], order=1, mode='nearest')
        out[m] = v
    return out
def residuals(a):
    p = np.zeros_like(a); p[0, 1:] = a[0, :-1]; p[1:, 0] = a[:-1, 0]; p[1:, 1:] = a[1:, :-1] + a[:-1, 1:] - a[:-1, :-1]; return a - p
def unpack16(path):
    b = open(path, 'rb').read(); w, h = struct.unpack('<II', b[4:12]); q = np.frombuffer(zlib.decompress(b[12:]), np.uint8); z = q[:w * h].astype(np.int64) | (q[w * h:].astype(np.int64) << 8); r = (z >> 1) ^ -(z & 1)
    return (np.cumsum(np.cumsum(r.reshape(h, w), 0), 1) & 0xFFFF).astype(np.float32)
def close(n):
    """Modelos métricos de Hadley y Taurus-Littrow: 2 m cerca y 112 m hasta 28 km."""
    b = f"{D}/mr/public/data/{'apollo17/' if n == 17 else ''}"; T = json.load(open(b + 'terrain.json')); h = unpack16(b + 'heightmap.bin') * T['heightStep'] + T['minHeight']
    F = T['far']; q = np.asarray(Image.open(b + 'far_height.png')).astype(np.float32); f = q / 65535 * (F['max'] - F['min']) + F['min']
    k = (F['n'] - 1) / 2; m = int(T['sizeX'] / 2 / F['spacing']) - 1; g = np.arange(-m, m + 1) * F['spacing']; X, Z = np.meshgrid(g, g); c = (T['width'] - 1) / 2
    ring = np.maximum(abs(X), abs(Z)) > T['sizeX'] / 2 - 900; f += np.median((map_coordinates(gaussian_filter(h, 20), [Z / T['pixelSize'] + c, X / T['pixelSize'] + c], order=1) - map_coordinates(f, [Z / F['spacing'] + k, X / F['spacing'] + k], order=1))[ring]); return T, h, f   # el lejano va referido al lugar de alunizaje
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
os.makedirs(OUT, exist_ok=True)
for n, (la, lo, az) in SITES.items():
    if len(sys.argv) > 2 and str(n) not in sys.argv[2:]: continue
    a, b, h = np.radians([la, lo, az]); U = np.array([np.cos(a) * np.cos(b), np.cos(a) * np.sin(b), np.sin(a)]); E = np.array([-np.sin(b), np.cos(b), 0]); N = np.cross(U, E); Z = E * np.sin(h) + N * np.cos(h); Y = np.cross(Z, U)
    def dirs(x, y): X, W = x / R, y / R; return (np.cos(X) * np.cos(W))[..., None] * U + np.sin(X)[..., None] * Y + (np.cos(X) * np.sin(W))[..., None] * Z
    fine = close(n) if n in (15, 17) else None
    def east(x, y): return y * np.sin(h) + x * np.cos(h), y * np.cos(h) - x * np.sin(h)
    def detail(x, y, coarse):
        T, hh, ff = fine; e, s = east(x, y); px, pz = T['landing']['x'] + e, T['landing']['z'] - s; F = T['far']; k = (F['n'] - 1) / 2
        v = map_coordinates(ff, [pz / F['spacing'] + k, px / F['spacing'] + k], order=1, mode='nearest'); w = 1 - smooth(20000, 27500, np.maximum(abs(px), abs(pz))); v = coarse * (1 - w) + v * w
        c = (T['width'] - 1) / 2; f = map_coordinates(hh, [pz / T['pixelSize'] + c, px / T['pixelSize'] + c], order=1, mode='nearest'); m = T['sizeX'] / 2; w = 1 - smooth(m - 500, m - 40, np.maximum(abs(px), abs(pz))); return v * (1 - w) + f * w
    # niveles: paso en metros, ancho, alto, x0, y0, cuanto de altura
    LV = [(2000, 224, 448, -223000, -640000, 4)] + [(125, 512, 512, -31938, -31938, 1), (16, 512, 512, -4088, -4088, .25)][:2 if fine else 0] + ([] if fine else [(250, 256, 256, -31875, -31875, 1)])
    H = []
    for step, w, t, x0, y0, q in LV:
        x, y = np.meshgrid(x0 + step * np.arange(w), y0 + step * np.arange(t)); d = dirs(x.astype(float), y.astype(float))
        if step == 2000: v = gaussian_filter(globe(d, 6, 'dem') * .5 + globe(d, 5, 'dem') * .5, .6)
        else: v = globe(d, 6, 'dem'); v = detail(x, y, v) if fine else gaussian_filter(v, .7)
        H.append(v)
    def at(x, y):
        v = None
        for (step, w, t, x0, y0, q), g in zip(LV, H):
            s = map_coordinates(g, [(y - y0) / step, (x - x0) / step], order=1, mode='nearest')
            if v is None: v = s
            else: hx, hy = w * step / 2, t * step / 2; e = 1 - smooth(.8, .97, np.maximum(abs(x) / hx, abs(y) / hy)); v = v * (1 - e) + s * e
        return v
    h0 = float(at(np.zeros((1, 1)), np.zeros((1, 1)))[0, 0]); out = b''; tan = .2 / np.hypot(.06, .978); sx, sy = .06 / .98, -.978 / .98; info = []
    for (step, w, t, x0, y0, q), g in zip(LV, H):
        x, y = np.meshgrid(x0 + step * np.arange(w), y0 + step * np.arange(t)); x, y = x.astype(float), y.astype(float); gap = np.full(x.shape, 1e9); d = step * 1.5; own = at(x, y)
        while d < 45000: gap = np.minimum(gap, (own + 1 + d * tan - at(x + sx * d, y + sy * d) + d * d / 2 / R) / d); d *= 1.06 if d > 40 * step else 1 + 1 / max(2, d / step)
        lit = smooth(-.006, .008, gap); dd = dirs(x, y); im = globe(dd, 6 if step < 2000 else 4, 'img'); im = gaussian_filter(im, 1200 / step if step < 2000 else 1.6); al = np.clip(im / 105, .55, 1.7)
        z = residuals(np.round((g - h0) / q).astype(np.int64)); z = np.where(z >= 0, 2 * z, -2 * z - 1).astype(np.uint16); s = np.round(np.clip(al * (.03 + .97 * lit), 0, 1.99) * 128).astype(np.int64); s = (residuals(s) & 255).astype(np.uint8)
        out += struct.pack('<HHffff', w, t, step, x0, y0, q) + (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes() + s.tobytes(); info.append(f'{step} m: {g.min() - h0:.0f} a {g.max() - h0:.0f} m, brillo {im.mean():.0f}, sombra {100 * (1 - lit.mean()):.0f}%')
    c = zlib.compress(struct.pack('<4sH', b'LUNA', len(LV)) + out, 9); open(f'{OUT}/luna{n}.bin', 'wb').write(c); print(n, len(c) // 1024, 'KB', f'cota {h0:.0f} m |', '; '.join(info), flush=True)
