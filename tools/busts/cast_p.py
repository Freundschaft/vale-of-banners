from cast_u import *
from cast_h import *
import cast_u
def lines(f, L, col, k=.8, b=1.3, w=(1, 4, 1)): [f.line(q, col, k, b, list(w)) for q in L]
def oldlines(F, k=1, brow=3):
    f, U, D = F.f, F.U, bl(F.sk['D'], F.sk['DD'], .3); x, y = U['m1']
    for i in range(brow): lines(f, [[(x - .11, y + .05 + i * .034), (x - .02, y + .066 + i * .032), (x + .11, y + .05 + i * .034)]], D, .8 * k)
    for t, g in (('', 1), ("'", -1)): p = U['e4' + t]; lines(f, [[off(p, g * .012, 0), off(p, g * .055, d)] for d in (.03, .004, -.026)], D, .8 * k, 1.1, (3, 1)); q = U['c1' + t]; lines(f, [[off(q, g * (.01 + i * .028), -.02), off(q, g * (.03 + i * .03), -.075), off(q, g * (.015 + i * .028), -.13)] for i in range(2)], D, .6 * k, 1.6)
def scar(f, L):
    f.line([off(p, .006, -.002) for p in L], (70, 22, 18), .85, 1.2, [2, 4, 2][:len(L)]); f.line(L, (232, 164, 138), .95, .9, [1, 3, 1][:len(L)])
def grit(name='grit', col=(206, 186, 140), n=7, sharp=0):
    m = C(128, 128, (26, 6, 6))
    for i in range(n):
        x, w = .10 + .8 * i / n, .8 / n; h = random.uniform(.50, .60); m.poly([(x, 1), (x + w * .92, 1), (x + w * (.55 if sharp else .86), h), (x + w * (.40 if sharp else .06), h)], dk(col, random.uniform(.75, 1.05)), 1, .7)
        x -= w * .4; m.poly([(x, .12), (x + w * .92, .12), (x + w * (.55 if sharp else .86), h - .04), (x + w * (.40 if sharp else .06), h - .04)], dk(col, random.uniform(.55, .8)), 1, .7)
    m.grad([(.72, 0), (1, .75)], (14, 4, 4)); m.save('tx/' + name)
def patch(): c = C(64, 64, (34, 26, 24)); c.dot(.4, .6, .25, .2, (92, 74, 62), .7, 5); c.line([(0, 0), (0, 1), (1, 1), (1, 0), (0, 0)], (10, 8, 8), 1, 1, 3); c.save('tx/patch')
def sling(U):
    sk = E(skin((232, 176, 140))); F = face(U, sk, blush=.5, hollow=.1, bone=.4, socket=.35, brow=(168, 92, 38), brow_w=(6, 9, 4), bag=.1, frown=0, brim=.35, liner=(3, 6, 6, 4), shade=.4); [F.f.dot(U[t][0] + random.gauss(0, .035), U[t][1] + .025 + random.gauss(0, .016), .0055, .0055, (176, 96, 54), .85, .7) for t in ('c1', "c1'", 'm3') for _ in range(16)]; F.done(.25)
    eye((92, 158, 92), (232, 226, 214)); cowl((58, 98, 40)); hair('hair', (190, 98, 38)); cloth('chest', (48, 76, 36)); bone('pads', (130, 84, 46), 4)
    m = C(512, 256, (74, 50, 34)); [m.line([(random.uniform(0, .3), y), (.5, y - random.uniform(-.02, .10)), (random.uniform(.7, 1), y + random.uniform(-.05, .05))], (26, 16, 12), .8, 5, [3, 9, 3]) or m.line([(random.uniform(0, .3), y + .045), (.5, y + .04 - random.uniform(-.02, .08)), (random.uniform(.7, 1), y + .05)], (142, 100, 66), .6, 5, [2, 6, 2]) for y in (.18, .34, .50, .64, .80)]
    m.poly([(.40, .30), (.50, .30), (.50, 1), (.42, 1)], (156, 112, 74), .45, 9); m.grad([(.55, 0), (.85, .9), (1, 1)], (18, 10, 8), 'x', .8); m.grad([(0, 1), (.25, 0)], (14, 8, 6)); m.line([(0, .99), (1, .99)], (22, 12, 8), 1, 1, 6); m.brush(700, 26, .4); m.save('tx/mask')
