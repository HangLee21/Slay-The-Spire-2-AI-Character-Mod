"""只比较 0.2 版已有的横画。新增的卡面随 check_art.py 做全池检查。"""
from pathlib import Path
from itertools import combinations
import argparse
import json
import sys
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / "art"))
from build_review import final_folder, review_batch
from check_art import sample


def scores(a, b):
    base = float(np.mean(a[0] * b[0]))
    ca, ha = a[2:]
    cb, hb = b[2:]
    luminance = float(np.sum(ca * cb))
    gradient = float(np.sum(ha * hb))
    flipped_l = float(np.sum(ca * cb[:, ::-1]))
    flipped_g = float(np.sum(ha * hb[:, ::-1, :][:, :, [0, 7, 6, 5, 4, 3, 2, 1]]))
    direct = (luminance + gradient) / 2
    flipped = (flipped_l + flipped_g) / 2
    return base, max(direct, flipped), flipped > direct


def collect(before, after):
    assert list(before) == list(after)
    result = {}
    for a, b in combinations(before, 2):
        first = scores(before[a], before[b])
        second = scores(after[a], after[b])
        result[f"{a}/{b}"] = {
            key: {"light": val[0], "shape": val[1], "mirror": val[2]}
            for key, val in (("old", first), ("new", second))
        }
    return result


def inspect():
    pool, rows = review_batch(ROOT)
    assert len(pool) == len(rows) == 92
    after, before = {}, {}
    for row in rows:
        key = row["id"]
        saved = ROOT / "art/review/v02" / f"{key}.png"
        assert saved.is_file() == row["changed"], key
        after[key] = sample(ROOT / "art" / final_folder(ROOT, key) / f"{key}.png")
        before[key] = sample(saved) if row["changed"] else after[key]
    result = collect(before, after)
    assert len(result) == 4186
    return result


def main():
    if not __debug__:
        sys.exit("请勿禁用检查。")
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--all", action="store_true", help="Emit all measurements in JSON")
    ap.add_argument("--top", type=int, default=8, help="Count per list")
    args = ap.parse_args()
    results = inspect()
    if args.all:
        print(json.dumps(results, ensure_ascii=False, indent=2))
        return
    cards = {r["id"]: r["name"] for r in json.loads((HERE / "decisions.json").read_text(encoding="utf-8-sig"))}
    print("0.2 版改稿对照，共 92 张横画。")
    for edition, title in (("old", "旧稿"), ("new", "定稿")):
        for field, label in (("light", "明暗"), ("shape", "明暗和笔画朝向，取原向与镜像中较高者")):
            print(title, label)
            ranked = sorted(results, key=lambda p: -results[p][edition][field])
            for pair in ranked[:args.top]:
                a, b = pair.split("/")
                def value(side):
                    s = results[pair][side]
                    return f"{s[field]:.3f}" + ("（镜）" if field == "shape" and s["mirror"] else "")
                print(a + cards[a], b + cards[b], value("old"), "→", value("new"))
    for field,label in (("light","明暗"),("shape","综合")):
        before,after=(sum(pair[v][field]>=.5 for pair in results.values()) for v in ("old","new"))
        print(f"{label}指标达到 0.5 的图对（示例分界，使用未取整值） {before} → {after}")
    print(f"共 {len(results):,} 对，每对均按两种方法核对新旧两版。结果用于选择并排复看的画，不能代替玩家辨认。")


if __name__ == "__main__":
    main()
