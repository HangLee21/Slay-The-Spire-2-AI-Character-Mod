"""Build release archives, compare every member with its source and write SHA-256 digests."""
import argparse
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path, PurePosixPath
import re
import tempfile
from urllib.parse import urlsplit, unquote
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED, ZIP_STORED

from ailment_art import paintings

ROOT=Path(__file__).resolve().parents[1]
PAGES=[f"留白-{name}.html" for name in ("初见","旅行画册","战斗演练","卡面集","试牌手册","全池复盘","状态与诅咒")]
OFFLINE="留白-离线试玩"
WEBZIP="留白-离线试玩包.zip"
DEVZIP="留白-游戏侧开发样包.zip"
STAGEZIP="留白-独立试招.zip"
NOTICE="""留白 · 离线试玩 v0.3.3　银痕初醒

先解压整个文件夹，再用桌面浏览器打开「留白-初见.html」。图片需要保留相对目录。
不需要 Steam、网络、账号或安装工具。所有练习都在本页进行，关掉标签页后不保留战况。

全池复盘    逐张查看 93 张牌的改动理由、原版参照与搭配。
状态与诅咒  18 张状态、18 张诅咒，共 38 幅专属原画。点开凋萎可切换三阶。
白龙形态    3 费。变身后的解结逐次成长，每次选续写群伤或转意格挡。复盘页还可以从第三轮接手，试试先变龙还是先贴地。另有激怒、存盾和倒悬练习。

看一局      三场短战斗。可以暂停、拖动进度、随时点「我来打」。
纸船试航    挑一条航线，试着走到灯塔。第一次建议沿用种子 8。
这张要拿吗  点主页的削鳞、借势或贴地换第五张。选择「看 96 手」检查跳过和拿牌的差别。
旅行画册    翻 14 章图，点画面可看细节。第 7 章看手势，第 8 章看动作分解。
卡面集      93 张原创卡图。按“小图辨认”，关掉牌名打乱，看看哪几张最容易记住。
试牌手册    可查事件、先古、专属遗物和混合构筑，自己改牌组后送进训练场。

这是一套非官方离线玩法和绘画原型。纸船试航是为角色设计的短篇，不会启动游戏、读取战绩或覆盖存档。
参考设定见 reference/gpt.png。成图和动作姿势使用生成式绘画，按缩略图和原图逐批复核。
"""
DEVELOPER="""留白 · 游戏侧开发样包 v0.3.0　收笔与终盘

本版保留旧牌号，新增 3 费稀有能力「白龙形态」和解结提示，另有 57 张牌调整。请先结清进行中的对局。
选角可点纸船、脸、六瓣结或翅膀。请正常保存退出游戏，备份存档和旧版，再一起替换三个文件。
目录 Liubai 只含同名 .json、.dll 和 .pck。没有包含游戏、BaseLib、工具、存档或其他模组。
面向 Windows x64《杀戮尖塔 2》0.115.0，BaseLib 3.4.10。游戏会执行模组代码，本模组影响玩法。
请先看项目里的 prototype/README.md 和实机清单，在隔离的测试配置中使用。不要拿正在进行的正式存档做首次验证。
只在准备测试时把整个 Liubai 目录放进测试环境的 mods 内，三个文件必须同级，另行准备匹配的 BaseLib。
切换版本、停止测试或开始联网前先退出游戏。含留白内容的存档不要在禁用模组后继续读取。

已做本地编译、元数据检查、独立 Godot 资源复验与规则替身测试。本版的实机验证另记，包内测试使用独立运行环境。
尚待实测的内容包括加载、场景转换、首战、先古抽选、读档、胜利回顾和多人同步。
游戏侧提供简体中文和英文，各有 7 张文本表。独立的纸船试航短篇只在浏览器版里提供。
如只看画或想先玩一局，请解压独立的离线试玩包，打开「留白-初见.html」。
"""

def need(ok,why):
    if not ok:
        raise ValueError(why)

def digest(src):
    h=hashlib.sha256()
    if isinstance(src,bytes):
        h.update(src)
    elif isinstance(src,Path):
        with src.open("rb") as f:
            return digest(f)
    else:
        while block:=src.read(1024*1024):
            h.update(block)
    return h.hexdigest()

