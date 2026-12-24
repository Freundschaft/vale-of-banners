"""Vale Banner: the display font of Vale of Banners, drawn from scratch by this script (no other font is used).
The idea: every stem is a banner pole that widens at its ends and is cut like a swallowtail pennant at the foot; bowls are pointed like lance heads.
Capitals and small capitals, digits, punctuation and the usual accents.   python make.py   (needs numpy) -> assets/ui/vale.woff"""
import os, struct, zlib, numpy as np
UPM, CAP, SMALL = 1000, 700, 545
W0, T0 = 104, 44                       # thick and thin strokes of a capital
P, Q = 2.5, 0.70                       # shape of the lance bowls: x = a (1 - |s|^P)^Q

class G:
    """One glyph. H is the letter height, k its scale; x values are given for a capital and scaled by k."""
    def __init__(s, H, wk=1.0):
        s.H = H; s.k = H / CAP; s.W = W0 * (s.k ** 0.72) * wk; s.T = T0 * (s.k ** 0.6); s.c = []; s.adv = 0
    def poly(s, pts, hole=False):
        p = np.array(pts, float); a = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
        if (a > 0) != hole: p = p[::-1]        # outlines clockwise, holes the other way
        s.c.append(p)
    # a stem or diagonal from (x0, y0) up to (x1, y1), cut level, wider at the ends; foot: swallowtail notch
    def stem(s, x0, y0, x1, y1, w=None, foot=1, head=1, notch=1, cut=1):
        k = s.k; w = s.W if w is None else w; t = np.linspace(0, 1, 25); L = y1 - y0; r = min(0.42, 190 * k / max(L, 1)); fl = 0.27 * w + 9 * k
        hw = w / 2 + foot * fl * np.clip(1 - t / r, 0, 1) ** 2.2 + head * fl * np.clip(1 - (1 - t) / r, 0, 1) ** 2.2
        xc, y = (x0 + (x1 - x0) * t) * k, y0 + L * t
        L_, R_ = np.c_[xc - hw, y], np.c_[xc + hw, y]
        if head and cut: L_[-1, 1] -= 13 * k                    # the top is cut at a slight slant, like a chisel stroke
        pts = list(L_) + list(R_[::-1])
        if notch and foot: pts.append((xc[0], y0 + 30 * k * min(1, w / s.W + .1)))
        s.poly(pts)
    # a level arm from x0 to x1 at height y (its middle); the end turns into a small spur (up, down)
    def arm(s, x0, x1, y, t=None, up=0, dn=0, slant=8):
        k = s.k; t = s.T if t is None else t; n = np.linspace(0, 1, 17); sg = np.sign(x1 - x0); f = np.clip((n - .45) / .55, 0, 1) ** 2.4
        x = (x0 + (x1 - x0) * n) * k; top = y + t / 2 + up * k * f; bot = y - t / 2 - dn * k * f
        a, b = np.c_[x, top], np.c_[x, bot]; a[-1, 0] += sg * slant * k * (dn > up); b[-1, 0] += sg * slant * k * (up >= dn) * (up > 0)
        s.poly(list(a) + list(b[::-1]))
    @staticmethod
    def side(a, b, s0, s1, n=26):
        u = np.linspace(-1, 1, n); u = np.sin(u * np.pi / 2); v = s0 + (s1 - s0) * (u + 1) / 2
        return a * np.maximum(0, 1 - np.abs(v) ** P) ** Q, b * v
    # half bowl on a stem: from x (the stem's middle) reaching a to the right, between y0 and y1
    def bowl(s, x, a, y0, y1, w=None, t=None, sg=1):
        k = s.k; w = s.W if w is None else w; t = s.T if t is None else t; m, b = (y0 + y1) / 2, (y1 - y0) / 2
        X, Y = s.side(a * k, b, -1, 1); x2, y2 = s.side(a * k - w, b - t, 1, -1)
        s.poly([(x * k + sg * p, m + q) for p, q in zip(X, Y)] + [(x * k + sg * p, m + q) for p, q in zip(x2, y2)])
    def ring(s, cx, a, y0, y1, w=None, t=None):
        k = s.k; w = s.W if w is None else w; t = s.T if t is None else t; m, b = (y0 + y1) / 2, (y1 - y0) / 2
        for A, B, h in ((a * k, b, 0), (a * k - w, b - t, 1)):
            X, Y = s.side(A, B, -1, 1); s.poly([(cx * k + p, m + q) for p, q in zip(X, Y)] + [(cx * k - p, m - q) for p, q in zip(X, Y)][1:-1], bool(h))
    # an open ring (C, G): the right side only near the top and the bottom, ending in beaks
    def crescent(s, cx, a, y0, y1, st=.56, sb=-.62):
        k = s.k; m, b = (y0 + y1) / 2, (y1 - y0) / 2; cx *= k; a *= k; w = s.W; t = s.T; pts = []
        X, Y = s.side(a * .93, b, st, 1, 14); pts += [(cx + p, m + q) for p, q in zip(X, Y)]
        X, Y = s.side(a, b, 1, -1); pts += [(cx - p, m + q) for p, q in zip(X, Y)][1:]
        X, Y = s.side(a * .95, b, -1, sb, 14); pts += [(cx + p, m + q) for p, q in zip(X, Y)][1:]
        X, Y = s.side(a * .95 - t * .9, b - t, sb * .93, -1, 14); pts += [(cx + p, m + q) for p, q in zip(X, Y)]
        X, Y = s.side(a - w, b - t, -1, 1); pts += [(cx - p, m + q) for p, q in zip(X, Y)][1:]
        X, Y = s.side(a * .93 - t * 1.25, b - t, 1, st * 1.24, 14); pts += [(cx + p, m + q) for p, q in zip(X, Y)][1:]
        s.poly(pts)
    # a pen stroke along a smooth curve through points; thick where it runs down, thin where it runs across
    def pen(s, pts, pa=20, w=None, t=None, e0=1., e1=1.):
        k = s.k; w = s.W if w is None else w; t = s.T if t is None else t; p = np.array(pts, float); p[:, 0] *= k; p[:, 1] *= s.H / CAP
        q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); o = []
        for i in range(1, len(q) - 2):
            u = np.linspace(0, 1, 14, endpoint=i == len(q) - 3)[:, None]; a, b, c, d = q[i - 1:i + 3]
            o.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3))
        c = np.vstack(o); d = np.gradient(c, axis=0); d /= np.hypot(*d.T)[:, None]; ang = np.arctan2(d[:, 1], d[:, 0])
        hw = (t + (w - t) * np.abs(np.sin(ang + np.radians(pa))) ** 1.5) / 2
        n = np.linspace(0, 1, len(c)); hw *= 1 + (e0 - 1) * np.clip(1 - n / .16, 0, 1) ** 1.6 + (e1 - 1) * np.clip(1 - (1 - n) / .16, 0, 1) ** 1.6
        N = np.c_[-d[:, 1], d[:, 0]] * hw[:, None]; s.poly(list(c + N) + list((c - N)[::-1]))
    # a lozenge, the dot of this font
    def gem(s, x, y, r): k = s.k; s.poly([(x * k, y + r * 1.15 * k), (x * k + r * k, y), (x * k, y - r * 1.15 * k), (x * k - r * k, y)])

