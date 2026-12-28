"""Build Liubai.pck with stock Godot, then mount and inspect it from an empty project."""

import argparse
from collections import Counter
from contextlib import nullcontext
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
PROTOTYPE = HERE.parent
ROOT = PROTOTYPE.parent
sys.path.insert(0, str(ROOT / "design"))
from ailment_art import paintings

PREFIX = "res://Liubai/"
PROJECT = """config_version=5
[application]
config/name="LiubaiAssetCheck"
config/features=PackedStringArray("4.5", "GL Compatibility")
[threading]
worker_pool/max_threads=2
[rendering]
renderer/rendering_method="gl_compatibility"
"""
IMPORT = """[remap]
importer="texture"
type="CompressedTexture2D"

[params]
compress/mode=0
mipmaps/generate={mips}
process/size_limit={size}
detect_3d/compress_to=0
"""
LOCALES = ("zhs", "eng")
TABLES = set("cards relics potions powers events characters ancients".split())
SCENES = set("battle camp energy portrait select shop thread".split())


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(file):
    with file.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def read_json(file):
    return json.loads(file.read_text(encoding="utf-8-sig"))


def collect(preview):
    cards = read_json(ROOT / "design/data/cards.json")
    items = read_json(ROOT / "design/data/items.json")
    powers = [r["id"] for r in cards if r["type"] == "能力"]
    relics = [r["id"] for r in items if r["kind"] == "遗物"]
    require(len(cards) == 94 and len(powers) == 19 and len(items) == 13 and len(relics) == 10,
            "Check the design IDs and update the expected asset counts together.")
    # Destination, original art directory, import limit (0 preserves the drawn scale), IDs.
    groups = [
        ("glow", "glow", 0, ['vault', 'corona', 'citadel', 'scriptorium', 'winter', 'valise', 'station']),
        ("moon", "moon", 0, ['crown', 'plumes', 'reach', 'lock', 'fountain', 'current', 'breach']),
        ("cards", "cards", 1000, [r["id"] for r in cards]),
        ("ailments", "ailments", 1000, paintings()),
        ("ailments-small", "ailments", 325, paintings()),
        ("ancient", "ancient", 852, ["A01", "A02"]),
        ("motion", "motion", 0,
         "ready blink poise spring palm follow recover tuck cover brace hurt down coil whip sweep settle focus bloom".split()),
        ("stage", "stage", 0, ["tide", "sleeve", "breeze"]),
        ("rig", "rig", 0, ["joints", "clasp", "wings", "folds", "winds", "stride", "trains"]),
        ("world", "world", 0, "select shop camp courtyard dummy".split()),
        ("story", "story", 0, "E00 E01 E02 E03 E04".split()),
        ("ui", "ui", 192, "claw wing turn".split()),
        ("ui", "ui", 85, ["portrait"]),
        ("special", "special", 195, ["select"]),
        ("special", "special", 64, ["map"]),
        ("special", "special", 256, ["cookie"]),
        ("special-small", "special", 85, ["cookie"]),
        ("hands", "hands", 1200, "point rock scissors paper".split()),
        ("items", "items", 256, [r["id"] for r in items]),
        ("items-small", "items", 94, relics),
        ("powers", "powers", 256, powers),
        ("powers-small", "powers", 64, powers),
    ]

    textures, assets, missing = {}, {}, set()
    for folder, source, limit, ids in groups:
        for ident in ids:
            require(re.fullmatch(r"[A-Za-z0-9]+", ident), f"Invalid art ID: {ident}")
            file = ROOT / "art" / source / (ident + ".png")
            if not file.is_file():
                missing.add(file.relative_to(ROOT).as_posix())
                continue
            with file.open("rb") as stream:
                header = stream.read(24)
            require(header[:8] == b"\x89PNG\r\n\x1a\n" and header[12:16] == b"IHDR", f"Not PNG: {file}")
            width, height = struct.unpack(">II", header[16:24])
            if folder in {"ui", "motion", "items", "items-small", "powers", "powers-small"} or ident == "cookie":
                require(width == height, f"Expected a square source: {file}")
            if folder == "stage" and ident == "breeze":
                require((width, height) == (1774, 887), f"Check breeze anchor on {file.name}.")
            if (folder == "stage" and ident != "breeze") or (folder == "world" and ident == "select"):
                require((width, height) == (1672, 941), f"Update selection stage coordinates for {file.name}.")
            if folder == "rig":
                expected = {"folds": (1962, 801), "stride": (724, 2172),
                            "trains": (1079, 1458)}.get(ident, (1254, 1254))
                require((width, height) == expected, f"Update joint regions for {file.name}.")
            if folder == "motion":
                require(width == 1254, f"Update the pose anchors before resizing {file.name}.")
            if folder in ("cards","ailments"):
                require(width > height, f"Expected landscape card: {file}")
            if folder == "ailments":
                require(1.31 <= width / height <= 1.41 and width >= 1000 and height >= 760,
                        f"Portrait outside display crop: {file}")
            if folder == "ancient":
                require(width < height, f"Expected portrait: {file}")
            path = f"{PREFIX}art/{folder}/{ident}.png"
            require(path not in textures, f"Duplicate texture path {path}")
            textures[path] = dict(src=file.as_posix(), w=width, h=height, limit=limit, sha=digest(file))

    for locale in LOCALES:
        directory = PROTOTYPE / "Localization" / locale
        found = {file.stem for file in directory.glob("*.json")}
        for table in sorted(TABLES - found):
            missing.add(f"prototype/Localization/{locale}/{table}.json")
        for table in sorted(found):
            file = directory / (table + ".json")
            data = read_json(file)
            require(isinstance(data, dict) and data, f"Expected a nonempty JSON object: {file}")
            assets[f"{PREFIX}localization/{locale}/{file.name}"] = file
    scene_dir = PROTOTYPE / "Visuals/scenes"
    require(SCENES <= {p.stem for p in scene_dir.glob("*.tscn")}, "Missing Visuals scenes.")
    for file in scene_dir.iterdir():
        if file.is_file() and file.suffix in {".tscn", ".tres", ".gdshader", ".gd"}:
            assets[PREFIX + "scenes/" + file.name] = file

    if missing:
        detail = ", ".join(sorted(missing))
        require(preview and all(x.startswith(("art/powers/", "art/hands/", "art/special/", "prototype/Localization/")) for x in missing),
                f"Missing required files: {detail}")
        print("PREVIEW ONLY. Missing files: " + detail, flush=True)
    counts = Counter(path.split("/")[-2] for path in textures)
    print("Textures:", ", ".join(f"{name} {total}" for name, total in counts.items()), flush=True)
    return textures, assets


