"""Build or inspect ClaudeLady v0.6.4 without changing the game installation."""
from __future__ import annotations

import argparse
from pathlib import Path
import json
import os
import shutil
import subprocess
import sys
import tempfile
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PROTOTYPE = ROOT / "prototype"
sys.path.insert(0, str(PROTOTYPE / "Pack"))
import pack

VERSION = "v0.6.4"
WORK = HERE / "build"
OUTPUT = WORK / "ClaudeLady"
PACK = "ClaudeLady.pck"


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def required(value, reason):
    if not value:
        raise RuntimeError(reason)


def checked_source(relative, section):
    path = (HERE / relative).resolve()
    required(path.is_relative_to(HERE / section) and path.is_file(), f"Missing {relative}")
    return path


def assets():
    textures, files = pack.collect()
    overlay = read(HERE / "overlay.json")
    for uri in overlay["drop"]:
        del textures[uri]
    for name, row in overlay["art"].items():
        path = checked_source(name, "art")
        required(pack.digest(path) == row["sha"], f"Painting changed: {name}")
        textures[pack.PREFIX + name] = dict(row, src=path.as_posix())
    for name in overlay["scenes"]:
        files[pack.PREFIX + name] = checked_source(name, "scenes")
    required(len(textures) == 192 and len(files) == 52, "Incomplete resource list")
    return textures, files


def sources(temp):
    src = temp / "prototype"
    shutil.copytree(PROTOTYPE, src, ignore=shutil.ignore_patterns(
        "obj", "bin", ".godot", "__pycache__", "*.dll", "*.pck", "*.pdb"))
    shutil.copytree(HERE / "native", src, dirs_exist_ok=True)
    design = temp / "design"
    design.mkdir()
    for table in ("items.json", "cards.json"):
        shutil.copyfile(ROOT / "design" / table, design / table)
    return src


def run(command, folder, env, marker=None):
    proc = subprocess.run([str(x) for x in command], cwd=folder, env=env, timeout=240,
                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                          encoding="utf-8", errors="replace")
    output = proc.stdout
    if proc.returncode or "ERROR:" in output or (marker and marker not in output):
        raise RuntimeError(f"Failed: {command[0]}\n{output[-3800:]}")
    for line in output.splitlines():
        if "_OK" in line or "Version=0.6." in line:
            print(line[:160], flush=True)


def verify_interactions(engine, folder, env, dist):
    stage = folder / "stage"
    stage.mkdir()
    (stage / "project.godot").write_text(
        pack.PROJECT + "\n[threading]\nworker_pool/max_threads=2\n", encoding="utf-8")
    shutil.copyfile(HERE / "checks" / "interactions.gd", stage / "check.gd")
    report = folder / "interaction.json"
    run([engine, "--headless", "--path", stage, "--log-file", folder / "stage.log",
         "--script", "res://check.gd", "--", dist / PACK, report], stage, env, "INTERACTION_OK")
    result = read(report)
    required(result["errors"] == 0 and result["pck"] == pack.digest(dist / PACK)
             and len(result["samples"]) == 3 and len(result["sizes"]) == 6,
             "Incomplete input or animation coverage")
    shutil.copyfile(report, WORK / "verified-input.json")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--godot", type=Path, required=True, help="Godot 4.5.1 console executable")
    parser.add_argument("--game", type=Path, required=True, help="Game directory containing sts2 references")
    parser.add_argument("--base-lib", type=Path, required=True, help="Installed BaseLib.dll")
    parser.add_argument("--verify", type=Path, metavar="CLAUDELADY_DIR",
                        help="Inspect this existing directory read-only instead of building")
    args = parser.parse_args()
    game, lib, engine = (p.resolve(strict=True) for p in (args.game, args.base_lib, args.godot))
    dist = args.verify.resolve(strict=True) if args.verify else OUTPUT
    if not args.verify:
        required(not dist.resolve().is_relative_to(game) and not dist.resolve().is_relative_to(lib.parent),
                 "Use a separate source checkout outside of Steam")
    required(read(HERE / "native" / "ClaudeLady.json")["version"] == VERSION, "Wrong version")
    WORK.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=WORK, prefix="verify-" if args.verify else "pack-") as tmp:
        folder = Path(tmp)
        src = sources(folder)
        env = dict(os.environ, TEMP=tmp, TMP=tmp, DOTNET_CLI_TELEMETRY_OPTOUT="1", PYTHONUTF8="1",
                   DOTNET_NOLOGO="1", DOTNET_PROCESSOR_COUNT="2", DOTNET_CLI_HOME=tmp,
                   NUGET_PACKAGES=str(folder / "packages"), FAN_CHECKS=str(folder / "cards.json"))
        ps = ["pwsh", "-NoProfile", "-File"]
        deps = ["-GameDir", game, "-BaseLibDll", lib]
        if not args.verify:
            run([*ps, src / "compile.ps1", *deps, "-OutputPath", dist], folder, env, "Version=0.6.4.0")
        run(["dotnet", "run", "--project", src / "Checks" / "Checks.csproj", "-c", "Release",
             "-p:UseSharedCompilation=false"], folder, env, "NATIVE_RULES_OK")
        required(len(read(folder / "cards.json")) == 188, "Expected 94 normal and 94 upgraded cues")
        bundle = folder / "pack"
        bundle.mkdir()
        pack.process(SimpleNamespace(godot=engine, output=dist, replace=True,
                                     verify_only=args.verify is not None), bundle, *assets())
        run([*ps, src / "check_build.ps1", "-BuildPath", dist], folder, env, "METADATA_OK")
        run([*ps, src / "Checks" / "bindings.ps1", *deps, "-BuildPath", dist],
            folder, env, "BINDING_OK")
        env.update(USERPROFILE=tmp, HOME=tmp, APPDATA=str(folder / "roam"), LOCALAPPDATA=str(folder / "local"))
        verify_interactions(engine, folder, env, dist)
    print(f"CLAUDELADY_OK {VERSION}  {dist}")
    for file in sorted(dist.iterdir()):
        print(pack.digest(file), file.name)


if __name__ == "__main__":
    main()
