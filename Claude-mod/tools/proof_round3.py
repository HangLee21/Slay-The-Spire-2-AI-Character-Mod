"""Build the independent third review. Input is the 94-card second proof, not the live mod."""
import csv
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

from card_review import ROOT, BUILDER, load, digest, wanyin_palette
from art_audit import NOTES, dimensions

ART = ROOT / "art/review/proof-03"
MANIFEST = ROOT / "晚音-第三轮卡表.json"
PAGE = ROOT / "晚音-第三轮复审.html"
PICKS = {"R03": "R03b", "U34": "U34b"}
CAPTIONS = {
    "C01": "她深深欠身，按在胸口的手没动。瘪了两道的礼帽还在打转。",
    "C09": "旧壶刚被提走，新茶已经到了眼前。",
    "C18": "指腹贴着白袖口，抚开最后一道褶子。",
    "C20": "两人同时往一边让。晚音抬眼，正撞见留白在笑。",
    "U01": "她背着手俯下身。蓝椅子的四条腿都陷进了地砖。",
    "U05": "鹤喙剪咬住了烛芯，墙上还坐着一只小狗的影子。",
    "U11": "一手提起裙摆，另一手轻轻舒展，碎瓷跟着晚音转了半圈。",
    "U13": "灯光追到耳尖就停了。长廊的冷光落在她的睫毛上。",
    "U22": "她一手压住被风掀起的裙摆，一手替你按住披肩。",
    "U24": "两人背靠背错开，箭贴着留白的龙翼掠过。",
    "U30": "晚音凑近留白的耳尖，把后半句轻轻说完。",
    "U34": "信纸沿旧折痕支起，一面沾着夕光，另一面只留了一朵橙花。",
    "R02": "晚音闭着眼，耳朵贴紧钟壳，等那多出来的一响。",
    "R03": "她摊开手，一颗星悬在掌心，挽留的话还没说出口。",
    "R07": "她把折椅扛上肩，往风雪里的断阶又迈了一步。",
    "R08": "天刚透亮，发条鸟已经站在钟舌上唱起来了。",
    "R09": "座签一直排到长桌另一端。坐在那里的人，刚刚说了声晚安。",
    "R16": "叩门的手还没落下，她已经悄悄拧开了门把。",
    "R24": "红幕已经垂下，两只手才轻轻合拢。台沿还留着一朵白花。",
    "M02": "留白的银白尾巴轻轻一卷，托起两张都没署名的座签。",
    "M03": "晚音小声说了句谢谢，留白替她喊得整条街都听见了。",
    "M05": "桌布底下，留白悄悄摊开手，等那颗糖落下来。",
    "D01": "晚音把请柬悄悄推向留白。指尖还按着信角，眼神已经偷跑过去了。",
}


def dataset():
    project = load("晚音-第二轮卡表.json")
    with NOTES.open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    focus, audit = [], []
    assert len(project["cards"]) == len(rows) == 94
    for c, row in zip(project["cards"], rows, strict=True):
        assert (row["序号"], row["卡名"]) == (c["no"], c["name"])
        for k in ("old", "oldAlt", "primaryTitle", "alternateTitle", "feedback"):
            c.pop(k, None)
        if row["分级"] not in ("先", "润"):
            continue
        cid = c["id"]
        key = PICKS.get(cid, cid)
        new = ART / (key + ".png")
        prompt = load(new.with_suffix(".json"))
        assert (ROOT / prompt["file"]).resolve() == new.resolve() and prompt["prompt"]
        assert digest(new) != digest(ROOT / c["file"])
        w, h = dimensions(new)
        assert w > h >= 1000
        feedback = row["观察和建议"]
        if cid == "D01":
            feedback = "原稿细节过多，主体不突出。参考留白《趁天还没亮》，只留晚音的眼神和推信的动作。"
        c.update(old=c["file"], oldAlt=c["alt"], file=new.relative_to(ROOT).as_posix(),
                 alt=CAPTIONS[cid], feedback=feedback, primaryTitle="第三稿", alternateTitle="上轮稿")
        c["tags"] += " " + row["部位"] + " " + CAPTIONS[cid]
        focus.append(cid)
        audit.append([c["no"], cid, c["name"], c["file"], c["old"], f"{w}×{h}",
                      "偏宽" if abs(w/h-25/19) >= .005 else "匹配", digest(new)])
    assert len(focus) == 23 and set(focus) == CAPTIONS.keys()
    project.update(round="第三轮复审", roundId="proof-03", focus=focus,
                   intro="本轮 23 张。搜索「只许你来」看专属卡，切到「原画」可并排对比。其余 71 张沿用上轮画稿。",
                   frameNote="卡框为离线示意，横幅居中铺满。宽图在两侧略有裁切。")
    return project, audit


def build_review(project, audit, art, manifest, page):
    cached = ROOT / "web/prints"
    index = load(cached / "index.json")
    ff = shutil.which("ffmpeg")
    if not ff:
        import imageio_ffmpeg
        ff = imageio_ffmpeg.get_ffmpeg_exe()
    with tempfile.TemporaryDirectory(dir=ROOT, prefix=".review-") as temp:
        folder = Path(temp)
        for c in project["cards"]:
            code = c["id"]
            for field in ("file", "old"):
                if field not in c:
                    continue
                source = ROOT / c[field]
                sha = digest(source)
                preview = folder / (sha + ".webp")
                if code in index and sha == index[code]["source"].lower():
                    webp = cached / (code + ".webp")
                    assert digest(webp) == index[code]["encoded"].lower()
                    shutil.copyfile(webp, preview)
                else:
                    # Same-size encoding for CardReview only. The project sources remain untouched.
                    subprocess.run([ff, "-nostdin", "-loglevel", "error", "-threads", "1",
                                    "-i", source, "-frames:v", "1", "-c:v", "libwebp",
                                    "-threads", "1", "-quality", "91", "-compression_level", "5",
                                    preview], check=True)
        manifest.write_text(json.dumps(project, ensure_ascii=False, indent=2) + "\n", "utf-8")
        with (art / "选稿.tsv").open("w", encoding="utf-8-sig", newline="") as stream:
            writer = csv.writer(stream, delimiter="\t")
            writer.writerow("编号 ID 牌名 本轮 上轮 像素 画幅 SHA256".split())
            writer.writerows(audit)
        subprocess.run([os.getenv("NODE_EXE", "node"), BUILDER, manifest, folder / "base.html", "--cache", folder],
                       cwd=ROOT, check=True)
        wanyin_palette(folder / "base.html", folder / "copper.html")
        with (folder / "copper.html").open("rb") as src, (folder / page.name).open("wb") as out:
            for line in src:
                if b"</style>" in line and b"<noscript>" not in line:
                    line = line.replace(b"</style>", b".framed .mockCard img{object-fit:cover}</style>")
                if not line.startswith(b'<script id="img-'):
                    line = line.replace("新绘".encode(), "未改".encode())
                out.write(line)
        (folder / page.name).replace(page)
    print(page.name, page.stat().st_size)


def build():
    build_review(*dataset(), ART, MANIFEST, PAGE)


if __name__ == "__main__":
    build()
