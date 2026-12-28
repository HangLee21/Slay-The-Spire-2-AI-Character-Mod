from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile
import json
root=Path(__file__).resolve().parent
def read(p):
    return json.loads((root/p).read_text(encoding='utf-8-sig'))
lst=read('初审记录-按反馈整理.json')['cards']
pics=[]
hashes=[]
lines=['# 留白 · 双结 | 卡面复审绘图记录','','画稿来自内置 imagegen。前 20 张对应初审意见，最后 3 张是晚音的可选客串。编号沿用 v0.5.0。','《借来的明天》直接恢复「银结双相」画稿。《登云梯》采用第二稿，第一稿另存于备选目录。','']
for c in lst:
    i=c['id']
    src=root/'改稿'/(i+'.png')
    if not src.exists():continue
    name=f"{c['no']} {c['name']} · {i}"
    fn=('20张复审/' if not c['keep'] else '3张客串/')+name+'.png'
    pics.append((src,fn))
    hashes.append(sha256(src.read_bytes()).hexdigest()+'  '+fn)
    lines.extend(['## '+name,'',c['note'] or '保留初审结论，另附晚音客串。',''])
    for stage in (['R10','R10b'] if i=='R10' else [i]):
        info=read('记录/'+stage+'.json')
        for item in info if isinstance(info,list) else [info]:
            refs=[Path(a).name for a in item.get('paths',item.get('inputs',[]))]
            if stage=='R10b': refs[0]='R10-a.png'
            lines.extend(['### '+item.get('edit',stage),'','参考图包括 '+'、'.join(refs),'',item['prompt'],''])
assert len(pics)==23 and len(set(x[:64] for x in hashes))==23
for filename,content in [('绘图记录.md',lines),('SHA256.txt',hashes)]:
    (root/filename).write_text('\n'.join(content)+'\n',encoding='utf-8')
out=root/'双结-23张原图.zip'
with ZipFile(out,'w') as z:
    for src,fn in pics:z.write(src,fn)
    for x in ('绘图记录.md','SHA256.txt'):z.write(root/x,x)
with ZipFile(out) as z:
    assert z.testzip() is None
    assert [sha256(z.read(fn)).hexdigest()+'  '+fn for _,fn in pics]==hashes
    print(len(pics),out.stat().st_size,z.namelist()[-6:])