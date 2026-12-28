from pathlib import Path
import tempfile,subprocess,sys,os,json
home=Path(__file__).resolve().parent
base=home.parent/'v0.5.1'
def check(pck):
 with tempfile.TemporaryDirectory(dir='E:/Temp',prefix='lb51-check-') as tmp:
  root=Path(tmp)
  (root/'project.godot').write_text('config_version=5\n[application]\nconfig/name="LiubaiCompare"\n')
  (root/'test.gd').write_text("""extends SceneTree
var table = {}
func scan(d):
    for name in DirAccess.get_files_at(d):
        var p=d.path_join(name)
        var digest=FileAccess.get_sha256(p)
        if not digest.is_empty(): table[p]=digest
    for folder in DirAccess.get_directories_at(d):
        scan(d.path_join(folder))
func _init():
    if not ProjectSettings.load_resource_pack(OS.get_cmdline_user_args()[0]):
        quit(1)
        return
    scan("res://Liubai")
    scan("res://.godot/imported")
    var f=FileAccess.open("res://table.json",FileAccess.WRITE)
    f.store_string(JSON.stringify(table))
    f.close()
    quit()
""")
  env=dict(os.environ,APPDATA=tmp,LOCALAPPDATA=tmp,HOME=tmp,USERPROFILE=tmp)
  run=subprocess.run([sys.argv[1],'--headless','--path',tmp,'--log-file',str(root/'check.log'),'--script','res://test.gd','--',str(pck)],capture_output=True,env=env,timeout=60)
  if run.returncode or b'ERROR:' in run.stderr:raise RuntimeError((run.stdout+run.stderr)[-1000:])
  return json.loads((root/'table.json').read_text())
a=check(base/'联机版/Liubai/Liubai.pck')
b=check(home/'联机版/Liubai/Liubai.pck')
assert a.keys()==b.keys(),(len(a),len(b))
delta=sorted(k for k in a if a[k]!=b[k])
print('Resources:',len(a),'changes:',len(delta),delta[:2])
assert set(delta)=={'res://Liubai/scenes/'+n for n in ['choreography.gd','combat.gd','ward.gd','flourish.gd']}, delta[:12]
(home/'资源差异.json').write_text(json.dumps(delta,indent=2),encoding='utf8')
print("Only four scene scripts changed.")