"""Read-only audit of delivered originals, captions, transparency and reproducibility data."""
import json
import hashlib
import re
import sys
import base64
import io
import mmap
from collections import Counter
from pathlib import Path
from PIL import Image

root=Path(__file__).resolve().parents[1]
def read(path):
    return json.loads((root/path).read_text(encoding="utf-8"))

def digest(p):
    with p.open("rb") as stream:
        return hashlib.file_digest(stream,"sha256").hexdigest()

def check_readers(index):
    """每次只取出一张画，独立检查 HTML 内嵌图的格式、大小、透明通道与发布记录。"""
    lite=(root/"深深-轻量画册.html").read_text(encoding="utf8")
    assert "data:image/png;base64," not in lite and len(lite.encode("utf8"))<500000
    seen=set()
    with (root/"深深-卡牌设计册.html").open("rb") as f,mmap.mmap(f.fileno(),0,access=mmap.ACCESS_READ) as html:
        pos=html.find(b'"images":{')
        assert pos>=0
        for key,entry in index.items():
            assert ('"'+key+'":"'+entry["file"]+'"') in lite,key
            marker=b'"'+key.encode("ascii")+b'":"'
            loc=html.find(marker,pos)
            assert loc>=0,key
            start=loc+len(marker)
            stop=html.find(b'"',start)
            assert start<stop,key
            payload=base64.b64decode(html[start:stop],validate=True)
            pos=stop+1
            checksum=hashlib.sha256(payload).hexdigest()
            assert checksum not in seen,key
            seen.add(checksum)
            webp=root/"output/webp"/(key+"-"+entry["sha256"][:18]+".webp")
            assert digest(webp)==checksum,key
            with Image.open(io.BytesIO(payload)) as pic:
                assert pic.format=="WEBP" and pic.size==(entry["width"],entry["height"]),key
                pic.load()
                if key[0] in "LP":
                    assert pic.mode=="RGBA" and pic.getchannel("A").getextrema()==(0,255),key
    print("画册内嵌图和轻量版图片地址",len(seen),"组逐一通过。")

def verify(preview=False):
    cards=read("design/cards.json")
    ids={x["id"]:("cards",x["name"]) for x in cards}
    ids.update({x["id"]:("items",x["name"]) for x in read("design/items.json")})
    ids.update({x["id"]:("story",x["title"]) for x in read("design/events.json")})
    names=dict((x["id"],x["title"]) for x in read("design/talk.json"))
    ids.update({f"N{i+1:02}":("story",names[key]) for i,key in enumerate(names)})
    assert len(ids)==118
    catalog=None if preview else read("art/图稿索引.json")
    if catalog is not None:
        assert set(ids)==set(catalog)
    hashes=set()
    groups=Counter()
    sizes=Counter()
    wrong=[]
    missing=[]
    for key,(folder,title) in ids.items():
        original=root/"art"/folder/(key+".png")
        prompt=root/"art"/"prompts"/folder/(key+".json")
        if not original.is_file() or not prompt.is_file():
            missing.append(key);continue
        meta=read(prompt)
        assert meta["id"]==key and meta["file"]==original.relative_to(root).as_posix(),key
        assert isinstance(meta["scene"],str) and len(meta["scene"])>=3 and len(meta["prompt"])>90,key
        assert meta["refs"] and all((root/ref).is_file() for ref in meta["refs"]),(key,meta["refs"])
        assert "image" in meta["via"].lower(),key
        h=digest(original)
        assert h not in hashes,key
        hashes.add(h)
        with Image.open(original) as src:
            assert src.format=="PNG",key
            w,hgt=src.size
            src.load()
            assert w>=1000 and hgt>=840,(key,w,hgt)
            sizes[(w,hgt)]+=1
            if folder=="items":
                assert src.mode=="RGBA" and w==hgt,key
                alpha=src.getchannel("A")
                assert alpha.getextrema()==(0,255),key
                opaque=sum(alpha.histogram()[127:])/(w*hgt)
                assert .08<opaque<.86,(key,opaque)
                rim=max(sum(alpha.getpixel((x,y))>=127 for x,y in sides)
                      for sides in ([(x,0) for x in range(w)],[(x,hgt-1) for x in range(w)],
                                    [(0,y) for y in range(hgt)],[(w-1,y) for y in range(hgt)]))
                if rim>3:wrong.append((key,"边缘不透明",rim))
            elif folder=="cards":
                if not 1.26<w/hgt<1.37:wrong.append((key,"画幅",w,hgt))
            else:
                if not 1.73<w/hgt<1.83:wrong.append((key,"画幅",w,hgt))
            if catalog is not None:
                entry=catalog[key]
                assert entry["name"]==title and entry["scene"]==meta["scene"] and entry["sha256"]==h,key
                assert (entry["width"],entry["height"])==src.size,key
                assert root/entry["file"]==original and root/entry["prompt"]==prompt,key
        groups[folder]+=1
    print("资源",dict(groups),"独立原画",len(hashes),"像素",dict(sizes),flush=True)
    if missing:print("未入册"," ".join(missing))
    if wrong:print("另行复查",wrong)
    assert not wrong
    if not preview:
        assert not missing
        assert groups=={"cards":93,"items":13,"story":12}
        check_readers(catalog)
        for path in (root/"design/卡牌设计稿.md",root/"design/随身物品与奇遇.md",root/"design/先古之民对白.md",root/"design/原画目录.md",
                         root/"design/规则.md",root/"design/review/试算.md",root/"深深-你那份是三.md",root/"深深-角色设计手记.md",root/"README.md"):
            for link in re.findall(r"\]\(([^)]+)\)",path.read_text(encoding="utf8")):
                if "://" in link or link.startswith("#"):continue
                p=(path.parent/link.split("#")[0]).resolve()
                assert p.exists(),(str(path),link)
        print("索引、哈希、透明度、绘制记录与文稿相对链接全部通过。")

if __name__=="__main__":
    verify("--preview" in sys.argv)