def pngs():
    data=ROOT/"design"/"data"
    cards=json.loads((data/"cards.json").read_text(encoding="utf-8-sig"))
    items=json.loads((data/"items.json").read_text(encoding="utf-8-sig"))
    folders={
        "cards":[c["id"] for c in cards],
        "ailments":paintings(),
        "powers":[c["id"] for c in cards if c["type"]=="能力"],
        "ancient":["A01","A02"],
        "items":[i["id"] for i in items],
        "hands":"paper point rock scissors".split(),
        "motion":"blink bloom brace coil cover down focus follow hurt palm poise ready recover settle spring sweep tuck whip".split(),
        "special":"cookie map select".split(),
        "story":"E00 E01 E02 E03 E04".split(),
        "trip":"beacon bell buoy deck gull quay".split(),
        "ui":"claw portrait turn wing".split(),
        "world":"camp courtyard dummy select shop".split()
    }
    result={f"art/{folder}/{key}.png" for folder,keys in folders.items() for key in keys}
    need(len(result)==210, "Expected 210 distinct art paths")
    return result

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.targets=[]
    def handle_starttag(self,tag,attrs):
        for k,v in attrs:
            if v and k in ("href","src","poster"):
                self.targets.append(v)

def audit(approved):
    total=0
    for page in PAGES:
        source=(ROOT/page).read_text(encoding="utf-8-sig")
        parser=Links()
        parser.feed(source)
        parser.close()
        styles="\n".join(re.findall(r"<style.*?>(.*?)</style>",source,re.I|re.S))
        paths=parser.targets+re.findall(r"""url\(\s*['"]?([^)'"\s]+)""",styles)
        for href in paths:
            loc=urlsplit(href)
            if loc.scheme=="data":
                continue
            need(not loc.scheme and not loc.netloc, f"{page} contains an external resource {href}")
            target=unquote(loc.path)
            need(not target or target in approved, f"Broken link in {page} to {href}")
            total+=1
    print("HTML_OK",len(PAGES),"pages",total,"static links")

