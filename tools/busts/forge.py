"""Low-polygon portrait heads laid by hand. x = the character's left, y = up, z = forward. Runs inside Blender (only for its triangulation)."""
import json, math
from looks import LOOK, LIDS, SHOT, FIT
CUR = ['']
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
sub = lambda a, b: tuple(p - q for p, q in zip(a, b)); add = lambda a, b: tuple(p + q for p, q in zip(a, b)); mul = lambda a, k: tuple(p * k for p in a)
cross = lambda a, b: (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]); ln = lambda a: math.sqrt(sum(p * p for p in a)) or 1e-9; unit = lambda a: mul(a, 1 / ln(a))
mix = lambda a, b, t: tuple(p + (q - p) * t for p, q in zip(a, b)); flip = lambda p: (-p[0], p[1], p[2])
BASE = dict(m0=(0,.86,.84), m1=(0,.38,.98), m2=(0,.19,.90), m3=(0,-.03,1.09), m4=(0,-.25,1.30), m5=(0,-.35,1.06), m6=(0,-.46,1.05), m7=(0,-.56,1.07), k7=(0,-.563,1.055), m8=(0,-.69,1.05), m9=(0,-.78,.98), m10=(0,-.99,1.06), m11=(0,-1.16,.88),
 b1=(.13,.33,1.02), b2=(.37,.41,.99), b3=(.65,.34,.75), f1=(.36,.86,.77), f2=(.74,.84,.42),
 e1=(.17,.125,.85), e2=(.29,.170,.915), e3=(.44,.172,.885), e4=(.56,.122,.74), e5=(.43,.068,.86), e6=(.28,.062,.89),
 n1=(.095,-.02,.95), n2=(.17,-.26,1.06), n3=(.21,-.32,.94), n4=(.07,-.33,1.10),
 c1=(.34,-.09,.91), c2=(.62,-.07,.78), c3=(.82,.04,.42), l1=(.29,-.42,.96), mc=(.31,-.575,.90), u1=(.11,-.455,1.055), u2=(.15,-.56,1.045), k2=(.15,-.563,1.03), w1=(.16,-.68,1.02),
 j0=(.52,-.42,.78), j1=(.76,-.36,.46), j2=(.72,-.70,.40), j3=(.47,-.92,.68), h1=(.24,-.99,.98), h2=(.24,-1.13,.83), t1=(.82,.40,.42), g1=(.36,-.76,.88))
RING = 'm0 f1 f2 t1 c3 j1 j2 j3 h2 m11'
LINES = [RING, 'm1 b1 b2 b3 t1', 'e1 e2 e3 e4 e5 e6 e1', 'm7 u2 mc', 'k7 k2 mc', 'm6 u1 mc', 'm8 w1 mc', 'm2 n1 n2 n4 m5', 'n2 n3 m5', 'm4 n2', 'm4 n4', 'n3 l1 mc', 'e6 c1 c2 c3', 'n1 e1', 'm9 g1', 'm10 h1 j3', 'b1 e1', 'b2 e3', 'b3 e4', 'c1 l1', 'c2 j0 mc', 'h1 h2']
MIDL = ['m1 m2 m3 m4 m5 m6 m7', 'k7 m8 m9 m10 m11']; EYE = 'e1 e2 e3 e4 e5 e6'; LIPS = 'm7 u2 mc k2 k7'
OPEN = dict(k7=1, k2=.95, m8=1, w1=.95, m9=1, m10=1, h1=1, m11=.95, h2=.95, g1=.7, j3=.55, mc=.28, j2=.15)
def warp(K, p):
    """reshapes a whole skull. K = rows from top to bottom: height, new height, width there, forward there"""
    x, y, z = p; K = [tuple(k) + (0,) * (4 - len(k)) for k in K]
    if y >= K[0][0]: a = b = K[0]; t = 0; ny = y + a[1] - a[0]
    elif y <= K[-1][0]: a = b = K[-1]; t = 0; ny = y + a[1] - a[0]
    else: a, b = next((a, b) for a, b in zip(K, K[1:]) if a[0] >= y >= b[0]); t = (a[0] - y) / (a[0] - b[0]); ny = a[1] + (b[1] - a[1]) * t
    return (x * (a[2] + (b[2] - a[2]) * t), ny, z + (a[3] + (b[3] - a[3]) * t) * max(0, min(1, z / .8)))
