"""Build an isolated portrait candidate from the existing energy trial.
No deployment or game launch. Without --from-034, rebuild the base from source.
"""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import shutil
import tempfile

HERE = Path(__file__).resolve().parent
PREV = HERE.parent / 'energy'
BEFORE = 'art/review/v034/harbor-before.png'
TARGET = 'art/world/select.png'
SOURCE_DIGEST = 'c1f2bf4c66000771e4538ff279f58a7b4fd698d1240d9cd2597c40fe91b69241'
SKIP = shutil.ignore_patterns('__pycache__','.godot','node_modules','bin','obj','.cache','.git')
FILES = {'eyes.gd','eyes.gdshader','harbor.gd','harbor_parts.gd','harbor.gdshader','harbor_light.gdshader'}


def require(ok, message):
    if not ok:
        raise ValueError(str(message))


def read(file):
    return json.loads(file.read_text(encoding='utf-8-sig'))


def write(file, values):
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(json.dumps(values, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def validate_034(base):
    require(read(base/'prototype/Liubai.json')['version']=='v0.3.4','Expected energy trial v0.3.4')
    require(digest(base/TARGET)==SOURCE_DIGEST,'Original painting mismatch')
    for card in ('B01.png','B02.png'):
        require(digest(base/'art/cards'/card)==digest(PREV/'art'/card),card+' must be the latest energy trial illustration')


def clone_034(base, target):
    # Reusing scratch-only immutable PNGs is optional. Metadata, scripts and
    # every file that can be edited are always separate physical copies.
    validate_034(base)
    require(not target.exists() and target.name=='GPT-mod','Use a fresh GPT-mod work tree')
    require(not target.is_relative_to(base),'Candidate cannot be inside its input')
    target.mkdir(parents=True, exist_ok=False)
    for folder in ('prototype','design','reference'):
        shutil.copytree(base/folder,target/folder,ignore=SKIP)
    for path in (base/'art').rglob('*'):
        if not path.is_file() or path.relative_to(base).as_posix()==TARGET:
            continue
        out = target/path.relative_to(base)
        out.parent.mkdir(parents=True,exist_ok=True)
        if path.suffix.lower()=='.png' and base.is_relative_to(Path(tempfile.gettempdir()).resolve()):
            try:
                os.link(path,out)
                continue
            except OSError:
                pass
        shutil.copy2(path,out)
    shutil.copy2(base/TARGET,target/TARGET)


def overlay(root):
    validate_034(root)
    src = root/'art/world-prompts/select.json'
    old = read(src)
    archive = root/BEFORE
    archive.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(root/TARGET,archive)
    old['saved'] = BEFORE
    old['refs'] = ['art/review/v033/B01.png' if f=='art/cards/B01.png' else f for f in old.get('refs',[])]
    write(archive.with_suffix('.json'),old)
    for note in (root/'art').rglob('*.json'):
        if note == src:
            continue
        entry = read(note)
        if not isinstance(entry,dict) or 'refs' not in entry:
            continue
        redirect = {TARGET:BEFORE}
        if note == root/'art/special-prompts/select.json':
            redirect['art/cards/B01.png']='art/review/v033/B01.png'
        refs = [redirect.get(k,k) for k in entry['refs']]
        if refs != entry['refs']:
            entry['refs'] = refs
            write(note,entry)
    require((root/TARGET).stat().st_nlink==1,'Working illustration must be an independent copy')
    shutil.copy2(HERE/'art/select.png',root/TARGET)
    shutil.copy2(HERE/'art/select.json',src)
    require(all((root/name).is_file() for name in read(src)['refs']),'Check portrait reference paths')
    proto = root/'prototype'
    for f in sorted(FILES):
        shutil.copy2(HERE/'scenes'/f,proto/'Visuals/scenes'/f)
    write(proto/'Liubai.json',{**read(proto/'Liubai.json'),
        'description':'选角试用版。留白换上银白发色和新表情，保留换气、换鳞与新版打击和防御。白龙形态沿用 v0.3.3。',
        'version':'v0.3.5'})
    support=proto/'Support.cs'
    code=support.read_text(encoding='utf-8')
    require(code.count('AssemblyVersion("0.3.4.0")')==1, 'Unexpected assembly version')
    support.write_text(code.replace('AssemblyVersion("0.3.4.0")','AssemblyVersion("0.3.5.0")'),encoding='utf-8')
    require(digest(archive)==SOURCE_DIGEST,'Original archive changed')
    require(digest(root/TARGET)==digest(HERE/'art/select.png'),'Painting mismatch')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--from-034',type=Path)
    parser.add_argument('--dest',type=Path)
    args = parser.parse_args()
    if args.from_034:
        root = args.dest.resolve() if args.dest else Path(tempfile.mkdtemp(prefix='liubai-harbor-'))/'GPT-mod'
        clone_034(args.from_034.resolve(),root)
    else:
        require(args.dest is None,'--dest is only used when cloning --from-034')
        spec=importlib.util.spec_from_file_location('energy_stage',PREV/'stage.py')
        energy=importlib.util.module_from_spec(spec)
        spec.loader.exec_module(energy)
        root=energy.make_stage()
    overlay(root)
    print('PORTRAIT_STAGE_OK',root,flush=True)


if __name__=='__main__':
    main()
