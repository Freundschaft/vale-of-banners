"""Cuts, levels and packs the fight and spell sounds made with MOSS-SoundEffect v2.0 (Apache 2.0).
python build.py takes.json <folder with the takes> <game>/assets/sfx
takes.json: {name: {file, a, b, fade, level, even}}; a = start in seconds or "on" for the first loud moment, b = length, level = loudest 50 ms (RMS)"""
import sys, json, os, io, subprocess, numpy as np, soundfile as sf
T = json.load(open(sys.argv[1])); os.makedirs(sys.argv[3], exist_ok=True)
for n, t in T.items():
    y, sr = sf.read(os.path.join(sys.argv[2], t['file'])); p = abs(y).max()
    a = max(0, int(np.argmax(abs(y) > .12 * p) - .004 * sr)) if t.get('a', 'on') == 'on' else int(t['a'] * sr)
    y = y[a:a + int(t['b'] * sr)].copy(); y -= y.mean(); k = int(.002 * sr); y[:k] *= np.linspace(0, 1, k); m = int(t.get('fade', .15) * sr); y[-m:] *= np.linspace(1, 0, m) ** 2
    if t.get('even'):   # lifts the quiet parts: 0 = as it is, 1 = equally loud all along
        w = int(.15 * sr); v = np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'same')); y = y * (np.maximum(v, v.max() * .02) / v.max()) ** -t['even']; y[:k] *= np.linspace(0, 1, k); y[-m:] *= np.linspace(1, 0, m)
    e = max(np.sqrt((y[i:i + sr // 20] ** 2).mean()) for i in range(0, max(1, len(y) - sr // 20), sr // 200)); g = t.get('level', .3) / e
    y = y * g; y = np.where(abs(y) > .8, np.sign(y) * (.8 + .19 * np.tanh((abs(y) - .8) / .19)), y)   # round off the few highest peaks
    w = io.BytesIO(); sf.write(w, y, sr, format='WAV', subtype='FLOAT')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '112k', f'{sys.argv[3]}/{n}.mp3'], input=w.getvalue(), check=True)
    print(n, round(len(y) / sr, 2), 's gain', round(g, 2), 'peak', round(abs(y).max(), 2))
