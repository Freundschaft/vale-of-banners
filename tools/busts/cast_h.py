from brush import *
def varka(U):
    sk = skin((134, 146, 40), (.8, .9, .4)); sk['edge'] = bl(sk['base'], sk['D'], .62)
    F = Face(U, sk, blush=0, hollow=.7, brow=(16, 12, 8), brow_w=(17, 19, 7), socket=.6, bag=.9, lips=((66, 78, 30), (122, 134, 66)), lipk=(.8, .7), edge=.85, edge_col=sk['edge'], jawk=.30, nose_col=(134, 150, 60), frown=1, mouthline=(6, 6, 6)); f = F.f
    x = U["e2'"][0]; f.poly([(x - .028, .98), (x + .030, .98), (x + .020, U["n3'"][1]), (x - .018, U["n3'"][1] + .03)], (222, 214, 190), .72, 2); hy = U["e2'"][1]; f.line([(x - .035, hy + .010), (x + .035, hy + .010)], (12, 8, 6), 1, 2, 8)
    p = U['c2']; f.line([off(p, -.05, .01), off(p, .03, -.055)], (54, 26, 18), .9, 1.2, [2, 5]); f.line([off(p, -.05, .018), off(p, .03, -.047)], (164, 150, 92), .8, 1, 2)
    F.done(); bald('skin', sk); throat(sk); ear(sk, (92, 70, 34)); eye((226, 120, 20), (206, 184, 130), r=.20); mouth('fangs', kind='fangs'); bone(col=(255, 230, 172), dark=.6); bone('pads', (196, 182, 146)); leather('tie', (186, 104, 48)); silk('hair', (80, 54, 40)); fur(col=(74, 47, 33)); cloth('chest', (70, 88, 34))
def isolde(U):
    sk = skin((228, 156, 110)); sk['edge'] = bl(sk['base'], sk['D'], .62)
    F = Face(U, sk, blush=.2, hollow=.35, bone=.6, socket=.55, brow=(60, 34, 14), brow_w=(6, 9, 3), liner=(3, 7, 9, 6), wing=1.1, bag=.2, fold=.3, lips=((136, 48, 38), (190, 84, 66)), edge=.85, edge_col=sk['edge'], jawk=.30, frown=.15, crease=.45, shade=.42); f = F.f
    for dx in (0, .050): p = U["c2"]; f.poly([off(p, dx - .040, .015), off(p, dx - .012, .020), off(p, dx - .045, -.115), off(p, dx - .066, -.105)], (30, 72, 34), .92, 1)
    F.done(.3); plain('skin', sk); ear(sk, (206, 122, 82)); eye((82, 150, 44), (214, 206, 184)); mouth(); goldband(); silk('hair', (204, 142, 48)); scalp_('hair2', (186, 124, 40)); leaf('leaf', (92, 146, 40), (190, 216, 104)); cloth('chest', (50, 78, 34))
def scalp_(n, c): scalp(n, c)
def brannoc(U):
    sk = skin((224, 138, 98)); sk['edge'] = bl(sk['base'], sk['D'], .62); red = (186, 70, 24)
    F = Face(U, sk, blush=.6, hollow=.3, brow=(170, 70, 26), brow_w=(20, 20, 9), brow_dy=0, socket=.9, bag=.9, lips=((110, 40, 34), (164, 76, 62)), edge=.85, edge_col=sk['edge'], nose_col=(204, 104, 76), nosek=.5, brim=.95, frown=.7)
    F.done(); plain('skin', sk); eye((78, 124, 164)); mouth(); bone(col=(218, 200, 160)); goldplate(); nose(sk, (226, 104, 72), .5); fur(col=(96, 78, 64)); padtex('pads', (92, 106, 132)); cloth('chest', (60, 66, 82)); braid('braid', red); silk('tache', dk(red, 1.12))
    c = C(256, 256, red); hairs(c, [dk(red, k) for k in (.4, .6, .8, 1.05, 1.25, 1.5)], 900, .02, (2, 5)); c.im = c.im.filter(ImageFilter.GaussianBlur(1)); c.dot(.36, .6, .13, .3, (255, 170, 86), .6, 16); hairs(c, [dk(red, .3), dk(red, 1.6)], 36, .02, (2, 3)); c.grad([(.70, 0), (1, 1)], (52, 14, 6), k=.75); c.grad([(.62, 0), (1, 1)], (60, 16, 6), 'x', .7); c.save('tx/beard')
    h = steel(512, 256, [(.30, .10, (26, 32, 48), .92), (.70, .10, (24, 28, 44), .95), (.92, .1, (34, 40, 58), .8), (.43, .045, (226, 234, 246), .9), (.56, .03, (160, 178, 206), .75)], (88, 104, 134)); gold(h, .0, .30); gold(h, .30, .36)
    for i in range(14): h.poly([((i + .3) / 14, .10), ((i + .72) / 14, .10), ((i + .72) / 14, .21), ((i + .3) / 14, .21)], (34, 18, 10), .95, 1)
    h.grad([(.36, 0), (.40, .8), (.48, 0)], (12, 12, 20)); h.brush(900, 18, .3); h.save('tx/helm')
