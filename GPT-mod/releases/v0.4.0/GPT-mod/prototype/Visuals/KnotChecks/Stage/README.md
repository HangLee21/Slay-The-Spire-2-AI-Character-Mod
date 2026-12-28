# 练习庭里的银绦双结

从仓库根目录运行。需要 Python 3.11 或更高版本、.NET 8 SDK 和含本地 NuGet 包的 Godot 4.5.1 .NET。

```powershell
$engine = 'D:\Tools\Godot_v4.5.1-stable_mono_win64\Godot_v4.5.1-stable_mono_win64.exe'
python -B GPT-mod/prototype/Visuals/KnotChecks/Stage/render.py --godot $engine --sweep --frames
```

去掉 `--frames` 只拍六张静帧。使用 `--sweep` 将额外按每秒 60 次采样 12 段动作，检查两枚挂饰所在的圆形区域有没有被角色占用。每次运行在系统临时目录新建独立工程。终端会给出路径，`sources.json` 记录输入文件摘要，`render.log` 记录锚点、遮挡像素数和提示框范围。

| 文件 | 内容 |
| --- | --- |
| `frames/courtyard.png` | 同一待机姿势，左侧放大 1.6 倍，右侧按战斗坐标一比一显示 |
| `frames/anchors.png` | 自带模型的默认挂点和被其他物件挤开后的外侧挂点 |
| `frames/hover.png`、`frames/hover_en.png` | 双生龙结与白龙形态下的中英文提示 |
| `frames/states.png` | 用三种底色及画面原色检查无结、待解和解结后的显示 |
| `frames/return.png` | 探爪转意后的命中、收爪和待机 |
| `frames/motion/0000.png` 至 `0329.png` | 1280×720，按每秒 60 帧播放，共 5.5 秒 |

动画只带初始遗物。上回合 B03 反写留下翼结，第 90 帧打出 B01 转意，出现银痕小结。第 204 帧进入下回合，亮光沿绳移向大结，银绳收起。逐帧手动推进 1/60 秒，导出耗时与播放速度无关。

脚本用项目内的独立牌桌驱动收笔状态，在 Godot 子视口中运行 `battle.tscn`、`InkMotion`、`KnotAnchor` 和双结绘制代码。角色和阴影来自该场景，背景来自自绘练习庭。检查包含待机时挂点附近的透明度与角色轮廓、提示框避让和攻击后回到待机。悬停由预览直接切换，文字使用本机字体。这里没有游戏窗口、真实鼠标输入、手牌或其他玩家，不能替代实机交互验证。
