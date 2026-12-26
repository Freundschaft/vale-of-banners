from cast_h import *
def E(sk, k=.62): sk['edge'] = bl(sk['base'], sk['D'], k); return sk
def face(U, sk, edge=None, **o): o.setdefault('jawk', .3); return Face(U, sk, edge=edge or .85, edge_col=sk.get('edge'), **o)
W, STEEL, GOLD, RED, BLUE = (196, 190, 178), (112, 118, 132), (186, 124, 32), (150, 30, 28), (46, 86, 164)
def sun(x=.5, y=.30, k=1):
    def f(c):
        for a in range(12): q = a * math.pi / 6; c.poly([(x + math.cos(q + e) * r * k, y + math.sin(q + e) * r * 2 * k) for e, r in ((-.13, .055), (0, .125), (.13, .055))], (236, 178, 56), 1, .6)
        c.dot(x, y, .055 * k, .11 * k, (246, 196, 78), 1, 1)
    return f
def helm(col=STEEL, trim=GOLD, w=512, y=.15, stripe=1):
    h = steel(w, 256, [(.31, .10, dk(col, .27), .92), (.70, .10, dk(col, .24), .95), (.92, .1, dk(col, .35), .8), (.43, .04, bl(dk(col, 2.2), (255, 255, 250), .5), .95), (.57, .03, dk(col, 1.7), .75), (.24, .025, dk(col, 1.8), .6)], col); gold(h, 0, y, trim); h.grad([(y, .0), (y + .02, .85), (y + .12, 0)], (12, 12, 18))
    if stripe: h.poly([(.468, y), (.532, y), (.53, 1), (.47, 1)], (22, 16, 14), .9, 1.5); h.poly([(.474, y), (.526, y), (.524, 1), (.476, 1)], dk(trim, 1.05), 1, .6); h.poly([(.482, y), (.498, y), (.497, 1), (.484, 1)], (255, 226, 130), .9, 1.5)
    for i in range(20): x = (i + .5) / 20; h.dot(x, y + .06, .008, .016, (14, 13, 18), .9, 1); h.dot(x - .001, y + .065, .005, .010, (214, 216, 224), .95, .8)
    h.brush(700, 16, .25); h.save('tx/helm')
def plate(col=STEEL, trim=GOLD):
    p = steel(128, 256, [(.75, .22, dk(col, .27), .85), (.30, .10, bl(dk(col, 2.1), (255, 255, 250), .5), .85)], col); p.line([(0, 0), (1, 0)], trim, 1, 1, 22); p.line([(.98, 0), (.98, 1)], trim, 1, 1, 14); p.line([(.90, 0), (.90, 1)], (24, 16, 12), .9, 1, 2); p.line([(0, .06), (1, .06)], (24, 16, 12), .9, 1, 2); p.grad([(.8, 0), (1, 1)], (10, 10, 16)); [p.dot(.5, y, .035, .018, (20, 18, 24), 1, 1) or p.dot(.49, y + .003, .022, .011, (220, 222, 230), 1, .8) for y in (.25, .6)]; p.brush(260, 20, .35); p.save('tx/plate')
def beard(col, root=.75):
    c = C(256, 256, col); hairs(c, [dk(col, k) for k in (.5, .68, .85, 1.0, 1.15, 1.3)], 520, .04, (3, 10)); c.im = c.im.filter(ImageFilter.GaussianBlur(1.8)); c.dot(.36, .6, .13, .3, bl(dk(col, 1.5), (255, 250, 230), .4), .55, 16); hairs(c, [dk(col, .35), dk(col, 1.4)], 70, .04, (2, 3)); c.grad([(.74, 0), (1, 1)], dk(col, .25), k=root); c.grad([(.62, 0), (1, 1)], dk(col, .25), 'x', .7); c.save('tx/beard')
def sling(U):
    sk = E(skin((206, 140, 98))); F = face(U, sk, blush=.4, hollow=.25, socket=.6, brow=(74, 40, 20), brow_w=(9, 11, 4), bag=.3, fold=.3, lips=((136, 64, 50), (184, 104, 82)), brim=.45, frown=.3); f = F.f; p = U["c2'"]; f.poly([off(p, .0, -.01), off(p, .06, .0), off(p, .055, -.035), off(p, -.005, -.045)], (52, 76, 34), .8, 1.2); F.done(.3)
    eye((104, 96, 50)); mouth(); cowl((58, 98, 40)); hair('hair', (96, 54, 26)); cloth('chest', (58, 92, 40)); bone('pads', (150, 98, 52), 4)
def lancer(U):
    sk = E(skin((206, 138, 100))); F = face(U, sk, hollow=.55, brow=(150, 104, 48), brow_w=(11, 13, 5), stubble=.35, lips=((130, 58, 46), (176, 98, 78)), brim=.75, frown=.6); F.done(.35); plain('skin', sk); eye((92, 128, 150)); mouth(); helm((170, 172, 178)); plate((170, 172, 178)); hair('hair', (184, 132, 62)); feather('plume', (44, 88, 178)); padtex('pads', (172, 172, 176)); cloth('chest', BLUE, extra=sun())
