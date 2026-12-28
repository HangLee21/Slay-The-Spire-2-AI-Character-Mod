"""Build DeepSeekFish.pck with stock Godot, then mount and inspect it from an empty project."""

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

PREFIX = "res://DeepSeekFish/"
PROJECT = """config_version=5
[application]
config/name="DeepSeekFishAssetCheck"
config/features=PackedStringArray("4.5", "GL Compatibility")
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


def collect():
    cards = read_json(ROOT / "design/cards.json")
    items = read_json(ROOT / "design/items.json")
    sources = {x["id"]:"cards/"+x["id"] for x in cards}
    powers = [c["id"] for c in cards if c["type"] == "能力"]
    relics = [r["id"] for r in items if r["kind"] == "遗物"]
    require(len(cards) == 93 and len(powers) == 19, "Review card art and expected count.")
    require(len(items) == 13 and len(relics) == 10, "Review item art and expected count.")
    textures, assets = {}, {}

    def image(relative, source, limit=0):
        uri = f"{PREFIX}art/{relative}.png"
        file = ROOT / "art" / (source + ".png")
        require(uri not in textures, f"Duplicate texture {uri}")
        require(file.is_file(), f"Missing art: {file}")
        with file.open("rb") as stream:
            header = stream.read(24)
        require(header[:8] == b"\x89PNG\r\n\x1a\n" and header[12:16] == b"IHDR", f"Not PNG: {file}")
        w, h = struct.unpack(">II", header[16:24])
        require(min(w, h) >= 64, f"Source is too small: {file}")
        if relative.startswith("cards/") or relative == "world/select":
            require(w > h, f"Expected landscape: {file}")
        textures[uri] = dict(src=file.as_posix(), w=w, h=h, limit=limit, sha=digest(file))

    image("world/select","等一下，我在松了")
    image("motion/ready","ready")
    for key,limit in [("portrait",85),("select",195),("map",64)]: image("ui/"+key,"face",limit)
    image("special/cookie","items/L05",256)
    image("special-small/cookie","items/L05",94)
    for key in ["point","rock","paper","scissors"]: image("hands/"+key,"items/"+dict(point="L10",rock="L01",paper="L02",scissors="L03")[key],390)
    for key in ("E01","E02","E03"): image("story/"+key,"story/"+key,1000)
    for row in cards + items:
        code = row["id"]
        require(re.fullmatch(r"[A-Z][0-9]{2}", code), f"Invalid ID: {code}")
        if row in cards:
            image("cards/" + code, sources[code], 1000)
            if code in powers or code == "R13":
                image("powers/" + code, "cards/" + code, 256)
                image("powers-small/" + code, "cards/" + code, 64)
        else:
            image("items/" + code, "items/" + code, 256)
            if code in relics:
                image("items-small/" + code, "items/" + code, 94)
    keys = {}
    for locale in LOCALES:
        directory = PROTOTYPE / "Localization" / locale
        count = 0
        for table in sorted(TABLES):
            file = directory / (table + ".json")
            data = read_json(file)
            require(isinstance(data, dict) and data, f"Expected localized text: {file}")
            require(all(isinstance(v, str) and v for v in data.values()), f"Empty or invalid text in {file}")
            require(keys.setdefault(table, set(data)) == set(data), f"Key mismatch: {file}")
            count += len(data)
            assets[f"{PREFIX}localization/{locale}/{file.name}"] = file
        print(f"Localization {locale}: {count} entries.")
    for row in cards + items:
        table = {"药水": "potions", "遗物": "relics"}.get(row.get("kind"), "cards")
        for suffix in (".title", ".description"):
            key = "DEEPSEEKFISH-" + row["id"] + suffix
            require(key in keys[table], f"Missing {key} in {table}")
    scene_dir = PROTOTYPE / "Visuals/scenes"
    require(SCENES <= {p.stem for p in scene_dir.glob("*.tscn")}, "Missing scene.")
    for file in scene_dir.iterdir():
        if file.is_file() and (file.suffix in {".tscn", ".tres", ".gdshader", ".gd"} or file.name in {"score.json", "tea.json"}):
            assets[PREFIX + "scenes/" + file.name] = file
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
        if line.startswith(("DEEPSEEKFISH_", "WARNING:", "GAME_ONLY")):
            print(line, flush=True)


def import_textures(godot, work, env, textures, entries):
    project = work / "importer"
    project.mkdir()
    # Only limit the throwaway editor's PNG import workers, never the host game.
    (project / "project.godot").write_text(PROJECT + "\n[threading]\nworker_pool/max_threads=2\n", encoding="utf-8")
    for uri, info in textures.items():
        img = project / uri.removeprefix("res://")
        img.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(info["src"], img)
        require(digest(img) == info["sha"], f"Art source changed during staging: {uri}")
        # Give the official texture importer per-file parameters before its first scan.
        # Mipmaps prevent flicker on moving sprites and tiny icons.
        filtered = "/art/cards/" not in uri and "/art/world/select" not in uri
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
        text += '\n[deepseekfish]\nsource_sha256="' + info["sha"] + '"\n'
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

    out = args.output.resolve() / "DeepSeekFish.pck"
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
                   "DEEPSEEKFISH_" + phase.upper() + "_OK")

    checksum = digest(staged)
    if not args.verify_only:
        out.parent.mkdir(parents=True, exist_ok=True)
        require(not out.is_symlink(), f"Refusing to overwrite a symlink: {out}")
        same = out.is_file() and digest(out) == checksum
        require(same or not out.exists() or args.replace, f"{out} exists. Use --replace for a deliberate rebuild.")
        if not out.exists():
            # The first publication writes only DeepSeekFish.pck into the supplied mod directory.
            with staged.open("rb") as src, out.open("xb") as dst:
                shutil.copyfileobj(src, dst, 1024 * 1024)
            require(digest(out) == checksum, "Package changed during publication.")
        elif not same:
            # A deliberate replacement keeps the old candidate until the copy is complete.
            with tempfile.NamedTemporaryFile(dir=out.parent, prefix=".DeepSeekFish.", delete=False) as tmp:
                temp_pack = Path(tmp.name)
            try:
                shutil.copyfile(staged, temp_pack)
                require(digest(temp_pack) == checksum, "Package changed during publication.")
                os.replace(temp_pack, out)
            finally:
                temp_pack.unlink(missing_ok=True)
    print("VERIFIED", out, out.stat().st_size, "bytes")
    print("SHA256", checksum)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--godot", required=True, type=Path, help="Absolute path to the official Godot 4.5.1 console binary.")
    parser.add_argument("--output", required=True, type=Path, help="Folder containing the final DeepSeekFish.pck.")
    parser.add_argument("--verify-only", action="store_true", help="Mount and inspect an existing pack without rebuilding.")
    parser.add_argument("--replace", action="store_true", help="Replace an existing different DeepSeekFish.pck after verification.")
    parser.add_argument("--keep-temp", action="store_true", help="Preserve the temporary projects for inspection.")
    args = parser.parse_args()
    require((ROOT / "dist" / "DeepSeekFish").resolve() == args.output.resolve() or
            "SteamLibrary" not in args.output.resolve().parts, "Use a separate staging folder outside the game.")
    require(args.godot.is_absolute() and args.godot.is_file(), "Pass an absolute Godot executable path.")
    textures, assets = collect()
    prefix = "deepseekfish-visuals-pack-"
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
