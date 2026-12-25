import sys, os; sys.path.insert(0, os.getcwd()); os.makedirs('out', exist_ok=True); import importlib, traceback
ids = sys.argv[sys.argv.index('--') + 1:]; M = [importlib.import_module(m) for m in ('creatures', 'people', 'heroes', 'units') if os.path.exists(m + '.py')]
for i in ids:
    try: next(getattr(m, i) for m in M if hasattr(m, i) and getattr(m, i).__module__ == m.__name__)()
    except Exception: print(i, 'Error'); traceback.print_exc(file=sys.stdout)
