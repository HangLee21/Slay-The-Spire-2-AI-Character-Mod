"""Read-only checks on rehearsal captures and the decoded delivery videos."""
import argparse, hashlib, json, subprocess
from pathlib import Path
import numpy as np

def require(condition, text):
    if not condition:
        raise ValueError(text)

def read_still(decoder, path, width=1280, height=720):
    buf = subprocess.check_output([decoder, "-hide_banner", "-nostdin", "-loglevel", "error",
        "-i", path, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"])
    return np.frombuffer(buf, np.uint8).reshape((height, width, 3))

def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()

def measure(decoder, root):
    def still(group, n, w=1280, h=720):
        return read_still(decoder, root/f"frames/{group}/stage-{n:03}.png", w, h)
    diffs = {}
    keys = [65, 220, 378, 513, 666]
    for index in keys:
        control = still("baseline",index).astype(np.int16)
        current = still("release",index).astype(np.int16)
        delta = np.max(np.abs(current[:600]-control[:600]), axis=2)
        hot = int(np.count_nonzero(delta>5))
        if index==220:
            require(delta.max()<=1, "Sun should be the same")
        else:
            require(hot>70000, f"Insufficient change at {index}")
        diffs[str(index)]=hot
    for g,n in {"crowd":9,"classic":6,"wide":6,"detail":16,"baseline":5}.items():
        require(len(list((root/f"frames/{g}").glob("stage-*.png")))==n, f"Missing frames in {g}")
    side = {}
    # Include the far corners of the room as controls. No new landscape
    # may reach into the top / bottom margins, nor the wide room wings.
    for group,w,h in [("wide",1720,720),("classic",1280,960)]:
        stand = still(group,75,w,h)
        worst=0
        for frame in [378,513,651,670,690]:
            d=np.max(np.abs(stand.astype(np.int16)-still(group,frame,w,h)),axis=2)
            outer=max(d[:25].max(),d[-37:].max())
            if group=="wide":
                outer=max(outer,d[:,:75].max(),d[:,-75:].max())
            worst=max(worst,int(outer))
        require(worst<=2, f"Paint escaped onto margins of {group}: {worst}")
        side[group]=worst
    stage_info={}
    # Ignore the caption and static portions outside the effects. Use
    # decoded H.264 samples, not presentation timestamps, to find holds.
    intervals={"R26":(36,114),"R02":(197,237),"R03":(351,396),"R04":(495,555),"R20":(646,714)}
    tests={}
    for movie,label in [("release","release"),("earlier","baseline")]:
        rawsize=720*1280*3
        error={}
        n=0
        prev=None
        path=root/f"{movie}.mp4"
        with subprocess.Popen([str(decoder), "-v", "error", "-nostdin", "-i",str(path),
                               "-an", "-f","rawvideo","-pix_fmt","rgb24","pipe:1"], stdout=subprocess.PIPE) as stream:
            while True:
                b=stream.stdout.read(rawsize)
                if not b: break
                frame=np.frombuffer(b,np.uint8).reshape((720,1280,3))
                if n in keys:
                    quant=np.abs(frame.astype(np.int16)-still(label,n)).mean()
                    require(quant<6.2, f"Encoded sample disagrees at {movie} {n}: {quant}")
                    error[str(n)]=round(float(quant),3)
                if movie=="release":
                    panel=frame[82:553:3,380:912:3].astype(np.int16)
                    if prev is not None:
                        for k,(a,z) in intervals.items():
                            if a<n<=z:
                                tests.setdefault(k,[]).append(float(np.abs(panel-prev).mean()))
                    prev=panel
                n+=1
            require(stream.wait()==0,"Failed to decode "+movie)
        require(n==780, "Expected 780 samples")
        stage_info[movie]=dict(samples=n,seconds=13,encoded_rgb_mae=error,sha256=digest(path))
    changes={}
    for k,(a,z) in intervals.items():
        run=best=0
        for dist in tests[k]:
            run=run+1 if dist<.022 else 0
            best=max(best,run)
        require(len(tests[k])==z-a and best<3,f"Frozen image in {k}")
        changes[k]=dict(window=[a,z],steps=len(tests[k]),longest_near_still=best,
                        mean_delta=round(float(np.mean(tests[k])),3),
                        peak_delta=round(max(tests[k]),3))
    obj=dict(video=stage_info,v037_frame_pixels_over_5=diffs,max_outer_margin_error=side,animation=changes)
    (root/"movie-check.json").write_text(json.dumps(obj,indent=2),encoding="utf-8")
    print("VIDEO_CHECK_OK",json.dumps(obj))

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scratch",type=Path)
    parser.add_argument("decoder",type=Path)
    a=parser.parse_args()
    measure(a.decoder,a.scratch)

