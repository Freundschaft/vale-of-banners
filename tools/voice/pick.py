"""Measure every take (length, silence, pitch, timbre) and choose, per hero, takes that are sound and closest to one common voice.
python pick.py <takes folder> hero ...  -> picks_<hero>.json"""
import sys, json, glob, os, numpy as np, soundfile as sf, librosa
from cast import lines
D = sys.argv[1]
def feat(p, text):
    a, sr = sf.read(p, dtype='float32'); a, _ = librosa.effects.trim(a, top_db=35); d = len(a) / sr
    if d < .25: return None
    f0, vo, _ = librosa.pyin(a, fmin=60, fmax=700, sr=sr, frame_length=1024); v = f0[~np.isnan(f0)]
    mf = librosa.feature.mfcc(y=a, sr=sr, n_mfcc=20)[1:]; e = librosa.feature.rms(y=a)[0]; mf = mf[:, e[:mf.shape[1]] > e.max() * .15]
    syl = max(1, sum(c in 'aeiouy' and (i == 0 or text.lower()[i-1] not in 'aeiouy') for i, c in enumerate(text.lower())))
    return dict(d=d, rate=d / syl, pitch=float(np.median(v)) if len(v) > 4 else 0, spread=float(12 * np.log2(np.percentile(v, 90) / np.percentile(v, 10))) if len(v) > 4 else 0, mf=mf.mean(1), peak=float(abs(a).max()))
for h in sys.argv[2:]:
    T = {}
    for k, i, text, _ in lines(h):
        T[k + str(i)] = {int(p.rsplit('_', 1)[1][:-4]): f for p in glob.glob(f'{D}/{h}_{k}{i}_*.wav') if (f := feat(p, text)) and .09 < f['rate'] < (1.6 if k == 'die' else 1.0 if '?' in text[:4] else .62) and f['d'] < 5.2}
    allm = np.array([f['mf'] for t in T.values() for f in t.values()]); sd = allm.std(0) + 1e-6; c = np.median(allm, 0)
    # takes numbered 99 were approved by ear: they are used, and the rest has to sound like them
    fixed = [t[99]['mf'] for t in T.values() if 99 in t]
    # lines chosen earlier stay as they are, and new ones have to sound like them
    old = json.load(open(f'picks_{h}.json')) if os.path.exists(f'picks_{h}.json') else {}; old = {l: n for l, n in old.items() if n in T.get(l, {})}
    if old: fixed = [T[l][n]['mf'] for l, n in old.items() if l[:3] != 'die']
    if fixed: c = np.mean(fixed, 0)
    for _ in range(6):   # settle on one voice: choose the closest takes, move the centre there, repeat
        P = {l: old[l] if l in old else 99 if 99 in t else min(t, key=lambda s: np.sqrt((((t[s]['mf'] - c) / sd) ** 2).mean()) + (.25 * t[s]['d'] if l[:3] == 'die' else 0) - (.03 * min(t[s]['spread'], 12) if l[:3] in ('atk', 'mov', 'kil') else 0)) for l, t in T.items() if t}
        if not fixed: c = np.mean([T[l][s]['mf'] for l, s in P.items()], 0)
    json.dump(P, open(f'picks_{h}.json', 'w'))
    miss = [l for l, t in T.items() if not t]
    print(h, 'missing', miss, ' '.join(f"{l}:{s}({T[l][s]['pitch']:.0f}Hz {T[l][s]['d']:.1f}s d{np.sqrt((((T[l][s]['mf'] - c) / sd) ** 2).mean()):.1f})" for l, s in P.items()), 'usable', [len(t) for t in T.values()], flush=True)