OV = 12
def A(g): H = g.H; g.stem(62, 0, 306, H + 8, g.T * 1.25, head=0); g.stem(520, 0, 282, H + 24, g.W, head=0); g.arm(150, 440, H * .30); g.gem(291, H * .30, 40); g.adv = 582
def B(g): H = g.H; g.stem(110, 0, 110, H, notch=0, cut=0); g.bowl(110, 290, H * .50, H); g.bowl(110, 340, 0, H * .50 + g.T); g.adv = 496
def C(g): g.crescent(318, 276, -OV, g.H + OV); g.adv = 600
def D(g): H = g.H; g.stem(110, 0, 110, H, notch=0, cut=0); g.bowl(110, 456, 0, H); g.adv = 620
def E(g): H = g.H; T = g.T; g.stem(110, 0, 110, H, notch=0, cut=0); g.arm(110, 424, H - T / 2, dn=74); g.arm(110, 372, H * .52, up=34, dn=34); g.arm(110, 446, T / 2, up=88); g.adv = 490
def F(g): H = g.H; T = g.T; g.stem(110, 0, 110, H, cut=0); g.arm(110, 424, H - T / 2, dn=78); g.arm(110, 366, H * .50, up=36, dn=36); g.adv = 462
def Gg(g): H = g.H; g.crescent(318, 276, -OV, H + OV, sb=-.5); g.stem(530, -4, 530, H * .42, head=1, foot=0); g.arm(400, 560, H * .42 - g.T / 2); g.adv = 646
def Hh(g): H = g.H; g.stem(110, 0, 110, H); g.stem(520, 0, 520, H); g.arm(110, 520, H * .52); g.gem(315, H * .52, 40); g.adv = 630
def I(g): g.stem(112, 0, 112, g.H); g.adv = 224
def J(g): H = g.H; g.stem(214, H * .2, 214, H, foot=0); g.pen([(214, 200), (200, 70), (130, -30), (20, -70)], 0, e1=.5); g.adv = 326
def K(g): H = g.H; g.stem(110, 0, 110, H); g.stem(120, H * .34, 470, H, g.T * 1.2, foot=0); g.stem(520, 0, 236, H * .56, g.W, head=0); g.adv = 566
def L(g): g.stem(110, 0, 110, g.H, notch=0); g.arm(110, 432, g.T / 2, up=104); g.adv = 466
def M(g): H = g.H; g.stem(96, 0, 134, H, g.T * 1.3); g.stem(352, 40 * g.k, 150, H, g.W, foot=0, head=.4); g.stem(352, 40 * g.k, 566, H, g.T * 1.2, foot=0, head=0); g.stem(610, 0, 580, H); g.adv = 716
def N(g): H = g.H; g.stem(100, 0, 100, H, g.T * 1.3); g.stem(516, -6, 116, H, g.W, foot=0, head=.4); g.stem(516, 0, 516, H, g.T * 1.3, foot=0); g.adv = 616
def O(g): g.ring(336, 292, -OV, g.H + OV); g.adv = 672
def Pp(g): H = g.H; g.stem(110, 0, 110, H, cut=0); g.bowl(110, 330, H * .40, H); g.adv = 482
def Qq(g): O(g); g.pen([(330, 120), (420, 20), (520, -90), (660, -128)], 30, e0=.3, e1=.4); 
def R(g): H = g.H; g.stem(110, 0, 110, H, cut=0); g.bowl(110, 318, H * .44, H); g.stem(498, 0, 262, H * .50, g.W, head=0); g.adv = 546
def Ss(g): g.pen([(408, 560), (352, 660), (240, 690), (130, 640), (96, 540), (150, 440), (262, 372), (372, 300), (420, 190), (372, 70), (248, 10), (120, 38), (58, 158)], 38, e0=1.7, e1=1.7); g.adv = 494
def Tt(g): H = g.H; g.stem(286, 0, 286, H - 4, head=0); g.arm(286, 34, H - g.T / 2, dn=92); g.arm(286, 538, H - g.T / 2, dn=92); g.adv = 572
def U(g):
    H = g.H; k = g.k; y = H * .34; g.stem(108, y - 2, 108, H, foot=0); g.stem(494, y - 2, 494, H, g.T * 1.3, foot=0)
    X = np.linspace(0, 1, 26); W, T = g.W, g.T; cx = 301 * k; f = lambda a, b, q: (a * np.cos(q), -b * np.abs(np.sin(q)) ** (1 / Q * .72)); q = np.linspace(0, np.pi, 40)
    ol, or_ = 108 * k - W / 2, 494 * k + T * .65; il, ir = 108 * k + W / 2, 494 * k - T * .65
    ox, oy = f((or_ - ol) / 2, y + OV, q); ix, iy = f((ir - il) / 2, y - T * 1.1, q[::-1])
    g.poly(list(np.c_[ox + (or_ + ol) / 2, oy + y]) + list(np.c_[ix + (ir + il) / 2, iy + y])); g.adv = 602
