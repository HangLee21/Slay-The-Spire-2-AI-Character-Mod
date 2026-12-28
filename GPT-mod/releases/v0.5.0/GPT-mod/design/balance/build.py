"""离线全卡对照页。当前数值只读正式牌表，历史牌文冻结在 review.json。"""
import argparse
from pathlib import Path
from collections import Counter
from html import escape
from urllib.parse import urlencode
import json
import sys

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
OUT=ROOT/"留白-全池复盘.html"

def read(p):
    return p.read_text(encoding="utf-8-sig").strip()

def upgraded_trial():
    """沿用训练场的固定牌序，单独升级白龙形态。自选牌组从第一轮开打。"""
    drills=json.loads(read(HERE.parent/"data/drills.json"))
    assert len(drills)==5 and {d["key"] for d in drills}=={"dragon","timing","scales","flood","hang"}
    trial=next(d for d in drills if d["key"]=="timing")
    assert trial["fixed"] and trial["life"]==100 and trial["deck"].count("R26")==1
    assert trial["leadIn"]==[["R20","U28","B02"],["B02","U03","B01"]]
    deck=["R26+" if code=="R26" else code for code in trial["deck"]]
    query=urlencode(dict(deck=",".join(deck),fixed=1,seed=271,
                         relics=",".join(trial["relics"]),potions=",".join(trial["potions"])))
    return escape("留白-战斗演练.html#"+query,quote=True)

def rows():
    load=lambda name:json.loads(read(HERE.parent/"data"/(name+".json")))
    cards=load("cards")
    audit=json.loads(read(HERE/"review.json"))
    assert [c["name"] for c in cards[:2]]==["打击","防御"]
    assert all((ROOT/"art/ui"/(name+".png")).is_file() for name in ("claw","wing"))
    assert len(audit)==len(cards)==len({c["id"] for c in cards})==93
    assert [c["id"] for c in cards]==[x["id"] for x in audit]
    assert len({n for row in audit for n in row["peerIDs"]})==155
    assert len({row["review"] for row in audit})==93
    for c,x in zip(cards,audit,strict=True):
        assert len(set(x["peerIDs"]))==2 and x["peer"] and x["second"]
        assert len(x["review"])>=28 and x["group"]
        assert (ROOT/"art/cards"/(x["id"]+".png")).is_file()
        now=[c[k] for k in ("cost","costPlus","text","plus")]
        x.update(card=c, state="新增" if "previous" not in x else "改动" if x["previous"]!=now else "保留")
        if x["weak"] or x["similar"]:
            assert x["state"]=="改动", c
        if x["state"]=="新增":
            assert c["id"]=="R26" and c["type"]=="能力" and c["rarity"]=="稀有" and c["cost"]==c["costPlus"]==3
            assert (ROOT/"art/powers/R26.png").is_file()
            assert x["history"]["version"]=="v0.3.0–v0.3.2" and x["history"]["note"]
            for field,hit,guard in (("text",3,2),("plus",4,3)):
                assert f"{hit}×N点伤害" in c[field] and f"{guard}×N点格挡" in c[field]
    assert Counter(x["state"] for x in audit)=={"改动":57,"保留":35,"新增":1}
    assert sum(x["weak"] for x in audit)==29 and sum(x["similar"] for x in audit)==17
    return audit

def paired():
    # 回归用 v0.2.1 的同一组首手。每行 35 个标记，先按奖励，再按目标。
    import hashlib
    old=json.loads(read(HERE/"v02-hands.json"))
    new=json.loads(read(HERE.parent/"training/hands.json"))
    decks=json.loads(read(HERE.parent/"data/decks.json"))
    assert old["decks"]==hashlib.sha256(json.dumps(decks,sort_keys=True).encode()).hexdigest()
    assert all(old[k]==new[k] for k in ("first","count","max","candidates","fields"))
    assert (new["first"],new["count"],new["max"])==(101,96,4)
    assert set(old["solvable"])==set(new["lines"])=={"D2","D4"}
    assert new["fields"]==["burst","swarm","guard","mixed","blind"]
    assert new["candidates"]==["skip","C07","C16","U02","U03","U14","U23"]
    result={}
    totals=Counter()
    for deck,rows in new["lines"].items():
        prior=old["solvable"][deck]
        assert len(rows)==len(prior)==96
        assert all(len(row)==35 and set(row)<={"1","0"} for row in prior)
        assert all(len(row)==7 and all(len(cols)==5 for cols in row) for row in rows)
        result[deck]={}
        for f,goal in enumerate(new["fields"]):
            table=[]
            for i,card in enumerate(new["candidates"]):
                a={j+new["first"] for j,row in enumerate(prior) if row[5*i+f]=="1"}
                b={j+new["first"] for j,row in enumerate(rows) if row[i][f]}
                entry=dict(card=card,old=len(a),now=len(b),gain=sorted(b-a),loss=sorted(a-b))
                table.append(entry)
                totals.update(old=len(a),now=len(b),gain=len(b-a),loss=len(a-b))
            result[deck][goal]=table
    assert totals=={"old":3017,"now":3336,"gain":355,"loss":36}
    return result

def build():
    data=json.dumps(rows(),ensure_ascii=False,separators=(",",":")).replace("<", r"\u003c")
    s=read(HERE/"page.html")
    for slot,src in (("STYLE",read(HERE/"style.css")),("UPGRADE",upgraded_trial()),
                     ("DATA",data),("PAIRS",json.dumps(paired(),separators=(",",":"))),
                     ("SCRIPT",read(HERE/"review.js"))):
        tag="<!--"+slot+"-->"
        assert s.count(tag)==1 and "</script" not in src.lower()
        s=s.replace(tag,src)
    return s+"\n"

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    modes=parser.add_mutually_exclusive_group()
    modes.add_argument("--check",action="store_true",help="校验已发布页面与当前数据一致")
    modes.add_argument("--dry-run",action="store_true",help="校验源数据并在内存中构建，不写文件")
    args=parser.parse_args()
    html=build()
    if args.check:
        if not OUT.is_file() or read(OUT)!=html.strip():
            sys.exit("请刷新全池复盘。")
    elif not args.dry_run:
        OUT.write_text(html,encoding="utf-8",newline="\n")
    print("全池复盘 v0.3.3 通过。93 张逐项对照，155 张原版参照，57 改、35 留、1 新增。6,720 组同手复核。")
