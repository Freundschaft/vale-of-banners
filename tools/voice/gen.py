"""python gen.py <out> <seed> <threads> hero ...: raw takes, all twelve lines of a hero in one batch"""
import os, sys, time
os.environ['HF_HUB_OFFLINE'] = '1'
import numpy as np, soundfile as sf, torch
from qwen_tts import Qwen3TTSModel
from cast import lines
out, seed, thr, hs = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
torch.set_num_threads(thr); os.makedirs(out, exist_ok=True)
m = Qwen3TTSModel.from_pretrained(os.environ['QWEN_MODEL'], device_map='cpu', dtype=torch.bfloat16 if os.environ.get('BF') else torch.float32)
for h in hs:
    L = [l for l in lines(h) if not os.path.exists(f'{out}/{h}_{l[0]}{l[1]}_{seed}.wav')]
    if not L: continue
    t = time.time(); torch.manual_seed(seed)
    w, sr = m.generate_voice_design(text=[l[2] for l in L], language=['English'] * len(L), instruct=[l[3] for l in L], max_new_tokens=70)
    for l, a in zip(L, w): sf.write(f'{out}/{h}_{l[0]}{l[1]}_{seed}.wav', np.asarray(a, dtype='f4'), sr)
    print(h, seed, 'lines', len(L), 'took', round(time.time() - t), 's, audio', round(sum(len(a) for a in w) / sr, 1), 's', flush=True)