def priest(U):
    sk = E(skin((208, 150, 118))); F = face(U, sk, blush=.35, hollow=.85, brow=(206, 200, 190), brow_w=(9, 12, 6), browk=.9, bag=1, fold=1, lips=((140, 80, 66), (178, 112, 92)), brim=.55, frown=.4, socket=.65); f = F.f; x, y = U['m1']
    for i in range(3): f.line([(x - .10, y + .05 + i * .03), (x, y + .062 + i * .03), (x + .10, y + .05 + i * .03)], sk['D'], .8, 1.5, [1, 4, 1])
    for t, g in (('', 1), ("'", -1)): p = U['e4' + t]; [f.line([off(p, g * .012, 0), off(p, g * .045, d)], sk['D'], .8, 1.2, [3, 1]) for d in (.02, -.002, -.024)]
    F.done(); plain('skin', sk); eye((128, 110, 70)); mouth(); g = (178, 172, 164); hair('hair', g); beard(g); goldband(); cloth('chest', (202, 194, 178))
    m = C(512, 512, (204, 196, 178)); m.grad([(0, .7), (.28, 0), (.62, 0), (.86, .95), (1, 1)], (82, 70, 62), 'x', .85); m.poly([(.36, 0), (.45, 0), (.45, 1), (.36, 1)], (255, 252, 238), .6, 12); m.poly([(0, 0), (1, 0), (1, 1), (0, 1)], (0, 0, 0), 0); gold(m, .70, 1); m.poly([(.465, 0), (.535, 0), (.535, .7), (.465, .7)], (40, 22, 12), .8, 2); m.poly([(.473, 0), (.527, 0), (.527, .7), (.473, .7)], (214, 152, 48), 1, 1); sun(.5, .42, 1.0)(m); m.brush(900, 26, .35, 1.5); m.save('tx/mitre')
def storm(U):
    sk = E(skin((182, 124, 100))); F = face(U, sk, blush=.3, hollow=.8, brow=(190, 194, 204), browk=.6, bag=1, fold=1, lips=((110, 56, 50), (150, 90, 76)), brim=.75, frown=1, socket=.95); F.done(); plain('skin', sk); eye((120, 206, 255), (150, 206, 236), glow=.7); mouth(); w = (186, 188, 196); hair('hair', w); beard(w); cloth('chest', (40, 74, 150))
    h = C(512, 512, (40, 78, 160)); h.grad([(.18, 0), (.32, .9), (.42, 0)], (12, 22, 62), 'x'); h.grad([(.58, 0), (.76, .95), (.9, .3)], (10, 18, 54), 'x'); h.poly([(.42, 0), (.50, 0), (.49, 1), (.44, 1)], (128, 176, 240), .6, 12); [h.line([(random.random(), y), (random.random(), y - .04)], (14, 26, 72), .6, 5, [3, 8, 3][:2]) for y in (.55, .66, .78, .9)]; gold(h, .17, .26); gold(h, 0, .03); h.grad([(.26, 0), (.27, .8), (.34, 0)], (8, 12, 40))
    for x, y in ((.40, .42), (.56, .52), (.30, .6), (.66, .38), (.47, .72)): h.poly([(x + math.cos(a * math.pi / 4) * (.022 if a % 2 == 0 else .008), y + math.sin(a * math.pi / 4) * (.022 if a % 2 == 0 else .008)) for a in range(8)], (226, 236, 255), .95, .8)
    h.brush(1000, 30, .4); h.save('tx/hat'); u = C(256, 64, (14, 20, 44)); u.brush(200, 20, .4); u.save('tx/under')
def ward(U):
    sk = E(skin((118, 70, 46))); F = face(U, sk, blush=0, hollow=.45, brow=(20, 12, 8), brow_w=(12, 14, 6), stubble=.25, lips=((78, 38, 32), (132, 74, 62)), brim=.8, frown=.6); F.done(); plain('skin', sk); eye((110, 74, 36), (196, 184, 166)); mouth(); helm((196, 146, 48), (150, 154, 166)); plate((172, 174, 182)); goldband(); goldplate(); padtex('pads', (204, 152, 52), (170, 172, 180)); cloth('chest', (196, 188, 170), extra=lambda c: (c.dot(.5, .3, .09, .18, (60, 40, 20), 1, 2), c.dot(.5, .3, .08, .16, (206, 146, 44), 1, 1), c.dot(.5, .3, .05, .10, (130, 206, 244), 1, 1.5)))
def kite(U):
    sk = E(skin((216, 146, 108))); F = face(U, sk, blush=.6, hollow=.55, brow=(66, 42, 26), brow_w=(8, 11, 5), lips=((140, 66, 54), (184, 104, 84)), frown=.2, bag=.6, nose_col=(224, 96, 72), nosek=.7, stubble=.25); F.done(.35); plain('skin', sk); eye((96, 72, 40)); mouth(); leather('cap', (122, 72, 38)); leather('leather', (74, 44, 26)); goggle((46, 88, 128)); hair('hair', (78, 48, 28)); cowl(BLUE, 'scarf', (224, 214, 190)); cloth('chest', (120, 76, 42))
def bombard(U):
    sk = E(skin((188, 116, 84))); F = face(U, sk, blush=.6, hollow=.2, brow=(26, 18, 14), brow_w=(20, 22, 11), stubble=.9, lips=((116, 52, 42), (158, 86, 68)), brim=.6, frown=.7, bag=.9); f = F.f
    for _ in range(40): t = random.choice(('c2', "c2'", 'j0', 'm1', "b3'")); p = U[t]; f.dot(p[0] + random.gauss(0, .035), p[1] + random.gauss(0, .035), random.uniform(.008, .03), random.uniform(.008, .022), (22, 18, 18), .4, 3)
    F.done(); nose(sk, k=.5); eye((86, 66, 44)); mouth('gap', (214, 190, 130), 'gap'); cowl((62, 92, 42)); cloth('chest', (62, 88, 40)); padtex('pads', (134, 84, 44), (84, 88, 98)); b = steel(256, 256, [(.3, .12, (12, 13, 18), .9), (.72, .12, (12, 13, 18), .95), (.43, .04, (196, 202, 214), .9)], (62, 66, 76)); gold(b, .70, .86); b.brush(400, 20, .4); b.save('tx/barrel')
