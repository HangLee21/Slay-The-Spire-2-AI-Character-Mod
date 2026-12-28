# 留白 · 照影 v0.3.9

这是建立在 [月落 v0.3.8](../moonwake/README.md) 之上的独立试用。动效和录制都使用留白自己的角色、庭院与绘制资源。体验入口见[试用说明](../../outputs/01a2b030-759f-7ff0-b2a3-fcf665cf1a74/照影试演/试用说明.md)，源码与已安装副本分开保存。

## 两个要点

- **白虹贯日**　[after_sun.gd](scenes/after_sun.gd) 组织挑、折、贯三次命中以及至多四次追光。[solstice.gdshader](scenes/solstice.gdshader) 用同一张日面绘画的两部分表现开裂。掌心和敌方位置跟随动作及本次有效命中。连击密集时只拉开绘制的时间，伤害指令没有添加等待。下一动作可接管演出。
- **能力常驻**　[InkScenery.cs](visuals/InkScenery.cs) 在角色可视节点下放一个随节点退出的计时器，每 0.10 秒核对当前战斗、角色归属和能力数量。19 个位置各对应一张牌，只有组合变化时才需要更新场景。每帧绘制仍走战斗动作的时间。状态失效、死亡、战斗退出不会把守龙带进下一场。

[scenery.gd](scenes/scenery.gd) 负责叠放和消退，[place_clock.gd](scenes/place_clock.gd) 协调时刻，[place_dragon.gd](scenes/place_dragon.gd) 处理守龙、解结和回望，[place_shore.gd](scenes/place_shore.gd) 放置门、塔和脚边景物，[place_books.gd](scenes/place_books.gd) 处理纸页、笔和随身小物。大演出接近收尾时再显出对应小景，避免两条白龙或两扇门同时抢镜。

| 特写 | 牌 |
| --- | --- |
| 肩后的守龙、晨门和脚边小塔 | R26 白龙形态、R20 长夜将尽、R18 龙骨长城 |
| 悬书、悬笔、飞稿 | A02 未完之书、R19 一字千钧、R23 重读 |
| 冰、风、云、断桥、纸船 | R21 薄冰、R22 风眼、R24 吞云吐雾、R25 白龙过隙、M04 同舟 |
| 白鳞、补丁、叶子、壶铃 | U28 逆鳞、U29 旧伤成甲、U30 风读、U31 晨练 |
| 书堆与睡龙、纸卷、漏鳞的袋子、墨痕 | U32 枕书、U33 腹稿、U34 掉书袋、U35 偏锋 |

## 核对方法

[checks/ScenerySpec.cs](checks/ScenerySpec.cs) 覆盖易伤对应的三至七击、全挡、能力被阻止、叠加、移除、重入、死亡、队友与退场。[verify_source.py](verify_source.py) 比较两版玩法源码、牌表、本地化与 19 张牌的映射。[inventory.gd](inventory.gd) 分进程挂载两个 PCK，分别列出原图与导入纹理的摘要。发布时检查 289 张原贴图不变，新增七张画。之前的场景文件只修改 combat、strike 和 highwater。

[preview.gd](preview.gd) 在脚本时间轴上触发打牌、命中、能力和解结通知。压力测试包括镜像、不同视口、不同刷新间隔、暂停和打断。时间统计是本机构建绘制命令的开销，不等于游戏帧时间。两段对照录制共用出牌、命中和清场时刻。近景另录 28 段，先 19 张单卡，再 9 组搭配，便于观察遮挡。

[check_frames.py](check_frames.py) 检查复录与隐藏层对照。[verify_motion.py](verify_motion.py) 解码成片，在校验 4 秒分段时还要比较编码包，防止片头错位。[folio.py](folio.py) 把播放页、图标和相对路径下的视频装在同一目录。HTML 不访问外部资源。

## 重建与复核

在 Windows PowerShell 7 中使用 Python 3.11、.NET SDK、Node、Godot 4.5.1（含控制台程序）、支持 libx264 的 FFmpeg。图像指标使用 NumPy 和 Pillow。沿用月落的本机游戏程序集和 BaseLib 引用。录制会在本机回环地址上把 RGB 帧交给编码器，不需要登录 Steam。请准备一个新的临时工作目录名和一个单独的导出目录。

先从月落方案得到两个输入。`$src38` 指向含 art、reference、design 和 prototype 的 v0.3.8 暂存 GPT-mod 源码根目录，`$pack38` 指向含三个成品文件的 v0.3.8 Liubai 目录。它们和工程根目录下的 v0.3.3 是不同的输入。以下示例在 afterglow 目录执行，变量均使用完整本机路径。

