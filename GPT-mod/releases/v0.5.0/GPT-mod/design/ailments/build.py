"""生成「留白-状态与诅咒.html」，使用根目录下 art/ailments 的原画。

默认要求全套原画。--check 只重建比对，--dry-run 只做校验。
未画齐时可显式加 --allow-missing 预览，缺画仅保留说明。
"""
import argparse
from collections import Counter
from html import escape
import json
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
TARGET = ROOT / "留白-状态与诅咒.html"
sys.path.insert(0, str(HERE.parent))
from gallery.build_gallery import read_png  # 与卡面集共用 PNG 校验和指纹算法。


def read(filename):
    return (HERE / filename).read_text(encoding="utf-8-sig")


def stems(card):
    return ["Wither1", "Wither2", "Wither3"] if card["class"] == "Wither" else [card["class"]]


def read_cards():
    cards = json.loads(read("cards.json"))
    fields = ("id", "class", "pool", "name", "note", "source", "effect")
    if not isinstance(cards, list) or len(cards) != 36:
        raise ValueError("应有 36 种牌")
    for card in cards:
        if not all(isinstance(card.get(k), str) and card[k].strip() for k in fields):
            raise ValueError(f"条目字段缺失 {card}")
        key = card["class"]
        if not re.fullmatch("[A-Z][A-Za-z]+", key) or re.sub(r"(?<!^)(?=[A-Z])", "_", key).upper() != card["id"]:
            raise ValueError(f"类名与编号不符 {key}")
    if any(len({card[k] for card in cards}) != 36 for k in ("id", "name", "class")):
        raise ValueError("牌名、类名或编号重复")
    if Counter(c["pool"] for c in cards) != {"status": 13, "token": 5, "curse": 18}:
        raise ValueError("应有 13 种战斗状态、5 种状态选项和 18 种诅咒")
    if {c["id"] for c in cards if c["pool"] == "token"} != {
        "AMNESIA", "DISINTEGRATION", "MIND_ROT", "SLOTH", "WASTE_AWAY"
    }:
        raise ValueError("战斗选项名单发生变化")
    if not any(c["id"] == "WITHER" and c["pool"] == "status" for c in cards):
        raise ValueError("缺少凋萎三联画")
    return cards


def inventory(cards, root, allow_missing):
    folder = root / "art" / "ailments"
    paths = {file.name: file for file in folder.glob("*.png")}
    signatures = {}
    missing = []
    for card in cards:
        card["paintings"] = []
        for stem in stems(card):
            frame = {"stem": stem}
            card["paintings"].append(frame)
            filename = stem + ".png"
            file = paths.get(filename)
            if file is None:
                missing.append(filename)
                continue
            try:
                meta = read_png(file)
            except ValueError as error:
                raise ValueError(f"{filename} {error}") from error
            ratio = meta["w"] / meta["h"]
            if min(abs(ratio - 25 / 19), abs(ratio - 1.405)) > .025:
                raise ValueError(f"{filename} 的长宽比 {ratio:.3f} 与画册不符")
            other = signatures.setdefault(meta["key"], filename)
            if other != filename:
                raise ValueError(f"{filename} 与 {other} 的图像内容重复")
            frame.update(meta, src="art/ailments/" + filename)
    if missing and not allow_missing:
        raise ValueError(f"还缺 {len(missing)} 幅原画。{'、'.join(missing)}")
    return missing


def tile(card, frame, stage=0):
    name, note = escape(card["name"]), escape(card["note"])
    label = f"{name} · 第{'一二三'[stage-1]}阶" if stage else name
    if "src" in frame:
        image = (f'<img src="{frame["src"]}" width="{frame["w"]}" height="{frame["h"]}"'
                 f' loading="{"eager" if stage else "lazy"}" decoding="async" alt="">')
    else:
        image = '<span class="missing">画稿待补</span>'
    if stage:
        caption = f'<span class="stage">第{"一二三"[stage-1]}阶</span>'
    else:
        caption = f'<span class="caption"><b>{name}</b><small>{note}</small></span>'
    return (f'<button class="tile" data-open="{frame["stem"]}" aria-label="查看{label}"'
            f' aria-haspopup="dialog"><span class="panel">{image}</span>{caption}</button>')


def build(root=ROOT, allow_missing=False):
    cards = read_cards()
    missing = inventory(cards, root, allow_missing)
    feature = next(c for c in cards if c["id"] == "WITHER")
    payload = json.dumps(cards, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    slots = {
        "/* STYLE */": read("album.css"),
        "/* SCRIPT */": read("album.js"),
        "__DATA__": payload,
        "__EFFECT__": escape(feature["effect"]),
        "__SOURCE__": escape(feature["source"]),
        "__TRIPTYCH__": "\n".join(tile(feature, img, i) for i, img in enumerate(feature["paintings"], 1)),
        "__DRAFT__": f'<p class="draft">预览中，尚有 {len(missing)} 幅画待补。</p>' if missing else "",
    }
    for pool in ("status", "token", "curse"):
        slots[f"__{pool.upper()}__"] = "\n".join(
            tile(c, c["paintings"][0]) for c in cards if c["pool"] == pool and c is not feature
        )
    page = read("page.html")
    for marker, value in slots.items():
        if page.count(marker) != 1:
            raise ValueError(f"模板中缺少或重复 {marker}")
        page = page.replace(marker, value)
    return page, missing


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="比对页面、数据及原画指纹")
    mode.add_argument("--dry-run", action="store_true", help="仅校验，禁止写入")
    parser.add_argument("--allow-missing", action="store_true", help="允许用文字占位尚未完成的原画")
    parser.add_argument("--output", type=Path, default=TARGET, help="指定输出 HTML 文件")
    options = parser.parse_args()
    try:
        page, missing = build(allow_missing=options.allow_missing)
        result = options.output
        if result.suffix.lower() != ".html":
            raise ValueError("输出应为 .html 文件")
        if options.check:
            if not result.is_file() or result.read_text(encoding="utf-8-sig") != page:
                raise ValueError("画册与当前数据或原画不一致，请重新生成")
        elif not options.dry_run:
            with result.open("w", encoding="utf-8", newline="\n") as out:
                out.write(page)
            print(f"已写入 {result}")
        print(f"状态 18 种（含 5 种战斗选项），诅咒 18 种，原画 {38-len(missing)}/38 幅。")
        return 0
    except (OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
