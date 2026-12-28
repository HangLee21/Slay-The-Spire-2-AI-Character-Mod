"""Check the production texture hook with a real standalone Godot .NET SubViewport."""
import argparse
import hashlib
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import tempfile
from xml.sax.saxutils import quoteattr

HERE = Path(__file__).resolve().parent
PROTO = HERE.parents[1]
COMMON = runpy.run_path(str(PROTO / "Visuals/KnotChecks/check.py"))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--godot", required=True, type=Path)
    ap.add_argument("--pck", required=True, type=Path)
    ap.add_argument("--renderer", choices=("forward_plus", "gl_compatibility"), default="gl_compatibility")
    args = ap.parse_args()
    godot = args.godot.resolve(strict=True)
    pck = args.pck.resolve(strict=True)
    packages = godot.parent / "GodotSharp/Tools/nupkgs"
    if not (packages / "Godot.NET.Sdk.4.5.1.nupkg").is_file():
        ap.error("Godot .NET 4.5.1 offline packages are missing")
    root = Path(tempfile.mkdtemp(prefix="liubai-portrait-"))
    project = root / "project"
    project.mkdir()
    print(f"Portrait probe: {root}", flush=True)
    nuget = ('<configuration><packageSources><clear/><add key="local" value='
             + quoteattr(str(packages)) + '/></packageSources></configuration>')
    sdk = COMMON["CS"].replace("<PropertyGroup>",
        "<PropertyGroup><DefineConstants>$(DefineConstants);LIUBAI_RENDER</DefineConstants>")
    for name, body in (("project.godot", COMMON["PROJECT"].replace("KnotProbe", "PortraitProbe")),
                       ("PortraitProbe.csproj", sdk), ("NuGet.Config", nuget), ("test.tscn", COMMON["SCENE"])):
        (project / name).write_text(body, encoding="utf-8")
    hook = root / "mod"
    hook.mkdir()
    shutil.copyfile(PROTO / "Visuals/AilmentPortraits.cs", hook / "AilmentPortraits.cs")
    (hook / "NuGet.Config").write_text(nuget, encoding="utf-8")
    (hook / "LiubaiPortraitMod.csproj").write_text("""<Project Sdk="Microsoft.NET.Sdk">
    <PropertyGroup>
        <TargetFramework>net8.0</TargetFramework>
        <LangVersion>12</LangVersion>
        <Nullable>enable</Nullable>
        <ImplicitUsings>enable</ImplicitUsings>
        <NuGetAudit>false</NuGetAudit>
    </PropertyGroup>
    <ItemGroup>
        <Using Include="MegaCrit.Sts2.Core.Models" />
        <Reference Include="PortraitProbe" HintPath="../project/.godot/mono/temp/bin/Debug/PortraitProbe.dll" Private="false" />
        <PackageReference Include="GodotSharp" Version="4.5.1" />
    </ItemGroup>
</Project>""", encoding="utf-8")
    for f in [HERE.parent / "Contracts.cs", HERE / "NCard.cs",
              HERE / "Probe.cs", PROTO.parent / "design/ailments/cards.json"]:
        shutil.copyfile(f, project / f.name)
    env = dict(os.environ, APPDATA=str(root), LOCALAPPDATA=str(root), DOTNET_CLI_HOME=str(root),
               DOTNET_CLI_TELEMETRY_OPTOUT="1", NUGET_PACKAGES=str(root / "packages"),
               DOTNET_CLI_UI_LANGUAGE="en-US", DOTNET_NOLOGO="1", DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE="true",
               LIUBAI_PROBE_HOOK=str(hook / "bin/Debug/net8.0/LiubaiPortraitMod.dll"),
               LIUBAI_PROBE_PACK=str(pck), LIUBAI_DISABLE_AILMENT_PORTRAITS="0")

    def run(step, argv):
        log = root / f"{step}.txt"
        with log.open("wb") as fh:
            kwargs = {}
            if os.name == "nt":
                si = subprocess.STARTUPINFO()
                si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
                si.wShowWindow = 0
                kwargs.update(creationflags=subprocess.CREATE_NO_WINDOW, startupinfo=si)
            result = subprocess.run(argv, cwd=project, env=env, stdout=fh,
                                    stderr=subprocess.STDOUT, timeout=125, **kwargs)
        if result.returncode:
            raise RuntimeError(f"{step} failed at {log}\n{log.read_text(errors='replace')[-2600:]}")

    run("compile", ["dotnet", "build", "PortraitProbe.csproj", "--disable-build-servers"])
    run("compile-mod", ["dotnet", "build", hook/"LiubaiPortraitMod.csproj", "--disable-build-servers"])
    run("import", [godot, "--headless", "--path", ".", "--log-file", root / "import.log", "--import"])
    run("draw", [godot, "--path", ".", "--resolution", "2x2", "--position", "-32000,-32000",
                 "--audio-driver", "Dummy", "--rendering-method", args.renderer, "--max-fps", "60",
                 "--quit-after", "1800", "--log-file", root / "draw.log"])
    logs = (root / "draw.log").read_text(encoding="utf-8", errors="replace")
    screenshot = project / "portraits.png"
    if "PORTRAIT_OK" not in logs or "ERROR:" in logs or not screenshot.is_file():
        raise RuntimeError(f"Check {root/'draw.log'}\n{logs[-2600:]}")
    print(next(line for line in logs.splitlines() if line.startswith("PORTRAIT_OK")))
    print("PCK SHA256", hashlib.sha256(pck.read_bytes()).hexdigest())
    print("Preview:", screenshot)


if __name__ == "__main__":
    main()
