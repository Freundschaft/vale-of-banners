"""python build.py <takes folder> <game assets/voice folder>: finish the picked takes, write <hero>.mp3 and lines.json"""
import sys, os, json, subprocess, numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
from cast import HEROES, lines
SR, GAP = 44100, 0.3
D, OUT = sys.argv[1:3]
def hero(h):
    c = HEROES[h]; P = json.load(open(f'picks_{h}.json')); r = 2 ** (c['semi'] / 12); info, row, t = [], [], 0.0
    for k, i, text, _ in lines(h):
        a, sr = sf.read(f'{D}/{h}_{k}{i}_{P[k + str(i)]}.wav', dtype='float32')
        f = (f"silenceremove=start_periods=1:start_threshold=-42dB:stop_periods=-1:stop_duration=0.45:stop_threshold=-42dB,asetrate={int(sr * r)},aresample={SR},atempo={r ** -.75:.4f},{c['fx']},"
             f"loudnorm=I=-15:TP=-1.5:LRA=7,aresample={SR}")
        p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', f, '-f', 'f32le', '-ac', '1', '-'], input=a.tobytes(), capture_output=True, check=True)
        x = np.frombuffer(p.stdout, '<f4'); d = len(x) / SR
        if not np.isfinite(x).all() or d < 0.35 or np.sqrt((x ** 2).mean()) < 0.03: sys.exit(f'{h}: {text!r} came out broken or silent')
        x = np.clip(x, -1, 1); info.append([k, round(t, 3), round(d, 3), text]); row += [x, np.zeros(int(GAP * SR), '<f4')]; t += (len(x) + int(GAP * SR)) / SR
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', os.path.join(OUT, h + '.mp3')], input=(np.concatenate(row) * 32767).astype('<i2').tobytes(), check=True)
    return h, info
with ThreadPoolExecutor(8) as ex: L = dict(ex.map(hero, HEROES))
with open(os.path.join(OUT, 'lines.json'), 'w', newline='\n') as f: f.write('{\n' + ',\n'.join(f'"{h}": {json.dumps(v)}' for h, v in L.items()) + '\n}\n')
for h, v in L.items(): print(h, len(v), round(v[-1][1] + v[-1][2], 1), 's', os.path.getsize(os.path.join(OUT, h + '.mp3')) // 1024, 'KB; longest', max(v, key=lambda l: l[2])[2:], )