def tamsin(U):
    sk = skin((230, 150, 102)); sk['edge'] = bl(sk['base'], sk['D'], .62); sk['blush'] = (222, 106, 82)
    F = Face(U, sk, blush=.6, hollow=0, bone=.35, bridge=.45, socket=.5, brow=(126, 50, 18), brow_w=(10, 11, 4), liner=(3, 5, 6, 4), wing=0, bag=.15, fold=0, lips=((156, 70, 58), (200, 108, 92)), edge=.85, edge_col=sk['edge'], jawk=.30, crease=.15, frown=.1, shade=.4, nose_col=(226, 120, 92)); f = F.f
    for _ in range(12): p = random.choice((U['c1'], U["c1'"], U['m3'])); f.dot(p[0] + random.gauss(0, .035), p[1] + random.gauss(-.02, .018), .0042, .0042, (150, 78, 48), .6, .6)
    red = (178, 80, 34); F.done(.28); plain('skin', sk); ear(sk, (210, 112, 88)); eye((74, 132, 70), (220, 212, 198)); mouth(); goldband(); goldplate(gem=(250, 220, 120)); silk('hair', red); scalp('hair2', red); braid('braid', red); padtex('pads', (92, 122, 168))
    def sun(c):
        for a in range(12): q = a * math.pi / 6; c.poly([(.5 + math.cos(q + e) * r, .30 + math.sin(q + e) * r * 2) for e, r in ((-.13, .055), (0, .125), (.13, .055))], (236, 178, 56), 1, .6)
        c.dot(.5, .30, .055, .11, (246, 196, 78), 1, 1)
    cloth('chest', (62, 92, 140), extra=sun); g = steel(256, 64, [(.3, .1, (30, 36, 54), .8), (.72, .1, (30, 36, 54), .9), (.43, .05, (236, 240, 248), .9)], (100, 120, 156)); gold(g, .72, 1); gold(g, 0, .16); g.save('tx/gorget')
def oriel(U):
    sk = skin((196, 134, 92)); sk['edge'] = bl(sk['base'], sk['D'], .62)
    F = Face(U, sk, blush=.25, hollow=.35, bone=.6, bag=.1, fold=.15, lips=((104, 44, 32), (166, 84, 62)), lipk=(1, 1), edge=.85, edge_col=sk['edge'], jawk=.30, frown=0, crease=.35, shade=.40, nose_col=(206, 134, 96)); f = F.f
    x, y = U['m1']; f.poly([(x, y + .10), (x + .020, y + .055), (x, y + .005), (x - .020, y + .055)], (250, 206, 96), 1, .8); f.line([(x - .004, y + .09), (x - .004, y + .02)], (255, 250, 210), .9, .8, 2)
    w = (232, 224, 208); F.done(.25); plain('skin', sk); eye(); mouth(teeth=(74, 24, 20)); goldband(); silk('hair', w); scalp('hair2', w); feather('feather', (238, 226, 200)); h = C(64, 64, (255, 206, 84)); h.grad([(0, .8), (.5, 0), (1, .5)], (210, 140, 34)); h.save('tx/halo')
    def robe(c): c.poly([(.62, 1), (.76, 1), (.50, 0), (.30, 0)], (44, 84, 160), 1, 1); c.line([(.62, 1), (.30, 0)], (24, 44, 96), .9, 1, 3); [c.line([(x, 1), (x - .03, .5), (x + .01, 0)], (214, 158, 52), 1, .8, 4) for x in (.44, .54)]
    cloth('chest', (226, 214, 192), extra=robe)
