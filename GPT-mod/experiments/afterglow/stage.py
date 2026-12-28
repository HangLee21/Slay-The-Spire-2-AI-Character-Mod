"""Assemble Afterglow in an isolated copy of the 0.3.8 source. Never point at Steam."""
from pathlib import Path
import argparse, json, shutil, os, tempfile
HERE=Path(__file__).resolve().parent
PAINT=['vault','corona','citadel','scriptorium','winter','valise','station']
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
def checks(proto):
    # Expand only the isolated, existing cue harness. Nothing here goes into the DLL.
    tests=proto/'CueChecks'
    proj=tests/'CueChecks.csproj'
    if 'Visuals/InkScenery.cs' not in read(proj):
        change(proj,'../Visuals/InkCues.cs;', '../Visuals/InkCues.cs;../Visuals/InkScenery.cs;')
        change(tests/'CueSpec.cs','        var wings = new CueSpec();',
            '        var scene = new CueSpec();\n        await scene.SceneResponses();\n'
            '        var wings = new CueSpec { checks = scene.checks };')
        script=tests/'Scene.cs'
        change(script,'        public event Action? TreeExiting;', '''        public enum InternalMode { Front, Back }
        public Timer? Pulse;
        public void AddChild(Timer watch, bool named, InternalMode side)
        {
            if (named || side != InternalMode.Back || Pulse != null) throw new InvalidOperationException();
            Pulse = watch;
        }
        public event Action? TreeExiting;''')
        change(script,'        public readonly MockVisuals Visuals', '        public required Creature Entity;\n        public readonly MockVisuals Visuals')
        change(script,'new NCreature();','new NCreature { Entity = c };')
        change(script,'        public static NCombatRoom? Instance;',
            '        public IEnumerable<NCreature> CreatureNodes => Active.Values;\n        public static NCombatRoom? Instance;')

def sync(root,dest,mode):
    assert dest!=root and not (dest.is_relative_to(root) or root.is_relative_to(dest))
    proto=dest/'prototype'
    desc=json.loads(read(root/'prototype/Liubai.json'))
    assert desc['version']=='v0.3.8'
    if mode=='new':
        assert dest.name=='GPT-mod' and not dest.exists()
        skip=shutil.ignore_patterns('obj','bin','.git','.godot','node_modules','__pycache__')
        for name in ('art','reference','design','prototype'):
            shutil.copytree(root/name,dest/name,ignore=skip,copy_function=copy_art if name=='art' else shutil.copy2)
        desc.update(version='v0.3.9',description='照影。白虹贯日分段破晓，能力生效后在身边留下景物。卡牌规则与月落相同。')
        put(proto/'Liubai.json',json.dumps(desc,ensure_ascii=False,indent=2)+'\n')
        change(proto/'Support.cs','AssemblyVersion("0.3.8.0")','AssemblyVersion("0.3.9.0")')
        pack=proto/'Pack/pack.py'
        # Limit the temporary import project only. The game never sees this setting.
        change(pack,'[rendering]\nrenderer/rendering_method=', '[threading]\nworker_pool/max_threads=2\n[rendering]\nrenderer/rendering_method=')
        change(pack,'    groups = [','    groups = [\n        ("glow", "glow", 0, '+repr(PAINT)+'),')
        change(pack,'filtered = "/art/moon/" in uri','filtered = "/art/glow/" in uri or "/art/moon/" in uri')
        call='        InkMotion.Attach(body);'
        change(proto/'Visuals/LiuBai.cs',call,call+'\n        InkHooks.AttachScenery(body);')
    if mode=='loose':
        assert dest.name=='overlay'
        scene=dest
    else:
        assert json.loads(read(proto/'Liubai.json'))['version']=='v0.3.9'
        scene=proto/'Visuals/scenes'
        (dest/'art/glow').mkdir(exist_ok=True)
        for f in (HERE/'visuals').glob('*.cs'):shutil.copy2(f,proto/'Visuals'/f.name)
        checks(proto)
        for f in (HERE/'checks').glob('*.cs'):shutil.copy2(f,proto/'CueChecks'/f.name)
        for s in PAINT:
            shutil.copy2(HERE/f'art/{s}.png',dest/f'art/glow/{s}.png')
    scene.mkdir(parents=True,exist_ok=True)
    for f in (HERE/'scenes').iterdir():
        if f.suffix in ('.gd','.gdshader'):shutil.copy2(f,scene/f.name)
    print('AFTERGLOW_STAGE_OK',mode)
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('base',type=Path);ap.add_argument('dest',type=Path)
    ap.add_argument('mode',choices=('new','loose','sync'))
    a=ap.parse_args()
    sync(a.base.resolve(),a.dest.resolve(),a.mode)
