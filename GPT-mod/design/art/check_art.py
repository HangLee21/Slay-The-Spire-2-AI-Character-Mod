"""对正式原图只读检查。用 PNG 的 RGB 数值标记需要并排看的卡牌，不改动或生成图片。"""
from collections import Counter
from hashlib import sha256
from pathlib import Path
from itertools import combinations
import sys
import json

from PIL import Image
import numpy as np

HERE=Path(__file__).resolve().parent
DESIGN=HERE.parent
ROOT=DESIGN.parent
sys.path.insert(0, str(DESIGN))
from ailment_art import paintings

ART=ROOT/"art"
pool=json.loads((DESIGN/"data/cards.json").read_text(encoding="utf-8-sig"))
cards={x["id"]:x["name"] for x in pool}
powers=[x["id"] for x in pool if x["type"]=="能力"]
items={x["id"]:x["name"] for x in json.loads((DESIGN/"data/items.json").read_text(encoding="utf-8-sig"))}


def check_plans():
    plans=json.loads((HERE/"compositions.json").read_text(encoding="utf-8-sig"))
    assert len(cards)==len(pool)==len(plans)==93
    assert len(powers)==19 and "R26" in powers
    regular=[c for c in pool if c["pool"]=="常规"]
    assert len(regular)==81 and sum(c["rarity"]=="稀有" for c in regular)==26
    for plan,card in zip(plans,pool):
        code=card["id"]
        assert all(plan[k]==card[k] for k in ("id","name","type")),code
        assert all(plan[k].strip() for k in ("group","focus","silhouette","scene","environment","avoid")),code
        assert plan["region"] in ("密林","暗港","荣耀","巢穴","共享"),code
        peers=plan["confusedWith"]
        assert 2<=len(peers)==len(set(peers))<=3 and set(peers)<=cards.keys()-{code},code
    print("现稿分镜",len(plans),"张，其中常规",len(regular),"张。能力徽记",len(powers),"枚。")


def fingerprint(folder,prompts,ids,seen):
    files=sorted((ART/folder).glob("*.png"))
    notes=ART/prompts
    assert {p.stem for p in files}==set(ids), (folder,"图不齐", set(ids)^{p.stem for p in files})
    assert {p.stem for p in notes.glob("*.json")}==set(ids), (folder,"提示词数量")
    shapes=Counter()
    for p in files:
        info=json.loads((notes/(p.stem+".json")).read_text(encoding="utf-8-sig"))
        assert info.get("id")==p.stem and len(info.get("prompt",""))>120,p
        assert (ROOT/info["saved"]).resolve()==p.resolve(),p
        for src in info.get("refs",[]):
            src=(ROOT/src).resolve()
            assert src.is_relative_to(ROOT) and src.is_file() and src!=p.resolve(),(p,src)
        fp=sha256(p.read_bytes()).hexdigest()
        assert fp not in seen,(seen.get(fp),p)
        seen[fp]=p
        with Image.open(p) as im:
            shapes[im.size]+=1
            w,h=im.size
            assert im.format=="PNG"
            if folder=="cards":
                assert abs(w/h-25/19)<.003 and w>=1000 and h>=760,p
            if folder=="ailments":
                assert 1.31<=w/h<=1.41 and w>=1000 and h>=760,p
            if folder=="ancient":
                assert abs(w/h-606/852)<.003 and w>=606 and h>=852,p
            if folder in ("hands","special"):
                assert im.mode=="RGBA" and w>=700,p
                alpha=np.asarray(im.getchannel("A"))
                assert alpha.min()<=1 and alpha.max()>=254 and (alpha>=245).mean()>.1,p
                y,x=np.where(alpha>=128)
                if folder=="hands":
                    assert abs(w/h-422/1200)<.004 and x.min()>0 and x.max()<w-1 and y.max()==h-1,p
                    if p.stem=="point":
                        tip=x[y<=y.min()+4].mean()
                        assert abs(tip/w-179/422)<.035 and y.min()/h<.02,p
                if folder=="special":
                    assert abs(w/h-{"cookie":1,"select":132/195,"map":49/64}[p.stem])<.006,p
                    if p.stem!="select":
                        assert min(x.min(),y.min(),w-1-x.max(),h-1-y.max())>0,p
            if folder in ("items","motion","ui","powers","rig") or p.stem in ("dummy","gull","buoy","bell"):
                assert im.mode=="RGBA",p
                alpha=np.asarray(im.getchannel("A"))
                if folder=="powers":
                    # 整个主体需足够实，四周要透明。油画笔触的最高 alpha 有时只有 254。
                    assert (w,h)==(1254,1254) and alpha.min()==0 and alpha.max()>=254,p
                    assert (alpha>=245).mean()>.06 and (alpha<=5).mean()>.12,p
                else:
                    assert alpha.min()<=1 and alpha.max()==255,p
                if folder in ("items","powers"):
                    y,x=np.where(alpha>=128)
                    assert min(x.min(),y.min(),w-1-x.max(),h-1-y.max())>0,p
            im.load()
    print(folder, len(files),dict(shapes))


