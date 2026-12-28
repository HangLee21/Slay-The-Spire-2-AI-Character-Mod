"""留白设计检查。只用 Python 标准库，检查目录里的设计数据，不读取游戏、存档或网络。"""
from collections import Counter
from dataclasses import dataclass
from itertools import combinations, permutations
from pathlib import Path
import json
import re
import sys

HERE = Path(__file__).resolve().parent


def load(file):
    return json.loads((HERE / file).read_text(encoding="utf-8-sig"))


cards = load("data/cards.json")
by = {c["id"]: c for c in cards}
items = load("data/items.json")
pool = [c for c in cards if c["pool"] == "常规"]
starting = [c["id"] for c in cards for _ in range(c.get("count", 0))]


def native_target(id_):
    return by[id_]["pool"] == "初始" and bool(set(by[id_]["tags"]) & {"Strike", "Defend"})


def check_tables():
    assert len(cards) == len(by) == len({c["name"] for c in cards}) == 93
    assert Counter(c["pool"] for c in cards) == {"常规": 81, "初始": 4, "先古": 2, "联机": 5, "衍生": 1}
    assert Counter(c["rarity"] for c in pool) == {"普通": 20, "罕见": 35, "稀有": 26}
    assert Counter(c["rarity"] for c in cards if c["pool"] == "联机") == {"罕见": 3, "稀有": 2}
    assert Counter(c["type"] for c in pool) == {"攻击": 31, "技能": 33, "能力": 17}
    for c in cards:
        assert all(c[k] for k in ("name","text","plus","line","roles","outputs","pass"))
        assert c["partner"] in by and c["partner"] != c["id"]
        assert not re.search(r'[{}]',c["text"] + c["plus"])
        assert c["cost"] in (0,1,2,3,"X") and c["costPlus"] in (0,1,2,3,"X")
        assert (c["text"],c["cost"]) != (c["plus"],c["costPlus"])
        assert ("打击" in c["name"]) == ("Strike" in c["tags"])
        assert ("防御" in c["name"]) == ("Defend" in c["tags"])
        if "end" in c:
            assert c["end"]+"结" in c["text"] and c["end"]+"结" in c["plus"]
    grid = Counter((c["rarity"],c["type"]) for c in pool)
    for rarity in ("普通", "罕见", "稀有"):
        for typ in ("攻击", "技能", "能力"):
            if rarity == "普通" and typ == "能力":
                continue
            assert grid[rarity,typ] >= 3, (rarity,typ)
    assert sum(c["rarity"] == "普通" for c in pool) >= 8
    assert min(Counter(c["rarity"] for c in pool).values()) >= 5
    assert sum("虚无" in c["keywords"] for c in pool) >= 2
    assert all(sum(c["type"] == typ for c in pool) >= 3 for typ in ("技能","攻击","能力"))
    assert all(any(c["rarity"] == rarity and c["cost"] == 0 for c in pool) for rarity in ("普通","罕见","稀有"))
    assert len(items) == len({x["name"] for x in items}) == len({x["id"] for x in items}) == 13
    assert Counter(x["rarity"] for x in items if x["kind"] == "遗物") == {
        "初始":1,"先古":1,"普通":1,"罕见":2,"稀有":3,"商店":1,"事件":1}
    assert Counter(x["rarity"] for x in items if x["kind"] == "药水") == {"普通":1,"罕见":1,"稀有":1}
    ev=load("data/events.json")
    assert len(ev)==len({e["id"] for e in ev})==len({e["model"] for e in ev})==62
    assert Counter(a for e in ev for a in e["area"])=={"密林":13,"暗港":12,"巢穴":10,"荣耀":9,"共享":19}
    assert {e["model"] for e in ev if len(e["area"])>1}=={"SunkenStatue"}
    assert all(e["role"] and e["test"] for e in ev)
    connections=load("data/integration.json")
    assert len(connections)==42 and all(all(x[f] for f in ("owner","item","actual","plan","check","source")) for x in connections)
    assert len(load("data/traces.json"))==17
    assert len(load("data/rules.json"))==23
    assert all(isinstance(c["gainsBlock"],bool) for c in cards)
    assert sum(c["gainsBlock"] for c in cards)==23
    ports=load("data/ports.json")
    assert len(ports)==len({p["id"] for p in ports})==18
    assert all(p["feed"] and p["use"] and p["alt"] and p["why"] for p in ports)
    assert {i for p in ports for k in ("feed","use") for i in p[k]}==set(by)
    assert all(len(p[k])==len(set(p[k])) for p in ports for k in ("feed","use"))
    concepts=load("art/compositions.json")
    assert len(concepts)==len(cards) and {x["id"] for x in concepts}==set(by)
    for x in concepts:
        assert x["name"]==by[x["id"]]["name"] and x["type"]==by[x["id"]]["type"]
        assert x["scene"] and x["environment"] and x["silhouette"]
    assert len(load("data/story.json")["choices"])==3
    decks=load("data/decks.json")
    assert len(decks)==7
    for d in decks:
        assert all(by[i]["pool"] in ("初始","常规","先古") for i in d["cards"])
        assert set(d.get("plus",[])) <= set(d["cards"])
    print("卡牌、道具、事件与混搭样例的编号和结构一致。")
    print("药水事件的8组候选数",list(grid.values()),"；基础0费",sum(c["cost"]==0 for c in pool),"；天然虚无",sum("虚无" in c["keywords"] for c in pool))


