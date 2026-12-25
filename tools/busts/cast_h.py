from brush import *
def varka(U):
    sk = skin((104, 132, 46), (.8, .9, .4)); sk['edge'] = bl(sk['base'], sk['D'], .62)
    F = Face(U, sk, blush=0, hollow=.7, brow=(16, 12, 8), brow_w=(17, 19, 7), socket=.95, bag=.9, lips=((66, 78, 30), (122, 134, 66)), lipk=(.8, .7), edge=.85, edge_col=sk['edge'], jawk=.30, nose_col=(134, 150, 60), frown=1, mouthline=(6, 6, 6)); f = F.f
    x = U["e2'"][0]; f.poly([(x - .028, .98), (x + .030, .98), (x + .024, .22), (x - .02, .26)], (222, 214, 190), .72, 2); hy = U["e2'"][1]; f.line([(x - .035, hy + .010), (x + .035, hy + .010)], (12, 8, 6), 1, 2, 8)
    p = U['c2']; f.line([off(p, -.05, .01), off(p, .03, -.055)], (54, 26, 18), .9, 1.2, [2, 5]); f.line([off(p, -.05, .018), off(p, .03, -.047)], (164, 150, 92), .8, 1, 2)
    F.done(); bald('skin', sk); throat(sk); ear(sk, (92, 70, 34)); eye((226, 120, 20), (206, 184, 130), r=.20); mouth('fangs', kind='fangs'); bone(col=(236, 220, 180)); bone('pads', (196, 182, 146)); leather(); hair('hair', (52, 38, 30)); fur(); cloth('chest', (70, 88, 34))
def isolde(U):
    sk = skin((206, 142, 94)); sk['edge'] = bl(sk['base'], sk['D'], .62)
    F = Face(U, sk, blush=.2, hollow=.35, bone=.6, socket=.55, brow=(60, 34, 14), brow_w=(6, 9, 3), liner=(3, 7, 9, 6), wing=1.1, bag=.2, fold=.3, lips=((136, 48, 38), (190, 84, 66)), edge=.85, edge_col=sk['edge'], jawk=.30, frown=.35, crease=.45, shade=.42); f = F.f
    for dx in (0, .050): p = U["c2"]; f.poly([off(p, dx - .040, .015), off(p, dx - .012, .020), off(p, dx - .045, -.115), off(p, dx - .066, -.105)], (30, 72, 34), .92, 1)
    F.done(.3); plain('skin', sk); ear(sk); eye((82, 150, 44), (214, 206, 184)); mouth(); goldband(); hair('hair', (204, 146, 46)); scalp_('hair2', (204, 146, 46)); leaf(); cloth('chest', (50, 78, 34))
def scalp_(n, c): scalp(n, c)
def brannoc(U):
    sk = skin((206, 124, 90)); sk['edge'] = bl(sk['base'], sk['D'], .62); red = (190, 74, 24)
    F = Face(U, sk, blush=.6, hollow=.3, brow=(170, 70, 26), brow_w=(20, 20, 9), brow_dy=0, socket=.9, bag=.9, lips=((110, 40, 34), (164, 76, 62)), edge=.85, edge_col=sk['edge'], nose_col=(204, 104, 76), nosek=.5, brim=.95, frown=.7)
    F.done(); plain('skin', sk); eye((78, 124, 164)); mouth(); bone(col=(218, 200, 160)); goldplate(); fur(col=(96, 78, 64)); padtex('pads', (92, 106, 132)); cloth('chest', (60, 66, 82)); braid('braid', red); hair('tache', dk(red, 1.12), root=.3)
    c = C(256, 256, red); hairs(c, [dk(red, k) for k in (.4, .6, .8, 1.05, 1.25, 1.5)], 900, .02, (2, 5)); c.im = c.im.filter(ImageFilter.GaussianBlur(1)); c.dot(.36, .6, .13, .3, (255, 170, 86), .6, 16); hairs(c, [dk(red, .3), dk(red, 1.6)], 120, .02, (2, 3)); c.grad([(.70, 0), (1, 1)], (52, 14, 6), k=.75); c.grad([(.62, 0), (1, 1)], (60, 16, 6), 'x', .7); c.save('tx/beard')
    h = steel(512, 256, [(.30, .10, (26, 32, 48), .92), (.70, .10, (24, 28, 44), .95), (.92, .1, (34, 40, 58), .8), (.43, .045, (226, 234, 246), .9), (.56, .03, (160, 178, 206), .75)], (88, 104, 134)); gold(h, .0, .30); gold(h, .30, .36)
    for i in range(14): h.poly([((i + .3) / 14, .10), ((i + .72) / 14, .10), ((i + .72) / 14, .21), ((i + .3) / 14, .21)], (34, 18, 10), .95, 1)
    h.grad([(.36, 0), (.40, .8), (.48, 0)], (12, 12, 20)); h.brush(900, 18, .3); h.save('tx/helm')
