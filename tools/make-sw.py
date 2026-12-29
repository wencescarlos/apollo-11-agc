"""Escribe en public/sw.js la lista de archivos que la app guarda para funcionar sin conexión. Uso: python3 tools/make-sw.py [--comprobar]"""
import hashlib, os, re, sys
pub = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public'); files = []
for d, _, fs in os.walk(pub):
    for f in fs:
        p = os.path.relpath(os.path.join(d, f), pub).replace(os.sep, '/')
        if p == 'sw.js' or p.startswith('img/start-') or p == 'img/portada.jpg' or (p.endswith('.src.txt') and p not in ('data/comanche055.src.txt', 'data/luminary099.src.txt')): continue
        files.append(p)
files.sort(); h = hashlib.sha256()
for f in files: h.update(f.encode()); h.update(open(os.path.join(pub, f), 'rb').read())
new = "const V = 'apolo-%s', FILES = %s;" % (h.hexdigest()[:10], str(['./' if f == 'index.html' else f for f in files]).replace("', '", "','"))
s = open(os.path.join(pub, 'sw.js')).read(); out = re.sub(r"^const V = .*$", lambda m: new, s, flags=re.M)
if '--comprobar' in sys.argv: sys.exit(0 if out == s else 'sw.js no está al día: ejecuta python3 tools/make-sw.py')
open(os.path.join(pub, 'sw.js'), 'w').write(out); print(len(files), 'archivos')
