# Local helper for the art build: serves the game folder and saves files the build page POSTs.
# Only paths inside game/assets/ can be written. Run from anywhere:  python tools/art/serve.py [port]
import http.server, os, sys, urllib.parse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ASSETS = os.path.join(ROOT, 'assets')

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def do_POST(self):
        q = urllib.parse.urlparse(self.path)
        if q.path != '/save':
            self.send_error(404); return
        rel = urllib.parse.parse_qs(q.query).get('path', [''])[0]
        dest = os.path.abspath(os.path.join(ASSETS, rel))
        if not rel or not dest.startswith(ASSETS + os.sep):
            self.send_error(400, 'bad path'); return
        n = int(self.headers.get('Content-Length', '0'))
        data = self.rfile.read(n)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, 'wb') as f:
            f.write(data)
        self.send_response(200); self.end_headers(); self.wfile.write(b'ok')
        print('saved', rel, len(data), 'bytes')

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8750
    http.server.ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