def tamsin(U):
    sk = skin((222, 154, 116)); sk['edge'] = bl(sk['base'], sk['D'], .62); sk['blush'] = (222, 106, 82)
    F = Face(U, sk, blush=.6, hollow=.15, bone=.45, socket=.5, brow=(126, 50, 18), brow_w=(10, 11, 4), liner=(3, 5, 6, 4), wing=0, bag=.15, fold=.15, lips=((156, 70, 58), (200, 108, 92)), edge=.85, edge_col=sk['edge'], jawk=.30, crease=.4, frown=.45, shade=.4, nose_col=(226, 120, 92)); f = F.f
    for _ in range(46): p = random.choice((U['c1'], U["c1'"], U['m3'])); f.dot(p[0] + random.gauss(0, .035), p[1] + random.gauss(-.02, .018), .0042, .0042, (150, 78, 48), .6, .6)
    red = (204, 78, 24); p = U["b2"]; f.line([off(p, .0, .10), off(p, .02, -.02), off(p, .035, -.20)], (120, 54, 40), .8, 1.2, [2, 5, 2]); f.line([off(p, -.005, .10), off(p, .014, -.02), off(p, .029, -.20)], (246, 196, 168), .95, .8, [1, 3, 1]); F.done(.28); plain('skin', sk); ear(sk, (210, 112, 88)); eye((74, 132, 70), (220, 212, 198)); mouth(); goldband(); goldplate(gem=(250, 220, 120)); hair('hair', red); scalp('hair2', red); braid('braid', red); padtex('pads', (92, 122, 168))
    def sun(c):
        for a in range(12): q = a * math.pi / 6; c.poly([(.5 + math.cos(q + e) * r, .30 + math.sin(q + e) * r * 2) for e, r in ((-.13, .055), (0, .125), (.13, .055))], (236, 178, 56), 1, .6)
        c.dot(.5, .30, .055, .11, (246, 196, 78), 1, 1)
    cloth('chest', (62, 92, 140), extra=sun); g = steel(256, 64, [(.3, .1, (30, 36, 54), .8), (.72, .1, (30, 36, 54), .9), (.43, .05, (236, 240, 248), .9)], (100, 120, 156)); gold(g, .72, 1); gold(g, 0, .16); g.save('tx/gorget')
def oriel(U):
    sk = skin((142, 88, 58)); sk['edge'] = bl(sk['base'], sk['D'], .62)
    F = Face(U, sk, blush=.15, hollow=.4, bone=.65, socket=.55, brow=(206, 196, 180), brow_w=(6, 8, 3), browk=.9, liner=(3, 8, 9, 6), wing=.8, bag=.2, fold=.25, lips=((112, 48, 38), (172, 88, 70)), edge=.85, edge_col=sk['edge'], jawk=.30, frown=0, crease=.45, shade=.45); f = F.f
    x, y = U['m1']; f.poly([(x, y + .085), (x + .016, y + .045), (x, y + .0), (x - .016, y + .045)], (250, 206, 96), 1, .8); f.line([(x - .003, y + .075), (x - .003, y + .015)], (255, 250, 210), .9, .8, 2)
    w = (206, 202, 200); F.done(.3); plain('skin', sk); eye((255, 206, 90), (255, 224, 140), glow=1, pupil=0); mouth(); goldband(); hair('hair', w); scalp('hair2', w); feather(); cloth('chest', (206, 198, 184)); h = C(256, 32, (255, 214, 104)); h.grad([(0, .8), (.5, 0), (1, .8)], (200, 128, 30)); h.poly([(.3, .3), (.7, .3), (.7, .8), (.3, .8)], (255, 252, 220), .9, 5); h.save('tx/halo')