def groups(out, game_only=False):
    groups_to_build=[]
    if not game_only:
        approved=set(PAGES)|pngs()|{"reference/gpt.png"}
        audit(approved)
        bundle={f"{OFFLINE}/{name}": ROOT/name for name in sorted(approved)}
        bundle[OFFLINE+"/先读我.txt"]=NOTICE.encode("utf-8-sig")
        need(len(bundle)==219, "Unexpected offline archive size")
        groups_to_build.append((out/WEBZIP,bundle,ROOT))
    development={f"Liubai/Liubai.{ext}":out/"原型测试"/"Liubai"/f"Liubai.{ext}" for ext in ("dll","json","pck")}
    version=json.loads(development["Liubai/Liubai.json"].read_text(encoding="utf-8-sig"))["version"]
    note=DEVELOPER
    if version=="v0.3.1":
        note=note.replace("v0.3.0　收笔与终盘","v0.3.1　收爪与龙珠")
        note=note.replace("本版保留旧牌号，新增 3 费稀有能力「白龙形态」和解结提示，另有 57 张牌调整。", "本版调整待机、出招和收势，将遗物下方的常驻提示换成悬浮双珠。")
        note=note.replace("如只看画或想先玩一局，请解压独立的离线试玩包，打开「留白-初见.html」。",
            "本版沿用 v0.3.0 的牌池和规则。留白静立时双手收回。大珠显示上回合的结，解开后转暗并出现小勾。"
            "小珠预告收笔。金爪、青翼，指针停在珠上查看具体收益。")
    if version=="v0.3.2":
        note=note.replace("v0.3.0　收笔与终盘","v0.3.2　银绦双结")
        note=note.replace("本版保留旧牌号，新增 3 费稀有能力「白龙形态」和解结提示，另有 57 张牌调整。",
            "本版保留收爪待机与原有规则，用银绳上的爪和翼显示本回合与下回合的结。")
        note=note.replace("如只看画或想先玩一局，请解压独立的离线试玩包，打开「留白-初见.html」。",
            "大结显示上回合留下的爪或翼，解开后变暗并打勾。没有旧结时只留六瓣结底饰。"
            "小结预告现在停手会留下的结，没有预告就收起。悬停挂饰查看具体收益。")
    if version=="v0.3.3":
        note=note.replace("v0.3.0　收笔与终盘","v0.3.3　银痕初醒")
        note=note.replace("本版保留旧牌号，新增 3 费稀有能力「白龙形态」和解结提示，另有 57 张牌调整。",
            "本版保留卡牌 ID。基础牌名缩为打击和防御。白龙形态仍为 3 费，只累计各张形态生效后的解结。"
            "第 N 次解结时，续写打全体 3×N，转意挡 2×N。升级后分别为 4×N 和 3×N。")
        note+="\n爪结用三道银绦，翼结用青翼。大结看上回合，小结看现在收笔。悬停可查看下一次形态收益。\n"
        note+="本地留白持有的 18 张状态与 18 张诅咒有独立插画。遇到可识别的其他皮肤就沿用已有画面。\n"
        note+="在 Liubai.dll 旁新建空文件 disable-ailment-portraits.txt，重启可停用这组画。移走后重启即可恢复。\n"
    development["先读我.txt"]=note.encode("utf-8-sig")
    need(len(development)==4, "Unexpected mod archive size")
    groups_to_build.append((out/DEVZIP,development,out/"原型测试"/"Liubai"))
    if not game_only and (out/"Stage/practice.gd").is_file():
        stage={f"留白-独立试招/{rel}":out/rel for rel in [
            "试动画.cmd","Stage/project.godot","Stage/reel.gd","Stage/practice.gd",
            "Stage/cards.json","Stage/tracks.json","Stage/Godot-notices.txt",
            "Stage/Godot_v4.5.1-stable_win64.exe","原型测试/Liubai/Liubai.pck"]}
        stage["留白-独立试招/先读我.txt"]=(
            f"留白 · 独立试招 {version}\r\n\r\n"
            "完整解压，双击试动画.cmd。适用 Windows x64，无需游戏或 Steam。Esc 退出。\r\n"
            "在港口点击纸船、腰结、翅膀或脸。Tab 换场，半速或原速观察动作，空格重播。\r\n"
            "木桩试牌用左右键翻 93 张牌，D 试白龙形态，数字键试 10 张常用牌，Q 换结，B 切换完全格挡。\r\n"
            "木桩只模拟演出，X 取 3，其他附加条件按基础情形演示。实际对局由游戏结算。\r\n"
            "程序读取与模组相同的 PCK 和离线时间表。无声，不加载模组 DLL，不读取游戏存档。\r\n"
            "Stage 内含官方 Godot 4.5.1 Windows x64 运行程序，许可见 Stage/Godot-notices.txt。\r\n"
        ).encode("utf-8-sig")
        need(digest(out/"Stage/cards.json")==digest(ROOT/"design/data/cards.json"),"Practice data is stale")
        for script in ("reel.gd","practice.gd"):
            need(digest(out/"Stage"/script)==digest(ROOT/"prototype/MotionChecks"/script),"Stale "+script)
        groups_to_build.append((out/STAGEZIP,stage,out))
    for target,files,base in groups_to_build:
        need(len({k.casefold() for k in files})==len(files), "Case-insensitive collision")
        for name,src in files.items():
            need(not PurePosixPath(name).is_absolute() and ".." not in PurePosixPath(name).parts and "\\" not in name and ":" not in name,name)
            if isinstance(src,Path):
                need(src.is_file() and not src.is_symlink() and src.resolve().is_relative_to(base.resolve()) and src.stat().st_size>0,str(src))
        yield target,files

def verify(path,files):
    with ZipFile(path) as z:
        need(z.namelist()==list(files), "Wrong entries or ordering")
        need(z.testzip() is None, "Corrupt ZIP entry")
        for name,src in files.items():
            with z.open(name) as f:
                need(digest(f)==digest(src), f"Stale or changed {name}")