def nyx(U):
    sk = skin((184, 52, 48), (1, .4, .45)); sk['edge'] = bl(sk['base'], sk['D'], .55); sk['HH'] = (255, 138, 104); sk['HI'] = (208, 78, 66)
    F = Face(U, sk, blush=0, hollow=.4, bone=.6, brow=(30, 12, 14), bag=.1, fold=.25, lips=((64, 10, 18), (112, 22, 30)), lipk=(1, .7), edge=.8, edge_col=sk['edge'], jawk=.28, frown=.3, nose_col=(228, 74, 58), crease=.4, shade=.42); f = F.f
    for t, g in (('', 1), ("'", -1)): p = U['e5' + t]; f.line([off(p, g * .020, -.012), off(p, g * .026, -.09), off(p, g * .018, -.15)], (92, 10, 20), .95, .8, [3, 5, 1])
    h = (92, 58, 48); F.done(.25); plain('skin', sk); ear(sk, (150, 26, 30)); eye(); mouth('fangs', (240, 230, 206), 'fangs'); silk('hair', h); scalp('hair2', h); bone('horn', (150, 108, 78), 9); t = C(16, 32, (246, 238, 214)); t.save('tx/tooth')
    padtex('pads', (158, 138, 122), (120, 100, 90))
    def lace(c):
        c.poly([(0, .74), (.3, .70), (.5, .62), (.7, .70), (1, .74), (1, 1), (0, 1)], sk['base'], 1, 1.5); c.line([(.5, 1), (.5, .66)], sk['D'], .7, 4, [3, 7]); c.line([(0, .74), (.3, .70), (.5, .62), (.7, .70), (1, .74)], (30, 14, 18), 1, 1, 5)
        for i in range(5): [c.line([(.5 + s * .05, .56 - i * .11), (.5 - s * .05, .47 - i * .11)], (206, 170, 136), 1, .8, 4) for s in (1, -1)]
    cloth('chest', (84, 44, 44), extra=lace)
    w = C(256, 256, (176, 30, 34)); w.dot(.35, .5, .16, .5, (222, 62, 52), .7, 20); [w.line([(.5, 1), (x, 0)], (70, 10, 18), .95, 2, [8, 4]) for x in (.0, .25, .5, .75, 1)]; [w.line([(.49, 1), (x - .015, 0)], (240, 104, 80), .7, 1.5, [3, 2]) for x in (.0, .25, .5, .75, 1)]; w.grad([(.5, 0), (1, 1)], (50, 6, 14), k=.7); w.brush(400, 26, .4); w.save('tx/wing')