def kestrel(U):
    sk = E(skin((210, 142, 102))); F = face(U, sk, blush=.4, hollow=.35, bone=.6, brow=(70, 40, 22), brow_w=(6, 9, 3), liner=(3, 7, 9, 5), wing=.7, bag=.2, fold=.25, lips=((140, 58, 50), (192, 98, 82)), brim=.7, frown=.5, crease=.4, socket=.65); f = F.f
    for t, g in (('', 1), ("'", -1)): p = U['c2' + t]; f.poly([off(p, -g * .03, .0), off(p, g * .045, .02), off(p, g * .045, -.005), off(p, -g * .02, -.03)], BLUE, .8, 1.2)
    F.done(.3); plain('skin', sk); eye((190, 130, 40)); mouth(); helm((204, 150, 48), (150, 100, 30), stripe=0); feather('feather', (138, 88, 48), (230, 206, 160)); hair('hair', (104, 62, 32)); padtex('pads', (204, 152, 52)); cloth('chest', BLUE, extra=sun())
    b = C(256, 128, (220, 160, 48)); b.poly([(.3, 0), (.48, 0), (.48, 1), (.3, 1)], (255, 240, 160), .8, 6); b.poly([(.7, 0), (1, 0), (1, 1), (.7, 1)], (104, 58, 18), .85, 8); b.grad([(0, .9), (.35, 0)], (60, 34, 14)); b.dot(.25, .62, .05, .12, (30, 16, 10), 1, 2); b.dot(.75, .62, .05, .12, (30, 16, 10), 1, 2); b.brush(200, 20, .3); b.save('tx/bill')
def thornling(U):
    sk = E(skin((112, 140, 48), (.8, .9, .4))); F = face(U, sk, blush=0, hollow=.3, brow=(44, 58, 20), brow_w=(12, 14, 7), socket=.85, bag=.8, lips=((70, 84, 28), (128, 142, 58)), liner=(4, 6, 6, 4), nose_col=(150, 160, 60), frown=.8, fold=1); f = F.f
    for _ in range(26): x, y = random.gauss(.5, .16), random.uniform(.25, .9); f.dot(x, y, random.uniform(.006, .018), random.uniform(.006, .014), (54, 78, 24), .55, 2)
    F.done(); bald('skin', sk); eye((244, 206, 30), (246, 214, 70), slit=1, r=.23, pupil=.08); mouth('fangs', (226, 214, 170), 'fangs'); leaf('ear', (96, 124, 40), (190, 200, 100)); cloth('cloth', RED, w=256, h=64); bone('thorn', (188, 40, 32), 3); leaf(col=(84, 116, 36)); cloth('chest', (74, 92, 34))
def boar(U):
    sk = E(skin((150, 92, 58))); F = face(U, sk, blush=.2, hollow=.65, brow=(24, 14, 10), brow_w=(16, 17, 7), stubble=.6, socket=.95, lips=((88, 42, 34), (138, 80, 62)), brim=.8, frown=1); f = F.f
    for t in ('', "'"): p = U['c2' + t]; f.line([off(p, -.045, .0), off(p, .045, -.012)], (176, 34, 28), .9, 1.5, [8, 5]); f.line([off(p, -.04, -.035), off(p, .035, -.045)], (176, 34, 28), .85, 1.5, [7, 4])
    F.done(); plain('skin', sk); eye((190, 110, 30), (196, 178, 140)); mouth('fangs', (214, 196, 150), 'fangs'); bone('tusk', (232, 214, 170)); fur(col=(86, 58, 38)); cloth('chest', RED)
    c = C(512, 256, (214, 198, 160)); c.grad([(.58, 0), (.78, .9), (1, .6)], (96, 74, 50), 'x', .85); c.poly([(.40, .1), (.47, .1), (.47, 1), (.42, 1)], (255, 248, 224), .7, 9); c.grad([(0, .95), (.16, 0)], (52, 34, 22)); [c.line([(x, y), (x + random.uniform(-.03, .03), y - .12), (x + random.uniform(-.05, .05), y - .22)], (84, 60, 40), .85, .8, [1, 3, 1]) for x, y in [(random.random(), random.uniform(.3, 1)) for _ in range(16)]]; c.brush(500, 18, .4); c.save('tx/skull')
    s = C(256, 256, (218, 202, 164)); s.poly([(.36, 0), (.48, 0), (.48, 1), (.36, 1)], (255, 250, 228), .7, 8); s.poly([(.74, 0), (1, 0), (1, 1), (.74, 1)], (90, 68, 46), .8, 9); [s.dot(x, .72, .07, .13, (20, 10, 8), 1, 2.5) for x in (.20, .80)]; [s.dot(x, .20, .05, .06, (28, 14, 10), 1, 2) for x in (.36, .64)]; s.line([(.5, 1), (.5, .3)], (182, 32, 26), .9, 1.5, [16, 5]); s.brush(300, 18, .35); s.save('tx/snout')
def strider(U):
    sk = E(skin((128, 134, 82), (.85, .9, .6))); F = face(U, sk, blush=0, hollow=.65, brow=(30, 24, 18), brow_w=(8, 11, 4), bag=.6, lips=((84, 66, 44), (132, 116, 74)), frown=.4, nose_col=(150, 130, 78)); f = F.f
    for t, g in (('', 1), ("'", -1)):
        p = U['c2' + t]; [f.dot(p[0] - g * (.03 - i * .022), p[1] - .012 - i * .010, .0075, .0075, (232, 224, 200), .95, .8) for i in range(4)]
    a, b_ = U['m9'], U['m10']; f.line([off(a, 0, -.01), b_], (232, 224, 200), .85, 1.2, 6); F.done(); plain('skin', sk); ear(sk, (104, 86, 56)); eye((224, 150, 40)); mouth('fangs', (214, 200, 160), 'fangs'); h = (58, 38, 30); hair('hair', h); scalp('hair2', h); braid('braid', h); cloth('cloth', RED, w=256, h=64); feather('feather', (178, 38, 32)); fur(col=(118, 84, 54)); cloth('chest', RED)
