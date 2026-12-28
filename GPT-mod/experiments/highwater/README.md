# 留白 · 潮生 v0.3.7

[看两版](../../outputs/01a2b030-759f-7ff0-b2a3-fcf665cf1a74/潮生试演/潮生对照.html)　·　[试用说明](../../outputs/01a2b030-759f-7ff0-b2a3-fcf665cf1a74/潮生试演/试用说明.md)

在[回翼 v0.3.6](../wingbeat/README.md)的源码副本上工作。这里只给五张牌加战斗演出。保留原动作的手脚接触、受击位置、结算和等待时间。主工程、Steam 和存档都不参与写入。

## 接线

- stage.py 核对版本并把信号接到 combat.gd。新节点是 Puppet 的第一个子节点，沿用当前战斗画布。相对于角色脚下定位，抵消攻击前扑，按屏幕方向和大小布景。竖向边缘由 tide_light.gdshader 淡出。场景不占输入焦点。
- highwater.gd 只读出牌、升级和受击信号。R20/R26 由出牌信号起景，R02/R03/R04 等到有未被格挡的命中才展开。位置只存数值。多目标同拍只加一重，最近六个落点和最多四支水流。受击或接下一张普通牌时收景，换下一张特殊牌直接换景。死亡、复活和胜利时清空。
- river_pen.gd 复用原画笔和三角索引。horizon.gd 绘制桥、门、日出和倒影。river_dragon.gd 分开控制龙颈、龙首、眼睑、须发和船。cataract.gd 负责三种命中演出。没有为等待动画追加战斗命令。
- preview.gd、demo_stage.gd 和 compare.html 仅供离线录制。演示从完成的 PCK 取战斗场景和练习素材。旧版与新版共用输入，命中时刻为录制脚本指定。检查动作时对相机缩放、多人可能出现的反向站位、同帧多目标、零费 X、全挡、无效通知、暂停、加速与动作中断施压。实际联机和战斗房间层级仍需实机检查。

## 重建

按上版说明先准备 v0.3.6 的 GPT-mod 临时源码目录和 release/Liubai。使用 Windows PowerShell 7、Python 3.11 加 NumPy、.NET 8 或更高版本的兼容 SDK、Node、Godot 4.5.1 和带 libx264 的 FFmpeg。在本目录运行。$previous 指向回翼临时源码。$GameDir 和 $BaseLibDll 是本机游戏及依赖。$Godot 指向控制台版，$Renderer 指向同版本的窗口版程序，$FFmpeg 指向编码器。请保持两个工程的源图只读，临时副本可能共用硬链接。

~~~powershell
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$env:PYTHONUTF8='1'
$wrk=Join-Path $env:TEMP ('liubai-tide-'+[guid]::NewGuid().ToString('N'))
$src=Join-Path $wrk 'GPT-mod'
$proto=Join-Path $src 'prototype'
$pack=Join-Path $wrk 'release/Liubai'
$old=Join-Path (Split-Path -Parent $previous) 'release/Liubai'
python -B ./stage.py $previous $src
python -B "$src/design/check_design.py"
python -B "$src/design/art/check_art.py" --all
dotnet run --project "$proto/Checks/Checks.csproj" -c Release
dotnet run --project "$proto/PortraitChecks/PortraitChecks.csproj" -c Release
node "$proto/Checks/compare.cjs"
node "$proto/Checks/compare_lines.cjs"
dotnet run --project "$proto/CueChecks/CueChecks.csproj" -c Release
& "$proto/compile.ps1" -GameDir $GameDir -BaseLibDll $BaseLibDll -OutputPath $pack
python -B "$proto/Pack/pack.py" --godot $Godot --output $pack
python -B "$proto/Pack/pack.py" --godot $Godot --output $pack --verify-only *> "$wrk/mount.log"
& "$proto/check_build.ps1" -BuildPath $pack *> "$wrk/binary.log"
python -B "$proto/MotionChecks/check.py" --godot $Godot --pck "$pack/Liubai.pck" --negative-controls *> "$wrk/motion.log"
./rehearse.ps1 -Godot $Renderer -Work $wrk -Build $pack -Previous $old -Prototype $proto -FFmpeg $FFmpeg
Copy-Item ../portrait/inventory.gd "$wrk/clean"
& $Godot --headless --path "$wrk/clean" --script res://inventory.gd --quit-after 6 -- "$old/Liubai.pck" "$wrk/v036.json"
& $Godot --headless --path "$wrk/clean" --script res://inventory.gd --quit-after 6 -- "$pack/Liubai.pck" "$wrk/v037.json"
python -B ./publish.py $wrk "$wrk/v036.json" "$wrk/output"
~~~

rehearse.ps1 加 -CheckOnly 可单测动作。脚本使用新的临时 clean 目录，视频编码时只连本机环回地址。若只修改场景文件，可用 stage.py 的 sync 模式同步到同一试验副本，重新打包。publish.py 校验贴图与脚本差异、录像帧数、检查结果和压缩包内容。中文说明与手记另行维护。
