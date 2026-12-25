"""One picture and one small model file per portrait: python pack.py <target folder> ids..."""
import sys, json, os
from PIL import Image
K = .75; dst = sys.argv[1]; os.makedirs(dst, exist_ok=True); tot = 0
for id_ in sys.argv[2:]:
    M = json.load(open(f'out/{id_}/model.json')); T = {}
    for l in M['layers']: T.setdefault(l['tex'], 0)
    for n in T:
        im = Image.open(f'out/{id_}/tx/{n}.png').convert('RGB'); s = (max(16, round(im.width * K)), max(16, round(im.height * K))); im = im.resize(s, Image.LANCZOS); p = round(s[0] * .22) if n == 'eye' else 3
        b = Image.new('RGB', (s[0] + 2 * p, s[1] + 2 * p))
        for x, w, sx in ((0, p, 0), (p, s[0], None), (p + s[0], p, s[0] - 1)):
            for y, h, sy in ((0, p, 0), (p, s[1], None), (p + s[1], p, s[1] - 1)): b.paste(im.crop((sx or 0, sy or 0, s[0] if sx is None else sx + 1, s[1] if sy is None else sy + 1)).resize((w, h)), (x, y))
        T[n] = [b, p, s]
    best = None
    for W in (512, 640, 768, 896, 1024):                                      # simple shelves, the squarest smallest sheet wins
        x = y = h = 0; at = {}
        for n in sorted(T, key=lambda n: (-T[n][0].height, -T[n][0].width)):
            b = T[n][0]
            if x + b.width > W: x, y, h = 0, y + h, 0
            at[n] = (x, y); x += b.width; h = max(h, b.height)
        H = y + h
        if best is None or W * H < best[0]: best = (W * H, W, H, at)
    _, W, H, at = best; A = Image.new('RGB', (W, H), (40, 30, 24)); out = []
    for n in T: A.paste(T[n][0], at[n])
    A.save(f'{dst}/{id_}.webp', quality=84, method=6)
    for l in M['layers']:
        if not l['idx']: continue
        b, p, s = T[l['tex']]; x, y = at[l['tex']]; uv = l['uv']; used = sorted(set(l['idx'])); ix = {v: i for i, v in enumerate(used)}; pick = lambda a, w, k: [round(a[i * w + j], k) for i in used for j in range(w)]
        o = dict(n=l['name'], p=pick(l['pos'], 3, 3), t=[round(v, 4) for i in used for v in ((x + p + uv[i * 2] * s[0]) / W, 1 - (y + p + (1 - uv[i * 2 + 1]) * s[1]) / H)], q=pick(l['nor'], 3, 2), i=[ix[v] for v in l['idx']])
        if l['part'] == 'body': o['body'] = 1
        if 'col' in l: o['c'] = pick(l['col'], 1, 2)
        if l.get('eye'): o['eye'] = l['eye']; o['es'] = [round(s[0] / W, 4), round(s[1] / H, 4)]
        for a, c in (('open', 'o'), ('blink', 'b')):
            if a in l:
                v = pick(l[a], 3, 3)
                if any(v): o[c] = v
        out.append(o)
    json.dump(dict(tris=M['tris'], view=M['view'], basic=int(id_ == 'wisp'), layers=out), open(f'{dst}/{id_}.json', 'w'), separators=(',', ':')); a, c = os.path.getsize(f'{dst}/{id_}.webp'), os.path.getsize(f'{dst}/{id_}.json'); tot += a + c; print(id_, W, H, a // 1024, c // 1024, 'KB', M['tris'])
print('ALL', tot // 1024, 'KB')
