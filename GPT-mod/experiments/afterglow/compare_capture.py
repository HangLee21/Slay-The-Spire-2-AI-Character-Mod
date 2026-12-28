"""Require exact equality on the same renderer, then check the earlier capture too."""
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

PROBES = (56, 185, 230, 373, 480, 541, 617, 726, 847, 989, 1130, 1241, 1345, 1430, 1499)


def sha(p):
    with p.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def device(log):
    lines = log.read_text(encoding="utf-8-sig").splitlines()
    return next(line for line in lines if "Using Device #" in line)


def rgb(p):
    with Image.open(p) as img:
        if img.size != (1280, 720):
            raise ValueError(f"Unexpected viewport {img.size} at {p.name}")
        return np.asarray(img.convert("RGB"), dtype=np.int16)


def compare(work, scratch, archive, driver):
    original = device(work / "render-release-proof-stdout.log")
    actual = device(scratch / "render-remount-draft-stdout.log")
    control = device(scratch / "render-unpackedControl-draft-stdout.log")
    if control != actual or not actual.lower().startswith(driver):
        raise ValueError(f"Expected {driver} on both passes, got {control} / {actual}")
    result = dict(archive_sha256=sha(archive), renderer=actual, original_renderer=original,
                  pack_sha256=sha(scratch / "Liubai/Liubai.pck"), same_renderer_exact=0,
                  original_image_comparison={})
    for frame in PROBES:
        name = f"stage-{frame:03d}.png"
        old = work / "frames/release" / name
        ref = scratch / "frames/unpackedControl" / name
        fresh = scratch / "frames/remount" / name
        if sha(ref) != sha(fresh):
            raise ValueError(f"Pack drift at {frame}")
        result["same_renderer_exact"] += 1
        # Independently reject partial draws, black frames, or missing layers even
        # if both passes of a fallback renderer produced the same bad image.
        delta = np.abs(rgb(old) - rgb(fresh))
        high = int(np.count_nonzero(delta.max(axis=2) > 12))
        mae = float(delta.mean())
        if original == actual and sha(old) != sha(fresh):
            raise ValueError(f"Original proof drift at {frame} on the same adapter")
        if mae > .75 or high > .001 * 720 * 1280:
            raise ValueError(f"Abnormal cross-device frame at {frame}, MAE={mae:.4f}, outliers={high}")
        result["original_image_comparison"][frame] = dict(
            mean_absolute_rgb_difference=round(mae, 6), pixels_over_12=high, max_component_difference=int(delta.max()))
    body = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
    (scratch / "archive-render.json").write_text(body, encoding="utf-8")
    (work / "archive-render.json").write_text(body, encoding="utf-8")
    print("ARCHIVE_RENDER_OK", result["same_renderer_exact"], actual)


if __name__ == "__main__":
    compare(*(Path(a) for a in sys.argv[1:4]), sys.argv[4].lower())
