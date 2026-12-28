"""Only the two cards flagged after round 3 are open for review."""
from card_review import ROOT, digest, load
from art_audit import dimensions
from proof_round3 import build_review

ART = ROOT / "art/review/proof-04"
MANIFEST = ROOT / "晚音-第四轮卡表.json"
PAGE = ROOT / "晚音-第四轮复审.html"
EDITS = {
    "R24": ("83", "R24b", "这张感觉不太好，可能需要整个重新设计。",
            "人都散了，留白还坐在台下，笑着为晚音鼓掌。"),
    "M05": ("92", "M05", "留白的手明显不符合人体结构，手指太长。",
            "桌布下，晚音捏着橙糖的一角，留白已经悄悄拢起了手心。"),
}


def dataset():
    project = load("晚音-第三轮卡表.json")
    audit = []
    for c in project["cards"]:
        for field in ("old", "oldAlt", "feedback", "primaryTitle", "alternateTitle"):
            c.pop(field, None)
        cid = c["id"]
        c["retained"] = cid not in EDITS
        if c["retained"]:
            continue
        no, key, feedback, caption = EDITS[cid]
        assert c["no"] == no and c["file"] == "art/review/proof-03/" + cid + ".png"
        path = ART / (key + ".png")
        prompt = load(path.with_suffix(".json"))
        assert ROOT / prompt["file"] == path and prompt["prompt"]
        w, h = dimensions(path)
        assert h >= 1000 and abs(w/h-25/19) < .005
        sha = digest(path)
        assert sha != digest(ROOT / c["file"])
        tags = c["tags"].removesuffix(" 手部 " + c["alt"])
        c.update(old=c["file"], oldAlt=c["alt"], file=path.relative_to(ROOT).as_posix(),
                 alt=caption, feedback=feedback, primaryTitle="第四稿", alternateTitle="第三稿",
                 tags=tags + " " + caption)
        audit.append([no, cid, c["name"], c["file"], c["old"], f"{w}×{h}", "匹配", sha])
    assert len(project["cards"]) == 94 and [row[1] for row in audit] == list(EDITS)
    project.update(round="第四轮复审", roundId="proof-04", focus=list(EDITS),
                   intro="本轮只看《掌声迟了半拍》和《别跟她说》。切到「原画」可对比第三稿。其余 92 张沿用。",
                   frameNote="卡框为离线示意。点画面可看完整构图。")
    return project, audit


if __name__ == "__main__":
    build_review(*dataset(), ART, MANIFEST, PAGE)