def brenna(U):
    sk = skin((116, 62, 68), (1, .6, .75)); sk['edge'] = bl(sk['base'], sk['D'], .55); sk['HI'] = (158, 92, 92); sk['HH'] = (206, 136, 116); sk['blush'] = (150, 62, 60)
    F = Face(U, sk, blush=.5, hollow=.1, bone=.7, brow=(36, 14, 16), bag=.15, fold=.4, lips=((168, 34, 30), (206, 56, 42)), lipk=(1, 1), edge=.8, edge_col=sk['edge'], jawk=.28, frown=0, nose_col=(178, 92, 74), crease=.4, shade=.42); f = F.f
    def crack(q, k=1): f.line(q, (255, 92, 14), .75 * k, 5, 8); f.line(q, (255, 164, 40), 1 * k, 1, [2, 4, 3, 2, 1][:len(q)] + [2] * max(0, len(q) - 5)); f.line(q, (255, 240, 160), .9 * k, .7, 1)
    for t, g in (('', 1), ("'", -1)): c, j, h = U['c3' + t], U['j1' + t], U['j3' + t]; crack([off(c, -g * .02, .05), off(c, -g * .075, .0), off(c, -g * .045, -.07), off(j, -g * .06, 0), off(h, g * .03, .03)]); crack([off(c, -g * .075, .0), off(c, -g * .13, .015)])
    for t, g in (('', 1), ("'", -1)): j = U['j0' + t]; k = U['g1' + t]; crack([off(j, g * .05, -.02), off(j, g * .02, -.07), off(k, g * .05, .0), off(k, g * .01, -.06)], .9)
    x, y = U['m1']; crack([(x - .09, y + .16), (x - .04, y + .10), (x + .02, y + .13), (x + .07, y + .07)])
    F.done(.3); plain('skin', sk); eye(); mouth('grin', (255, 240, 208), 'grin', (222, 74, 52)); throat(sk); goldband(); flame('flame', ((216, 62, 10), (244, 104, 16), (255, 168, 40), (255, 226, 120))); iv = C(64, 128, (250, 214, 140)); iv.poly([(0, 0), (.4, 0), (.4, 1), (0, 1)], (255, 244, 204), .9, 6); iv.poly([(.62, 0), (1, 0), (1, 1), (.62, 1)], (206, 130, 62), .8, 8); iv.grad([(.6, 0), (1, 1)], (214, 110, 40), k=.8); iv.save('tx/ivory'); c = C(512, 256, (232, 92, 20)); hairs(c, [(150, 30, 8), (200, 56, 10), (255, 140, 30), (255, 200, 80)], 1300, .03, (3, 7)); c.im = c.im.filter(ImageFilter.GaussianBlur(1.5)); c.grad([(0, 1), (.2, 0)], (255, 190, 70), k=.8); c.save('tx/hair2'); cloth('chest', (198, 70, 26), extra=lambda c: [c.line([(.5 + s * .09, .10 + i * .2), (.5 - s * .09, .30 + i * .2)], (240, 190, 92), .9, 1, 6) for i in range(3) for s in (1, -1)])
    p = C(256, 128, (86, 46, 44)); [p.line([(random.random(), random.random()) for _ in range(3)], (255, 130, 28), .95, 1.5, [2, 5, 2]) for _ in range(12)]; p.poly([(0, 0), (1, 0), (1, .3), (0, .3)], (222, 178, 120), 1, 2); p.grad([(0, .8), (.2, 0)], (110, 64, 34)); p.brush(300, 20, .5); p.save('tx/pads')
def odo(U):
    sk = skin((242, 162, 108)); sk['edge'] = bl(sk['base'], sk['D'], .55); sk['blush'] = (234, 106, 78); o = (232, 108, 26)
    F = Face(U, sk, blush=.8, hollow=0, bone=.6, bag=.2, fold=1, lips=((176, 78, 60), (214, 120, 92)), lipk=(.6, .6), edge=.8, edge_col=sk['edge'], jawk=.28, frown=0, shade=.36, bridge=.2, crease=.3); f = F.f
    p = U['c2']; [f.dot(p[0] + random.gauss(.02, .022), p[1] + random.gauss(-.02, .035), random.uniform(.008, .020), random.uniform(.008, .020), (52, 38, 34), .42, 3) for _ in range(18)]
    for _ in range(30): q = random.choice((U['c1'], U["c1'"])); f.dot(q[0] + random.gauss(0, .035), q[1] + random.gauss(-.0, .02), .0050, .0050, (190, 92, 54), .8, .6)
    F.done(.3); plain('skin', sk); ear(sk, (222, 106, 76)); eye(); mouth('gap', (252, 244, 220), 'gap', (214, 82, 66)); silk('hairp', o); scalp('hair2', o); leather(); cloth('cloth', (226, 206, 164), w=256, h=128)
    def bib(c): [c.poly([(a, 0), (b, 0), (b, 1), (a, 1)], (46, 92, 152), 1, 2) for a, b in ((0, .20), (.80, 1))]; c.poly([(.32, 0), (.68, 0), (.66, .42), (.34, .42)], (132, 74, 36), 1, 1); [c.line([(.36 + i * .05, .34), (.385 + i * .05, .34)], (240, 206, 140), 1, .6, 4) for i in range(6)]
    cloth('chest', (226, 206, 164), extra=bib); goggle((30, 104, 92), (212, 146, 44)); nose(sk, (250, 128, 84), .8)