def check_sources(digests):
    # 从定稿和对照页两处出发。旧版的参考图有时还会指向更早的一张草图。
    def read(path):
        return json.loads(path.read_text(encoding="utf-8-sig"))

    entries={}
    for note in ART.glob("*prompts/*.json"):
        picture=read(note)["saved"]
        assert picture not in entries,("重复的提示词",picture)
        entries[picture]=note
    assert set(entries)=={p.relative_to(ROOT).as_posix() for p in digests.values()},"定稿清单不符"
    roots=list(entries)
    for row in read(DESIGN/"review/decisions.json"):
        for folder,version in [("",row),("ancient/",row.get("tall",{}))]:
            if version.get("changed"):
                roots.append("art/review/v02/"+folder+row["id"]+".png")
    seen=set()
    visiting=set()
    def visit(rel):
        assert isinstance(rel,str) and rel.endswith(".png") and "\\" not in rel and ":" not in rel,rel
        image=ROOT/rel
        assert image.resolve().is_relative_to(ROOT) and image.resolve().relative_to(ROOT).as_posix()==rel,rel
        assert image.is_file(),rel
        if rel=="reference/gpt.png" or rel in seen:
            return
        assert rel not in visiting,("参考图循环",rel)
        assert rel in entries or rel.startswith(("art/guides/","art/review/")),rel
        visiting.add(rel)
        note=entries.get(rel,image.with_suffix(".json"))
        assert note.is_file() and note.resolve().is_relative_to(ROOT),note
        doc=read(note)
        assert doc.get("saved")==rel and len(doc.get("prompt","").strip())>=35,note
        assert isinstance(doc.get("refs",[]),list),note
        for source in doc.get("refs",[]):
            visit(source)
        visiting.remove(rel)
        seen.add(rel)
    for rel in roots:
        visit(rel)
    print("绘图记录",len(seen),"条，其中定稿",len(entries),"条，旧版与过程稿",len(seen)-len(entries),"条。")


