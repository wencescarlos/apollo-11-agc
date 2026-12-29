#!/usr/bin/env python3
"""Extrae símbolos y código fuente de un listado de yaYUL.
Uso: symbols.py listado.lst salida-simbolos.json [salida-fuente.json]"""
import json, re, sys
text = open(sys.argv[1], errors='replace').read()
i = text.index('Symbol Table\n')
sym = {}
for name, addr in re.findall(r'\d+,E:\s+(\S+)\s+((?:E\d,)?\d+)', text[i:]):
    if ',' in addr: b, a = addr[1:].split(','); v = int(b) * 256 + int(a, 8) - 0o1400
    else: v = int(addr, 8)
    if 0 <= v < 2048: sym[name] = v
json.dump(sym, open(sys.argv[2], 'w'), separators=(',', ':'))
print(len(sym), 'símbolos')
if len(sys.argv) > 3:
    files, mod, rows = [], -1, {}
    for l in text[:i].split('\n'):
        m = re.match(r'^(\d{6}),(\d{6}): (.*)$', l)
        if not m: continue
        body = m[3]
        s = re.match(r'^\s*\$(\S+\.agc)', body)
        if s: files.append(s[1][:-4]); mod = len(files) - 1; continue
        # dirección  [palabra]  etiqueta op operando # comentario
        a = re.match(r'^(?:(\d\d),)?(\d{4})\s+(?:[0-7]{5})(?:\s+[0-7]{5})?\s+(.*)$', body) or re.match(r'^\s+(?:(\d\d),)?(\d{4})\s+(?:[0-7]{5})(?:\s+[0-7]{5})?\s+(.*)$', body)
        if not a: continue
        off = int(a[2], 8)
        if a[1]: bank, off = int(a[1], 8), off - 0o2000
        elif off >= 0o4000: bank, off = (2, off - 0o4000) if off < 0o6000 else (3, off - 0o6000)
        else: continue
        raw = body[body.index(a[2]) + 4:]
        rows[bank * 1024 + off] = (mod, raw)
    print(len(rows), 'palabras con fuente;', len(files), 'módulos'); 
    json.dump({'files': files, 'rows': rows}, open(sys.argv[3], 'w'))
