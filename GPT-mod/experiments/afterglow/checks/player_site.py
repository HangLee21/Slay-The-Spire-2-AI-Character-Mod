"""Loopback fixture for checking the three standalone viewers. Not part of the mod."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import re
import secrets
import sys
import threading

ROOT = Path(sys.argv[1]).resolve()
SITE = ROOT / "output/playwright/site"
STOP = "/stop/" + secrets.token_hex(24)
PAGES = {"照影对照.html", "能力图鉴.html", "同帧对照.html", "留白-照影.mp4",
         "映片/月落.mp4", *(f"映片/{n:02d}.mp4" for n in range(28))}


class LocalView(SimpleHTTPRequestHandler):
    def do_POST(self):
        if not secrets.compare_digest(self.path, STOP):
            return self.send_error(403)
        self.send_response(204)
        self.end_headers()
        threading.Thread(target=self.server.shutdown, daemon=True).start()

    def send_head(self):
        path = Path(self.translate_path(self.path)).resolve()
        if not path.is_relative_to(SITE) or path.relative_to(SITE).as_posix() not in PAGES or not path.is_file():
            return self.send_error(404)
        size = path.stat().st_size
        value = self.headers.get("Range") if path.suffix == ".mp4" else None
        start, end = 0, size - 1
        if value:
            m = re.fullmatch(r"bytes=([0-9]+)-([0-9]*)", value)
            if not m:
                return self.send_error(416)
            start = int(m[1])
            end = min(int(m[2] or end), end)
            if end < start:
                return self.send_error(416)
        self.send_response(206 if value else 200)
        self.send_header("Content-Type", "video/mp4" if path.suffix == ".mp4" else "text/html; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        if value:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        if path.suffix == ".mp4":
            self.send_header("Accept-Ranges", "bytes")
        self.count = end-start+1
        self.send_header("Content-Length", str(self.count))
        self.end_headers()
        stream = path.open("rb")
        stream.seek(start)
        return stream

    def copyfile(self, source, outputfile):
        try:
            while self.count:
                data = source.read(min(self.count, 65536))
                if not data:
                    break
                outputfile.write(data)
                self.count -= len(data)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass  # A media seek or chapter change can cancel the previous request.

    def log_request(self, *args):
        pass


if __name__ == "__main__":
    if not all((SITE / name).is_file() for name in PAGES):
        raise ValueError("Create the review copy with folio.py first")
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(LocalView, directory=SITE)) as service:
        endpoint = SITE.parent / "review.json"
        endpoint.write_text(json.dumps(dict(origin=f"http://127.0.0.1:{service.server_port}", stop=STOP)), "ascii")
        print("Local preview ready", service.server_port, flush=True)
        service.serve_forever()