def nyx(U):
    sk = skin((128, 24, 34), (1, .4, .45)); sk['edge'] = bl(sk['base'], sk['D'], .62); sk['HH'] = (255, 138, 112); sk['HI'] = (222, 78, 66)
    F = Face(U, sk, blush=0, hollow=.65, bone=.7, socket=.9, lid=(40, 6, 14), brow=(20, 8, 12), brow_w=(6, 9, 3), liner=(4, 8, 10, 7), wing=1.4, bag=.3, fold=.35, lips=((40, 8, 16), (92, 20, 30)), lipk=(1, 1), edge=.85, edge_col=sk['edge'], jawk=.30, frown=.6, nose_col=(196, 52, 46), crease=.5); f = F.f
    for t, g in (('', 1), ("'", -1)): p = U['e5' + t]; f.line([off(p, g * .012, -.008), off(p, g * .012, -.10)], (24, 4, 10), .95, .8, [5, 1])
    h = (52, 38, 48); F.done(.3); plain('skin', sk); ear(sk); eye((255, 176, 24), (30, 8, 14), r=.24, slit=1, pupil=.06, glow=.6); mouth('fangs', (226, 216, 196), 'fangs'); hair('hair', h); scalp('hair2', h); bone('horn', (124, 94, 78), 11); padtex('pads', (126, 106, 106), (150, 130, 126)); cloth('chest', (56, 28, 40), extra=lambda c: [c.line([(.5 + s * .06, .10 + i * .13), (.5 - s * .06, .20 + i * .13)], (176, 140, 116), .9, .8, 4) for i in range(4) for s in (1, -1)])
    w = C(256, 256, (122, 18, 30)); w.dot(.35, .5, .16, .5, (176, 40, 44), .7, 20); [w.line([(.5, 1), (x, 0)], (44, 6, 14), .95, 2, [8, 4]) for x in (.0, .25, .5, .75, 1)]; [w.line([(.49, 1), (x - .015, 0)], (212, 84, 72), .7, 1.5, [3, 2]) for x in (.0, .25, .5, .75, 1)]; w.grad([(.5, 0), (1, 1)], (30, 4, 12), k=.8); w.brush(400, 26, .4); w.save('tx/wing')
def brenna(U):
    sk = skin((112, 58, 54), (1, .6, .7)); sk['edge'] = bl(sk['base'], sk['D'], .62); sk['HI'] = (178, 98, 78); sk['HH'] = (240, 160, 108); sk['blush'] = (178, 62, 36)
    F = Face(U, sk, blush=.6, hollow=.1, bone=.8, socket=.6, brow=(26, 10, 10), brow_w=(7, 9, 4), liner=(4, 8, 9, 5), wing=.7, bag=.35, fold=.7, lips=((142, 44, 34), (196, 76, 50)), edge=.85, edge_col=sk['edge'], jawk=.30, frown=0, nose_col=(196, 84, 52), crease=.5); f = F.f
    def crack(q, k=1): f.line(q, (255, 92, 14), .75 * k, 5, 8); f.line(q, (255, 164, 40), 1 * k, 1, [2, 4, 3, 2, 1][:len(q)] + [2] * max(0, len(q) - 5)); f.line(q, (255, 240, 160), .9 * k, .7, 1)
    for t, g in (('', 1), ("'", -1)):
        c, j, h, b = U['c3' + t], U['j1' + t], U['j3' + t], U['b3' + t]; crack([off(c, -g * .02, .03), off(c, -g * .055, -.03), off(c, -g * .035, -.08), off(j, -g * .05, 0), off(h, g * .02, .03)]); crack([off(c, -g * .055, -.03), off(c, -g * .11, -.05)]); crack([off(b, 0, .13), off(b, -g * .03, .07), off(b, g * .01, .03)])
    x, y = U['m1']; crack([(x - .05, y + .20), (x - .02, y + .13), (x - .04, y + .08)])
    F.done(.35); plain('skin', sk); eye((250, 178, 44), (252, 224, 150), glow=.3); mouth('grin', (244, 228, 196), 'grin', (206, 70, 52)); throat(sk); goldband(); flame(); c = C(512, 256, (232, 92, 20)); hairs(c, [(150, 30, 8), (200, 56, 10), (255, 140, 30), (255, 200, 80)], 1300, .03, (3, 7)); c.im = c.im.filter(ImageFilter.GaussianBlur(1.5)); c.grad([(0, 1), (.2, 0)], (255, 190, 70), k=.8); c.save('tx/hair2'); cloth('chest', (176, 62, 22), extra=lambda c: [c.line([(.5 + s * .09, .10 + i * .2), (.5 - s * .09, .30 + i * .2)], (236, 186, 92), .9, 1, 6) for i in range(3) for s in (1, -1)])
    p = C(256, 128, (70, 36, 32)); [p.line([(random.random(), random.random()) for _ in range(3)], (255, 120, 24), .95, 1.5, [2, 5, 2]) for _ in range(12)]; p.poly([(0, 0), (1, 0), (1, .3), (0, .3)], (206, 168, 116), 1, 2); p.grad([(0, .8), (.2, 0)], (90, 54, 30)); p.brush(300, 20, .5); p.save('tx/pads')