def V(g): H = g.H; g.stem(300, -14, 72, H, g.W, foot=0); g.stem(286, -14, 510, H, g.T * 1.25, foot=0); g.adv = 572
def Ww(g): H = g.H; g.stem(268, -14, 72, H, g.W, foot=0); g.stem(254, -14, 440, H, g.T * 1.2, foot=0, head=.3); g.stem(610, -14, 424, H, g.W, foot=0, head=.5); g.stem(596, -14, 790, H, g.T * 1.25, foot=0); g.adv = 850
def Xx(g): H = g.H; g.stem(500, 0, 84, H, g.W); g.stem(70, 0, 486, H, g.T * 1.25); g.adv = 570
def Y(g): H = g.H; g.stem(286, 0, 286, H * .46, head=0); g.stem(286, H * .36, 66, H, g.W, foot=0); g.stem(290, H * .38, 510, H, g.T * 1.25, foot=0); g.adv = 570
def Zz(g): H = g.H; T = g.T; g.stem(100, T * .4, 440, H - T * .4, g.W * .98, foot=0, head=0); g.arm(480, 62, H - T / 2, dn=86); g.arm(62, 488, T / 2, up=96); g.adv = 546
LET = dict(A=A, B=B, C=C, D=D, E=E, F=F, G=Gg, H=Hh, I=I, J=J, K=K, L=L, M=M, N=N, O=O, P=Pp, Q=Qq, R=R, S=Ss, T=Tt, U=U, V=V, W=Ww, X=Xx, Y=Y, Z=Zz)

