"""Build the offline gallery, synchronized films and five picture comparisons."""
import argparse,base64,json,hashlib,re,shutil
from pathlib import Path
HERE=Path(__file__).resolve().parent
SOLO=[
 ('R26','守龙从肩后探头。续写时送出金线，转意时收回青线。'),
 ('R20','门里的群山一直亮着。看门框左侧，灯笼挂在铜环上轻轻摇。'),
 ('R18','城墙从中间向两边升起，白鳞封住墙面，塔窗最后亮起。'),
 ('A02','书停在身边，一页纸绕着书脊翻过，封面和金属书角留在原处。'),
 ('R19','悬笔在空中收锋。与《未完之书》合开时，笔尖会落在书页上。'),
 ('R21','脚边结出一片薄冰。沿着细小的裂缝，蓝光一闪一闪。'),
 ('R22','羽尖在风里兜了个弯，淡青色的风痕稍晚一步才消失。'),
 ('R23','两张画着同一条龙的手稿交替翻飞，前一页的墨迹又回到眼前。'),
 ('R24','一缕白气从肩侧吹出，卷成云，顺着风慢慢散开。'),
 ('R25','藤蔓爬上断桥的两根石柱。一道细白的光从石隙掠过。'),
 ('M04','纸船浮在一小片浅水上，船身起伏时，水纹向外散开。'),
 ('U28','三片逆生的白鳞在尾尖上方展开，鳞尖接住一点光。'),
 ('U29','白鳞上缝着交叉的金线。留意尾巴上方那块小小的补丁。'),
 ('U30','风拂起几片叶子。它们各自打着旋，从手边飞过。'),
 ('U31','壶铃放在尾巴旁边，偶尔轻轻提起，又落回地上。'),
 ('U32','书堆上睡了一条小白龙。仔细看看它鼻尖上方冒出来的气。'),
 ('U33','一卷没展开的纸稿悬在身旁，红绳跟着卷轴一起摇。'),
 ('U34','小包挂上木架。袋角破了，时不时漏下一片白鳞。'),
 ('U35','金色的笔锋藏在墨色里，顺着斜挑的笔势亮起来。')]
MIX=[
 (20,'五景合开','门与城墙留在脚下，守龙绕到身后，书和笔腾出一小块地方。'),
 (28,'守龙与晨门','门楣稍微降低，给守龙的鬃毛让出位置。解结时门内的日光也会亮起。'),
 (19,'书页与悬笔','翻页、落笔、散页和羽毛各有自己的节奏。'),
 (22,'读书小憩','书卷靠上了书堆，小白龙还在睡。袋子里的鳞片趁机溜了出来。'),
 (25,'门外长城','晨门保留在身后，断柱让出一边，城墙沿着门槛升起。'),
 (27,'冰上同舟','冰面铺到纸船旁边，断桥间偶尔会闪过一道白光。'),
 (31,'风中重读','守龙低头看向翻飞的散页，脚下的冰纹仍然清晰。'),
 (32,'十张合开','观察同一边的书和笔、纸船和小包。画面拥挤时，一些小景会变淡。'),
 (21,'全部能力','这是把 19 种效果同时开启的压力测试，包含多人牌。实战中一般不会见到这种组合。')]
def blob(p):return base64.b64encode(p.read_bytes()).decode('ascii')
def text(p):return p.read_text(encoding='utf-8-sig')
def build(work,dest):
    dest.mkdir(parents=True,exist_ok=True)
    preview=text(HERE/'preview.gd')
    get_array=lambda n:json.loads(re.search(r'const '+n+r' := (\[.*?\])',preview)[1])
    masks,order=get_array('MASKS'),get_array('BOOK_ORDER')
    all_cards=json.loads(text(work/'GPT-mod/design/data/cards.json'))
    keys=[c["id"] for c in all_cards if c['type']=='能力']
    cards={c['id']:{k:c[k] for k in ('name','cost','rarity','text')} for c in all_cards if c['id'] in keys}
    assert len(cards)==19 and len(set(order))==len(order)==28
    for key in cards:
        cards[key]['pic']=blob(work/f'icons/{key}.png')
    items=[]
    for n,idx in enumerate(order):
        codes=[key for i,key in enumerate(keys) if masks[idx] & (1<<i)]
        if n<len(SOLO):
            k,note=SOLO[n]
            assert codes==[k]
            title=cards[k]['name']
        else:
            no,title,note=MIX[n-len(SOLO)]
            assert idx==no and len(codes)>1
        items.append(dict(index=idx,title=title,note=note,codes=codes,
            live=idx in (16,20,28)))
    obj=dict(cards=cards,items=items)
    def media(p,rel):
        target=dest/rel
        target.parent.mkdir(exist_ok=True)
        def digest(src):
            with src.open("rb") as f:return hashlib.file_digest(f,'sha256').hexdigest()
        if not target.exists() or digest(p)!=digest(target):
            if rel=="留白-照影.mp4" and target.exists():
                raise ValueError("A different preview already exists")
            shutil.copyfile(p,target)
        if digest(p)!=digest(target):raise ValueError("Media copy failed")
        return rel
    for i,item in enumerate(items):
        item['source']=media(work/f'clips/{i:02}.mp4',f'映片/{i:02}.mp4')
    gallery=text(HERE/"gallery.html")
    assert gallery.count("___PAGES___")==1
    page=gallery.replace("___PAGES___",json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace("</","<\\/"))
    (dest/"能力图鉴.html").write_text(page,encoding="utf-8",newline="\n")
    comp=text(HERE/"compare.html")
    for k,slot in (("earlier","___OLD___"),("release","___NEW___")):
        assert comp.count(slot)==1
        rel="映片/月落.mp4" if k=="earlier" else "留白-照影.mp4"
        comp=comp.replace(slot,media(work/f'{k}.mp4',rel))
    (dest/"照影对照.html").write_text(comp,encoding="utf-8",newline="\n")
    pairs = [
     [
      56,
      "贯日",
      "第三击沿掌心斜挑，太阳表面保留了厚涂的笔触。",
      440
     ],
     [
      230,
      "追光",
      "七击快收尾时，日轮化成碎光落向目标。",
      500
     ],
     [
      541,
      "续写",
      "守龙微微低头，把金线送向前方。",
      315
     ],
     [
      847,
      "晨门",
      "晨门留住远山和日光，铜灯挂在门侧。",
      24
     ],
     [
      1430,
      "合开",
      "白虹收招，书与笔、守龙、晨门和长城重新显现。",
      370
     ]
    ]
    for row in pairs:
        for tag in ("baseline","release"):
            row.append("data:image/png;base64,"+blob(work/f"frames/{tag}/stage-{row[0]:03}.png"))
    still=text(HERE/"still.html")
    assert still.count("___SLIDES___")==1
    still=still.replace("___SLIDES___",json.dumps(pairs,ensure_ascii=False,separators=(',',':')))
    (dest/"同帧对照.html").write_text(still,encoding="utf-8",newline="\n")
    for html in (comp,page,still):
        assert not re.search(r'(?:src|href)\s*=\s*["\'](?:https?:)?//',html,re.I)
        assert "fetch(" not in html and "___PAGES___" not in html
    print("PLAYERS_OK offline",len(items),"clips",len(cards),"powers")
if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument("work",type=Path)
    ap.add_argument("dest",type=Path)
    args=ap.parse_args()
    build(args.work,args.dest)
