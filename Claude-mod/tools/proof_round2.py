"""Rebuild the second, non-destructive CardReview proof and its original-art index."""
import csv
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

from card_review import ROOT, BUILDER, TABLE, digest, load, wanyin_palette

ART = ROOT / "art/review/proof-02"
MANIFEST = ROOT / "晚音-第二轮卡表.json"
PAGE = ROOT / "晚音-第二轮复审.html"
PICKS = {"U09": "U09b", "U11": "U11b"}


def dataset():
    project = load(TABLE)
    cards = project["cards"]
    by_id = {c["id"]: c for c in cards}
    for c in cards:
        for k in ("old", "oldAlt", "primaryTitle", "alternateTitle"):
            c.pop(k, None)
    focus = []
    prompts = []
    with (ART / "批注.tsv").open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream, delimiter="\t"):
            cid = row["ID"]
            c = by_id[cid]
            if (row["编号"], row["牌名"]) != (c["no"], c["name"]) or cid in focus:
                raise ValueError(row)
            stem = PICKS.get(cid, cid)
            new = ART / (stem + ".png")
            prompt = load(ART / (stem + ".json"))
            assert new.is_file() and (ROOT / prompt["file"]) == new
            assert digest(new) != digest(ROOT / c["file"])
            steps = ([load(ART / (cid + ".json"))] if stem != cid else []) + [prompt]
            prompts.append(dict(id=cid, name=c["name"], steps=steps))
            focus.append(cid)
            c.update(old=c["file"], oldAlt=c["alt"], alt=row["本轮构图"],
                     file=new.relative_to(ROOT).as_posix(), feedback=row["上次意见"],
                     primaryTitle="第二稿", alternateTitle="首轮稿")
            c["tags"] += " " + row["本轮构图"]
            if cid in {"U09", "U16", "U17"}:
                c["tags"] += " 原版怪物客串"
    assert len(focus) == 31 and len(cards) == len(by_id) == 94
    project.update(round="第二轮复审", roundId="proof-02", focus=focus,
                   intro="本批 31 张。点「同屏」检查卡框，切「原画」并排比较。另 63 张仍待初审。",
                   frameNote="橙金卡框为自绘示意。横幅按插画窗口居中铺满，点开图片可看完整画幅。")
    return project, prompts


def build():
    project, prompts = dataset()
    cached = ROOT / "web/prints"
    index = load(cached / "index.json")
    ff = shutil.which("ffmpeg")
    if not ff:
        import imageio_ffmpeg
        ff = imageio_ffmpeg.get_ffmpeg_exe()
    with tempfile.TemporaryDirectory(dir=ROOT, prefix=".review2-") as temp:
        folder = Path(temp)
        for c in project["cards"]:
            code = c["id"]
            prior = ROOT / c.get("old", c["file"])
            if code in index:
                sha = digest(prior)
                preview = cached / (code + ".webp")
                assert sha == index[code]["source"].lower()
                assert digest(preview) == index[code]["encoded"].lower()
                shutil.copyfile(preview, folder / (sha + ".webp"))
            if "old" in c:
                src = ROOT / c["file"]
                # Same-size offline previews only. Never modify the full-size source.
                subprocess.run([ff, "-nostdin", "-loglevel", "error", "-threads", "1",
                                "-i", src, "-frames:v", "1", "-c:v", "libwebp",
                                "-threads", "1", "-quality", "91", "-compression_level", "5",
                                folder / (digest(src) + ".webp")], check=True)
        MANIFEST.write_text(json.dumps(project, ensure_ascii=False, indent=2) + "\n", "utf-8")
        (ART / "全部提示词.json").write_text(json.dumps(prompts, ensure_ascii=False, indent=2) + "\n", "utf-8")
        subprocess.run(["node", BUILDER, MANIFEST, folder / "base.html", "--cache", folder],
                       cwd=ROOT, check=True)
        wanyin_palette(folder / "base.html", folder / "copper.html")
        with (folder / "copper.html").open("rb") as src, (folder / PAGE.name).open("wb") as out:
            for line in src:
                if b"</style>" in line and b"<noscript>" not in line:
                    line = line.replace(b"</style>", b".framed .mockCard img{object-fit:cover}</style>")
                if not line.startswith(b'<script id="img-'):
                    line = line.replace("新绘".encode(), "未改".encode())
                out.write(line)
        (folder / PAGE.name).replace(PAGE)
    print(PAGE.name, PAGE.stat().st_size)


if __name__ == "__main__":
    build()