def check_localization():
    src=load("localization/zhs/ancients.json")
    actors=("NEOW","DARV","OROBAS","PAEL","TEZCATARA","NONUPEIPE","TANX","VAKUU","THE_ARCHITECT")
    used=set()
    count=lines=0
    for actor in actors:
        arch=actor=="THE_ARCHITECT"
        for ind,turn in enumerate([0,1,2,3] if arch else [0,1,4]):
            p=f"{actor}.talk.LIUBAI-LIU_BAI.{ind}-"
            assert src[p+"visit"]==str(turn)
            used.add(p+"visit")
            if arch:
                for k in ("startattack","endattack"):
                    assert src[p+k] in ("None","Player","Architect","Both")
                    used.add(p+k)
            rep="r" if arch or ind==1 else ""
            speech=[k for k in src if k.startswith(p) and k.endswith((".char",".ancient"))]
            assert len(speech)>=2
            for i in range(len(speech)):
                q=p+str(i)+rep
                speaker=[k for k in (q+".char",q+".ancient") if k in src]
                assert len(speaker)==1 and src[speaker[0]].strip()
                used.add(speaker[0])
                if i<len(speech)-1:
                    assert src[q+".next"].strip()
                    used.add(q+".next")
                lines+=1
            count+=1
    assert set(src)==used and count==28 and lines==79
    talk=load("data/talk.json")
    assert len(talk)==len({(x["id"],x["ind"]) for x in talk})==count
    assert sum(len(x["lines"]) for x in talk)==lines
    for x in talk:
        q=f'{x["id"]}.talk.LIUBAI-LIU_BAI.{x["ind"]}-'
        assert int(src[q+"visit"])==x["visit"]
        for idx,row in enumerate(x["lines"]):
            k=q+str(idx)+("r" if x["rep"] else "")
            assert row["speaker"] in ("留白",x["name"])
            assert src[k+(".char" if row["speaker"]=="留白" else ".ancient")]==row["line"]
            assert src.get(k+".next","")==row["next"]
    chars=load("localization/zhs/characters.json")
    assert chars=={"LIUBAI-LIU_BAI."+k:v for k,v in talk[0]["extra"].items()}
    assert all("LIUBAI-LIU_BAI."+k in chars for k in ("aromaPrinciple","eventDeathPrevention","goldMonologue","shortTitle","bestiaryQuote"))
    assert load("localization/zhs/relics.json")["SEA_GLASS.LIUBAI-LIU_BAI.title"]=="霜鳞玻璃"
    assert "{Cards}" in load("localization/zhs/events.json")["COLORFUL_PHILOSOPHERS.pages.INITIAL.options.CARD_POOL∴LIUBAI-INK_CARD_POOL.description"]
    print("先古与建筑师",count,"组",lines,"句。连续编号、说话者、重复标识与下一句按钮均对应。")


def end_color(i):
    return by[i].get("end", {"技能":"翼","攻击":"爪"}.get(by[i]["type"]))


def check_gifts():
    assert len(starting)==10
    assert Counter(x for x in starting if native_target(x))=={"B01":4,"B02":4}
    assert sum(native_target(x) for x in starting[1:])==7
    assert not any(native_target(x) for x in ("B03","B04","C06","U08"))
    assert {x["id"] for x in cards if "Strike" in x["tags"]}=={"B01","C06","U08"}
    def tooth(ids):
        # 只模拟本色映射。混色牌必须按游戏完整映射表的牌组顺序处理。
        return next((i for i,key in enumerate(ids) if key=="B04"),None)
    assert tooth(starting)==9 and tooth(starting[:-1]) is None
    assert tooth(["B04","B01","B04"])==0
    assert by["A01"]["type"]==by["B04"]["type"]=="技能"
    assert by["A02"]["costPlus"]==2
    assert {c["id"] for c in cards if c["rarity"]=="先古"}-{"A01"}=={"A02"}
    hands=list(combinations(starting,5))
    assert len(hands)==252 and sum(len({end_color(i) for i in h})==2 for h in hands)==250
    print("基础攻防8张。牙齿删牌、重复实例和魔典排除规则通过设计检查。起手可二选一收笔 250/252。")


