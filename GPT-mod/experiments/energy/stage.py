"""Reproduce the candidate from the checked v0.3.3 source tree, without touching the installed mod."""
from pathlib import Path
import hashlib, json, shutil, subprocess, sys, tempfile

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parents[1]
OVERLAY = HERE / 'overlay'

def run(*args):
    subprocess.run([str(x) for x in args], check=True, cwd=HERE)

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def make_stage():
    manifest=json.loads((SOURCE/'prototype/Liubai.json').read_text(encoding='utf-8-sig'))
    if manifest['version']!='v0.3.3':
        raise ValueError('Expected v0.3.3 input. Check the base version before applying this change.')
    stage=Path(tempfile.mkdtemp(prefix='liubai-fist-'))/'GPT-mod'
    print('New candidate directory',stage,flush=True)
    skip=shutil.ignore_patterns('__pycache__','.godot','node_modules','bin','obj','.cache','.git')
    for folder in ('prototype','design','art','reference'):
        shutil.copytree(SOURCE/folder,stage/folder,ignore=skip)
    py=sys.executable
    run(py,'-B',HERE/'data_setup.py',stage)
    run(py,'-B',HERE/'art_setup.py',stage)
    shutil.copytree(OVERLAY,stage,dirs_exist_ok=True,ignore=skip)
    run('node','-e',"""
const fs=require('node:fs'),path=require('node:path');
for (const [file,name] of [['rules.cjs','engine.js'],['regression.cjs','test_engine.cjs']]){
 const t=require(path.resolve('engine',file));
 const dest=path.resolve(process.argv[1],'design','training',name);
 fs.writeFileSync(dest,t(fs.readFileSync(dest,'utf8')),'utf8')
}
""",stage)
    run(py,'-B',stage/'prototype/generate.py')
    run(py,'-B',stage/'prototype/generate.py','--check')
    for f in OVERLAY.rglob('*'):
        if f.is_file() and digest(f)!=digest(stage/f.relative_to(OVERLAY)):
            raise AssertionError('Overlay differs '+str(f))
    changed={x.name for x in (stage/'art/cards').glob('*.png') if digest(x)!=digest(SOURCE/'art/cards'/x.name)}
    assert changed=={'B01.png','B02.png'},changed
    for f in changed:
        assert digest(stage/'art/cards'/f)==digest(HERE/'art'/f)
    print('STAGE_OK',stage,flush=True)
    return stage

if __name__=='__main__':
    make_stage()

