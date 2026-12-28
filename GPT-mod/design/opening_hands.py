"""只计算两个固定问题。穷举首手与合法出牌顺序，不模拟整局、敌方 AI 或游戏随机数。"""
from collections import Counter
from functools import lru_cache
from itertools import combinations
from math import comb
from pathlib import Path
import json
import re
import sys

BASE = Path(__file__).resolve().parent


def read(name):
    return json.loads((BASE / "data" / (name + ".json")).read_text(encoding="utf-8-sig"))


cards = {x["id"]: x for x in read("cards")}
starter = [key for key, c in cards.items() for _ in range(c.get("count", 0))]
d1 = next(x["cards"] for x in read("decks") if x["id"] == "D1")
options = ("", "C02", "C08", "C16")
# 由牌面提取数值。只处理下列牌，避免把新牌错当作没有效果。
allowed = {"B01","B02","B03","B04","C02","C07","C08","C16","C20","T01"}
nums = {k:tuple(int(x) for x in re.findall(r"\d+", cards[k]["text"])) for k in allowed}
assert nums["C07"][1:] == (1,) and "落鳞" in cards["C07"]["text"]
assert "若你拥有格挡" in cards["C08"]["text"]
assert "打出过攻击牌" in cards["C20"]["text"]
assert nums["C02"][0] >= 6


@lru_cache(maxsize=None)
def sequence(hand, energy=3, blocked=False, attacked=False):
    """返回这一手能打到的结局。单体伤害、格挡、可分别解决的6血敌人数、收笔。
    每张攻击只选一个目标，或扫尾一次覆盖全体。单体伤害与三敌结果分开统计。
    """
    paths = {(0,0,0,"")}
    for k in sorted(set(hand)):
        if k not in allowed:
            raise ValueError("未实现的牌 " + k)
        c = cards[k]
        e = energy - c["cost"]
        if e < 0:
            continue
        other = list(hand)
        other.remove(k)
        if k == "C07":
            other.append("T01")
        if c["type"] == "攻击":
            damage = nums[k][0] + (nums[k][1] if k == "C08" and blocked else 0)
            shield = 0
            last = c.get("end","爪")
        else:
            damage = 0
            shield = nums[k][0] + (nums[k][1] if k == "C20" and attacked else 0)
            last = c.get("end","翼")
        hits = 3 if k == "C02" else int(damage >= 6)
        for d,g,hits_later,knot in sequence(tuple(sorted(other)),e,blocked or shield>0,attacked or damage>0):
            paths.add((d+damage,g+shield,min(3,hits+hits_later),knot or last))
    return frozenset(paths)


def pressure():
    stats=[]
    for intent in (5,7,10,12,15):
        n_full=n_both=n_best=0
        for hand in combinations(starter,5):
            legal=[(d,end) for d,g,_,end in sequence(tuple(sorted(hand))) if g>=intent]
            if not legal:
                continue
            best=max(d for d,_ in legal)
            n_full+=1
            n_both+=len({k for _,k in legal})==2
            n_best+=len({k for d,k in legal if d==best})==2
        stats.append(dict(intent=intent,hands=comb(len(starter),5),full=n_full,both=n_both,optimal=n_best))
    return stats


def rewards():
    rows=[]
    for option in options:
        deck=d1+([option] if option else [])
        hits=Counter()
        for hand in combinations(deck,5):
            outcomes=sequence(tuple(sorted(hand)))
            hits["swarm"]+=any(h==3 for _,_,h,_ in outcomes)
            hits["kill"]+=any(d>=19 for d,_,_,_ in outcomes)
            hits["cover"]+=any(d>=10 and g>=10 for d,g,_,_ in outcomes)
            hits["guard"]+=any(g>=12 for _,g,_,_ in outcomes)
        rows.append(dict(add=option or "skip",name=cards[option]["name"] if option else "跳过",
                         size=len(deck),hands=comb(len(deck),5),**hits))
    return rows


def results():
    return dict(pressure=pressure(),rewards=rewards())


if __name__=="__main__":
    data=results()
    if "--write" in sys.argv:
        (BASE/"data"/"opening.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    for item in data["pressure"]:
        print(item)
    for item in data["rewards"]:
        print(item["name"],item["hands"],*(f"{k} {item[k]} ({item[k]/item['hands']:.1%})" for k in ("swarm","kill","cover","guard")))
