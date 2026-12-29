#!/usr/bin/env python3
"""Traduce a JavaScript las ecuaciones del LVDC de NASSP (clase LVDCSV, GPL) y prepara los datos de AS-506.
Uso: port-lvdc.py LVDC.cpp LVDC.h "AS-506 Flight Sequence Program.txt" escenario.scn"""
import json, re, sys, os
cpp, hdr, fsp, scn = [open(p, errors='replace').read() for p in sys.argv[1:5]]
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
cpp = re.sub(r'/\*.*?\*/', '', cpp, flags=re.S); hdr = re.sub(r'/\*.*?\*/', '', hdr, flags=re.S)
strip = lambda s: re.sub(r'//[^\n]*', '', s)
cls = strip(hdr); cls = cls[cls.index('class LVDCSV'):cls.index('class LVDC1B')]
# --- constantes de los enumerados y máscaras ---
const = {}
for body in re.findall(r'enum \w+\s*\{(.*?)\}', cls, flags=re.S):
    n = 0
    for it in [x.strip() for x in body.split(',') if x.strip()]:
        k, _, v = it.partition('='); n = int(v) if v.strip() else n; const[k.strip()] = n; n += 1
for k, v in re.findall(r'static const unsigned (\w+)\s*=\s*(0[0-7]+)U', cls): const[k] = int(v, 8)
# --- variables de la clase, con su tipo ---
types = {}
flat = re.sub(r'enum \w+\s*\{.*?\};', '', cls, flags=re.S); flat = re.sub(r'struct SVTABLE.*?TABLE15\[2\];', '', flat, flags=re.S)
for t, names in re.findall(r'\b(double|int|bool|VECTOR3|MATRIX3|std::bitset<\d+>|unsigned)\s+([\w\s,\[\]]+);', flat):
    for n in names.split(','):
        m = re.match(r'\s*(\w+)', n)
        if m: types[m[1]] = {'VECTOR3': 'V', 'MATRIX3': 'M'}.get(t, 'S')