def lancer(U):
    sk = E(skin((222, 180, 154), (.95, .74, .70))); F = face(U, sk, blush=.0, hollow=.75, bone=.8, brow=(48, 42, 44), brow_w=(4, 8, 3), lid=(172, 122, 108), socket=.5, bag=1, fold=.9, lips=((132, 72, 64), (168, 98, 86)), brim=.35, frown=0, nosek=.1, under=(2, 4, 5, 3)); f = F.f; oldlines(F, .6, 2)
    p = U["e4'"]; f.line([off(p, -.02, .10), off(p, .0, .03)], (240, 190, 164), .9, 1, [2, 3]); f.line([off(p, .005, -.05), off(p, .02, -.16)], (240, 190, 164), .9, 1, [3, 2]); f.line([off(p, .012, -.05), off(p, .027, -.16)], (110, 48, 40), .8, 1, [2, 1])
    F.done(.3); plain('skin', sk); eye((150, 176, 190), (206, 196, 180)); mouth(); helm((176, 178, 186)); plate((176, 178, 186)); goldplate(); hair('hair', (52, 46, 48)); feather('plume', (44, 88, 178)); padtex('pads', (172, 172, 176)); cloth('chest', BLUE, extra=sun())
def priest(U):
    sk = E(skin((226, 160, 136), (1, .70, .66))); F = face(U, sk, blush=.3, hollow=.0, bone=.4, socket=.35, brow=(206, 200, 192), brow_w=(6, 9, 5), bag=.9, fold=.6, lips=((112, 58, 54), (146, 86, 78)), brim=.35, frown=0, crease=.9, nosek=.1); f = F.f; oldlines(F, .5, 2)
    F.done(.35); plain('skin', sk); throat(sk); ear(sk); eye((84, 62, 44), (216, 204, 188), r=.23); mouth(); hair('hair', (222, 216, 206)); goldband(); cloth('chest', (202, 194, 178)); I = C.save; keep = cast_u.priest
    m = C(512, 512, (204, 196, 178)); m.grad([(0, .7), (.28, 0), (.62, 0), (.86, .95), (1, 1)], (82, 70, 62), 'x', .85); m.poly([(.36, 0), (.45, 0), (.45, 1), (.36, 1)], (255, 252, 238), .6, 12); gold(m, .70, 1); m.poly([(.465, 0), (.535, 0), (.535, .7), (.465, .7)], (40, 22, 12), .8, 2); m.poly([(.473, 0), (.527, 0), (.527, .7), (.473, .7)], (214, 152, 48), 1, 1); sun(.5, .42, 1.0)(m); m.brush(900, 26, .35, 1.5); m.save('tx/mitre')
def storm(U):
    sk = E(skin((204, 160, 146), (.80, .74, .84))); F = face(U, sk, blush=.1, hollow=.65, bone=.85, socket=.6, brow=(214, 222, 236), brow_w=(4, 8, 3), bag=.8, fold=.7, lips=((112, 66, 82), (148, 96, 108)), frown=.2, brim=.35, crease=.4); f = F.f; oldlines(F, .55, 2)
    p = U["e3'"]; q = lambda x, y: off(p, x, y)
    B = [[q(.02, .20), q(-.005, .10), q(.015, .04)], [q(-.02, -.09), q(.012, -.17), q(-.012, -.25), q(.010, -.34), q(-.010, -.44)], [q(.012, -.17), q(.055, -.22), q(.060, -.30)], [q(-.012, -.25), q(-.055, -.30), q(-.050, -.38)], [q(.010, -.34), q(.05, -.40)], [q(-.005, .10), q(-.05, .15)], [q(-.02, -.09), q(-.06, -.12)]]
    for L in B: f.line(L, (60, 60, 150), .75, 3, [5] * len(L)); f.line(L, (110, 200, 255), 1, .8, [3] * (len(L) - 1) + [1]); f.line(L, (240, 252, 255), 1, .5, [1.2] * (len(L) - 1) + [.5])
    F.done(.3); plain('skin', sk); ear(sk); eye(); mouth(); hair('hair', (190, 204, 232)); t = C(128, 256, (186, 200, 232)); hairs(t, [(120, 134, 180), (150, 166, 206), (214, 226, 246), (242, 248, 255)], 240, .03, (5, 12)); t.im = t.im.filter(ImageFilter.GaussianBlur(2)); t.poly([(.55, 0), (1, 0), (1, 1), (.55, 1)], (70, 84, 140), .7, 8); t.grad([(.66, 0), (.95, 1)], (44, 54, 104), k=.85); t.grad([(0, .9), (.4, 0)], (150, 214, 255)); t.save('tx/shockt'); G = (176, 92, 48); goldband('copper', G); cloth('chest', (38, 70, 146), extra=sun()); m = C(256, 128, (38, 70, 146)); gold(m, .78, 1, G); m.grad([(.4, 0), (.78, .9)], (10, 18, 48)); [m.line([(x, .75), (x, 0)], (14, 26, 66), .7, 4, [3, 6]) for x in [i / 9 for i in range(10)]]; m.save('tx/collar')
    e = C(64, 64, (120, 206, 255)); e.dot(.45, .55, .3, .3, (255, 255, 255), 1, 5); e.save('tx/flame')
