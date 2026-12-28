"""Checks of delivered artifacts, using streaming reads. No game path or browser."""
from pathlib import Path
import hashlib
from zipfile import ZipFile
import json
import re
import sys
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output'


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def verify_member(z,name,path):
    with z.open(name) as a,path.open('rb') as b:
        assert hashlib.file_digest(a,'sha256').digest()==hashlib.file_digest(b,'sha256').digest(),name


def check_album():
    archive=OUT/'Claude大小姐-橙花茶会-93幅卡面.zip'
    album=read(ROOT/'art/album.json')
    badges=read(ROOT/'art/icons.json')
    with ZipFile(archive) as z:
        names=z.namelist()
        assert len(names)==126 and len(set(names))==len(names)
        for folder,items in [('原画',album),('对照稿',[c for c in album if 'alternative' in c]),('透明图标',badges)]:
            members=[n for n in names if n.startswith(folder+'/')]
            assert len(members)==len(items)
            for entry in items:
                code=entry['id']
                art=entry['alternative'] if folder=='对照稿' else entry
                match=[name for name in members if Path(name).stem.startswith(code)]
                assert len(match)==1,(folder,code,match)
                verify_member(z,match[0],ROOT/'art'/art['file'])
        for name in names:
            if '/' not in name and name.endswith(('.html','.png')):
                verify_member(z,name,(ROOT if name.endswith('.html') else OUT)/name)
        assert 'Claude' in z.read('翻开画册.txt').decode('utf-8-sig')
        print('ALBUM_ARCHIVE_OK',len(names),'entries, 93 cards, 3 comparisons, 25 icons')


def check_set():
    with ZipFile(OUT/'Claude大小姐-随身茶会.zip') as z:
        assert len(z.namelist())==11 and len(set(z.namelist()))==11
        for name in z.namelist():
            if name.endswith('.html'):verify_member(z,name,ROOT/name)
            elif name.startswith('透明表情/'):
                key={'端茶':'calm','躲扇':'shy','慌张':'alarm','犯困':'sleep','退信':'stamp','偷笑':'joy'}[Path(name).stem]
                verify_member(z,name,ROOT/'art/emotes'/(key+'.png'))
            elif name=='请柬.txt':assert '三' in z.read(name).decode('utf-8-sig')
            else:verify_member(z,name,OUT/name)
    details=read(OUT/'qa/film.json')
    for path,key in [(ROOT/'Claude大小姐-初见.html','html'),(OUT/details['file'],'sha256')]:
        with path.open('rb') as f:assert hashlib.file_digest(f,'sha256').hexdigest()==details[key]
    assert details['ms']==38400 and details['frames']==sum(details['rooms'].values())==details['ms']*details['fps']/1000
    assert set(details['rooms'])=={'arrival','battle','journey','feelings'}
    print('TEA_SET_ARCHIVE_OK 11 entries, 2 pages, 6 emotes, film',details['frames'],'frames')


def check_links():
    for rel in ['README.md','Claude大小姐-角色设计提案.md','design/初见与演出.md','design/图标一览.md','design/卡面分镜.md']:
        doc=ROOT/rel
        for href in re.findall(r'\]\(([^)]+)\)',doc.read_text(encoding='utf-8-sig')):
            if '://' in href:continue
            assert (doc.parent/href.split('#')[0]).exists(),(rel,href)
    print('PROJECT_LINKS_OK')


if __name__=='__main__':
    check_album()
    if '--album-only' not in sys.argv:
        check_set()
        check_links()
