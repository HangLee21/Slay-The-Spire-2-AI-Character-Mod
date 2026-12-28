"""Build the Wanyin offline proof using the same CardReview as OriginCharacter."""
import colorsys
import hashlib
import re
import json
from pathlib import Path
import runpy
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
BUILDER = ROOT.parent / "CardReview/build.cjs"
TABLE = ROOT / "晚音-实卡卡表.json"
PAGE = ROOT / "晚音-实卡审阅.html"


def load(path):
    return json.loads((ROOT / path).read_text("utf-8-sig"))


def digest(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def manifest():
    # Keep the first review reproducible even after later rounds ship.
    textures, _ = runpy.run_path(str(ROOT / "prototype/Pack/pack.py"))["collect"](first_proof=True)
    sources = {Path(uri).stem: Path(t["src"]).relative_to(ROOT).as_posix()
               for uri, t in textures.items() if "/art/cards/" in uri}
    album = {a["id"]: a for a in load("art/album.json")}
    design = load("design/卡牌设计稿.json")
    zh = load("prototype/Localization/zhs/cards.json")
    en = load("prototype/Localization/eng/cards.json")
    # The duet token lives in Duet.cs, outside the regular design sheet.
    album["D01"] = {"file": "cards/D01.png", "caption": "晚音留给留白的专属请柬。"}
    design.append(dict(id="D01", type="技能", cost=0, rarity="衍生", pool="联机",
                       route="留白 双人彩蛋 专属", effects=[["allyBlock", 9], ["allyNextBlock", 4]],
                       template="保留。" + zh["CLAUDELADY-D01.description"].replace(
                           "{Time1:diff()}", "{0}").replace("{Time2:diff()}", "{1}") + "消耗。"))
    if set(sources) != set(album) or set(sources) != {c["id"] for c in design}:
        raise ValueError("请先核对打包清单、画册与设计稿的卡牌 ID。")
    cards = []
    for no, c in enumerate(design, 1):
        cid = c["id"]
        a = album[cid]
        if sources[cid] != "art/" + a["file"]:
            raise ValueError(f"{cid} 画册与打包选图不一致")
        title = f"CLAUDELADY-{cid}.title"
        frame = "ancient" if c["pool"] == "先古" else {
            "技能": "skill", "攻击": "attack", "能力": "power"}[c["type"]]
        effect = c["template"].format(*(e[1] for e in c["effects"])).replace(" ", "")
        desc = effect.replace("。", "。\n").strip()
        card = dict(no=f"{no:02}", id=cid, name=zh[title], en=en[title], type=c["type"],
                    cost=c["cost"], rarity=c["rarity"], frame=frame, description=desc,
                    file=sources[cid], alt=a["caption"],
                    tags=" ".join([c["pool"], c["rarity"], c["route"], effect]))
        if old := a.get("alternative"):
            card.update(old="art/" + old["file"], oldAlt=old["caption"],
                        primaryTitle=a["label"], alternateTitle=old["label"])
        cards.append(card)
    return dict(id="claude-lady.wanyin", title="晚音", round="实卡审阅", roundId="1",
                view="card", ratio=[25, 19],
                intro="点「同屏」看整套，点「原画」再选「改稿」对照三组新旧画。搜索「联机」可看队友牌和专属请柬。",
                frameNote="卡框为自绘示意，牌面显示未升级效果。原画视图保留完整构图。",
                cards=cards)


def wanyin_palette(source, target):
    """Only tint the review guides and background, never the embedded paintings."""
    def copper(match):
        r, g, b = bytes.fromhex(match[1].decode())
        if g <= max(r, b) or match[1] == b"9ed9ac":
            return match[0]
        _, light, sat = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        # Warm copper faces, amber highlights and dark ink behind the cards.
        if frame:
            hue = 12 + 22 * light
            sat = min(1, sat * 1.55)
            light = min(1, light * 1.08)
        else:
            hue, sat = 14, sat * .60
        rgb = colorsys.hls_to_rgb(hue / 360, light, sat)
        return b"#" + bytes(round(v * 255) for v in rgb).hex().encode()

    frame = False
    with source.open("rb") as src, target.open("wb") as dst:
        for line in src:
            if line.startswith(b"<body>"):
                frame = True
            dst.write(re.sub(rb"#([a-f0-9]{6})(?=(?:[a-f0-9]{2})?\b)", copper, line))
            if b"</noscript>" in line:
                shutil.copyfileobj(src, dst)
                return
        raise ValueError("请核对 CardReview 模板中的图片分隔位置")


def main():
    data = manifest()
    prints = ROOT / "web/prints"
    index = load(prints / "index.json")
    with tempfile.TemporaryDirectory(dir=ROOT, prefix=".proof-") as work:
        folder = Path(work)
        # CardReview validates dimensions. Only reuse prints tied to these exact PNGs.
        for c in data["cards"]:
            for key, suffix in [("file", ""), ("old", "-old")]:
                if key not in c:
                    continue
                name = c["id"] + suffix
                if name not in index:
                    continue  # e.g. the later invitation, embedded directly as PNG
                preview = prints / (name + ".webp")
                sha = digest(ROOT / c[key])
                if (sha != index[name]["source"].lower() or
                        digest(preview) != index[name]["encoded"].lower()):
                    raise ValueError(f"请更新 web/prints 中的 {name} 预览图")
                shutil.copyfile(preview, folder / (sha + ".webp"))
        TABLE.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", "utf-8")
        subprocess.run(["node", BUILDER, TABLE, folder / PAGE.name, "--cache", folder],
                       cwd=ROOT, check=True)
        result = folder / 'proof.html'
        wanyin_palette(folder / PAGE.name, result)
        result.replace(PAGE)


if __name__ == "__main__":
    main()
