# 留白战斗动作检查

需 Python 3.11 以上、.NET 8 SDK 和官方 Godot 4.5.1 控制台程序。在项目根目录执行，将第一行换成本机的 Godot 路径。

~~~powershell
$godot = 'E:\Tools\Godot_v4.5.1-stable_win64_console.exe'
$pck = (Get-ChildItem -Path 'GPT-mod/outputs/*/*/原型测试/Liubai/Liubai.pck' -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
python -B GPT-mod/prototype/MotionChecks/check.py --godot $godot --pck $pck --negative-controls --record
~~~

程序只读原型源码和现有资源包。先由 Godot 读取 18 张姿势的实际尺寸，再把原样的 InkMotion.cs 与记录器一起编译，执行 Attach，记录它创建的轨道、节拍、循环和回待机设置。最后在独立 Godot 工程中挂载同一份包，用原生 AnimationPlayer 驱动 battle.tscn。记录器只接收 C# 调用参数，不负责模拟播放。

## 银白版的动作、互动与命中

- [骨骼测量说明](rig.md)及 [rig.gd](rig.gd) 读取实际场景。30、60、120 Hz 共 6,760 步，含 30 次打断、同名重播、倒地保持、复活与镜像。待机三档均无全身静止的相邻帧。60 Hz 采样中探爪接扫尾最多后撤 8 个单位，双手中心在攻击、扫尾和连击中最小相距约 21.5 个单位。另测 12 次快速收招再出手，双手中心最小间距约 18.3 个单位。
- [harbor.gd](harbor.gd) 在 6 种布局里共测 72 次点击，检查纸船起降、脸、翼、腰结、界面避让和切回重置。累计推进 2,004 步。
- [signals.gd](signals.gd) 在挂载后的战斗场景逐张发出演出输入，检查 93 张牌，其中 34 张攻击、19 张能力。九类命中形状和完全格挡都覆盖镜像、偏移、零缩放、无效目标、命中节点的销毁和数量上限。游戏侧的通知参数另见 [CueChecks](../CueChecks/README.md)。
- [reel.gd](reel.gd) 和 [practice.gd](practice.gd) 共同组成独立试招程序。它读取同一个资源包和 C# 记录器的轨道。数字键触发十个动作或十张示例牌，Tab 换场，空格重播，左右翻牌。木桩试牌时，按 D 直达《白龙形态》，按 B 切换格挡，按 Q 切换上回合的结。能力牌不解结，B 和 Q 在这类牌上停用。
- [cadence.gd](cadence.gd) 在单独的 2560 × 1440 视口以 120 帧上限运行，按实际时钟统计绘制提交间隔，动作段额外注入 8 次命中。它不统计显示器、系统合成器、其他模组或真实对局的帧率。

### 练习庭里看什么

《白龙形态》沿用强化动作。展开六瓣结时，双角从银白侧影里先后升起，白龙低头看船，船头的金色映到下颌。[变身笔触](../Visuals/scenes/verses.gd)跟随角色腰部和动作时间，414 毫秒时收尽。普通和升级各取 12 个时刻，与同姿势的《晨练》比较，核对双角、金船、脸部留空、暂停重绘和回待机。出牌时木桩不会挨打。之后解结的群伤和格挡由战斗规则结算。

木桩只播放命中节拍。表中示例按一个目标、无额外效果计算。

| 牌 | 练习条件 | 命中段数 |
| --- | --- | ---: |
| 白虹贯日 | 木桩没有易伤 | 3 |
| 倾盆 | X 取 3，解结数只影响每段伤害 | 3 |
| 溃堤 | 当回合获得过 1 次格挡，仍有格挡 | 2 |
| 旧誓 | 消耗堆为空 | 1 |
| 追问、万籁俱寂 | 平时各 1 段。分别切到续写、转意再看 | 2 |

## 从 C# 到实际绘图节点

独立检查可再加 [Godot 4.5.1 的 .NET 发行包](https://godotengine.org/download/archive/4.5.1-stable/)。完整解压，保留随附的 GodotSharp/Tools/nupkgs。测试工程临时创建，只从这份本地包源还原，目标框架为 net8.0。使用图形驱动，不需要开启游戏。

~~~powershell
$mono = 'E:\Tools\Godot_v4.5.1-stable_mono_win64\Godot_v4.5.1-stable_mono_win64_console.exe'
python -B GPT-mod/prototype/MotionChecks/bridge.py --godot $mono --pck $pck
~~~

[bridge.py](bridge.py) 直接编译 InkMotion.cs 与 InkCues.cs。测试用的 [Room.cs.in](Room.cs.in) 提供房间、出牌者和伤害数据，[Probe.cs.in](Probe.cs.in) 把调用发给挂载包内的真实节点。动画播放器、变换、参数转换、牌号和笔触由 Godot 与实际演出源码处理。两条 BRIDGE_OK 分别记录无图形和图形运行。图形模式每张攻击牌模拟普通命中、转移到另一目标后完全格挡和致死命中。每份结果分发两次，绘图必须只发生一次。无图形时不应生成命中节点。

同名动作重播时不能只比较动画进度。连续两张牌可能都在 188 毫秒取样，导致旧笔触残留。骨骼脚本现在结合播放开始信号与待用牌号识别重播。signals.gd 还验证了旧动作播放时不会抢先消费新牌号。

## 原始时间轴与备用立绘

- 12 个动作、88 个节拍、62 个姿势键。按每秒 30、60、120 帧的时间步长推进，合计采样 5,675 次，含 152 次节拍前后各半毫秒的检查。这里的帧率是测试步长。
- 足点与阴影的最大位置误差均低于 0.001 像素。每张原画从底部向上找连续四个不透明度至少一半的像素，扣除起跳高度后，最大落地差为 2.0544 像素，出现在探爪触掌时。判定上限为 3 像素。
- 待机与放松共循环 12 次。受击等动作连续打断 8 次后，跌坐姿势保持到检查结束，复活后回到待机。另验了 35 次切换首帧与 5 组同帧连发，包含 83 和 125 毫秒的大步长。眨眼边界有 7 个浮点时刻按微秒取整后核对，全部匹配。
- --negative-controls 在临时副本里分别改坏探爪偏移、尾击阴影、拢翼时间和死亡后的跳转。四次都按预期报错。--record 仅在整轮通过后更新本目录的 last-run.json，包含源码和包的 SHA256。临时文件留在命令显示的 Scratch 路径。

未调用游戏或 BaseLib，未载入模组 DLL。该检查覆盖原生节点播放与几何位置。实际游戏能否触发动作、伤害与画面同步、多人遮挡、实机流畅度仍需进游戏确认。

## 重建练习庭

把上文的 Scratch 目录作为 $work。在单独目录 $demo 下建 Stage，放入上文记录的 tracks.json、这里的 reel.gd 和 practice.gd，以及 design/data/cards.json。原型测试/Liubai/Liubai.pck 与 Stage 目录都放在 $demo 下。窗口按 16∶9 等比缩放，使用 Godot 4.5.1 自带的 OpenGL 兼容渲染。

~~~powershell
$stage = Join-Path $demo 'Stage'
New-Item -ItemType Directory -Path $stage -Force | Out-Null
Copy-Item -LiteralPath 'GPT-mod/prototype/MotionChecks/reel.gd','GPT-mod/prototype/MotionChecks/practice.gd','GPT-mod/design/data/cards.json',(Join-Path $work 'tracks.json'),(Join-Path $work 'project.godot') -Destination $stage
& $godot --headless --path $stage --script res://reel.gd -- --test
& $godot --path $stage --rendering-method gl_compatibility --audio-driver Dummy --script res://reel.gd -- --live
~~~

独立录制参数为 --film、PCK 路径、tracks.json 路径和已存在的输出目录。共 2,610 帧、1600 × 900、60 Hz、无声。录制在本地生成约 11.3 GB 的临时 RGB24 数据，按需用 FFmpeg 编为 60 fps。--shots 仅输出 29 张审核帧。[atlas.gd](atlas.gd) 和 [portrait.gd](portrait.gd) 可以单独输出姿势、命中和立姿对照。

## 另存动作翻页册

翻页册只显示兼容用的静态姿势和位置轨道。银白版动画和命中特效请用上面的原生练习庭。

完成上面的检查后，可在同一环境里另存单文件网页。下面两个示例都复用上文的 $godot 和 $pck。文件由本次的 C# 轨道、Godot 读出的导入纹理及浏览器播放器组成。打开生成的 HTML 就能查看，无需额外服务器。

~~~powershell
$book = Join-Path $PWD '留白-动作翻页册.html'
python -B GPT-mod/prototype/MotionChecks/check.py --godot $godot --pck $pck --flipbook $book
python -B GPT-mod/prototype/MotionChecks/check.py --godot $godot --pck $pck --verify-flipbook $book
~~~

[导出脚本](flipbook.gd)挂载同一份 PCK，用记录器的动作数据装配战斗场景。每个动作从第 0 毫秒起，取到最后一个完整毫秒，合计 15,000 组位置，包含 62 次姿势切换或设定首帧。直接向 AnimationPlayer 查询当前贴图、锚点、相对位置与阴影，核验它们和源轨道相符。浏览器按时间查表。缩放、剪影、半透明前后帧和放大镜只影响预览。[页面脚本](flipbook.js)不会根据武器、目标或游戏伤害重算位置。

[构建器](flipbook.py)核对图数、时长、落点和关键时刻，再将数据、图像和程序嵌入一页。若已有同名但内容不同的文件，先核对版本再追加 --replace-flipbook。验证命令会重新采样并逐字节对比。页面末尾的 #Combo-460 可直接打开连击里的第二次命中，#Guard-87 可直达合翼。画册内附版本、PCK 和时间轴源码的 SHA256。

桌面版浏览器以本机回环地址打开最终 HTML 后，还可用 Playwright CLI 的 run-code --filename 指向 [test_flipbook.js](test_flipbook.js)。本轮测试覆盖 12 个动作、62 个姿势按钮、24 个跳转点、逐毫秒移动、循环、停帧、说明对话框和 320 至 1680 像素的九种窗口宽度。六类画面取样均有可见差别，浏览器未报错。实际手指触控、设备像素比、游戏速度和实机触发仍待确认。
