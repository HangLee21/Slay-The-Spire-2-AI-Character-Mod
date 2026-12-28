"""The Nightingale Form art revision, isolated from the published 0.3.4 pack."""
from card_review import ROOT, digest, load
from art_audit import dimensions
from proof_round3 import build_review

ART = ROOT / "art/review/proof-05"
MANIFEST = ROOT / "晚音-第五轮卡表.json"
PAGE = ROOT / "晚音-第五轮复审.html"
EDITS = {
    "R26": ("85", "R26b", "让羽翼从肩胛后方展开，画出笼中鸟想逃离的感觉。",
            "她把笼门推开了一线。风吹进来，一只鸟正从晨光里飞过。"),
}


def dataset():
    project = load("晚音-第四轮卡表.json")
    audit = []
    for c in project["cards"]:
        for field in ("old", "oldAlt", "feedback", "primaryTitle", "alternateTitle"):
            c.pop(field, None)
        cid = c["id"]
        c["retained"] = cid not in EDITS
        if c["retained"]:
            continue
        no, key, feedback, caption = EDITS[cid]
        assert c["no"] == no and c["file"] == "art/cards/" + cid + ".png"
        path = ART / (key + ".png")
        prompt = load(path.with_suffix(".json"))
        assert ROOT / prompt["file"] == path and prompt["prompt"]
        w, h = dimensions(path)
        assert h >= 1000 and abs(w/h-25/19) < .005
        sha = digest(path)
        assert sha != digest(ROOT / c["file"])
        tags = c["tags"].removesuffix(" 手部 " + c["alt"])
        c.update(old=c["file"], oldAlt=c["alt"], file=path.relative_to(ROOT).as_posix(),
                 alt=caption, feedback=feedback, primaryTitle="笼门初开", alternateTitle="游戏原稿",
                 tags=tags + " " + caption)
        audit.append([no, cid, c["name"], c["file"], c["old"], f"{w}×{h}", "匹配", sha])
    assert len(project["cards"]) == 94 and [row[1] for row in audit] == list(EDITS)
    project.update(round="第五轮复审", roundId="proof-05", focus=list(EDITS),
                   intro="本轮只看《夜莺形态》。切到「原画」可对比游戏原稿，其余 93 张沿用。",
                   frameNote="卡框为离线示意。点画面可看完整构图。")
    return project, audit


if __name__ == "__main__":
    build_review(*dataset(), ART, MANIFEST, PAGE)
