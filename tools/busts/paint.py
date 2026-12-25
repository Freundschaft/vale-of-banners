import sys, os, json, random; id_ = sys.argv[1]; root = os.getcwd(); sys.path.insert(0, root); import importlib
d = f'out/{id_}'; os.makedirs(d + '/tx', exist_ok=True); J = json.load(open(f'out/{id_}.json')); os.chdir(d); random.seed(sum(map(ord, id_)))
for m in ('cast_c', 'cast_p', 'cast_h', 'cast_u'):
    if os.path.exists(f'{root}/{m}.py'):
        M = importlib.import_module(m)
        if hasattr(M, id_) and getattr(M, id_).__module__ == m: getattr(M, id_)(J['uv']); break
if os.path.exists('tx/hair2.png'):
    for l in J['layers']:
        if l['name'] == 'hair': l['tex'] = 'hair2'
need = {l['tex'] for l in J['layers']}; have = {f[:-4] for f in os.listdir('tx')}; print(id_, 'missing', sorted(need - have), 'unused', sorted(have - need)) if need != have else None
json.dump(J, open('model.json', 'w'))
