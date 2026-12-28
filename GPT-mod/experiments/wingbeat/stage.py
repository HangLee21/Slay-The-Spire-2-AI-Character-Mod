"""Isolate v0.3.6 from the verified v0.3.5 tree, with shared read-only art."""
from pathlib import Path
import argparse, json, os, shutil, tempfile

HERE=Path(__file__).resolve().parent
SKIP=shutil.ignore_patterns('bin','obj','.git','.godot','__pycache__','node_modules')
def replace(p,a,b):
    data=p.read_text(encoding='utf-8-sig')
    if data.count(a)!=1: raise ValueError((p,a))
    p.write_text(data.replace(a,b),encoding='utf-8',newline='\n')

def stage(base,dest):
    if dest.name!='GPT-mod' or dest.is_relative_to(base) or dest.exists():
        raise ValueError('Choose a new GPT-mod directory outside the source tree')
    meta=json.loads((base/'prototype/Liubai.json').read_text(encoding='utf-8-sig'))
    if meta['version']!='v0.3.5' or (base/'prototype/Visuals/WingCues.cs').exists():
        raise ValueError('Expected clean v0.3.5')
    dest.mkdir(parents=True)
    def artwork(src, dst):
        if str(src).endswith('.png') and base.is_relative_to(Path(tempfile.gettempdir()).resolve()):
            try:
                os.link(src,dst)
                return dst
            except OSError: pass
        return shutil.copy2(src,dst)
    for name in ('art','reference','design','prototype'):
        shutil.copytree(base/name,dest/name,ignore=SKIP,copy_function=artwork if name=='art' else shutil.copy2)
    p=dest/'prototype'
    meta['version']='v0.3.6'
    meta['description']='回翼试演。格挡时留半翼在身前，区分挡击、卸力和破防，出招时从翼下接势。卡牌及选角沿用 v0.3.5。'
    (p/'Liubai.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    replace(p/'Support.cs','AssemblyVersion("0.3.5.0")','AssemblyVersion("0.3.6.0")')
    # A resumed actor may already have block before its first card.
    replace(p/'Visuals/InkCues.cs','            // Enter 已消费结。','''            ResumeWing(play.Player.Creature);
            // Enter 已消费结。''')
    tests=p/'CueChecks'
    replace(tests/'CueChecks.csproj','../Visuals/InkCues.cs','../Visuals/InkCues.cs;../Visuals/WingCues.cs')
    replace(tests/'CueSpec.cs','internal sealed class CueSpec','internal sealed partial class CueSpec')
    replace(tests/'CueSpec.cs','        var fresh = new CueSpec();','''        var wings = new CueSpec();
        await wings.WingResponses();
        var fresh = new CueSpec { checks = wings.checks };''')
    replace(tests/'Scene.cs','        public abstract Task AfterDamageGiven','''        public abstract Task BeforeBlockGained(Creature creature, decimal amount, ValueProp props, CardModel? cardSource);
        public abstract Task AfterDamageReceived(PlayerChoiceContext choiceContext, Creature target,
            DamageResult result, ValueProp props, Creature? dealer, CardModel? cardSource);
        public abstract Task AfterDamageGiven''')
    replace(tests/'Scene.cs','public bool WasTargetKilled, WasFullyBlocked;', 'public bool WasTargetKilled, WasFullyBlocked, WasBlockBroken;')
    replace(tests/'Scene.cs','        public bool Queued,','''        public event Action? TreeExiting;
        public void ExitTree() { TreeExiting?.Invoke(); InTree=false; }
        public bool Queued,''')
    replace(p/'Checks/TestModels.cs','        public int CurrentHp=500, Block, Artifacts;', '''        public int CurrentHp=500, Artifacts;
        private int _block;
        public event Action<int,int>? BlockChanged;
        public int Watchers => BlockChanged?.GetInvocationList().Length ?? 0;
        public int Block
        {
            get => _block;
            set { int was=_block; _block=value; if (value!=was) BlockChanged?.Invoke(was,value); }
        }''')
    sync(dest)

def sync(dest):
    p=dest/'prototype'
    if json.loads((p/'Liubai.json').read_text(encoding='utf-8-sig'))['version']!='v0.3.6':
        raise ValueError('Can only sync a new v0.3.6 trial source directory')
    for d,folder,pattern in [('scenes','Visuals/scenes','*.gd'),('visuals','Visuals','*.cs'),('tests','CueChecks','*.cs')]:
        for f in (HERE/d).glob(pattern): shutil.copy2(f,p/folder/f.name)

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('base',type=Path)
    cli.add_argument('dest',type=Path)
    cli.add_argument('--sync',action='store_true')
    args=cli.parse_args()
    if args.sync: sync(args.dest.resolve())
    else: stage(args.base.resolve(),args.dest.resolve())
    print('WING_STAGE_OK',args.dest)
