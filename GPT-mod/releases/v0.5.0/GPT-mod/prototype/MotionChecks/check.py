"""Run the source-to-AnimationPlayer integration check without a game installation."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / "Visuals" / "InkMotion.cs"


def sha(file):
    with file.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def run(work, env, *args, marker=None, expected_error=None):
    proc = subprocess.run(args, cwd=work, env=env, text=True, encoding="utf-8",
                          errors="replace", stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    if expected_error:
        if proc.returncode != 1 or expected_error not in proc.stdout or "SCRIPT ERROR:" in proc.stdout:
            raise RuntimeError(f"Missing negative control {expected_error}\n{proc.stdout[:1800]}")
        return
    if proc.returncode or "ERROR:" in proc.stdout or (marker and marker not in proc.stdout):
        raise RuntimeError(f"{Path(args[0]).name} failed\n{proc.stdout[:3600]}")
    return proc.stdout.strip()


def compiler(work, env):
    dotnet = shutil.which("dotnet")
    if not dotnet:
        raise RuntimeError("Install the .NET 8 SDK to run the recorder.")
    sdks = run(work, env, dotnet, "--list-sdks")
    matches = re.findall(r"^(\d+\.\d+\.\d+) \[(.+?)\]$", sdks, re.M)
    for version, directory in sorted(matches, key=lambda p: tuple(map(int, p[0].split("."))), reverse=True):
        major = int(version.split(".")[0])
        if major < 8:
            continue
        sdk = Path(directory) / version
        refs = sdk.parent.parent / "packs/Microsoft.NETCore.App.Ref"
        tfm = f"net{major}.0"
        candidates = sorted(refs.glob(f"{major}.0.*/ref/{tfm}"))
        if candidates:
            return dotnet, sdk / "Roslyn/bincore/csc.dll", candidates[-1], major, version
    raise RuntimeError("No .NET 8+ SDK with a matching Microsoft.NETCore.App.Ref pack was found.")


def negative_controls(work, env, engine, package):
    """Prove the assertions reject known faults in disposable copies of recorded tracks."""
    cases = {"hand_offset": "Attack anchor drift", "airborne_shadow": "Tail shadow drift",
             "late_guard": "Guard landmark failed at 87 ms", "death_reset": "Death did not hold"}
    for test, diagnostic in cases.items():
        recorded = json.loads((work / "tracks.json").read_text(encoding="utf-8"))
        clips = recorded["player"]["libraries"][""]["clips"]

        def at(name, path, ms):
            track = next(t for t in clips[name]["tracks"] if t["path"] == path)
            return next(k for k in track["keys"] if round(k["time"] * 1000) == ms)

        if test == "hand_offset":
            at("Attack", "Visuals/Ink:offset", 188)["data"][0] += 48
        elif test == "airborne_shadow":
            at("Tail", "Visuals/Shadow:position", 213)["data"][1] -= 12
        elif test == "late_guard":
            at("Guard", "Visuals/Ink:texture", 87)["time"] = 0.123
        elif test == "death_reset":
            recorded["player"]["next"]["Dead"] = "Idle"
        path = work / (test + ".json")
        path.write_text(json.dumps(recorded), encoding="utf-8")
        run(work, env, *engine, "play", package, path.name, expected_error=diagnostic)
        print("Rejected injected fault:", test)
    return list(cases)


def check(args):
    package = args.pck.resolve(strict=True)
    godot = args.godot.resolve(strict=True)
    # All scratch files are small. Keep the directory so a failure is inspectable.
    work = Path(tempfile.mkdtemp(prefix="liubai-motion-check-"))
    print(f"Scratch {work}", flush=True)
    env = os.environ.copy()
    for name in ("HOME", "USERPROFILE", "TEMP", "TMP", "APPDATA", "LOCALAPPDATA",
                 "DOTNET_CLI_HOME", "XDG_CACHE_HOME", "XDG_CONFIG_HOME", "XDG_DATA_HOME"):
        env[name] = str(work)
    env.update(DOTNET_NOLOGO="1", DOTNET_CLI_TELEMETRY_OPTOUT="1",
               DOTNET_SKIP_FIRST_TIME_EXPERIENCE="1", DOTNET_GENERATE_ASPNET_CERTIFICATE="false")
    version = run(work, env, godot, "--headless", "--version")
    if not version.startswith("4.5.1.stable.official"):
        raise ValueError("Use the official Godot 4.5.1 console executable.")
    dotnet, csc, references, major, sdk = compiler(work, env)
    source_hash, pck_hash = sha(SOURCE), sha(package)
    (work / "project.godot").write_text(
        'config_version=5\n[application]\nconfig/name="LiubaiMotionCheck"\n', encoding="utf-8")
    shutil.copyfile(HERE / "motion.gd", work / "motion.gd")
    shutil.copyfile(HERE / "Recorder.cs.in", work / "Recorder.cs")
    exe = work / "Recorder.dll"
    options = ["/target:exe", "/nostdlib+", "/deterministic+", "/langversion:12",
               "/nologo", "/nullable:enable", "/out:Recorder.dll"]
    options += [f'/reference:"{dll}"' for dll in sorted(references.glob("*.dll"))]
    options += ['"Recorder.cs"', f'"{SOURCE}"']
    (work / "compile.rsp").write_text("\n".join(options), encoding="utf-8-sig")
    config = {"runtimeOptions": {"tfm": f"net{major}.0",
              "framework": {"name": "Microsoft.NETCore.App", "version": f"{major}.0.0"}}}
    (work / "Recorder.runtimeconfig.json").write_text(json.dumps(config), encoding="utf-8")
    run(work, env, dotnet, csc, "/noconfig", "@compile.rsp")
    engine = [godot, "--headless", "--path", work, "--script", "res://motion.gd", "--quit-after", "6", "--"]
    print(run(work, env, *engine, "scan", package, marker="MOTION_SCAN_OK"), flush=True)
    run(work, env, dotnet, exe, "sizes.json", "tracks.json")
    print(run(work, env, *engine, "play", package, marker="MOTION_PLAY_OK"))
    result = json.loads((work / "result.json").read_text(encoding="utf-8"))
    for test, flag, params in [("rig", "RIG_OK", [package, "tracks.json"]),
                              ("harbor", "HARBOR_OK", [package]),
                              ("signals", "SIGNALS_OK", [package, HERE.parents[1] / "design/data/cards.json"])]:
        shutil.copyfile(HERE / (test + ".gd"), work / (test + ".gd"))
        print(run(work, env, godot, "--headless", "--path", work, "--script",
                  "res://" + test + ".gd", "--quit-after", "6", "--", *params, marker=flag))
        result[test] = json.loads((work / (test + ".json")).read_text(encoding="utf-8"))
    if args.negative_controls:
        result["rejected_faults"] = negative_controls(work, env, engine, package)
    if sha(SOURCE) != source_hash or sha(package) != pck_hash:
        raise RuntimeError("The motion source or PCK changed during the check. Re-run on the current pair.")
    result.update(godot=version, sdk=sdk, ink_motion_sha256=source_hash, pck_sha256=pck_hash,
                  scope="C# track recording, Godot AnimationPlayer, combat joints, selection input and simulated card effects. No game or BaseLib.")
    print("PCK SHA256", pck_hash)
    if args.flipbook or args.verify_flipbook:
        from flipbook import build
        build(work, env, godot, package, result, args.flipbook or args.verify_flipbook,
              bool(args.verify_flipbook), args.replace_flipbook)
    if args.record:
        (HERE / "last-run.json").write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n",
                                            encoding="utf-8", newline="\n")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--godot", type=Path, required=True)
    cli.add_argument("--pck", type=Path, required=True)
    cli.add_argument("--record", action="store_true", help="Refresh MotionChecks/last-run.json after a passing run.")
    cli.add_argument("--negative-controls", action="store_true", help="Test four deliberate faults in scratch copies.")
    pages = cli.add_mutually_exclusive_group()
    pages.add_argument("--flipbook", type=Path, help="Export the native pose and position samples to a standalone HTML viewer")
    pages.add_argument("--verify-flipbook", type=Path, help="Resample and compare a previously exported page byte for byte")
    cli.add_argument("--replace-flipbook", action="store_true", help="Allow updating an existing --flipbook")
    args = cli.parse_args()
    if args.replace_flipbook and not args.flipbook:
        cli.error("Use --replace-flipbook together with --flipbook")
    try:
        check(args)
    except (ValueError, OSError, RuntimeError) as error:
        sys.exit(str(error))
