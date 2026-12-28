"""Verify the native art selection against the 94 original hashes embedded in proof 06."""
import json
from pathlib import Path
import runpy

root = Path(__file__).resolve().parents[1]
pack = runpy.run_path(str(root / "prototype/Pack/pack.py"))
with (root / "晚音-第六轮复审.html").open("rb") as stream:
    line = next(line for line in stream if line.startswith(b'<script id="manifest"'))
    review = json.loads(line.split(b">", 1)[1].split(b"</script>", 1)[0])
assert review["roundId"] == "proof-06"
textures, _ = pack["collect"]()
cards = {Path(uri).stem: t for uri, t in textures.items() if "/art/cards/" in uri}
assert len(cards) == len(review["cards"]) == 94
assert set(cards) == {c["id"] for c in review["cards"]}
for row in review["cards"]:
    info = cards[row["id"]]
    assert info["sha"] == row["hash"] and Path(info["src"]) == root / row["file"], row["id"]
    assert abs(info["w"]/info["h"] - 25/19) < .005, row["id"]
    assert abs(row["w"] - info["w"] - 2 * info.get("crop_x", 0)) <= 1
    assert info["h"] == row["h"]
print("APPROVED_ART_OK", len(cards), "centered", sum("crop_x" in t for t in cards.values()))
