"""Run the project's local test suites. No game loading, installation or network API is needed."""
from __future__ import annotations
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[1]
D=ROOT/"design"
P=ROOT/"prototype"
T=D/"training"
PY=[sys.executable,"-B"]
ENV={**os.environ,"DOTNET_CLI_TELEMETRY_OPTOUT":"1","DOTNET_NOLOGO":"1","PYTHONIOENCODING":"utf-8"}
LOG=[]


def sha(file):
    with file.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()


def run(title,*cmd,env=None,tail=1,pattern=None,result=None):
    print("…",title,flush=True)
    done=subprocess.run([str(c) for c in cmd],cwd=ROOT,env=env or ENV,stdout=subprocess.PIPE,
                        stderr=subprocess.PIPE,text=True,encoding="utf-8",errors="replace")
    if done.returncode!=0:
        print(done.stdout[-2500:],done.stderr[-2500:],file=sys.stderr)
        raise SystemExit(f"{title} 失败，退出码 {done.returncode}")
    lines=done.stdout.splitlines()
    if pattern:
        lines=[s for s in lines if re.search(pattern,s)]
    if result:
        note=result(done.stdout)
    else:
        rows=[line.strip() for line in lines if line.strip()]
        note="\n".join(rows[-tail:]) if rows else "通过"
    # Keep the published report portable and free of local drive paths.
    note=note.replace(str(ROOT),"GPT-mod").replace(ROOT.as_posix(),"GPT-mod")
    note=re.sub(r'(?i)[a-z]:[\\/][^\r\n]*','（本机构建路径）',note)
    print("  ",note,flush=True)
    LOG.append((title,note))


def compare_solutions(raw):
    table=json.loads(raw)
    saved=json.loads((T/"hands.json").read_text(encoding="utf-8-sig"))
    if table!=saved:
        raise ValueError("换牌习题的搜索结果已改变，请复核规则和题表。")
    lines=[item for pack in table["lines"].values() for hand in pack for option in hand for item in option]
    return f"{len(lines):,} 组条件重新搜索，{sum(map(bool,lines)):,} 条可行路线与内嵌数据逐项一致。"


def summarize_motion(raw):
    row=next(line for line in raw.splitlines() if line.startswith("MOTION_PLAY_OK "))
    metrics=json.loads(row.split(" ",1)[1])
    faults=[line.split(":",1)[-1].strip() for line in raw.splitlines() if line.startswith("Rejected injected fault:")]
    if len(faults)!=4: raise ValueError("动作故障注入未完整执行")
    page=re.search(r"^FLIPBOOK_OK (\d+) samples (\d+) keyframes [a-f0-9]{64}\s*$",raw,re.M)
    if "FLIPBOOK_OK" in raw and page is None:
        raise ValueError("翻页册的测试记录格式已变化")
    page_note=f"\n翻页册重建一致，共 {int(page[1]):,} 个整毫秒位置和 {int(page[2])} 个姿势键。" if page else ""
    def result(tag):
        return json.loads(next(line.split(" ",1)[1] for line in raw.splitlines() if line.startswith(tag+" ")))
    rig=result("RIG_OK")
    port=result("HARBOR_OK")
    marks=result("SIGNALS_OK")
    display=rig["rates"]["60"]
    return (f"银白战斗模型检查 {rig['frames']:,} 步，{rig['interruptions']} 次打断，膝部最大误差 {rig['knee_gap_px']:.6f} 像素。\n"
            f"按 60 Hz 采样，扫尾接续最多后撤 {display['first_sweep_backstep_px']:.2f}，双手最小间距 {display['min_hand_gap_px']:.2f}，"
            f"混合时影子误差 {display['blend_shadow_error_px']:.4f} 个局部坐标单位。\n"
            f"选角界面检查 {port['layouts']} 种布局、{port['taps']} 次点击及 {port['frames']:,} 步播放。\n"
            f"出牌演出覆盖 {marks['cards']} 张牌，其中 {marks['attacks']} 张攻击，含完全格挡共 {len(marks['families'])} 组命中形状。"
            f"模拟命中位置最大误差 {marks['max_target_error_px']:.6f} 像素，连续 {marks['same_time_starts']} 张同一时刻起手验证通过。\n"
            f"原始轨道和备用立绘另验。真实动作时间轴导出的 {len(metrics['clips_ms'])} 个动作，{metrics['textures']} 幅姿势，"
            f"{metrics['beats']} 个节拍，{metrics['samples']:,} 次采样。\n"
            f"脚底参考点最大误差 {metrics['max_anchor_px']:.6f} 像素，阴影最大误差 {metrics['max_shadow_px']:.6f} 像素。"
            f"可见落地边缘最大偏差 {metrics['max_ground_px']:.3f} 像素，对应 {metrics['max_ground_pose']}。\n"
            f"触发 {metrics['interruptions']} 次打断、{metrics['loop_wraps']} 次循环，注入的 {len(faults)} 种轨道错误均能检出。"+page_note)


