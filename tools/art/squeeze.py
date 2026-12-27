"""Makes the model files smaller for the way to the player: python -I tools/art/squeeze.py assets/models/*.glb
Pictures become webp, and coordinates lose the last digits nobody can see, so that the web server's gzip finds more to pack.
Run it once after tools/art/build.html has written new files (a file that is already done is left alone)."""
import sys, json, struct, io, gzip, array
from PIL import Image
KEEP = {'POSITION': 12, 'NORMAL': 6, 'TEXCOORD_0': 12}          # bits kept after the point (positions: 7 in files with models 16 or more units tall)
def squeeze(f, q=80):
    d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[20 + n + 8:]; bv = j['bufferViews']
    if j['asset'].get('extras', {}).get('squeezed'): return print(f, 'is done already')
    part = [bytearray(B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]) for v in bv]
    for i in j.get('images', []):
        im = Image.open(io.BytesIO(bytes(part[i['bufferView']]))); o = io.BytesIO(); im.save(o, 'WEBP', quality=q, method=6, exact=True)   # exact: the colour under transparent pixels stays, or leaves get dark edges
        if len(o.getvalue()) < len(part[i['bufferView']]): part[i['bufferView']] = bytearray(o.getvalue()); i['mimeType'] = 'image/webp'
    seen = set(); big = max(max(map(abs, A['max'] + A['min'])) for A in j['accessors'] if A['type'] == 'VEC3' and 'max' in A) > 16
    for m in j['meshes']:
        for p in m['primitives']:
            for k, a in p['attributes'].items():
                A = j['accessors'][a]; bits = KEEP.get(k)
                if a in seen or not bits or A['componentType'] != 5126: continue
                seen.add(a); V = bv[A['bufferView']]; assert not V.get('byteStride') or V['byteStride'] in (8, 12), 'mixed data'
                w = {'VEC2': 2, 'VEC3': 3}[A['type']]; o = A.get('byteOffset', 0); P = part[A['bufferView']]; x = array.array('f', bytes(P[o:o + A['count'] * w * 4])); s = 2.0 ** bits
                if k == 'POSITION' and big: s = 2.0 ** 7
                x = array.array('f', [round(v * s) / s + 0.0 for v in x]); P[o:o + len(x) * 4] = x.tobytes()
                if 'min' in A: A['min'] = [min(x[c::w]) for c in range(w)]; A['max'] = [max(x[c::w]) for c in range(w)]
    out = bytearray()
    for v, p in zip(bv, part): out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(p); out += p
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out); j['asset'].setdefault('extras', {})['squeezed'] = 1
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    r = struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(out)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(out), 0x004E4942) + bytes(out)
    print(f, len(d) // 1024, '->', len(r) // 1024, 'KB; over the wire', len(gzip.compress(d, 6)) // 1024, '->', len(gzip.compress(r, 6)) // 1024, 'KB'); open(f, 'wb').write(r)
for f in sys.argv[1:]: squeeze(f)
