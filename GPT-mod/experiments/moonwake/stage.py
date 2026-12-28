"""Assemble Moonwake in an isolated copy of the 0.3.7 source. Never point at Steam."""
from pathlib import Path
import argparse, json, shutil, os, tempfile
HERE=Path(__file__).resolve().parent
PAINT=['crown','plumes','reach','lock','fountain','current','breach']
def read(p):return p.read_text(encoding='utf-8-sig')
def put(p,s):p.write_text(s,encoding='utf-8',newline='\n')
def change(p,before,after):
    src=read(p)
    if src.count(before)!=1:raise ValueError(f'Unexpected base {p} {before}')
    put(p, src.replace(before, after))
def copy_art(src,dst):
    if Path(src).resolve().is_relative_to(Path(tempfile.gettempdir()).resolve()) and str(src).endswith('.png'):
        try:os.link(src,dst);return dst
        except OSError:pass
    return shutil.copy2(src,dst)
def sync(root,dest,mode):
    assert dest!=root and not (dest.is_relative_to(root) or root.is_relative_to(dest))
    proto=dest/'prototype'
    desc=json.loads(read(root/'prototype/Liubai.json'))
    assert desc['version']=='v0.3.7'
    if mode=='new':
        assert dest.name=='GPT-mod' and not dest.exists()
        skip=shutil.ignore_patterns('obj','bin','.git','.godot','node_modules','__pycache__')
        for name in ('art','reference','design','prototype'):
            shutil.copytree(root/name,dest/name,ignore=skip,copy_function=copy_art if name=='art' else shutil.copy2)
        desc.update(version='v0.3.8',description='月落。白龙、水浪、倾盆和长夜将尽重新绘制并分层演出。卡牌规则与潮生相同。')
        put(proto/'Liubai.json',json.dumps(desc,ensure_ascii=False,indent=2)+'\n')
        change(proto/'Support.cs','AssemblyVersion("0.3.7.0")','AssemblyVersion("0.3.8.0")')
        pack=proto/'Pack/pack.py'
        change(pack,'    groups = [','    groups = [\n        ("moon", "moon", 0, '+repr(PAINT)+'),')
        change(pack,'filtered = "/art/rig/" in uri','filtered = "/art/moon/" in uri or "/art/rig/" in uri')
    if mode=='loose':
        assert dest.name=='overlay'
        scene=dest
    else:
        assert json.loads(read(proto/'Liubai.json'))['version']=='v0.3.8'
        scene=proto/'Visuals/scenes'
        (dest/'art/moon').mkdir(exist_ok=True)
        for s in PAINT:
            shutil.copy2(HERE/f'art/{s}.png',dest/f'art/moon/{s}.png')
    scene.mkdir(parents=True,exist_ok=True)
    for f in (HERE/'scenes').iterdir():
        if f.suffix in ('.gd','.gdshader'):shutil.copy2(f,scene/f.name)
    print('MOONWAKE_STAGE_OK',mode)
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('base',type=Path);ap.add_argument('dest',type=Path)
    ap.add_argument('mode',choices=('new','loose','sync'))
    a=ap.parse_args()
    sync(a.base.resolve(),a.dest.resolve(),a.mode)
