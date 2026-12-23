"""Makes the hero voices: assets/voice/<hero>.mp3 (all lines of one hero in a row) and assets/voice/lines.json.

Needs the kokoro-onnx package, ffmpeg, and the two Kokoro files (Apache 2.0), which are not part of this repo:
  python make.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> <output folder> [hero ...]
Run once per hero to use several cores, then once with --index to write lines.json.
"""
import json, os, subprocess, sys
SR = 44100
# v: blend of base voices, sp: pace, semi: pitch shift, fx: ffmpeg filters
ROOM = 'aecho=0.8:0.5:22:0.12'
HEROES = {
 'varka': dict(v={'am_onyx': .55, 'am_adam': .45}, sp=.98, semi=-5, fx='acrusher=bits=8:mix=0.25:mode=log,equalizer=f=110:t=q:w=1:g=5,equalizer=f=2600:t=q:w=1.2:g=3,aecho=0.8:0.5:18:0.18',
  sel=['What needs cutting?', 'Ready.', 'You have my cleaver.'], move=['On my way.', 'Point me at them.'], atk=['The cleaver is hungry!', 'Down you go!'], learn=['Good. Teach me more.'], kill=['One less.', 'Bigger than you have fallen.'], die=['Not... finished.'], back=['I am back. Angrier.']),
 'isolde': dict(v={'bf_isabella': .6, 'af_heart': .4}, sp=1.0, semi=1, fx='highpass=f=150,equalizer=f=4500:t=q:w=1:g=3,' + ROOM,
  sel=['The string is drawn.', 'I see them already.', 'Speak softly.'], move=['Light steps.', 'As the leaf falls.'], atk=['Four arrows. Count them.', 'Stand still, please.'], learn=['The bow remembers.'], kill=['Found the gap.', 'You never looked up.'], die=['The wood... grows quiet.'], back=['A new string, a new day.']),
 'brannoc': dict(v={'bm_george': .6, 'bm_lewis': .4}, sp=1.0, semi=-3, fx='equalizer=f=130:t=q:w=1:g=5,equalizer=f=2200:t=q:w=1:g=3,' + ROOM,
  sel=['Aye, I am listening.', 'Solid as ever.', 'Need a wall?'], move=['Slow and certain.', 'Mind your toes!'], atk=['Not one step back!', 'Hammer and stone!'], learn=['Ha! Old bones can still learn.'], kill=['Broke on me, they did.', 'Next!'], die=['Even walls... fall.'], back=['Mortar is dry. Let us go.']),
 'tamsin': dict(v={'bf_emma': .6, 'af_bella': .4}, sp=1.03, semi=-.8, fx='equalizer=f=1800:t=q:w=1:g=2,' + ROOM,
  sel=['My oath stands.', 'Shield is up.', 'Give the word.'], move=['Holding formation.', 'Forward, then.'], atk=['For everyone behind me!', 'Face me!'], learn=['Every drill counts.'], kill=['You fought well. Not well enough.', 'The line holds.'], die=['Hold... without me.'], back=['I made a promise.']),
 'oriel': dict(v={'af_heart': .5, 'bf_alice': .5}, sp=.93, semi=1.5, fx='chorus=0.7:0.8:28|44:0.25|0.2:0.25|0.35:1.6|1.3,aecho=0.8:0.7:90|180:0.25|0.15',
  sel=['Morning finds you.', 'I am listening.', 'Sing, and I will answer.'], move=['Where the light leads.', 'Gently, now.'], atk=['Let there be no shadow here.', 'Dawn does not ask.'], learn=['A new verse.'], kill=['Rest, and be forgiven.', 'The song goes on.'], die=['The light... dims.'], back=['Every night ends.']),
 'pell': dict(v={'bm_fable': .6, 'am_michael': .4}, sp=.94, semi=-1.8, fx='equalizer=f=200:t=q:w=1:g=3,lowpass=f=9000,' + ROOM,
  sel=['Hm? Oh. Yes, friend?', 'The moss says hello.', 'Roots are patient. So am I.'], move=['One hoof, then the other.', 'Mind the mushrooms.'], atk=['The forest has had enough.', 'You trod on something precious.'], learn=['Ah, something new is sprouting.'], kill=['You will make fine soil.', 'Hush now. Grow.'], die=['Back... to the earth.'], back=['Look at that. Spring again.']),
 'quill': dict(v={'am_puck': .5, 'am_echo': .5}, sp=1.1, semi=1.8, fx='acrusher=bits=9:mix=0.15:mode=log,tremolo=f=11:d=0.25,equalizer=f=3000:t=q:w=1:g=4,highpass=f=160',
  sel=['Shiny? Where?', 'You did not see me here.', 'What is it worth?'], move=['Gone already.', 'Over the rooftops.'], atk=['I will be taking that!', 'Quick, quick, done!'], learn=['Ooh. A new trick.'], kill=['Finders keepers.', 'Check your pockets.'], die=['Caught? Me?'], back=['You missed a feather.']),
 'nyx': dict(v={'bf_isabella': .5, 'af_nicole': .2, 'bf_emma': .3}, sp=.92, semi=-3, fx='chorus=0.7:0.8:35|52:0.35|0.28:0.3|0.4:2|1.6,aecho=0.8:0.6:70|130:0.28|0.16,equalizer=f=180:t=q:w=1:g=3',
  sel=['You called?', 'I was already listening.', 'Yes?'], move=['Through the dark, then.', 'They will never see me.'], atk=['Mine.', 'Sleep now.'], learn=['The hollow deepens.'], kill=['How quickly they fall.', 'Another empty shell.'], die=['Finally... quiet.'], back=['Shadows do not die.']),
 'brenna': dict(v={'af_kore': .5, 'af_sarah': .5}, sp=1.02, semi=-1.6, fx='acrusher=bits=10:mix=0.12:mode=log,equalizer=f=160:t=q:w=1:g=4,equalizer=f=3200:t=q:w=1:g=2,' + ROOM,
  sel=['Come, warm yourself.', 'The hearth is lit.', 'All my sparks are listening.'], move=['Keep the embers close.', 'Follow the glow.'], atk=['Burn bright, little ones!', 'Out of my kitchen!'], learn=['More wood for the fire.'], kill=['Ash and memory.', 'You got too close.'], die=['Keep it... burning.'], back=['One ember is enough.']),
 'odo': dict(v={'bm_lewis': .4, 'am_puck': .6}, sp=1.12, semi=3.5, fx='equalizer=f=1800:t=q:w=1:g=3,highpass=f=140',
  sel=['Yes, yes, what is it?', 'Mind the springs!', 'I had it working a minute ago.'], move=['Right away!', 'Short legs, quick feet.'], atk=['Stand clear, I built this one myself!', 'Testing, testing!'], learn=['Oh, that goes there!'], kill=['Ha! It works!', 'Back to the workshop with you!'], die=['That was not... in the plans.'], back=['Version two!']),
}
KINDS = ['sel', 'move', 'atk', 'learn', 'kill', 'die', 'back']
GAP = 0.3   # silence between two lines, so a player that starts a hair early or late never cuts into the next

