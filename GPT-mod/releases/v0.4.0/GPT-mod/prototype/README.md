# 留白 · 云回正式版 v0.4.0

[离线试玩入口](../../../../留白-初见.html)　[程序检查](Checks/README.md)　[接口复核](Checks/接口复核.md)　[资源验包](Pack/README.md)　[实机验收表](实机验收.md)

程序和资源可以独立构建。下面的构建与测试命令均不需要运行游戏。本次编译以 Windows x64 的 0.115.0、构建 5b7e59a8 为准，另需 BaseLib 3.4.10。本次的 .NET 8.0.300 SDK 提供 C# 12 编译器，目标框架 .NET 9 的运行库引用来自游戏随附程序集。Harmony 与 GodotSharp 也只作本机引用。资源导入用[官方 Godot 4.5.1 stable](https://godotengine.org/download/archive/4.5.1-stable/) 的控制台程序。

## 从工作区构建

从本次发布的 releases/v0.4.0 目录运行。把前三个变量改到实际文件所在位置。建议用 PowerShell 7.2 以上、Python 3.11 以上和已装 .NET SDK 的环境。无需安装库到游戏里。资源构建和逻辑检查的细节见上面四份说明。

~~~powershell
$game = 'D:\SteamLibrary\steamapps\common\Slay the Spire 2'
$base = 'D:\ModTools\BaseLib\BaseLib.dll'
$godot = 'D:\ModTools\Godot_v4.5.1-stable_win64_console.exe'
$out = Join-Path $PWD 'Liubai-check'
$dest = Join-Path $out '原型测试\Liubai'
python -B .\GPT-mod\design\check_design.py
python -B .\GPT-mod\prototype\generate.py --check
dotnet run --project .\GPT-mod\prototype\Checks\Checks.csproj --configuration Release
node .\GPT-mod\prototype\Checks\compare.cjs
node .\GPT-mod\prototype\Checks\compare_lines.cjs
dotnet run --project .\GPT-mod\prototype\CueChecks\CueChecks.csproj --configuration Release
dotnet run --project .\GPT-mod\prototype\LetterChecks\LetterChecks.csproj --configuration Release
node .\GPT-mod\prototype\LetterChecks\compare.cjs
& .\GPT-mod\prototype\compile.ps1 -GameDir $game -BaseLibDll $base -OutputPath $dest
python -B .\GPT-mod\prototype\Pack\pack.py --godot $godot --output $dest
& .\GPT-mod\prototype\check_build.ps1 -BuildPath $dest
python -B .\GPT-mod\prototype\Pack\pack.py --godot $godot --output $dest --verify-only
python -B .\GPT-mod\design\release.py --output $out --game-only
python -B .\GPT-mod\design\release.py --output $out --game-only --verify-only
python -B .\GPT-mod\prototype\MotionChecks\check.py --godot $godot --pck (Join-Path $dest 'Liubai.pck') --negative-controls
~~~

各命令应逐项通过后再继续。检查生成文件过期时，先复核 design/data 与各项数值，把 generate.py 的 --check 去掉即可重新生成，再核对差异。资源或归档已存在且确需更新时才给对应打包命令加 --replace。打包脚本仅创建交付文件，保存测试程序、画稿与工程源码的工作区请单独保留。

## 测试包结构

~~~text
mods/
  Liubai/
    Liubai.json
    Liubai.dll
    Liubai.pck
~~~

这是**准备实机验收时**的目录结构。应在独立测试配置中另备与游戏版本匹配的 BaseLib。请勿用正式进行中的存档做首次加载。测试完退出游戏后再停用，已带有新角色、奖励或附魔的存档需保留匹配版本。样包不会携带原版图、程序集、音频或其他模组。

## 银痕与青翼

爪结用珠扣下三道银痕表示，翼结保留青翼。留白待机时收手，进攻时探爪，快速连击会过渡到下一次起手。[银绦双结](Visuals/KnotCharms.cs)的大结显示上回合的爪或翼。小结只在有收笔预告时出现，随银绳轻摆。[摆放逻辑](Visuals/KnotAnchor.cs)依据本地角色与战斗界面的实际坐标选取空位。[离屏检查](Visuals/KnotChecks/README.md)覆盖悬停、遮挡和解结前后状态。[练习庭](Visuals/KnotChecks/Stage/README.md)还可以按每秒 60 次采样检查 12 段动作的轮廓，录制出招、收手、换结的动画。

## 收笔与终盘

三费稀有能力 R26 从变身后第一个结开始成长。变身后第 N 次解结时，续写给每名敌人 3×N（升级 4×N）点固定伤害，转意给 2×N（升级 3×N）点格挡。每次只得一项。[全池复盘](../留白-全池复盘.html)按本机原版和上一版牌文逐张对照。[白龙形态检查](Checks/PayoffChecks.cs)覆盖变身前历史、空过时留爪、叠层及固定伤害。解结计数和预告使用同一玩家的战斗状态，界面只给本地玩家绘制。用[独立场景](Visuals/KnotChecks/README.md)复核中英文字宽、让位和鼠标穿透。

## 原生状态与诅咒

[显示层](Visuals/AilmentPortraits.cs)只替换本地留白持有的 36 种原生牌。使用独立的 38 幅[插画](../留白-状态与诅咒.html)。不改原卡模型、图集、牌池和效果。在 Liubai.dll 同目录放置空文件 disable-ailment-portraits.txt，或设置环境变量 LIUBAI_DISABLE_AILMENT_PORTRAITS=1，重启可单独关闭。外来纹理优先。第三方若直接修改同一个原生资源对象里的像素，无法通过实例身份识别，建议关闭本功能。

