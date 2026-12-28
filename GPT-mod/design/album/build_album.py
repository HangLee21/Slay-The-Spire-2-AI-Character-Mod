"""将工作区里的原始画稿编成离线旅行画册。只读取图像，不改图。"""
from pathlib import Path
import json
import sys

HERE = Path(__file__).resolve().parent
DESIGN = HERE.parent
ROOT = DESIGN.parent
OUT = ROOT / "留白-旅行画册.html"
sys.path.insert(0, str(DESIGN))
from gallery.build_gallery import read_png  # 同名重绘也要刷新缩图与放大图。


def read(name):
    return json.loads((DESIGN / "data" / (name + ".json")).read_text(encoding="utf-8-sig"))


if not __debug__:
    sys.exit("请勿禁用画册清单检查。")
pool = read("cards")
CARDS = {c["id"]: c for c in pool}
POWERS = [c["id"] for c in pool if c["type"]=="能力"]
assert len(CARDS)==len(pool)==93 and len(POWERS)==19 and "R26" in POWERS
ITEMS = {i["id"]: i for i in read("items")}
SEEN = set()
chapters = []


def art(path, name, note="", url=""):
    file = ROOT / ("art/" + path + ".png")
    SEEN.add(path)
    return dict(src=file.relative_to(ROOT).as_posix(),name=name,note=note,url=url,**read_png(file))


def cards(ids, folder="cards"):
    return [art(folder+"/"+k,CARDS[k]["name"],CARDS[k]["text"],"留白-卡面集.html#"+k)
            for k in ids.split()]


def views(folder, mapping):
    return [art(folder+"/"+k,n) for k,n in mapping.items()]


def page(key, layout, title, line, body, panels, link, cta):
    assert panels and key not in [p["key"] for p in chapters]
    chapters.append(dict(key=key,layout=layout,title=title,line=line,body=body,panels=panels,url=link,cta=cta))


page("hello","quad","先笑的人","「嗷。」\n木头人往后一仰，\n她自己先笑了。",
     "她伸手时，五指一下就到了眼前。躲箭时，翼缝里还露着一只鞋。轮到木头人，它倒得比谁都快。",
     cards("B01 B02 B03 B04"), "留白-战斗演练.html#preset=knot&last=wing", "试一手爪与翼")

page("scale","quad","一枚落鳞","「这块要留着挡箭的。」\n「……刚才那块呢？」",
     "落鳞打出来就有格挡，接《掠雪》能多打 5 点。要是缺牌，先用《细嚼慢咽》抽 3 张，再决定吃掉手里哪一张。",
     cards("C07 T01 U23 C08"), "留白-战斗演练.html#preset=fork", "换个顺序再打")

page("air","quad","憋住，别笑","她说，龙也会打嗝。\n我问她打嗝的时候，\n天上是不是就下雨了。",
     "冰牙把铜盾咬了个缺口。呼一口气，云里钻出一条小龙。再轻一点，烛火只颤了颤。雪光刺眼，她抬手挡住了眉毛。",
     cards("C10 R24 U27 R07"), "留白-卡面集.html#C10", "看《霜牙》")

page("tiny","quad","把灯挑高些","光落在纸上，\n和照在鳞上，\n有那么一点儿像。",
     "尾尖提着方灯，逆鳞抵着矛尖。远处峡谷有三弯雪。再凑近一点，能看见一阵风藏在她眼睛里。",
     cards("U20 U28 U13 R22"), "留白-卡面集.html", "去卡面集做盲测")

page("ancient","pair","塔顶有一页书","风翻到最后一页，\n她顺着那一页，\n走了很久很久。",
     "古老牙齿把《翼下藏锋》变成《一翼遮天》。尘封魔典翻开另一条路，昨晚写到一半的招式，今天又抄了一份。",
     cards("A01 A02","ancient"), "留白-试牌手册.html#ancient", "读先古的礼物")

page("cast","icons","小东西也认路","「在地图上找到我了吗？」\n「小金坠指着的地方，\n就是咱们要去的地方。」",
     "右角有个牙印的是特兹卡塔拉的美味饼干。留白坚持说，收到的时候就已经这样了。",
     views("special",dict(select="选人小像",map="地图坠",cookie="美味饼干"))+
     views("ui",dict(portrait="顶栏头像",claw="爪结",wing="翼结",turn="转意")),
     "reference/gpt.png","看角色三视图")