def coat(c, col, box, n=2600, ln=26, down=1):
    d = ImageDraw.Draw(c.im); o = c.im.copy(); px = o.load(); cx, cy = box
    for _ in range(n): x, y = random.random() * (c.w - 1), random.random() * (c.h - 1); q = px[int(x), int(y)]; a = math.atan2(y - cy * c.h, x - cx * c.w) + random.gauss(0, .25); l = ln * random.uniform(.5, 1.1); d.line((x, y, x + math.cos(a) * l, y + math.sin(a) * l), fill=dk(q, random.choice((.72, .85, 1.12, 1.28))), width=random.choice((2, 3, 4, 5)))
    c.im = Image.blend(o, c.im, .55)
def pell(U):
    tan, W, K = (196, 124, 62), (246, 230, 198), (36, 18, 10); f = C(512, 512, tan); S = lambda t: (lambda *n: [U[k + t] if k + t in U else U[k] for k in n])
    f.grad([(.42, 0), (.62, .9), (1, 1)], (122, 70, 34), 'x', .45)
    for t, g in (('', 1), ("'", -1)):
        A = S(t); L = 1 if t else .6; f.poly(A('c1', 'c2', 'c3', 'j2', 'h2', 'j1', 'mc', 's1'), (146, 84, 40), .5, 10); f.poly(A('m7', 'u2', 'mc', 'j1', 'h2', 'm11', 'm9', 'm8'), W, .9, 8); f.poly(A('n3', 'n4', 'u2', 'mc', 's1'), W, .8, 7)
        f.poly(A('e1', 'e2', 'e3', 'e4', 'e5', 'e6'), K, 1, 6); f.line(A('e1', 'e2', 'e3', 'e4'), K, 1, 1.2, [6, 9, 9, 7]); f.line(A('e4', 'e5', 'e6', 'e1'), K, .95, 1.2, 4); f.line([off(A('e1')[0], 0, 0), off(A('e1')[0], -g * .02, -.03)], K, .9, 2, [6, 2]); f.line([A('e4')[0], off(A('e4')[0], g * .03, .02)], K, 1, 1, [6, 1])
        q = A('b1', 'b2', 'b3'); f.line([off(q[0], -g * .004, .075), off(q[1], 0, .035), off(q[2], 0, .0)], K, .5, 4, [34, 28, 8]); f.line([off(q[0], -g * .004, .10), off(q[1], 0, .045), off(q[2], 0, .005)], W, 1, 1.5, [30, 24, 5])
        f.line(A('m7', 'u2', 'mc'), K, .95, 1.2, [4, 4, 4]); m = A('mc')[0]; f.line([m, off(m, g * .035, .035)], K, .9, 1.2, [4, 1])
        f.poly(A('p4', 'n2', 'n3', 'n4', 'p6', 'p5'), K, 1, 2); f.dot(*off(A('n3')[0], -g * .012, .002), .011, .008, (0, 0, 0), 1, 1)
    f.line([U['p1'], U['p2'], U['p3']], (238, 186, 116), .7, 6, [8, 9, 5]); x, y = U['p5']; f.dot(x - .012, y + .012, .016, .007, (200, 186, 180), .9, 2); coat(f, tan, (x, 1 - y)); f.save('tx/face')
    eye((126, 62, 20), (255, 250, 236), r=.25, pupil=.13, ring=(40, 18, 8)); mouth(); ear(dict(base=tan, D=(220, 164, 122), DD=(140, 78, 50), HI=(226, 170, 104), HH=(244, 208, 156)), (232, 178, 140)); bone('antler', (222, 186, 132), 4); silk('ruff', (206, 184, 146)); w = C(256, 128, (200, 178, 142)); [w.line([(x, 1.05), (x + .06, .6), (x + .16, -.05)], q, .8, 5, [3, 9, 6]) for i in range(9) for x, q in ((i / 8 - .1, (112, 88, 62)), (i / 8 - .055, (244, 228, 196)))]; w.save('tx/wool'); leaf('leaf', (112, 162, 44), (206, 226, 120)); fur('pelt', (182, 112, 56))
    c = C(128, 64, (206, 44, 28)); [c.dot(x, y, .05, .09, (250, 236, 214), 1, 1) for x, y in ((.1, .7), (.3, .5), (.48, .75), (.66, .5), (.86, .7))]; c.poly([(0, 0), (1, 0), (1, .36), (0, .36)], (236, 214, 180), 1, 2); c.save('tx/cap')
