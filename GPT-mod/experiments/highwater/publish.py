"""Publish a verified Highwater trial. Never accesses a Steam install or save."""
from pathlib import Path
import argparse,hashlib,json,zipfile,shutil,base64,re
HERE=Path(__file__).resolve().parent
KEYS={52:"白龙形态",220:"白虹贯日",378:"倾盆",513:"溃堤",666:"长夜将尽"}

def read(p): return p.read_text(encoding="utf-8-sig")
def save(f,data): f.write_text(data,encoding="utf-8",newline="\n")
def sha(path):
    with path.open("rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
def need(test,why):
    if not test:raise ValueError(why)

def publish(work,prev,out):
    base=work/"release/Liubai"
    names=[f"Liubai.{ext}" for ext in ("json","dll","pck")]
    need(sorted(p.name for p in base.iterdir())==sorted(names),"Trial layout")
    need(json.loads(read(base/names[0]))["version"]=="v0.3.7","Wrong trial")
    pck=sha(base/names[-1])
    for k in ("mount","motion"):
        need(pck in read(work/(k+".log")).lower(),"Unverified pack "+k)
    for name,match in (("binary","METADATA_OK v0.3.7"),("movie-release","780 fps"),
          ("movie-earlier","780 fps"),("render-release-stress-stdout","TIDE_OK stress new=true"),
          ("render-release-film-stdout","TIDE_OK film new=true"),("render-earlier-film-stdout","TIDE_OK film new=false")):
        need(match in read(work/(name+".log")),name)
    old=json.loads(read(prev))
    new=json.loads(read(work/"v037.json"))
    changed={p for p in old.keys()|new.keys() if new.get(p)!=old.get(p)}
    expected={'scenes/'+p.name for p in (HERE/"scenes").iterdir() if p.suffix in {".gd",".gdshader"}}|{"scenes/combat.gd"}
    need(not old.keys()-new.keys() and changed==expected,changed)
    need(len([x for x in new if x.endswith(".png")])==282,'Incorrect texture inventory')
    proof=json.loads(read(work/"render-check.json"))
    need(proof['repeated']==50 and len(proof['protected'])==5 and proof['gl']==19,"Frames not verified")
    for src in (HERE/"scenes").iterdir():
        if src.suffix in {".gd",".gdshader"}:
            need(sha(src)==sha(work/"GPT-mod/prototype/Visuals/scenes"/src.name),"Staged file changed "+src.name)
    for f in ("release","earlier"):
        video=read(work/("movie-"+f+".log"))
        need("00:00:13.00" in video and "60 fps" in video and "1280x720" in video and 'h264' in video,f)
    out.mkdir(parents=True,exist_ok=True)
    (out/"五幕").mkdir(exist_ok=True)
    for i,s in KEYS.items():
        shutil.copyfile(work/f"frames/release/stage-{i:03}.png",out/("五幕/"+s+".png"))
    shutil.copyfile(work/"frames/release/stage-065.png",out/"指尖与纸船.png")
    shutil.copyfile(work/"release.mp4",out/"留白-潮生.mp4")
    template=read(HERE/"compare.html")
    for k,stub in (("earlier","___OLD___"),("release","___NEW___")):
        need(template.count(stub)==1,"Video slots")
        template=template.replace(stub,base64.b64encode((work/(k+".mp4")).read_bytes()).decode())
    save(out/"潮生对照.html",template)
    final=out/"留白-v0.3.7-潮生试用.zip"
    archive=work/"checked-Liubai-v037.zip"
    with zipfile.ZipFile(archive,"w",zipfile.ZIP_STORED) as z:
        for name in names:z.write(base/name,"Liubai/"+name)
    with zipfile.ZipFile(archive) as z:
        need(z.namelist()==["Liubai/"+n for n in names] and z.testzip() is None,"Corrupt trial")
        for name in names:
            with z.open("Liubai/"+name) as f:need(hashlib.file_digest(f,"sha256").hexdigest()==sha(base/name),name)
    if final.exists():
        need(sha(final)==sha(archive),"A different trial already exists. Choose a new output folder.")
    else:
        shutil.copyfile(archive,final)
    need(sha(final)==sha(archive),"Copy damaged")
    report=dict(version="v0.3.7",parent="v0.3.6",archive_sha256=sha(final),
        files={"Liubai/"+n:sha(base/n) for n in names},unchanged_textures=282,changed=sorted(changed),
        output_files=len(new),render=proof,negative_controls=[line.split(": ")[1] for line in read(work/"motion.log").splitlines() if line.startswith("Rejected injected fault: ")])
    for k in ("motion","render-release-stress-stdout"):
        for line in read(work/(k+".log")).splitlines():
            if re.match('^(TIDE_STRESS|SIGNALS_OK|HARBOR_OK|RIG_OK) ',line):
                key,value=line.split(" ",1)
                report[key]=json.loads(value)
            if line.startswith("VIEW_OK ") or line.startswith("TIDE_OK stress "):
                report[line.split(' ',1)[0]]=line
    save(out/"离线检查.json",json.dumps(report,indent=2,ensure_ascii=False)+"\n")
    hashes=[f"{sha(f)}  {f.relative_to(out).as_posix()}" for f in sorted(out.rglob("*")) if f.is_file() and f.name!="SHA256SUMS.txt"]
    save(out/"SHA256SUMS.txt","\n".join(hashes)+"\n")
    print("PUBLISH_OK",len(hashes),sha(final))
if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("work",type=Path)
    ap.add_argument("previous_inventory",type=Path)
    ap.add_argument("out",type=Path)
    args=ap.parse_args()
    publish(args.work,args.previous_inventory,args.out)