def ward(U):
    G = (196, 146, 48); h = steel(512, 256, [(.33, .09, dk(G, .3), .9), (.68, .09, dk(G, .24), .95), (.92, .1, dk(G, .3), .85), (.44, .04, (255, 246, 190), .95), (.57, .03, dk(G, 1.5), .7)], G); h.line([(0, .44), (1, .44)], (24, 14, 8), .9, 2, 6); h.line([(0, .64), (1, .64)], dk(G, .35), .8, 2, 4); [h.dot((i + .5) / 24, .50, .006, .013, (255, 240, 180), .9, .8) for i in range(24)]; h.grad([(.40, 1), (.50, 0)], (20, 12, 8)); h.brush(700, 16, .3); h.save('tx/helm')
    p = steel(512, 256, [(.33, .08, (26, 28, 36), .9), (.68, .08, (22, 24, 32), .95), (.92, .1, (28, 30, 38), .8), (.44, .035, (240, 242, 250), .9), (.57, .03, (190, 194, 208), .7)], (128, 132, 146)); gold(p, .86, 1, G); gold(p, 0, .12, G)
    for x in (.36, .40, .44, .56, .60, .64):
        for y in (.30, .42, .54, .66): p.line([(x, y), (x, y + .05)], (10, 10, 14), 1, .8, 5)
    p.brush(600, 16, .3); p.save('tx/jawpl'); s = C(256, 64, (8, 10, 18))
    for x in (.27, .73): s.dot(x, .5, .20, .5, (24, 90, 190), .9, 10); s.dot(x, .5, .11, .30, (90, 200, 255), 1, 5); s.dot(x, .5, .05, .16, (230, 250, 255), 1, 3)
    s.save('tx/slit'); goldplate(); m = C(256, 128, (70, 72, 82)); [m.line([((i + .5 * (r % 2)) / 26 + .012 * math.cos(a), r / 14 + .024 * math.sin(a)) for a in (.3, 1.2, 2.2, 3.0)], (150, 154, 168), .9, .6, 1.6) for r in range(15) for i in range(27)]; m.grad([(.55, 0), (1, 1)], (10, 10, 14)); m.save('tx/mail'); padtex('pads', G, (170, 172, 180)); cloth('chest', (196, 188, 170), extra=lambda c: (c.dot(.5, .3, .09, .18, (60, 40, 20), 1, 2), c.dot(.5, .3, .08, .16, (206, 146, 44), 1, 1), c.dot(.5, .3, .05, .10, (130, 206, 244), 1, 1.5)))
def kite(U):
    sk = E(skin((232, 158, 122))); F = face(U, sk, blush=.4, hollow=.35, brow=(176, 84, 30), brow_w=(8, 11, 5), lips=((160, 72, 60), (196, 112, 92)), frown=0, bag=0, nose_col=(222, 110, 84), nosek=.4, stubble=.2, fold=.7); f = F.f
    for t in ('', "'"): p = U['c1' + t]; f.dot(p[0], p[1] + .02, .10, .05, (214, 100, 76), .35, 12)
    F.done(.3); plain('skin', sk); eye((96, 72, 40)); mouth()
    leather('cap', (122, 72, 38)); leather('leather', (74, 44, 26)); goggle((64, 128, 168)); hair('hair', (198, 92, 30)); cowl(BLUE, 'scarf', (224, 214, 190)); cloth('chest', (120, 76, 42))
