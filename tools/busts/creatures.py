"""Heads that are not people: no human face plan anywhere in this file."""
from units import *
S, Co, PI = math.sin, math.cos, math.pi
def movable(l, f): p = [tuple(l['pos'][i:i + 3]) for i in range(0, len(l['pos']), 3)]; l['open'] = [round(c, 4) for q in p for c in sub(f(q), q)]
def lathe(b, name, rows, N=14, tex='hide', f=None, **k):
    """rows = (width, depth, y, v, z); f(angle, y) = (swell, up, forward); the front is u = .5"""
    A = [-PI + 2 * PI * i / N for i in range(N + 1)]; R, V = [], []
    for rx, rz, y, v, dz in rows:
        if rx < .001: R.append([(0, y, dz)]); V.append([(.5, v)]); continue
        q = []
        for a in A: s, u, z = f(a, y) if f else (1, 0, 0); q.append((rx * s * S(a), y + u, rz * s * Co(a) + dz + z))
        q[-1] = q[0]; R.append(q); V.append([(.5 + a / (2 * PI), v) for a in A])
    return b.grid(name, R, V, axis=lambda p: (0, p[1], rows[len(rows) // 2][4]), tex=tex, **k)
def orb(b, c, r, s, yaw=.25, pitch=0, k=1.0, bulge=.55, tone=(1, .95, .7), high=1, slant=0, name='eye'):
    """an eyeball that shuts by itself"""
    n = (S(yaw) * s * Co(pitch), S(pitch), Co(yaw) * Co(pitch)); h = unit((n[2], 0, -n[0])); u = cross(n, h); P, U, C = [add(c, mul(n, r * bulge))], [(.5, .5)], [tone[0]]
    for q, d, t in ((.62, .36, tone[1]), (1, 0, tone[2])):
        for i in range(8): a = 2 * PI * i / 8; x, y = q * Co(a), q * S(a); y = y * high + x * s * slant; P.append(add(c, add(mul(n, r * bulge * d * 1.6), add(mul(h, x * r), mul(u, y * r))))); U.append((.5 + .5 * k * x, .5 + .5 * k * y)); C.append(t)
    T = [(0, 1 + i, 1 + (i + 1) % 8) for i in range(8)] + [t for i in range(8) for t in ((1 + i, 9 + i, 9 + (i + 1) % 8), (1 + i, 9 + (i + 1) % 8, 1 + (i + 1) % 8))]
    b.lay(name + 'LR'[s < 0], P, U, T, tex='eye', eye=s, col=C, blink=[(0, (c[1] - r * .45 - y) * .97, 0) for x, y, z in P])
def lid(b, c, r, s, yaw=.25, low=.15, tilt=0, k=1.16, tex='lid', deep=.75):
    """a heavy eyelid: low = how far down it hangs, tilt = angry (+) or sad (-)"""
    n = (S(yaw) * s, 0, Co(yaw)); h = (n[2], 0, -n[0]); X = (-1, -.5, 0, .5, 1); row = lambda q, z, e: [add(c, add(mul(h, x * r * k), add((0, r * (q(x) + tilt * x * s), 0), mul(n, r * (z * (1 - .75 * x * x) + e))))) for x in X]
    b.grid('lid' + 'LR'[s < 0], [row(lambda x: k * math.sqrt(max(0, 1 - x * x)) * .98 + .05, .25, -.1), row(lambda x: (low + k) * .55 * (1 - .35 * x * x), deep, .06), row(lambda x: low, deep, .12)], tex=tex, axis=lambda p: sub(c, mul(n, r)))
def disc(b, name, c, rx, ry, tex, up=0, n=10, z=0, f=None, opened=1.6, bend=.35):
    """a hole in the head, unlit; it widens when the creature speaks"""
    A = [2 * PI * i / n for i in range(n)]; g = f or (lambda a: 1); P = [(c[0], c[1], c[2] + z)] + [(c[0] + rx * g(a) * Co(a), c[1] + ry * g(a) * S(a) + up * Co(a) ** 2, c[2] - bend * (rx * Co(a)) ** 2) for a in A]
    l = b.lay(name, P, [(.5, .5)] + [(.5 + .5 * Co(a), .5 + .5 * S(a)) for a in A], [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], tex=tex); top = c[1] + ry * .8; movable(l, lambda p: (p[0], p[1] - max(0, top - p[1]) * (opened - 1) , p[2])); return l
def clam(b, w, d, up, low, gap, rim=0, sag=0, N=14, z=-.1, swing=.24, teeth=0, tl=.2, tw=.07, tooth='bone', bulge=lambda a, t: 1, maw='maw', edge=.06):
    """a head that is nearly all mouth: two lobes on a hinge at the back"""
    A = [-PI + 2 * PI * i / N for i in range(N + 1)]; lift = lambda zz: max(0, (zz + d) / (2 * d)); op = lambda p: (p[0], p[1] - swing * lift(p[2] - z), p[2] - .05 * lift(p[2] - z)); yr = lambda a, s: rim + s * gap * .5 * lift(d * Co(a)) - sag * (S(a) ** 2) * (Co(a) > -.2)
    def lobe(s, h, T):
        R, U = [], []
        for t in T:
            r = Co(t * PI / 2) if t < 1 else 0
            if t >= 1: R.append([(0, rim + s * h + s * gap * .25, z)]); U.append([(.5, 1 if s > 0 else 0)]); continue
            q = [(w * r * bulge(a, s * t) * S(a), yr(a, s) * (1 - t * .5) + rim * t * .5 + s * h * S(t * PI / 2), d * r * bulge(a, s * t) * Co(a) + z) for a in A]; q[-1] = q[0]; R.append(q); U.append([(.5 + a / (2 * PI), t if s > 0 else 1 - t) for a in A])
        return R, U
    R, U = lobe(1, up, (0, .16, .42, .72, 1)); b.grid('upper', R, U, axis=lambda p: (0, rim + .1, z), tex='upper'); rimu = R[0]
    R, U = lobe(-1, low, (0, .22, .6, 1)); l = b.grid('lower', R, U, axis=lambda p: (0, rim - .05, z), tex='lower'); movable(l, op); riml = R[0]
    for n, q, s in (('mouthu', rimu, 1), ('mouthl', riml, -1)):
        F = range(len(q) - 1); P = [(0, rim + s * (gap * .5 + .10), z + d * .15)] + [(x * .97, y - s * .01, zz * .97) for x, y, zz in q[:-1]]; l = b.lay(n, P, [(.5, .5)] + [(.5 + .5 * S(a), .5 + .5 * Co(a)) for a in A[:-1]], [(0, 1 + i, 1 + (i + 1) % N) for i in F], tex=maw)
        if s < 0: movable(l, op)
    for s in ((1, -1) if teeth else ()):
        L = []
        for i in range(teeth): a = PI * .46 * (2 * (i + (.5 if s < 0 else 0)) / (teeth - 1) - 1); y = yr(a, s); e = (w * S(a) * 1.0, y, d * Co(a) + z); k = 1 if i % 2 else .7; L.append((add(e, (0, s * .03, 0)), (e[0] * 1.03, y - s * tl * k, e[2] + .05), tw, (S(a), 0, Co(a))))
        b.cards('teeth' + 'ul'[s < 0], L, tooth, part='head')
        if s < 0: movable(b.L[-1], op)
def spitter():
    """a flytrap: two lobes, a throat full of sap, eyes on stalks"""
    b = Bust('spitter'); clam(b, 1.35, 1.35, .95, .72, .95, rim=.05, teeth=13, tl=.42, tw=.075, tooth='spine', bulge=lambda a, t: 1 + .05 * Co(a * 6) * (1 - abs(t)), swing=.42)
    for s in (1, -1): c = (s * .54, .84, .90); orb(b, c, .27, s, .34, k=.95, high=.9); lid(b, c, .27, s, .34, low=.22, tilt=.45, tex='upper')
    b.cards('crest', [((x * .7, 1.02 - abs(x) * .2, -.05), (x * 1.5 + .1, 1.95 - abs(x) * .6, -.5), .26, (0, 0, 1)) for x in (-1.1, -.55, 0, .55, 1.1)], 'crest', part='head')
    b.tube('stalkn', [(0, -.55, -.2), (.0, -1.3, -.15), (-.1, -2.3, -.1)], [.52, .44, .55], n=8, tex='stem', part='body'); b.cards('collar', [((S(a) * .4, -1.25, Co(a) * .4 - .1), (S(a) * 1.95, -1.10 - .25 * (i % 2), Co(a) * 1.6 - .1), .38, (S(a) * -.3, 1, .3)) for i, a in enumerate([-1.9 + .54 * i for i in range(8)])], 'crest'); b.save()
def thornling():
    """a burr with a grin: all thorns, one wide crack for a mouth"""
    b = Bust('thornling'); clam(b, 1.16, 1.08, 1.05, .72, .22, rim=-.22, sag=-.26, teeth=9, tl=.17, tw=.06, swing=.34); 
    for s in (1, -1): orb(b, (s * .40, .22, .86), .27, s, .30, k=.95, high=.95); lid(b, (s * .40, .22, .86), .27, s, .30, low=.42, tilt=.40, tex='upper', deep=.55)
    T = []
    for h, n, o in ((.30, 10, 0), (.66, 8, .5), (.94, 5, 0), (-.62, 7, .5)):
        for i in range(n):
            a = 2 * PI * (i + o) / n
            if abs(math.atan2(S(a), Co(a))) < .75 and h == .30: continue
            r = math.sqrt(max(.05, 1 - (max(0, h) / 1.05) ** 2)) * (.86 if h < 0 else 1); d = (S(a), Co(a)); q = (1.12 * r * d[0], h, 1.04 * r * d[1] - .1); T.append((q, (q[0] + d[0] * .52, h * 1.45 + .12, q[2] + d[1] * .40), .10, (0, 1, .2)))
    b.cards('thorns', T, 'thorn', part='head'); b.ear(tip=(2.45, .95, -.35), root=(1.02, .30, -.05), h=.34, deep=.14); b.cards('sprout', [((0, 1.0, 0), (.42, 1.85, .1), .20, (0, .5, 1)), ((0, 1.0, 0), (-.45, 1.70, .1), .20, (0, .5, 1))], 'leaf', part='head'); leaves(b, 7, R=.62, y=-1.05, l=.95, w=.32); b.save()
def rot():
    """something between a catfish and a bog: no neck, no nose, a sorrowful mile of mouth"""
    b = Bust('rot'); clam(b, 1.42, 1.18, 1.10, .85, .12, rim=-.42, sag=.26, swing=.26, bulge=lambda a, t: 1 + (.10 if t < 0 else .0) + .05 * Co(a * 3))
    for s in (1, -1): c = (s * .74, .22, .78); orb(b, c, .23, s, .62, k=.95); lid(b, c, .23, s, .62, low=.10, tilt=-.35, tex='upper', deep=.8)
    for s in (1, -1): b.tube('barb' + 'ab'[s > 0], [(s * .62, -.36, .92), (s * 1.05, -.62, 1.20), (s * 1.18, -1.15, 1.22), (s * 1.02, -1.65, 1.35)], [.10, .08, .055, 0], n=4, tex='barb'); b.tube('barc' + 'ab'[s > 0], [(s * .24, -.30, 1.06), (s * .34, -.70, 1.36), (s * .30, -1.25, 1.36)], [.08, .06, 0], n=4, tex='barb')
    b.ring('moss', [(0, 0, 1.02, 1, -.1), (.80, .72, .90, .7, -.12), (1.14, 1.0, lambda a: .56 + .12 * Co(a * 5), .0, -.14)], N=11, tex='moss')
    for i, (x, y, z, r, h) in enumerate(((-.42, .80, .28, .42, .46), (.42, .88, .10, .56, .72), (.98, .62, -.05, .32, .34))): b.ring('cap%d' % i, [(0, 0, y + h + r * .62, 1, z), (r * .72, r * .72, y + h + r * .40, .55, z), (r, r, y + h, .12, z), (r * .3, r * .3, y + h - .04, 0, z)], N=7, tex='cap'); l = b.L[-1]; l['pos'] = [v + (x if k % 3 == 0 else 0) for k, v in enumerate(l['pos'])]; b.ring('stem%d' % i, [(r * .26, r * .26, y + h, 1, z), (r * .30, r * .30, y - .2, 0, z)], N=5, tex='stem'); l = b.L[-1]; l['pos'] = [v + (x if k % 3 == 0 else 0) for k, v in enumerate(l['pos'])]
    b.cards('mossb', [((s * (1.0 + .14 * i), .42 - .1 * i, .45 - .4 * i), (s * (1.35 + .1 * i), -.75, .50 - .4 * i), .24, (s, 0, .4)) for s in (1, -1) for i in range(3)], 'mossy', part='head'); b.chest(1.35, -.1); fur(b, 1.4, -.05, 7, 'mossy'); b.save()
def moth():
    """an insect: two great eyes, a curled tongue, fur"""
    b = Bust('moth'); lathe(b, 'headf', [(0, 0, .92, 1, -.05), (.46, .46, .80, .85, -.05), (.66, .70, .40, .62, .0), (.58, .84, -.02, .42, .04), (.42, .74, -.42, .20, .08), (.16, .34, -.72, .04, .22), (0, 0, -.76, 0, .22)], N=12)
    for s in (1, -1): orb(b, (s * .60, .26, .42), .56, s, .62, k=1, high=1.12, bulge=.8, tone=(1, .92, .55)); b.L[-1].pop('blink'); b.tube('palp' + 'ab'[s > 0], [(s * .20, -.34, .74), (s * .32, -.42, 1.02), (s * .22, -.72, 1.14)], [.13, .12, .05], n=5, tex='palp'); movable(b.L[-1], lambda p, s=s: (p[0] + s * .10 * (p[2] > .9), p[1], p[2]))
    C = [(0, -.46, .82), (0, -.62, 1.10)] + [(0, -.92 + .30 * (1 - i * .085) * S(1.5 - i * .75), 1.22 + .30 * (1 - i * .085) * Co(1.5 - i * .75)) for i in range(9)]; b.tube('coil', C, [.075] * 3 + [.07 - i * .004 for i in range(8)], n=4, up=(1, 0, 0)); movable(b.L[-1], lambda p: (p[0], p[1] - .30 * max(0, -.5 - p[1]), p[2] + .1 * max(0, -.5 - p[1])))
    b.cards('feeler', [((s * .20, .82, .40), (s * 1.45, 2.05, .55), .36, (0, -.3, 1)) for s in (1, -1)], 'feeler', part='head'); b.cards('tuft', [((x * .3, .80, .35), (x * .9, 1.30 - abs(x) * .2, .55), .17, (0, .2, 1)) for x in (-.8, -.3, .3, .8)], 'ruff', part='head'); fur(b, .98, .22, 12, 'ruff')
    b.cards('wings', [((s * .8, -1.2, -.7), (s * 2.7, 1.5, -1.3), 1.0, (0, 0, 1)) for s in (1, -1)] + [((s * .8, -1.3, -.6), (s * 2.9, -.5, -1.0), .7, (0, 0, 1)) for s in (1, -1)], 'wing'); b.save()
def barkling():
    """a stump: two knotholes, a snapped twig and a howling hole"""
    b = Bust('barkling'); rough = lambda a, y: (1 + .07 * Co(a * 5 + 1) + .03 * Co(a * 9), 0, 0); lathe(b, 'stump', [(1.06, 1.0, 1.02, 1, -.08), (1.0, .95, .70, .82, -.06), (.96, .92, .15, .55, -.04), (1.02, .98, -.50, .25, -.02), (1.25, 1.18, -1.05, 0, .02)], N=16, f=rough); top = lambda a: 1.02 + .16 * Co(a * 4 + 1); b.L[-1]['pos'] = [v for i in range(0, len(b.L[-1]['pos']), 3) for v in (lambda p: (p[0], top(math.atan2(p[0], p[2])) if p[1] > 1.0 else p[1], p[2]))(b.L[-1]['pos'][i:i + 3])]; b.ring('rings', [(0, 0, .90, 1, -.1), (1.0, .96, .98, 0, -.08)], N=10, axis=None)
    for s in (1, -1):
        c = (s * .43, .36, .80); r = .30 if s > 0 else .24; b.grid('knot' + 'LR'[s < 0], [[add(c, (q * r * Co(a), q * r * S(a), h - .25 * (q * r * Co(a)) * s)) for a in [2 * PI * i / 8 for i in range(9)]] for q, h in ((1.5, -.06), (1.25, .14), (.98, .06))], tex='knot', axis=lambda p, c=c: (c[0], c[1], c[2] - .5)); orb(b, add(c, (0, 0, .03)), r, s, .30, k=1.0, bulge=.35); lid(b, add(c, (0, .02, .05)), r, s, .30, low=.18, tilt=.50, tex='knot', k=1.35)
    b.tube('twig', [(.02, .12, .80), (.05, .08, 1.35), (.20, .20, 1.62)], [.15, .10, .08], n=5, tex='knot'); disc(b, 'mouth', (0, -.48, 1.01), .42, .27, 'maw', f=lambda a: 1 + .10 * Co(a * 3 + 1), opened=1.5)
    b.tube('stub', [(.95, .55, .0), (1.45, .92, .10)], [.18, .13], n=5, tex='knot'); b.tube('stem', [(-.45, .95, .1), (-.55, 1.45, .12), (-.42, 1.85, .15)], [.07, .05, .04], n=4, tex='stem'); b.cards('sprout', [((-.42, 1.81, .15), (.45, 2.20, .30), .26, (0, 1, .6)), ((-.42, 1.81, .15), (-1.25, 2.15, .15), .26, (0, 1, .6))], 'leaf', part='head'); fur(b, 1.12, .0, 9, 'mossy'); b.cards('roots', [((S(a) * 1.0, -1.1, Co(a) * .9), (S(a) * 1.9, -1.75, Co(a) * 1.6), .26, (S(a), 1, Co(a))) for a in (-1.6, -.9, -.3, .4, 1.0, 1.7)], 'knot'); b.save()
def sporecap():
    """a mushroom: a stalk with two lamps under a roof"""
    b = Bust('sporecap'); lathe(b, 'stalk', [(.72, .72, .95, 1, 0), (.74, .76, .40, .74, .02), (.84, .88, -.15, .52, .05), (1.02, 1.04, -.75, .28, .05), (1.22, 1.2, -1.5, .06, .0), (1.05, 1.0, -2.2, 0, 0)], N=12)
    for s in (1, -1): c = (s * .36, .18, .76); orb(b, c, .24, s, .40, k=1, high=.95, slant=.10); lid(b, c, .24, s, .40, low=.38, tilt=.16, tex='hide', k=1.2)
    disc(b, 'mouth', (0, -.36, .985), .26, .035, 'maw', opened=5, bend=.5); b.ring('skirt', [(.94, .98, -.92, 1, .05), (1.62, 1.62, lambda a: -1.42 + .08 * Co(a * 7), 0, .06)], N=14, tex='gills', axis=None)
    b.ring('gills', [(2.05, 2.05, .50, 0, .0), (.68, .68, .78, 1, .0)], N=14, axis=None, tilt=.05); b.ring('capp', [(0, 0, 2.15, 1, -.05), (.9, .9, 1.98, .74, -.04), (1.72, 1.72, 1.32, .36, -.02), (2.14, 2.14, .74, .10, 0), (2.04, 2.04, .48, 0, 0)], N=14, tilt=.05)
    for i, (x, y, z, r) in enumerate(((-.75, 1.62, 1.18, .26), (.45, 1.84, .98, .30), (1.35, 1.16, 1.24, .24), (-.05, 1.14, 1.84, .22), (-1.6, .98, 1.02, .22))): b.ball((x, y, z), r, tex='wart', name='wart%d' % i, sq=(1, .75, .8), N=6)
    b.save()
def clay():
    """unfinished: a lump somebody pressed three holes into"""
    b = Bust('clay'); b.facet = ['mouth', 'holea', 'holeb']; lump = lambda a, y: (1 + .06 * S(a * 3 + y * 4) + .05 * Co(a * 2 - y * 5), .07 * S(a), 0); lathe(b, 'lump', [(0, 0, 1.30, 1, -.05), (.62, .60, 1.18, .88, -.05), (1.04, .98, .72, .70, -.02), (1.10, 1.02, .15, .52, .04), (.98, 1.0, -.42, .30, .10), (.66, .72, -.88, .10, .10), (.52, .5, -1.05, 0, .0)], N=13, f=lump)
    for s in (1, -1): orb(b, (s * .40 + .03, .22 + s * .07, 1.00 - .02 * s), .24 if s > 0 else .19, s, .32, k=1, bulge=.12, high=1.1)
    disc(b, 'mouth', (.02, -.50, 1.10), .30, .055, 'maw', up=.11, opened=2.6, bend=.8); b.ball((-.20, 1.16, .30), .30, tex='hide2', name='bump', sq=(1.4, .6, 1)); b.ball((1.02, .10, .10), .24, tex='hide2', name='bump2', sq=(.7, 1.1, 1)); b.grid('brow', [[(-.80, .56, .74), (-.35, .70, 1.0), (.05, .66, 1.06), (.45, .78, 1.0), (.86, .62, .72)], [(-.86, .42, .84), (-.38, .52, 1.16), (.05, .46, 1.20), (.48, .62, 1.14), (.92, .46, .80)], [(-.80, .34, .74), (-.36, .40, 1.0), (.05, .36, 1.05), (.46, .50, .98), (.86, .38, .72)]], tex='hide2')
    b.neck(.60, tex='hide2'); blocks(b, [((1.55, -1.5, .1), (.95, .55, .85)), ((-1.7, -1.62, .1), (.78, .45, .75))], 'hide2'); b.chest(1.05, .1, tex='hide2'); b.save()
def box(b, name, c, s, tex='stone', part='head', top=.8, front=.9, lean=0, **k):
    """a hewn block: middle, half sizes; narrower on top, chamfered in front"""
    w, h, d = s; f = lambda x, y, z: (c[0] + x * w * (top if y > 0 else 1) * (front if z > 0 else 1), c[1] + y * h, c[2] + z * d + y * lean); X = [(-1, -1), (-1, .55), (-.62, 1), (.62, 1), (1, .55), (1, -1), (-1, -1)]
    R = [[f(0, 1.0, 0)]] + [[f(x * q, y, z * q) for x, z in X] for y, q in ((1, .82), (.72, 1), (-.75, 1), (-1, .85))] + [[f(0, -1, 0)]]; U = [[(.5, 1)]] + [[(i / 6, v) for i in range(7)] for v in (.94, .8, .15, .06)] + [[(.5, 0)]]; return b.grid(name, R, U, axis=lambda p: c, tex=tex, part=part, **k)
def golem():
    """masonry: a lintel for a brow, a doorstep for a jaw"""
    b = Bust('golem'); b.facet = ['mouth', 'moss']; box(b, 'core', (0, .22, .0), (.92, .72, .78), tex='dark'); box(b, 'crownb', (.03, .92, .02), (.80, .30, .80), top=.72); box(b, 'lintel', (0, .56, .34), (1.12, .24, .78), top=.9, lean=-.05); box(b, 'nosep', (0, .08, .78), (.17, .36, .22), top=.8)
    for s in (1, -1): box(b, 'cheek' + 'ab'[s > 0], (s * .74, -.06, .40), (.34, .38, .52), top=.9); orb(b, (s * .40, .24, .82), .20, s, .15, k=1, bulge=.2, high=.55, slant=.18)
    box(b, 'jaw', (0, -.62, .40), (1.06, .36, .84), top=1.0, front=.86); mv = lambda p: (p[0], p[1] - .24, p[2]); movable(b.L[-1], mv); disc(b, 'mouth', (0, -.30, .98), .62, .20, 'maw', opened=1.6, bend=.3); T = [((x, -.30, 1.10 - .2 * x * x), (.12, .13, .12)) for x in (-.46, .02, .48)]
    for i, (c, s) in enumerate(T): box(b, 'tooth%d' % i, c, s, top=.8); movable(b.L[-1], mv)
    blocks(b, [((1.85, -1.10, .0), (.95, .75, .9)), ((-1.85, -1.10, .0), (.95, .75, .9)), ((0, -1.75, .3), (1.2, .60, .95))]); blocks(b, [((.30, 1.22, .1), (.50, .16, .5))], 'moss', 'head'); b.L[-1]['name'] = 'mossy'; b.cards('mossa', [((s * 1.8, -.36, .3), (s * 2.0, -1.10, 1.05), .5, (0, .5, 1)) for s in (1, -1)], 'moss'); b.save()
def colossus():
    """a hill that looks back: two lights in a hollow under hanging moss"""
    b = Bust('colossus'); b.facet = ['mouth', 'fringe', 'leaves', 'hang']; hill = lambda a, y: (1 + .07 * Co(a * 4 + y * 3) + .05 * S(a * 7), .05 * Co(a * 5), 0)
    lathe(b, 'hill', [(0, 0, 1.75, 1, -.1), (.75, .70, 1.58, .88, -.1), (1.28, 1.18, 1.02, .70, -.05), (1.42, 1.28, .52, .56, .0)], N=15, f=hill); lathe(b, 'hill2', [(1.44, 1.10, .60, .56, -.1), (1.50, 1.05, .0, .42, -.12), (1.85, 1.6, -.95, .22, -.05), (2.45, 2.1, -2.0, 0, .0)], N=15, f=hill); disc(b, 'mouth', (0, .16, 1.17), 1.02, .62, 'cave', n=12, opened=1.0, bend=.30)
    for s in (1, -1): orb(b, (s * .40, .22, 1.22), .19, s, .2, k=1, bulge=.3, high=.8, slant=.15)
    b.cards('fringe', [((x, .98 - .16 * abs(x), 1.18 - .25 * x * x), (x * 1.05, .30 - .28 * abs(x) + .10 * (i % 2), 1.42 - .30 * x * x), .21, (0, .3, 1)) for i, x in enumerate((-1.05, -.72, -.36, .0, .36, .72, 1.05))], 'mossy', part='head'); b.cards('fangs', [((x, -.55, 1.32 - .2 * x * x), (x * .9, -.02 + .08 * (i % 2), 1.40 - .2 * x * x), .12, (0, 0, 1)) for i, x in enumerate((-.75, -.42, -.12, .2, .5, .8))], 'thorn', part='head'); movable(b.L[-1], lambda p: (p[0], p[1] - .22, p[2]))
    b.cards('hang', [((S(a) * 1.35, -.45, Co(a) * 1.2), (S(a) * 1.85, -1.55, Co(a) * 1.75), .34, (S(a), .5, Co(a))) for a in (-1.5, -1.0, -.5, 0, .5, 1.0, 1.5)], 'mossy', part='head'); b.cards('thorns', [((S(a) * 1.0, y, Co(a) * .9 - .1), (S(a) * (1.9 + .2 * (i % 2)), y + .75, Co(a) * 1.3 - .2), .17, (0, 0, 1)) for i, (a, y) in enumerate(((-1.7, .9), (-1.2, 1.25), (-.6, 1.5), (.0, 1.6), (.7, 1.5), (1.25, 1.2), (1.75, .85), (-1.9, .1), (1.9, .1)))], 'thorn', part='head')
    b.cards('leaves', [((s * .7, 1.45, .2), (s * (1.1 + .3 * i), 2.0 - .35 * i, .5), .28, (0, .4, 1)) for s in (1, -1) for i in range(2)], 'leaf', part='head'); b.save()
def guardian():
    """a wooden beast with a bonfire for a mane"""
    b = Bust('guardian'); b.glow = 1; b.facet = ['mouth', 'flames']; P = beast(ln=.62, wide=1.42, high=1.25, snub=.10, eye=(.95, .75, .34, .02), brow=(-.03, .18), head=1.10); muzzle(b, P, iris=1.2, rest=.75, amp=(.24, .06)); b.lay('mouth', [(-.40, -.62, .86), (.40, -.62, .86), (.24, -.92, 1.20), (-.24, -.92, 1.20), (0, -.66, 1.0)], [(0, 1), (1, 1), (.9, 0), (.1, 0), (.5, .9)], [(0, 3, 4), (4, 3, 2), (4, 2, 1)])
    b.tube('fang', [(.30, -.86, 1.22), (.42, -.46, 1.46), (.40, -.12, 1.42)], [.12, .10, 0], n=5, both=1, tex='bone'); b.ring('neck', [(.86, .72, .1, 1, -.10), (.98, .94, -.7, .6, -.10), (1.3, 1.2, -1.8, 0, -.05)], N=9, arc=(-.66, .66), tex='wood'); b.ring('top', [(.80, .66, .62, .6, -.10), (.46, .44, 1.06, .2, -.05), (0, 0, 1.12, 0, -.1)], N=8, tex='wood')
    b.tube('branch', [(.62, .80, .1), (1.25, 1.05, .15), (1.55, 1.65, .30), (1.40, 2.15, .4)], [.24, .19, .12, 0], n=5, both=1, tex='wood'); b.tube('twig', [(1.30, 1.15, .18), (1.95, 1.25, .3)], [.13, 0], n=4, both=1, tex='wood')
    b.cards('flames', [((S(a) * .75, .35 + Co(a) * .62, -.15), (S(a) * 1.75, .55 + Co(a) * (1.75 + .3 * (i % 2)), -.55), .36, (0, 0, 1)) for i, a in enumerate([-2.0 + .5 * k for k in range(9)])], 'flame', part='head'); fur(b, 1.15, -.1, 9, 'mossy'); blocks(b, [((1.8, -1.55, .0), (.8, .6, .8)), ((-1.8, -1.55, .0), (.8, .6, .8))], 'wood'); b.save()
def wisp():
    """a spark with a grin: no skull, just fire"""
    b = Bust('wisp'); lathe(b, 'flameb', [(0, 0, 1.75, 1, -.35), (.34, .34, 1.20, .84, -.18), (.72, .70, .62, .66, -.04), (.95, .92, .02, .48, .0), (.90, .90, -.48, .30, .0), (.55, .56, -.92, .12, -.02), (0, 0, -1.12, 0, -.05)], N=12, tex='flameb')
    for s in (1, -1): orb(b, (s * .36, .16, .82), .27, s, .32, k=1, bulge=.25, high=.50, slant=.62)
    zig = lambda a: 1 + (.16 if int(round((a) / (2 * PI) * 14)) % 2 else -.16); disc(b, 'mouth', (0, -.40, .97), .56, .13, 'maw', up=.22, n=14, f=zig, opened=2.2, bend=.60)
    b.cards('flames', [((S(a) * .62, -.05 + Co(a) * .7, -.1), (S(a) * (1.35 + .2 * (i % 2)) + .12, .15 + Co(a) * (1.55 + .35 * (i % 2)), -.35), .32, (0, 0, 1)) for i, a in enumerate([-2.6 + .52 * k for k in range(11)])], 'flame', part='head'); b.cards('flamesp', [((x, y, .2), (x + .1, y + .42, .2), .11, (0, 0, 1)) for x, y in ((-1.35, .95), (1.55, 1.05), (.95, 1.85), (-1.45, -.75))], 'flame', part='head'); b.save()
def bat():
    """a night flyer hanging in the dark: a flat face folded into itself, and ears far bigger than the head"""
    b = Bust('bat'); lathe(b, 'headf', [(0, 0, 1.00, 1, -.10), (.52, .50, .86, .86, -.10), (.84, .74, .46, .66, -.02), (.92, .80, .04, .46, .02), (.80, .74, -.38, .26, .06), (.52, .52, -.76, .08, .06), (0, 0, -.86, 0, .0)], N=12)
    for s in (1, -1):
        orb(b, (s * .50, .22, .58), .17, s, .55, k=1, bulge=.65, tone=(1, .95, .6)); lid(b, (s * .50, .22, .58), .17, s, .55, low=.42, tilt=.35, tex='hide', k=1.25); b.ball((s * .24, -.24, .76), .30, tex='lip', name='puff' + 'ab'[s > 0], sq=(1.0, .72, .85), N=6)
        R = []
        for t, w in ((0, .30), (.30, .62), (.62, .60), (.88, .30)): c = (s * (.52 + .95 * t), .52 + 1.95 * t, -.10 - .10 * t); R.append([(c[0] - s * w * .75, c[1] + w * .32, c[2] + .16), (c[0] - s * w * .1, c[1], c[2] - .16 * w / .6), (c[0] + s * w * .85, c[1] - w * .30, c[2] + .20)])
        R.append([(s * 1.50, 2.62, -.12)]); b.grid('ears' + 'ab'[s > 0], R, [[(u, 1 - t) for u in (0, .5, 1)] for t in (0, .3, .62, .88)] + [[(.5, 0)]], tex='earin')
        b.cards('tragus' + 'ab'[s > 0], [((s * .62, .62, .16), (s * .80, 1.22, .22), .10, (-s * .3, 0, 1))], 'lip', part='head')
    disc(b, 'mouth', (0, -.60, .70), .34, .17, 'maw', f=lambda a: 1 + .1 * Co(a * 2), opened=2.3, bend=.5); b.cards('nosel', [((0, -.16, 1.02), (0, .62, .86), .24, (0, 0, 1)), ((0, -.02, 1.0), (.40, -.08, .84), .12, (0, .3, 1)), ((0, -.02, 1.0), (-.40, -.08, .84), .12, (0, .3, 1))], 'noseleaf', part='head')
    b.cards('teethu', [((x, -.42, .92 - .4 * x * x), (x * .9, -.42 - h, .92 - .4 * x * x), w, (0, 0, 1)) for x, h, w in ((-.20, .40, .075), (.20, .40, .075), (-.06, .13, .04), (.06, .13, .04))], 'bone', part='head'); b.cards('teethl', [((x, -.80, .74), (x, -.56, .82), .055, (0, 0, 1)) for x in (-.13, .13)], 'bone', part='head'); movable(b.L[-1], lambda p: (p[0], p[1] - .20, p[2]))
    fur(b, .92, .22, 12, 'ruff'); b.cards('wing', [((s * .7, -1.6, -.7), (s * (1.75 + .75 * i), .75 - 1.05 * i, -1.1), .62, (0, 0, 1)) for s in (1, -1) for i in range(2)], 'wing'); b.save()
def warden():
    """the river's oldest tenant: a horned tortoise of stone, light behind the lids"""
    b = Bust('warden'); b.facet = ['mouth', 'mouthu', 'mouthl', 'mossa', 'mossb']; beak = lambda a, t: 1 + .30 * max(0, Co(a)) ** 6 * (1 - abs(t)) + .04 * Co(a * 5)
    clam(b, 1.02, 1.12, .92, .46, .10, rim=-.34, sag=-.10, swing=.26, bulge=beak, N=12)
    b.grid('hook', [[(-.62, .02, .84), (-.30, .26, 1.08), (0, .34, 1.16), (.30, .26, 1.08), (.62, .02, .84)], [(-.66, -.30, .92), (-.36, -.12, 1.30), (0, -.04, 1.50), (.36, -.12, 1.30), (.66, -.30, .92)], [(-.60, -.44, .92), (-.30, -.46, 1.30), (0, -.50, 1.60), (.30, -.46, 1.30), (.60, -.44, .92)], [(-.10, -.62, 1.38), (-.06, -.70, 1.44), (0, -.88, 1.50), (.06, -.70, 1.44), (.10, -.62, 1.38)]], tex='beak', axis=lambda p: (0, p[1], .3))
    for s in (1, -1):
        c = (s * .66, .08, .66); orb(b, c, .22, s, .75, k=1, bulge=.4, high=.85); lid(b, c, .22, s, .75, low=.18, tilt=.10, tex='upper', k=1.45, deep=.95); b.tube('horn' + 'ab'[s > 0], [(s * .55, .46, .28), (s * .98, .92, .16), (s * 1.12, 1.52, .02), (s * .92, 2.10, .12)], [.22, .18, .11, 0], n=5, tex='horn')
    b.tube('neckt', [(0, -.30, -.5), (0, -1.0, -.45), (0, -1.9, -.1)], [.72, .84, 1.15], n=9, tex='neck', part='body')
    A = [-1.75 + 3.5 * i / 7 for i in range(8)]; b.grid('shell', [[(S(a) * r * 1.1, y + .55 * Co(a) * k, Co(a) * -.2 + z) for a in A] for r, y, k, z in ((1.70, -1.25, 1.9, -.25), (2.15, -1.05, 2.6, -.75), (2.25, -1.2, 3.1, -1.5))], tex='shell', part='body', axis=lambda p: (0, -1.8, -1)); b.cards('mossa', [((x, .56 - .3 * abs(x), .30), (x * 1.5, .30 - .4 * abs(x), .86), .28, (0, 1, .3)) for x in (-.36, .05, .42)], 'mossy', part='head'); b.cards('mossb', [((S(a) * 1.8, -.80 + .9 * Co(a), -.1), (S(a) * 1.95, -1.50 + .8 * Co(a), .20), .30, (S(a), .4, 1)) for a in (-1.5, -1.05, -.6, .65, 1.1, 1.55)], 'mossy'); b.save()
