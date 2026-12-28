# 留白 · 双结 v0.5.2

[下载模组](https://github.com/HangLee21/Slay-The-Spire-2-AI-Character-Mod/releases/download/characters-1/Liubai-v0.5.2.zip) · [攻防动作与验证范围](动作说明.md) · [卡面定稿](../v0.5.0/卡面定稿/说明.md)

v0.5.0 固定了双结的代码与完整资源底稿。v0.5.1 换上 18 张复审定稿，v0.5.2 继续沿用这套卡面，只覆盖四份动作脚本。源码目录内保留旧版清单。当前版本清单位于 [Liubai.json](Liubai.json)。

## 从仓库根目录构建

开发时使用 Windows、PowerShell 7、.NET SDK 8 或更高版本、Python 3.11、Godot 4.5.1，搭配游戏 v0.115.0 和 BaseLib 3.4.10。先将前三个路径改成对应的本机路径。生成文件写到临时目录，脚本不会启动游戏。

~~~powershell
$game = 'D:\SteamLibrary\steamapps\common\Slay the Spire 2'
$baseLib = 'D:\ModTools\BaseLib.dll'
$godot = 'D:\ModTools\Godot_v4.5.1-stable_win64_console.exe'
$src = 'GPT-mod/releases/v0.5.0/GPT-mod/prototype'
$rev = 'GPT-mod/releases/v0.5.2'
$out = Join-Path $env:TEMP "liubai-build-$([guid]::NewGuid())/Liubai"
& "$src/compile.ps1" -GameDir $game -BaseLibDll $baseLib -OutputPath $out
if ($LASTEXITCODE) { throw 'DLL build failed' }
Copy-Item -LiteralPath "$rev/Liubai.json" -Destination $out -Force
python -B "$rev/pack_final.py" --godot $godot --output $out
if ($LASTEXITCODE) { throw 'Resource build failed' }
python -B "$rev/pack_final.py" --godot $godot --output $out --verify-only
~~~

输出目录中的 DLL、JSON、PCK 构成完整模组。修改动作可直接编辑 [scenes](scenes)。运行 `make.py` 会从旧版重新生成这四个文件，覆盖直接编辑的内容。

## 旧版复核

`retest.py` 为发行包对照测试，另外需要相邻 v0.5.1 和 v0.5.2 两套二进制包，按各版的 `联机版/Liubai` 目录放置。更新留白脚本用于原开发机的固定安装路径，其他电脑请按上面的方式定位自己的目录。
