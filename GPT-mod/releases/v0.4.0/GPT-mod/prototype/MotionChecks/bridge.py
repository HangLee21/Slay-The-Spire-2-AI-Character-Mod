"""Exercise the actual C# to GDScript calls in independent Godot .NET 4.5.1.
Only the game room, ownership and card models are stand-ins. No game DLLs or saves are loaded.
"""
from pathlib import Path
from xml.sax.saxutils import quoteattr
import argparse
import json
import os
import shutil
import subprocess
import tempfile
import hashlib

HERE = Path(__file__).resolve().parent
PROJECT = """config_version=5
[application]
config/name="LiubaiBridge"
config/features=PackedStringArray("4.5", "C#","GL Compatibility")
run/main_scene="res://probe.tscn"
[dotnet]
project/assembly_name="LiubaiBridge"
[rendering]
renderer/rendering_method="gl_compatibility"
"""
SCENE = """[gd_scene load_steps=2 format=3]
[ext_resource type="Script" path="res://Probe.cs" id="1"]
[node name="Probe" type="Node"]
script = ExtResource("1")
"""
CSPROJ = """<Project Sdk="Godot.NET.Sdk/4.5.1">
  <PropertyGroup>
    <TargetFramework>net8.0</TargetFramework>
    <EnableDynamicLoading>true</EnableDynamicLoading>
    <LangVersion>12</LangVersion>
    <Nullable>enable</Nullable>
    <NuGetAudit>false</NuGetAudit>
  </PropertyGroup>
</Project>"""


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--godot", type=Path, required=True, help="Godot .NET 4.5.1 console binary")
    cli.add_argument("--pck", type=Path, required=True)
    cli.add_argument("--output", type=Path, help="Save the two native runs as JSON")
    args = cli.parse_args()
    godot = args.godot.resolve(strict=True)
    package = args.pck.resolve(strict=True)
    feed = (godot.parent/"GodotSharp/Tools/nupkgs").resolve(strict=True)
    if not (feed/"Godot.NET.Sdk.4.5.1.nupkg").is_file():
        cli.error("Need Godot .NET 4.5.1 with its official offline packages")
    dotnet = shutil.which("dotnet")
    if not dotnet:
        cli.error("Need a .NET 8 SDK")
    cards = HERE.parents[1]/"design/data/cards.json"
    with tempfile.TemporaryDirectory(prefix="liubai-bridge-") as folder:
        root = Path(folder)
        # Keep NuGet and engine writes out of both the game and source tree.
        env = {**os.environ, "DOTNET_CLI_HOME":folder,"NUGET_PACKAGES":str(root/"packages"),
               "DOTNET_CLI_TELEMETRY_OPTOUT":"1","DOTNET_NOLOGO":"1"}
        (root/"NuGet.Config").write_text(
            '<configuration><packageSources><clear/><add key="Godot" value='+quoteattr(str(feed))+
            '/></packageSources></configuration>', encoding="utf-8")
        for file, content in [("project.godot",PROJECT),("probe.tscn",SCENE),("LiubaiBridge.csproj",CSPROJ)]:
            (root/file).write_text(content,encoding="utf-8")
        for name in ("Room.cs","Probe.cs"):
            shutil.copyfile(HERE/(name+".in"),root/name)
        for name in ("InkMotion.cs","InkCues.cs"):
            shutil.copyfile(HERE.parent/"Visuals"/name,root/name)

        def run(*argv):
            startup = None
            if os.name=="nt":
                startup=subprocess.STARTUPINFO()
                startup.dwFlags|=subprocess.STARTF_USESHOWWINDOW
                startup.wShowWindow=0
            p = subprocess.run(argv, cwd=folder, env=env, capture_output=True, encoding="utf-8",
                               errors="replace", startupinfo=startup,timeout=100)
            text = p.stdout+"\n"+p.stderr
            if p.returncode or "ERROR:" in text or "BRIDGE_FAILED" in text or "leaked" in text:
                raise SystemExit(text[-3800:])
            return text

        run(dotnet,"build","LiubaiBridge.csproj","-c","Debug","-v:q","--nologo")
        result = []
        for isolated in [True,False]:
            mode = ["--headless"] if isolated else ["--rendering-method","gl_compatibility","--rendering-driver","opengl3"]
            output=run(godot,"--path",".","--audio-driver","Dummy","--position","-32000,-32000",
                       "--resolution","64x64","--disable-vsync","--max-fps","90","--accessibility","disabled",
                       "--log-file",str(root/"probe.log"),"--quit-after","400",*mode,"--",package,cards)
            row=next((line for line in output.splitlines() if line.startswith("BRIDGE_OK ")),None)
            if row is None:
                raise SystemExit(output[:2000])
            data=json.loads(row[10:])
            if (data["headless"]!=isolated or data["count"]!=93 or data["attacks"]!=34
                    or data["powers"]!=19 or data["dragons"]!=1):
                raise SystemExit("Missing cards or wrong display server")
            print(row,flush=True)
            result.append(data)
        with package.open("rb") as f:
            sha=hashlib.file_digest(f,"sha256").hexdigest()
        if args.output:
            args.output.write_text(json.dumps({"scope":"Godot .NET 4.5.1. Real C# motion, callbacks, native nodes and GDScript. Simulated game entities and damage.",
                "pck_sha256":sha,"runs":result},indent=2)+"\n",encoding="utf-8")


if __name__=="__main__":
    main()
