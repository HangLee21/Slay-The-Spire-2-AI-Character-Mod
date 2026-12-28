"""The Nightingale Form art revision, isolated from the published 0.3.4 pack."""
from card_review import ROOT, digest, load
from art_audit import dimensions
from proof_round3 import build_review

ART = ROOT / "art/review/proof-06"
MANIFEST = ROOT / "晚音-第六轮卡表.json"
PAGE = ROOT / "晚音-第六轮复审.html"
EDITS = {
    "R26": ("85", "R26", "参考《白龙形态》的完整化形。笼子锁着，脚镣仍在，手稿却可以飞出去。",
            "脚镣轻轻响了一声。她把最后一页手稿折成鸟，送出了笼子。"),
}


def dataset():
    project = load("晚音-第五轮卡表.json")
    audit = []
    for c in project["cards"]:
        for field in ("old", "oldAlt", "feedback", "primaryTitle", "alternateTitle"):
            c.pop(field, None)
        cid = c["id"]
        c["retained"] = cid not in EDITS
        if c["retained"]:
            continue
        no, key, feedback, caption = EDITS[cid]
        assert c["no"] == no and c["file"] == "art/review/proof-05/R26b.png"
        path = ART / (key + ".png")
        prompt = load(path.with_suffix(".json"))
        assert ROOT / prompt["file"] == path and prompt["prompt"]
        w, h = dimensions(path)
        assert h >= 1000 and abs(w/h-25/19) < .005
        sha = digest(path)
        assert sha != digest(ROOT / c["file"])
        tags = c["tags"].removesuffix(" " + c["alt"])
        c.update(old=c["file"], oldAlt=c["alt"], file=path.relative_to(ROOT).as_posix(),
                 alt=caption, feedback=feedback, primaryTitle="纸上有翼", alternateTitle="笼门初开",
                 tags=tags + " " + caption)
        audit.append([no, cid, c["name"], c["file"], c["old"], f"{w}×{h}", "匹配", sha])
    assert len(project["cards"]) == 94 and [row[1] for row in audit] == list(EDITS)
    project.update(round="第六轮复审", roundId="proof-06", focus=list(EDITS),
                   intro="本轮只看《夜莺形态》。切到「原画」可对比第五稿，其余 93 张沿用。",
                   frameNote="卡框为离线示意。点画面可看完整构图。")
    return project, audit


if __name__ == "__main__":
    build_review(*dataset(), ART, MANIFEST, PAGE)
