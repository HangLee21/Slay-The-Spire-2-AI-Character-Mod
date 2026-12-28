"""Compile the real ribbon and combat hooks against the contract desk, offline."""

import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from xml.sax.saxutils import quoteattr

HERE = Path(__file__).resolve().parent
SRC = HERE.parents[1]
FILES = (
    "Ink.cs InkCard.cs Models.g.cs Powers.cs BookCopies.cs PlayHooks.cs RoundHooks.cs "
    "ReactionHooks.cs FirstHit.cs DrawDestination.cs Actions/ResolveAction.cs Actions/Choices.cs "
    "Letters/Potions.cs Visuals/InkCues.cs Visuals/InkKnot.cs Visuals/KnotRibbon.cs "
    "Visuals/KnotCharms.cs Visuals/KnotAnchor.cs "
    "Checks/Contracts.cs Checks/TestModels.cs Checks/Desk.cs Checks/Commands.cs"
).split()
PROJECT = """config_version=5
[application]
config/name="KnotProbe"
config/features=PackedStringArray("4.5", "C#", "GL Compatibility")
run/main_scene="res://test.tscn"
[dotnet]
project/assembly_name="KnotProbe"
[display]
window/size/viewport_width=2
window/size/viewport_height=2
window/size/no_focus=true
window/size/borderless=true
window/size/initial_position_type=0
window/size/initial_position=Vector2i(-32000,-32000)
[rendering]
renderer/rendering_method="gl_compatibility"
"""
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
SCENE = """[gd_scene load_steps=2 format=3]
[ext_resource type="Script" path="res://Probe.cs" id="1"]
[node name="Probe" type="Node"]
script = ExtResource("1")
"""
IMPORT = """[remap]
importer="texture"
type="CompressedTexture2D"
[params]
compress/mode=0
mipmaps/generate=true
process/size_limit={limit}
detect_3d/compress_to=0
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--godot", type=Path, required=True, help="Godot 4.5.1 .NET executable")
    parser.add_argument("--renderer", default="gl_compatibility", choices=["gl_compatibility", "forward_plus"])
    args = parser.parse_args()
    godot = args.godot.resolve(strict=True)
    packages = godot.parent / "GodotSharp/Tools/nupkgs"
    if not (packages / "Godot.NET.Sdk.4.5.1.nupkg").is_file():
        parser.error("The Godot .NET 4.5.1 offline SDK was not found next to the executable.")
    work = Path(tempfile.mkdtemp(prefix="liubai-knot-probe-"))
    project = work / "test"
    icons = project / "Liubai/art/ui"
    icons.mkdir(parents=True)
    print(f"Knot probe: {work}", flush=True)
    config = '<configuration><packageSources><clear/><add key="local" value=' + quoteattr(
        str(packages)) + '/></packageSources></configuration>'
    for name, body in (("project.godot", PROJECT), ("KnotProbe.csproj", CS),
                       ("test.tscn", SCENE), ("NuGet.Config", config)):
        (project / name).write_text(body, encoding="utf-8")
    for f in [SRC / name for name in FILES] + [HERE / "Fixture.cs", HERE / "Probe.cs"]:
        shutil.copyfile(f, project / f.name)
    for name, source, target, limit in (("claw.png", "ui", "ui", 192), ("wing.png", "ui", "ui", 192),
                                        ("L01.png", "items", "items-small", 94)):
        item = icons.parent / target / name
        item.parent.mkdir(exist_ok=True)
        shutil.copyfile(SRC.parent / "art" / source / name, item)
        item.with_suffix(".png.import").write_text(IMPORT.format(limit=limit), encoding="utf-8")
    env = dict(os.environ, APPDATA=str(work), LOCALAPPDATA=str(work), DOTNET_CLI_HOME=str(work),
               DOTNET_CLI_TELEMETRY_OPTOUT="1", NUGET_PACKAGES=str(work / "packages"),
               DOTNET_CLI_UI_LANGUAGE="en-US",
               DOTNET_NOLOGO="1", DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE="true")

    def run(name, command):
        log = work / (name + ".txt")
        hidden = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
        startup = None
        if os.name == "nt":
            startup = subprocess.STARTUPINFO()
            startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
            startup.wShowWindow = 0
        with log.open("wb") as out:
            res = subprocess.run(command, cwd=project, env=env, stdout=out, stderr=subprocess.STDOUT,
                                 creationflags=hidden, startupinfo=startup, timeout=105)
        if res.returncode:
            raise RuntimeError(f"{name} failed. Read {log}\n" + log.read_text(errors="replace")[-3000:])

    run("compile", ["dotnet", "build", "KnotProbe.csproj", "--disable-build-servers"])
    run("import", [godot, "--headless", "--path", ".", "--log-file", work / "import.log", "--import"])
    # Keep the frame limit well beyond real-time UI timers on fast, offscreen GPUs.
    run("draw", [godot, "--path", ".", "--position", "-32000,-32000", "--resolution", "2x2",
                 "--audio-driver", "Dummy", "--rendering-method", args.renderer,
                 "--max-fps", "90", "--quit-after", "2700", "--log-file", work / "draw.log"])
    text = (work / "draw.log").read_text(encoding="utf-8", errors="replace")
    if "KNOT_OK" not in text or "ERROR:" in text or not (project / "knots.png").is_file():
        raise RuntimeError(f"Check {work / 'draw.log'}\n{text[-3000:]}")
    print(next(s for s in text.splitlines() if s.startswith("KNOT_OK")))
    print(f"Preview: {project / 'knots.png'}")


if __name__ == "__main__":
    main()
