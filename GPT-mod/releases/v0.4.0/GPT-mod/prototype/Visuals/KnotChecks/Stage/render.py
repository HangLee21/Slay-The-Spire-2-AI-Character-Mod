"""Render Liubai's own battle rig and C# indicators in a disposable local Godot project."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from xml.sax.saxutils import quoteattr

HERE = Path(__file__).resolve().parent
SRC = HERE.parents[2]
MOD = SRC.parent
CS = """<Project Sdk="Godot.NET.Sdk/4.5.1">
  <PropertyGroup>
    <TargetFramework>net8.0</TargetFramework>
    <LangVersion>12</LangVersion>
    <ImplicitUsings>enable</ImplicitUsings>
    <Nullable>enable</Nullable>
    <NuGetAudit>false</NuGetAudit>
  </PropertyGroup>
</Project>
"""
PROJECT = """config_version=5
[application]
config/name="KnotStage"
config/features=PackedStringArray("4.5", "C#", "GL Compatibility")
run/main_scene="res://Stage.tscn"
[dotnet]
project/assembly_name="KnotStage"
[display]
window/size/viewport_width=2
window/size/viewport_height=2
window/size/no_focus=true
window/size/borderless=true
window/size/initial_position_type=0
window/size/initial_position=Vector2i(-32000,-32000)
[threading]
worker_pool/max_threads=2
[rendering]
renderer/rendering_method="gl_compatibility"
"""
SCENE = """[gd_scene load_steps=2 format=3]
[ext_resource type="Script" path="res://Stage.cs" id="1"]
[node name="Stage" type="Node"]
script = ExtResource("1")
"""
IMPORT = """[remap]
importer="texture"
type="CompressedTexture2D"
[params]
compress/mode=0
mipmaps/generate={mips}
process/size_limit={limit}
detect_3d/compress_to=0
"""
SOURCES = (
    "Ink.cs InkCard.cs Models.g.cs Powers.cs BookCopies.cs PlayHooks.cs RoundHooks.cs "
    "ReactionHooks.cs FirstHit.cs DrawDestination.cs Actions/ResolveAction.cs Actions/Choices.cs "
    "Letters/Potions.cs Visuals/InkMotion.cs Visuals/KnotRibbon.cs Visuals/KnotCharms.cs "
    "Visuals/KnotAnchor.cs Checks/Contracts.cs "
    "Checks/TestModels.cs Checks/Desk.cs Checks/Commands.cs"
).split()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--godot", required=True, type=Path, help="Godot 4.5.1 .NET executable")
    parser.add_argument("--renderer", default="gl_compatibility", choices=("gl_compatibility", "forward_plus"))
    parser.add_argument("--frames", action="store_true", help="Also capture a 5.5 s demonstration at 60 fps")
    parser.add_argument("--sweep", action="store_true", help="Check silhouette clearance over twelve clips at 60 Hz")
    args = parser.parse_args()
    engine = args.godot.resolve(strict=True)
    packages = engine.parent / "GodotSharp/Tools/nupkgs"
    if not (packages / "Godot.NET.Sdk.4.5.1.nupkg").is_file():
        parser.error("Godot .NET 4.5.1 and its local SDK packages are required")
    work = Path(tempfile.mkdtemp(prefix="liubai-courtyard-"))
    project = work / "project"
    output = work / "frames"
    project.mkdir()
    output.mkdir()
    print("Stage:", work, flush=True)
    manifest = {}

    def copy(source, target):
        source = source.resolve(strict=True)
        origin = source.relative_to(MOD).as_posix()
        target.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(source, target)
        with target.open("rb") as handle:
            manifest[origin] = hashlib.file_digest(handle, "sha256").hexdigest()

    config = '<configuration><packageSources><clear/><add key="Local" value=' + quoteattr(
        str(packages)) + '/></packageSources></configuration>'
    for name, text in (("project.godot", PROJECT), ("NuGet.Config", config), ("KnotStage.csproj", CS),
                       ("Stage.tscn", SCENE)):
        (project / name).write_text(text, encoding="utf-8")
    for path in SOURCES:
        copy(SRC / path, project / Path(path).name)
    for name in ("Stage.cs", "Bridge.cs"):
        copy(HERE / (name + ".in"), project / name)

    # Only follow dependencies of the authored battle scene, never a game archive.
    def import_resource(relative):
        target = project / "Liubai" / relative
        if target.exists():
            return
        if not re.fullmatch(r"(?:art|scenes)/[A-Za-z0-9_/-]+\.(?:png|tscn|gdshader|gd)", relative):
            raise ValueError("Unexpected dependency " + relative)
        source = relative.replace("art/items-small/", "art/items/")
        copy((SRC / "Visuals" if relative.startswith("scenes/") else MOD) / source, target)
        if relative.endswith(".png"):
            mips = "true" if relative.startswith(("art/rig/", "art/ui/", "art/items-small/")) else "false"
            limit = 192 if relative.startswith("art/ui/") else 94 if relative.startswith("art/items-small/") else 0
            target.with_suffix(".png.import").write_text(IMPORT.format(mips=mips, limit=limit), encoding="utf-8")
        else:
            for dep in re.findall(r'res://Liubai/([^"]+)', target.read_text(encoding="utf-8")):
                import_resource(dep)

    for resource in ("scenes/battle.tscn", "art/ui/wing.png", "art/ui/claw.png",
                     "art/items-small/L01.png", "art/world/courtyard.png"):
        import_resource(resource)
    for file in sorted((MOD / "art/motion").glob("*.png")):
        import_resource("art/motion/" + file.name)
    env = dict(os.environ, APPDATA=str(work), LOCALAPPDATA=str(work), DOTNET_CLI_HOME=str(work),
               DOTNET_PROCESSOR_COUNT="2", DOTNET_CLI_UI_LANGUAGE="en-US", DOTNET_CLI_TELEMETRY_OPTOUT="1",
               DOTNET_NOLOGO="1", DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE="true", NUGET_PACKAGES=str(work / "nuget"))

    def run(name, command):
        log = work / (name + ".txt")
        flags, startup = 0, None
        if os.name == "nt":
            startup = subprocess.STARTUPINFO()
            startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
            startup.wShowWindow = 0
            flags = subprocess.CREATE_NO_WINDOW | subprocess.BELOW_NORMAL_PRIORITY_CLASS
        with log.open("wb") as out:
            status = subprocess.run(command, cwd=project, env=env, stdout=out, stderr=subprocess.STDOUT,
                                    startupinfo=startup, creationflags=flags, timeout=480 if name == "render" else 150)
        text = log.read_text(encoding="utf-8", errors="replace")
        native = work / (name + ".log")
        if native.is_file():
            text += "\n" + native.read_text(encoding="utf-8", errors="replace")
        if status.returncode or any(x in text for x in ("ERROR:", "SCRIPT ERROR", "STAGE_ERROR")):
            raise RuntimeError(f"{name} failed. See {log}\n{text[-3300:]}")
        return text

    (work / "sources.json").write_text(json.dumps(manifest, sort_keys=True, indent=2), encoding="utf-8")
    run("build", ["dotnet", "build", "KnotStage.csproj", "--disable-build-servers", "-m:1"])
    common = [engine, "--path", ".", "--audio-driver", "Dummy", "--accessibility", "disabled"]
    run("import", [*common, "--headless", "--log-file", work / "import.log", "--import"])
    text = run("render", [*common, "--position", "-32000,-32000", "--resolution", "2x2", "--max-fps", "30",
                          "--rendering-method", args.renderer, "--log-file", work / "render.log",
                          "--quit-after", "2700", "--", output, *(["frames"] if args.frames else []),
                          *(["sweep"] if args.sweep else [])])
    line = next((s for s in text.splitlines() if s.startswith("STAGE_OK")), None)
    if line is None or not (output / "courtyard.png").is_file():
        raise RuntimeError(f"Missing render. See {work / 'render.log'}\n{text[-2100:]}")
    if args.sweep:
        print(next(s for s in text.splitlines() if s.startswith("SILK_CLEARANCE")))
    if args.frames:
        sequence = output / "motion"
        if sorted(p.name for p in sequence.glob("*.png")) != [f"{i:04d}.png" for i in range(330)]:
            raise RuntimeError("Incomplete animated sequence")
        print("60 fps 1280x720:", sequence)
    print(line)
    for result in sorted(output.glob("*.png")):
        print(result)
    print("Inputs:", work / "sources.json")


if __name__ == "__main__":
    main()