def run_engine(godot, project, env, stage, args, marker=None):
    log = project.parent / (stage + ".log")
    cmd = [str(godot), "--headless", "--path", str(project), "--log-file", str(log)] + args
    result = subprocess.run(cmd, cwd=project, env=env, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, encoding="utf-8", errors="replace")
    out = result.stdout
    if result.returncode or "ERROR:" in out or (marker and marker not in out):
        errors = "\n".join(line for line in out.splitlines() if "ERROR" in line or " at: " in line)
        raise RuntimeError(f"Godot {stage} failed ({result.returncode}). {log}\n{errors[:2000]}\n{out[-1600:]}")
    for line in out.splitlines():
        if line.startswith(("LIUBAI_", "WARNING:", "GAME_ONLY")):
            print(line, flush=True)


def import_textures(godot, work, env, textures, entries):
    project = work / "importer"
    project.mkdir()
    (project / "project.godot").write_text(PROJECT, encoding="utf-8")
    for uri, info in textures.items():
        img = project / uri.removeprefix("res://")
        img.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(info["src"], img)
        require(digest(img) == info["sha"], f"Art source changed during staging: {uri}")
        # Give the official texture importer per-file parameters before its first scan.
        # Keep the painted contours stable when a seal is a 20 px charm in multiplayer.
        filtered = "/art/glow/" in uri or "/art/moon/" in uri or "/art/rig/" in uri or uri.endswith(("/breeze.png", "/ui/claw.png", "/ui/wing.png", "/items-small/L01.png"))
        img.with_suffix(".png.import").write_text(
            IMPORT.format(size=info["limit"], mips="true" if filtered else "false"), encoding="utf-8")
    print(f"Importing {len(textures)} PNGs with Godot...", flush=True)
    run_engine(godot, project, env, "import", ["--import"])
    for uri, info in textures.items():
        meta = project / (uri.removeprefix("res://") + ".import")
        text = meta.read_text(encoding="utf-8")
        path = re.search(r'^path="(res://\.godot/imported/[\w.-]+\.ctex)"$', text, re.M)
        require(path, f"No Godot texture remap for {uri}")
        remap = path[1]
        ctex = project / remap.removeprefix("res://")
        require(ctex.is_file() and ctex.stat().st_size > 0, f"No imported data for {uri}")
        # All scene references are path-based. Do not publish per-workspace random UIDs.
        text = re.sub(r'^uid="[^"]*"\n', "", text, flags=re.M)
        text += '\n[liubai]\nsource_sha256="' + info["sha"] + '"\n'
        text += 'imported_sha256="' + digest(ctex) + '"\n'
        meta.write_text(text, encoding="utf-8", newline="\n")
        entries[uri + ".import"] = meta.as_posix()
        entries[remap] = ctex.as_posix()
    require(len(entries) == 2 * len(textures), "Duplicate texture remap in the pack.")


