"""编译留白的离线改稿对照页。使用 Python 3.9+，无需额外依赖。

按 0.2 版分镜和本目录的 decisions.json 核验这批旧稿，再与当前卡池交叉核对。
可在任意目录运行，--check 只读核验页面及图片，--root 可指向独立测试副本。
"""
import argparse
from collections import Counter
import hashlib
import io
import json
from pathlib import Path
import re
import struct
import sys
import zlib


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PAGE = "留白-改稿对照.html"
GROUPS = ("形体", "辨识", "两项", "保留")
PORTRAITS = {"A01": True, "A02": False}
BATCH = {"形体": 22, "辨识": 7, "两项": 21, "保留": 42}
# 只允许这两处新旧名称映射，历史清单、分镜、显示名称都沿用当时的牌名。
RENAMED = {("B01", "打击·探爪"): "打击", ("B02", "防御·拢翼"): "防御"}
# 0.3.3 更换横图前，0.2 定稿一直沿用至 0.3.2。指纹取自原对照页。
ARCHIVED = {
    "C02": "04140cbfbe0298bd",
    "C15": "2827ef75a3671981",
    "U06": "7492da549f99e75a",
    "R20": "e9b9911b5e5a0f53",
    "C08": "2f39e8d0879cddaf",
    "U19": "b6364e335e5fe17b",
    "U31": "81cb5928ba7f3c2e",
    "R10": "2050b960dceaf2ed",
    "M02": "0263dac2c4a252fb",
}


def read(path):
    return path.read_text(encoding="utf-8-sig")


def png_info(path):
    """核对尺寸和 PNG 块，不生成缩略图。指纹用于识别错放、漏换的图片。"""
    with io.BytesIO(path.read_bytes()) as stream:
        if stream.read(8) != b"\x89PNG\r\n\x1a\n":
            raise ValueError(f"{path} 不是 PNG")
        size, pixels = None, False
        while True:
            header = stream.read(8)
            if len(header) < 8:
                raise ValueError(f"{path} 文件不完整")
            length, tag = struct.unpack(">I4s", header)
            if size is None and (tag != b"IHDR" or length != 13):
                raise ValueError(f"{path} 缺少尺寸")
            crc = zlib.crc32(tag)
            while length:
                block = stream.read(min(length, 65536))
                if not block:
                    raise ValueError(f"{path} 图像块不完整")
                if size is None:
                    size = struct.unpack(">II", block[:8])
                    if min(size) < 1:
                        raise ValueError(f"{path} 图片尺寸为零")
                if tag == b"IDAT":
                    pixels = True
                crc = zlib.crc32(block, crc)
                length -= len(block)
            if stream.read(4) != struct.pack(">I", crc):
                raise ValueError(f"{path} 图像块校验失败")
            if tag == b"IEND":
                if not pixels:
                    raise ValueError(f"{path} 图像内容为空")
                return (*size, hashlib.sha256(stream.getbuffer()).hexdigest()[:16])


def final_folder(root, code):
    """只认同编号定稿，跳过中间稿、手势等其他归档。小型测试副本可单独编译。"""
    saved = root / "art/review/v032" / f"{code}.png"
    return "review/v032" if saved.is_file() else "cards"


def painting(root, code, changed, *, portrait=False):
    """同一编号可有两种画幅。归档、状态、指纹均按各自的画幅计算。"""
    folder = "ancient" if portrait else final_folder(root, code)
    current = root / "art" / folder
    archive = root / "art/review/v02"
    if portrait:
        archive /= "ancient"
    label = code + (" 先古竖画" if portrait else " 横版卡面")
    old = archive / f"{code}.png"
    now = png_info(current / f"{code}.png")
    before = png_info(old) if changed else None
    if not changed and old.exists():
        raise ValueError(f"{label} 标为保留，旧稿目录却有同名文件")
    if before == now:
        raise ValueError(f"{label} 旧稿与定稿相同")
    for image in (now, before):
        if image and (image[0] >= image[1] if portrait else image[0] <= image[1]):
            raise ValueError(f"{label} 图片方向不符")
    return dict(now=now[2], old=before[2] if before else None, w=now[0], h=now[1], folder=folder)


