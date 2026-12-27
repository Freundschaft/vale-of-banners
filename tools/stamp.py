"""Writes a short fingerprint of every folder and every large file in assets into index.html: python -I tools/stamp.py
Run it before each release. A browser then loads again only what really changed."""
import os, re, hashlib, json
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); out = {}
for d, _, fs in sorted(os.walk('assets')):
    d = d.replace(os.sep, '/'); h = hashlib.sha1()
    if d.startswith('assets/ui'): continue                      # the style sheet names these itself
    for f in sorted(fs):
        b = open(d + '/' + f, 'rb').read(); one = hashlib.sha1(b).hexdigest()
        if len(b) > 60000 and d != 'assets/portraits': out[d + '/' + f] = one[:8]
        else: h.update(f.encode() + one.encode()); out[d] = ''
    if d in out: out[d] = h.hexdigest()[:8]
s = open('index.html', encoding='utf-8', newline='').read(); t = re.sub(r'window\.VALE_A = \{.*?\};', lambda m: 'window.VALE_A = ' + json.dumps(out) + ';', s, count=1)
open('index.html', 'w', encoding='utf-8', newline='').write(t); print(len(out), 'entries', 'changed' if s != t else 'nothing changed')
