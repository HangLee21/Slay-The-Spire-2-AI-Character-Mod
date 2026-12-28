"""Compare original PNG renders from the mounted pack. No frame interpolation."""
from pathlib import Path
import argparse,subprocess,json
import numpy as np

def verify(work,decoder):
    root=work/"frames"
    def read(p):
        raw=subprocess.check_output([decoder,"-hide_banner","-loglevel","error","-nostdin",
            "-i",p,"-frames:v","1","-pix_fmt","rgb24","-f","rawvideo","pipe:1"])
        return np.frombuffer(raw,dtype=np.uint8).reshape((720,1280,3))
    def delta(p,q):
        return np.max(np.abs(read(p).astype(np.int16)-read(q)),axis=2)
    def files(label):
        return sorted(p.name for p in (root/label).glob("stage-*.png"))
    frames=files("release")
    if len(frames)!=50 or frames!=files("confirm"):
        raise ValueError("Missing repeated samples")
    same,deltas=0,{}
    for name in frames:
        p,q=root/"release"/name,root/"confirm"/name
        if p.read_bytes()==q.read_bytes():
            same+=1
            continue
        d=delta(p,q)
        deltas[name]=[int(np.count_nonzero(d)),int(d.max())]
        if deltas[name][0]>24 or d.max()>1:
            raise ValueError("Rehearsals drifted %s %s" % (name,deltas[name]))
    area={}
    for name in files("protected"):
        d=delta(root/"release"/name,root/"protected"/name)
        hit=np.nonzero(d>3)
        if len(hit[0])<30000 or d[:29].max()>1 or d[607:].max()>1:
            raise ValueError("Unexpected paint extent "+name)
        area[name]=[int(j) for j in (hit[1].min(),hit[0].min(),hit[1].max(),hit[0].max(),len(hit[0]))]
    if len(area)!=5: raise ValueError("Expected five stage-on vs stage-hidden comparisons")
    if len(files("gl"))!=19: raise ValueError("OpenGL proof missing")
    # Different renderers needn't quantize alike. Verify a changing scene on both.
    for tag in ("gl","release"):
        for a,b in (("051","065"),("347","362"),("646","658")) if tag=="gl" else (("052","065"),("347","362"),("646","665")):
            d=delta(*(root/tag/("stage-"+i+".png") for i in [a,b]))
            if np.count_nonzero(d>16)<28000:
                raise ValueError("Static scene in "+tag+" "+a)
    result=dict(repeated=len(frames),identical=same,rounding=deltas,protected=area,gl=len(files("gl")))
    (work/"render-check.json").write_text(json.dumps(result,indent=2),encoding="utf8")
    print("RIVER_FRAME_OK",json.dumps(result))
    return result

if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("scratch",type=Path)
    cli.add_argument("ffmpeg",type=Path)
    args=cli.parse_args()
    verify(args.scratch,args.ffmpeg)