def review_batch(root):
    """只收当时有画的编号。新卡没有旧稿，也不能算作当时的保留稿。"""
    pool = json.loads(read(root / "design/data/cards.json"))
    rows = json.loads(read(root / "design/review/decisions.json"))
    if not isinstance(rows, list) or not rows or any(not isinstance(r, dict) for r in rows):
        raise ValueError("改稿清单应逐张记录旧稿")
    ids = {card["id"] for card in pool}
    if len(ids) != len(pool):
        raise ValueError("卡池编号重复")
    archive = root / "design/art/compositions-v02.json"
    if archive.is_file() or root.resolve() == ROOT or len(pool) >= sum(BATCH.values()):
        original = json.loads(read(archive))
        ids = {card["id"] for card in original}
        if len(original) != len(ids) or len(ids) != sum(BATCH.values()) or "R26" in ids:
            raise ValueError("0.2 版分镜必须是当时的 92 张牌")
        if not PORTRAITS.keys() <= ids:
            raise ValueError("0.2 版分镜缺少先古牌 A01 或 A02")
        pool = [card for card in pool if card["id"] in ids]

        expected = [(c["id"], RENAMED.get((c["id"], c["name"]), c["name"]), c["type"]) for c in original]
        if [(c["id"], c["name"], c["type"]) for c in pool] != expected:
            raise ValueError("请核对 0.2 版分镜中的编号、牌名、牌型与原有顺序")
        pool = original
        if Counter(row.get("group") for row in rows) != BATCH:
            raise ValueError("改稿分组与 0.2 版记录不一致")
        if {p.stem for p in (root / "art/review/v02").glob("*.png")} != {r["id"] for r in rows if r["changed"]}:
            raise ValueError("旧版横画目录与改稿编号不一致")
        for code, key in ARCHIVED.items():
            old = root / "art/review/v032" / f"{code}.png"
            if not old.is_file() or hashlib.sha256(old.read_bytes()).hexdigest()[:16] != key:
                raise ValueError(f"{code} 缺少 0.2 版定稿，或归档图与当时指纹不一致")
    if len(rows) != len(pool):
        raise ValueError(f"改稿清单须逐张对应本批 {len(pool)} 张牌")
    if [r.get("id") for r in rows] != [c["id"] for c in pool]:
        raise ValueError("改稿清单与本批牌号或顺序不一致")
    return pool, rows


def collect(root):
    pool, rows = review_batch(root)
    ids = {card["id"] for card in pool}
    result = []
    for card, row in zip(pool, rows):
        code = card["id"]
        if not re.fullmatch(r"[A-Z]\d{2}", code) or not isinstance(row, dict):
            raise ValueError(f"{code} 条目无效")
        if (row.get("id"), row.get("name")) != (code, card["name"]):
            raise ValueError(f"请核对 {code} 的编号、牌名和顺序")
        changed, group, peers = row.get("changed"), row.get("group"), row.get("compare")
        if not isinstance(changed, bool) or group not in GROUPS or changed == (group == "保留"):
            raise ValueError(f"{code} 改动状态与分组不符")
        if not isinstance(peers, list) or any(not isinstance(k, str) or k not in ids for k in peers):
            raise ValueError(f"{code} 易混牌的编号无效")
        notes = [row.get(k) for k in ("problem", "solution")]
        if not all(isinstance(s, str) for s in notes) or (changed and not all(s.strip() for s in notes)):
            raise ValueError(f"{code} 请填写问题与改法")
        entry = dict(id=code, name=card["name"], type=card["type"], group=group,
                     changed=changed, problem=notes[0].strip(), solution=notes[1].strip(),
                     compare=list(dict.fromkeys(k for k in peers if k != code)),
                     **painting(root, code, changed))
        if code in PORTRAITS:
            revised = PORTRAITS[code]
            # 即便简表尚无竖画说明，仍核验两张竖画和 A01 单独的旧稿。
            tall = row.get("tall", dict(changed=revised, problem="", solution=""))
            if not isinstance(tall, dict) or tall.get("changed") is not revised:
                raise ValueError(f"{code} 先古竖画改稿状态与归档计划不符")
            if not all(isinstance(tall.get(k), str) for k in ("problem", "solution")):
                raise ValueError(f"{code} 先古竖画说明须为文字")
            entry["tall"] = dict(changed=revised, problem=tall["problem"].strip(),
                                 solution=tall["solution"].strip(),
                                 **painting(root, code, revised, portrait=True))
        elif "tall" in row:
            raise ValueError(f"{code} 不属于先古竖画清单")
        result.append(entry)
    return result


def build(root):
    cards = collect(root)
    page = read(HERE / "template.html")
    data = json.dumps(cards, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    for marker, value in (
        ("/* STYLE */", read(HERE / "review.css")),
        ("/* APP */", read(HERE / "review.js")),
        ("__REVIEW_DATA__", data),
    ):
        if page.count(marker) != 1:
            raise ValueError(f"模板标记异常 {marker}")
        page = page.replace(marker, value)
    return page, cards


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT, help="GPT-mod 工程或临时测试目录")
    parser.add_argument("--check", action="store_true", help="只读校验数据、图片和生成结果")
    args = parser.parse_args()
    root = args.root.resolve()
    out = root / PAGE
    page, cards = build(root)
    if args.check:
        if read(out) != page:
            raise ValueError("改稿对照页与清单或图片不一致，请重新生成。")
    else:
        out.write_text(page, encoding="utf-8")
    changed = sum(row["changed"] for row in cards)
    print(f"{'校验通过' if args.check else '已生成'} {out}")
    print(f"0.2 版共 {len(cards)} 张，改稿 {changed} 张，保留 {len(cards) - changed} 张。")
    portraits = [row["tall"] for row in cards if "tall" in row]
    if portraits:
        print(f"另有 {len(portraits)} 张先古竖画，改稿 {sum(p['changed'] for p in portraits)} 张。")


if __name__ == "__main__":
    try:
        main()
    except (KeyError, OSError, TypeError, ValueError) as error:
        print(f"无法生成或校验对照页。{error}", file=sys.stderr)
        sys.exit(1)
