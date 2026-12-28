# 留白 · 回翼 v0.3.6

本目录保存战斗动作试验。以 ../portrait 产生的 v0.3.5 工程为基准，保留选角、牌池、数值和战斗时序。原 prototype 及 Steam 安装均无需改动。

## 接入方式

- visuals/WingCues.cs 在获取格挡前接入当前留白节点。以实际 BlockChanged 和角色的格挡余额更新姿势。只看敌方造成、确实挡住了一部分的来击。实际承伤者、替换皮肤、退出场景、重复通知和死亡都有单独检查。钩子只发送画面信号，不操作战斗命令。
- scenes/ward.gd 处理护翼、接触、卸力、破防、出招前的转肩，以及换气和换鳞的上肢动作。火花留在接触点，最多保留四组，死亡和复活时清理。scenes/combat.gd 将姿势混入原骨架，scenes/verses.gd 绘制两张回能牌的专属细节。
- stage.py 在新工程接入源码以及 tests/WingSpec.cs。源图可能与临时工程共享硬链接，不要对临时图像原地写入。preview.gd 与 demo_stage.gd 仅供演示，木人、来击和底部栏不进入模组。

## 重现检查

先按 ../portrait/README.md 准备 v0.3.5 源码与已验证的 publish/Liubai。以 PowerShell 7 在本目录运行下列命令。设置 $previous 为其 GPT-mod 根目录，$GameDir、$BaseLibDll、$Godot 为本机游戏目录、BaseLib.dll 和 Godot 4.5.1 控制台路径。$Renderer 为同版非控制台 Godot 程序，$FFmpeg 为含 libx264 的编码器路径。使用 Python 3.11 或更新版本。所有步骤都在新建临时目录操作。

~~~powershell
$env:PYTHONUTF8 = '1'
$wrk = Join-Path $env:TEMP ('liubai-wing-' + [guid]::NewGuid().ToString('N'))
$src = Join-Path $wrk 'GPT-mod'
$proto = Join-Path $src 'prototype'
$pack = Join-Path $wrk 'release/Liubai'
$old = Join-Path (Split-Path -Parent $previous) 'publish/Liubai'
python -B ./stage.py $previous $src
python -B "$src/design/art/check_art.py" --all
python -B "$src/design/check_design.py"
dotnet run --project "$proto/Checks/Checks.csproj" -c Release *> "$wrk/game.log"
dotnet run --project "$proto/PortraitChecks/PortraitChecks.csproj" -c Release *> "$wrk/faces.log"
node "$proto/Checks/compare.cjs" *> "$wrk/cross.log"
node "$proto/Checks/compare_lines.cjs" *> "$wrk/rounds.log"
dotnet run --project "$proto/CueChecks/CueChecks.csproj" -c Release *> "$wrk/cues.log"
& "$proto/compile.ps1" -GameDir $GameDir -BaseLibDll $BaseLibDll -OutputPath $pack *> "$wrk/compile.log"
python -B "$proto/Pack/pack.py" --godot $Godot --output $pack
python -B "$proto/Pack/pack.py" --godot $Godot --output $pack --verify-only *> "$wrk/mount.log"
& "$proto/check_build.ps1" -BuildPath $pack *> "$wrk/binary.log"
python -B "$proto/MotionChecks/check.py" --godot $Godot --pck "$pack/Liubai.pck" --negative-controls *> "$wrk/motion.log"
./rehearse.ps1 -Godot $Renderer -Work $wrk -Build $pack -Previous $old -Prototype $proto -FFmpeg $FFmpeg
~~~

只测动作时给 rehearse.ps1 加上 -CheckOnly，可省去 -Previous 和 -FFmpeg。重复运行应换新的工作目录并用 -TrackPath 指定 motion.log 中 Scratch 目录下的 tracks.json。

完整演示用 D3D12、独立的 OpenGL 兼容检查、无声 60 fps 和 1280 × 720 画面。录制时在 127.0.0.1 临时端口传输原始帧给 FFmpeg。对 26 张画面先核验文件是否相同，若有差异再由 FFmpeg 解码检查像素。每帧最多允许 16 个 RGB 通道分量相差 1 个色阶，实际差异写入验证记录。30、60、120 和 144 fps 的切换测试只度量同一时刻更换动作造成的瞬时位置差，不是显卡实测帧率。

## 核对包体

变量 $oldRelease 指向包含 v0.3.5 试用压缩包与 SHA256SUMS.txt 的目录，$drop 是新的输出目录。使用两个独立 Godot 进程防止同名资源缓存相互覆盖。

~~~powershell
$inv = Join-Path $wrk 'inventory'
New-Item -ItemType Directory -Path $inv | Out-Null
Copy-Item -LiteralPath '../portrait/inventory.gd',"$wrk/clean/project.godot" -Destination $inv
& $Godot --headless --path $inv --script res://inventory.gd --quit-after 6 -- "$old/Liubai.pck" "$wrk/v035.json"
& $Godot --headless --path $inv --script res://inventory.gd --quit-after 6 -- "$pack/Liubai.pck" "$wrk/v036.json"
python -B ./publish.py $previous $src $pack $wrk $drop $oldRelease $FFmpeg
~~~

publish.py 比较贴图和脚本、核对导出包及检查日志，生成视频、动作帧、离线对照页、验证记录和只含 DLL、JSON、PCK 的试用包。图文说明、对照页截图和最终目录校验清单另存于交付目录。没有实际进游戏时不要把这些结果写作实机测试。
