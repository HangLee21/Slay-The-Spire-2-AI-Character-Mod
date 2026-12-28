"""将留白的卡牌设计和画稿索引编成可直接打开的单页图鉴。

在工程任意目录运行本脚本即可刷新。--check 只核对输出与资源。
仅依赖 Python 3.9 以上的标准库，图片始终引用原始 PNG。
"""
import argparse
import binascii
import hashlib
import json
from pathlib import Path
import re
import struct
import sys

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parents[1]
TARGET = "留白-卡面集.html"
ID = re.compile(r"[A-Z][A-Z0-9_]{1,29}")
PNG = b"\x89PNG\r\n\x1a\n"


def read_png(path):
    """读取文件头、宽高和指纹，核验 PNG 块完整性，不转码、不缩放。"""
    digest = hashlib.sha256()
    with path.open("rb") as f:
        if f.read(8) != PNG:
            raise ValueError("文件头不符合 PNG")
        digest.update(PNG)
        size = None
        pixels = False
        while True:
            h = f.read(8)
            if len(h) != 8:
                raise ValueError("缺少完整的 PNG 块")
            digest.update(h)
            n, tag = struct.unpack(">I4s", h)
            if tag == b"IHDR" and (size or n != 13):
                raise ValueError("图片尺寸段异常")
            if not size and tag != b"IHDR":
                raise ValueError("找不到图片尺寸")
            if tag == b"IEND" and (not pixels or n != 0):
                raise ValueError("未找到画面数据")
            if tag == b"IDAT" and n:
                pixels = True
            crc = binascii.crc32(tag)
            while n > 0:
                buf = f.read(min(n, 65536))
                if not buf:
                    raise ValueError("图片内容不完整")
                if tag == b"IHDR":
                    if len(buf) < 8:
                        raise ValueError("图片尺寸段未写完")
                    size = struct.unpack(">II", buf[:8])
                    if min(size) < 1:
                        raise ValueError("宽高应为正数")
                digest.update(buf)
                crc = binascii.crc32(buf, crc)
                n -= len(buf)
            stored = f.read(4)
            if stored != struct.pack(">I", crc):
                raise ValueError("PNG 块校验未通过")
            digest.update(stored)
            if tag == b"IEND":
                return {"w": size[0], "h": size[1], "key": digest.hexdigest()[:12]}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def load_cards(root):
    cards = read_json(root / "design" / "data" / "cards.json")
    if not isinstance(cards, list) or not cards:
        raise ValueError("未找到卡牌数据")
    keys = ("id", "name", "type", "pool", "rarity", "text", "plus", "cost", "costPlus",
            "roles", "line", "pass", "partner")
    result = {}
    for row in cards:
        key = row.get("id", "")
        if not ID.fullmatch(key) or key in result:
            raise ValueError(f"异常或重复编号 {key}")
        result[key] = {k: row[k] for k in keys}
    for key, card in result.items():
        if card["partner"] not in result:
            raise ValueError(f"{key} 缺少对应的搭档")
    return result


def build(root):
    cards = load_cards(root)
    plans_path = root / "design" / "art" / "compositions.json"
    plans = read_json(plans_path) if plans_path.is_file() else []
    issues, warnings = [], []
    if isinstance(plans, dict):
        plans = plans.get("cards", [])
    for plan in plans:
        key = plan.get("id")
        if key not in cards:
            warnings.append(f"未匹配的分镜 {key}")
            continue
        links = plan.get("confusedWith", [])
        if isinstance(links, str):
            links = [links]
        cards[key]["peers"] = list(dict.fromkeys(k for k in links if k in cards and k != key))
        cards[key]["plan"] = {k: plan[k] for k in ("focus", "silhouette", "avoid", "group", "region", "environment")
                               if isinstance(plan.get(k), str) and plan[k]}
    # 能力和先古可以同时属于一张牌。仅主画决定图鉴数量、盲测题库和导出的指纹。
    signatures = {}
    for folder, slot, eligible in (
        ("cards", "art", cards.keys()),
        ("ancient", "portrait", {k for k, c in cards.items() if c["pool"] == "先古"}),
        ("powers", "badge", {k for k, c in cards.items() if c["type"] == "能力"}),
    ):
        directory = root / "art" / folder
        for key in sorted(eligible):
            path = directory / f"{key}.png"
            if slot != "art":
                cards[key][slot] = None  # 预留未绘的补充图，离线浏览时不请求缺失文件。
            if not path.is_file():
                continue
            name = f"{folder}/{path.name}"
            try:
                info = read_png(path)
            except (OSError, ValueError) as error:
                issues.append(f"{name} 读取失败，已按无图处理。{error}")
                continue
            if slot == "art" and abs(info["w"] / info["h"] * .76 - 1) > .015:
                warnings.append(f"{key} 长宽比偏离 25∶19，将保留全图和空边")
            if slot == "portrait" and info["w"] >= info["h"]:
                warnings.append(f"{name} 不是竖画，请检查原图")
            previous = signatures.setdefault(info["key"], name)
            if previous != name:
                warnings.append(f"{previous} 与 {name} 的 PNG 内容完全一致")
            cards[key][slot] = info
        unknown = [p.name for p in directory.glob("*.png") if p.stem not in eligible]
        if unknown:
            warnings.append(f"跳过 {folder} 中未匹配的文件 {'、'.join(sorted(unknown))}")
    payload = {
        "manual": (root / "留白-试牌手册.html").is_file(),
        "cards": list(cards.values())
    }
    encoded = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    html = (HERE / "template.html").read_text(encoding="utf-8-sig")
    for marker, source in (
        ("/* STYLES */", (HERE / "gallery.css").read_text(encoding="utf-8-sig")),
        ("/* PROGRAM */", (HERE / "gallery.js").read_text(encoding="utf-8-sig")),
        ("__GALLERY_DATA__", encoded),
    ):
        if html.count(marker) != 1:
            raise ValueError(f"模板位置异常 {marker}")
        html = html.replace(marker, source)
    return html, len(cards), sum("art" in c for c in cards.values()), issues, warnings


def main(args=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="只核对，不改写页面")
    parser.add_argument("--root", type=Path, default=PROJECT, help="项目 GPT-mod 目录")
    opts = parser.parse_args(args)
    root = opts.root.resolve()
    output = root / TARGET
    html, total, painted, issues, warnings = build(root)
    for message in warnings + issues:
        print(message, file=sys.stderr)
    print(f"卡牌 {total} 种，已绘 {painted} 种，待绘 {total-painted} 种。")
    if opts.check:
        if not output.is_file() or output.read_text(encoding="utf-8-sig") != html:
            print("卡面集需要刷新。请不带 --check 运行一次本脚本。", file=sys.stderr)
            return 1
        print("卡面集和当前数据、图片指纹一致。")
    else:
        with output.open("w", encoding="utf-8", newline="\n") as f:
            f.write(html)
        print(f"已写入 {output}")
    return int(bool(issues))


if __name__ == "__main__":
    sys.exit(main())
