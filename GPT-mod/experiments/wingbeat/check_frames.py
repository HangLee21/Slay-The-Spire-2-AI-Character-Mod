"""Compare rendered frame data, reporting both file identity and RGB precision.

The GPU may round samples differently. Never allow a shifted outline, a two-step
channel change or a diffuse color shift to pass as subpixel rounding.
"""
from pathlib import Path
import json
import subprocess
import sys

def inspect_frames(first,second,decoder):
    def decode(p):
        data=subprocess.check_output([str(decoder),"-loglevel","error","-nostdin","-i",str(p),
            "-frames:v","1","-pix_fmt","rgb24","-f","rawvideo","pipe:1"])
        if len(data)!=1280*720*3: raise ValueError("Unexpected image size")
        return data
    files=sorted(p.name for p in first.glob("stage-*.png"))
    if len(files)!=26 or files!=sorted(p.name for p in second.glob("stage-*.png")):
        raise ValueError("Mismatched frame inventory")
    changes=[]
    for name in files:
        a=first/name
        b=second/name
        if a.read_bytes()==b.read_bytes(): continue
        aa,bb=decode(a),decode(b)
        values=[(i,abs(c-d)) for i,(c,d) in enumerate(zip(aa,bb)) if c!=d]
        peak=max((j for _,j in values),default=0)
        pixels=len({i//3 for i,_ in values})
        changes.append(dict(file=name,rgb_channels=len(values),pixels=pixels,peak=peak))
    results={"frames":len(files),"byte_identical":len(files)-len(changes),"changes":changes}
    print(json.dumps(results))
    if any(x["peak"]>1 or x["rgb_channels"]>16 for x in changes):
        raise ValueError("Differences exceed 8-bit GPU rounding")
    return results

if __name__=="__main__":
    inspect_frames(*(Path(x) for x in sys.argv[1:]))