def process(args, work, textures, assets):
    # Keep editor caches, project settings and temporary files isolated from the user's projects.
    home = work / "profile"
    for sub in ("Desktop", "Documents", "Downloads", "Music", "Pictures", "Videos",
                "AppData/Roaming", "AppData/Local", "temp"):
        (home / sub).mkdir(parents=True, exist_ok=True)
    env = os.environ.copy()
    env.update(HOME=str(home), USERPROFILE=str(home), APPDATA=str(home / "AppData/Roaming"),
               LOCALAPPDATA=str(home / "AppData/Local"), TEMP=str(home / "temp"), TMP=str(home / "temp"),
               XDG_CACHE_HOME=str(home / "cache"), XDG_CONFIG_HOME=str(home / "config"),
               XDG_DATA_HOME=str(home / "data"))
    version = subprocess.check_output([str(args.godot), "--headless", "--version"], cwd=work,
                                      env=env, text=True).strip()
    require(version.startswith("4.5.1.stable.official"), f"Expected official Godot 4.5.1 stable, got {version}")
    print("Godot", version, flush=True)

    out = args.output.resolve() / "Liubai.pck"
    staged = out if args.verify_only else work / out.name
    entries = {}
    if args.verify_only:
        require(staged.is_file(), f"Missing pack: {staged}")
    else:
        import_textures(args.godot, work, env, textures, entries)
        entries.update({uri: file.as_posix() for uri, file in assets.items()})

    manifest = work / "manifest.json"
    manifest.write_text(json.dumps({
        "textures": textures, "assets": {uri: digest(file) for uri, file in assets.items()},
        "entries": entries, "pack": staged.as_posix(),
    }, sort_keys=True), encoding="utf-8")

    for phase in (["verify"] if args.verify_only else ["build", "verify"]):
        # The verifier starts with no art, cached resources or importer metadata.
        project = work / phase
        project.mkdir()
        (project / "project.godot").write_text(PROJECT, encoding="utf-8")
        shutil.copyfile(HERE / (phase + ".gd"), project / "run.gd")
        run_engine(args.godot, project, env, phase,
                   ["--script", "res://run.gd", "--quit-after", "6", "--", str(manifest)],
                   "LIUBAI_" + phase.upper() + "_OK")

    checksum = digest(staged)
    if not args.verify_only:
        out.parent.mkdir(parents=True, exist_ok=True)
        require(not out.is_symlink(), f"Refusing to overwrite a symlink: {out}")
        same = out.is_file() and digest(out) == checksum
        require(same or not out.exists() or args.replace, f"{out} exists. Use --replace for a deliberate rebuild.")
        if not out.exists():
            # The first publication writes only Liubai.pck into the supplied mod directory.
            with staged.open("rb") as src, out.open("xb") as dst:
                shutil.copyfileobj(src, dst, 1024 * 1024)
            require(digest(out) == checksum, "Package changed during publication.")
        elif not same:
            # A deliberate replacement keeps the old candidate until the copy is complete.
            with tempfile.NamedTemporaryFile(dir=out.parent, prefix=".Liubai.", delete=False) as tmp:
                temp_pack = Path(tmp.name)
            try:
                shutil.copyfile(staged, temp_pack)
                require(digest(temp_pack) == checksum, "Package changed during publication.")
                os.replace(temp_pack, out)
            finally:
                temp_pack.unlink(missing_ok=True)
    print("PREVIEW" if args.preview else "VERIFIED", out, out.stat().st_size, "bytes")
    print("SHA256", checksum)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--godot", required=True, type=Path, help="Absolute path to the official Godot 4.5.1 console binary.")
    parser.add_argument("--output", required=True, type=Path, help="Folder containing the final Liubai.pck.")
    parser.add_argument("--preview", action="store_true", help="Allow missing powers, hands, special icons or localization.")
    parser.add_argument("--verify-only", action="store_true", help="Mount and inspect an existing pack without rebuilding.")
    parser.add_argument("--replace", action="store_true", help="Replace an existing different Liubai.pck after verification.")
    parser.add_argument("--keep-temp", action="store_true", help="Preserve the temporary projects for inspection.")
    args = parser.parse_args()
    require(args.godot.is_absolute() and args.godot.is_file(), "Pass an absolute Godot executable path.")
    textures, assets = collect(args.preview)
    prefix = "liubai-visuals-pack-"
    scratch = (nullcontext(tempfile.mkdtemp(prefix=prefix)) if args.keep_temp
               else tempfile.TemporaryDirectory(prefix=prefix))
    with scratch as work:
        if args.keep_temp:
            print("Scratch:", work, flush=True)
        process(args, Path(work), textures, assets)


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as error:
        sys.exit(str(error))
