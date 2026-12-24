"""Cuts the death cries out of the raw takes and packs them into one file.
python cries.py <folder with qwen takes> <folder with moss takes> <game>/assets/sfx
Voices (Qwen3-TTS) give their first outcry per take; creatures (MOSS-SoundEffect) have several deaths in one take, split at the quiet moments."""
import sys, glob, os, json, subprocess, io, numpy as np, soundfile as sf
Q, M, OUT = sys.argv[1:4]; SR = 32000
# family: (semitones, longest cry in seconds, how many to keep)
FAM = {'man': (-2, 1.0, 4), 'lad': (-1, .9, 4), 'woman': (0, .9, 4), 'elder': (-1, 1.1, 4), 'imp': (2, .9, 5), 'crone': (0, 1.1, 4), 'brute': (-8, 1.2, 4),
       'pig': (0, 1.3, 4), 'beast': (0, 2.4, 3), 'bird': (0, 1.2, 4), 'wood': (0, 1.8, 3), 'machine': (0, 1.7, 3), 'bug': (0, 1.3, 4), 'stone': (0, 2.0, 3)}
def load(f, semi):
    r = 2 ** (semi / 12); sr = sf.info(f).samplerate
    af = f'asetrate={int(sr * r)},aresample={SR},atempo={min(2, max(.5, 1 / r ** .6)):.3f},highpass=f=70'
    return np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-af', af, '-f', 'f32le', '-ac', '1', '-'], stdout=subprocess.PIPE, check=True).stdout, '<f4').copy()
def bursts(y, gap):   # stretches louder than a tenth of the peak, joined over short gaps
    h = SR // 50; e = np.array([np.sqrt((y[i:i + h] ** 2).mean()) for i in range(0, len(y) - h, h)]); on = e > .1 * e.max(); out = []; k = 0
    while k < len(on):
        if not on[k]: k += 1; continue
        a = b = k
        while k < len(on) and k - b <= gap * 50:
            if on[k]: b = k
            k += 1
        out.append((a * h, (b + 1) * h, e[a:b + 1].max()))
    return out
def cut(y, a, b, longest):
    a = max(0, a - int(.01 * SR)); n = min(b + int(.05 * SR) - a, int(longest * SR), len(y) - a); s = y[a:a + n].copy(); s -= s.mean()
    f = int(.006 * SR); s[:f] *= np.linspace(0, 1, f); m = min(len(s), int((.45 if b - a > longest * SR else .1) * SR)); s[-m:] *= np.linspace(1, 0, m) ** 2
    w = SR // 20; l = max(np.sqrt((s[i:i + w] ** 2).mean()) for i in range(0, max(1, len(s) - w), SR // 100)); s *= .28 / l
    return np.where(abs(s) > .8, np.sign(s) * (.8 + .18 * np.tanh((abs(s) - .8) / .18)), s)
at, parts, pos = {}, [], .2; parts.append(np.zeros(int(.2 * SR)))
for k, (semi, longest, keep) in FAM.items():
    c = []
    for f in sorted(glob.glob(f'{Q}/{k}[0-9]_*.wav')):
        y = load(f, semi)
        for a, b, l in bursts(y, .12):
            if b - a > .28 * SR and l > .5 * max(x[2] for x in bursts(y, .12)): c.append((abs((b - a) / SR - longest * .75), f, y, a, b)); break
    for f in sorted(glob.glob(f'{M}/{k}-*.wav')):
        y = load(f, semi)
        for a, b, l in bursts(y, .22):
            if b - a > .3 * SR and l > .02: c.append((-l, f, y, a, b))
    c.sort(key=lambda x: x[0]); at[k] = []
    for q, f, y, a, b in c[:keep]:
        s = cut(y, a, b, longest); at[k].append([round(pos, 3), round(len(s) / SR, 3)]); parts += [s, np.zeros(int(.12 * SR))]; pos += (len(s) + int(.12 * SR)) / SR; print(k, os.path.basename(f), round(a / SR, 2), round(len(s) / SR, 2))
    if not at[k]: del at[k]; print(k, 'NOTHING')
w = io.BytesIO(); sf.write(w, np.concatenate(parts), SR, format='WAV', subtype='FLOAT')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', f'{OUT}/cries.mp3'], input=w.getvalue(), check=True)
json.dump(at, open(f'{OUT}/cries.json', 'w')); print(round(pos, 1), 's', os.path.getsize(f'{OUT}/cries.mp3') // 1024, 'KB')
