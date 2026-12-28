"""把独立的木偶训练场打成离线 HTML。脚本和规则内嵌，原画按相对路径加载。"""
from pathlib import Path
import json
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
PAGE = ROOT/"留白-战斗演练.html"


def read(p):
    return p.read_text(encoding="utf-8-sig").strip()


def build():
    data={n:json.loads(read(HERE.parent/"data"/(n+".json"))) for n in ("cards","items","decks","talk","opening","sail","power_hints","drills")}
    data["hands"] = json.loads(read(HERE/"hands.json"))
    data["poses"] = sorted(p.stem for p in (ROOT/"art"/"motion").glob("*.png") if p.stem.isalnum())
    data["lore"] = json.loads(read(HERE.parent/"data"/"story.json"))
    html=read(HERE/"scene.html")
    for key,txt in [
        ("DATA", json.dumps(data,ensure_ascii=False,separators=(",",":")).replace("<", r"\u003c")),
        ("THEME",read(HERE/"style.css")+"\n"+read(HERE/"voyage.css")+"\n"+read(HERE/"watch.css")+"\n"+read(HERE/"picks.css")),
        ("RULES",read(HERE/"engine.js")+"\n"+read(HERE/"effects.js")),
        ("ANIMATION",read(HERE/"pose.js")),
        ("VOYAGE",read(HERE/"voyage.js")+"\n"+read(HERE/"voyage_ui.js")+"\n"+read(HERE/"replay.js")+"\n"+read(HERE/"watch.js")+"\n"+read(HERE/"picks.js")),
        ("INTERFACE",read(HERE/"lead_in.js")+"\n"+read(HERE/"client.js"))]:
        tag="<!--"+key+"-->"
        assert html.count(tag)==1
        assert "</script" not in txt.lower()
        html=html.replace(tag,txt)
    return html


if __name__=="__main__":
    html=build()
    if "--check" in sys.argv:
        if not PAGE.is_file() or read(PAGE)!=html:
            sys.exit("训练场需要重建。")
        print("木偶训练场与牌库、演出和规则一致。")
    else:
        with PAGE.open("w",encoding="utf-8",newline="\n") as f:
            f.write(html+"\n")
        print("已生成",PAGE.name)