def hex(U):
    sk = E(dict(base=(206, 192, 158), D=(110, 86, 60), DD=(30, 18, 16), HI=(236, 224, 194), HH=(255, 250, 230), blush=(190, 172, 136)), .8); F = face(U, sk, blush=0, hollow=.9, bone=.95, browk=0, socket=1, bag=.6, fold=.5, lips=((60, 40, 34), (150, 130, 100)), lipk=(.6, .3), liner=(8, 11, 11, 8), under=(8, 8, 8, 8), nosek=0, frown=1, brim=.5, nostril=1); f = F.f; x, y = U['m1']
    f.poly([(x, y + .30), (x + .022, y + .05), (x, y - .10), (x - .022, y + .05)], (150, 26, 30), .95, 1.2); m = U['m7']
    for i in range(-4, 5): f.line([(m[0] + i * .016, m[1] + .03), (m[0] + i * .017, m[1] - .03)], (36, 22, 18), .9, .8, [1, 3, 1][:2])
    for _ in range(9): a, b_ = random.gauss(.5, .12), random.uniform(.3, .85); f.line([(a, b_), (a + random.uniform(-.03, .03), b_ - .05), (a + random.uniform(-.05, .05), b_ - .1)], (70, 48, 36), .9, .7, [1, 2.5, 1])
    for t, g in (('', 1), ("'", -1)): p = U['e5' + t]; f.line([off(p, 0, -.02), off(p, g * .006, -.13)], (150, 26, 30), .9, 1.2, [9, 2])
    F.done(.35); eye((190, 110, 255), (70, 24, 110), glow=.95, pupil=0); mouth(); cowl((38, 32, 44), trim=(146, 30, 32)); bone('antler', (204, 186, 146), 4); cloth('chest', (42, 34, 48)); feather('collar', (52, 42, 60), (168, 36, 36))
def rot(U):
    sk = E(skin((104, 124, 70), (.85, .9, .6))); F = face(U, sk, blush=0, hollow=.7, browk=0, socket=.9, bag=1, fold=1, lips=((70, 74, 44), (122, 124, 78)), nose_col=(148, 128, 74), nosek=.6, frown=.8, brim=.5); f = F.f
    for _ in range(18): x, y = random.gauss(.5, .12), random.uniform(.2, .75); r = random.uniform(.005, .012); f.dot(x, y, r, r, (70, 84, 42), .8, 1.5); f.dot(x - r * .3, y + r * .4, r * .5, r * .5, (166, 176, 108), .8, 1)
    F.done(); plain('skin', sk); ear(sk, (92, 78, 48)); eye((236, 206, 40), (222, 206, 110)); mouth('gap', (190, 172, 90), 'gap'); g = (72, 104, 36); m = C(256, 256, g)
    for _ in range(900): x, y = random.random(), random.random(); r = random.uniform(.008, .026); m.dot(x, y, r, r, dk(g, random.choice((.45, .7, 1.0, 1.3, 1.6))), .8, .8) if _ < 260 else None
    hairs(m, [dk(g, k) for k in (.4, .7, 1.3, 1.7)], 500, .06, (2, 5)); m.grad([(.72, 0), (1, .8)], dk(g, .25)); m.grad([(.6, 0), (1, .9)], dk(g, .25), 'x', .7); m.save('tx/moss'); fur('mossy', g); cloth('chest', (84, 60, 40)); bone('stem', (218, 204, 172))
    c = C(256, 128, (186, 36, 28)); c.poly([(.36, .1), (.48, .1), (.48, 1), (.36, 1)], (255, 132, 96), .6, 9); c.grad([(.6, 0), (.8, .9), (1, .6)], (74, 10, 14), 'x', .8); [c.dot(random.random(), random.uniform(.2, .95), .028, .05, (240, 230, 206), 1, 1) for _ in range(16)]; c.poly([(0, 0), (1, 0), (1, .1), (0, .1)], (214, 190, 150), 1, 1); c.save('tx/cap')

def pike(U):
    sk = E(skin((178, 112, 74))); F = face(U, sk, stubble=1, brim=1, under=(2, 3, 3, 3)); f = F.f; x, y = U["c2'"]; f.line([(x + .02, y + .02), (x + .045, y - .05), (x + .05, y - .09)], (232, 172, 140), .9, 1, [2, 4, 1]); f.line([(x + .027, y + .02), (x + .053, y - .05), (x + .057, y - .09)], (92, 34, 24), .8, 1, [1, 2, 1]); F.done()
    eye((54, 92, 124)); mouth(); padtex(); cloth('chest', (34, 72, 156), extra=sun()); u = C(256, 64, (40, 38, 46)); u.grad([(0, .2), (1, 1)], (10, 9, 13)); u.brush(300, 20, .4); u.save('tx/under')
    h = steel(512, 256, [(.33, .10, (30, 32, 44), .92), (.70, .09, (26, 28, 40), .95), (.92, .1, (40, 42, 56), .8), (.44, .035, (250, 250, 246), .95), (.58, .03, (196, 206, 224), .75), (.24, .025, (206, 214, 228), .7)]); h.grad([(0, 0), (.24, 0), (.31, .95), (.37, 0), (1, 0)], (16, 15, 22)); gold(h, 0, .085); gold(h, .335, .43); h.poly([(.468, .43), (.532, .43), (.522, 1), (.478, 1)], (22, 16, 14), .9, 1.5); h.poly([(.474, .43), (.526, .43), (.518, 1), (.482, 1)], GOLD, 1, .6); h.poly([(.480, .43), (.496, .43), (.497, 1), (.486, 1)], (255, 226, 130), .9, 1.5)
    for i in range(24): x = (i + .5) / 24; h.dot(x, .165, .0085, .017, (14, 13, 18), .9, 1); h.dot(x - .001, .170, .0055, .011, (214, 216, 224), .95, .8)
    h.brush(900, 16, .22, .2); h.save('tx/hat'); c = C(512, 256, (62, 64, 76)); d = ImageDraw.Draw(c.im)
    for r in range(-1, 25):
        for i in range(-1, 66): x, y = (i + (r % 2) * .5) * c.w / 64, r * c.h / 23; d.arc((x - 11, y - 13, x + 11, y + 14), 195, 385, fill=(16, 16, 22), width=7); d.arc((x - 9, y - 11, x + 9, y + 12), 205, 335, fill=(182, 188, 204), width=4)
    c.dot(.28, .5, .10, .8, (12, 12, 18), .75, 22); c.dot(.70, .5, .07, .6, (222, 226, 236), .3, 22); c.grad([(.80, 0), (1, .9)], (10, 9, 13)); c.save('tx/mail')
