"""Isolated visual patch: res://, installation and prior share folders never receive writes."""
from pathlib import Path
import sys,tempfile,re,os,shutil
root=Path(__file__).resolve().parent
m=root.parents[1]
base=Path(sys.argv[1]).resolve()
assert base.name=='knots-035' and Path(tempfile.gettempdir()).resolve() in base.parents
stage=base/'GPT-mod'
assert not stage.is_symlink()
def read(f):return f.read_text(encoding='utf-8-sig')
def emit(p,t):
    p.parent.mkdir(exist_ok=True,parents=True)
    p.write_bytes(t.encode('utf8'))
def take(src,p):
    if not p.exists() or src.stat().st_size!=p.stat().st_size or src.stat().st_mtime_ns!=p.stat().st_mtime_ns:
        p.parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(src,p)
def apply(s,patch):
    for a,b in patch.items():
        assert s.count(a)==1,(a[:80],s.count(a))
        s=s.replace(a,b)
    return s
def between(s,a,b,insert):
    pos=s.index(a)
    return s[:pos]+insert+s[s.index(b,pos+len(a)):]
def resources():
    for head in ['prototype','design/data','design/ailments']:
        for src in (m/head).rglob('*'):
            if not src.is_file() or any(p in ('obj','bin','__pycache__','.godot','.git') for p in src.parts):continue
            take(src,stage/src.relative_to(m))
    take(m/'design/ailment_art.py',stage/'design/ailment_art.py')
    folders='motion rig items world ui'
    if '--full' in sys.argv:folders+=' cards ancient ailments powers special stage hands story'
    for folder in folders.split():
        for src in (m/'art'/folder).glob('*.png'):
            if src.stem=='R05' and folder=='cards':continue
            take(src,stage/src.relative_to(m))
    take(root/'art/R05.png',stage/'art/cards/R05.png')
def apply_visuals():
    rel=Path('prototype/Visuals')
    charm=read(m/rel/'KnotCharms.cs')
    charm=apply(charm,{
        '// The two seals share a silk cord. Their silhouettes and attachment points\n// are the original paintings on the six-petal clasp, silver streamers and wing.':'// The L01 knot is the clasp of both ornaments. Painted strips and highlights follow its cords.',
        'dt / .46f':'dt / (_state.Resolved == Answer.Change ? .83f : .70f)',
    })
    charm=between(charm,'    private static Vector2 Loop(', '    private void Cord(','''    private static Vector2 Loop(Vector2 p, Seal knot, float size) =>
        p + new Vector2(0, knot == Seal.Claw ? -8 : -1) * (size / 45.5f);

''')
    charm=between(charm,'        // The eye of the wing', '        float wave =','        // A pearl on the cord marks the reverse or automatic hand-off.\n')
    charm=between(charm,'    private void Charm(', '    private void DrawCharms()',read(root/'stage/silk.cs.txt')+'\n')
    charm=charm[:charm.index('        if (_release > 0)',charm.index('    private void DrawCharms()'))]+'''        if (_release > 0 && old != Seal.Empty)
            AnswerTrail(primary, old, 1f - _release);
    }
}
'''
    emit(stage/rel/'KnotCharms.cs',charm)
    ribbon=read(m/rel/'KnotRibbon.cs')
    ribbon=between(ribbon,'    private readonly Texture2D _claw','\n','')
    ribbon=between(ribbon,'                var icon = seal == Seal.Claw','            }\n            Icon(_state.Previous', '''                Ornament(Tip, new Vector2(_iconX + 16, y), .57f, seal, opacity, false, 0);
''')
    emit(stage/rel/'KnotRibbon.cs',ribbon)
    st=rel/'KnotChecks/Stage'
    seq=root/'stage/sequence.cs.txt'
    if seq.exists():
        old=read(m/st/'Stage.cs.in')
        old=between(old,'    private async Task Sequence()', '    private void Caption(',read(seq)+'\n')
        old=between(old,'            if (args.Contains("frames"))','            GD.Print($"STAGE_OK', '''            backdrop.Hide();
            await StillSeals();
            backdrop.Show();
            await Sequence(args.Contains("frames"));
''')
        emit(stage/st/'Stage.cs.in',old)
        text=apply(read(m/st/'render.py'), {'94 if relative.startswith("art/items-small/")':'256 if relative.startswith("art/items-small/")','range(330)':'range(816)','"--max-fps", "30"':'"--max-fps", "120"','"--quit-after", "2700"':'"--quit-after", "5400"'})
        emit(stage/st/'render.py',text)
if __name__=='__main__':
    resources()
    if '--resources' not in sys.argv: apply_visuals()
    print('STAGED',stage)