def human(face=1, long=1, jaw=1, chin=0, chinw=1, chinout=0, nose=(0, 1, 0, 0), brow=(0, 0, 0), eye=(1, 1, 0, 0, 0), cheek=0, lip=(1, 1, 0), over={}, shape=None, **k):
    """nose = longer, wider, further out, tip up; brow = up, out, frown; eye = wide, high, slant, up, apart; lip = fuller, wider, smile"""
    P = {}; L = LOOK.get(CUR[0], {}); eye = L.get('eye', eye); eye = (eye[0], eye[1] / FIT.get(CUR[0], (1, 1))[1]) + tuple(eye[2:]); lid = dict(zip(('e1', 'e2', 'e3', 'e4', 'e5', 'e6'), LIDS[L['lids']])) if L else {}
    for n, (x, y, z) in BASE.items():
        if n in lid: x, y = .365 + lid[n][0] * .39, .117 + lid[n][1] * .105
        if n in ('m4', 'm5', 'n2', 'n3', 'n4', 'm3'):
            w = .5 if n == 'm3' else 1; y -= nose[0] * w; x *= nose[1]; z += nose[2] * dict(m4=1, m3=.55, n2=.35, n4=.6, m5=.3, n3=.05).get(n, 0); y += nose[3] * (n == 'm4') + nose[3] * .5 * (n in ('n4', 'n2'))
        if n == 'n1': x *= .5 + nose[1] * .5
        if n in ('b1', 'b2', 'b3', 'm1'): y += brow[0] + brow[2] * dict(b1=-1, m1=-.7, b2=.1, b3=.9)[n]; z += brow[1]
        if n[0] == 'e': y = .117 + (y - .117) * eye[1] + (x - .365) * eye[2] + eye[3]; x = .365 + (x - .365) * eye[0] + eye[4]
        if n in ('c1', 'c2', 'c3', 'j0', 'j1', 'g1', 'l1'): w = dict(c1=.4, c2=1, c3=.7, j0=1, j1=.9, g1=.7, l1=.4)[n]; x += cheek * w * .8; z += cheek * w * .6
        if n in ('j1', 'j2', 'j3', 'j0', 'g1'): x *= 1 + (jaw - 1) * dict(j1=.7, j2=1, j3=1, j0=.3, g1=.6)[n]
        if n in ('m10', 'm11', 'h1', 'h2', 'm9', 'j3', 'j2'): w = dict(m9=.4, j3=.6, j2=.2).get(n, 1); y -= chin * w; z += chinout * w
        if n in ('h1', 'h2'): x *= chinw
        if n in ('m6', 'u1'): y += (lip[0] - 1) * .05; z += (lip[0] - 1) * .05
        if n in ('m8', 'w1'): y -= (lip[0] - 1) * .07; z += (lip[0] - 1) * .06
        if n in ('mc', 'u1', 'u2', 'k2', 'w1'): x *= lip[1]
        if n == 'mc': y += lip[2]
        if n == 'l1': y += lip[2] * .6; x += abs(lip[2]) * .5
        P[n] = (x * face, .1 + (y - .1) * long, z)
    lim = P['m6'][1] + .07
    for n, o in dict(m5=0, n3=.02, n4=.02, n2=.07, m4=.05).items(): P[n] = (P[n][0], max(P[n][1], lim + o), P[n][2])
    if P['l1'][0] < P['n3'][0] + .09: P['l1'] = (P['n3'][0] + .09, P['l1'][1] - .02, P['l1'][2] - .04)
    if shape: P = {n: warp(shape, p) for n, p in P.items()}; P['c3'], P['t1'] = (P['c3'][0], P['c3'][1], .42), (P['t1'][0], P['t1'][1], .42)
    P.update(over); return P
