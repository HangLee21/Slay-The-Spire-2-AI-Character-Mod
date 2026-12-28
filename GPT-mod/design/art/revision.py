"""Publish a portable side-by-side view and exact, linked image_gen records. No image conversion."""
import argparse
import base64
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ART = ROOT / "art"
ORDER = "U31 C02 C08 C15 U06 U19 R10 R20 M02".split()


def read(p):
    return p.read_text(encoding="utf-8-sig")


def data(p):
    return json.loads(read(p))


def bundle():
    entries = {row["id"]: row["name"] for row in data(ROOT/"design/data/cards.json")}
    notes = dict(re.findall(r"^\| ([^|]+?) \| ([^|]+?) \|$", read(HERE/"卡面验收.md"), re.M))
    mark = "三道银痕从花结下垂，末梢像落笔时的飞白。大结记着上回合，小结预告现在收笔。"
    rendered = []
    for code in ORDER + ["claw"]:
        icon = code == "claw"
        group = "ui" if icon else "cards"
        title = "爪结" if icon else entries[code]
        pictures = [(ART/f"{folder}/{code}.png").read_bytes() for folder in ["review/v032",group]]
        if pictures[0] == pictures[1]:
            raise RuntimeError("Missing before/after difference "+code)
        rendered.append(dict(id=code, name=title, note=mark if icon else notes[title],
                             images=["data:image/png;base64,"+base64.b64encode(raw).decode("ascii") for raw in pictures]))
    out = json.dumps(rendered, ensure_ascii=False, separators=(',',':')).replace("<",r"\u003c")
    return read(HERE/"v033.html").replace("__EDITS__",out)


def records():
    active = [ART/f"prompts/{code}.json" for code in ORDER] + [ART/"ui-prompts/claw.json"]
    active += sorted((ART/"ailment-prompts").glob("*.json"))
    if len(active)!=48:
        raise RuntimeError("Expected 9 revised illustrations, 1 charm and 38 portraits")
    def linked(f):
        r=data(f)
        for path in [r['saved'], *r.get('refs',[])]:
            if not (ROOT/path).is_file() or not (ROOT/path).resolve().is_relative_to(ROOT):
                raise RuntimeError(path)
        return {"record":f.relative_to(ROOT).as_posix(), **r}
    result={"version":"0.3.3","method":"内置 image_gen",
            "paths":"路径从 GPT-mod 目录或已解压的可编辑工程根目录起算。saved 为原始 PNG，refs 按绘图时的先后顺序列出参考，prompt 为完整提示词。",
            "current":[linked(f) for f in active],
            "steps":[linked(f) for f in sorted((ART/"review/v032").glob("*-*.json"))],
            "previous":[linked(ART/f"review/v032/{c}.json") for c in ORDER+["claw"]]}
    return json.dumps(result,ensure_ascii=False,indent=2)+"\n"


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--output",type=Path,required=True)
    ap.add_argument("--check",action="store_true")
    args=ap.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    for filename, body in [("创作记录.json", records()), ("原画复核.md",read(HERE/"形体复核.md")),
                           ("新旧卡面对照.html",bundle())]:
        path=args.output/filename
        raw=body.encode("utf-8")
        if args.check:
            if path.read_bytes()!=raw:
                raise ValueError(f"Stale artwork evidence {filename}")
        else:
            path.write_bytes(raw)
        print(filename,len(raw))
    print("REVISION_OK 10 pairs, 48 final prompts, 95 anatomy notes")


if __name__=="__main__":
    main()