def bombard(U):
    sk = E(skin((200, 118, 88))); F = face(U, sk, blush=.45, hollow=.15, bone=.5, brow=(124, 116, 110), brow_w=(17, 20, 10), stubble=.8, lips=((128, 60, 48), (170, 96, 76)), brim=.4, frown=.6, bag=1, fold=1); f = F.f; oldlines(F, .8, 1)
    for _ in range(46): t = random.choice(('c2', 'c2', "c2'", 'j0', "b3'")); p = U[t]; f.dot(p[0] + random.gauss(0, .035), p[1] + random.gauss(0, .035), random.uniform(.008, .03), random.uniform(.008, .022), (22, 18, 18), .4, 3)
    p = U["e6'"]; f.line([off(p, .20, .16), off(p, 0, .03), off(p, -.20, -.10)], (26, 18, 16), 1, 1, 6); F.done(); plain('skin', sk); throat(sk); ear(sk, (170, 78, 60)); patch(); eye((96, 124, 120), (210, 196, 176), r=.21); mouth(); hair('hairp', (120, 112, 106), 128, 128); cloth('chest', (62, 88, 40)); padtex('pads', (134, 84, 44), (84, 88, 98))
    s = C(256, 128, (72, 108, 46)); hairs(s, [dk((72, 108, 46), k) for k in (.7, .85, 1.15, 1.3)], 90, .05, (6, 14)); s.im = s.im.filter(ImageFilter.GaussianBlur(4)); [s.dot(x, y, .016, .03, (222, 206, 150), .9, 1) for x in (.08, .22, .36, .5, .64, .78, .92) for y in (.22, .55)]; s.grad([(.6, 0), (.85, .8), (1, .6)], (18, 26, 12), 'x', .8); s.grad([(0, 1), (.10, 0)], (16, 22, 10)); s.brush(300, 18, .3); s.save('tx/bandana')
    b = steel(256, 256, [(.3, .12, (12, 13, 18), .9), (.72, .12, (12, 13, 18), .95), (.43, .04, (196, 202, 214), .9)], (62, 66, 76)); gold(b, .70, .86); b.brush(400, 20, .4); b.save('tx/barrel')
def kestrel(U):
    F0 = cast_u.face
    def f2(U, sk, **o): sk.update(E(skin((172, 106, 70)))); o.update(blush=.2, hollow=.2, bone=1, brow=(24, 14, 12), brow_w=(4, 9, 3), wing=1.3, bag=0, fold=.08, crease=.25, socket=.6, lid=(92, 40, 34), lips=((132, 42, 44), (180, 74, 70)), brim=.3, frown=.15, nosek=.1, jawk=.15); return F0(U, sk, **o)
    cast_u.face = f2; cast_u.kestrel(U); h = (34, 28, 34); scalp('hair2', h); braid('braid', h); eye((224, 156, 40), (226, 216, 200))
def thornling(U): cast_u.thornling(U); eye((250, 196, 24), (250, 206, 60), slit=1, r=.30, pupil=.10); throat(E(skin((112, 140, 48), (.8, .9, .4))))
def boar(U):
    F0 = cast_u.face
    def f2(U, sk, **o): sk.update(E(skin((132, 104, 98), (.9, .74, .76)))); o.update(hollow=.15, bone=.5, blush=0, stubble=.9, bag=1, nostril=1, nosek=.4, nose_col=(178, 104, 96), frown=.3, socket=.9, brow_w=(18, 16, 6)); return F0(U, sk, **o)
    cast_u.face = f2; cast_u.boar(U); sk = E(skin((132, 104, 98), (.9, .74, .76))); plain('skin', sk); throat(sk); eye((60, 44, 34), (196, 180, 156), r=.25)
def strider(U):
    F0 = cast_u.face
    def f2(U, sk, **o): sk.update(E(skin((168, 172, 128), (.88, .9, .74)))); o.update(hollow=1, bone=1, bag=1, fold=1, brow=(176, 170, 158), brow_w=(4, 7, 3), socket=.55, frown=.2, nosek=.1, nose_col=(150, 116, 84), lips=((96, 64, 50), (132, 98, 72)), mouthline=(4, 4, 3)); F = F0(U, sk, **o); oldlines(F, 1.1, 3); p = U['c1']; F.f.dot(p[0] + .02, p[1] - .05, .012, .012, (104, 78, 50), 1, 1.2); return F
    cast_u.face = f2; cast_u.strider(U); h = (150, 146, 140); hair('hair', h); scalp('hair2', h); mouth(); eye((150, 116, 40), (226, 218, 192), r=.19)
def rot(U):
    F0 = cast_u.face
    def f2(U, sk, **o): sk.update(E(skin((122, 112, 74), (.92, .86, .62)))); o.update(hollow=.35, bone=.35, bag=1, fold=1, socket=.5, nosek=.5, nose_col=(150, 96, 66), frown=0, brim=.35, lips=((44, 40, 26), (84, 76, 48)), under=(4, 7, 8, 5)); F = F0(U, sk, **o); [F.f.line([off(p, 0, -.05 - i * .025) for p in ([U[k + t] for k in ('e1', 'e6', 'e5', 'e4')])], bl(sk['D'], sk['DD'], .3), .8, 1.6, [1, 5, 5, 1]) for t in ('', "'") for i in range(3)]; oldlines(F, .9, 3); return F
    cast_u.face = f2; cast_u.rot(U); sk = E(skin((122, 112, 74), (.92, .86, .62))); throat(sk); mouth(); eye((214, 168, 60), (214, 200, 150), r=.20)