def create(path,files):
    with tempfile.NamedTemporaryFile(dir=path.parent,suffix=".tmp",delete=False) as f:
        tmp=Path(f.name)
    try:
        with ZipFile(tmp,"w") as z:
            for name,src in files.items():
                info=ZipInfo(name,(2026,12,26,0,0,0))
                info.create_system=3
                info.external_attr=0o100644 << 16
                info.compress_type=ZIP_STORED if name.endswith((".png",".pck")) else ZIP_DEFLATED
                if isinstance(src,bytes):
                    z.writestr(info,src)
                else:
                    with src.open("rb") as fi,z.open(info,"w") as fo:
                        while buf:=fi.read(1024*1024):
                            fo.write(buf)
        verify(tmp,files)
        os.replace(tmp,path)
    finally:
        tmp.unlink(missing_ok=True)

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--output",type=Path,required=True,help="Delivery directory containing 原型测试/Liubai")
    ap.add_argument("--verify-only",action="store_true")
    ap.add_argument("--game-only",action="store_true",help="Package a game patch without rebuilding unchanged offline pages or practice tools.")
    ap.add_argument("--replace",action="store_true")
    args=ap.parse_args()
    out=args.output.resolve()
    need(out.is_dir(),"Missing output directory")
    inventory=[]
    for path,files in groups(out, args.game_only):
        if args.verify_only or (path.exists() and not args.replace):
            verify(path,files)
        else:
            create(path,files)
        inventory.append(path)
        print("ZIP_OK",path.name,len(files),path.stat().st_size)
    inventory.extend(out/"原型测试"/"Liubai"/("Liubai."+ext) for ext in ("dll","json","pck"))
    for optional in [
            "留白-可编辑工程.zip","留白-可编辑工程.zip.sha256",
            "银痕双结.png","白龙预告.png","银痕八态.png","银痕预告双语.png","留白-银痕初醒-60fps.mp4",
            "原画复核.md","创作记录.json","白龙形态验证.md","新旧卡面对照.html","状态与诅咒一览.png",
            "基础牌与形态.png","局部验证.md","卡面加载验证.md","银痕对照.png","晨练对照.png","手牌预览.png","安装记录.md","白龙演练.png",
            "双珠与双结对照.png","单结对照.png","一场战斗中的三种状态.png","双结与站姿.png","挂饰位置.png",
            "双结状态对照.png","英文悬停.png","双结双语检查.png","留白-银绦双结-60fps.mp4","双结验证.md",
            "双珠与收势.png","悬停说明.png","双珠位置对照.png","收招分解.png","留白-收爪与龙珠-60fps.mp4",
            "双珠检查.png","连招收势.png","收爪与龙珠验证.md",
            "收笔提示.png","白龙形态演出.png","试招-白龙形态.png","说明.md","全池复盘.png",
            "留白-选角与战斗动画-60fps.mp4","三视图与战斗立姿.png","六种动作.png","新旧站姿.png",
            "选角互动-眨眼.png","试招-白虹贯日.png","试招-回雪.png","出招与命中.png","动画说明.md","帧间隔.json","出牌演出验证.json",
            "试动画.cmd","更新留白.cmd","更新留白.ps1",
            "Stage/Godot_v4.5.1-stable_win64.exe","Stage/Godot-notices.txt","Stage/project.godot",
            "Stage/reel.gd","Stage/practice.gd","Stage/tracks.json","Stage/cards.json",
            "留白-卡池与事件设计.xlsx","留白-纸船试航-离线演示.mp4","留白-动作翻页册.html","output/playwright/留白-起手四张.png","output/playwright/留白-92张卡面一览.png","output/playwright/留白-连击动作.png","output/playwright/留白-改稿对照.png"]:
        if (out/optional).is_file():
            inventory.append(out/optional)
    pck=out/"原型测试"/"Liubai"/"Liubai.pck"
    if (out/"出牌演出验证.json").is_file():
        bridge=json.loads((out/"出牌演出验证.json").read_text(encoding="utf-8-sig"))
        need(bridge["pck_sha256"].lower()==digest(pck),"Stale .NET test")
        need([r["hits"] for r in bridge["runs"]]==[0,102],"Unexpected cue test results")
    if (out/"帧间隔.json").is_file():
        rates=json.loads((out/"帧间隔.json").read_text(encoding="utf-8-sig"))
        need(len(rates)==3 and all(r["pck_sha256"].lower()==digest(pck) for r in rates),"Stale performance record")
    if (out/"更新留白.ps1").is_file():
        local=(out/"更新留白.ps1").read_text(encoding="utf-8-sig").lower()
        for suffix in ["dll","json","pck"]:
            need(digest(pck.with_suffix("."+suffix)) in local,"Stale local updater, "+suffix)
    sums="".join(digest(file)+"  "+file.relative_to(out).as_posix()+"\n" for file in inventory)
    path=out/"SHA256SUMS.txt"
    if args.verify_only:
        need(path.read_text(encoding="utf-8")==sums,"SHA256SUMS stale")
    else:
        path.write_text(sums,encoding="utf-8",newline="\n")
    print("SHA256_OK",len(inventory),"files")

if __name__=="__main__":
    main()