def make(models, out, hero):
    import numpy as np
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(models, 'kokoro-v1.0.onnx'), os.path.join(models, 'voices-v1.0.bin'))
    c = HEROES[hero]; r = 2 ** (c['semi'] / 12); style = sum(k.get_voice_style(n) * w for n, w in c['v'].items())
    row, info, t = [], [], 0.0
    for kind in KINDS:
        for text in c[kind]:
            a, sr = k.create(text, voice=style, speed=c['sp'] / r, lang='en-us' if hero in ('varka', 'quill', 'brenna') else 'en-gb')
            # resampling moves pitch and throat size together; the pace above makes up for the change in length
            f = f"asetrate={int(sr * r)},aresample={SR},{c['fx']},silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-16:TP=-1.5:LRA=7,aresample={SR}"
            p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', f, '-f', 'f32le', '-ac', '1', '-'], input=a.astype('<f4').tobytes(), capture_output=True, check=True)
            x = np.frombuffer(p.stdout, '<f4'); bad = int((~np.isfinite(x)).sum()); x = np.clip(np.nan_to_num(x, nan=0, posinf=0, neginf=0), -1, 1).astype('<f4'); d = len(x) / SR
            if bad or d < 0.4 or np.sqrt((x ** 2).mean()) < 0.03: sys.exit(f'{hero}: the line {text!r} came out broken or silent; one of its effects does not work')
            info.append([kind, round(t, 3), round(d, 3), text]); row += [x, np.zeros(int(GAP * SR), '<f4')]; t += d + int(GAP * SR) / SR
    os.makedirs(out, exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', os.path.join(out, hero + '.mp3')], input=(np.concatenate(row) * 32767).astype('<i2').tobytes(), check=True)
    json.dump(info, open(os.path.join(out, hero + '.part.json'), 'w'))
    print(hero, round(t, 1), 's', os.path.getsize(os.path.join(out, hero + '.mp3')) // 1024, 'KB')

if __name__ == '__main__':
    models, out, who = sys.argv[1], sys.argv[2], sys.argv[3:]
    if who == ['--index']:
        L = {}
        parts = {h: os.path.join(out, h + '.part.json') for h in HEROES}
        for h, p in parts.items():
            with open(p) as f: L[h] = json.load(f)
        with open(os.path.join(out, 'lines.json'), 'w', newline='\n') as f: f.write('{\n' + ',\n'.join(f'"{h}": {json.dumps(v)}' for h, v in L.items()) + '\n}\n')
        for p in parts.values(): os.remove(p)
    else:
        for h in who or HEROES: make(models, out, h)
