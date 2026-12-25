"""Cuts the painted hero portraits for the game.
python tools/art/portraits.py <folder with varka.png, isolde.png, ...>
Writes assets/portraits/<hero>.webp (large) and assets/icons/hero/<hero>.webp (close to the face, for small places)."""
import os, sys
from PIL import Image
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets')
# the face for the small pictures: left, top, side, as parts of the painting
FACE = dict(varka=(.08, .06, .78), isolde=(.17, .03, .72), brannoc=(.08, .05, .80), tamsin=(.14, .03, .70), oriel=(.16, .03, .72),
            pell=(.10, .03, .78), quill=(.10, .12, .74), nyx=(.16, .03, .72), brenna=(.22, .05, .72), odo=(.07, .035, .86))
os.makedirs(os.path.join(HERE, 'portraits'), exist_ok=True)
for h, (x, y, s) in FACE.items():
    im = Image.open(os.path.join(sys.argv[1], h + '.png')).convert('RGB'); w = im.width; e = round(w * .035)   # without the bare canvas at the edge
    im.crop((e, e, w - e, w - e)).resize((512, 512), Image.LANCZOS).save(os.path.join(HERE, 'portraits', h + '.webp'), quality=84, method=6)
    im.crop((round(x * w), round(y * w), round((x + s) * w), round((y + s) * w))).resize((160, 160), Image.LANCZOS).save(os.path.join(HERE, 'icons', 'hero', h + '.webp'), quality=86, method=6)