class Bust:
    def __init__(b, id, **view): CUR[0] = id; b.id, b.L, b.uv, b.P, b.view = id, [], {}, {}, dict(dict(aim=[.06, -.12, .2], fov=28, pivot=[0, -.9, -.1], cam=[2.75, -.02, 5.15]), **view); b.view.update({'look': list(LOOK[id]['gaze'])} if 'gaze' in LOOK.get(id, {}) else {}); b.shot()
    def shot(b):
        if b.id in SHOT: t, up, d, h, aim = SHOT[b.id]; t = math.radians(t); c = [d * math.sin(t), up, d * math.cos(t)]; b.view.update(cam=c, aim=list(aim), fov=round(2 * math.degrees(math.atan(h / math.dist(c, aim))), 1))
    def lay(b, name, pos, uv, idx, tex=None, part='head', open=None, blink=None, **k):
        d = dict(name=name, pos=[round(c, 4) for p in pos for c in p], uv=[round(c, 4) for p in uv for c in p], idx=[i for t in idx for i in t], part=part, tex=tex or name, **k)
        for n, m in (('open', open), ('blink', blink)):
            if m: d[n] = [round(c, 4) for p in pos for c in sub(m(p) if n == 'open' else m(p), p)] if callable(m) else [round(c, 4) for q in m for c in q]
        b.L.append(d); return d
    def skin(b, P, ring=RING, lines=LINES, mid=MIDL, holes=(EYE, LIPS), proj=None, box=(1.7, -1.3, .95), op=OPEN, amp=(.20, .07), rest=0, blink=dict(e2='e6', e3='e5'), tex='face', eyes=1, iris=1, eyek=None):
        """half a face -> whole skin with openings; every edge named in `lines` is kept"""
        def opened(k, p, t=1): a = op.get(k, 0) * t; return (p[0] * (1 - .05 * a), p[1] - amp[0] * a, p[2] - amp[1] * a)
        if rest: P = {k: opened(k, p, rest) for k, p in P.items()}
        P = dict(P); b.P = dict(P); MID = [k for k in P if P[k][0] == 0]
        for k in list(P):
            if k not in MID: P[k + "'"] = flip(P[k])
        if getattr(b, 'skew', 0): P = {k: add(p, b.skew(k, p)) if k[0] != 'e' else p for k, p in P.items()}; b.P = dict(P)
        proj_ = proj; o = lambda k: k if k in MID else k + "'"; proj = proj or (lambda p: (math.atan2(p[0], p[2] + .1), p[1])); names = list(P); ix = {k: i for i, k in enumerate(names)}; flat = [Vector(proj(P[k])) for k in names]
        ln_ = [l.split() for l in lines]; ln_ += [[o(k) for k in l] for l in ln_] + [l.split() for l in mid]
        def inside(p, poly):
            r = False; j = len(poly) - 1
            for i in range(len(poly)):
                a, c = flat[ix[poly[i]]], flat[ix[poly[j]]]
                if (a.y > p[1]) != (c.y > p[1]) and p[0] < (c.x - a.x) * (p[1] - a.y) / (c.y - a.y) + a.x: r = not r
                j = i
            return r
        def whole(s):
            s = s.split(); m = [k for k in s if k in MID]
            if not m: return [s, [o(k) for k in s]]
            i = s.index(m[0]); return [s + [o(k) for k in reversed(s) if k not in MID]]
        if not proj_: box = (box[0], min(box[1], min(p[1] for p in P.values()) - .04), box[2])
        out = whole(ring)[0]; H = [h for s in holes for h in whole(s)]
        V, _, F, ov, _, _ = delaunay_2d_cdt(flat, [(ix[a], ix[c]) for l in ln_ for a, c in zip(l, l[1:])], [], 0, 1e-6)
        bad = [min(names, key=lambda k: (flat[ix[k]] - V[i]).length) for i in range(len(V)) if not ov[i]]
        if bad: print(b.id, 'CROSSING near', bad)
        T = []
        for f in F:
            if not all(ov[i] for i in f): continue
            c = [sum(V[i][k] for i in f) / 3 for k in (0, 1)]
            if inside(c, out) and not any(inside(c, h) for h in H): t = [ov[i][0] for i in f]; p, q, r = (flat[i] for i in t); s = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); T.append(t if s > 0 else t[::-1])
        AR, Y0, Y1 = box; fuv = lambda p: (lambda q: ((q[0] + AR) / (2 * AR), (q[1] - Y0) / (Y1 - Y0)))(proj(p))
        def bl(k, p):
            t = blink.get(k); s = -1 if p[0] < 0 else 1; return (s * abs(P[t][0]), P[t][1] - .006, P[t][2] + .025) if t else p
        base = lambda k: k.rstrip("'"); b.uv.update({k: fuv(P[k]) for k in names})
        b.lay('face', [P[k] for k in names], [fuv(P[k]) for k in names], T, tex=tex, blink=[sub(bl(base(k), P[k]), P[k]) for k in names], open=[sub(opened(base(k), P[k]), P[k]) for k in names], weld=1)
        if eyes: b.eyes(iris, eyek)
        return P
    def eyes(b, iris=1, col=None):
        L = LOOK.get(b.id, {}); iris = L.get('iris', iris); col = list(L['tone']) if 'tone' in L else col
        P = b.P; m = lambda *k: mul(tuple(map(sum, zip(*[P[i] for i in k]))), 1 / len(k)); c = m('e1', 'e4'); w = P['e4'][0] - P['e1'][0]; u, d = m('e2', 'e3'), m('e5', 'e6'); mid = m('e2', 'e3', 'e5', 'e6')
        h = unit((P['e4'][0] - P['e1'][0], 0, P['e4'][2] - P['e1'][2])); N = unit((-h[2], 0, h[0])); N = N if N[2] > 0 or N[0] > 0 else mul(N, -1); D = lambda p, a, v, n: add(add(p, mul(h, a)), add((0, v, 0), mul(N, -n))); q = [D(P['e1'], -.05, 0, .05), D(u, 0, .06, .065), D(P['e4'], .05, 0, .05), D(d, 0, -.05, .05), D((mid[0], c[1], mid[2]), 0, 0, .018)]; dot = lambda p: (p[0] - c[0]) * h[0] + (p[2] - c[2]) * h[2]
        for s in (1, -1): p = [(x * s, y, z) for x, y, z in q]; t = [(0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0)]; b.lay('eye' + 'LR'[s < 0], p, [(s * dot(o) / (.5 * iris) + .5, (o[1] - (u[1] + d[1]) / 2) / (.5 * iris) + .5) for o in q], t if s > 0 else [k[::-1] for k in t], tex='eye', col=col or ([.95, .55, .95, 1, 1] if getattr(b, 'glow', 0) else [.50, .05, .42, .80, .74]), eye=s)
    def mouth(b, dz=0, tex='mouth', w=None):
        P = b.P; t, c, k = P['m7'], P['mc'], P['m9']; x = w or c[0] + .10; z = c[2] - .13 + dz; q = [(-x, t[1] + .06, z), (x, t[1] + .06, z), (x * .55, k[1] - .12, z - .06), (-x * .55, k[1] - .12, z - .06)]; b.lay('mouth', q, [(0, 1), (1, 1), (1, 0), (0, 0)], [(0, 2, 1), (0, 3, 2)], tex=tex)
    def grid(b, name, rows, uv=None, close=0, out=1, axis=None, **k):
        """rows of points -> a sheet; v runs from 1 (first row) to 0 (last row)"""
        pos, uvs, idx = [], [], []; st = []
        for r, R in enumerate(rows):
            st.append(len(pos)); n = len(R)
            for i, p in enumerate(R): pos.append(p); uvs.append(uv[r][i] if uv else (i / max(1, n - 1) if n > 1 else .5, 1 - r / (len(rows) - 1)))
        for r in range(len(rows) - 1):
            a, c, n, m = st[r], st[r + 1], len(rows[r]), len(rows[r + 1])
            for i in range(max(n, m) - 1):
                A, B = (a + i, a + i + 1) if n > 1 else (a, a); C, D = (c + i, c + i + 1) if m > 1 else (c, c)
                if n > 1: idx.append((A, C, B))
                if m > 1: idx.append((B, C, D))
        if axis:
            s = 0
            for t in idx: p = [pos[i] for i in t]; n = cross(sub(p[1], p[0]), sub(p[2], p[0])); s += sum(u * v for u, v in zip(n, sub(mul(add(add(p[0], p[1]), p[2]), 1 / 3), axis(p[0]))))
            if s < 0: idx = [t[::-1] for t in idx]
            k['closed'] = 1
            return b.lay(name, pos, uvs, idx, **k)
        return b.lay(name, pos, uvs, idx if out > 0 else [t[::-1] for t in idx], **k)
    def ring(b, name, rings, N=12, tilt=0, arc=(-1, 1), **k):
        """turned on a lathe: rx, rz, y, v, z-offset; y may depend on the angle"""
        R, U = [], []
        for rx, rz, y, v, dz in rings:
            A = [math.pi * (arc[0] + (arc[1] - arc[0]) * i / N) for i in range(N + 1)]
            if rx < .001: R.append([(0, y if not callable(y) else y(0), dz)]); U.append([(.5, v)]); continue
            q = [(rx * math.sin(a), y(a) if callable(y) else y, rz * math.cos(a) + dz) for a in A]; R.append([(x, y_ - z * tilt, z) for x, y_, z in q]); U.append([(i / N, v) for i in range(N + 1)])
        k.setdefault('axis', lambda p: (0, p[1], dz)); return b.grid(name, R, U, **k)
    def tube(b, name, C, rad, n=5, flat=1, up=(0, 0, 1), both=0, tip=1, **k):
        for s in ((1, -1) if both else (1,)):
            Q = [(x * s, y, z) for x, y, z in C]; R, U = [], []
            for i, p in enumerate(Q):
                t = unit(sub(Q[min(i + 1, len(Q) - 1)], Q[max(i - 1, 0)])); a = unit(cross(t, up)); c = unit(cross(t, a)); r = rad[i]; v = 1 - i / (len(Q) - 1)
                if r < .001: R.append([p]); U.append([(.5, v)]); continue
                R.append([add(p, add(mul(a, r * math.cos(w)), mul(c, r * flat * math.sin(w)))) for w in [2 * math.pi * j / n for j in range(n + 1)]]); U.append([(j / n, v) for j in range(n + 1)])
            b.grid(name + 'LR'[s < 0], R, U, axis=lambda p, Q=Q: min(Q, key=lambda q: ln(sub(p, q))), tex=k.get('tex', name), **{q: w for q, w in k.items() if q != 'tex'})
    def lock(b, name, C, W, bulge=.35, both=0, axis=(0, 0), tex='hair', **k):
        """a strand of hair: a ribbon with a raised middle that lies on the head"""
        for s in ((1, -1) if both else (1,)):
            Q = [(x * s, y, z) for x, y, z in C]; R, U = [], []
            for i, p in enumerate(Q):
                t = unit(sub(Q[min(i + 1, len(Q) - 1)], Q[max(i - 1, 0)])); o = (p[0] - axis[0], 0, p[2] - axis[1]); a = unit(cross(t, o)); n = unit(cross(a, t)); v = 1 - i / (len(Q) - 1)
                if n[0] * o[0] + n[2] * o[2] < 0: n = mul(n, -1)
                w = W[i]
                if w < .001: R.append([p]); U.append([(.5, v)])
                else: R.append([add(p, mul(a, -w)), add(p, mul(n, w * bulge * 2)), add(p, mul(a, w))]); U.append([(0, v), (.5, v), (1, v)])
            b.grid(name + 'LR'[s < 0], R, U, tex=tex, **k)
    def back(b, tex='skin', dome=0, up=1.34, wide=1.0, shape=None, crown=None):
        """sides of the head behind the face, and a bald crown if wanted"""
        P = b.P; S = 'f2 t1 c3 j1 j2 j3 h2 m11'.split(); B = [(.90 * wide, .95, -.15), (.98 * wide, .42, -.15), (.98 * wide, .02, -.15), (.92 * wide, -.42, -.12), (.80 * wide, -.80, -.05), (.52, -1.10, .10), (.26, -1.22, .22), (0, -1.26, .26)]
        if shape: B = [warp(shape, p) for p in B]
        if dome: S, B = S[1:], [(1.0 * wide, .45, -.15)] + B[2:]
        for s in (1, -1): f = (lambda p: p) if s > 0 else flip; b.grid('side' + 'LR'[s < 0], [[f(P[k]) for k in S], [f(p) for p in B]], [[(i / 7, 1) for i in range(len(S))], [(i / 7, .55) for i in range(len(S))]], tex=tex, out=s, weld=1)
        if dome:
            r0 = [P['t1'], P['f2'], P['f1'], P['m0']]; r1 = [(1.0 * wide, .45, -.15), (.84 * wide, 1.05, .02), (.42 * wide, up * .97, .22), (0, up, .26)]; r2 = [(.95 * wide, .4, -.8), (.7 * wide, 1.0, -.8), (.36 * wide, up * .92, -.6), (0, up * .95, -.6)]
            if crown: r1, r2 = crown
            R = [[flip(p) for p in r] + r[-2::-1] for r in (r0, r1, r2)]; b.grid('dome', R, [[(i / 6, v) for i in range(7)] for v in (1, .55, 0)], tex=tex, weld=1, out=-1)
    def hairline(b, front=.80, side=.55, ear=-.3, nape=-1.3, vol=1.15, top=1.5, N=12, r=.95, tex='hair', part=0, back=1.0):
        """hair that covers the skull; the edge drops from the forehead to the nape"""
        def y(a):
            t = abs(a) / math.pi; S = [(0, front), (.17, front - .02), (.33, side), (.5, ear), (.67, nape), (1, nape)]
            for (p, u), (q, v) in zip(S, S[1:]):
                if t <= q + 1e-9: return u + (v - u) * (t - p) / (q - p)
        up = lambda a: max(y(a) + .28, .55 + .35 * math.cos(a)); b.ring('hair', [(r, r, y, .0, -.02), (r * vol, r * vol * back, up, .38, -.08), (r * .78, r * .8 * back, top - .16, .75, -.12), (0, 0, top, 1, -.12)], N=N, tex=tex, out=-1)
    def ball(b, c, r, tex='nose', name='nose', sq=(1, .9, 1), N=7, **k):
        b.ring(name, [(0, 0, c[1] + r * sq[1], 1, c[2])] + [(r * sq[0] * math.sin(t), r * sq[2] * math.sin(t), c[1] + r * sq[1] * math.cos(t), 1 - t / math.pi, c[2]) for t in (1.0, 2.0)] + [(0, 0, c[1] - r * sq[1], 0, c[2])], N=N, tex=tex, **k)
        if c[0]: l = b.L[-1]; l['pos'] = [v + (c[0] if i % 3 == 0 else 0) for i, v in enumerate(l['pos'])]
    def cowl(b, tex='cowl', k=1, top=1.02, peak=0, drop=0, deep=0, fat=1.2):
        """a hood all round the face; u runs once around the opening, v = 1 at the edge"""
        I = [(x * .985, y * .985, z - .02) for x, y, z in [b.P[n] for n in 'm11 h2 j3 j2 j1 c3 t1 f2 f1 m0'.split()]]
        O = [(x * fat + (.04 if x else 0), y * (1.16 if y < 0 else 1) + (.24 + peak * .4) * max(0, y) + .26 * max(0, 1 - abs(x) / .75) * (y > .6), z - .10 + deep) for x, y, z in I]; B = [(x * fat * 1.02, y * 1.12 + (.30 + peak) * max(0, y) + .30 * max(0, 1 - abs(x) / .75) * (y > .6), -.75 - peak * .5 * max(0, y)) for x, y, z in I]
        b.grid('cowl', [r + [flip(p) for p in r[-2::-1]] for r in (I, O, B)], tex=tex, axis=lambda p: (0, 0, -.3))
    def goggles(b, y=1.0, z=.92, x=.40, r=.33):
        for s in (1, -1): c = (x * s, y, z); A = [2 * math.pi * i / 8 for i in range(9)]; b.grid('goggle' + 'LR'[s < 0], [[add(c, (q * math.cos(a), q * .94 * math.sin(a), h - .3 * q * math.cos(a) * s)) for a in A] for q, h in ((r, -.12), (r, .14), (r * .7, .10))] + [[add(c, (0, 0, .13))]], tex='goggle')
    def neck(b, r=.46, tex='skin', y=-.98): b.ring('neck', [(r, r, y, .55, .10), (r * .96, r * .96, -1.5, .2, -.05), (r * 1.35, r * 1.25, -2.0, .1, -.1)], N=8, arc=(-.6, .6), tex=tex, part='body', out=-1)
    def chest(b, w=1, drop=0, tex='chest', neck=0):
        R1 = [(-1.5,-1.35,-.7),(-1.1,-1.35,.1),(-.6,-1.50,.62),(0,-1.55,.78),(.6,-1.50,.62),(1.1,-1.35,.1),(1.5,-1.35,-.7)]; R2 = [(-2.1,-2.0,-.4),(-1.6,-2.2,.5),(-.85,-2.4,1.1),(0,-2.45,1.28),(.85,-2.4,1.1),(1.6,-2.2,.5),(2.1,-2.0,-.4)]
        if neck: R1 = [(x * .52, y - .18, z * .62 - .05) for x, y, z in R1]
        b.grid('chest', [[(x * w, y - drop, z) for x, y, z in R1], [(x * w, y - drop, z) for x, y, z in R2]], tex=tex, part='body')
    def pads(b, tex='pads', at=(1.72, -1.75, .15), k=1, both=1):
        for s in ((1, -1) if both == 1 else (-1,)):
            c = (at[0] * s, at[1], at[2]); R = [[(c[0], c[1] + .5 * k, c[2])]] + [[(c[0] + q * k * math.sin(a), c[1] + h * k, c[2] + q * k * 1.05 * math.cos(a)) for a in [-math.pi * .62 + math.pi * 1.24 * i / 6 for i in range(7)]] for q, h in ((.52, .32), (.80, -.12))]; b.grid('pad' + 'LR'[s < 0], R, tex=tex, part='body')
    def ear(b, tip=(1.75, .55, -.35), root=(.86, .10, .12), h=.26, tex='ear', deep=.10, sides=(1, -1)):
        """a pointed ear: hollow in front, closed behind"""
        for s in sides:
            r = root; q = [add(r, (0, h, 0)), add(r, (.06, 0, -deep)), add(r, (-.02, -h, .02)), add(mix(r, tip, .55), (0, h * .75, 0)), add(mix(r, tip, .5), (0, -h * .30, 0)), tip, add(r, (.05, 0, -.28))]; p = [(x * s, y, z) for x, y, z in q]
            t = [(0, 1, 3), (1, 4, 3), (1, 2, 4), (3, 4, 5), (0, 3, 6), (3, 5, 6), (5, 4, 6), (4, 2, 6)]; b.lay('ear' + 'LR'[s < 0], p, [(0, 1), (.05, .5), (0, 0), (.55, .86), (.5, .22), (1, .6), (.0, .5)], t if s > 0 else [k[::-1] for k in t], tex=tex)
    def cards(b, name, L, tex, part='body'):
        """flat pieces with a fold: root, tip, half width, which way the middle rises"""
        pos, uv, idx = [], [], []
        for r, t, w, n in L:
            o = len(pos); d = unit(sub(t, r)); a = unit(cross(d, n)); m = mix(r, t, .45)
            if name in ('flames', 'crest', 'quills', 'crown', 'plume', 'ears'):
                q = w * (.8 if name != 'quills' else .45); m = mix(r, t, .38); pos += [add(r, mul(a, q)), add(r, mul(a, -q)), add(m, mul(a, w)), add(m, mul(unit(n), w * .45)), add(m, mul(a, -w)), t]; uv += [(.1, 1), (.9, 1), (0, .6), (.5, .6), (1, .6), (.5, 0)]; idx += [(o, o + 2, o + 3), (o, o + 3, o + 1), (o + 1, o + 3, o + 4), (o + 2, o + 5, o + 3), (o + 3, o + 5, o + 4)]; continue
            pos += [r, add(m, mul(a, w)), add(m, mul(unit(n), w * .45)), add(m, mul(a, -w)), t]; uv += [(.5, 1), (0, .55), (.5, .55), (1, .55), (.5, 0)]; idx += [(o, o + 1, o + 2), (o, o + 2, o + 3), (o + 1, o + 4, o + 2), (o + 2, o + 4, o + 3)]
        b.lay(name, pos, uv, idx, tex=tex, part=part)
    def fit(b):
        """widens and shortens the finished head about the neck; the iris stays round"""
        if b.id not in FIT: return
        X, Y = FIT[b.id]; y0 = b.view['pivot'][1]
        for l in b.L:
            for k in ('pos', 'open', 'blink'):
                if k in l: l[k] = [round(v * (X if i % 3 == 0 else 1) if i % 3 != 1 else (y0 + (v - y0) * Y if k == 'pos' else v * Y), 4) for i, v in enumerate(l[k])]
            if l.get('eye'): l['uv'] = [round(.5 + (v - .5) * (Y if i % 2 else X), 4) for i, v in enumerate(l['uv'])]
        a = b.view['aim']; a[1] = y0 + (a[1] - y0) * Y; b.view['fov'] = round(b.view['fov'] * (1 + Y) / 2, 1)
    def save(b):
        b.fit()
        N = {}; key = lambda p: tuple(round(c, 3) for c in p)
        for l in b.L:
            p = [tuple(l['pos'][i:i + 3]) for i in range(0, len(l['pos']), 3)]; l['_p'] = p; g = 'w' if l.get('weld') else l['name']
            for i in range(0, len(l['idx']), 3):
                a, c, d = (p[j] for j in l['idx'][i:i + 3]); n = cross(sub(c, a), sub(d, a))
                for q in (a, c, d): N[(g, key(q))] = add(N.get((g, key(q)), (0, 0, 0)), n)
        cam = b.view['cam']; pv = b.view['pivot']
        for l in b.L:
            if not l.pop('closed', 0): continue
            keep = []
            for i in range(0, len(l['idx']), 3):
                t = l['idx'][i:i + 3]; p = [l['_p'][j] for j in t]; n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))); c = mul(add(add(p[0], p[1]), p[2]), 1 / 3); ok = 0
                for w in ((-.6, -.3, 0, .3, .6) if l['part'] == 'head' else (0,)):
                    r = lambda v: (v[0] * math.cos(w) + v[2] * math.sin(w), v[1], -v[0] * math.sin(w) + v[2] * math.cos(w)); q = add(r(sub(c, pv)), pv); d = unit(sub(cam, q)); ok = ok or sum(u * v for u, v in zip(r(n), d)) > -.04
                if ok: keep += t
            l['idx'] = keep
        for l in b.L: g = 'w' if l.pop('weld', 0) else l['name']; l['nor'] = [round(c, 3) for q in l.pop('_p') for c in unit(N.get((g, key(q)), (0, 0, 1)))]
        if getattr(b, 'facet', 0):
            for l in b.L:
                if l.get('eye') or l['name'] in b.facet: continue
                X = l['idx']; P3 = [l['pos'][i * 3:i * 3 + 3] for i in X]
                for q, w in (('pos', 3), ('uv', 2), ('open', 3), ('blink', 3)):
                    if q in l: l[q] = [v for i in X for v in l[q][i * w:i * w + w]]
                l['nor'] = [round(v, 3) for i in range(0, len(X), 3) for v in list(unit(cross(sub(P3[i + 1], P3[i]), sub(P3[i + 2], P3[i])))) * 3]; l['idx'] = list(range(len(X)))
        t = sum(len(l['idx']) // 3 for l in b.L); print(b.id, t, 'triangles', {l['name']: len(l['idx']) // 3 for l in b.L}); json.dump(dict(id=b.id, tris=t, view=b.view, layers=b.L, uv=b.uv), open('out/' + b.id + '.json', 'w'))
