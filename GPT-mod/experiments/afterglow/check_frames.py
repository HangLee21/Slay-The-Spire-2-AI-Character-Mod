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
    if len(frames)!=94 or frames!=files("confirm"):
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
    def key(i): return f"stage-{i:03d}.png"
    guides=[56,185,230,373,480,541,617,726,847,989,1130,1241,1345,1430,1499]
    area={}
    if {key(i) for i in guides}!=set(files("protected")): raise ValueError("Missing hidden controls")
    for n in guides:
        name=key(n)
        d=delta(root/"release"/name,root/"protected"/name)
        hit=np.nonzero(d>3)
        if n==1499:
            if len(hit[0]):raise ValueError("Landscape persists after removal")
            continue
        threshold=120000 if n in (56,185,230,373,726,1345) else 6500
        if len(hit[0])<threshold or d[:29].max()>1 or d[607:].max()>1:
            raise ValueError(f"Paint or HUD extent {n}: pixels {len(hit[0])}, edge {d[:29].max()}/{d[607:].max()}")
        # Only the little landscape should differ after the large tableau leaves.
        if threshold==6500 and (hit[1].max()>592 or hit[0].max()>550):
            raise ValueError("Scenery strayed into enemy space "+name)
        area[name]=[int(j) for j in (hit[1].min(),hit[0].min(),hit[1].max(),hit[0].max(),len(hit[0]))]
    if {key(i) for i in guides}!=set(files("gl")): raise ValueError("OpenGL samples missing")
    motion={}
    for tag in ("gl","release"):
        for a,b,threshold in [(56,230,58000),(373,480,90000),(726,847,81000),(480,989,18000),(1241,1499,35000)]:
            d=delta(*(root/tag/key(i) for i in [a,b]))
            count=int(np.count_nonzero(d[:600]>10))
            if count<threshold:raise ValueError(f"Static panel {tag} {a}/{b} count={count}")
            motion[f"{tag}-{a}-{b}"]=count
    result=dict(repeated=len(frames),identical=same,rounding=deltas,protected=area,cleared_at=1499,gl=len(files("gl")),changes=motion)
    (work/"render-check.json").write_text(json.dumps(result,indent=2),encoding="utf8")
    print("RIVER_FRAME_OK",json.dumps(result))
    return result

if __name__=="__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("scratch",type=Path)
    cli.add_argument("ffmpeg",type=Path)
    args=cli.parse_args()
    verify(args.scratch,args.ffmpeg)