# --- stone, wood and beasts
def cracks(f, n=14, col=(24, 22, 22), lit=(210, 206, 190), box=(.2, .2, .8, .95)):
    for _ in range(n):
        x, y = random.uniform(box[0], box[2]), random.uniform(box[1], box[3]); q = [(x, y)]
        for _ in range(3): q.append((q[-1][0] + random.uniform(-.05, .05), q[-1][1] - random.uniform(.02, .06)))
        f.line([off(p, .005, -.004) for p in q], lit, .45, .8, 2); f.line(q, col, .9, .8, [2, 4, 3, 1])
def mossdots(f, n=60, g=(74, 106, 40), box=(0, .75, 1, 1), r=(.01, .035)):
    for _ in range(n): x, y, q = random.uniform(box[0], box[2]), random.uniform(box[1], box[3]), random.uniform(*r); f.dot(x, y, q, q * .8, dk(g, random.choice((.45, .7, 1, 1.3, 1.6))), .85, 1)
def stonetex(name, col, w=256, h=256, n=12):
    c = C(w, h, col)
    for _ in range(70): c.dot(random.random(), random.random(), random.uniform(.03, .12), random.uniform(.03, .10), dk(col, random.choice((.7, .85, 1.15, 1.25))), .45, 6)
    c.grad([(.55, 0), (1, 1)], dk(col, .3), 'x', .6); c.poly([(.34, .1), (.46, .1), (.46, 1), (.34, 1)], bl(dk(col, 1.6), (255, 255, 240), .3), .35, 14); c.grad([(0, .8), (.3, 0)], dk(col, .3)); cracks(c, n, dk(col, .15), bl(dk(col, 1.5), (255, 255, 240), .2), (0, .2, 1, 1)); c.brush(700, 14, .4); c.save('tx/' + name)
def woodtex(name, col, w=256, h=256):
    c = C(w, h, col); hairs(c, [dk(col, k) for k in (.35, .5, .75, 1, 1.25, 1.5)], 420, .03, (3, 10)); c.im = c.im.filter(ImageFilter.GaussianBlur(1.3)); hairs(c, [dk(col, .2), dk(col, 1.7)], 60, .03, (2, 4)); c.grad([(.55, 0), (1, 1)], dk(col, .25), 'x', .6); c.grad([(0, .8), (.3, 0)], dk(col, .25)); c.dot(.3, .6, .05, .07, dk(col, .2), .9, 2); c.dot(.3, .6, .025, .035, dk(col, .9), .8, 2); c.save('tx/' + name)
def mosstex(name='moss', g=(72, 104, 36)):
    m = C(256, 256, g); mossdots(m, 380, g, (0, 0, 1, 1), (.01, .04)); m.grad([(0, .8), (.35, 0)], dk(g, .25)); m.grad([(.55, 0), (1, .9)], dk(g, .25), 'x', .6); m.save('tx/' + name)