def scallop(name, col, rows=8, n=9, w=256, h=256, rim=1.5):
    c = C(w, h, dk(col, .4))
    for r in range(rows + 1):
        for i in range(-1, n + 1):
            x, y = (i + .5 * (r % 2) + .5) / n, r / rows + .02; k = random.uniform(.8, 1.15); p = [(x - .5 / n, y + .9 / rows), (x - .46 / n, y + .25 / rows), (x, y - .35 / rows), (x + .46 / n, y + .25 / rows), (x + .5 / n, y + .9 / rows)]; c.poly(p, dk(col, k), 1, 1); c.line([p[1], p[2]], dk(col, rim), .9, 1, 3); c.line([p[2], p[3]], dk(col, .4), .8, 1, 3); c.line([(x, y + .7 / rows), p[2]], dk(col, 1.2), .6, 1, 2)
    c.brush(300, 18, .4); c.save('tx/' + name)
def quill(U):
    B, K = (100, 100, 136), (14, 12, 26); f = C(512, 512, B); 
    for r in range(15, -1, -1):
        for i in range(-1, 19):
            x, y = (i + .5 * (r % 2)) / 18, r / 15; k = random.uniform(.75, 1.2); p = [(x - .03, y + .06), (x - .028, y + .015), (x, y - .035), (x + .028, y + .015), (x + .03, y + .06)]; f.poly(p, dk(B, k), 1, 1); f.line(p[1:3], (128, 132, 184), .75, 1, 2.5); f.line(p[2:4], K, .8, 1, 3)
    f.grad([(.44, 0), (.62, .9), (1, 1)], (24, 22, 48), 'x', .6)
    for t, g in (('', 1), ("'", -1)):
        A = lambda *n: [U[k + t] if k + t in U else U[k] for k in n]; f.poly(A('b1', 'b2', 'b3', 'e4', 'e5', 'e6', 'e1'), K, .95, 6); f.line(A('e1', 'e2', 'e3', 'e4'), (6, 4, 10), 1, 1, 8); f.line(A('e4', 'e5', 'e6', 'e1'), (6, 4, 10), 1, 1, 6); f.line([off(p, 0, .012) for p in A('b1', 'b2', 'b3')], (118, 120, 176), .95 if t else .7, 2, [8, 13, 5]); f.line([off(p, 0, -.012) for p in A('b1', 'b2', 'b3')], K, 1, 2, 7); f.poly(A('r1', 'c1', 'g1', 'p4', 'p3'), K, .55, 10)
    f.poly([U["r1'"], U["b1'"], U['p2'], U['b1'], U['r1'], U['p3']], K, .9, 8); f.brush(1500, 22, .35, 1.4); f.save('tx/face')
    c = C(256, 256, (248, 190, 46)); c.poly([(.0, 0), (.22, 0), (.22, 1), (0, 1)], (222, 150, 30), .8, 9); c.poly([(.72, 0), (1, 0), (1, 1), (.72, 1)], (206, 128, 26), .8, 10); c.poly([(.36, 0), (.50, 0), (.50, 1), (.36, 1)], (255, 236, 140), .9, 7); c.grad([(.72, 0), (1, 1)], (150, 86, 24), k=.8); c.grad([(0, .9), (.35, 0)], (140, 80, 20), k=.7); [c.line([(random.random(), y), (random.random(), y - .1)], (120, 66, 20), .4, 1, 1.5) for y in [random.random() for _ in range(22)]]; c.poly([(.10, .80), (.18, .82), (.17, .70)], (40, 20, 10), .9, 2); c.poly([(.90, .80), (.82, .82), (.83, .70)], (40, 20, 10), .9, 2); c.brush(400, 24, .4, 1.5); c.save('tx/beak')
    eye((255, 206, 40), (255, 214, 70), r=.30, pupil=.10, slit=1, ring=(190, 110, 14)); mouth(); scallop('down', B, 6, 8); feather('feather', (112, 108, 164)); feather('featherd', (86, 86, 130)); feather('cape', (128, 78, 142))
