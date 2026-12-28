"""把可编辑的设计数据嵌入试牌手册。标准库即可，不读取游戏或存档。"""
from pathlib import Path
import json
import sys
HERE = Path(__file__).resolve().parent
PAGE = HERE.parent/"留白-试牌手册.html"
BEGIN = '<script id="design" type="application/json">'
END = "</script>"
NAMES = "cards ports items decks events integration traces rules talk story opening".split()


def content():
    data = {n:json.loads((HERE/"data"/(n+".json")).read_text(encoding="utf-8-sig")) for n in NAMES}
    data["painted"] = [c["id"] for c in data["cards"] if (HERE.parent/"art"/"cards"/(c["id"]+".png")).is_file()]
    for name,sub in [("icons","items"),("scenes","story")]:
        data[name] = sorted(q.stem for q in (HERE.parent/"art"/sub).glob("*.png") if q.stem.isalnum())
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def embed_lesson(page):
    files=("engine.js", "lesson.js")
    for file in files:
        anchor='<script data-lesson="'+file+'">'
        if page.count(anchor)!=1:
            raise ValueError("手册缺少练习脚本 "+file)
        before,rest=page.split(anchor)
        _,after=rest.split(END,1)
        script=(HERE/"training"/file).read_text(encoding="utf-8-sig").strip()
        if END in script.lower():
            raise ValueError("练习脚本包含不合法的结束标记")
        page=before+anchor+"\n"+script+"\n"+END+after
    return page


def assemble():
    page = PAGE.read_text(encoding="utf-8-sig")
    if page.count(BEGIN) != 1:
        raise ValueError("手册的设计数据区域不唯一")
    head, tail = page.split(BEGIN)
    embedded, body = tail.split(END, 1)
    return embed_lesson(head + BEGIN + content() + END + body)


if __name__ == "__main__":
    page = assemble()
    if "--check" in sys.argv:
        if PAGE.read_text(encoding="utf-8-sig") != page:
            sys.exit("手册与数据不一致。运行 python refresh_manual.py 刷新。")
        print("试牌手册与设计数据一致。")
    else:
        with PAGE.open("w", encoding="utf-8", newline="\n") as out:
            out.write(page)
        print("已更新", PAGE.name)
