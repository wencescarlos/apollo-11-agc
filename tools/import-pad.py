#!/usr/bin/env python3
"""Convierte un escenario de lanzamiento de NASSP sin memoria guardada (Apolos 13 a 17) en las cargas de cada ordenador.
Uso: import-pad.py "Apollo 14 - Launch.scn" salida.json"""
import json, re, sys
from math import sin, cos, radians as rad, pi
src, out = sys.argv[1:3]; T = open(src, errors='replace').read().replace('\r', '')
pads = lambda k: {int(a, 8): int(v, 8) for a, v in re.findall(k + r'\s*([0-7]{3,4})\s+([0-7]+)', T)}
val = lambda k: next((float(x) for x in re.findall(r'^\s*' + k + r' ([-\d.eE+]+)', T, re.M)), None)
mjd = val('Date MJD') - val('MISSNTIME') / 86400                       # hora de despegue
D = mjd - 51544.5; ls = rad(280.459 + 0.98564736 * D) + rad(1.915) * sin(rad(357.529 + 0.98560028 * D))
Lm = rad(218.316 + 13.176396 * D); Mm = rad(134.963 + 13.064993 * D); F = rad(93.272 + 13.229350 * D); lm = Lm + rad(6.289) * sin(Mm); bm = rad(5.128) * sin(F)
psi = 2 * pi * D / 9413040.4; prec = lambda v: [v[0] * cos(psi) + v[2] * sin(psi), v[1], v[2] * cos(psi) - v[0] * sin(psi)]
th = 4.88948754 + 2 * pi * (D * 86400 % 86164.10132) / 86164.10132 + psi * 0.5; e = 0.4090928023
# Orbiter usa ejes levógiros: se intercambian Y y Z para que el simulador trabaje en ejes dextrógiros
R = lambda v: [v[0], v[2], v[1]]
o = dict(mjd=mjd, pole=R(prec([0, cos(e), sin(e)])), prime=R(prec([cos(th), -sin(th) * sin(e), sin(th) * cos(e)])), sun=R([cos(ls), 0, sin(ls)]), moon=R([cos(lm) * cos(bm), sin(bm), sin(lm) * cos(bm)]), cm=pads('CMPAD'), lgc=pads('LMPAD'),
         mass={k: val(k) for k in 'SIFUELMASS SIIFUELMASS S4FUELMASS SIEMPTYMASS SIIEMPTYMASS S4EMPTYMASS INTERSTAGE SMMASS CMMASS SMFUELLOAD CMFUELLOAD LMDSCFUEL LMASCFUEL LMDSCEMPTY LMASCEMPTY'.split()})
json.dump(o, open(out, 'w')); print(src, len(o['cm']), len(o['lgc']), 'palabras', o['mass']['LMDSCFUEL'])
