"""Verify a wingbeat candidate, then assemble a standalone trial and evidence.
Uses pre-built offline media and logs. Does not touch game files.
"""
import base64
import hashlib
import json
from pathlib import Path
import re
import sys
import shutil
import zipfile
from check_frames import inspect_frames

def sha(p):
    with p.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()

def read(p):
    return p.read_text(encoding="utf-8-sig")

def need(test, name):
    if not test:
        raise ValueError(name)

def source(root):
    root=root/"prototype"
    ignore={"bin","obj",".godot","__pycache__",".git","node_modules"}
    return {p.relative_to(root).as_posix():sha(p) for p in root.rglob("*")
            if p.is_file() and not ignore.intersection(p.relative_to(root).parts)}

def changes(a,b):
    return sorted(k for k in a.keys() | b.keys() if a.get(k)!=b.get(k))

def verify_zip(file,files):
    with zipfile.ZipFile(file) as z:
        need(z.testzip() is None,file)
        need(sorted(z.namelist())==sorted("Liubai/"+f for f in files), "unexpected contents")
        for f,h in files.items():
            with z.open("Liubai/"+f) as src:
                need(hashlib.file_digest(src,"sha256").hexdigest()==h, f)

def publish(older,trial,pack,work,output,base_release,decoder='ffmpeg'):
    members=("Liubai.dll","Liubai.json","Liubai.pck")
    hashes={f:sha(pack/f) for f in members}
    def log(key):return read(work/(key+".log"))
    need(json.loads(read(pack/members[1]))["version"]=="v0.3.6","wrong target")
    need(json.loads(read(older/"prototype"/members[1]))["version"]=="v0.3.5","wrong source")
    baseline=older.parent/"publish"/"Liubai"
    zip035=[row.split("  ",1) for row in read(base_release/"SHA256SUMS.txt").splitlines() if row.endswith(".zip")]
    need(len(zip035)==1 and sha(base_release/zip035[0][1])==zip035[0][0],"unrecognized v035 zip")
    verify_zip(base_release/zip035[0][1],{f:sha(baseline/f) for f in members})
    expected=["scenes/combat.gd","scenes/verses.gd","scenes/ward.gd"]
    before,after=(json.loads(read(work/f"v0{i}.json")) for i in [35,36])
    delta=changes(before,after)
    need(delta==expected,delta)
    textures=sum(isinstance(x,list) for x in after.values())
    need(textures==282,"texture count")
    diff=changes(source(older),source(trial))
    production=[f for f in diff if not f.startswith(("Checks/","CueChecks/"))]
    need(production==sorted(["Liubai.json","Support.cs","Visuals/InkCues.cs","Visuals/WingCues.cs"]+["Visuals/"+e for e in expected]),production)
    need(read(older/"prototype/Support.cs").replace('AssemblyVersion("0.3.5.0")','AssemblyVersion("0.3.6.0")')==read(trial/"prototype/Support.cs"),"not version-only")
    need(read(older/"prototype/Visuals/InkCues.cs").replace("            // Enter 已消费结。","            ResumeWing(play.Player.Creature);\n            // Enter 已消费结。")==read(trial/"prototype/Visuals/InkCues.cs"),"unexpected card changes")
    for k in expected:
        need(sha(trial/"prototype/Visuals"/k)==sha(Path(__file__).parent/k),k)
    need(sha(trial/"prototype/Visuals/WingCues.cs")==sha(Path(__file__).parent/"visuals/WingCues.cs"),"wing bridge")
    for key,patterns in {
        "game":["9736","0 组失败"],"faces":["462"],"cross":["2604"],"rounds":["10056","40224"],
        "cues":["WING_BRIDGE_OK 59","CUE_OK  210"],"motion":[hashes[members[2]],"HARBOR_OK","RIG_OK","SIGNALS_OK","MOTION_PLAY_OK","MOTION_SCAN_OK"],
        "mount":["LIUBAI_VERIFY_OK textures=282",hashes[members[2]]],
        "binary":["METADATA_OK v0.3.6 cards=93"],"compile":["Version=0.3.6.0"],
        "render-release-stress-stdout":["PATH_OK","CUTS_OK changes=32 largest_delta=0.0","WING_OK stress new=true"],
        "render-release-proof-stdout":["WING_OK proof new=true","samples=26"],
        "render-gl-sample-stdout":["WING_OK sample new=true","samples=22"]
    }.items():
        for p in patterns:need(p in log(key),key+" missing "+p)
    for key,version in (("release","true"),("earlier","false")):
        need("MOVIE_OK frames=600 time=10.00" in log(f"render-{key}-film-stdout") and
             "WING_OK film new="+version in log(f"render-{key}-film-stdout"),key)
        check=log("movie-"+key)
        need("1280x720" in check and "60 fps" in check and re.search(r"frame=\s*600\s",check),key+" decode")
    output.mkdir(parents=True,exist_ok=True)
    def copy_checked(src,dest):
        dest.parent.mkdir(parents=True,exist_ok=True)
        if not dest.exists():
            shutil.copy2(src,dest)
        need(sha(src)==sha(dest),f"output file differs: {dest.name}")
    stills=work/"frames/release"
    copy_checked(stills/"stage-167.png",output/"翼下出招.png")
    for src,dest in {"hold":"半翼","deflect":"挡击","contact":"出招","stage-194":"回护",
                     "petal":"卸力","breach":"破防","breathe":"换气","shed":"换鳞"}.items():
        copy_checked(stills/(src+".png"),output/"动作帧"/(dest+".png"))
    html=(Path(__file__).parent/"compare.html").read_text(encoding="utf-8")
    for token,clip,key in [("___OLD___","上版同场.mp4","earlier"),("___NEW___","回翼试演.mp4","release")]:
        copy_checked(work/(key+".mp4"),output/clip)
        html=html.replace(token,base64.b64encode((output/clip).read_bytes()).decode("ascii"))
    (output/"回翼对照.html").write_text(html,encoding="utf-8",newline="\n")
    precision=inspect_frames(stills,work/"frames/confirm",decoder)
    repeated=work/"recapture"
    verification={}
    if (repeated/"frames/confirm").exists():
        verification["independent_stills"]=inspect_frames(repeated/"frames/release",repeated/"frames/confirm",decoder)
        verification["mp4_byte_identical"]={k:sha(repeated/k)==sha(work/k) for k in ["release.mp4","earlier.mp4"]}
    def result(prefix):
        return json.loads(next(x[len(prefix)+1:] for x in log("motion").splitlines() if x.startswith(prefix+" ")))
    controls=[x.split(": ")[-1] for x in log("motion").splitlines() if x.startswith("Rejected injected fault: ")]
    need(len(controls)==4,controls)
    outfile=output/"留白-v0.3.6-回翼试用.zip"
    if not outfile.exists():
        with zipfile.ZipFile(outfile,"x",compression=zipfile.ZIP_STORED) as archive:
            for f in members:archive.write(pack/f,"Liubai/"+f)
    verify_zip(outfile,hashes)
    info={
        "version":"v0.3.6","base":"v0.3.5","game_session":False,
        "renderer":"Godot 4.5.1 offline. D3D12 film, OpenGL compatibility stills. Scripted inputs.",
        "files":hashes,"zip":sha(outfile),"base_zip":zip035[0][0],
        "production_source_changes":production,"pck_changes":delta,
        "textures_unchanged":textures,"pck_entries":[len(before),len(after)],
        "clips":{"size":[1280,720],"fps":60,"frames_each":600,"stills":precision,**verification},
        "offline_checks":{"rules":9736,"portrait":462,"cross":2604,"rounds":10056,"checkpoints":40224,
                          "cues":210,"wing_subset":59,"rig_frames":result("RIG_OK")["frames"],
                          "selection":result("HARBOR_OK"),"signals":result("SIGNALS_OK"),
                          "negative_controls":controls,
                          "wing":[x for x in log("render-release-stress-stdout").splitlines() if "_OK" in x]}
    }
    record=output/"复核"/"动作验证.json"
    record.parent.mkdir(exist_ok=True)
    record.write_text(json.dumps(info,indent=2,ensure_ascii=False)+"\n",encoding="utf-8",newline="\n")
    print("TRIAL_OK",hashes["Liubai.pck"],outfile.stat().st_size,info["zip"])

if __name__=="__main__":
    publish(*(Path(p).resolve() for p in sys.argv[1:]))

