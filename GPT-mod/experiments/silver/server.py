# Loopback-only QA fixture. Serve the named offline output only, never an ancestor.
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import sys, threading, re, secrets, functools,urllib.parse
drop,qa=map(lambda x: Path(x).resolve(),sys.argv[1:3])
assert drop.name=='银结双相' and drop.parent.parent.name=='outputs' and qa.name=='knots-035'
stop=secrets.token_hex(20)
class Local(SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def do_POST(self):
        if self.path!='/stop/'+stop:return self.send_error(403)
        self.send_response(204);self.end_headers()
        threading.Thread(target=self.server.shutdown,daemon=True).start()
    def do_GET(self):
        p=Path(self.translate_path(self.path)).resolve()
        if not (p.is_file() and drop in p.parents and p.suffix.lower() in {'.html','.css','.js','.png','.svg','.webm','.mp4','.json','.md','.txt'}):return self.send_error(404)
        if self.headers.get('Range') and p.suffix in ('.mp4','.webm'):
            m=re.fullmatch(r'bytes=([0-9]+)-([0-9]*)',self.headers['Range'])
            size=p.stat().st_size
            if not m or int(m[1])>=size:return self.send_error(416)
            a=int(m[1]);b=min(int(m[2] or (size-1)),size-1)
            self.send_response(206)
            self.send_header('Content-Type',self.guess_type(str(p)))
            self.send_header('Accept-Ranges','bytes')
            self.send_header('Content-Range',f'bytes {a}-{b}/{size}');self.send_header('Content-Length',str(b-a+1));self.end_headers()
            with p.open('rb') as f:
                f.seek(a)
                try:self.wfile.write(f.read(b-a+1))
                except (ConnectionAbortedError,ConnectionResetError,BrokenPipeError):pass
        else:super().do_GET()
    def list_directory(self,path):return self.send_error(404)
    def log_request(self,code='-',size='-'):
        if str(code).startswith(('4','5')): print(code,self.path,flush=True)
with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Local,directory=drop)) as server:
    (qa/'qa-service.txt').write_text(f'http://127.0.0.1:{server.server_port}\n/stop/{stop}',encoding='ascii')
    server.serve_forever()

