"""Build and verify the self-contained art + offline reader handoff."""
import hashlib
import json
import os
import posixpath
import re
import zipfile
from pathlib import Path

root=Path(__file__).resolve().parents[1]
index=json.loads((root/"art/图稿索引.json").read_text(encoding="utf8"))
assert len(index)==118
out=root/"output/深深-画册与原画.zip"
partial=out.with_suffix(".zip.part")
stem="深深-潮线饭铺/"
reader="深深-卡牌设计册.html"
lite="深深-轻量画册.html"
files=[reader,"深深-原画室.html","art/画名.js","art/图稿索引.json","reference/deepseek.png","output/深深-卡面一览.png","output/深深-物品一览.png","output/深深-旅途一览.png"]
files.extend([lite,"深深-角色设计手记.md","深深-你那份是三.md","art/制作约定.md",
              "design/卡牌设计稿.md","design/随身物品与奇遇.md","design/先古之民对白.md",
              "design/规则.md","design/原画目录.md","design/review/试算.md",
              "design/review/试算.json","design/review/两扇窗户.json"])
for row in index.values():
    files.extend([row["file"],row["prompt"]])
for title in ["等一下，我在松了","那，鱼能进来吗"]:
    files.extend([f"art/{title}.png",f"art/prompts/{title}.json"])
for data in ["cards","items","events","talk","decks","drills"]:
    files.append(f"design/{data}.json")
assert len(files)==len(set(files))

def reading_copy(name):
    """保留压缩包内的文稿链接，工作区中其他资料只显示原文标题。"""
    def local_ref(m):
        relative=m[2].split("#")[0]
        if not relative or posixpath.normpath(posixpath.join(posixpath.dirname(name),relative)) in files:
            return m[0]
        return m[1]
    doc=(root/name).read_text(encoding="utf8")
    return re.sub(r"(?<!!)\[([^\[\]]+)\]\(([^)]+)\)",local_ref,doc)

instructions="""深深　·　你那份是三

请先解压，再用浏览器打开「深深-轻量画册.html」。原画在翻到时才读取，请保留旁边的 art 文件夹。
如果只想带走一个文件，选「深深-卡牌设计册.html」。画与文字都已嵌入，也能离线试牌。两版刷新后都会还原。
想直接看高清 PNG，打开「深深-原画室.html」，让它和 art 文件夹放在一起。
画廊里可按稀有度找牌。切到「牌面」后能看整份、半份和升级数值。点画放大，左右滑动或按方向键翻页。
从「奇遇」里到海巷饭铺，拿到小钢勺。带着它去末班渡口，或者先去试牌桌找两位姐姐。

art/cards　九十三张无字卡面，普通与升级共用同一幅
art/items　十件遗物、三瓶药水，均有透明背景
art/story　三场奇遇与九处先古之民对白
art 根目录　早饭和门外两幅人物画
art/prompts　内置 imagegen 的绘制记录，所引用的相邻项目参考图仍在工作区原目录
art/图稿索引.json　这一轮一百一十八幅新图对应的原始像素、文件路径、说明与校验值
design　设计稿、规则、原画目录、试算与每张牌、随身物品、事件、对白、示例牌组和十道练习的结构化数据
深深-角色设计手记.md　从一个煎蛋，到一个人和一条鱼的返程票
深深-你那份是三.md　人物小传与两幅选角画
output　三张总览，可快速对照名字和编号
reference　深深的原设三视图

这是非官方角色设计与离线试演。未接入游戏，联机牌只记录给队友的资源。原画 PNG 与画册中同尺寸的 WebP 发布副本可分开使用。
"""
with zipfile.ZipFile(partial,"w",allowZip64=True) as arc:
    arc.writestr(stem+"先读我.txt",instructions.encode("utf-8-sig"),compress_type=zipfile.ZIP_DEFLATED)
    for name in files:
        source=root/name
        assert source.is_file() and source.stat().st_size>0,name
        if name.endswith(".md"):
            arc.writestr(stem+name,reading_copy(name).encode("utf8"),compress_type=zipfile.ZIP_DEFLATED)
            continue
        method=zipfile.ZIP_STORED if name.lower().endswith(".png") else zipfile.ZIP_DEFLATED
        arc.write(source,stem+name,compress_type=method,compresslevel=6)
with zipfile.ZipFile(partial,"r") as arc:
    assert arc.testzip() is None
    assert set(arc.namelist())=={stem+name for name in files+["先读我.txt"]}
    for name in (reader,lite,"深深-原画室.html","art/画名.js"):
        with arc.open(stem+name) as packed,(root/name).open("rb") as disk:
            assert hashlib.file_digest(packed,"sha256").digest()==hashlib.file_digest(disk,"sha256").digest(),name
    for name in files:
        if name.endswith(".md"):
            for link in re.findall(r"\]\(([^)]+)\)",arc.read(stem+name).decode("utf8")):
                rel=link.split("#")[0]
                if rel:
                    assert posixpath.normpath(posixpath.join(posixpath.dirname(name),rel)) in files,(name,link)
    for key,row in index.items():
        assert hashlib.sha256(arc.read(stem+row["file"])).hexdigest()==row["sha256"],key
        assert json.loads(arc.read(stem+row["prompt"]))["id"]==key
os.replace(partial,out)
print("原画包通过",len(files)+1,"个文件",round(out.stat().st_size/1048576,2),"MiB",out.name)

views=root/"output/深深-普通与升级牌面.zip"
partial=views.with_suffix(".zip.part")
cards=json.loads((root/"design/cards.json").read_text(encoding="utf8"))
plate_files=[]
seen=set()
dims=set()
for state,plus in [("普通",""),("升级","+")]:
    for c in cards:
        name=c["id"]+plus+"-"+c["name"]+".png"
        source=root/"output/牌面"/state/name
        buf=source.read_bytes()
        assert buf[:8]==b"\x89PNG\r\n\x1a\n"
        dims.add((int.from_bytes(buf[16:20],"big"),int.from_bytes(buf[20:24],"big")))
        seen.add(hashlib.sha256(buf).digest())
        plate_files.append((source,f"深深-牌面/{state}/{name}"))
assert len(seen)==len(plate_files)==186
assert len(dims)==1 and next(iter(dims))[0]==936
with zipfile.ZipFile(partial,"w",allowZip64=True) as arc:
    for source,entry in plate_files:
        arc.write(source,entry,compress_type=zipfile.ZIP_STORED)
with zipfile.ZipFile(partial,"r") as arc:
    assert arc.testzip() is None
    assert len(arc.namelist())==186
    for source,entry in plate_files:
        assert arc.read(entry)==source.read_bytes(),entry
os.replace(partial,views)
print("牌面包通过",len(plate_files),"种普通与升级版式",dims,round(views.stat().st_size/1048576,2),"MiB",views.name)
