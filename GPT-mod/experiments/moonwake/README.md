# 留白 · 月落 v0.3.8

《月落》是从[潮生 v0.3.7](../highwater/README.md)分出的战斗特效试演。装入模组的资源只来自 art 与 scenes 文件夹。七张新原画均以留白现有卡面、角色和世界观为依据，保留生成的透明层与原始分辨率。卡面、角色战斗骨架、手部贴图、房间背景、选角、游戏结算与 v0.3.7 保持一致。实验脚本只写入独立副本。

## 表演和定位

| 牌 | 画与动作 | 查看细节 |
| --- | --- | --- |
| R26 白龙形态 | crown、plumes、reach。银结原有效果在前 414 毫秒折好纸船。新船沿同一船底离手，在水面接住龙息。龙脸作刚性旋转，眨眼由眼睑盖住瞳孔。颈部沿脊线铺鳞，翼肋有前后深度，鬃毛和龙须跟随转头。 | 看录像的第 38 到 45 帧，再看第 65 到 98 帧。正文中的帧号从零起算。 |
| R03 倾盆 | fountain、current。画中水桶绕两侧铜钉旋转，桶内水面按投影后的重力方向求交。流过桶口后，水纹、白沫和飞滴各有速度。 | 观察第 364、378、395 帧。全挡、零点能量或未收到有效命中时不铺水景。 |
| R04 溃堤 | breach、fountain、current、reach。两块断堤松动后石片抛落，水面先行，浪尖卷过主目标后落下。最远有效目标控制同一主浪，其余位置保留落水反馈。 | 第 513 帧能看到断口和浪腹，第 529 帧附近落地。调换敌人通知次序再试。 |
| R20 长夜将尽 | lock、reach。门轴固定，分段计算两扇门的透视、内侧厚度与地面阴影。日光随开启角度铺开。 | 看第 651、670、690 帧。 |
| R02 白虹贯日 | 继续用潮生的日轮和纸纹着色器。 | 第 220 帧便于核对两版动作和取景。 |

场景链从 highwater.gd 依次进入 moon_wave、moon_dragon、moon_gate、moon_brush，再复用潮生的 cataract 基类。文本与时间条只在离线录制中绘制。运行时每位角色独享一个舞台，保留最近六个有效落点，倾盆至多四条分流。后续出牌能接管演出，胜利、死亡与复活会清场。所有着色器动画使用战斗动作时间。没有用系统时钟、随机计时器或异步等待来推迟卡牌结算。

moon_brush.gd 中的坐标矩形对应各自原画的像素范围。修改图集布局时需同时修订枢轴、图集矩形和眼睑遮罩。着色器借 UV 横坐标的整数段标识材质，水流的两段纹理在接缝处交叉混合。普通几何绘制与纹理切换保持同一节点的前后顺序。角色与练习木桩在特效上层。

## 从潮生重建

请在本目录使用 PowerShell 7。先按[上一版步骤](../highwater/README.md)准备好 v0.3.7 临时源码和 release/Liubai。将 $previous 指向该临时 GPT-mod 目录。$GameDir、$BaseLibDll 指向本机游戏与 BaseLib，$Godot 和 $Renderer 分别指向同一套官方 4.5.1 的控制台程序与窗口程序，$FFmpeg 需要 libx264。使用 Python 3.11、NumPy、相容的 .NET SDK 及 Node。临时目录可能通过硬链接共享未变原图，源图应只读。

~~~powershell
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$env:PYTHONUTF8='1'
$wrk=Join-Path $env:TEMP ('liubai-moon-'+[guid]::NewGuid().ToString('N'))
$src=Join-Path $wrk 'GPT-mod'
$proto=Join-Path $src 'prototype'
$pack=Join-Path $wrk 'release/Liubai'
$old=Join-Path (Split-Path -Parent $previous) 'release/Liubai'
python -B ./stage.py $previous $src new
python -B "$src/design/check_design.py"
python -B "$src/design/art/check_art.py" --all
dotnet run --project "$proto/Checks/Checks.csproj" -c Release
dotnet run --project "$proto/PortraitChecks/PortraitChecks.csproj" -c Release
dotnet run --project "$proto/CueChecks/CueChecks.csproj" -c Release
node "$proto/Checks/compare.cjs"
node "$proto/Checks/compare_lines.cjs"
& "$proto/compile.ps1" -GameDir $GameDir -BaseLibDll $BaseLibDll -OutputPath $pack
python -B ./verify_source.py $previous $wrk
python -B "$proto/Pack/pack.py" --godot $Godot --output $pack
python -B "$proto/Pack/pack.py" --godot $Godot --output $pack --verify-only *> "$wrk/mount.log"
& "$proto/check_build.ps1" -BuildPath $pack *> "$wrk/binary.log"
python -B "$proto/MotionChecks/check.py" --godot $Godot --pck "$pack/Liubai.pck" --negative-controls *> "$wrk/motion.log"
./rehearse.ps1 -Godot $Renderer -Work $wrk -Build $pack -Previous $old -Prototype $proto -FFmpeg $FFmpeg
$studio=Join-Path $wrk 'movie-studio'
Copy-Item -LiteralPath ./inventory.gd -Destination $studio
& $Godot --headless --path $studio --script res://inventory.gd --quit-after 6 -- "$old/Liubai.pck" "$wrk/v037.json" v037
& $Godot --headless --path $studio --script res://inventory.gd --quit-after 6 -- "$pack/Liubai.pck" "$wrk/v038.json" v038
python -B ./verify_motion.py $wrk $FFmpeg
python -B ./publish.py $wrk "$wrk/v037.json" "$wrk/output"
~~~

stage.py 的 sync 模式可把更新的场景与同名原画同步到已有的 v0.3.8 临时副本。若更换图集清单，请使用全新副本，导入清单在 new 模式生成。loose 模式只供草稿预览。成品录制需要干净的 movie-studio 工程目录，两个版本分别从已构建的 PCK 加载，FFmpeg 只接收本机环回地址传送的帧。输出目录包含[试用说明](guide.md)、无声演示、单文件 HTML、关键帧、模组 ZIP 与校验记录。

## 已检查的范围

- verify_source.py 比较两个源码目录里的 C# 与模组声明。只有程序集版本号、模组版本与说明变化。inventory.gd 在两个进程内逐项比较原画、导入结果和脚本，新增图集由文件名与内容同时核验。
- preview.gd 驱动实际战斗节点和 AnimationPlayer。测试覆盖 30、60、120、144 Hz，六种分辨率、正反站位、缩放、暂停、速度变化、三目标通知次序、攻击打断和离场。几何开销是离线构建时间，不能用来推算游戏帧率。
- check_frames.py 比较两次 Direct3D 12 抽帧与隐藏特效的对照，并检查 OpenGL 抽帧。verify_motion.py 解码两段录像，抽查五个画面与编码前的差异，检查宽屏、4∶3 边缘和关键动作段落的帧间变化。
- 游戏内层级、其他模组叠加、实际出牌间隔和联机表现仍需实战核对。此流程不部署到游戏，不读写存档。
