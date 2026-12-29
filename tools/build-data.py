#!/usr/bin/env python3
"""Genera public/roms y public/data a partir de una copia de github.com/virtualagc/virtualagc.
Uso: build-data.py <ruta virtualagc> [programa…]   (requiere yaYUL compilado en yaYUL/yaYUL; sin programas, los del Apolo 11)"""
import glob, json, os, re, subprocess, sys
V = os.path.abspath(sys.argv[1]); ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TM = {'Colossus237': 'Colossus249', 'Colossus249': 'Colossus249', 'Artemis072': 'Artemis072', 'Luminary099': 'Luminary099', 'LUM69R2': 'LUM69R2', 'Luminary116': 'LM131R1', 'LM131R1': 'LM131R1', 'Luminary178': 'Luminary178', 'Luminary210': 'Luminary210'}
YUL = os.environ.get('YUL', f'{V}/yaYUL/yaYUL')
for prog in sys.argv[2:] or ('Luminary099', 'Comanche055'):
    d = f'{V}/{prog}'; low = prog.lower()
    lst = subprocess.run([YUL, 'MAIN.agc'], cwd=d, capture_output=True).stdout.decode('utf-8', 'replace')
    open(f'{ROOT}/public/roms/{low}.bin', 'wb').write(open(f'{d}/MAIN.agc.bin', 'rb').read())
    i = lst.index('Symbol Table\n')
    sym, labels = {}, []
    def lin(a):
        if ',' in a:
            b, o = a.split(','); return int(b, 8) * 1024 + int(o, 8) - 0o2000
        o = int(a, 8); return o - 0o4000 + 2048 if o >= 0o4000 else None
    for kind, name, addr in re.findall(r'\d+,([EF]):\s+(\S+)\s+((?:E?\d+,)?\d+)', lst[i:]):
        if kind == 'E':
            if ',' in addr: b, a = addr[1:].split(','); v = int(b) * 256 + int(a, 8) - 0o1400
            else: v = int(addr, 8)
            if 0 <= v < 2048: sym[name] = v
        else:
            v = lin(addr)
            if v is not None and re.match(r'^[A-Z/]', name): labels.append([v, name])
    # dirección de cada línea de cada módulo
    addr, mod, order = {}, None, []
    for l in lst[:i].split('\n'):
        m = re.match(r'^\d{6},(\d{6}): (.*)$', l)
        if not m: continue
        s = re.match(r'^\s*\$(\S+)\.agc', m[2])
        if s: mod = s[1]; order.append(mod); continue
        a = re.match(r'^\s*((?:\d\d,)?\d{4})\s+[0-7]{5}\s', m[2])
        if a and mod and (v := lin(a[1])) is not None: addr[(mod, int(m[1]))] = v
    out, runs, prev = [], [], None
    where = {}
    for k, name in enumerate(order):
        out.append('@' + name)
        blank = False
        for n, l in enumerate(open(f'{d}/{name}.agc', errors='replace').read().split('\n'), 1):
            if l.startswith('##') or re.match(r'^# (Copyright|Filename|Assembler|Contact|Website|Mod history)', l): continue
            if not l.strip():
                if not blank: out.append('\t')
                blank = True; continue
            blank = False
            v = addr.get((name, n))
            if v is not None: where[v] = k
            out.append((format(v, 'x') if v is not None else '') + '\t' + l.rstrip())
    for v in sorted(where):
        if where[v] != prev: runs.append([v, where[v]]); prev = where[v]
    labels.sort()
    json.dump(sym, open(f'{ROOT}/public/data/{low}.sym.json', 'w'), separators=(',', ':'))
    json.dump({'modules': order, 'runs': runs, 'labels': labels}, open(f'{ROOT}/public/data/{low}.map.json', 'w'), separators=(',', ':'))
    open(f'{ROOT}/public/data/{low}.src.txt', 'w').write('\n'.join(out))
    print(prog, len(sym), 'símbolos', len(labels), 'etiquetas', len(out), 'líneas', len(where), 'palabras')
    # Listas de telemetría
    alias = TM.get(prog, 'Manche45R2')
    lists = {}
    for f in sorted(glob.glob(f'{V}/yaAGC/ddd-*-{alias}.tsv')):
        rows = [l.rstrip('\n').split('\t') for l in open(f) if l.strip() and not l.startswith('#')]
        lists[re.search(r'ddd-(\d+)', f)[1]] = {'title': rows[0][0], 'fields': [[int(r[0]), r[1], r[2], r[3].replace('FMT_', '')] for r in rows[1:] if len(r) > 3]}
    json.dump(lists, open(f'{ROOT}/public/data/{low}.tm.json', 'w'), separators=(',', ':'))
    print('  telemetría:', {k: v['title'] for k, v in lists.items()})
