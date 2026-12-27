"""Writes the model files for phones, with large pictures at half size: python -I tools/art/phone.py
Run it after tools/art/squeeze.py. Phones have little memory, and unpacking the large pictures first would already be too much."""
import os, json, struct, io, glob
from PIL import Image
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); os.makedirs('assets/models/phone', exist_ok=True)
for f in sorted(glob.glob('assets/models/*.glb')):
    d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); B = d[20 + n + 8:]; bv = j['bufferViews']
    part = [B[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in bv]
    for i in j.get('images', []):
        im = Image.open(io.BytesIO(part[i['bufferView']]))
        if im.width < 1024: continue
        o = io.BytesIO(); im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(o, 'WEBP', quality=82, method=6, exact=True); part[i['bufferView']] = o.getvalue(); i['mimeType'] = 'image/webp'
    out = bytearray()
    for v, p in zip(bv, part): out += b'\0' * (-len(out) % 4); v['byteOffset'] = len(out); v['byteLength'] = len(p); out += p
    out += b'\0' * (-len(out) % 4); j['buffers'][0]['byteLength'] = len(out)
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    r = struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(out)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(out), 0x004E4942) + bytes(out)
    g = 'assets/models/phone/' + os.path.basename(f); open(g, 'wb').write(r); print(g, len(d) // 1024, '->', len(r) // 1024, 'KB')
