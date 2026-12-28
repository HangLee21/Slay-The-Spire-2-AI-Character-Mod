"""Build the read-only second-round visual inspection. Generate frame proofs first
with python output/playwright/audit_views.py frames. No changes to review data.
"""
import base64
import csv
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NOTES = ROOT / "art/review/proof-02/龙娘自审.tsv"
FRAMES = ROOT / "output/playwright/audit-r2"


def dimensions(path):
    with path.open("rb") as stream:
        header = stream.read(24)
    assert header[:8] == b"\x89PNG\r\n\x1a\n", path
    return struct.unpack(">II", header[16:])


def collect():
    cards = json.loads((ROOT / "晚音-第二轮卡表.json").read_text("utf-8-sig"))["cards"]
    with NOTES.open(encoding="utf-8-sig", newline="") as stream:
        notes = list(csv.reader(stream, delimiter="\t"))[1:]
    assert len(notes) == len(cards) == 94 and sum("old" in c for c in cards) == 31
    for i, (card, row) in enumerate(zip(cards, notes), 1):
        no, name, rank, tag, x, y, note = row
        assert no == card["no"] == f"{i:02}" and name == card["name"], no
        assert rank in ("先", "润", "验", "留") and note
        assert all(0 <= int(v) <= 100 for v in (x, y))
        w, h = dimensions(ROOT / card["file"])
        yield dict(no=no, name=name, rank=rank, tag=tag, x=int(x), y=int(y),
                   file=card["file"], old=card.get("old"), note=note,
                   w=w, h=h, wide=abs(w/h - 25/19) >= .005)


def build():
    cards = list(collect())
    template = Path(__file__).with_name("art_audit.html").read_text("utf-8")
    head, tail = template.split("/*PROOFS*/")
    proofs = {}
    for i in range(1, 95, 10):
        p = FRAMES / f"frame{i:02}.png"
        assert dimensions(p) == (1650, 448 if i == 91 else 896)
        proofs[i] = p
    with (ROOT / "晚音-龙娘自审.html").open("w", encoding="utf-8") as out:
        out.write(head)
        for i, p in proofs.items():
            raw = base64.b64encode(p.read_bytes()).decode("ascii")
            out.write(f'.f{i}{{background-image:url(data:image/png;base64,{raw})}}\n')
        out.write(tail.replace("/*CARDS*/", json.dumps(cards, ensure_ascii=False).replace("</", "<\\/")))
    print(len(cards), "cards, ratio check:", [c["no"] for c in cards if c["wide"]])


if __name__ == "__main__":
    build()