page("hands","hands","猜猜我出什么","「你出拳头，\n我就出布。」\n「那你为什么先说出来？」",
     "联机时伸进画面的是同一只右手。盯住袖口的花结。换手势时，白结还在腕骨的同一边。",
     views("hands",dict(point="指路",rock="石头",scissors="剪刀",paper="布")),
     "留白-卡面集.html#M04","看联机牌《同舟》")

page("dance","sequence","尾巴慢半拍","她先冲过来，\n尾巴绕了个弯，\n又敲了一下木头人。",
     "沿着下面的姿势翻看。挥爪接触在第 188 毫秒，单独甩尾在第 213 毫秒。想看一整段，去训练场放一次连击。",
     views("motion",dict(ready="站稳",blink="眨眼",poise="蓄力",spring="扑出",palm="探爪",follow="追身",
        recover="收势",coil="蓄尾",whip="甩尾",sweep="扫过",settle="站定",tuck="低身",cover="拢翼",brace="顶住",
        focus="合袖",bloom="展翼",hurt="踉跄",down="跌坐")),
     "留白-战斗演练.html#motion","看动作预演")

page("bag","small","袖子里的家当","掉出十件小东西，\n三瓶药，\n还有一阵响个不停的叮当声。",
     "点开看清一件，再左右翻。她藏起了半张船票，等到了营火边，才肯让你看背面。",
     [art("items/"+k,v["name"],v["flavor"]) for k,v in ITEMS.items()],
     "留白-试牌手册.html#items","翻看这些物品的用处")

page("powers","small","缩小的魔法","一本书能垫着睡，\n能再读一次，\n也能走进去。",
     "找找《枕书》《重读》和《未完之书》。再看那双望着你的紫眼睛。点开《白龙形态》，选「看卡牌」，就知道她低头在看什么了。",
     cards(" ".join(POWERS),"powers"),
     "留白-战斗演练.html#preset=demo","带着《吞云吐雾》练习")

page("rooms","wide","傍晚的塔","她开始学着自己生火。\n第一串点心比夜色\n来得还要早。",
     "从庭院走到铺子，再到营火。橙黄只落在要紧的地方，照着小瓶里的药和尾巴尖上那串点心。",
     views("world",dict(camp="篝火边",shop="药铺",courtyard="紫藤庭院",select="码头的约定")),
     "留白-试牌手册.html#story","听她和先古聊天")

page("port","wide","灯塔在右边","「等我忙完这一趟，\n就带你去看海。」",
     "沿着三幅画找同一座灯塔。码头的天还亮着，船上已经起了风，到顶楼只剩一道月光。",
     views("trip",dict(quay="暗港",deck="摆渡船",beacon="灯塔之顶")),
     "留白-战斗演练.html#trip","上船试航")

page("toys","toys","木头人也出海","纸鸥飞得比船快，\n浮标追了三条街。\n钟偶呢？它还在等天黑。",
     "左起是陪她练习的枫木偶，还有试航途中遇见的三种木偶。长长的钟舌摆起来时，记得先挡住连击。",
     [art("world/dummy","枫木偶")]+views("trip",dict(gull="纸鸥",buoy="浮标",bell="守灯钟偶")),
     "留白-战斗演练.html#watch","看一局试航")

page("letter","wide","等我们出去以后","「这次你先想好。\n纸快用完了。」",
     "从第二幅起是三封不同的回信。最后一幅藏在半张船票的背面。想亲自选，就先去读信。",
     views("story",dict(E00="前半句话",E01="去海边",E02="去码头",E03="把笔递给她",E04="背面的字")),
     "留白-试牌手册.html#letter","给她回信")

assert len(chapters)==14 and len(SEEN)==95, (len(chapters),len(SEEN))
assert len([i for i in SEEN if i.startswith("cards/")])==16
assert {i for i in SEEN if i.startswith("powers/")}=={"powers/"+k for k in POWERS}
panels = [p["src"] for c in chapters for p in c["panels"]]
assert len(panels)==len(set(panels))==95
out = (HERE/"template.html").read_text(encoding="utf-8")
assert out.count("/*ALBUM*/")==out.count("__CARD_COUNT__")==1
out = out.replace("__CARD_COUNT__",str(len(CARDS))).replace("/*ALBUM*/",
        json.dumps(chapters,ensure_ascii=False,separators=(",",":")).replace("<",r"\u003c"))
if "--check" in sys.argv:
    if out != OUT.read_text(encoding="utf-8-sig"):
        sys.exit("旅行画册需要更新。")
else:
    OUT.write_text(out,encoding="utf-8",newline="\n")
print(f"旅行画册 · {len(chapters)} 章 · {len(SEEN)} 幅画稿与图标。")
