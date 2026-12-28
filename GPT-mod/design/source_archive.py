"""Export an editable snapshot. No game assets, build folders or executable dependencies."""
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit, unquote
import argparse
import json
import re
from release import ROOT, PAGES, pngs, need, create, verify, digest

TITLE="留白-可编辑工程.zip"
EXT={".cs",".csproj",".gd",".gdshader",".in",".json",".py",".ps1",".cjs",".js",".mjs",
     ".md",".html",".css",".tres",".tscn",".gitignore"}
SKIP={"bin","obj","__pycache__",".godot","node_modules",".git"}
PREFIX="GPT-mod/"
CREATOR="""# 留白 · 工程导读

解压到一个新的工作目录。GPT-mod 与你的其他项目可以并列存放。用桌面浏览器打开「留白-初见.html」可离线试玩，没有运行依赖。改稿前建议保留一份原始包。

- [全池复盘](留白-全池复盘.html)对照 93 张牌。改动理由和历史版本在 [review.json](design/balance/review.json)，现行牌文直接读取牌表。
- [状态与诅咒](留白-状态与诅咒.html)的 38 幅画在 [art/ailments](art/ailments/)，[模型清单](design/ailments/cards.json)和[显示条件](prototype/Visuals/AilmentPortraits.cs)在打包时互相核对。
- 改牌时先看 [cards.json](design/data/cards.json) 与 [规则说明](design/training/ENGINE.md)。数值和中文牌文只是定义的一部分。同步核对训练场分支、游戏结算、[英文牌文](design/localization/eng/cards.json)、能力提示和测试。遇到位置、顺序、费用或升级分支变化，重跑[两份实现的对照](prototype/Checks/README.md)。
- v0.3.3 的[形体复核](design/art/形体复核.md)逐幅记录了 93 张横画与 2 张先古竖画。九张卡面和爪结的旧稿在 [v032](art/review/v032/)。在 GPT-mod 的上一级目录运行 `python -B GPT-mod/design/art/revision.py --output 对照`，可重新生成独立的对照页、原画复核和 48 份定稿提示词。再次运行时加 `--check` 即可比对内容。
- 换卡画时，[art/cards](art/cards/) 放 25∶19 横画，同号提示词在 [art/prompts](art/prompts/)。参照[验收记录](design/art/卡面验收.md)。先古竖画与能力徽记单独维护。到[改稿对照](留白-改稿对照.html)查看改动，按[复核说明](design/review/README.md)重建页面。旧版图、竖画和引用的草稿只随可编辑工程提供，试玩包与游戏资源包只收定稿。
- 选角动画、战斗骨架与贴图坐标见[角色演出](prototype/Visuals/README.md)，旧浏览器演练仍是逐帧版本。核对 [Godot 关键帧](prototype/Visuals/InkMotion.cs) 和[浏览器动作](design/training/pose.js)的脚底锚点与出招时间。动作和实际伤害结算独立。可用[独立 Godot 检查](prototype/MotionChecks/README.md)验证新骨骼、循环、被打断时的姿势、出牌演出与命中位置。
- 中文事件与对白在 design/data、design/localization/zhs 和 prototype/Letters。英文在 design/localization/eng。完整翻译和生成约定见[双语说明](design/localization/README.md)。
- 改完设计再按下面顺序刷新网页。若换牌题的基础规则改变，先按[试航说明](design/training/纸船试航.md)重算题解。游戏侧构建另见[开发说明](prototype/README.md)。

从 GPT-mod 上一级目录执行下列命令。Python 部分需 3.11 以上，画稿检查需 Pillow 和 NumPy，回归测试另外需要 Node 及 .NET 8 SDK。

~~~powershell
python -B GPT-mod/prototype/generate.py
python -B GPT-mod/design/ailments/build.py
python -B GPT-mod/design/refresh_manual.py
python -B GPT-mod/design/balance/build.py
python -B GPT-mod/design/album/build_album.py
python -B GPT-mod/design/gallery/build_gallery.py
python -B GPT-mod/design/review/build_review.py
python -B GPT-mod/design/training/build_training.py
python -B GPT-mod/design/verify.py
~~~

可编辑工程不内置游戏、BaseLib、Godot、第三方编译器或已编译模组。首次验收前，请按实际版本核对接口。设计工作簿是便于浏览和筛选的快照。工作簿脚本依赖另备的 @oai/artifact-tool，仅在重做工作簿时需要。
"""


def json_file(src):
    return json.loads(src.read_text(encoding="utf-8-sig"))


def as_bytes(data):
    return data.encode("utf-8")