def sample(p):
    # 只计算每块的平均 RGB 与明暗，不输出任何处理过的图片。
    with Image.open(p) as im:
        arr=np.asarray(im)[::4,::4,:3].astype('float32')
    h,w=arr.shape[:2]
    # 网格覆盖全幅，将不能整除的部分分散在各小块。
    def means(a,n,axis):
        starts=np.linspace(0,a.shape[axis],n+1,dtype=int)
        counts=np.diff(starts).reshape((-1,1,1) if axis==0 else (1,-1,1))
        return np.add.reduceat(a,starts[:-1],axis=axis)/counts
    rgb=means(means(arr,19,0),25,1)
    lumi=rgb@np.array([.2126,.7152,.0722])
    signature=(lumi-lumi.mean())/max(lumi.std(),1e-6)
    def normalized(m):
        norm=m-m.mean()
        return norm/max(np.linalg.norm(norm),1e-6)

    # 额外做一次较粗的 16×12 明暗比较和 6×4 分区的无符号梯度方向比较。
    # 两个特征只用于查找需要复看的图对，反向索引只用于镜像比对。
    coarse=normalized(means(means(arr,12,0),16,1)@np.array([.2126,.7152,.0722]))
    planes=means(means(arr,72,0),96,1)@np.array([.2126,.7152,.0722])
    gy,gx=np.gradient(planes)
    edge=np.hypot(gx,gy)
    orient=np.rint(np.arctan2(gy,gx)*(8/np.pi)).astype(int)%8
    yy,xx=np.indices(edge.shape)
    key=(yy//18*6+xx//16)*8+orient
    groups=np.bincount(key.ravel(),weights=edge.ravel(),minlength=24*8).reshape(4,6,8)
    dirs=normalized(np.sqrt(groups))
    return signature.ravel(),float(lumi.std()),coarse,dirs


def report():
    nums={key:sample(ART/"cards"/(key+".png")) for key in cards}
    pairs=sorted(((float(np.mean(nums[a][0]*nums[b][0])),a,b) for a,b in combinations(cards,2)),reverse=True)
    assert len(pairs)==4278
    print("对照组数",len(pairs),"明暗相关系数由高到低")
    for n,a,b in pairs[:12]:
        print(a+cards[a],b+cards[b],round(n,3))
    ls=[v[1] for v in nums.values()]
    print("分块亮度标准差的最小值、中位数、最大值",*[round(v,1) for v in [min(ls),np.median(ls),max(ls)]])
    for a,b in (("U13","R22"),("R24","C12"),("M01","A01"),("C07","T01"),("C16","C17")):
        print(a,b,round(float(np.mean(nums[a][0]*nums[b][0])),3))
    ranked=[]
    for a,b in combinations(cards,2):
        ca,ha=nums[a][2:]
        cb,hb=nums[b][2:]
        def compare(x,y):
            return float((np.sum(ca*x)+np.sum(ha*y))/2)
        mirror=compare(cb[:,::-1],hb[:,::-1,:][:,:,[0,7,6,5,4,3,2,1]])
        direct=compare(cb,hb)
        ranked.append((max(mirror,direct),a,b,mirror>direct))
    print("16×12 明暗与 6×4 分区梯度综合相似度，含镜像")
    for n,a,b,m in sorted(ranked,reverse=True)[:10]:
        print(a+cards[a],b+cards[b],round(n,3),"镜像" if m else "原向")
    assert len(ranked)==len(pairs)
    print("现稿达到 0.5 的图对，明暗",sum(n>=.5 for n,*_ in pairs),"综合",sum(n>=.5 for n,*_ in ranked))
    # 新牌没有旧图，单独报告它在现稿中的近邻，不混入 0.2 版改稿前后的统计。
    for label,values in (("明暗",pairs),("综合",sorted(ranked,reverse=True))):
        near=[(b if a=="R26" else a,n) for n,a,b,*_ in values if "R26" in (a,b)]
        assert len(near)==92
        print("R26",label,"最接近",*(f"{i}{cards[i]} {n:.3f}" for i,n in near[:3]))
    if "--pairs" in sys.argv:
        board={i:[] for i in cards}
        for n,a,b,m in sorted(ranked,reverse=True):
            for key,other in ((a,b),(b,a)):
                if len(board[key])<3:
                    board[key].append(other+("（镜）" if m else ""))
        for i,ids in board.items():
            print(i,cards[i],*ids)
    print("数值只评估大致明暗和笔画方向分布，不说明玩家一定能认对。")


if __name__=="__main__":
    if not __debug__:
        sys.exit("请勿禁用检查。")
    check_plans()
    seen={}
    fingerprint("cards","prompts",cards,seen)
    if "--all" in sys.argv:
        fingerprint("ailments","ailment-prompts",paintings(),seen)
        fingerprint("items","item-prompts",items,seen)
        fingerprint("story","story-prompts",["E0"+str(i) for i in range(5)],seen)
        fingerprint("rig","rig-prompts","joints wings clasp folds winds stride trains".split(),seen)
        fingerprint("stage","stage-prompts","tide sleeve breeze".split(),seen)
        fingerprint("world","world-prompts",["camp","courtyard","shop","select","dummy"],seen)
        fingerprint("motion","motion-prompts","ready blink poise spring palm follow recover focus bloom coil whip sweep settle tuck cover brace hurt down".split(),seen)
        fingerprint("ancient","ancient-prompts",["A01","A02"],seen)
        fingerprint("powers","powers-prompts",powers,seen)
        fingerprint("ui","ui-prompts",["claw","wing","turn","portrait"],seen)
        fingerprint("hands","hands-prompts","point rock paper scissors".split(),seen)
        fingerprint("special","special-prompts","cookie map select".split(),seen)
        fingerprint("trip","trip-prompts","beacon bell buoy deck gull quay".split(),seen)
        check_sources(seen)
    print(len(seen),"张图像，文件指纹互不相同。")
    report()
