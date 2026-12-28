"""Read-only checks on painted frames, matched control shots and decoded H.264 movies."""
import argparse,hashlib,json,subprocess
from pathlib import Path
import numpy as np

GUIDE=[56,185,230,373,480,541,617,726,847,989,1130,1241,1345,1430,1499]
ORDER=[16,10,8,17,9,11,12,13,14,15,18,0,1,2,3,4,5,6,7,20,28,19,22,25,27,31,32,21]

def need(ok,msg):
    if not ok:raise ValueError(msg)
def sha(p):
    with p.open('rb') as stream:return hashlib.file_digest(stream,"sha256").hexdigest()

def decoded(ff,p,w,h):
    size=w*h*3
    with subprocess.Popen([ff,"-v","error","-nostdin","-i",str(p),"-an","-f","rawvideo",
                           "-pix_fmt","rgb24","pipe:1"],stdout=subprocess.PIPE) as run:
        while True:
            buf=run.stdout.read(size)
            if not buf:break
            yield np.frombuffer(buf,np.uint8).reshape((h,w,3))
        need(run.wait()==0,"Failed to decode "+str(p))

def compressed_samples(ff,p):
    data=subprocess.check_output([ff,"-nostdin","-loglevel","error","-i",str(p),"-map","0:v:0","-c:v","copy",
             "-f","framehash","-hash","sha256","pipe:1"],text=True)
    return [line.split(",")[-1].strip() for line in data.splitlines() if not line.startswith("#") and "," in line]

def measure(ff,root):
    def still(group,n,w=1280,h=720):
        p=root/f"frames/{group}/stage-{n:03d}.png"
        return list(decoded(ff,p,w,h))[0]
    diffs={}
    for index in GUIDE:
        control=still("baseline",index).astype(np.int16)
        current=still("release",index).astype(np.int16)
        delta=np.max(np.abs(current[:600]-control[:600]),axis=2)
        hot=int(np.count_nonzero(delta>5))
        if index in (1499,373):
            need(delta.max()<=1, "Old scene changed outside the requested effects "+str(index))
        elif index==726:
            # The inherited R20 gate is unchanged. Only the shoulder dragon,
            # dimmed to 3.8 percent during this shot, can differ near the owner.
            need(0<delta.max()<20 and hot<1200 and delta[:,540:].max()<=1, "Gate is occluded")
        else:
            minimum=116000 if index in (56,185,230,1345) else 6800
            need(hot>minimum,f"Insufficient change at {index}, pixels={hot}")
        diffs[str(index)]=hot
    for g,n in {"crowd":9,"classic":12,"wide":12,"detail":13,"baseline":15,"archive":34}.items():
        need(len(list((root/f"frames/{g}").glob("stage-*.png")))==n,f"Missing frames in {g}")
    side={}
    for group,w,h in [("wide",1720,720),("classic",1280,960)]:
        stand=still(group,5,w,h).astype(np.int16)
        worst=0
        for frame in [56,185,373,480,617,726,847,989,1241,1345,1430]:
            d=np.max(np.abs(stand-still(group,frame,w,h)),axis=2)
            outer=max(d[:25].max(),d[-37:].max())
            if group=="wide":outer=max(outer,d[:,:71].max(),d[:,-71:].max())
            worst=max(worst,int(outer))
        need(worst<=2,f"Paint escaped onto margins of {group}, delta {worst}")
        side[group]=worst
    print("MARGINS_OK",side,diffs,flush=True)
    intervals={"rainbow":(28,89),"seven":(157,238),"moon":(332,415),"guardian":(460,515),
        "continue":(529,562),"change":(604,643),"morning":(708,778),"wall":(924,981),
        "book":(1091,1148),"writing":(1189,1270),"together":(1396,1452)}
    changes={k:[] for k in intervals}
    video={}
    for movie,folder in [("release","release"),("earlier","baseline")]:
        path=root/(movie+".mp4")
        mae={}
        prev=None
        count=0
        for n,frame in enumerate(decoded(ff,path,1280,720)):
            count+=1
            if n in GUIDE:
                diff=float(np.abs(frame.astype(np.int16)-still(folder,n)).mean())
                need(diff<6.2,f"Decoded {movie} frame {n} diverged, RGB error {diff}")
                mae[str(n)]=round(diff,4)
            if movie=="release":
                panel=frame[82:553:3,:1160:3].astype(np.int16)
                for tag,(a,b) in intervals.items():
                    if a<n<=b:changes[tag].append(float(np.abs(panel-prev).mean()))
                prev=panel
        need(count==1500 and len(mae)==len(GUIDE),"Incomplete video "+movie)
        video[movie]=dict(samples=count,seconds=25,encoded_rgb_mae=mae,sha256=sha(path))
        print("ENCODE_OK",movie,count,max(mae.values()),flush=True)
    activity={}
    for tag,signals in changes.items():
        run=longest=0
        for s in signals:
            run=run+1 if s<.014 else 0
            longest=max(run,longest)
        need(longest<3 and signals,"Near-static run in "+tag+" length "+str(longest))
        activity[tag]=dict(samples=len(signals),longest_near_still=longest,mean_change=round(float(np.mean(signals)),4))
    print("MOTION_OK",len(activity),max(e["longest_near_still"] for e in activity.values()),flush=True)
    samples=compressed_samples(ff,root/"archive.mp4")
    need(len(samples)==6720,"Archive missing packets")
    albums=[]
    for number,index in enumerate(ORDER):
        clip=root/f"clips/{number:02d}.mp4"
        need(compressed_samples(ff,clip)==samples[240*number:240*(number+1)],"Non-matching segment "+str(index))
        mae={}
        count=0
        ips={79:index}
        if index in (16,20,28):ips.update({106:index+100,174:index+200})
        for f,image in enumerate(decoded(ff,clip,784,684)):
            count+=1
            if f in ips:
                diff=float(np.abs(image.astype(np.int16)-still("archive",ips[f],784,684)).mean())
                need(diff<6.2,f"Decoded album mismatch {index}/{f}, RGB error {diff}")
                mae[str(f)]=round(diff,4)
        need(count==240 and len(mae)==len(ips),"Incomplete segment "+str(index))
        albums.append(dict(index=index,sha256=sha(clip),frames=count,encoded_rgb_mae=mae))
    video["archive"]=dict(samples=len(samples),seconds=112,sha256=sha(root/"archive.mp4"))
    print("ALBUM_OK 28 x 240 frames, same compressed samples as source",flush=True)
    result=dict(video=video,animation=activity,masked_differences=diffs,edges=side,gallery=albums)
    (root/"movie-check.json").write_text(json.dumps(result,indent=2),encoding="utf-8")
    return result

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("work",type=Path)
    ap.add_argument("ffmpeg",type=Path)
    ops=ap.parse_args()
    measure(ops.ffmpeg,ops.work)