# digits: all the same width, so that running numbers do not jump
def d0(g): g.ring(250, 208, -OV, g.H + OV)
def d1(g): g.stem(262, 0, 262, g.H, head=0); g.pen([(262, 690), (200, 610), (110, 566)], 0, w=g.T * 1.3, e1=.6)
def d2(g): g.pen([(76, 530), (130, 650), (250, 690), (370, 640), (408, 520), (350, 380), (220, 220), (90, 50)], 10, e0=1.6); g.arm(66, 448, g.T / 2 + 2, up=92)
def d3(g): g.pen([(84, 580), (160, 672), (270, 690), (366, 630), (376, 510), (310, 410), (200, 376)], 0, e0=1.6, e1=.7); g.pen([(200, 384), (330, 360), (414, 262), (396, 110), (280, 14), (150, 20), (62, 120)], 0, e0=.7, e1=1.6)
def d4(g): H = g.H; g.stem(336, 0, 336, H, head=0); g.stem(64, H * .245, 330, H, g.T * 1.25, foot=0, head=0); g.arm(44, 460, H * .25, up=24, dn=24)
def d5(g): H = g.H; g.stem(128, H * .5, 142, H - 6, g.T * 1.4, foot=0, head=0); g.arm(120, 408, H - g.T / 2, t=g.T * 1.25, up=30); g.pen([(116, 376), (230, 432), (350, 400), (416, 280), (390, 120), (270, 16), (140, 24), (58, 120)], 0, e0=.6, e1=1.6)
def d6(g): H = g.H; g.ring(256, 200, -OV, H * .62); g.pen([(103, 230), (112, 430), (210, 610), (390, 700)], 0, e0=.7, e1=.7)
def d7(g): H = g.H; g.arm(440, 56, H - g.T / 2, dn=88); g.stem(178, 0, 420, H - 6, g.W, head=0)
def d8(g): H = g.H; g.ring(250, 176, H * .47, H + OV, w=g.W * .92); g.ring(250, 208, -OV, H * .47 + g.T)
def d9(g): H = g.H; g.ring(244, 200, H * .38, H + OV); g.pen([(396, 430), (386, 270), (290, 90), (110, 0)], 0, e0=.7, e1=.7)
DIG = [d0, d1, d2, d3, d4, d5, d6, d7, d8, d9]

GL = {}   # character -> glyph
def put(ch, fn, H=CAP, sb=0, wk=1.0): g = G(H, wk); fn(g); g.adv = g.adv * g.k + 2 * sb; g.c = [c + [sb, 0] for c in g.c]; GL[ch] = g; return g
for ch, fn in LET.items(): put(ch, fn, CAP, 6); put(ch.lower(), fn, SMALL, 14)
for i, fn in enumerate(DIG):
    def f(g, fn=fn): fn(g); g.adv = 500
    put(str(i), f, 640)
def sym(ch, adv, fn): 
    def f(g): fn(g); g.adv = adv
    put(ch, f)
