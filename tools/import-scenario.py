#!/usr/bin/env python3
"""Convierte un escenario de NASSP (.scn) en el estado inicial del simulador.
Uso: import-scenario.py escenario.scn Eagle salida.json"""
import json, re, sys
src, ship, out = sys.argv[1:4]
lines = open(src, errors='replace').read().splitlines()
i = next(k for k, l in enumerate(lines) if l.startswith(ship + ':'))
body = []
for l in lines[i + 1:]:
    if re.match(r'^\S+:\S+\\?/?\S*', l) and ':' in l.split()[0] and 'ProjectApollo' in l: break
    body.append(l.strip())
def block(b, e):
    s = body.index(b); return body[s + 1:body.index(e, s)]
agc = {'erasable': [0] * 2048, 'io': [0] * 512, 'out10': [0] * 16, 'rupt': [0] * 11}
for l in block('AGC_BEGIN', 'AGC_END'):
    k, *v = l.split()
    if k.startswith('EMEM'): agc['erasable'][int(k[4:], 8)] = int(v[0], 8)
    elif k.startswith('VICHAN'): agc['io'][int(k[6:])] = int(v[0]) & 0o77777
    elif k.startswith('V10CHAN'): agc['out10'][int(k[7:])] = int(v[0])
    elif k.startswith('VINT'): agc['rupt'][int(k[4:])] = int(v[0])
    elif k == 'STATE': agc['state'] = int(v[0])
    elif k == 'NEXTZ': agc['nextZ'] = int(v[0])
    elif k == 'VOC7': agc['ch7'] = int(v[0])
    elif k == 'IDXV': agc['index'] = int(v[0]) & 0o77777
    elif k == 'SCALERCOUNTER': agc['scaler'] = int(v[0])
    elif k == 'DSKYCHANNEL163': agc['dsky163'] = int(v[0])
def val(k, sec=body): return next([float(x) for x in l.split()[1:]] for l in sec if l.split() and l.split()[0] == k)
imu = block('IMU_BEGIN', 'IMU_END')
M = [[val(f'M{a}{b}', imu)[0] for b in (1, 2, 3)] for a in (1, 2, 3)]
toSM = lambda v: [sum(M[r][c] * v[r] for r in range(3)) for c in range(3)]
o = {'agc': agc, 'r': toSM(val('RPOS')) if 'RPOS' in ' '.join(body) else None,
     'v': toSM(val('RVEL')) if 'RVEL' in ' '.join(body) else None,
     'gimbals': [val(k, imu)[0] for k in ('GMX', 'GMY', 'GMZ')],
     'pipaBias': [val(f'PBIAS_{a}', imu)[0] for a in 'XYZ'], 'pipaScale': [val(f'PSCALE_{a}', imu)[0] for a in 'XYZ']}
w = next((l.split()[1:] for l in body if l.startswith('LASTWEIGHT')), None)
if w: o['up'] = [-x for x in toSM([float(x) for x in w])]
for k in ('PRPLEVEL', 'DSCFUEL', 'ASCFUEL', 'DSCEMPTYMASS', 'ASCEMPTYMASS'):
    try: o[k] = next(l.split()[1:] for l in body if l.startswith(k + ' '))
    except StopIteration: pass
# Posición de la Tierra, el Sol y la Luna en los ejes de la plataforma (Orbiter usa la eclíptica con Y al norte)
import os
PS = float(os.environ.get('PS', 1)); PT = float(os.environ.get('PT', -0.5))
from math import sin, cos, radians as rad
mjd = float(next(l.split()[2] for l in lines if l.strip().startswith('Date MJD'))); D = mjd - 51544.5; e = rad(23.4419)
th = rad((280.46061837 + 360.98564736629 * D) % 360); g = rad(357.529 + 0.98560028 * D); ls = rad(280.459 + 0.98564736 * D) + rad(1.915) * sin(g)
Lm = rad(218.316 + 13.176396 * D); Mm = rad(134.963 + 13.064993 * D); F = rad(93.272 + 13.229350 * D); lm = Lm + rad(6.289) * sin(Mm); bm = rad(5.128) * sin(F)
psi = 2 * 3.141592653589793 * D / 9413040.4           # precesión de los equinoccios, giro sobre el polo de la eclíptica
prec = lambda v: [v[0] * cos(psi) + v[2] * sin(psi) * PS, v[1], v[2] * cos(psi) - v[0] * sin(psi) * PS]
th = 4.88948754 + 2 * 3.141592653589793 * (D * 86400 % 86164.10132) / 86164.10132 - psi * PT; e = 0.4090928023
o.update(mjd=mjd, met=next((float(l.split()[1]) for l in body if l.startswith('MISSNTIME')), 0), pole=toSM(prec([0, cos(e), sin(e)])), prime=toSM(prec([cos(th), -sin(th) * sin(e), sin(th) * cos(e)])),
         sun=toSM([cos(ls), 0, sin(ls)]), moon=toSM([cos(lm) * cos(bm), sin(bm), sin(lm) * cos(bm)]))
for k in ('SMFUELLOAD', 'SMMASS', 'CMFUELLOAD', 'CMMASS', 'S4FUELMASS', 'S4EMPTYMASS'):
    try: o[k] = float(next(l.split()[1] for l in body if l.startswith(k + ' ')))
    except StopIteration: pass
json.dump(o, open(out, 'w'))
print({k: v for k, v in o.items() if k != 'agc'})