def odo(U):
    sk = skin((224, 152, 108)); sk['edge'] = bl(sk['base'], sk['D'], .62); sk['blush'] = (226, 106, 80); o = (214, 104, 28)
    F = Face(U, sk, blush=.7, hollow=.1, bone=.5, socket=.40, brow=(190, 84, 22), brow_w=(13, 16, 7), liner=(3, 5, 5, 3), bag=.55, fold=.9, lips=((160, 74, 58), (196, 108, 84)), lipk=(.7, .7), edge=.85, edge_col=sk['edge'], jawk=.30, frown=.2, nose_col=(226, 104, 78), nosek=.5, shade=.42); f = F.f
    p = U['c2']; [f.dot(p[0] + random.gauss(-.01, .03), p[1] + random.gauss(-.05, .022), random.uniform(.008, .022), random.uniform(.006, .016), (46, 34, 30), .42, 3) for _ in range(16)]
    for _ in range(30): q = random.choice((U['c1'], U["c1'"])); f.dot(q[0] + random.gauss(0, .035), q[1] + random.gauss(-.03, .018), .0045, .0045, (166, 88, 52), .7, .6)
    F.done(.35); plain('skin', sk); ear(sk, (206, 104, 76)); eye((86, 142, 140), (234, 228, 212)); mouth('gap', (240, 230, 200), 'gap', (190, 76, 64)); hair('hairp', o, root=.4); scalp('hair2', o); leather(); cloth('chest', (110, 68, 38)); cloth('cloth', (214, 196, 156), w=256, h=128)
    goggle(); nose(sk, (226, 104, 78), .45)

def coat(c, col, box, n=2600, ln=26, down=1):
    d = ImageDraw.Draw(c.im); o = c.im.copy(); px = o.load(); cx, cy = box
    for _ in range(n): x, y = random.random() * (c.w - 1), random.random() * (c.h - 1); q = px[int(x), int(y)]; a = math.atan2(y - cy * c.h, x - cx * c.w) + random.gauss(0, .25); l = ln * random.uniform(.5, 1.1); d.line((x, y, x + math.cos(a) * l, y + math.sin(a) * l), fill=dk(q, random.choice((.72, .85, 1.12, 1.28))), width=random.choice((2, 3, 4, 5)))
    c.im = Image.blend(o, c.im, .55)
def pell(U):
    tan, W, K = (166, 108, 58), (232, 214, 180), (30, 16, 10); f = C(512, 512, tan); S = lambda t: (lambda *n: [U[k + t] if k + t in U else U[k] for k in n])
    f.grad([(.42, 0), (.62, .9), (1, 1)], (92, 52, 28), 'x', .55); x = U['p1'][0]
    for t, g in (('', 1), ("'", -1)):
        A = S(t); L = 1 if t else .6; f.poly(A('c1', 'c2', 'c3', 'j2', 'h2', 'j1', 'mc', 's1'), (112, 66, 34), .6, 10); f.poly(A('m7', 'u2', 'mc', 'j1', 'h2', 'm11', 'm9', 'm8'), W, .9, 8); f.poly(A('n3', 'n4', 'u2', 'mc', 's1'), W, .75, 7)
        f.poly(A('p2', 'b1', 'e1', 'n1', 'p3'), (112, 62, 32), .55, 7); f.poly(A('e1', 'e2', 'e3', 'e4', 'e5', 'e6'), K, 1, 7); f.line(A('e1', 'e2', 'e3', 'e4'), K, 1, 1.2, [7, 8, 8, 7]); f.line(A('e4', 'e5', 'e6', 'e1'), K, .95, 1.2, 5); f.line([off(A('e1')[0], 0, 0), off(A('e1')[0], -g * .02, -.03)], K, .9, 2, [7, 2])
        f.line([off(p, 0, .025) for p in A('b1', 'b2', 'b3')], W, .85 * (L + .2), 4, [5, 13, 5]); f.line([off(p, 0, -.012) for p in A('b1', 'b2', 'b3')], (70, 38, 20), .6, 4, 4); f.line([off(p, 0, -.02) for p in A('e6', 'e5')], (214, 164, 108), .7 * L, 4, 5)
        f.line(A('m7', 'u2', 'mc'), K, .95, 1.2, [4, 4, 3])
        f.poly(A('p4', 'n2', 'n3', 'n4', 'p6', 'p5'), K, 1, 2); f.dot(*off(A('n3')[0], -g * .012, .002), .011, .008, (0, 0, 0), 1, 1)
    f.line([U['p1'], U['p2'], U['p3']], (222, 168, 104), .7, 6, [8, 9, 5]); x, y = U['p5']; f.dot(x - .012, y + .012, .016, .007, (190, 176, 170), .9, 2); coat(f, tan, (x, 1 - y)); f.save('tx/face')
    eye((104, 58, 24), (84, 48, 30), r=.27, pupil=.15, ring=(24, 12, 8)); mouth(); ear(dict(base=tan, D=(214, 160, 128), DD=(120, 66, 46), HI=(210, 156, 98), HH=(236, 200, 150)), (222, 176, 146)); bone('antler', (206, 178, 132), 5); fur('ruff', (206, 190, 160)); leaf(); c = C(256, 128, tan); fur('pelt', (96, 62, 38))
