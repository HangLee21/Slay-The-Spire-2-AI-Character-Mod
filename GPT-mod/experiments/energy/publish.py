"""Assemble a local trial from a verified isolated candidate. No game install."""
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED
import sys, re, os, base64, json, hashlib, shutil, tempfile
here=Path(__file__).resolve().parent
source=here.parents[1]
output=source/'outputs/01a2b030-759f-7ff0-b2a3-fcf665cf1a74/换气试打'
base=Path(sys.argv[1]).resolve()
assert base.name.startswith('liubai-fist-') and base.is_relative_to(Path(tempfile.gettempdir()).resolve())
stage=base/'GPT-mod'
release=base/'publish/Liubai'
proof=base/'proof'
read=lambda f:f.read_text(encoding='utf-8-sig')
load=lambda f:json.loads(read(f))
def sha(file):
    with file.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()
expected={'Liubai.pck','Liubai.dll','Liubai.json'}
assert {f.name for f in release.iterdir()}==expected
assert load(release/'Liubai.json')['version']=='v0.3.4'
assert 'METADATA_OK v0.3.4 cards=93 powers=19 relics=10 potions=3 locales=2' in read(proof/'binary.log')
assert 'LIUBAI_BUILD_OK files=608' in read(proof/'pack.log')
for phase in ('pack','mount'):
    report=read(proof/(phase+'.log'))
    assert 'LIUBAI_VERIFY_OK textures=282 scenes=6' in report and 'SHA256 '+sha(release/'Liubai.pck') in report
assert '0 组失败' in read(proof/'game.log')
assert '10056' in read(proof/'rounds.log') and '2604' in read(proof/'cross.log')
assert '220 张图像' in read(proof/'art.log')
assert '1024 局' in read(proof/'regress.log')
assert '64 组专测' in read(proof/'engine.log')
cards=load(stage/'design/data/cards.json')
original=load(source/'design/data/cards.json')
assert len(cards)==len(original)==93 and [a['id'] for a,b in zip(cards,original) if a!=b]==['C17','U26']
assert cards==load(here/'data/cards.json')
assert [a['id'] for a in cards if a['pool']=='衍生']==['T01']
html=read(output/'换气与换鳞.html')
assert html.count('id="fistPair"')==1
art={}
for filename,key,caption in [('B01.png','B01','打击'),('B02.png','B02','防御'),('B01-first.png','beforeFist',None)]:
    candidate=here/'art'/filename
    keyData='"'+key+'":"'+base64.b64encode(candidate.read_bytes()).decode('ascii')+'"'
    assert html.count(keyData)==1, filename
    if caption:
        assert sha(candidate)==sha(stage/'art/cards'/filename)
        shutil.copy2(candidate,output/(caption+'.png'))
        art[key]=sha(candidate)
    else: assert sha(candidate)==sha(stage/'art/review/v033'/filename)
del html
assert (output/'打击手部对照.png').read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
dest=output/'留白-v0.3.4-回能试用.zip'
temp=dest.with_suffix('.zip.part')
with ZipFile(temp,'w',compression=ZIP_STORED) as z:
    for f in sorted(expected): z.write(release/f,'Liubai/'+f)
def verify(path):
    with ZipFile(path) as z:
        assert z.namelist()==['Liubai/'+f for f in sorted(expected)]
        assert z.testzip() is None
        for f in sorted(expected):
            with z.open('Liubai/'+f) as stream:
                assert hashlib.file_digest(stream,'sha256').hexdigest()==sha(release/f)
verify(temp)
os.replace(temp,dest)
verify(dest)
notes=output/'复核'
for name in ['study','notes','data']:
    shutil.copytree(here/name,notes/name,dirs_exist_ok=True,ignore=shutil.ignore_patterns('__pycache__','node_modules'))
(notes/'engine').mkdir(exist_ok=True)
shutil.copy2(here/'engine/rules.cjs',notes/'engine/rules.cjs')
shutil.copy2(here/'art/绘画记录.json',notes/'绘画记录.json')
shutil.copy2(here/'试用说明.md',output/'试用说明.md')
checks={'version':'v0.3.4','source_art_sha256':art,'files':{'Liubai/'+f:sha(release/f) for f in sorted(expected)},'archive_sha256':sha(dest),
        'trial_page_sha256':sha(output/'换气与换鳞.html'),'game_started':False,'installed':False}
(notes/'文件校验.json').write_text(json.dumps(checks,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
listing=output/'SHA256SUMS.txt'
files=sorted(x for x in output.rglob('*') if x.is_file() and x!=listing)
listing.write_text(''.join(sha(f)+'  '+f.relative_to(output).as_posix()+'\n' for f in files),encoding='utf-8',newline='\n')
print(len(files),'files, archive bytes',dest.stat().st_size,'sha256',checks['archive_sha256'])
print('Verified PNG bytes in trial page and candidate', art)