comma = lambda g, x, y: g.poly([(x - 44, y + 4), (x, y + 56), (x + 46, y + 2), (x + 30, y - 60), (x - 34, y - 128), (x - 6, y - 50)])
sym('.', 200, lambda g: g.gem(100, 54, 52)); sym(',', 200, lambda g: comma(g, 100, 54)); sym(':', 200, lambda g: (g.gem(100, 90, 50), g.gem(100, 400, 50))); sym(';', 200, lambda g: (comma(g, 100, 90), g.gem(100, 400, 50)))
sym('·', 220, lambda g: g.gem(110, 280, 50)); sym('•', 260, lambda g: g.gem(130, 280, 74))
sym('!', 230, lambda g: (g.poly([(112 - 62, 700), (112, 716), (112 + 66, 700), (112 + 18, 190), (112 - 14, 190)]), g.gem(114, 54, 54)))
sym('?', 420, lambda g: (g.pen([(60, 560), (120, 670), (220, 694), (330, 630), (344, 500), (270, 390), (206, 310), (204, 200)], 0, e0=1.6, e1=.6), g.gem(204, 54, 54)))
for q in "'’": sym(q, 180, lambda g: comma(g, 90, 660))
sym('‘', 180, lambda g: g.poly([(180 - x, 1246 - y) for x, y in [(46, 664), (90, 716), (136, 662), (120, 600), (56, 532), (84, 610)]]))
for q in '"”': sym(q, 310, lambda g: (comma(g, 90, 660), comma(g, 220, 660)))
sym('“', 310, lambda g: [g.poly([(d + 180 - x, 1246 - y) for x, y in [(46, 664), (90, 716), (136, 662), (120, 600), (56, 532), (84, 610)]]) for d in (0, 130)])
def dash(w): return lambda g: g.poly([(40, 262), (62, 292), (w - 62, 292), (w - 40, 262), (w - 62, 232), (62, 232)])
sym('-', 300, dash(300)); sym('–', 480, dash(480)); sym('—', 760, dash(760)); sym('−', 460, dash(460))
sym('+', 460, lambda g: (dash(460)(g), g.poly([(230, 452), (260, 430), (260, 94), (230, 72), (200, 94), (200, 430)])))
sym('=', 460, lambda g: [g.poly([(40, y), (62, y + 28), (398, y + 28), (420, y), (398, y - 28), (62, y - 28)]) for y in (190, 340)])
sym('×', 420, lambda g: (g.pen([(80, 130), (210, 262), (340, 394)], 0, w=58, t=58), g.pen([(80, 394), (210, 262), (340, 130)], 0, w=58, t=58)))
sym('/', 380, lambda g: g.stem(60, -60, 320, 740, 52, foot=.3, head=.3, notch=0)); sym('|', 180, lambda g: g.stem(90, -80, 90, 760, 46, foot=.3, head=.3, notch=0))
sym('(', 280, lambda g: g.pen([(236, 780), (124, 620), (80, 330), (124, 40), (236, -120)], 0, w=74, t=30)); sym(')', 280, lambda g: g.pen([(44, 780), (156, 620), (200, 330), (156, 40), (44, -120)], 0, w=74, t=30))
sym('%', 760, lambda g: (g.ring(180, 142, 350, 712, w=62, t=34), g.ring(580, 142, -12, 350, w=62, t=34), g.stem(200, -20, 560, 720, 46, foot=0, head=0, notch=0)))
sym('&', 660, lambda g: (g.pen([(560, 400), (470, 180), (330, 24), (170, 14), (72, 130), (110, 280), (260, 390), (376, 500), (370, 640), (270, 694), (172, 630), (180, 490), (300, 300), (450, 120), (620, 10)], 24, e0=.8, e1=.8),))
sym(' ', 250, lambda g: None); GL['\u00a0'] = GL[' ']
# accents over and under letters
def acc(ch, base, marks, up=1):
    b = GL[base]; g = G(b.H); g.c = list(b.c); g.adv = b.adv; x = b.adv / 2; y = b.H + 95 * b.k; k = b.k
    for m in marks:
        if m == ':': [g.c.append(p) for p in (lambda q: (q.gem((x - 88 * k) / k, y, 46), q.gem((x + 88 * k) / k, y, 46), q.c)[-1])(G(b.H))]
        elif m == 'o': q = G(b.H); q.ring(x / k, 82, y - 62 * k, y + 100 * k, w=38 * k, t=30 * k); g.c += q.c
        elif m == ',': q = G(CAP); comma(q, x, -60 * k); g.c += q.c
        else:
            pts = {"'": [(-40, -46), (70, 92), (118, 60), (-10, -56)], '`': [(40, -46), (-70, 92), (-118, 60), (10, -56)], '^': [(-120, -46), (0, 92), (120, -46), (88, -56), (0, 28), (-88, -56)], '~': [(-120, -20), (-60, 52), (50, 6), (110, 60), (120, 26), (60, -40), (-50, 8), (-104, -52)]}[m]
            q = G(CAP); q.poly([(x + a * k, y + c * k) for a, c in pts]); g.c += q.c
    GL[ch] = g
