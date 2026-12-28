"""Check the trial against the exact previous source tree. No game installation is needed."""
from pathlib import Path
import json,sys

def require(value, why):
    if not value:
        raise ValueError(why)

def check(base, work):
    src=base/"prototype"
    dst=work/"GPT-mod/prototype"
    def enumerate_cs(folder):
        return {f.relative_to(folder).as_posix():f for f in folder.rglob("*.cs")
                if not {"bin","obj"}.intersection(f.relative_to(folder).parts)}
    old,new=enumerate_cs(src),enumerate_cs(dst)
    require(old.keys()==new.keys(),"File set changed")
    metadata="Support.cs"
    changed=[]
    for file in sorted(old):
        one,two=old[file].read_bytes(),new[file].read_bytes()
        if one!=two:
            changed.append(file)
            require(file==metadata,"Gameplay change in "+file)
            one=one.decode("utf-8-sig").replace("\r\n","\n").replace('AssemblyVersion("0.3.7.0")','AssemblyVersion("0.3.8.0")')
            require(two.decode("utf-8-sig").replace("\r\n","\n")==one,"Unexpected C# change")
    require(changed==[metadata], "Expected assembly version only")
    data=[json.loads((dir/"Liubai.json").read_text(encoding="utf-8-sig")) for dir in (src,dst,work/"release/Liubai")]
    require(data[1]==data[2] and data[0]["version"]=="v0.3.7" and data[1]["version"]=="v0.3.8","Wrong descriptors")
    require({k for k in data[0].keys()|data[1].keys() if data[0].get(k)!=data[1].get(k)}=={"description","version"},"New mod requirements")
    report={"cs_files":len(old),"only_change":"Support.cs AssemblyVersion 0.3.7.0 -> 0.3.8.0",
            "mod_json_changes":["description","version"],"game":data[1]["min_game_version"],"dependencies":data[1]["dependencies"]}
    (work/"source-check.json").write_text(json.dumps(report,indent=2),encoding="utf8")
    print("TRIAL_SOURCE_OK",report)

if __name__=="__main__":
    check(*(Path(s).resolve() for s in sys.argv[1:]))
