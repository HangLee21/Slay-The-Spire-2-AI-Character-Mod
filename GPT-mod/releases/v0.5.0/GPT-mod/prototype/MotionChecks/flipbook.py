"""Build a single-file viewer for motion snapshots exported by the separate Godot check."""
import base64
import json
from pathlib import Path
import re
import shutil
import struct
import tempfile
from check import run, sha

HERE=Path(__file__).resolve().parent


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read_book(raw, result):
    pictures={}
    for line in raw.splitlines():
        if line.startswith("PAINT "):
            _,key,data=line.split(" ",2)
            require(key not in pictures and re.fullmatch("[a-z]+",key), "Invalid texture name")
            decoded=base64.b64decode(data, validate=True)
            require(decoded.startswith(b"\x89PNG\r\n\x1a\n"), "Unreadable texture "+key)
            w,h=struct.unpack(">II",decoded[16:24])
            require((w==h==1254 if key!="courtyard" else w==h*2), "Unexpected dimensions for "+key)
            pictures[key]="data:image/png;base64,"+data
    report=next(line[12:] for line in raw.splitlines() if line.startswith("FLIPBOOK_OK "))
    book=json.loads(report)
    require(set(book["drawings"])|{"courtyard"} == set(pictures) and len(pictures)==19, "Missing image")
    require(len(book["clips"])==12 and set(book["clips"])==set(result["clips_ms"]), "Clip inventory mismatch")
    samples=keys=0
    for name,clip in book["clips"].items():
        seq=clip["frames"]
        ticks=clip["ticks"]
        require(len(ticks)==result["clips_ms"][name] and seq[0][0]==0, "Duration or initial frame mismatch")
        samples+=len(ticks)
        keys+=len(seq)
        idx=0
        for ms,(x,y,sx,sy) in enumerate(ticks):
            if idx+1<len(seq) and seq[idx+1][0]<=ms:
                idx+=1
            require(abs(x-sx-8000)<=1 and sy==-2000, "Shadow mismatch")
            require(seq[idx][1] in book["drawings"], "Unknown drawing")
        for ms,key,x,y in clip["marks"]:
            cur=next(p for t,p in reversed(seq) if t<=ms)
            require(cur==key and abs(x*1000-ticks[ms][0])<=1 and abs(y*1000-ticks[ms][1])<=1,
                    f"Landmark mismatch in {name} at {ms}")
    require(keys==result["pose_keys"] and samples==book["samples"], "Inconsistent sampling")
    book.update(keyframes=keys,pictures=pictures,pck=result["pck_sha256"],source=result["ink_motion_sha256"],godot=result["godot"])
    return book


def format_html(book):
    src=(HERE/"flipbook.html.in").read_text(encoding="utf-8-sig")
    for marker,file in [("%%STYLE%%","flipbook.css"),("%%PROGRAM%%","flipbook.js")]:
        require(src.count(marker)==1, "Template error")
        src=src.replace(marker,(HERE/file).read_text(encoding="utf-8-sig").strip())
    require(src.count("%%DATA%%")==1, "Missing data slot")
    payload=json.dumps(book,ensure_ascii=True,separators=(",",":"),sort_keys=True).replace("<",r"\u003c")
    return src.replace("%%DATA%%",payload).encode("utf-8")


def build(work,env,godot,package,result,dest,verify,replace):
    dest=dest.resolve()
    require(dest.suffix.lower()==".html" and dest.parent.is_dir(), "Provide an HTML path inside an existing directory")
    shutil.copyfile(HERE/"flipbook.gd",work/"flipbook.gd")
    raw=run(work,env,godot,"--headless","--path",work,"--script","res://flipbook.gd",
            "--quit-after","6","--","flipbook",package,marker="FLIPBOOK_OK ")
    book=read_book(raw,result)
    data=format_html(book)
    require(sha(package)==result["pck_sha256"], "PCK changed while making flipbook")
    if verify or (dest.exists() and not replace):
        require(dest.read_bytes()==data, "Stale flipbook. Review before rebuilding with --replace-flipbook.")
    else:
        with tempfile.NamedTemporaryFile(dir=dest.parent,suffix=".tmp",delete=False) as f:
            tmp=Path(f.name)
            f.write(data)
        try:
            require(tmp.read_bytes()==data,"Cannot verify flipbook")
            tmp.replace(dest)
        finally:
            tmp.unlink(missing_ok=True)
    print("FLIPBOOK_OK",book["samples"],"samples",book["keyframes"],"keyframes",sha(dest))