def scallop(name, col, rows=8, n=9, w=256, h=256, rim=1.5):
    c = C(w, h, dk(col, .4))
    for r in range(rows + 1):
        for i in range(-1, n + 1):
            x, y = (i + .5 * (r % 2) + .5) / n, r / rows + .02; k = random.uniform(.8, 1.15); p = [(x - .5 / n, y + .9 / rows), (x - .46 / n, y + .25 / rows), (x, y - .35 / rows), (x + .46 / n, y + .25 / rows), (x + .5 / n, y + .9 / rows)]; c.poly(p, dk(col, k), 1, 1); c.line([p[1], p[2]], dk(col, rim), .9, 1, 3); c.line([p[2], p[3]], dk(col, .4), .8, 1, 3); c.line([(x, y + .7 / rows), p[2]], dk(col, 1.2), .6, 1, 2)
    c.brush(300, 18, .4); c.save('tx/' + name)
def quill(U):
    B, K = (62, 62, 104), (14, 12, 26); f = C(512, 512, B); 
    for r in range(15, -1, -1):
        for i in range(-1, 19):
            x, y = (i + .5 * (r % 2)) / 18, r / 15; k = random.uniform(.75, 1.2); p = [(x - .03, y + .06), (x - .028, y + .015), (x, y - .035), (x + .028, y + .015), (x + .03, y + .06)]; f.poly(p, dk(B, k), 1, 1); f.line(p[1:3], (128, 132, 184), .75, 1, 2.5); f.line(p[2:4], K, .8, 1, 3)
    f.grad([(.44, 0), (.62, .9), (1, 1)], (24, 22, 48), 'x', .6)
    for t, g in (('', 1), ("'", -1)):
        A = lambda *n: [U[k + t] if k + t in U else U[k] for k in n]; f.poly(A('b1', 'b2', 'b3', 'e4', 'e5', 'e6', 'e1'), K, .95, 6); f.line(A('e1', 'e2', 'e3', 'e4'), (6, 4, 10), 1, 1, 8); f.line(A('e4', 'e5', 'e6', 'e1'), (6, 4, 10), 1, 1, 6); f.line([off(p, 0, .012) for p in A('b1', 'b2', 'b3')], (118, 120, 176), .95 if t else .7, 2, [8, 13, 5]); f.line([off(p, 0, -.012) for p in A('b1', 'b2', 'b3')], K, 1, 2, 7); f.poly(A('r1', 'c1', 'g1', 'p4', 'p3'), K, .55, 10)
    f.poly([U["r1'"], U["b1'"], U['p2'], U['b1'], U['r1'], U['p3']], K, .9, 8); f.brush(1500, 22, .35, 1.4); f.save('tx/face')
    c = C(256, 256, (222, 154, 40)); c.poly([(.0, 0), (.22, 0), (.22, 1), (0, 1)], (150, 84, 20), .8, 9); c.poly([(.72, 0), (1, 0), (1, 1), (.72, 1)], (126, 66, 18), .9, 10); c.poly([(.36, 0), (.50, 0), (.50, 1), (.36, 1)], (255, 226, 130), .9, 7); c.grad([(.72, 0), (1, 1)], (70, 34, 16), k=.95); c.grad([(0, .9), (.35, 0)], (90, 46, 16)); [c.line([(random.random(), y), (random.random(), y - .1)], (120, 66, 20), .4, 1, 1.5) for y in [random.random() for _ in range(22)]]; c.poly([(.10, .80), (.18, .82), (.17, .70)], (40, 20, 10), .9, 2); c.poly([(.90, .80), (.82, .82), (.83, .70)], (40, 20, 10), .9, 2); c.brush(400, 24, .4, 1.5); c.save('tx/beak')
    eye((250, 186, 30), (250, 200, 60), r=.30, pupil=.095, ring=(150, 84, 10)); mouth(); scallop('down', B, 6, 8); feather('feather', (84, 88, 150)); feather('featherd', (56, 56, 98)); feather('cape', (112, 58, 136))