for m, s in {':': 'ÄAËEÏIÖOÜU', "'": 'ÁAÉEÍIÓOÚUÝY', '`': 'ÀAÈEÌIÒOÙU', '^': 'ÂAÊEÎIÔOÛU', '~': 'ÃAÑNÕO', 'o': 'ÅA', ',': 'ÇC'}.items():
    for a, b in zip(s[::2], s[1::2]): acc(a, b, m); acc(a.lower(), b.lower(), m)
def sz(g): a = G(SMALL); Ss(a); g.c = [c + [x, 0] for x in (0, 494 * a.k) for c in a.c]; g.adv = 988 * a.k
put('ß', lambda g: sz(g))

# ---------- pairs that need less room ----------
KERN = {}
def pair(L_, R_, v):
    for a in L_:
        for b in R_: KERN[a, b] = v
low = str.lower
pair('AÄÁÀÂ', 'VWY', -72); pair('AÄÁÀÂL', 'TO', -46); pair('L', 'VYT', -84); pair('VWY', 'AÄÁÀÂ', -72); pair('T', 'AÄÁÀÂ', -60); pair('P F', 'AÄÁÀÂ', -64); pair('R', 'TVY', -26); pair('OD', 'AVY', -20)
for (a, b), v in list(KERN.items()): KERN[low(a), low(b)] = int(v * .8)
pair('T', 'aäeouörswyc', -62); pair('VWY', 'aäeouöcsr', -66); pair('PF', 'aä', -58); pair('VWYTPF', '.,', -84); pair('vwytpf', '.,', -64); pair('A', 'vwyt', -44); pair('L', 'yvt', -50); pair('L', 'aou', 6); pair('K', 'oeu', -20)

