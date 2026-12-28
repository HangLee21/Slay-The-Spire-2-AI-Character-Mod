"""Build Liubai's independent, visual-only trial from a v0.3.6 source tree."""
from pathlib import Path
import argparse, json, shutil, os, tempfile

here=Path(__file__).resolve().parent
def put(f,t): f.write_text(t,encoding="utf-8",newline="\n")
def read(f): return f.read_text(encoding="utf-8-sig")
def once(data, match, sub):
    if data.count(match)!=1:raise ValueError(match)
    return data.replace(match,sub)

def patch(data):
    data=once(data,'var _tail := Tail.new()', '''# Scene-wide ink drawn behind the silhouette, never in the cards or HUD.
const Seascape = preload("res://Liubai/scenes/highwater.gd")
var _vista := Seascape.new()
var _tail := Tail.new()''')
    data=once(data,'    add_child(_tail)','    add_child(_vista)\n    add_child(_tail)')
    data=once(data,'    _code = code\n    _plus = upgraded','''    _vista.prepare(code,upgraded)
    _code = code
    _plus = upgraded''')
    data=once(data,'    var effect := Strike.new()', '''    _vista.contact(code,world,blocked)
    var effect := Strike.new()''')
    data=once(data,'    next = _ward.apply_pose(next)','''    if _vista.running:
        next = _vista.answer(next,clip,dt*speed)
    next = _ward.apply_pose(next)''')
    data=once(data,'    _glint.pose(clip,ms,close_hand,far_hand,hip,expression.w,air.y,_tail.point())','''    if _vista.running:
        _vista.offering = far_hand
    _glint.pose(clip,ms,close_hand,far_hand,hip,expression.w,air.y,_tail.point())''')
    data=once(data,'    _paint(next,clip,ms)','''    _paint(next,clip,ms)
    if _vista.running:
        _vista.advance(clip,dt*speed)''')
    return data

def art(src,dst):
    if str(src).endswith('.png') and Path(src).resolve().is_relative_to(Path(tempfile.gettempdir()).resolve()):
        try:
            os.link(src,dst)
            return dst
        except OSError: pass
    return shutil.copy2(src,dst)

def stage(root,dest,mode):
    base=root/"prototype"
    record=json.loads(read(base/"Liubai.json"))
    if record["version"]!="v0.3.6" or dest.is_relative_to(root):
        raise ValueError("Supply a v0.3.6 source tree and an independent folder")
    proto=dest/"prototype"
    if mode=="new":
        if dest.name!="GPT-mod" or dest.exists(): raise ValueError("Use a new GPT-mod folder")
        skip=shutil.ignore_patterns("obj","bin",".git",".godot","node_modules","__pycache__")
        for name in ("art","reference","design","prototype"):
            shutil.copytree(root/name,dest/name,ignore=skip,copy_function=art if name=="art" else shutil.copy2)
        record.update(version="v0.3.7",description="潮生。白龙形态、长夜将尽、白虹贯日、倾盆和溃堤专属演出。卡牌规则沿用回翼版。")
        put(proto/"Liubai.json",json.dumps(record,ensure_ascii=False,indent=2)+"\n")
        put(proto/"Support.cs",once(read(base/"Support.cs"),'AssemblyVersion("0.3.6.0")','AssemblyVersion("0.3.7.0")'))
    if mode=="loose":
        if dest.name!="overlay": raise ValueError("Use an overlay folder in scratch")
        layer=dest
    else:
        if json.loads(read(proto/"Liubai.json"))["version"]!="v0.3.7":raise ValueError("Wrong branch")
        layer=proto/"Visuals/scenes"
    layer.mkdir(parents=True,exist_ok=True)
    put(layer/"combat.gd",patch(read(base/"Visuals/scenes/combat.gd")))
    for part in (here/"scenes").iterdir():
        if part.suffix in {".gd",".gdshader"}:
            shutil.copy2(part,layer/part.name)
    print("STAGE_OK",mode,layer)

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("base",type=Path)
    ap.add_argument("dest",type=Path)
    ap.add_argument("mode",choices=("new","loose","sync"),nargs="?",default="new")
    a=ap.parse_args()
    stage(a.base.resolve(),a.dest.resolve(),a.mode)