def markdown(out,full,folder):
    text=["# 留白 · 本地验证记录","",
          f"本次通过 {len(LOG)} 项独立命令。"+("包含扩大抽样与同手换牌重算。" if full else "使用日常复核规模。"),
          "检查覆盖本项目的设计数据、离线玩法、生成文件和本地契约。本组测试独立运行，不启动游戏，未覆盖真实存读档或联机。",""]
    if folder:
        text+=["## 本次游戏侧构建","","| 文件 | SHA256 |","| --- | --- |"]
        for ext in ["dll","json","pck"]:
            f=folder/("Liubai."+ext)
            text.append(f"| {f.name} | "+chr(96)+sha(f)+chr(96)+" |")
        text+=[""]
    for title,note in LOG:
        text+=["## "+title,"","~~~text",note,"~~~",""]
    text+=["具体计数包括同一局面的不同牌序、升级形态和状态断言，不能视为实机对局数或胜率。", ""]
    out.write_text("\n".join(text),encoding="utf-8",newline="\n")


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--full",action="store_true",help="4096 stress cases and a fresh matching search")
    ap.add_argument("--output",type=Path,help="Directory containing both final zip files and 原型测试/Liubai")
    ap.add_argument("--godot",type=Path,help="Godot 4.5.1 console executable, also requires --output")
    ap.add_argument("--godot-net",type=Path,help="Also check the real C# to GDScript bridge with official Godot .NET 4.5.1")
    ap.add_argument("--report",type=Path,help="Write a Markdown summary after every check passes")
    args=ap.parse_args()
    if (args.godot or args.godot_net) and not args.output:ap.error("Engine checks require --output")
    run("牌池与规则数据",*PY,D/"check_design.py",tail=5)
    run("绘画目录及提示词",*PY,D/"art/check_art.py","--all","--pairs",pattern="绘图记录|文件指纹|数值只",tail=3)
    if args.full:
        run("新旧卡面两两比较",*PY,D/"review/compare_pairs.py","--top","5",tail=9)
    for name,script in [("旅行画册","album/build_album.py"),("卡面集","gallery/build_gallery.py"),
                        ("改稿对照","review/build_review.py"),("全池复盘","balance/build.py"),
                        ("状态与诅咒","ailments/build.py"),
                        ("战斗演练","training/build_training.py"),("试牌手册","refresh_manual.py")]:
        run(name+"与源数据一致",*PY,D/script,"--check")
    run("卡面浏览、画稿切换与小图盲测","node",D/"gallery/test_gallery.cjs",tail=2)
    run("专属状态及诅咒画册","node",D/"ailments/test_ailments.cjs",ROOT/"留白-状态与诅咒.html",tail=2)
    run("白龙形态时机与成长","node",D/"balance/test_review.cjs",ROOT/"留白-全池复盘.html",tail=2)
    run("木偶训练场的规则与随机混搭","node",T/"test_engine.cjs",
        env={**ENV,"LIU_STRESS":"4096" if args.full else "96"},tail=2)
    for title,file in [("浏览器动作与缩放","test_pose.cjs"),("持续效果与叠层","test_effects.cjs"),
                       ("试航节点和路径","test_voyage.cjs"),("试航的页面交互","test_voyage_ui.cjs"),
                       ("形态与终端组合","test_terminals.cjs"),("试牌手册四题","test_lesson.cjs"),
                       ("46 个回看画面","test_replay.cjs"),("逐步重打换牌习题","test_picks.cjs"),
                       ("重复出牌和停止条件","loop_check.cjs")]:
        run(title,"node",T/file)
    run("固定手牌跨回合走法","node",T/"mix_check.cjs","--cross")
    run("未知第二手的收笔选择","node",T/"second_turn.cjs","--check",tail=2)
    if args.full:
        run("同手换牌重新搜索","node",T/"mix_check.cjs","--hands",result=compare_solutions)
    run("模型与双语生成文件",*PY,P/"generate.py","--check")
    for name,title in [("Checks","战斗"),("LetterChecks","信件")]:
        run("C# "+title+"契约","dotnet","run","--project",P/name/(name+".csproj"),"--configuration","Release")
        run("C# 与 JS "+title+"对照","node",P/name/"compare.cjs")
    run("C# 专属贴图与外观兼容","dotnet","run","--project",P/"PortraitChecks/PortraitChecks.csproj","--configuration","Release")
    run("C# 出牌与命中回调","dotnet","run","--project",P/"CueChecks/CueChecks.csproj","--configuration","Release")
    run("C# 与 JS 跨回合对照","node",P/"Checks/compare_lines.cjs")
    folder=None
    if args.output:
        out=args.output.resolve()
        folder=out/"原型测试"/"Liubai"
        run("开发样包程序集元数据","pwsh","-NoProfile","-File",P/"check_build.ps1","-BuildPath",folder,tail=2)
        if args.godot:
            godot=args.godot.resolve()
            run("独立 Godot 验包",*PY,P/"Pack/pack.py","--output",folder,"--godot",godot,"--verify-only",
                pattern="GAME_ONLY|LIUBAI_VERIFY_OK|SHA256",tail=3)
            book=out/"留白-动作翻页册.html"
            extra=["--verify-flipbook",book] if book.is_file() else []
            run("独立 Godot 播放与故障注入",*PY,P/"MotionChecks/check.py","--godot",godot,
                "--pck",folder/"Liubai.pck","--negative-controls",*extra,result=summarize_motion)
        if args.godot_net:
            knot_player=args.godot_net.resolve().with_name(args.godot_net.name.replace("_console.exe",".exe"))
            if not knot_player.is_file():knot_player=args.godot_net.resolve()
            for renderer in ("gl_compatibility","forward_plus"):
                run("收笔提示 · "+renderer,*PY,P/"Visuals/KnotChecks/check.py","--godot",knot_player,
                    "--renderer",renderer,pattern="KNOT_OK")
                run("状态与诅咒换画 · "+renderer,*PY,P/"PortraitChecks/Render/check.py","--godot",knot_player,
                    "--pck",folder/"Liubai.pck","--renderer",renderer,pattern="PORTRAIT_OK")
            run("独立 Godot .NET 传递牌号、动作与受击者坐标",*PY,P/"MotionChecks/bridge.py",
                "--godot",args.godot_net.resolve(),"--pck",folder/"Liubai.pck",pattern="BRIDGE_OK",tail=2)
        run("解包复核及逐文件摘要",*PY,D/"release.py","--output",out,"--verify-only",tail=4)
        if (out/"留白-可编辑工程.zip").is_file():
            run("可编辑工程和旧稿引用",*PY,D/"source_archive.py","--output",out,"--verify-only",tail=2)
    if args.report:
        if args.report.suffix.lower()!=".md":ap.error("Report extension must be .md")
        markdown(args.report,args.full,folder)
    print("PASS",len(LOG))

if __name__=="__main__":
    main()