```powershell
$ErrorActionPreference = 'Stop'
$env:PYTHONUTF8 = '1'
# 需要预先赋值 $src38, $pack38, $work, $drop, $game, $baseLib, $console, $godot, $ffmpeg
./prepare.ps1 -MoonwakeSource $src38 -MoonwakeBuild $pack38 -Work $work -GameDir $game -BaseLibDll $baseLib -GodotConsole $console
$prototype = Join-Path $work 'GPT-mod/prototype'
$build = Join-Path $work 'release/Liubai'
./rehearse.ps1 -Godot $godot -Build $build -Previous $pack38 -Work $work -Prototype $prototype -FFmpeg $ffmpeg
./prep_gallery.ps1 -Work $work -Godot $console -FFmpeg $ffmpeg
python -B ./verify_motion.py "$work" "$ffmpeg"
if ($LASTEXITCODE) {throw 'Motion check failed'}
python -B ./publish.py "$work" "$work/v038.json" "$drop"
if ($LASTEXITCODE) {throw 'Package check failed'}
./reopen.ps1 -Folder $drop -Work $work -Prototype $prototype -Godot $godot -GodotConsole $console
# 将复挂实测写入报告。如有另一份干净构建，可在本行末尾附加 --rebuilt "$otherWork"。
python -B ./publish.py "$work" "$work/v038.json" "$drop"
if ($LASTEXITCODE) {throw 'Report check failed'}
```

- `prepare.ps1` 只在新工作目录中建立副本，编译后统一导入一次贴图。临时导入工程的工作线程上限为两个，游戏配置保持原样。大图若来自同一临时盘，组装脚本可能通过硬链接复用原图。修改资源时请改本目录下的新增画稿或场景，再重新组装，避免改动旧版的原图。
- 若只做压力检查，向 `rehearse.ps1` 传入 `-CheckOnly` 并指定尚未使用的录制工作目录和 `-TrackPath`。动作轨迹来自 motion.log 首行所示临时目录中的 tracks.json。每次正式录制使用新的目录，以免旧的截帧混进结果。
- 只调整播放页时，运行 `python -B ./folio.py "$work" "$drop"` 就能重建三个离线页面和所需片段。对照页和图鉴相互链接，根目录的主片及其下映片目录需要一起保留。定稿后再次运行 publish.py 更新摘要。
- 打包检查会比较旧版与新版清单，检查录制和素材摘要，验证 ZIP 目录及内部三个文件。reopen.ps1 再把最终 ZIP 解压到工作目录下的临时子目录，复核元数据、资源、压力测试和 15 帧画面。默认使用 D3D12，复核时可传入 `-SampleDriver vulkan`。相同设备和后端的两次复挂要求 PNG 逐字节一致。[compare_capture.py](compare_capture.py) 还会将解包画面逐帧与原始录制对照，防止两次绘制都出现同样的异常。遇到硬件或驱动变化时，检查每帧 RGB 绝对误差均值不超过 0.75（满量程 255），任一通道相差大于 12 的像素不超过 0.1%。结果保存在 `$work/archive-render.json`。
- 独立复建使用同一份月落输入，给第二次 `prepare.ps1` 指定新的 `-Work $otherWork`。发布时添加 `--rebuilt "$otherWork"`，会校验三份成品、两版资源清单、源码比对、五组测试、元数据、挂载和四个反例。

### 复查离线页面

在 afterglow 目录设置 `$p = Join-Path $work 'output/playwright'`，运行 `python -B ./folio.py "$work" "$p/site"` 生成待检副本。另开终端运行 `python -B ./checks/player_site.py "$work"`。它只向本机提供三个页面与相对路径下的 30 个视频，支持拖动进度条所需的分段读取。地址由 `$p/review.json` 的 `origin` 给出。

从 `$p` 目录启动 Playwright CLI 的 Chrome 会话，依次用 `goto` 打开下列页面。每次加载后用 `run-code --filename` 执行对应脚本，使用完整路径，结果重定向到同一行的日志。截图保存在当前工作目录。

| 路径 | 检查脚本 | 输出 |
| --- | --- | --- |
| /能力图鉴.html | [examine_album.js](checks/examine_album.js) | album-check.log |
| /照影对照.html | [examine_compare.js](checks/examine_compare.js) | duet-check.log |
| /同帧对照.html | [examine_stills.js](checks/examine_stills.js) | slides-check.log |

关闭浏览器会话，在服务终端按 Ctrl+C 停止预览。回到 afterglow 目录运行 `python -B ./checks/record_players.py "$work"`。它会检查测试日志的新旧和浏览器结果，并记录 33 个文件的 SHA-256。最后再次执行发布命令，把这些记录与实际交付文件比对。

