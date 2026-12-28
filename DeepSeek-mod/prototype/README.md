# DeepSeekFish · 原生试玩版

从 DeepSeek-mod 项目根目录运行。卡牌和物品的数值来源是 design 下的 cards.json 和 items.json。先改设计表，再生成 C# 模型和本地化。规则、出牌、回合、选牌和事件分别见 Rules.cs、Effects.cs、Turn.cs、FishCard.cs 和 Events.cs。Hooks.cs 把战斗回调接入 BaseLib。Checks 下的替身只用于离线试桩，不编入游戏 DLL。

## 生成和打包

本机使用 PowerShell 7、.NET SDK 8、Python 3、Node.js 和 Godot 4.5.1。替换下面三个路径即可在另一台机器复核。首次安装脚本只接受新目录，发现同名不同内容会停止，避免覆盖手工改动。

```powershell
$game = 'E:\SteamLibrary\steamapps\common\Slay the Spire 2'
$base = 'E:\SteamLibrary\steamapps\workshop\content\2868840\3737335127\BaseLib\BaseLib.dll'
$godot = (Get-ChildItem ../GPT-mod/outputs -Filter 'Godot*.exe' -Recurse | Select-Object -First 1).FullName
python -B -X utf8 prototype/generate.py
./prototype/compile.ps1 -GameDir $game -BaseLibDll $base
python -B -X utf8 prototype/Pack/pack.py --godot $godot --output dist/DeepSeekFish --replace
./prototype/check_build.ps1
./prototype/Checks/bindings.ps1 -GameDir $game -BaseLibDll $base
```

## 试桩

```powershell
dotnet run --project prototype/Checks -p:UseSharedCompilation=false --disable-build-servers
node prototype/Checks/compare.cjs
node tests/school.cjs
node tests/journey.cjs
node tests/well.cjs
```

v0.1.0 的 C# 试桩使用实际卡牌、遗物、药水和回合源码，通过测试替身提供牌堆、选择和伤害命令。普通和升级单牌共 186 次。17 种攻击 × 15 种技能 × 4 种升级组合 × 半份或双整份，共 2,040 组。每组用同一木桩及牌序和网页试牌桌比对伤害、格挡、捞牌数、手牌数，差异为零。共 2,255 次断言。网页另跑 12 条事件分支和 12,646 次随机行动。模拟不能验证本体的钩子调用顺序、选牌弹窗、存档恢复或联机同步。

资源检查使用独立 Godot 工程读取打包结果，覆盖 170 张贴图、6 个场景、7 个材质及相关资源、14 份本地化表。依赖游戏类的拖尾场景只核对结构和脚本引用。实际游戏内的角色显示和战斗仍待试玩。

## 本地安装和复检

```powershell
./prototype/Install.ps1 -GameDir $game -BaseLibDll $base
./prototype/Install.ps1 -GameDir $game -BaseLibDll $base -VerifyOnly
```

仅发布 dist/DeepSeekFish 内三个文件。PCK 收录新版 art/face.png 和 art/ready.png，旧稿后缀为 _rice，仅在项目中保留。
