"""The music of Vale of Banners, composed for this game and worked out sample by sample (no recordings, no samples).
Three layers of the same 24 bars, so the game can fade between them at any moment:
  bed  strings and harp, always there      tune  a flute that comes and goes      war  low strings, drums and horns for battle
python make.py <output folder> bed|tune|war     (needs numpy, scipy, ffmpeg)
Everything is written around a circle, so the end runs into the beginning without a seam."""
import sys, os, subprocess, numpy as np
from scipy.signal import lfilter, butter, sosfilt
SR, BPM, BARS = 44100, 88, 24
BEAT = 60 / BPM; N = int(round(BARS * 4 * BEAT * SR)); LEAD = 0.25   # a little extra before and after for the loop points
out, which = sys.argv[1], sys.argv[2]
rng = np.random.default_rng({'bed': 1, 'tune': 2, 'war': 3}[which])
mix = np.zeros((2, N))
NOTE = {'C': 0, 'C#': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def midi(s): return NOTE[s[:-1]] + 12 * (int(s[-1]) + 1)
CH = {'Dm': (2, 5, 9), 'Bb': (10, 2, 5), 'C': (0, 4, 7), 'F': (5, 9, 0), 'Gm': (7, 10, 2), 'Am': (9, 0, 4)}
BAR = 'Dm Dm Bb C Dm F Gm Am  Dm C Bb F Gm Dm Am Dm  F C Gm Dm Bb C Dm Dm'.split()
def put(a, beat, g=1., pan=0.):
    i = (int(round(beat * BEAT * SR)) + np.arange(len(a))) % N; th = (pan + 1) * np.pi / 4
    np.add.at(mix[0], i, a * g * np.cos(th)); np.add.at(mix[1], i, a * g * np.sin(th))
TAB = {}
def table(f, roll, tilt):   # one cycle with the overtones a bowed or blown note of this pitch has
    k = (round(f, 1), roll, tilt)
    if k not in TAB:
        h = np.arange(1, max(2, int(15000 / f)) + 1); amp = h ** -tilt * np.exp(-h * f / roll); ph = np.random.default_rng(7).uniform(0, 6.28, len(h)); x = np.arange(2049) / 2048 * 2 * np.pi
        TAB[k] = (amp[:, None] * np.sin(h[:, None] * x + ph[:, None])).sum(0) / np.sqrt((amp ** 2).sum())
    return TAB[k]
def wave(f, n, roll, tilt, vib=0.0, rate=5.2, drift=0.0015):
    t = np.arange(n) / SR; w = 1 + vib * np.sin(2 * np.pi * rate * rng.uniform(.9, 1.1) * t + rng.uniform(0, 6)) * np.minimum(1, t / .5) + drift * np.sin(2 * np.pi * rng.uniform(.2, .6) * t + rng.uniform(0, 6))
    p = (np.cumsum(f * w) / SR + rng.uniform()) % 1 * 2048; i = p.astype(int); tb = table(f, roll, tilt); return tb[i] + (tb[i + 1] - tb[i]) * (p - i)
def adsr(n, a, r, hold=None):
    t = np.arange(n) / SR; e = np.sin(np.minimum(1, t / a) * np.pi / 2) ** 2; T = n / SR; return e * np.sin(np.clip((T - t) / r, 0, 1) * np.pi / 2) ** 2
def strings(m, beat, beats, g, roll=1500, a=.5, r=.9, players=7):
    n = int((beats * BEAT + r * .8) * SR)
    for k in range(players):
        put(wave(hz(m) * (1 + rng.normal(0, .0028)), n, roll * rng.uniform(.85, 1.15), .9, .0035) * adsr(n, a * rng.uniform(.8, 1.3), r), beat + rng.uniform(0, .05), g / players ** .5, rng.uniform(-.8, .8))
def harp(m, beat, g, pan):   # a plucked string: noise going round a loop that dulls it a little every time
    f = hz(m); P = SR / f; k = int(P - .5); fr = P - .5 - k; n = int(SR * min(3.2, 1.2 + 260 / f)); x = np.zeros(n); b = rng.uniform(-1, 1, k + 1); b = lfilter([.35, .4, .25], 1, b); x[:k + 1] = b - b.mean()
    x -= .6 * np.concatenate([np.zeros(k // 5), x[:-(k // 5)]]) if k >= 5 else 0
    loss = .9965 if f < 300 else .994
    a = np.zeros(k + 3); a[0] = 1; a[k] = -loss * .5 * (1 - fr); a[k + 1] = -loss * .5; a[k + 2] = -loss * .5 * fr
    y = lfilter([1], a, x); y *= np.minimum(1, np.arange(n)[::-1] / (SR * .1)); put(y / (np.abs(y).max() + 1e-9), beat + rng.uniform(0, .015), g, pan)
def flute(m, beat, beats, g):
    n = int((beats * BEAT + .12) * SR); t = np.arange(n) / SR; e = adsr(n, .09, .16) * (.82 + .18 * np.minimum(1, t / .6))
    a = wave(hz(m), n, 1100, 1.5, .006, 4.8, .001); br = sosfilt(butter(2, [hz(m) * .8, min(9000, hz(m) * 5)], 'band', fs=SR, output='sos'), rng.normal(0, 1, n))
    put((a + .10 * br + .5 * br * np.exp(-t / .03) * .3) * e, beat + rng.uniform(0, .02), g, .15)
def horn(m, beat, beats, g, pan):
    n = int((beats * BEAT + .15) * SR); t = np.arange(n) / SR; b = np.minimum(1, t / .12) * np.exp(-t / 2.5)
    for d in (-.0018, .0021): put((wave(hz(m) * (1 + d), n, 420, .7, .002) * (1 - .55 * b) + wave(hz(m) * (1 + d), n, 1500, .55, .002) * .55 * b) * adsr(n, .06, .2), beat + rng.uniform(0, .02), g * .7, pan)
def drum(beat, f, dec, g, pan=0., skin=.5):
    n = int(SR * dec * 6); t = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f * (1 + .7 * np.exp(-t / .018))) / SR
    y = np.sin(ph) * np.exp(-t / dec) + .45 * np.sin(ph * 1.59) * np.exp(-t / dec / .45) + .25 * np.sin(ph * 2.14) * np.exp(-t / dec / .3)
    y += skin * sosfilt(butter(2, [180, 2600], 'band', fs=SR, output='sos'), rng.normal(0, 1, n)) * np.exp(-t / .022); put(y * np.minimum(1, t / .001), beat + rng.normal(0, .006), g * rng.uniform(.88, 1.08), pan)
def near(pc, lo): return lo + (pc - lo) % 12
TUNE = '''-:32 A4:2 F4:1 G4:1 G4:1.5 E4:.5 C4:2 D4:1 F4:1 Bb4:2 A4:3 G4:1 G4:1 Bb4:1 D5:2 A4:1.5 G4:.5 F4:2 E4:2 G4:1 E4:1 D4:3.5 -:.5
C5:2 A4:1 C5:1 E5:1.5 D5:.5 C5:2 D5:2 Bb4:1 G4:1 A4:3 F4:.5 G4:.5 Bb4:2 D5:1 F5:1 E5:1 D5:1 C5:1 G4:1 A4:2 F4:1 E4:1 D4:3.5 -:.5'''.split()
def tune():
    b = 0.
    for x in TUNE:
        n, d = x.split(':'); d = float(d)
        if n != '-': yield midi(n), b, d
        b += d
if which == 'bed':
    prev = None
    for i, c in enumerate(BAR):
        r, t3, f5 = CH[c]; B = i * 4
        strings(near(r, 36), B, 4, .55, 700); strings(near(r, 48), B, 4, .32, 1000)
        v = [near(p, 55) for p in (r, t3, f5)]; [strings(m, B, 4, .3, 1500) for m in v]
        if i >= 8: strings(near(t3 if i % 2 else f5, 69), B, 4, .13, 2200, 1.1)
        pat = [near(r, 50), near(f5, 50), near(r, 62), near(t3, 62), near(f5, 62), near(t3, 62), near(r, 62), near(f5, 50)]
        for k, m in enumerate(pat):
            if i % 8 == 7 and k > 4: continue
            harp(m, B + k * .5, .34 * (1.15 if k == 0 else rng.uniform(.7, .95)), -.35 + .1 * k)
        if i % 4 == 0: drum(B, 62, .32, .3, 0, .15)
    wet = .42
elif which == 'tune':
    for m, b, d in tune(): flute(m, b, d, .5)
    for i, c in enumerate(BAR[:8]):   # over the quiet first bars only single high harp notes
        r, t3, f5 = CH[c]
        for k, p in enumerate((f5, r, t3)): harp(near(p, 74), i * 4 + 1 + k, .22, .5 - .3 * k)
    wet = .6
else:
    for i, c in enumerate(BAR):
        r, t3, f5 = CH[c]; B = i * 4; lo = near(r, 36); fi = near(f5, lo)
        for k, m in enumerate((lo, lo, fi, lo, lo + 12, lo, fi, lo)):   # driving eighths
            strings(m, B + k * .5, .3, .85 if k in (0, 4) else .6, 1500, .02, .16, 5); strings(m + 12, B + k * .5, .3, .4, 2200, .02, .14, 5)
        for b, g in ((0, 1.), (1.5, .6), (2, .85), (3, .5), (3.5, .7)): drum(B + b, 58, .3, g * .95, -.15)
        for k in range(8): drum(B + k * .5, 118, .09, .22 if k % 2 else .32, .45, .9)
        if i % 4 == 3:
            for k in range(8): drum(B + 2 + k * .25, 84, .16, .3 + .07 * k, .3 - .08 * k)
        if i % 8 == 0: drum(B, 41, .7, 1.2, 0, .8)
        for p, pan in ((r, -.4), (f5, .4)): horn(near(p, 50), B, 1.4, .34, pan); horn(near(p, 50), B + 2.5, 1.3, .26, pan)
    for m, b, d in tune(): horn(m - 12 if m > 69 else m, b, d, .5, .1)
    wet = .28
t = np.arange(int(2.4 * SR)) / SR   # the hall
for c in range(2):
    ir = sosfilt(butter(1, [160, 4200], 'band', fs=SR, output='sos'), rng.normal(0, 1, len(t))) * np.exp(-t / .55) * np.minimum(1, t / .012); ir /= np.sqrt((ir ** 2).sum()); h = np.zeros(N); h[:len(ir)] = ir
    mix[c] += wet * np.fft.irfft(np.fft.rfft(mix[c]) * np.fft.rfft(h), N)
mix -= mix.mean(1, keepdims=True); rms = np.sqrt((mix ** 2).mean()); mix *= {'bed': .085, 'tune': .06, 'war': .12}[which] / rms; mix = np.tanh(mix * 1.1) / 1.1
print(which, round(N / SR, 3), 's, peak', round(abs(mix).max(), 2), 'seam', round(float(abs(mix[:, 0] - mix[:, -1]).max()), 4), 'loudest/quietest second', [round(float(f([np.sqrt((mix[:, i:i + SR] ** 2).mean()) for i in range(0, N - SR, SR)])), 3) for f in (max, min)])
L = int(LEAD * SR); y = np.concatenate([mix[:, -L:], mix, mix[:, :L]], 1).T.astype('<f4')
os.makedirs(out, exist_ok=True); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '96k', os.path.join(out, which + '.mp3')], input=y.tobytes(), check=True)
