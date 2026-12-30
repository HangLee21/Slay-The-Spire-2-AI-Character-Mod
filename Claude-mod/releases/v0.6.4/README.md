# 晚音 · 橙花怀表 v0.6.4

[下载安装包](https://github.com/HangLee21/Slay-The-Spire-2-AI-Character-Mod/releases/download/claudelady-v0.6.4/ClaudeLady-v0.6.4.zip)　·　[SHA-256 校验值](SHA256.txt)　·　[透明全身图](预览/晚音全身.png)　·　[角色与牌表](../../README.md)

![晚音在钟楼前的回廊里等你](预览/回廊.png)

## 安装

1. 关闭游戏，确认已启用 BaseLib。此版声明的最低版本为《杀戮尖塔 2》v0.115.0 和 BaseLib 3.4.10。
2. 如果已有晚音，把原来的 `ClaudeLady` 文件夹备份到游戏的 `mods` 目录之外。解压下载的 `ClaudeLady-v0.6.4.zip`，将里面的 `ClaudeLady` 放进 `mods`。
3. 确认 `mods/ClaudeLady/` 下直接放着 `ClaudeLady.dll`、`ClaudeLady.json` 和 `ClaudeLady.pck`。在游戏的模组列表里启用晚音。

## 到回廊里找她

点晚音的脸，她会举扇避开视线。趁她还没收扇，再点一次。花饰、发梢和桌上的茶也会回应。怀表和钟楼共用三刻，第三下会放飞一只纸夜莺。

| 举扇 | 第三刻 |
| --- | --- |
| ![晚音从扇沿上看过来](预览/举扇.png) | ![纸夜莺飞向钟楼](预览/第三刻.png) |

选角使用 H 版站姿。披肩、前臂、握扇手和扇面分层，袖口跟随手腕，裙摆随风摆动，两只靴子各有固定落点。战斗演出覆盖 94 张牌，包含夜莺形态和 SUSPENDED。规则沿用 v0.3.5。晚音可以单独安装，联机专属牌《只许你来》需要队伍里有留白。

## 从仓库构建

在 Windows 上准备 Python 3.11、PowerShell 7.2 或更新版本、.NET 8 SDK 和官方 Godot 4.5.1 标准版。保留完整的 `Claude-mod` 目录，在当前目录打开 PowerShell。以下示例中的三个路径分别指向自己的引擎、游戏和 BaseLib。

```powershell
$engine = 'D:\Tools\Godot_v4.5.1-stable_win64_console.exe'
$game = 'D:\SteamLibrary\steamapps\common\Slay the Spire 2'
$lib = 'D:\SteamLibrary\steamapps\workshop\content\2868840\3737335127\BaseLib\BaseLib.dll'
python -B -X utf8 .\build_mod.py --godot $engine --game $game --base-lib $lib
```

[构建脚本](build_mod.py)在临时目录合并 [基础工程](../../prototype) 与 [本版 C# 源码](native)，按 [资源清单](overlay.json) 叠加新场景和画稿。输出写入 `build/ClaudeLady`，不会自动安装。运行以下两个命令可以检查已生成的包，并从资源包拍摄选角画面。截图位于 `build/proof`。

```powershell
python -B -X utf8 .\build_mod.py --godot $engine --game $game --base-lib $lib --verify .\build\ClaudeLady
.\review.ps1 -Engine $engine -Mode proof
```

本版在游戏 v0.115.0 和 BaseLib 3.4.10 的程序集上校验了引用与补丁参数。离线测试覆盖 2,232 组规则快照、188 个出牌动作触发、6 种选角窗口尺寸及 30、60、120 帧率下的动作衔接。预览由 Godot 从成品 PCK 直接渲染，未叠加游戏菜单。实机整局与联机仍待玩家验证。