def snapshot(out):
    files={}
    def add(rel):
        location=PurePosixPath(rel)
        need(not location.is_absolute() and ".." not in location.parts and ":" not in rel and "\\" not in rel,rel)
        path=ROOT/rel
        need(path.is_file() and path.resolve().is_relative_to(ROOT) and not path.is_symlink(),rel)
        need(not SKIP.intersection(location.parts),rel)
        if path.suffix!=".png":
            data=path.read_text(encoding="utf-8-sig")
            need(not re.search(r"(?i)[a-z]:[/\\]+users[/\\]+",data),f"Absolute user path {rel}")
        files[rel]=path
    for sub in ("prototype","design"):
        for p in (ROOT/sub).rglob("*"):
            rel=p.relative_to(ROOT)
            if set(rel.parts)&SKIP or not p.is_file():
                continue
            if p.suffix in EXT or p.name==".gitignore":
                add(rel.as_posix())
    for page in PAGES:
        add(page)
    add("留白-改稿对照.html")
    add("reference/gpt.png")
    add("art/style-guide.json")
    final=pngs()|{"art/rig/"+name+".png" for name in ("joints","wings","clasp","folds","winds","stride","trains")}|{"art/stage/tide.png","art/stage/sleeve.png","art/stage/breeze.png"}
    for name in final:
        add(name)
    prompts=sorted((ROOT/"art").glob("*prompts/*.json"))
    need(len(prompts)==len(final),"Unexpected prompt count")
    pending=[p.relative_to(ROOT).as_posix() for p in prompts]
    for row in json_file(ROOT/"design/review/decisions.json"):
        for mode,changed in [("",row["changed"]),("ancient/",row.get("tall",{}).get("changed",False))]:
            if changed:
                base="art/review/v02/"+mode+row["id"]
                add(base+".png")
                pending.append(base+".json")
    need({json_file(p)["saved"] for p in prompts}==final,"Prompt inventory mismatch")
    while pending:
        name=pending.pop()
        if name in files:
            continue
        add(name)
        for rel in json_file(ROOT/name).get("refs",[]):
            if rel in files:continue
            need(rel.startswith(("art/guides/","art/review/")) and rel.endswith(".png"),"Unexpected art reference "+rel)
            add(rel)
            pending.append(rel[:-4]+".json")
    files["工程导读.md"]=as_bytes(CREATOR)
    first=(ROOT/"README.md").read_text(encoding="utf-8-sig")
    first=first.partition("## 交付与验证")[0].strip()
    first=re.sub(r"\[92 张卡面一览\]\([^)]+\) · ","",first)
    workbook="留白-卡池与事件设计.xlsx"
    w=next((p for p in (out/workbook,ROOT/workbook) if p.is_file()),None)
    if w:
        files[workbook]=w
        first=re.sub(r"\[(?:0\.3\.0 设计工作簿存档|设计工作簿)\]\([^)]+\)",f"[设计工作簿]({workbook})",first)
    else:
        first=re.sub(r"和\[(?:0\.3\.0 设计工作簿存档|设计工作簿)\]\([^)]+\)都可查","可查",first)
    first+="\n\n## 交付与验证\n\n[工程导读](工程导读.md) · [程序与验收](prototype/README.md) · [实机待验清单](prototype/实机验收.md)\n"
    first+="\n本工程含原创美术、演练、源码及本地测试。本地测试不代替新版真实对局、存档或联网验证。\n"
    files["README.md"]=as_bytes(first)
    # Markdown in the project must work after unpacking into any directory.
    count=0
    for rel,src in files.items():
        if not rel.endswith(".md"):continue
        body=src.decode("utf-8") if isinstance(src,bytes) else src.read_text(encoding="utf-8-sig")
        for dest in re.findall(r"\]\(([^)\n]+)\)",body):
            target=urlsplit(dest)
            if target.scheme or not target.path:continue
            resolved=(ROOT/rel).parent.joinpath(unquote(target.path)).resolve().relative_to(ROOT).as_posix()
            need(resolved in files or any(k.startswith(resolved+"/") for k in files),f"Missing local link in {rel} -> {resolved}")
            count+=1
    need(len({n.casefold() for n in files})==len(files),"Case collision")
    need(all(PurePosixPath(n).suffix not in {".dll",".pck",".exe",".pdb",".zip",".nupkg",".so"} for n in files),"Executable in source archive")
    print("SOURCE_OK",len(files),"files",count,"document links",len(final),"primary art",len(prompts),"art prompts")
    return {PREFIX+key:files[key] for key in sorted(files)}


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--output",type=Path,required=True)
    ap.add_argument("--verify-only",action="store_true")
    ap.add_argument("--replace",action="store_true")
    args=ap.parse_args()
    out=args.output.resolve()
    need(out.is_dir(),"Missing output")
    files=snapshot(out)
    path=out/TITLE
    if args.verify_only or (path.is_file() and not args.replace):
        verify(path,files)
    else:
        create(path,files)
    expected=digest(path)+"  "+TITLE+"\n"
    note=out/(TITLE+".sha256")
    if args.verify_only:
        need(note.read_text(encoding="utf-8")==expected,"Wrong source digest")
    else:
        note.write_text(expected,encoding="utf-8",newline="\n")
    print("SOURCE_ZIP_OK",path.stat().st_size,expected.strip())


if __name__=="__main__":
    main()
