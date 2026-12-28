"""Re-test v0.5.1 against the final v0.5.2 PCK using the recorded InkMotion tracks."""
import shutil,sys,subprocess,tempfile,json,os
from pathlib import Path
home=Path(__file__).resolve().parent
checks=home/'checks'
src=home.parent/'v0.5.0/GPT-mod'
before=home.parent/'v0.5.1/联机版/Liubai'
after=home/'联机版/Liubai'
godot=Path(sys.argv[1]).resolve()
assert (before/'Liubai.dll').read_bytes()==(after/'Liubai.dll').read_bytes()
assert json.loads((after/'Liubai.json').read_text(encoding='utf8'))['version']=='v0.5.2'
subprocess.run([sys.executable,'-B',str(home/'compare.py'),str(godot)],check=True)
with tempfile.TemporaryDirectory(dir=home,prefix='check-') as tmp:
    root=Path(tmp)
    (root/'project.godot').write_text('config_version=5\n[application]\nconfig/name="LiubaiMotionCheck"\n')
    for name in ('rig.gd','harbor.gd'): shutil.copyfile(src/'prototype/MotionChecks'/name,root/name)
    for name in ('study.gd','matrix.gd','signals.gd','tracks.json'): shutil.copyfile(checks/name,root/name)
    def execute(script,marker,*args):
        p=subprocess.run([str(godot),'--headless','--path',tmp,'--script','res://'+script+'.gd','--quit-after','6','--',*map(str,args)],cwd=tmp,capture_output=True,env=dict(os.environ,APPDATA=tmp,LOCALAPPDATA=tmp,HOME=tmp,USERPROFILE=tmp),timeout=80)
        if p.returncode or b'ERROR:' in p.stderr or marker.encode() not in p.stdout:
            raise RuntimeError((p.stdout+p.stderr)[-1100:])
        print(next(line[:120] for line in p.stdout.decode('utf8').splitlines() if marker in line),flush=True)
    for kind,d in [('old',before),('trial',after)]:
        pck=d/'Liubai.pck'
        execute('rig','RIG_OK',pck,'tracks.json')
        execute('harbor','HARBOR_OK',pck)
        execute('signals','SIGNALS_OK',pck,src/'design/data/cards.json')
        if kind=='trial':
            execute('matrix','MATRIX_OK',pck,'tracks.json')
            for name in ('rig.json','harbor.json','signals.json'): shutil.copyfile(root/name,checks/name)
        for fps in [30,60,120]:
            execute('study','STUDY_OK',pck,'tracks.json',kind,'data',fps)
    subprocess.run([sys.executable,'-B',str(home/'trace.py'),tmp],check=True)
