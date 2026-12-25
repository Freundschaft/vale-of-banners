"""The painting kit: layered soft shapes, dark in the hollows, bright on the edges; light from the upper left of the picture."""
import json, random, math, os
from looks import LOOK
WHO = lambda: os.path.basename(os.getcwd())
from PIL import Image, ImageDraw, ImageFilter, ImageChops
class C:
    def __init__(s, w, h, col): s.w, s.h = w * 2, h * 2; s.im = Image.new('RGB', (s.w, s.h), col)
    def lay(s, m, col, k=1.0): s.im.paste(Image.new('RGB', s.im.size, col), (0, 0), m.point(lambda v: int(v * k)))
    def mask(s, fn, blur=0):
        m = Image.new('L', s.im.size, 0); fn(ImageDraw.Draw(m)); return m.filter(ImageFilter.GaussianBlur(blur * 2)) if blur else m
    def poly(s, pts, col, k=1.0, blur=0): s.lay(s.mask(lambda d: d.polygon([(x * s.w, (1 - y) * s.h) for x, y in pts], fill=255), blur), col, k)
    def line(s, pts, col, k=1.0, blur=0, w=2): 
        q = [(x * s.w, (1 - y) * s.h) for x, y in pts]; W = [w] * len(q) if not isinstance(w, (list, tuple)) else w
        def f(d):
            for (a, b), (wa, wb) in zip(zip(q, q[1:]), zip(W, W[1:])):
                for i in range(25): t = i / 24; r = (wa + (wb - wa) * t); x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t; d.ellipse((x - r, y - r, x + r, y + r), fill=255)
        s.lay(s.mask(f, blur), col, k)
    def dot(s, x, y, rx, ry, col, k=1.0, blur=0): s.lay(s.mask(lambda d: d.ellipse(((x - rx) * s.w, (1 - y - ry) * s.h, (x + rx) * s.w, (1 - y + ry) * s.h), fill=255), blur), col, k)
    def grad(s, stops, col, axis='y', k=1.0):
        n = s.h if axis == 'y' else s.w; g = []
        for i in range(n):
            t = 1 - i / n if axis == 'y' else i / n; v = stops[0][1] if t < stops[0][0] else stops[-1][1]
            for (a, p), (b, q) in zip(stops, stops[1:]):
                if a <= t <= b: v = p + (q - p) * (t - a) / (b - a)
            g.append(int(max(0, min(1, v)) * 255))
        m = Image.new('L', (1, n) if axis == 'y' else (n, 1)); m.putdata(g); s.lay(m.resize(s.im.size), col, k)
    def brush(s, n, ln, k=.10, tilt=.3, box=(0, 0, 1, 1)):
        """short strokes that pick up the colour underneath and shift it a little"""
        o = s.im.copy(); d = ImageDraw.Draw(o); px = s.im.load()
        for _ in range(n):
            x, y = random.uniform(box[0], box[2]) * (s.w - 1), random.uniform(box[1], box[3]) * (s.h - 1); c = px[int(x), int(y)]; f = random.choice((.78, .88, 1.12, 1.24)); a = random.gauss(tilt, .5); l = ln * random.uniform(.4, 1); d.line((x, y, x + math.cos(a) * l, y + math.sin(a) * l), fill=tuple(min(255, int(v * f)) for v in c), width=random.choice((2, 3, 4)))
        s.im = Image.blend(s.im, o.filter(ImageFilter.GaussianBlur(.8)), k)
    def bold(s, k=.55, deep=.30):
        """pushes forms apart: whatever is darker than its surroundings sinks, whatever is lighter comes forward; then a gentle S-curve"""
        g = s.im.convert('L'); far = g.filter(ImageFilter.GaussianBlur(max(6, s.w // 26))); d = ImageChops.subtract(g, far, 1, 128); up = d.point(lambda v: int(max(0, v - 128) * 2 * k * 1.5)); dn = d.point(lambda v: int(min(255, max(0, 128 - v) * 2 * k * 2.2)))
        hi = s.im.point(lambda v: min(255, int(v * 1.35 + 14))); lo = s.im.point(lambda v: int(v * .42)); im = Image.composite(hi, s.im, up); im = Image.composite(lo, im, dn); s.im = Image.blend(im, im.point(lambda v: int(255 * ((v / 255) ** 2 * (3 - 2 * v / 255)))), deep)
    def save(s, n):
        if n.split('/')[-1] not in ('eye', 'mouth', 'maw', 'jaws', 'halo', 'flame', 'flameb', 'slit', 'cave', 'dark', 'goggle'): s.bold()
        s.im.resize((s.w // 2, s.h // 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 0)).save(n + '.png')

dk = lambda c, k: tuple(int(max(0, min(255, v * k))) for v in c)
def bl(a, b, t): return tuple(int(p + (q - p) * t) for p, q in zip(a, b))
MID = ('k7','m0','m1','m2','m3','m4','m5','m6','m7','m8','m9','m10','m11'); off = lambda p, dx, dy: (p[0] + dx, p[1] + dy)
SKIN = dict(base=(178, 112, 74), D=(92, 44, 28), DD=(34, 14, 10), HI=(226, 164, 112), HH=(255, 214, 164), blush=(196, 104, 70))
def skin(base, warm=(1.0, .62, .5), glow=1.45): return dict(base=base, D=tuple(int(v * .5 * (.6 + .4 * w)) for v, w in zip(base, warm)), DD=tuple(int(v * .17 * (.6 + .4 * w)) for v, w in zip(base, warm)), HI=bl(dk(base, 1.22), (255, 236, 200), .12), HH=bl(dk(base, glow), (255, 244, 214), .40), blush=base)
def Face(U, sk, **o): o.update(LOOK.get(WHO(), {}).get('paint', {})); return Face_(U, sk, **o)
class Face_:
    """everything that human-like faces share; each character passes strengths and adds marks of its own"""
    def __init__(s, U, sk, blush=.45, hollow=.55, bone=.75, socket=.8, lid=None, brow=(30, 15, 9), browk=.97, brow_w=(15, 15, 5), brow_dy=.004, liner=(4, 7, 8, 5), under=(2, 3, 3, 3), wing=0, bag=.75, fold=.85, stubble=0, lips=((112, 44, 36), (168, 84, 66)), lipk=(.92, .85), nostril=.95, bridge=.85, crease=.8, frown=.8, edge=.9, edge_col=None, nose_col=(206, 98, 70), nosek=.35, shade=.55, brim=0, strokes=.42, lcol=(12, 5, 4), ucol=None, lidc=None, mono=0, lashes=0, mouthline=(6, 4, 4), jawk=.85, ylim=None, nb=.9):
        s.U, s.sk, s.o = U, sk, {}; f = s.f = C(512, 512, sk['base']); D, DD, HI, HH = sk['D'], sk['DD'], sk['HI'], sk['HH']; f.grad([(0, 0), (.44, 0), (.60, .9), (1, 1)], bl(sk['D'], sk['base'], .25), 'x', shade)
        w = max(.6, (U['e4'][0] - U['e1'][0]) / .102)
        for t in ('', "'"):
            g = -1 if t else 1; L = 1.0 if t else .55; A = s.side(t)
            f.poly(A('c1', 'c2', 'c3', 'j1', 'j0', 'l1'), sk['blush'], blush, 14); f.poly(A('c2', 'c3', 'j1', 'j2', 'j3', 'j0'), D, hollow, 12)
            f.poly([off(p, 0, .012) for p in A('c1', 'c2')] + [off(p, 0, -.05) for p in A('c2', 'c1')], HH, bone * L, 6)
            f.poly(A('m2', 'b1', 'b2', 'b3', 'e4', 'e5', 'e6', 'e1'), lid or DD, socket, 7); f.poly(A('e1', 'e2', 'e3', 'e4', 'b3', 'b2', 'b1'), dk(lid, .7) if lid else bl(DD, D, .35), socket * .7, 5)
            if bag: f.line([off(p, 0, -.030) for p in A('e6', 'e5')], sk['base'], .7, 3, 5); f.line([off(p, 0, -.052) for p in A('e1', 'e6', 'e5', 'e4')], D, bag, 3, [2, 5, 5, 2])
            if browk: f.line([off(p, 0, brow_dy) for p in A('b1', 'b2', 'b3')], brow, browk, 1.5, list(brow_w))
            f.line([off(p, 0, .030 + brow_w[1] * .0012) for p in A('b1', 'b2', 'b3')], HI, .5 * L, 3, [5, 6, 2])
            if lidc:                                                       # an eyelid one can see, with its fold
                T = A('e1', 'e2', 'e3', 'e4'); f.poly(T + [off(T[3], g * .012, .012), off(T[2], g * .004, .040), off(T[1], -g * .004, .040), off(T[0], -g * .010, .010)], lidc, .95, 2); f.line([off(T[0], -g * .010, .012), off(T[1], -g * .004, .042), off(T[2], g * .004, .042), off(T[3], g * .014, .012)], bl(D, DD, .4), .8, 1.6, [2, 4, 4, 2])
            if mono: f.line([off(A('b1')[0], 0, brow_dy), off(U['m1'], 0, brow_dy)], brow, browk, 1.5, [brow_w[0], brow_w[0] * .7])
            f.line(A('e1', 'e2', 'e3', 'e4'), lcol, 1, .8, [v for v in liner]); f.line(A('e1', 'e6', 'e5', 'e4'), ucol or bl(DD, D, .5), .9, .9, list(under))
            if wing: p = A('e4')[0]; f.line([p, off(p, g * .030 * wing, .022 * wing)], (12, 5, 4), 1, .8, [liner[3], 1])
            f.poly(A('m2', 'n1', 'n2', 'm4', 'm3'), bl(D, sk['base'], .3) if not t else HI, .75 if not t else .35, 5); f.line(A('n1', 'n2', 'n3'), D, .7, 4, [3, 5, 6]); f.poly(A('n2', 'n3', 'm5', 'n4'), bl(D, DD, .5), nb, 3); f.dot(*off(A('n4')[0], g * .014, .0), .018, .010, dk(DD, .5), nostril, 1.5)
            f.line([off(A('n3')[0], g * .004, .02), off(A('l1')[0], g * .012, 0), off(A('mc')[0], g * .022, -.01)], bl(D, DD, .3), fold, 3, [3, 6, 3]); f.line([off(A('n3')[0], g * .030, .01), off(A('l1')[0], g * .042, 0)], HH, .5 * L * min(1, fold * 1.3), 4, 5)
            if stubble: f.poly(A('m9', 'g1', 'j3', 'h2', 'm11', 'm10', 'h1'), (84, 62, 52), .42 * stubble, 10); f.poly(A('n3', 'm5', 'm6', 'u1', 'mc', 'l1'), (92, 62, 50), .45 * stubble, 7)
            f.poly(A('m6', 'u1', 'mc', 'u2', 'm7'), lips[0], lipk[0], 1.5); f.poly(A('k7', 'k2', 'mc', 'w1', 'm8'), lips[1], lipk[1], 2)
            f.line(A('mc', 'u2', 'm7'), (24, 7, 6), 1, .8, list(mouthline)); f.line([off(p, 0, -.03 - .3 * (U['k7'][1] - U['m8'][1]) * .3) for p in A('k2', 'k7')], bl(lips[1], (255, 232, 210), .5), .75 * L, 2.5, 4)
            f.line([off(p, 0, -.004) for p in A('g1', 'm9')], bl(D, DD, .4), crease, 5, [3, 8]); f.poly(A('j2', 'j3', 'h2', 'm11') + [(.5, 0), (.5 + g * .4, 0)], edge_col or DD, jawk, 8); f.line(A('m0', 'f1', 'f2', 't1', 'c3', 'j1', 'j2', 'j3', 'h2', 'm11'), edge_col or DD, edge, 7, 12)
        f.line([off(p, -.006, 0) for p in s.at('m2', 'm3', 'm4')], HH, bridge, 3, [3, 5, 8]); f.dot(U['m4'][0], U['m4'][1] + .012, .045, .03, nose_col, nosek, 6); f.dot(U['m4'][0] - .008, U['m4'][1] + .004, .020, .014, bl(HH, (255, 255, 240), .5), .9, 3)
        f.dot(U['m10'][0] - .02, U['m10'][1] + .015, .055, .030, HI, .65, 7); f.line(s.at("u1'", 'm6', 'u1'), HI, .6, 2, 2)
        x, y = U['m1']; f.dot(x - .05, y + .13, .10, .05, HI, .45 * (1 - min(1, brim)), 10)
        if frown: f.line([(x - .022, y - .02), (x - .016, y + .03)], DD, frown, 1.5, [3, 2]); f.line([(x + .020, y - .02), (x + .016, y + .025)], DD, frown, 1.5, [3, 2])
        if brim: sh = (U['e2'][1] - .653) / .347; f.grad([(t + sh * (1 - t), v) for t, v in ((0, 0), (.625, 0), (.67, .42), (.72, .70), (.80, .93), (1, 1))], (22, 11, 10), 'y', brim)
        s.stub = stubble
    def at(s, *n): return [s.U[k] for k in n]
    def side(s, t): return lambda *n: [s.U[k + t] if k + t in s.U else s.U[k] for k in n]
    def done(s, strokes=.42):
        f = s.f
        if s.stub:
            d = ImageDraw.Draw(f.im); m = s.U['m7'][1]
            for _ in range(int(2600 * s.stub)):
                x, y = random.gauss(.5, .11), random.uniform(.02, .40)
                if (y > m + .01 and abs(x - .5) > .10) or (abs(y - m) < .025 and abs(x - .5) < .09): continue
                X, Y = x * f.w, (1 - y) * f.h; c = f.im.getpixel((int(max(0, min(f.w - 1, X))), int(Y))); d.line((X, Y, X + random.uniform(-2, 2), Y + 5), fill=dk(c, .66), width=2)
        f.brush(2600, 26, strokes, .9); f.save('tx/face')
def hairs(c, cols, n=900, bend=.03, w=(2, 5), k=1.0):
    d = ImageDraw.Draw(c.im)
    for _ in range(n):
        x, y, l = random.uniform(-.05, 1.05), random.uniform(-.1, 1), random.uniform(.2, .6); b = random.gauss(0, bend); q = [((x + b * math.sin(t * 3 + x * 9)) * c.w, (y + l * t) * c.h) for t in (0, .33, .66, 1)]; d.line(q, fill=random.choice(cols), width=random.randint(*w))
def hair(name, col, w=256, h=256, bands=((.70, .10, .75), (.32, .08, .5)), edge=.75, root=.8):
    """v = 1 is the root, 0 the tip"""
    c = C(w, h, col); hairs(c, [dk(col, k) for k in (.55, .7, .85, 1.0, 1.12, 1.25)], 420, .07, (4, 14)); c.im = c.im.filter(ImageFilter.GaussianBlur(2.6))
    for y, r, k in bands: c.poly([(0, y - r), (1, y - r), (1, y + r), (0, y + r)], bl(dk(col, 1.5), (255, 244, 214), .45), k * .6, 14)
    hairs(c, [dk(col, .4), dk(col, 1.35), bl(dk(col, 1.5), (255, 255, 230), .3)], 34, .07, (2, 4)); c.grad([(.82, 0), (1, 1)], dk(col, .18), k=root); c.grad([(0, 1), (.14, 0)], dk(col, .35), k=.7)
    c.grad([(0, 1), (.16, 0), (.80, 0), (1, 1)], dk(col, .22), 'x', edge); c.save('tx/' + name)
def scalp(name, col, side=1):
    """the lathe-shaped hair: v = 0 at the hairline, 1 at the crown; u .5 is the front"""
    c = C(512, 256, col); d = ImageDraw.Draw(c.im); hairs(c, [dk(col, k) for k in (.55, .7, .85, 1.0, 1.12, 1.25)], 700, .006, (3, 9)); c.im = c.im.filter(ImageFilter.GaussianBlur(2.2)); c.poly([(.2, .36), (.75, .36), (.7, .58), (.25, .58)], bl(dk(col, 1.6), (255, 244, 214), .4), .6, 16); hairs(c, [dk(col, .42), dk(col, 1.35)], 60, .006, (2, 4)); c.grad([(0, 1), (.10, 0)], dk(col, .12)); c.grad([(.5, 0), (.75, .8), (1, 1)], dk(col, .3), 'x', .7); c.save('tx/' + name)
def steel(w, h, bands, col=(112, 118, 132)):
    c = C(w, h, col)
    for x, r, q, k in bands:
        for z in (x, x - 1, x + 1): c.dot(z, .5, r, .9, q, k, 12)
    return c
def gold(c, y0, y1, col=(186, 124, 32)):
    c.poly([(0, y0), (1, y0), (1, y1), (0, y1)], col, 1); a = (y0 + y1) / 2; c.poly([(0, a), (1, a), (1, y1 - .01), (0, y1 - .01)], bl(dk(col, 1.35), (255, 240, 150), .3), .8, 2)
    for x, r in ((.30, .06), (.70, .06), (.94, .05)): c.poly([(x - r, y0), (x + r, y0), (x + r, y1), (x - r, y1)], dk(col, .4), .85, 9)
    c.poly([(.40, a), (.46, a), (.46, y1), (.40, y1)], (255, 246, 196), .95, 4); c.line([(0, y1), (1, y1)], (20, 12, 10), .95, 1, 3); c.line([(0, y0), (1, y0)], (24, 13, 10), .9, 1, 3)
def goldband(name='gold', col=(186, 124, 32)): c = C(256, 32, col); gold(c, 0, 1, col); c.save('tx/' + name)
def goldplate(name='goldp', gem=None):
    c = C(64, 128, (200, 138, 40)); c.poly([(0, 0), (.5, 0), (.5, 1), (0, 1)], (250, 214, 112), .8, 2); c.poly([(.56, 0), (1, 0), (1, 1), (.56, 1)], (112, 64, 18), .75, 4); c.line([(.5, 0), (.5, 1)], (255, 248, 204), .9, 1, 2)
    if gem: c.dot(.5, .55, .30, .16, dk(gem, .3), 1, 1); c.dot(.5, .55, .24, .13, gem, 1, 1); c.dot(.42, .60, .08, .04, (255, 255, 255), .9, 1)
    c.save('tx/' + name)
def plain(name, sk, w=128, h=128):
    """skin beside the face: v = 1 touches the darkened edge of the face, below .5 is neck"""
    c = C(w, h, sk['base']); c.grad([(.55, 1), (.75, .75), (1, 1)], sk.get('edge', sk['D']), k=.95); c.grad([(.56, 1), (.9, 0)], sk['D'], k=.7); c.grad([(0, 0), (.42, .15), (.55, .8), (.62, 0)], sk['DD'], k=.8); c.poly([(.25, 0), (.42, 0), (.42, .4), (.25, .4)], sk['HI'], .6, 9); c.poly([(.62, 0), (1, 0), (1, .5), (.62, .5)], sk['D'], .7, 9); c.brush(300, 20, .4); c.save('tx/' + name)
def bald(name, sk):
    c = C(256, 256, sk['base']); c.grad([(.6, 0), (.88, .55), (1, 1)], sk.get('edge', sk['D']), k=.9); c.dot(.38, .62, .16, .12, sk['HH'], .8, 16); c.grad([(.55, 0), (1, 1)], sk['D'], 'x', .8); c.grad([(0, 1), (.4, 0)], sk['DD'], k=.8); c.brush(600, 24, .4); c.save('tx/' + name)
def ear(sk, inner=None):
    c = C(128, 128, sk['base']); c.poly([(0, .95), (0, .1), (.55, .28), (.95, .6), (.55, .78)], inner or sk['D'], .9, 5); c.poly([(0, .75), (0, .3), (.45, .45), (.6, .6)], sk['DD'], .8, 8); c.line([(0, 1), (.55, .86), (1, .6)], sk['HH'], .9, 2, [7, 5, 2]); c.line([(0, 0), (.5, .2), (1, .58)], sk['HI'], .6, 2, [5, 4, 2]); c.brush(200, 18, .4); c.save('tx/ear')
def bone(name='bone', col=(214, 196, 156), rings=0, dark=.35):
    c = C(128, 128, col); c.grad([(0, .3), (.30, 0), (.42, .7), (.55, 0), (1, 0)], (255, 248, 222), 'x', .8); c.grad([(.5, 0), (.85, 1), (1, .6)], dk(col, .35), 'x', .85); c.grad([(.7, 0), (1, 1)], dk(col, dark * .6), k=.85)
    for i in range(rings): y = (i + .5) / rings; c.line([(0, y), (.5, y - .02), (1, y)], dk(col, .3), .85, 1.2, 3); c.line([(0, y - .035), (.5, y - .055), (1, y - .035)], dk(col, 1.5), .6, 1.2, 2)
    for _ in range(26): x, y = random.random(), random.random(); c.line([(x, y), (x + random.uniform(-.03, .03), y + random.uniform(.05, .2))], dk(col, random.choice((.5, .62, 1.3))), .5, .6, 1)
    c.save('tx/' + name)
def nose(sk, red=(216, 78, 56), k=.7):
    c = C(128, 128, bl(sk['base'], red, k)); c.dot(.36, .66, .12, .13, (255, 226, 200), .9, 4); c.dot(.34, .60, .22, .22, sk['HH'], .4, 9); c.grad([(.5, 0), (.95, .9)], sk['D'], 'x', .7); c.grad([(0, 1), (.36, .75), (.5, 0)], sk['DD'], k=.8); c.dot(.42, .30, .035, .05, sk['DD'], .9, 3); c.dot(.58, .30, .035, .05, sk['DD'], .9, 3); c.brush(200, 14, .3); c.save('tx/nose')
def leather(name='leather', col=(104, 62, 34)):
    c = C(128, 64, col); c.grad([(.6, 0), (1, .9)], dk(col, 1.7)); c.grad([(0, 1), (.4, 0)], dk(col, .3)); c.poly([(.3, 0), (.42, 0), (.42, 1), (.3, 1)], dk(col, 2), .5, 8); c.brush(300, 14, .5)
    for i in range(12): c.line([((i + .2) / 12, .8), ((i + .7) / 12, .8)], (226, 196, 140), .9, .6, 2)
    c.save('tx/' + name)
def fur(name='fur', col=(82, 58, 42)):
    c = C(128, 128, col); hairs(c, [dk(col, k) for k in (.45, .65, .85, 1.05, 1.25, 1.45)], 300, .05, (3, 7)); c.im = c.im.filter(ImageFilter.GaussianBlur(.9)); c.grad([(.62, 0), (1, 1)], dk(col, .12), k=.95); c.grad([(0, .8), (.35, 0)], dk(col, 1.9), k=.6); c.save('tx/' + name)
def leaf(name='leaf', col=(74, 122, 40), vein=(176, 206, 96)):
    c = C(128, 128, col); c.poly([(0, 0), (.5, 0), (.5, 1), (0, 1)], dk(col, 1.35), .7, 3); c.poly([(.55, 0), (1, 0), (1, 1), (.55, 1)], dk(col, .55), .8, 5); c.line([(.5, 1), (.5, 0)], vein, .95, .8, [5, 2])
    for i in range(6): y = .9 - i * .14; c.line([(.5, y), (.05, y - .16)], vein, .7, .8, [2, 1]); c.line([(.5, y), (.95, y - .16)], dk(vein, .7), .7, .8, [2, 1])
    c.grad([(.6, 0), (1, 1)], dk(col, .15), k=.95); c.brush(200, 16, .4); c.save('tx/' + name)
def feather(name='feather', col=(214, 208, 198), shaft=None):
    c = C(128, 256, col); d = ImageDraw.Draw(c.im)
    for i in range(130): y = random.uniform(-.1, 1.05); s = random.choice((-1, 1)); q = dk(col, random.choice((.62, .75, .88, 1.1, 1.2))); d.line(((.5) * c.w, (1 - y) * c.h, (.5 + s * .55) * c.w, (1 - y + .16) * c.h), fill=q, width=random.randint(2, 5))
    c.poly([(.54, 0), (1, 0), (1, 1), (.54, 1)], dk(col, .45), .6, 7); c.line([(.5, 1), (.5, 0)], shaft or bl(dk(col, 1.3), (255, 250, 230), .5), .95, .8, [4, 1]); c.grad([(.55, 0), (1, 1)], dk(col, .2), k=.9); c.grad([(0, .8), (.2, 0)], dk(col, 1.3)); c.save('tx/' + name)
def cloth(name, col, trim=None, extra=None, w=512, h=256):
    c = C(w, h, col); c.grad([(.45, 0), (1, 1)], dk(col, .22), k=.9)
    for x0, x1, k in ((.36, .33, 1), (.63, .67, 1), (.44, .40, .6), (.57, .60, .6), (.25, .2, .8), (.76, .8, .8), (.12, .08, .8), (.9, .94, .9)): c.line([(x0, .98), (x1, 0)], dk(col, .3), .75 * k, 6, [4, 12]); c.line([(x0 - .02, .95), (x1 - .022, 0)], bl(dk(col, 1.5), (255, 255, 255), .12), .6 * k, 5, [3, 7])
    if extra: extra(c)
    c.brush(1200, 34, .45, 1.4); c.save('tx/' + name)
def padtex(name='pads', col=(112, 118, 132), trim=(186, 124, 32), rivets=1, extra=None):
    p = steel(256, 128, [(.18, .14, dk(col, .27), .9), (.75, .16, dk(col, .27), .9), (.42, .07, bl(dk(col, 2), (255, 255, 250), .6), .95), (.92, .04, dk(col, 1.4), .6)], col); p.grad([(.42, 0), (.50, .85), (.56, 0)], (14, 14, 20))
    if trim: gold(p, 0, .16, trim)
    for i in range(8 * rivets): p.dot((i + .5) / 8, .28, .014, .026, (18, 17, 22), .9, 1); p.dot((i + .5) / 8 - .002, .29, .009, .017, (220, 222, 230), .9, .8)
    if extra: extra(p)
    p.brush(500, 24, .4); p.save('tx/' + name)
def eye(*a, **k): t = LOOK.get(WHO(), {}).get('tex'); return eye_(**t) if t else eye_(*a, **k)
def eye_(iris, white=(190, 178, 164), slit=0, glow=0, r=.185, pupil=.072, ring=(20, 22, 30), veins=0):
    e = C(128, 128, dk(white, .78)); e.dot(.5, .5, .4, .4, white, .8, 8)
    for i in range(veins): t = 6.28 * i / veins + random.uniform(-.2, .2); e.line([(.5 + .5 * math.cos(t), .5 + .4 * math.sin(t)), (.5 + .33 * math.cos(t + .15), .5 + .25 * math.sin(t + .15)), (.5 + .2 * math.cos(t), .5 + .18 * math.sin(t))], (170, 40, 30), .75, .7, [2, 1.4, .6])
    e.dot(.5, .5, r, r, ring, 1, 1); e.dot(.5, .5, r * .86, r * .86, iris, 1, 1.5); e.dot(.5, .5 - r * .34, r * .6, r * .44, bl(dk(iris, 1.4), (255, 255, 230), .22), .85, 4)
    if glow: e.dot(.5, .5, .5, .5, iris, (.5 if pupil else 1) * glow, 10); e.dot(.5, .5, .5 if not pupil else .2, .5 if not pupil else .2, iris if not pupil else bl(iris, (255, 255, 230), .5), glow, 6); e.dot(.5, .5, .10, .08, bl(iris, (255, 255, 235), .75), glow, 5)
    if pupil: e.dot(.5, .5, pupil * (.42 if slit else 1), pupil * (1.9 if slit else 1), (6, 6, 10), 1, .8)
    e.dot(.448, .535, .028, .028, (255, 255, 255), 1, .7); e.save('tx/eye')
def mouth(name='mouth', teeth=(196, 182, 150), kind='', tongue=(130, 44, 42)):
    m = C(128, 128, (34, 8, 8)); m.dot(.5, .18, .33, .26, tongue, .95, 5); m.line([(.5, .02), (.5, .34)], dk(tongue, .5), .7, 2, 2)
    if kind == 'fangs': m.poly([(.1, 1), (.9, 1), (.88, .80), (.12, .80)], teeth, 1, 1); [m.poly([(x - .045, .82), (x + .045, .82), (x, .58)], teeth, 1, .8) for x in (.27, .73)]
    elif kind == 'grin': m.poly([(.06, 1), (.94, 1), (.90, .72), (.5, .66), (.10, .72)], teeth, 1, 1.2); [m.line([(x, 1), (x, .7)], dk(teeth, .5), .7, .8, 1.5) for x in (.2, .32, .44, .56, .68, .8)]
    elif kind == 'gap': [m.poly([(x, 1), (x + w, 1), (x + w - .01, y), (x + .012, y)], teeth, 1, .8) for x, w, y in ((.12, .10, .74), (.23, .11, .70), (.355, .13, .60), (.61, .12, .66), (.74, .11, .72))]; m.poly([(.40, .30), (.51, .30), (.50, .44), (.41, .44)], dk(teeth, .85), 1, .8)
    else: m.poly([(.08, 1), (.92, 1), (.88, .76), (.12, .76)], teeth, 1, 1)
    m.grad([(0, 0), (.74, 0), (1, .8)], (14, 4, 4)); m.save('tx/' + name)
def goggle(lens=(24, 78, 74), rim=(190, 130, 40)):
    g = C(256, 128, rim); gold(g, .34, 1, rim); g.poly([(0, 0), (1, 0), (1, .34), (0, .34)], lens, 1, 1); g.poly([(.25, .02), (.45, .02), (.45, .32), (.25, .32)], bl(dk(lens, 2.6), (230, 255, 250), .4), .85, 4); g.poly([(.6, 0), (.95, 0), (.95, .3), (.6, .3)], dk(lens, .4), .8, 5); g.line([(0, .34), (1, .34)], (28, 16, 8), 1, 1.2, 4); g.save('tx/goggle')
def cowl(col, name='cowl', trim=None):
    c = C(512, 256, col); hairs(c, [dk(col, k) for k in (.7, .85, 1.15, 1.3)], 260, .05, (6, 16)); c.im = c.im.filter(ImageFilter.GaussianBlur(6))
    for i in range(13): x = (i + .5) / 13 + random.uniform(-.02, .02); c.line([(x, .85), (x + random.uniform(-.02, .02), 0)], dk(col, .35), .7, 5, [3, 10]); c.line([(x - .02, .85), (x - .022, 0)], bl(dk(col, 1.6), (255, 255, 230), .1), .55, 4, [2, 6])
    c.dot(.66, .6, .10, .35, bl(dk(col, 1.7), (255, 255, 230), .15), .45, 16); c.grad([(.12, 0), (.28, .8), (.42, 0)], dk(col, .25), 'x', .7); c.poly([(0, .84), (1, .84), (1, 1), (0, 1)], trim or dk(col, 1.35), .9, 1.5); c.line([(0, .83), (1, .83)], dk(col, .2), .95, 1.5, 3); c.line([(0, 1), (1, 1)], dk(col, .15), 1, 3, 8)
    c.brush(900, 26, .4, 1.4); c.save('tx/' + name)
def flame(name='flame', cols=((150, 26, 8), (232, 84, 16), (255, 172, 40), (255, 236, 150))):
    c = C(128, 256, cols[1]); c.poly([(0, 0), (.22, 0), (.22, 1), (0, 1)], cols[0], .9, 7); c.poly([(.78, 0), (1, 0), (1, 1), (.78, 1)], cols[0], .95, 7); c.poly([(.3, .1), (.68, .2), (.7, 1), (.28, 1)], cols[2], .9, 9)
    for _ in range(12): x, y = random.uniform(.1, .9), random.uniform(0, .7); c.line([(x, y), (x + random.uniform(-.1, .1), y + .1), (x + random.uniform(-.05, .05), y + random.uniform(.2, .35))], random.choice(cols), .8, 1.2, [1, 4, 1])
    c.poly([(.42, .3), (.56, .35), (.58, 1), (.40, 1)], cols[3], .75, 6); c.grad([(0, 1), (.25, 0)], cols[0], k=.7); c.save('tx/' + name)
def braid(name, col):
    c = C(128, 512, dk(col, .5)); n = 9
    for i in range(n + 1):
        y = i / n
        for x0 in (-.02, .48):
            for s, xa in ((1, x0), (-1, x0 + .5)):
                p = [(xa, y + .02), (xa + s * .27, y - .055), (xa + s * .27, y + .01), (xa, y + .10)]; c.poly(p, dk(col, 1.0 if s > 0 else .75), 1, 2); c.line([(xa + s * .02, y + .07), (xa + s * .24, y - .01)], bl(dk(col, 1.6), (255, 240, 200), .3), .8 if s > 0 else .5, 2, [3, 5]); c.line([p[0], p[1]], dk(col, .2), .9, 1.5, 3)
    c.grad([(.6, 0), (.85, 1), (1, .8)], dk(col, .2), 'x', .6); c.brush(500, 24, .5, .8); c.save('tx/' + name)
def throat(sk): c = C(256, 128, sk['base']); c.grad([(.62, 0), (.86, .85), (1, 1)], sk['DD'], k=.8); c.line([(.1, .58), (.5, .50), (.9, .58)], sk['D'], .8, 3, [3, 6, 3]); c.line([(.1, .64), (.5, .57), (.9, .64)], sk['HI'], .5, 4, [3, 6, 3]); c.grad([(.62, 0), (.82, .85), (1, 1)], sk['D'], 'x', .85); c.grad([(0, .8), (.3, 0)], sk['D']); c.brush(300, 20, .35); c.save('tx/throat')
def silk(name, col, w=128, h=256):
    """hair as the painter sees it: broad smooth bands instead of single hairs"""
    c = C(w, h, col); hi, lo = bl(dk(col, 1.25), (255, 240, 206), .22), dk(col, .58)
    for x, r, q, k in ((.12, .07, lo, .7), (.34, .09, hi, .85), (.56, .04, lo, .4), (.68, .06, hi, .3), (.88, .09, lo, .8)): c.line([(x, 1), (x + .05, .6), (x - .03, .3), (x + .02, 0)], q, k, 7, [r * w * .7, r * w, r * w, r * w * .6])
    hairs(c, [dk(col, .5), dk(col, 1.3)], 16, .04, (2, 3)); c.grad([(.86, 0), (1, 1)], dk(col, .35), k=.6); c.grad([(0, 1), (.10, 0)], dk(col, .5), k=.5); c.grad([(0, 1), (.09, 0), (.91, 0), (1, 1)], dk(col, .3), 'x', .7); c.save('tx/' + name)
