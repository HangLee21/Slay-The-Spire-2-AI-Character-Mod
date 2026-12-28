# 留白资源包

使用 Python 3.11 或更新版本，以及官方 Godot 4.5.1 stable 控制台程序。下面的命令在仓库根目录执行，先将 Godot 路径改为本机实际位置。

~~~powershell
$godot = 'E:\Tools\Godot_v4.5.1-stable_win64_console.exe'
$dest = Join-Path $env:TEMP 'Liubai-resource-check'
python -B GPT-mod/prototype/Pack/pack.py --godot $godot --output $dest
python -B GPT-mod/prototype/Pack/pack.py --godot $godot --output $dest --verify-only
~~~

第一条 Python 命令在新临时项目导入纹理，用 PCKPacker 创建候选包，再从全空的第二个运行环境挂载。验包通过后才输出 Liubai.pck 并显示 SHA256。第二条跳过导入，对照当前原画和场景再次验包。工具不安装文件、不启动游戏、不载入模组程序集。

- 新包与目标同名文件内容一致时保留原文件。主动更新已存在的不同版本时才加 --replace。
- --preview 允许能力图、联机手势、专用图标和本地化表暂缺。该模式明确打印缺项和 PREVIEW 标记，不能代替正式验包。
- --keep-temp 保留临时项目、清单和日志，便于检查导入参数。默认只清理本次构建的临时项目。
- 新增文件要在 pack.py 的清单中登记。只收录指定美术目录里的明确编号、Visuals/scenes 下的场景与材质源码、Localization 下两套 JSON。包里没有原始 PNG、工程设置、游戏脚本、DLL、临时缓存或画稿说明。

## 纹理清单

| 资源目录 | 张数 | 导入尺寸 |
| --- | ---: | --- |
| cards | 93 | 宽 1000 |
| ailments、ailments-small | 38 + 38 | 宽 1000 和 325，横画由控件居中取 25∶19 |
| ancient | 2 | 高 852 |
| motion | 18 | 保留 1254 × 1254 和脚底锚点 |
| rig、stage | 7 + 3 | 关节、头发、衣摆、鞋与港口分层。战斗图集和选角发丝保留多级缩略图 |
| world、story | 5 + 5 | 保留原尺寸 |
| ui | 4 | 顶栏头像 85 × 85，其余三张 192 × 192。爪、翼与 items-small/L01 使用多级缩略图，减轻小尺寸时的闪边 |
| special、special-small | 3 + 1 | 选人头像 131 × 195，地图标记 49 × 64，饼干 256 × 256 和 85 × 85 |
| hands | 4 | 手臂等比缩到 421 × 1200，保持底边齐平 |
| items、items-small | 13 + 10 | 256 × 256，另为十件遗物导入 94 × 94 |
| powers、powers-small | 19 + 19 | 256 × 256、64 × 64 |

同一原画可以按不同目录使用两种导入尺寸。资源仍通过 res://Liubai/art/ 下的 PNG 逻辑路径加载。每个路径在包内对应一份 .png.import 和一份 .ctex。以现有清单计，282 张贴图、7 个场景、23 个脚本及相关资源、14 个本地化表，共 608 个包内文件。独立引擎实例化其中 6 个场景。拖尾的两个脚本依赖游戏运行库，另验层级和路径。

## 验包检查

- 对每张图核对原图和导入文件的摘要、导入设置和尺寸，要求 ResourceLoader 实际返回 CompressedTexture2D 并能读出可见内容。动作、小图、能力、遗物和药水还要有透明区域。
- 检查四只手的袖子是否延伸到底边，食指尖是否贴近游戏旋转中心、抓取点是否落在手掌上。选人竖图和地图标记分别核对宽高。
- 核对包内文件清单和源码摘要，加载着色器、材质与渐变，解析 zhs 和 eng 各七张表。实例化六个独立场景，检查关键节点和商店、营火的动作帧。营火处还抽查可见轮廓是否超出点击区域。
- 在独立控件中检查 40、64、85 像素的顶栏头像和四组 1080 像素高的选人布局。宽度分别为 1440、1920、2560、3840 像素。测试覆盖背景范围和主体位置计算，不包含游戏渲染截图。
- thread.tscn 依赖游戏的 NCardTrailVfx 和 NCardTrail。检查源码和脚本引用，再用临时副本单独解析原生线条节点，结果单列 GAME_ONLY。包内仍是原场景。C# 运行时接入和游戏内表现不在此验包范围。