@dataclass
class Turn:
    old:str=""
    double:bool=False
    last:str=""
    top_attack:bool=False
    form:bool=False
    resolved:str=""
    tail:int=0
    shield:int=0
    draw:int=0
    energy:int=0
    scales:int=0

    def play(self, i, auto=False, repeat=0, draw_ok=True, top_attack=False):
        if i=='R26':
            self.form=True
        if auto or repeat>0 or by[i]["type"]=="能力":
            return
        opening="爪" if by[i]["type"]=="攻击" else "翼"
        if not self.last and self.old:
            same=self.old==opening
            self.resolved="续写" if same else "转意"
            if same:
                self.tail=4 if opening=="爪" else 0
                self.shield=4-self.tail
                self.scales=int(self.double)
            else:
                self.draw=int(draw_ok)
                self.energy=int(self.double)
        self.last=i
        self.top_attack=top_attack and i=='C13'

    def finish(self):
        if self.top_attack:
            return by[self.last]["endIfAttack"]
        return end_color(self.last) if self.last else ("爪" if self.form else "")


def check_turns():
    for old in ("","爪","翼"):
        for key in ("B01","B02","B03","B04","C10","C13","U13","U21","A01","T01"):
            t=Turn(old)
            t.play("R24")
            t.play("C03",auto=True)
            t.play(key)
            t.play(key,repeat=1)
            t.play("U28")
            a=by[key]["type"]=="攻击"
            assert t.finish()==end_color(key)
            assert t.tail==4*int(old=="爪" and a)
            assert t.shield==4*int(old=="翼" and not a)
            assert t.draw==int(bool(old) and ((old=="爪")!=a))
            before=(t.tail,t.shield,t.draw,t.resolved)
            t.play("C06")
            assert before==(t.tail,t.shield,t.draw,t.resolved) and t.finish()=="爪"
    t=Turn("翼",True)
    t.play("B04")
    assert (t.scales,t.shield,t.finish())==(1,4,"爪")
    t.play("T01")
    assert t.finish()=="翼" and t.scales==1
    t=Turn("翼",True)
    t.play("C03",draw_ok=False)
    assert (t.energy,t.draw,t.resolved)==(1,0,"转意")
    t=Turn("爪")
    t.play("R24")
    t.play("B01",auto=True)
    assert t.finish()==""
    assert 7+5+4==16 and "再造成5点伤害" in by["C01"]["text"]
    t.play("R26")
    assert t.finish()=="爪" and not t.resolved
    t.play("C10")
    assert t.finish()=="翼" and t.resolved=="续写"
    t.play("C13",top_attack=True)
    assert t.finish()=="爪"
    t.play("C13",auto=True)
    assert t.finish()=="爪"
    t.play("C13")
    assert t.finish()=="翼"
    print("首尾规则模型覆盖空结、改结、自动、重放、能力、禁止抽牌、衍生牌及先古替换。")


def cycle(*,energy=3,blocked=False,cap=None,pollution=0):
    """已铺一张吞云吐雾。两张回信交替，只测试贴地、抢白、回信这个顺序。
    不处理其他能力、敌人、药水。状态污染另以枚举统计，默认洗牌次序固定。
    """
    hand=["C16","C03","R16"]
    discard=["R16"]+["状态"]*pollution
    draw=[]
    d=b=g=s=uses=plays=0
    while plays<60:
        key=("C16","C03","R16")[plays%3]
        if key not in hand or energy<by[key]["cost"] or (cap is not None and plays>=cap):
            break
        hand.remove(key)
        energy-=by[key]["cost"]
        plays+=1
        if key=="C16":
            b+=4
        if key=="C03":
            d+=3
        if key=="R16":
            uses+=1
            if not blocked:
                for _ in range(3):
                    if not draw:
                        draw,discard=discard,[]
                    if draw:
                        hand.append(draw.pop(0))
        if by[key]["type"]=="技能":
            s+=1
            if s==3:
                g+=9
                energy+=1
        discard.append(key)
        # 能量耗尽后，仍能打出最后两张免费牌。完整轮数按打出的回信计。
    return (uses,plays,d,b,g,energy)


