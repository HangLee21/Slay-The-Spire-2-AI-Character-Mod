from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile
import json
root=Path(__file__).resolve().parent
def read(p):
    return json.loads((root/p).read_text(encoding='utf-8-sig'))
lst=read('三审记录-按反馈整理.json')['cards']
pics=[]
hashes=[]
lines=['# 留白 · 双结 | 第四轮卡面绘图记录','','本轮用内置 imagegen 画了 4 张，编号沿用 v0.5.0。上一轮意见随每张卡保留。','']
for c in lst:
    i=c['id']
    src=root/'改稿'/(i+'.png')
    if c['keep']:continue
    assert src.is_file()
    name=f"{c['no']} {c['name']} · {i}"
    fn='四审原图/'+name+'.png'
    pics.append((src,fn))
    hashes.append(sha256(src.read_bytes()).hexdigest()+'  '+fn)
    lines.extend(['## '+name,'',c['note'],''])
    for stage in ([i,i+'b'] if (root/'备选'/(i+'-a.png')).exists() else [i]):
        info=read('记录/'+stage+'.json')
        for item in info if isinstance(info,list) else [info]:
            refs=["/".join(Path(a).parts[-3:]) for a in item.get('paths',item.get('inputs',[]))]
            if stage==i+'b': refs[0]=i+'-a.png'
            lines.extend(['### '+item.get('edit',stage),'','参考图包括 '+'、'.join(refs),'',item['prompt'],''])
assert len(pics)==4 and len(set(x[:64] for x in hashes))==4
for filename,content in [('绘图记录.md',lines),('SHA256.txt',hashes)]:
    (root/filename).write_text('\n'.join(content)+'\n',encoding='utf-8')
out=root/'双结-4张四审原图.zip'
with ZipFile(out,'w') as z:
    for src,fn in pics:z.write(src,fn)
    for x in ('绘图记录.md','SHA256.txt'):z.write(root/x,x)
with ZipFile(out) as z:
    assert z.testzip() is None
    assert [sha256(z.read(fn)).hexdigest()+'  '+fn for _,fn in pics]==hashes
    print(len(pics),out.stat().st_size,z.namelist()[-6:])

