"""Diff the staged v0.3.9 runtime and its tests against the actual Moonwake source."""
from pathlib import Path
import hashlib,json,re,sys
HERE=Path(__file__).resolve().parent

def need(x,why):
    if not x: raise ValueError(why)

def read(p):return p.read_text(encoding="utf-8-sig")
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()

def audit(base,work):
    old=base/"prototype"
    new=work/"GPT-mod/prototype"
    def scan(dir):
        return {p.relative_to(dir).as_posix():p for p in dir.rglob("*.cs")
            if not {"bin","obj"}.intersection(p.relative_to(dir).parts)}
    a,b=scan(old),scan(new)
    added=set(b)-set(a)
    changed={s for s in a if s in b and digest(a[s])!=digest(b[s])}
    need(added=={"Visuals/InkScenery.cs","CueChecks/ScenerySpec.cs"} and not a.keys()-b.keys(),"Unexpected C# source list")
    need(changed=={"Support.cs","Visuals/LiuBai.cs","CueChecks/Scene.cs","CueChecks/CueSpec.cs"},changed)
    need(read(a["Support.cs"]).replace('AssemblyVersion("0.3.8.0")','AssemblyVersion("0.3.9.0")')==read(b["Support.cs"]),"Assembly metadata")
    link="        InkMotion.Attach(body);"
    need(read(a["Visuals/LiuBai.cs"]).replace(link,link+"\n        InkHooks.AttachScenery(body);")==read(b["Visuals/LiuBai.cs"]),"Extra model behaviour")
    need(digest(b["Visuals/InkScenery.cs"])==digest(HERE/"visuals/InkScenery.cs"),"Bridge drift")
    need(digest(b["CueChecks/ScenerySpec.cs"])==digest(HERE/"checks/ScenerySpec.cs"),"Scene spec drift")
    expected=[c["id"] for c in json.loads(read(base/"design/data/cards.json")) if c["type"]=="能力"]
    pairs=re.findall(r"GetPowerAmount<Aura([A-Z]\d\d)>\(\) > 0\) mask \|= 1 << (\d+);",read(b["Visuals/InkScenery.cs"]))
    need(len(pairs)==len(expected)==19 and set(expected)=={k for k,_ in pairs} and [int(i) for _,i in pairs]==list(range(19)),"Powers and portable mask differ")
    reviewed={}
    for leaf in ["design/data","prototype/Localization","prototype/Actions"]:
        directory=base/leaf
        def hashes(folder):
            return {p.relative_to(folder).as_posix():digest(p) for p in folder.rglob("*") if p.is_file()}
        before=hashes(directory)
        need(before and before==hashes(work/"GPT-mod"/leaf),leaf+" changed")
        reviewed[leaf]=len(before)
    data=[json.loads(read(path/"Liubai.json")) for path in (old,new,work/"release/Liubai")]
    need(data[1]==data[2] and data[0]["version"]=="v0.3.8" and data[1]["version"]=="v0.3.9","Wrong descriptor")
    need({k for k in data[0].keys()|data[1].keys() if data[0].get(k)!=data[1].get(k)}=={"description","version"},"New mod requirements")
    report={"baseline_cs":len(a),"cs_files":len(b),"changed":sorted(changed),"added":sorted(added),
        "gameplay_cs_diff":[],"identical_source_trees":reviewed,"mod_json_changes":["description","version"],
        "mask_bits":dict((k,int(i)) for k,i in pairs),"game":data[1]["min_game_version"],"dependencies":data[1]["dependencies"]}
    (work/"source-check.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    print("AFTERGLOW_SOURCE_OK",len(b),"cs files",len(pairs),"power types",reviewed)
if __name__=="__main__":
    audit(*(Path(x).resolve() for x in sys.argv[1:]))