def check_cycle():
    for key,snippet in (("C16","获得4点格挡"),("C03","造成3点伤害"),("R16","抽3张牌"),("R24","第3张技能牌"),("R24","造成9点伤害")):
        assert snippet in by[key]["text"],"需同步小模型 "+key
    picks=list(permutations(("C16","C03","R16","状态"),3))
    good=sum("状态" not in p for p in picks)
    assert (good,len(picks))==(6,24)
    assert cycle()==(4,14,15,20,9,0)
    assert cycle(cap=6,energy=4)==(2,6,6,8,9,3)
    assert cycle(blocked=True)==(1,3,3,4,0,2)
    print("标准4轮加最后两张免费牌，共14次出牌。颈圈2轮，小提琴1轮。若首洗混入1张状态，下一组三张完整的概率为6/24。")


def gifted_loop(id_, *, keeps=True, blocked=False, cap=24):
    """只验证两种固定的灵魂之力终盘。抽牌只发生在牌在打出区时。
    没有改变抽牌顺序的其他来源，每次都能抽尽可抽牌。晕眩总洗入空堆。
    """
    assert id_ in {"U15","R10"}
    echo=id_=="U15"
    support="U08" if echo else "U23"
    hand=[id_,support+"甲","腐朽"]
    discard=[support+"乙"] if echo else []
    if not echo:
        hand.extend([support+"乙","R03"])
    draw=[]
    plays=damage=energy=burns=0
    for n in range(cap):
        rec=n%2==0
        card=id_ if rec else support
        inst=card if rec else card+"甲乙"[(n//2)%2]
        if inst not in hand or energy<by[card]["cost"]:
            break
        hand.remove(inst)
        energy-=by[card]["cost"]
        plays+=1
        if rec:
            # 偷闲不选置顶，登云梯只在抽牌堆仍为空时入堆。
            energy+=1 if echo else 2
            if not echo:
                assert not draw
                draw.append("晕眩")
            if keeps:
                discard.append(inst)
            continue
        if echo:
            damage+=7
        if not blocked:
            for _ in range(2 if echo else 3):
                if not draw:
                    draw,discard=discard,[]
                if draw:
                    hand.append(draw.pop())
            assert not draw and not discard and len(hand)<=10
        if not echo:
            # 细嚼先抽后烧。禁抽下若手中仍有腐朽，也能完成这次消耗。
            target="腐朽" if n==1 else "晕眩"
            if target not in hand:
                break
            hand.remove(target)
            burns+=1
        discard.append(inst)
    return plays,damage,energy,burns


def check_gifted_loops():
    for i,t in (("U15","获得1点能量"),("U08","抽2张牌"),("U08","造成7点伤害"),
                ("R10","获得2点能量"),("R10","将1张晕眩洗入抽牌堆"),("U23","抽3张牌")):
        assert t in by[i]["text"]
    for i in ("U15","R10"):
        assert "消耗" in by[i]["keywords"]
        assert gifted_loop(i,keeps=False)[0]==gifted_loop(i,blocked=True)[0]==2
        for n in (1,3,12,60):
            assert gifted_loop(i,cap=n*2)==((2*n,7*n,0,0) if i=="U15" else (2*n,0,n,n))
    print("灵魂之力的两种组合能走满120张的检查上限。换成颈圈只走6张，保留原消耗或禁抽时两张就中断。")


def check_hands():
    import opening_hands
    data=load("data/opening.json")
    assert opening_hands.results()==data
    row=next(x for x in data["pressure"] if x["intent"]==10)
    assert [row[k] for k in ("hands","full","both","optimal")]==[252,226,225,173]
    rewards={x["add"]:x for x in data["rewards"]}
    assert [rewards[x]["hands"] for x in ("skip","C02")]==[2002,3003]
    assert rewards["C02"]["swarm"]==1687 and rewards["C08"]["kill"]==2001 and rewards["C16"]["guard"]==2367
    print("复算首手枚举。挡10时，226手可以无伤，173手同时能打满伤害并自选收笔。")


if __name__=="__main__":
    if not __debug__:
        sys.exit("请勿用 -O 关闭检查。")
    for test in (check_tables,check_localization,check_gifts,check_turns,check_cycle,check_hands,check_gifted_loops):
        test()
    print("通过的是静态检查与局部规则模型，不代表实机兼容、平衡或胜率。")
