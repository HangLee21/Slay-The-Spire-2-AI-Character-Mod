# 静默猎手 · 林间刃影

[下载林间刃影 v1.0.0](https://github.com/HangLee21/Slay-The-Spire-2-AI-Character-Mod/releases/download/characters-1/SilentBrush-v1.0.0.zip)

本地美术 Mod，版本 v1.0.0。按《杀戮尖塔 2》v0.115.0 的资源路径构建，使用游戏自带的 GodotSharp 和 Harmony，无额外前置依赖。清单标记 `affects_gameplay: false`，不注册新牌，不改数值、文字、角色皮肤或存档。

## 试玩

1. 这台电脑已安装。关闭游戏后重新从 Steam 正常启动。在模组列表查找「静默猎手 · 林间刃影」，如有新模组确认框可勾选并按游戏提示重启。
2. 进图鉴看「中和」、金底长矛的「侧步」、紫底骨面的「触不可及」。点开大图，检查手牌和检视图是否一致。「幽魂形态」和「压制」走竖版，未解锁时仍按游戏规则显示。
3. 从「猎人-实卡复审卡表.json」取每张卡的现稿，62 张已保留、29 张仍待审和 2 张本次改稿都在试玩包中。画稿和意见留在审阅器。游戏内使用原生卡框和文字。只替换常规插画，不改 Beta 画稿。
4. 当前版本包含 91 张猎人池卡牌、衍生牌「小刀」和无色牌「孤注一掷」。同名共享牌在其他角色手中也使用新图。模型 ID、路径和来源文件校验值见 `art.json`。
5. 可同时使用三阶段猎人角色皮肤。若同时启用替换同一批卡图的其他模组，请在游戏或皮肤管理器中只保留一套卡图，再重启。默认不会接管已改为其他非原生路径的画稿。

## 安装、移除和排查

- 手动安装时，将 ZIP 中的 `SilentBrush` 文件夹解压至游戏的 `mods`。最终应是 `mods/SilentBrush/SilentBrush.json` 及同名 DLL、PCK。已安装的电脑不用再解压。
- 停用可以在模组列表取消勾选后重启。彻底卸载时，先关游戏，再把整个 `SilentBrush` 文件夹移出游戏的 `mods` 目录。游戏会递归扫描，单纯修改子目录名称不能保证停用。
- 检查 `%APPDATA%/SlayTheSpire2/logs/godot.log` 中的 `[SilentBrush] 93/93 portrait pairs mounted.`。数值偏低说明未能找到全部资源。单张缺少任意一档资源会沿用游戏自己的图。若没有这行，先核对模组开关和目录位置。
- 本版通过隔离资源挂载和本机游戏程序集测试。没有启动 Steam 游戏客户端，联机、其他模组的运行时交互和实际战斗观感仍需实机确认。

## 复现构建

在本目录打开 PowerShell 7，使用 Node.js 22 或更新版本、.NET 8+ SDK、.NET 9 运行时及 Godot 4.5.1。以下命令会生成新目录，不写入游戏。替换对应路径后运行。

```powershell
$game = "E:/SteamLibrary/steamapps/common/Slay the Spire 2"
$godot = "E:/Tools/Godot_v4.5.1-stable_win64.exe"
$out = Join-Path $env:TEMP ("SilentBrush-" + [guid]::NewGuid().ToString("N"))
node build.cjs $game $godot "../猎人-实卡复审卡表.json" $out
pwsh -NoProfile -File check.ps1 $game $out
```

产物在 `$out/mods/SilentBrush`。构建在临时目录按原图比例导入两套无损压缩纹理。横图长边 500 / 1000，竖图长边 702 / 1404。验证程序从空的 Godot 工程挂载包，检查贴图路径、指纹、尺寸和解码。第二项测试在隔离 .NET 进程中调用游戏的清单解析、模型 ID 与两个路径 getter，以测试对象和包索引验证 Harmony 路由及缺失资源回退。测试不读写玩家进度。更新游戏后重新核对卡池和路径。