# ---------- writing the font file ----------
def build(path):
    chars = sorted(GL, key=ord); order = [None] + chars; gid = {c: i for i, c in enumerate(order) if c}
    nd = G(CAP); nd.poly([(60, 0), (60, 700), (440, 700), (440, 0)]); nd.poly([(110, 50), (110, 650), (390, 650), (390, 50)], True); nd.adv = 500
    glyf, loca, hmtx, box = b'', [0], b'', []; mxp = mxc = 0
    for c in order:
        g = GL[c] if c else nd; cs = []
        for p in g.c:
            p = np.rint(p).astype(int); keep = [i for i in range(len(p)) if tuple(p[i]) != tuple(p[i - 1])]; p = p[keep]
            if len(p) > 2: cs.append(p)
        d = b''; lsb = 0
        if cs:
            a = np.vstack(cs); x0, y0 = a.min(0); x1, y1 = a.max(0); box.append((x0, y0, x1, y1)); lsb = x0; mxp = max(mxp, len(a)); mxc = max(mxc, len(cs))
            d = struct.pack('>hhhhh', len(cs), x0, y0, x1, y1) + b''.join(struct.pack('>H', e - 1) for e in np.cumsum([len(p) for p in cs])) + b'\0\0'
            dl = np.diff(np.vstack([[0, 0], a]), axis=0); fl, xs, ys = [], b'', b''
            for i, (dx, dy) in enumerate(dl):
                f = 1 | (0x40 if i == 0 else 0)      # on the curve; the first flag says that pieces overlap
                if dx == 0: f |= 0x10
                elif -256 < dx < 256: f |= 2 | (0x10 if dx > 0 else 0); xs += bytes([abs(dx)])
                else: xs += struct.pack('>h', dx)
                if dy == 0: f |= 0x20
                elif -256 < dy < 256: f |= 4 | (0x20 if dy > 0 else 0); ys += bytes([abs(dy)])
                else: ys += struct.pack('>h', dy)
                fl.append(f)
            d += bytes(fl) + xs + ys; d += b'\0' * (-len(d) % 4)
        glyf += d; loca.append(len(glyf)); hmtx += struct.pack('>Hh', int(round(g.adv)), lsb)
    n = len(order); b = np.array(box); bb = (*b.min(0)[:2], *b.max(0)[2:]); ASC, DSC = 900, -240
    segs = []
    for c in chars:
        if segs and ord(c) == segs[-1][1] + 1 and gid[c] - ord(c) == segs[-1][2]: segs[-1][1] += 1
        else: segs.append([ord(c), ord(c), gid[c] - ord(c)])
    segs.append([0xffff, 0xffff, 1]); m = len(segs); e = int(np.log2(m)); pk = lambda v: b''.join(struct.pack('>H', x & 0xffff) for x in v)
    sub = pk([m * 2, 2 << e, e, m * 2 - (2 << e)]) + pk([s[1] for s in segs]) + b'\0\0' + pk([s[0] for s in segs]) + pk([s[2] for s in segs]) + pk([0] * m)
    cmap = struct.pack('>HHHHI', 0, 1, 3, 1, 12) + struct.pack('>HHH', 4, len(sub) + 6, 0) + sub
    nm = {0: 'Made for Vale of Banners, MIT licence', 1: 'Vale Banner', 2: 'Regular', 3: 'Vale Banner 1', 4: 'Vale Banner', 5: 'Version 1.000', 6: 'ValeBanner-Regular'}; st, rec = b'', b''
    for k, v in nm.items(): u = v.encode('utf-16-be'); rec += struct.pack('>6H', 3, 1, 0x409, k, len(u), len(st)); st += u
    ks = sorted((gid[a], gid[b], v) for (a, b), v in KERN.items() if a in gid and b in gid); e = int(np.log2(len(ks)))
    kern = struct.pack('>HHHHH', 0, 1, 0, 14 + 6 * len(ks), 1) + struct.pack('>4H', len(ks), 6 << e, e, 6 * len(ks) - (6 << e)) + b''.join(struct.pack('>HHh', *k) for k in ks)
    adv = [int(round((GL[c] if c else nd).adv)) for c in order]
    tb = {b'OS/2': struct.pack('>HhHHHhhhhhhhhhhh', 4, int(np.mean(adv)), 400, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 280, 0) + bytes(10) + struct.pack('>4I4sHHHhhhHHIIhhHHH', 3, 0, 0, 0, b'VALE', 0x40, 32, max(map(ord, chars)), ASC, DSC, 0, 960, 260, 1, 0, SMALL, CAP, 0, 32, 2),
        b'cmap': cmap, b'glyf': glyf, b'head': struct.pack('>IIIIHHqqhhhhHHhhh', 0x10000, 0x10000, 0, 0x5F0F3CF5, 3, UPM, 3849000000, 3849000000, *map(int, bb), 0, 8, 2, 1, 0),
        b'hhea': struct.pack('>IhhhHhhhhhhhhhhhH', 0x10000, ASC, DSC, 0, max(adv), int(bb[0]), 0, int(bb[2]), 1, 0, 0, 0, 0, 0, 0, 0, n), b'hmtx': hmtx, b'kern': kern, b'loca': b''.join(struct.pack('>I', x) for x in loca),
        b'maxp': struct.pack('>IHHHHHHHHHHHHHH', 0x10000, n, mxp, mxc, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0), b'name': struct.pack('>HHH', 0, len(nm), 6 + len(rec)) + rec + st, b'post': struct.pack('>IIhhIIIII', 0x30000, 0, -100, 50, 0, 0, 0, 0, 0)}
    pad = lambda d: d + b'\0' * (-len(d) % 4); cs = lambda d: sum(struct.unpack('>%dI' % (len(pad(d)) // 4), pad(d))) & 0xffffffff
    # checksum of the whole font as a plain TrueType file, then the same tables packed as WOFF
    N_ = len(tb); e = int(np.log2(N_)); off = 12 + 16 * N_; hd = struct.pack('>IHHHH', 0x10000, N_, 16 << e, e, N_ * 16 - (16 << e)); body = b''
    for t in sorted(tb): hd += t + struct.pack('>III', cs(tb[t]), off + len(body), len(tb[t])); body += pad(tb[t])
    adj = (0xB1B0AFBA - cs(hd + body)) & 0xffffffff; sums = {t: cs(tb[t]) for t in tb}; tb[b'head'] = tb[b'head'][:8] + struct.pack('>I', adj) + tb[b'head'][12:]
    off = 44 + 20 * N_; di = b''; bd = b''
    for t in sorted(tb):
        z = zlib.compress(tb[t], 9); z = z if len(z) < len(tb[t]) else tb[t]; di += t + struct.pack('>IIII', off + len(bd), len(z), len(tb[t]), sums[t]); bd += pad(z)
    w = struct.pack('>4sIIHHIHHIIIII', b'wOFF', 0x10000, off + len(bd), N_, 0, len(hd) + len(body), 1, 0, 0, 0, 0, 0, 0) + di + bd
    open(path, 'wb').write(w); print(path, len(w), 'bytes', n, 'glyphs', len(ks), 'pairs')
if __name__ == '__main__': build(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'ui', 'vale.woff'))