## 代码地图

| 关心的事 | 入口与约定 |
| --- | --- |
| 初始化与身份 | [Support.cs](Support.cs) 注册本程序集补丁。[LiuBai](Visuals/LiuBai.cs) 声明角色、初始十张和场景。[InkPools.cs](Visuals/InkPools.cs) 只声明三类池 |
| 模型与牌面 | [generate.py](generate.py) 从中文设计与英文文案生成 [Models.g.cs](Models.g.cs) 与 zhs、eng 各 7 份 JSON。[英文表](../design/localization/eng/)与简中表各含 533 项，脚本核对格式和固定数字。93 张牌独立建模，落鳞进衍生池，5 张联机牌受多人限制 |
| 行动与状态 | [行动说明](Actions/README.md) 涵盖 74 张非能力牌。[Powers.cs](Powers.cs) 处理 19 张能力的入场和叠层。[持续提示](../design/data/power_hints.json) 只写生效中的部分，混合升级层由 Turn.Value 计算合计 |
| 结与回合 | [Ink.cs](Ink.cs)、[打出](PlayHooks.cs)、[回合](RoundHooks.cs)、[连锁](ReactionHooks.cs) 按玩家的战斗状态隔离。[Tips.cs](Tips.cs) 给收笔、原费、转意、保留和书页提供解释 |
| 特殊交互 | [首击](FirstHit.cs) 限定化雪的受益对象。[复制来源](BookCopies.cs) 避免书页重复录入。[置顶请求](DrawDestination.cs) 排除置底、随机与洗牌。未经过目标调用或丢失异步上下文时，孤立通知会被保守忽略 |
| 先古与原生事件 | 古老牙齿识别 B04 并替换为 A01。尘封魔典识别 A02。欧洛巴斯之触走 L01 → L02。另接入专属饼干、海玻璃名称、先古对白和[色彩哲学家的银紫池](Letters/Chromatic.md) |
| 新事件与药水 | [等我们出去以后](Letters/README.md) 含三条分支、营火与胜利回顾，含半张船票的存档字段。[药水](Letters/Potions.cs) 共三瓶 |
| 场景与动作 | [演出说明](Visuals/README.md) 介绍银白战斗骨骼、港口互动与命中位置。C# 在创建时挂上 AnimationPlayer，出牌和受击回调分别驱动起手与命中 |

## 目前能确认的范围

- 编译脚本读取 187 份托管引用，编译 27 份源文件。没有编译诊断。check_build.ps1 只读程序集元数据，核对版本、依赖、具体模型、池、先古接口、ID 和源语言表。
- 规则替身运行 31 组共 9,514 次断言。另用 2,604 组同一输入比对 JavaScript 和 C# 共同暴露的结果。另做 8,760 组跨回合对照，覆盖 35,040 个时点。[信件测试](LetterChecks/README.md)直接编译原事件和船票两份源码，运行 639 项断言，再核对 135 种选项与 702 次结算。测试不加载游戏、模组或 BaseLib 的二进制文件。
- 独立 Godot 挂载 608 个包内条目，载入 282 张纹理、23 份脚本及相关资源和 14 张语言表，实例化 6 个原生场景。拖尾只核对原生结构与游戏脚本路径。游戏专用节点、脚本挂接、战斗指令和联机均须实机检验。
- [动作检查](MotionChecks/README.md)使用真实 C# 轨道声明和独立 Godot 播放，另验了 6,760 步骨骼运动、6 种选角布局及 93 张牌的演出输入。原始时间轴采样 5,675 次，四种故意改变关键帧或衔接的故障均被检出。[出牌回调检查](CueChecks/README.md)覆盖重复通知、完全格挡、替损和场景卸载。[机器记录](MotionChecks/last-run.json)含资源包与时间轴源码校验值。
- 首轮接口检查记录了本机 6 个补丁目标。后续更新了能力动态提示、双语文本和出牌动作。本版增加 NCard.UpdatePortrait 和 NCard.SetPortraitTexture 两处可单独关闭的显示补丁，见[换图检查](PortraitChecks/README.md)。版本更新后先复查目标与参数，尤其是色彩池的静态 getter。

接口资料可从 [BaseLib 角色模板](https://github.com/Alchyr/ModTemplate-StS2/wiki/Creating-a-Character) 和[先古升级说明](https://alchyr.github.io/BaseLib-Wiki/docs/utilities/ancient-upgrades.html) 开始。实际编译针对本机版本。浏览器演练里的纸船路线、灯塔敌人、预设种子和试题仅用于离线验证设计。

## 一次复核

在工作区根目录运行以下命令。基础模式需要 PowerShell 7、Node、.NET 8 SDK、Python 3.11 及绘画检查依赖 Pillow 和 NumPy。传入 --output 会追加样包和交付压缩包检查，传入 --godot 再做资源挂载和动作检查。用 --godot-net 指向 Godot 4.5.1 .NET 时，还会测试收笔界面和演出回调。--full 会把随机训练扩大到 4,096 局，并重新搜索同手换牌的全部条件。测试使用当前设计文件，需先完成上面的构建。日志汇总只有在每一步都通过时才写出。

~~~powershell
python -B .\GPT-mod\design\verify.py --full --output $out --godot $godot --report (Join-Path $out '本地验证记录.md')
~~~