def stoneface(U, col, eyecol, warm=(1, .95, .9), n=14, moss=30, **o):
    sk = E(skin(col, warm), .5); F = face(U, sk, blush=0, **dict(dict(hollow=.7, bone=.8, browk=.75, brow=dk(col, .25), brow_w=(12, 14, 9), socket=1, bag=.7, lips=(dk(col, .55), dk(col, 1.05)), nosek=0, frown=.9, fold=.9, liner=(8, 9, 9, 8), under=(6, 7, 7, 6)), **o)); f = F.f; cracks(f, n, dk(col, .14), bl(dk(col, 1.5), (255, 255, 240), .2))
    if moss: mossdots(f, moss, box=(.2, .86, .8, 1)); mossdots(f, moss // 3, box=(.3, .05, .7, .2), r=(.01, .02))
    for t in ('', "'"): p = U['e3' + t]; q = U['e6' + t]; f.dot((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, .07, .05, eyecol, .28, 9)
    F.done(.5); eye(eyecol, dk(eyecol, .35), glow=1, pupil=0); mouth(); return sk
def woodface(U, col, eyecol, **o):
    sk = E(skin(col, (1, .85, .7)), .5); F = face(U, sk, blush=0, **dict(dict(hollow=.8, bone=.75, browk=.8, brow=dk(col, .25), brow_w=(14, 16, 9), socket=1, bag=.8, lips=(dk(col, .4), dk(col, .95)), nosek=0, frown=1, fold=1, liner=(8, 9, 9, 8), under=(6, 7, 7, 6)), **o)); f = F.f; o_ = f.im.copy(); hairs(f, [dk(col, k) for k in (.2, .4, 1.3, 1.6)], 260, .02, (3, 7)); f.im = Image.blend(o_, f.im, .38); cracks(f, 10, dk(col, .12), dk(col, 1.6))
    for t in ('', "'"): p = U['e3' + t]; q = U['e6' + t]; f.dot((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, .07, .05, eyecol, .25, 9)
    F.done(.4); eye(eyecol, dk(eyecol, .35), glow=1, pupil=0); woodtex('wood', col); return sk
def golem(U): stoneface(U, (134, 130, 116), (255, 206, 84)); stonetex('stone', (134, 130, 116)); goldband(); mosstex()
def clay(U): stoneface(U, (164, 104, 70), (255, 214, 110), n=4, moss=0, browk=.4); stonetex('stone', (164, 104, 70), n=2); cloth('x', (100, 60, 40))
def warden(U):
    c = (122, 158, 132); stoneface(U, c, (206, 255, 240), (.8, 1, .95), 8, 14, lips=(dk(c, .5), dk(c, .9)), browk=.5, bag=.3, fold=.5); stonetex('stone', c, n=5); bone('horn', (210, 196, 160), 6); fur('mossy', (74, 106, 40))
def cairn(U):
    c = (126, 126, 116); stonetex('stone', c); stonetex('mid', c, 512, 256, 10); m = Image.open('tx/mid.png'); k = C(256, 128, c); k.im = m.resize((k.w, k.h)); k.dot(.5, .60, .17, .42, (18, 20, 22), 1, 8); k.dot(.5, .60, .13, .30, (60, 180, 176), .5, 10); [k.line([(.5 + math.cos(a) * .19, .6 + math.sin(a) * .42), (.5 + math.cos(a) * .24, .6 + math.sin(a) * .5)], (110, 236, 226), .9, 1, 3) for a in [i * math.pi / 5 for i in range(10)]]; k.save('tx/mid'); eye((96, 232, 222), (30, 90, 96), glow=1, pupil=0, r=.3); mosstex('mossc')
def guardian(U): woodface(U, (98, 66, 42), (255, 160, 40)); mouth('fangs', (206, 176, 120), 'fangs'); flame(); fur('mossy', (72, 104, 36))
def colossus(U): woodface(U, (110, 78, 52), (255, 150, 36), brow=(70, 96, 36)); mouth(); leaf(col=(168, 34, 28), vein=(236, 120, 84)); cloth('x', (9, 9, 9))
def barkling(U):
    c = (132, 90, 52); woodface(U, c, (255, 176, 50)); mouth('gap', (206, 170, 110), 'gap'); leaf(col=(92, 150, 44), vein=(214, 236, 130)); bone('stem', (112, 146, 60)); fur('mossy', (72, 104, 36)); r = C(256, 64, (196, 150, 92)); [r.line([(0, y), (1, y + .01)], (124, 82, 44), .8, 1, 2.5) for y in (.12, .25, .4, .52, .68, .8, .92)]; r.save('tx/rings')
def sporecap(U):
    sk = E(skin((214, 192, 146), (1, .85, .75)), .5); F = face(U, sk, blush=.2, hollow=.3, browk=0, bag=.4, fold=.3, brim=.85, lips=((130, 92, 80), (180, 140, 112)), frown=0, socket=.6, nosek=.15, lid=(96, 66, 84)); F.done(.4); plain('skin', sk); eye((70, 214, 214), (180, 236, 226), glow=.6, r=.27, pupil=.09); mouth(); p = (112, 58, 142)
    c = C(512, 256, p); [c.dot(random.random(), random.random(), random.uniform(.004, .02), random.uniform(.01, .035), dk(p, random.choice((.6, .8, 1.25, 1.5))), .7, 1.5) for _ in range(260)]; c.poly([(.36, .1), (.46, .1), (.47, 1), (.42, 1)], (214, 160, 232), .6, 14); c.grad([(.56, 0), (.78, .9), (1, .5)], dk(p, .3), 'x', .8); c.poly([(0, 0), (1, 0), (1, .12), (0, .12)], (206, 164, 206), .9, 3); c.grad([(.12, 0), (.14, .7), (.3, 0)], dk(p, .25)); c.save('tx/capp')
    g = C(512, 64, (120, 92, 104)); [g.line([(i / 60, 0), (i / 60, 1)], (54, 36, 52), .9, 1, 4) for i in range(61)]; g.grad([(0, 0), (1, .9)], (26, 14, 26)); g.save('tx/gills'); w = C(64, 64, (150, 216, 178)); w.dot(.36, .66, .16, .16, (236, 255, 240), .95, 4); w.grad([(0, .9), (.6, 0)], (40, 96, 84)); w.save('tx/wart')
def wisp(U):
    sk = E(skin((250, 142, 34), (1, .55, .25)), .5); sk['HH'] = (255, 240, 170); sk['HI'] = (255, 196, 90); F = face(U, sk, blush=.4, hollow=.35, brow=(150, 34, 8), brow_w=(8, 11, 5), lips=((170, 40, 10), (206, 70, 16)), socket=.8, lid=(170, 44, 8), bag=.4, fold=.6, nosek=0, liner=(4, 6, 6, 4)); F.done(.5); s = C(128, 128, (236, 110, 24)); s.grad([(.6, 0), (1, .9)], sk['edge']); s.brush(200, 20, .4); s.save('tx/skin'); eye((255, 236, 130), (255, 206, 90), glow=.7, r=.2, pupil=.05); mouth('grin', (255, 240, 180), 'grin', (214, 70, 14)); flame()
def spitter(U):
    sk = E(skin((104, 144, 52), (.8, .95, .45)), .5); F = face(U, sk, blush=0, hollow=.2, browk=.6, brow=(42, 62, 18), brow_w=(8, 10, 6), socket=.6, bag=.4, fold=0, lips=((172, 44, 34), (206, 74, 50)), lipk=(1, 1), nosek=0, frown=0, crease=.2, nostril=.7, bridge=.3); f = F.f
    for _ in range(26): x, y = random.gauss(.5, .2), random.uniform(.5, .98); f.dot(x, y, random.uniform(.012, .04), random.uniform(.010, .03), (52, 84, 24), .6, 3)
    f.grad([(0, .9), (.22, 0)], (196, 196, 110)); F.done(.35); bald('skin', sk); eye((250, 214, 40), (250, 224, 96), slit=1, r=.30, pupil=.10); m = C(256, 128, (60, 10, 16)); m.dot(.5, .2, .3, .34, (196, 60, 70), .95, 7); [m.poly([(x - .04, 1), (x + .04, 1), (x + random.uniform(-.01, .01), .5 + .1 * (i % 2))], (238, 226, 190), 1, 1) for i, x in enumerate([.06 + k * .098 for k in range(10)])]; [m.poly([(x - .035, .0), (x + .035, .0), (x, .36)], (238, 226, 190), 1, 1) for x in [.12 + k * .126 for k in range(7)]]; m.save('tx/jaws')
    leaf('crest', (184, 36, 32), (250, 170, 120)); c = C(128, 128, (0, 0, 0)); c.im = Image.open('tx/crest.png').resize((c.w, c.h)); [c.dot(random.random(), random.uniform(0, .8), .035, .035, (250, 230, 200), .95, 1) for _ in range(12)]; c.save('tx/crest')
def moth(U):
    sk = E(skin((122, 70, 134), (1, .7, .9)), .5); F = face(U, sk, blush=0, hollow=.4, browk=0, socket=.9, bag=0, fold=.2, lips=((60, 26, 62), (110, 60, 112)), nosek=0, frown=0, crease=.3, bridge=.5, liner=(9, 11, 11, 9), under=(9, 9, 9, 9)); f = F.f; x, y = U['m1']; f.poly([(x, y + .22), (x + .035, y + .06), (x, y - .08), (x - .035, y + .06)], (226, 206, 220), .8, 4); F.done(.4); bald('skin', sk)
    e = C(256, 256, (120, 160, 34)); [e.poly([((i + .5 * (r % 2)) / 24 + math.cos(a * math.pi / 3 + .52) * .020, r / 21 + math.sin(a * math.pi / 3 + .52) * .022) for a in range(6)], dk((186, 220, 60), random.uniform(.7, 1.15)), 1, .6) for r in range(22) for i in range(25)]; e.grad([(.2, .9), (.5, 0), (.62, 0)], (30, 54, 12)); e.dot(.5, .46, .10, .12, (22, 34, 10), .75, 8); e.dot(.42, .57, .05, .035, (255, 255, 236), .95, 4); e.save('tx/eye'); mouth(); fur('ruff', (206, 192, 200))
    c = C(128, 256, (60, 40, 40)); [c.line([(.5, y), (.5 + s * .48, y + .06)], (232, 212, 176), 1, .8, [3, 2]) for y in [i / 30 for i in range(30)] for s in (1, -1)]; c.line([(.5, 0), (.5, 1)], (250, 236, 200), 1, .8, 5); c.save('tx/feeler')
    w = C(256, 256, (122, 66, 138)); w.grad([(.6, 0), (1, 1)], (40, 18, 54)); [w.line([(.5, 1), (x, 0)], (60, 28, 76), .8, 2, [6, 3]) for x in (0, .2, .4, .6, .8, 1)]; [w.dot(.5, .45, r, r, q, 1, 1.5) for r, q in ((.25, (40, 14, 40)), (.225, (236, 206, 214)), (.17, (190, 34, 62)), (.11, (30, 10, 24)), (.05, (250, 240, 220)))]; w.brush(500, 20, .4); w.save('tx/wing')
def beastface(U, col, belly, nose, eyeR=(24, 14, 10), brow=None, scale=0, lipk=1):
    f = C(512, 512, col); S = lambda t: (lambda *n: [U[k + t] if k + t in U else U[k] for k in n]); D, HI = dk(col, .35), bl(dk(col, 1.5), (255, 244, 210), .25)
    if scale:
        for r in range(26, -1, -1):
            for i in range(-1, 29): x, y = (i + .5 * (r % 2)) / 28, r / 26; p = [(x - .02, y + .035), (x - .018, y + .008), (x, y - .020), (x + .018, y + .008), (x + .02, y + .035)]; f.poly(p, dk(col, random.uniform(.8, 1.15)), 1, .8); f.line(p[1:3], HI, .6, .8, 1.5); f.line(p[2:4], D, .75, .8, 2)
    f.grad([(.42, 0), (.62, .9), (1, 1)], dk(col, .3), 'x', .55)
    for t, g in (('', 1), ("'", -1)):
        A = S(t); L = 1 if t else .6; f.poly(A('c1', 'c2', 'c3', 'j2', 'h2', 'j1', 'mc', 's1'), D, .55, 10); f.poly(A('m8', 'w1', 'mc', 'j1', 'h2', 'm11', 'm9'), belly, .85, 7); f.poly(A('p2', 'b1', 'e1', 'n1', 'p3'), D, .5, 7); f.poly(A('b1', 'b2', 'b3', 'e4', 'e5', 'e6', 'e1'), eyeR, .85, 6); f.line(A('e1', 'e2', 'e3', 'e4'), (8, 4, 4), 1, 1, 9); f.line(A('e4', 'e5', 'e6', 'e1'), (8, 4, 4), .95, 1, 6)
        f.line([off(p, 0, .02) for p in A('b1', 'b2', 'b3')], brow or HI, .95 * (L + .1), 2.5, [7, 13, 6]); f.line([off(p, 0, -.012) for p in A('b1', 'b2', 'b3')], eyeR, .9, 2.5, 6); f.line([off(p, 0, -.03) for p in A('e6', 'e5')], HI, .6 * L, 4, 5); f.line(A('m7', 'u2', 'mc'), (24, 8, 8), .95 * lipk, 1.2, [5, 5, 4]); f.line([off(p, 0, .018) for p in A('m7', 'u2', 'mc')], HI, .5 * L, 2.5, 4); f.line(A('n1', 'n2'), D, .55, 4, 6)
        f.dot(*off(A('n3')[0], -g * .010, .006), .014, .010, (8, 4, 4), 1, 1.2)
        if nose: f.poly(A('p4', 'n2', 'n3', 'n4', 'p6', 'p5'), nose, .95, 2); f.dot(*off(A('n3')[0], -g * .012, .002), .011, .008, (0, 0, 0), 1, 1)
    f.line([U['p1'], U['p2'], U['p3'], U['p4']], HI, .75, 6, [8, 9, 6, 6]); return f
def scaletex(name, col, belly=None):
    scallop(name, col, 9, 10); c = C(256, 256, col); c.im = Image.open('tx/' + name + '.png').resize((c.w, c.h)); c.grad([(.55, 0), (.9, 1)], dk(col, .3), 'x', .6); c.grad([(.75, 0), (1, .6)], dk(col, .25))
    if belly: c.poly([(.40, 0), (.62, 0), (.58, .75), (.44, .75)], belly, .9, 8); [c.line([(.38, y), (.64, y)], dk(belly, .35), .8, 1.2, 3) for y in [i * .085 for i in range(9)]]
    c.save('tx/' + name)
def drake(U):
    g = (206, 148, 48); f = beastface(U, g, (238, 214, 150), None, scale=1); f.brush(1200, 18, .25); f.save('tx/face'); eye((250, 160, 30), (250, 206, 90), slit=1, r=.28, pupil=.09); mouth('mouth', (240, 226, 190), 'fangs', (170, 60, 50)); scaletex('scale', g, (236, 210, 146)); bone('horn', (228, 214, 180), 5); leaf('fin', (44, 104, 196), (236, 196, 96)); goldplate(gem=(90, 170, 240)); padtex('pads', (190, 188, 184)); cloth('x', g)
def hydra(U):
    g = (50, 116, 72); f = beastface(U, g, (196, 184, 118), None, scale=1); f.brush(1200, 18, .25); f.save('tx/face'); eye((246, 226, 60), (240, 232, 120), slit=1, r=.28, pupil=.09); mouth('mouth', (240, 226, 190), 'fangs', (180, 60, 70)); scaletex('scale', g, (190, 178, 112)); bone('horn', (218, 204, 164), 4); leaf('fin', (180, 34, 40), (250, 140, 110))
    scallop('head2', g, 9, 9); c = C(256, 256, g); c.im = Image.open('tx/head2.png').resize((c.w, c.h)); [(c.dot(x, .60, .07, .06, (10, 6, 6), 1, 2), c.dot(x, .60, .045, .038, (246, 226, 60), 1, 1.5), c.dot(x, .60, .012, .034, (0, 0, 0), 1, 1)) for x in (.06, .44, .56, .94)]; c.grad([(0, .0), (1, .55)], (14, 26, 30), k=.8); c.save('tx/head2')
def ram(U):
    c = (210, 196, 158); f = beastface(U, c, dk(c, .75), None, eyeR=(10, 6, 6)); 
    for t in ('', "'"): f.poly([U[k + t] for k in ('e1', 'e2', 'e3', 'e4', 'e5', 'e6')], (6, 3, 3), 1, 5); f.poly([U['n2' + t], U['n3' + t], U['n4' + t], U['p5'], U['p4']], (24, 14, 10), .9, 4)
    a, b_, q = U['p1'], U['p2'], U['p3']; f.line([a, b_, q], (176, 28, 26), .95, 1.5, [22, 15, 5])
    for t, g in (('', 1), ("'", -1)): p = U['c1' + t]; [f.line([off(p, -g * .02, -.01 - i * .032), off(p, g * .055, .008 - i * .032)], (176, 28, 26), .9, 1.5, [7, 3]) for i in range(2)]
    cracks(f, 12, (62, 44, 30), (252, 244, 220), (.25, .3, .75, .98)); f.brush(900, 18, .4); f.save('tx/face'); eye((255, 120, 24), (20, 8, 6), glow=.55, r=.12, pupil=0); mouth(); mosstex(); bone('horn', (150, 118, 82), 14); fur('mossy', (72, 104, 36)); leaf()
def bat(U):
    c = (92, 58, 44); f = beastface(U, c, (150, 100, 74), (60, 28, 26), brow=(136, 90, 62)); coat(f, c, (U['p4'][0], 1 - U['p4'][1]), 3200, 30); f.save('tx/face'); eye((255, 50, 30), (120, 14, 12), glow=.85, r=.26, pupil=.05); mouth('mouth', (240, 226, 196), 'grin', (170, 40, 46)); bone(); leaf('earc', (150, 70, 58), (206, 118, 96)); fur(col=(98, 64, 46)); fur('pelt', (88, 56, 42))
    w = C(256, 256, (128, 26, 32)); w.dot(.35, .5, .16, .5, (176, 48, 46), .7, 20); [w.line([(.5, 1), (x, 0)], (48, 12, 14), .95, 2, [8, 4]) for x in (0, .25, .5, .75, 1)]; w.grad([(.5, 0), (1, 1)], (34, 8, 12), k=.8); w.brush(400, 26, .4); w.save('tx/wing')
def shagtusk(U):
    c = (112, 68, 40); f = beastface(U, c, (92, 56, 36), None); coat(f, c, (.5, 0), 3400, 34); f.save('tx/face'); eye((120, 72, 30), (60, 36, 24), r=.3, pupil=.14); mouth(); fur(col=(116, 70, 42)); fur('pelt', (104, 64, 38)); bone('tusk', (238, 222, 180)); mosstex(); t = C(128, 256, (118, 76, 50)); [t.line([(0, y), (.5, y - .012), (1, y)], (48, 28, 18), .85, 1.2, 3) for y in [i / 22 for i in range(23)]]; t.grad([(.55, 0), (.9, 1)], (44, 24, 16), 'x', .8); t.poly([(.28, 0), (.40, 0), (.40, 1), (.28, 1)], (190, 138, 96), .5, 8); t.grad([(.8, 0), (1, .9)], (40, 22, 14)); t.brush(300, 16, .4); t.save('tx/trunk')