types.update(RealTimeClock='S', ReadyToLaunch='S', TI='S', TABLE15='S', SSTABLE='S', SMCG='S', C_A='V')
methods = set(re.findall(r'LVDCSV::(\w+)\(', cpp)) | {'SetFCC'}
FUNC = {'length': 'len', 'unit': 'unit', 'mul': 'mul', 'tmul': 'tmv', 'tmat': 'transpose', 'dotp': 'dot', 'crossp': 'cross', 'abs': 'Math.abs', 'fabs': 'Math.abs', 'fmod': 'fmod', '_V': 'V3', '_M': 'M3', 'round': 'Math.round', 'log': 'slog'}
RET = {'length': 'S', 'unit': 'V', 'dotp': 'S', 'crossp': 'V', '_V': 'V', '_M': 'M', 'tmat': 'M', 'tmul': 'V', 'GravitationSubroutine': 'V', 'DragSubroutine': 'V', 'VentSubroutine': 'V', 'OrbitalNavigationAcceleration': 'V'}
MATH = {'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'sqrt', 'pow'}
TOK = re.compile(r'\s*(0x[\da-fA-F]+|\d+\.?\d*(?:[eE][+-]?\d+)?[UuFf]?|\.\d+|[A-Za-z_]\w*|&&|\|\||==|!=|<=|>=|\+\+|--|\+=|-=|\*=|/=|->|[-+*/%<>=!&|~()\[\].,?:])')
class P:  # analizador de expresiones con tipos: S escalar, V vector, M matriz
    def __init__(s, txt, loc): s.t = TOK.findall(txt); s.i = 0; s.loc = loc
    def pk(s, k=0): return s.t[s.i + k] if s.i + k < len(s.t) else None
    def nx(s): s.i += 1; return s.t[s.i - 1]
    PREC = [['||'], ['&&'], ['|'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']]
    def assign(s):
        a = s.bin(0)
        if s.pk() in ('=', '+=', '-=', '*=', '/='):
            o = s.nx(); b = s.assign()
            if a[1] == 'V' and o == '=' and ' = ' in b[0]: return (f'{a[0]} = [...({b[0]})]', 'V')
            if a[1] == 'V' and o == '=': return (f'{a[0]} = [...{b[0]}]' if re.fullmatch(r'[\w.\[\]]+', b[0]) else f'{a[0]} = {b[0]}', 'V')
            if a[1] == 'V' and o in ('+=', '-='): return (f"{a[0]} = {'add' if o == '+=' else 'sub'}({a[0]}, {b[0]})", 'V')
            return (f'{a[0]} {o} {b[0]}', a[1])
        return a
    def bin(s, l):
        if l == len(s.PREC): return s.un()
        a = s.bin(l + 1)
        while s.pk() in s.PREC[l]:
            o = s.nx(); b = s.bin(l + 1); ta, tb = a[1], b[1]
            if 'V' in (ta, tb):
                if o in '+-': a = (f"{'add' if o == '+' else 'sub'}({a[0]}, {b[0]})", 'V')
                elif o == '*': a = (f'mulS({a[0]}, {b[0]})' if ta == 'V' else f'mulS({b[0]}, {a[0]})', 'V')
                elif o == '/': a = (f'mulS({a[0]}, 1 / ({b[0]}))', 'V')
                else: raise SyntaxError(o)
            else: a = (f"{a[0]} {'===' if o == '==' else '!==' if o == '!=' else o} {b[0]}", 'S')
        return a
    def un(s):
        k = s.pk()
        if k in ('-', '!', '~', '+'):
            s.nx(); a = s.un(); return (f'mulS({a[0]}, -1)', 'V') if a[1] == 'V' else (k + a[0], 'S')
        if k == '(' and s.pk(1) in ('double', 'int') and s.pk(2) == ')':
            c = s.t[s.i + 1]; s.i += 3; a = s.un(); return (f'Math.trunc({a[0]})' if c == 'int' else a[0], 'S')
        return s.post()
    def args(s):
        s.nx(); o = []
        while s.pk() != ')':
            o.append(s.assign())
            if s.pk() == ',': s.nx()
        s.nx(); return o
    def post(s):
        k = s.nx()
        if k == '(':
            a = s.assign(); assert s.nx() == ')', s.t; r = (f'({a[0]})', a[1])
        elif re.match(r'[\d.]', k): r = (re.sub(r'[UuFf]$', '', k) if not re.match(r'0\d', k) else str(int(k.rstrip('uU'), 8)), 'S')
        elif k == 'this': assert s.nx() == '->'; r = ('this.' + s.nx(), 'S')
        elif s.pk() == '(' and k not in s.loc:
            a = s.args(); j = ', '.join(x[0] for x in a)
            if k in FUNC: r = (f'{FUNC[k]}({j})', RET.get(k) or ('M' if k == 'mul' and a[1][1] == 'M' else 'V' if k == 'mul' else 'S'))
            elif k in MATH: r = (f'Math.{k}({j})', 'S')
            elif k in methods: r = (f'this.{k}({j})', RET.get(k, 'S'))
            else: raise SyntaxError('función ' + k)
        elif k in ('true', 'false'): r = (k, 'S')
        elif k in s.loc: r = (k, s.loc[k])
        elif k in types: r = ('this.' + k, types[k])
        elif k == 'lvda':
            assert s.nx() == '.'; f = s.nx(); a = s.args(); r = (f"this.v.{f}({', '.join(x[0] for x in a)})", 'V' if f in ('GetLVIMUPIPARegisters', 'GetLVIMUAttitude', 'GetTheodoliteAlignment') else 'S')
        elif k in const: r = (k, 'S')
        elif k in ('PI', 'PI2', 'PI05', 'TWO_PI', 'RAD', 'DEG', 'LVDC_TIMESTEP') or k.startswith(('SWITCH_SELECTOR', 'STAGE_', 'LAUNCH_STAGE', 'PRELAUNCH_STAGE')) or k.startswith(('GuidanceReferenceFailure', 'FiringCommit')): r = (k, 'S')
        else: raise SyntaxError('nombre ' + k)
        while s.pk() in ('.', '[', '++', '--'):
            o = s.nx()
            if o == '[':
                a = s.assign(); assert s.nx() == ']'; r = (f'{r[0]}[{a[0]}]', 'V' if r[0].endswith('C_A') else 'S')
            elif o == '.':
                f = s.nx()
                if f in 'xyz' and r[1] == 'V': r = (f"{r[0]}[{'xyz'.index(f)}]", 'S')
                elif f == 'data': r = (r[0], 'S')
                elif re.match(r'm\d\d$', f): r = (f'{r[0]}[{int(f[1]) - 1}][{int(f[2]) - 1}]', 'S')
                elif f == 'set': s.args(); r = (f'{r[0]}.fill(true)', 'S')
                else: r = (f'{r[0]}.{f}', 'S')
            else: r = (r[0] + o, 'S')
        return r
def ex(t, loc): p = P(t, loc); a = p.assign(); assert p.pk() is None, ('sobra', p.t[p.i:], t); return a[0]
def func(name, body=None):
    m = re.search(r'\w+ LVDCSV::' + name + r'\(([^)]*)\)\s*\{', cpp); args = [a.split() for a in m[1].split(',') if a.strip()]
    if body is None:
        i = m.end(); d = 1; j = i
        while d: d += {'{': 1, '}': -1}.get(cpp[j], 0); j += 1
        body = cpp[i:j - 1]
    body = strip(body); body = re.sub(r'^\s*(fprintf|fflush|sprintf)\(.*?\);\s*$', '', body, flags=re.M | re.S) if False else re.sub(r'(fprintf|fflush|oapiSetTimeAcceleration)\((?:[^()"]|"[^"]*"|\((?:[^()]|\([^()]*\))*\))*\);', '', body)
    body = re.sub(r'\n[^\n]*(sprintf\(|lvlog|FSPFileName)[^\n]*', '', body)
    body = re.sub(r'VECTOR3 drtest = SVCompare\(\);', '', body); body = re.sub(r'if \(oapiGet[^{]*\{[^}]*\}', '', body)
    loc = {a[-1].strip('&*'): ('V' if a[0] == 'VECTOR3' else 'S') for a in args}
    return f"  {name}({', '.join(a[-1].strip('&*') for a in args)}) {{{stmts(body, loc)}\n  }}"
def split0(t):
    o, d, k = [], 0, ''
    for c in t:
        d += (c in '([') - (c in ')]')
        if c == ',' and d == 0: o.append(k); k = ''
        else: k += c
    return o + [k]
def stmts(b, loc):
    out, i, n = [], 0, len(b)
    def paren(i):
        d = 0; j = i
        while True:
            d += {'(': 1, ')': -1}.get(b[j], 0); j += 1
            if d == 0: return b[i + 1:j - 1], j
    while i < n:
        m = re.match(r'\s+', b[i:])
        if m: i += m.end(); continue
        r = b[i:]
        if r[0] in '{}': out.append(r[0]); i += 1; continue
        if r[0] == ';': i += 1; continue
        m = re.match(r'(else\s+if|if|while|switch)\s*\(', r)
        if m: c, i = paren(i + m.end() - 1); out.append(f"{re.sub(r'\s+', ' ', m[1])} ({ex(c, loc)})"); continue
        if re.match(r'else\b', r): out.append('else'); i += 4; continue
        m = re.match(r'for\s*\(', r)
        if m:
            c, i = paren(i + m.end() - 1); a, t, u = c.split(';'); m2 = re.match(r'\s*(int\s+)?(\w+)\s*=\s*(.+)', a); 
            if m2[1]: loc[m2[2]] = 'S'; out.append(f'for (let {m2[2]} = {ex(m2[3], loc)}; {ex(t, loc)}; {ex(u, loc)})')
            else: out.append(f'for ({ex(a, loc)}; {ex(t, loc)}; {ex(u, loc)})')
            continue
        m = re.match(r'(case\s+[^:]+|default)\s*:', r)
        if m: out.append(m[1] if m[1] == 'default' else 'case ' + ex(m[1][5:], loc)); out[-1] += ':'; i += m.end(); continue
        j = b.index(';', i); st = b[i:j].strip(); i = j + 1
        if st in ('break', 'continue'): out.append(st + ';'); continue
        if st.startswith('return'): t = st[6:].strip(); out.append(f'return {ex(t, loc)};' if t else 'return;'); continue
        m = re.match(r'(double|int|bool|VECTOR3|MATRIX3)\s+(\*?)(.+)$', st, flags=re.S)
        if m:
            for d in split0(m[3]):
                k, _, v = d.partition('='); k = k.strip(); loc[k] = {'VECTOR3': 'V', 'MATRIX3': 'M'}.get(m[1], 'S'); out.append(f"let {k}{' = ' + ex(v, loc) if v else ' = [0, 0, 0]' if m[1] == 'VECTOR3' else ''};")
            continue
        if ',' in st and re.match(r'Fx\[', st): out += [ex(x, loc) + ';' for x in st.split(',')]; continue
        out.append(ex(st, loc) + ';')
    s = '\n'.join(out); s = re.sub(r'\n\{', ' {', s); s = re.sub(r'\}\nelse', '} else', s); return '\n' + '\n'.join('    ' + x for x in s.split('\n'))
AUTO = ['PhaseActivator', 'Phase13ApplicationProgramInit', 'Phase24ApplicationProgramInit', 'VariableLaunchWindow', 'NonInterruptSequencer', 'SystemTimeUpdateRoutine', 'TimeBaseChangeRoutine', 'InterruptProcessing', 'GetInterrupt', 'ProcessInterrupt',
  'ProcessExternalInterrupt', 'Timer1Interrupt', 'Timer2Interrupt', 'AccelerometerRead', 'SimulatedAccelerometers', 'AccelerometerProcessing', 'FMCalculations', 'DiscreteProcessor', 'DiscreteProcessor1', 'DiscreteProcessor2', 'DiscreteProcessor3', 'BoostNavigation',
  'TimeTiltGuidance', 'SSTUPQ', 'AdvanceToNextSSRoutine', 'PeriodicProcessor', 'MinorLoop', 'CutoffLogic', 'MinorLoopSupport', 'StartTimeBase1', 'StartTimeBase2', 'StartTimeBase3', 'StartTimeBase4', 'CheckTimeBase57', 'SCInitiationOfSIISIVBSeparationInterrupt',
  'StartTimebase4A', 'StartTimebase5', 'StartTimebase7', 'PhaseIIandIVControl', 'OrbitNavigation', 'AcquisitionGainLoss', 'NavigationExtrapolation', 'SteeringMisalignmentCorrection', 'ChiComputations', 'OrbitGuidance', 'LinInter', 'TimebaseUpdate', 'GeneralizedSwitchSelector',
  'RestartManeuverEnable', 'TDEEnable', 'RemoveInhibitManeuver4', 'InhibitSeparationManeuver', 'UpdateSeparationManeuver', 'EvasiveManeuverEnable', 'TimeBase8Enable', 'SIVBIULunarImpact', 'ExecuteCommManeuver', 'DiscreteOutputTest', 'NavigationUpdate',
  'TLITargetingUpdate', 'GravitationSubroutine', 'DragSubroutine', 'VentSubroutine', 'OrbitalNavigationAcceleration', 'TimeCheck', 'Init', 'TimeStep']
def raw(name):
    m = re.search(r'\w+ LVDCSV::' + name + r'\([^)]*\)\s*\{', cpp); i = m.end(); d = 1; j = i
    while d: d += {'{': 1, '}': -1}.get(cpp[j], 0); j += 1
    return cpp[i:j - 1]
def cut(s, a, b): i = s.index(a); return s[i:s.index(b, i + len(a))]
def sub1(s, a, b): assert a in s, a[:60]; return s.replace(a, b, 1)
out = []
special = {}
# IGM: los saltos se sustituyen por banderas, sin tocar las ecuaciones
g = re.sub(r'\r', '', strip(raw('IterativeGuidanceMode'))); types.update(EN1='S', HSLB='S', Tr='S')
g = re.sub(r'(fprintf|fflush)\((?:[^()"]|"[^"]*"|\((?:[^()]|\([^()]*\))*\))*\);', '', g); g = re.sub(r'[ \t]+', ' ', g); g = re.sub(r'\n\s*\n+', '\n', g)
i0 = g.index('chitilde:'); iu = g.index('gtupdate:'); body = g[i0 + 9:]
pre = '''double lbl = 0; bool hslb = false;
if (HSL == false) {
 if (S4B_REIGN) {
  bool by = false;
  if (MRS) { Tt_3 += T_2 * (dotM_2 / dotM_3); if (t_B2 <= t_B4) { lbl = 1; } else { t_B4 += dt_c; } }
  else if (T_2 < 0) { P_c += dt_c; if (P_c > K_pc) { MRS = true; t_B2 = 0; } } else { by = true; }
  if (lbl == 0) {
   if (by == false) { tau3 += T_2 * (dotM_2 / dotM_3); T_2 = 0; }
   if (Ct >= Ct_o) { lbl = 2; } else { tau2 = tau2N + (V_ex2 * MFS - dt_c / 2.0 - tau2N)*pow(Ct / Ct_o, 4); tau2N -= dt_c; Ct += dt_c; lbl = 3; }
  }
 }
 if (lbl == 1 || (lbl == 0 && S4B_IGN == true)) {
  if (lbl == 1 || Ct >= Ct_o) { tau3 = V_ex3 * MFS; }
  else { tau3 = tau3N + (V_ex3 *MFS - dt_c / 2 - tau3N)*pow((Ct / Ct_o), 4); tau3N = tau3N - dt_c; Ct = Ct + dt_c; }
  GATE = false; T_c = 0; T_2 = 0; T_1 = 0;
 }
 else if (lbl == 0 && S2_BURNOUT == true) {
  if (T_c < 0) { T_c = 0; } else { GATE = true; }
  T_2 = 0; T_1 = 0;
 }
 else if (lbl >= 2 || MRS == true) {
  if (lbl != 3) { if (lbl == 2 || t_B1 <= t_B3) { tau2 = V_ex2 * MFS; } else { t_B3 += dt_c; tau2 = tau2 + (T_1*(dotM_1 / dotM_2)); } }
'''
i3 = g.index('relightentry3:') + len('relightentry3:'); pre += g[i3:i0]
b = body
b = sub1(b, 'gtupdate:', 'while (true) {'); b = sub1(b, 'goto gtupdate;', 'continue;')
b = sub1(b, 'L_3 = Lt_3 + dL_3;\n J_3', 'break; }\n L_3 = Lt_3 + dL_3;\n J_3'); b = sub1(b, 'goto hsl;', 'hslb = true;')
h = b.index('hsl:'); e = b.rindex('else', 0, h); b = b[:e] + 'if (HSL || hslb) {' + b[h + 4:]
g2 = pre + b
special['IterativeGuidanceMode'] = func('IterativeGuidanceMode', g2)
# reencendido: saltos por banderas
t = strip(raw('TimeToGoToRestartAndBetaTest')); t = re.sub(r'(fprintf|fflush)\((?:[^()"]|"[^"]*"|\((?:[^()]|\([^()]*\))*\))*\);', '', t)
k = t.index('INHcheck:'); inh = t[k + 9:].replace('goto restartprep;', ''); methods.add('InjectionInhibitCheck')
t = t[:k].replace('restartprep:', '').replace('goto INHcheck;', '{ InjectionInhibitCheck(); return; }')
special['TimeToGoToRestartAndBetaTest'] = func('TimeToGoToRestartAndBetaTest', t)
special['InjectionInhibitCheck'] = '  InjectionInhibitCheck() {' + stmts(inh, {}) + '\n  }'
t = strip(raw('RestartCalculations')); t = re.sub(r'(fprintf|fflush)\((?:[^()"]|"[^"]*"|\((?:[^()]|\([^()]*\))*\))*\);', '', t)
t = t.replace('O3GMatrix:', '}').replace('goto O3GMatrix;', 'o3 = true;'); t = 'bool o3 = false;' + sub1(t, 'cos_psiT = dotp', 'if (o3 == false) { cos_psiT = dotp')
special['RestartCalculations'] = func('RestartCalculations', t)
ev = strip(raw('EventsProcessor')); ev = re.sub(r'(fprintf|fflush)\((?:[^()"]|"[^"]*"|\((?:[^()]|\([^()]*\))*\))*\);', '', ev); sw = ev[ev.index('switch (EPTABLE'):ev.index('if (DFTBCEP == true)', ev.index('switch (EPTABLE'))]
special['EventAction'] = '  EventAction() {' + stmts(sw, {}) + '\n  }'
def names(t):
    m = [(a, b.strip()) for a, b in re.findall(r'case (-?\d+):\s*//([^\n]*)', t)]; return dict(m)
bad = 0
for n in AUTO:
    try: out.append(func(n))
    except Exception as e: bad += 1; print('PENDIENTE', n, repr(e)[:160])
if bad: sys.exit(1)
out += special.values()
js = '''// Generado por tools/port-lvdc.py a partir de LVDC.cpp de NASSP. No se edita a mano.
// Ecuaciones del programa de vuelo del LVDC del Saturn V, según el Equation Defining Document de IBM.
// LVDC++ (C) Nassp Contributors: Jason Burgess, Christian Dietz, Ryan Dawson, Nik Beug y otros. GPL-2.0-or-later.
import { add, sub, mulS, dot, cross, len, unit, tmv, transpose, mv, mm } from './math.js';
const PI = Math.PI, PI2 = 2 * PI, TWO_PI = PI2, PI05 = PI / 2, RAD = PI / 180, DEG = 180 / PI, LVDC_TIMESTEP = 0.01;
const SWITCH_SELECTOR_IU = 0, SWITCH_SELECTOR_SI = 1, SWITCH_SELECTOR_SII = 2, SWITCH_SELECTOR_SIVB = 3, STAGE_ORBIT_SIVB = 21, LAUNCH_STAGE_TWO_ISTG_JET = 10, FiringCommitEnable = 5, GuidanceReferenceFailureA = 0, GuidanceReferenceFailureB = 1, PRELAUNCH_STAGE = 0;
const V3 = (x, y, z) => [x, y, z], M3 = (a, b, c, d, e, f, g, h, i) => [[a, b, c], [d, e, f], [g, h, i]], mul = (a, b) => (Array.isArray(b[0]) ? mm(a, b) : mv(a, b)), fmod = (a, b) => a % b, slog = (a) => Math.log(Math.min(8, Math.max(0.125, a)));
export const K = ''' + json.dumps(const, separators=(',', ':')) + ''';
const { ''' + ', '.join(const) + ''' } = K;
export class LvdcEquations {
''' + '\n'.join(out) + '\n}\n'
open(os.path.join(root, 'js/sim/lvdc-equations.js'), 'w').write(js)
# --- datos cargados: estado del escenario y secuencia de vuelo ---
st = {}; patch = {}; EVENTO = dict(BN4=95, T7M9=94, EPTB2Start=11, TI7AF1=107, TI7AF2=108)   # tiempos sueltos de la tabla de sucesos, y arreglos por casillas
TA = dict(C3='C_3', COS='cos_sigma', DEC='DEC', EN='e_N', RAS='RAS', TP='t_D'); T15 = [dict(target=[{} for _ in range(15)]) for _ in range(2)]
seg = scn[scn.index('LVDC_BEGIN'):scn.index('LVDC_END')]
for l in seg.split('\n')[1:]:
    p = l.split()
    if len(p) < 2: continue
    k, v = p[0][5:], [float(x) if re.match(r'[-+\d.]', x) else x for x in p[1:]]
    if k in ('FSPFileName', 'phi_L'): continue
    if k in EVENTO: patch.setdefault('EPTTIM', {})[EVENTO[k]] = v[0]; continue
    if m := re.match(r'(Rho|Drag_Area)\[(\d)\]$', k): patch.setdefault(m[1], {})[int(m[2])] = v[0]; continue
    if k == 'TI7F10': continue
    m = re.match(r'(C3|COS|DEC|EN|RAS|TP)([AB])(\d+)$', k)
    if m: T15['AB'.index(m[2])]['target'][int(m[3])][TA[m[1]]] = v[0]; continue
    m = re.match(r'(ALFTS|BETA|F|RN|TST|T3PR|TAU3R|DVBR|T2IR)([AB]?)$', k)
    q = dict(ALFTS='alphaS_TS', BETA='beta', F='f', RN='R_N', TST='T_ST', T3PR='T3PR', TAU3R='TAU3R', DVBR='dV_BR', T2IR='T2IR')
    if m and (m[2] or k == 'T2IR'): T15['AB'.index(m[2] or 'A')][q[m[1]]] = v[0]; continue
    m = re.match(r'(Fx|fx|gx|hx|fxt|gxt)\[(\d)\](?:\[(\d)\])?$', k)
    if m:
        a = st.setdefault(m[1], []); i = int(m[2])
        while len(a) <= i: a.append([] if m[3] else 0)
        if m[3]: a[i].append(v[0])
        else: a[i] = v[0]
        continue
    m = re.match(r'(EPTABLE|EPTTIM)(\d)$', k)
    if m: st.setdefault(m[1], []).extend(v); continue
    k = dict(AZO='Azo', AZS='Azs', THTEO='theta_EO', LVDC_TB_ETime='LVDC_TB_ETime').get(k, k)
    if k.startswith('MX_'): st[k] = [v[0:3], v[3:6], v[6:9]]
    elif re.match(r'ModeCode|DVIH|DPM|OGStatus|InterruptState', k): st[k] = [bool(int(v[0]) >> i & 1) for i in range(32)]
    else: st[k] = v if len(v) > 1 else v[0]
st['TABLE15'] = T15
tab, ptr = [], {}
for l in fsp.replace('\r', '').split('\n'):
    l = l.strip()
    if l == 'END': break
    if l.startswith('SST'): ptr[l] = len(tab)
    elif re.match(r'-?[\d.]+,\d+,\d+', l): a = l.split(','); tab.append([float(a[0]), int(a[1]), int(a[2])])
unknown = [k for k in st if k not in types]
json.dump(dict(state=st, patch=patch, fsp=tab, ptr=ptr), open(sys.argv[5], 'w'), separators=(',', ':'))
print(len(out), 'rutinas,', len(st), 'variables,', len(tab), 'órdenes; sin tipo:', unknown)
