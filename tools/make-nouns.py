"""Saca de PINBALL_NOUN_TABLES, en el listado de cada programa, qué clase de dato va en cada registro de cada nombre, y escribe public/js/ui/noun-types.js.
Uso: python3 tools/make-nouns.py"""
import glob, json, os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
T = {'VEL2': 'V2', 'VEL/2VS': 'V2', 'FOR/LAT VEL': 'V2', 'RR RANGE RATE': 'V2', 'LANDING RADAR VELX': 'V2', 'VEL3': 'V3', 'VEL4': 'V3', 'VEL5': 'V3', 'POS4': 'D1', 'POS6': 'D1', 'POS7': 'D1', 'POS8': 'D1', 'POS5': 'D2', 'RR RANGE': 'D2',
     'POS9': 'H', 'COMP ALT': 'H', 'LANDING RADAR ALT': 'H', 'WEIGHT2': 'W', 'DPDEG(360)': 'A', 'DPDEG': 'A', 'CDU DEG': 'A', 'CDUDEG': 'A', 'MIN/SEC': 'M', 'DRAG ACCEL': 'G'}
def read(f):
    b = re.search(r'^@PINBALL_NOUN_TABLES\n(.*?)(?=^@)', open(f, encoding='utf8').read(), re.M | re.S)[1].split('\n'); i = next(k for k, l in enumerate(b) if re.search(r'\tNNTYPTAB\s+OCT', l)); N = {}; cur = None
    for l in b[i:]:
        if 'SFINTAB' in l: break
        c = re.sub(r'\s+', ' ', l.split('#', 1)[1]).strip() if '#' in l else ''; m = re.match(r'(\d\d) (.*)', c)
        if m: cur = m[1]; N[cur] = m[2]
        elif cur and c and not c.startswith(('END', 'NN')): N[cur] += ' ' + c
    out = {}
    for n, x in N.items():
        k = re.match(r'(\d) ?COMP', x); k = int(k[1]) if k else 3; x = re.sub(r'\([^()]*(ONLY|LOAD)[^()]*\)', '', re.sub(r'^\d ?COMP', '', x)).strip()
        if 'LANDING RADAR VELX' in x: t = ['V2'] * 3
        elif 'FOR EACH' in x: t = [T.get(x.replace('FOR EACH', '').strip(), '')] * k
        else: t = [T.get(y.strip(), '') for y in x.split(',')]
        if int(n) >= 40 and any(q and q in 'V2 V3 D1 D2 H W' for q in t): out[n] = ' '.join(q or '-' for q in t[:k])
    return out
A = {os.path.basename(f)[:-8]: read(f) for f in sorted(glob.glob(R + '/data/*.src.txt'))}; B = {'L': A['luminary099'], 'C': A['comanche055']}
D = {r: {n: x.get(n, '') for n in sorted(set(x) | set(B['L' if r[0] == 'l' else 'C'])) if x.get(n) != B['L' if r[0] == 'l' else 'C'].get(n)} for r, x in A.items()}
open(R + '/js/ui/noun-types.js', 'w', encoding='utf8').write('// Lo escribe tools/make-nouns.py a partir del listado original. V2 pies/s, V3 décimas de pie/s, D1 y D2 décimas y centésimas de milla náutica, H pies, W libras, A centésimas de grado, M minutos y segundos, G centésimas de g\nexport const TYPES = ' + json.dumps(B) + ';\n/** Lo que cambia en los demás vuelos. */\nexport const CHANGED = ' + json.dumps({r: x for r, x in D.items() if x}) + ';\n'); print({r: len(x) for r, x in A.items()}, D)
