# 游霭 · 白龙环游

与[云隐](../r9/README.md)保持相同的角色、指尖接触和出牌时刻。改动集中在两个文件。

- `scenes/place_dragon.gd` 用六段三次曲线定姿。低头时龙吻靠近指尖。颈部按头的朝向和可用高度取一段近似圆弧，起点与离开头部的方向相切，末端与背部相切。远处的弧线左右开合，补偿低头和转身时的长度变化。按弧长采样 152 段，以 826 个局部单位为目标总长，允许少量投影变化。第 73 至 95 段之间从后景渐入前景，门板不会在龙身上截出硬边。从颈后到尾端逐节偏转并累加位置，越靠后相位越迟。尾穗在最后一个采样点以外继续转弯。场景已抵消角色根节点的变换，前冲距离只传给解结的光线。
- 沿用 corona 图集中现有的手绘云。把云分成龙背后、回弯前和裙前几层。左侧回弯按时间和弧长淡出，云里保留一层很淡的轮廓。颈后到腹部放缓粗细变化。前景云在出手、晨门、书册出现时分别减弱，避免盖过手和书。
- `scenes/ink_place.gdshader` 根据累计长度排布鳞片，沿截面弧度交错。以背部朝向改变冷影和暖光。模式 10 取云的笔触、亮沿和冷影，时间由原动画时钟驱动。颈部减淡鳞片，龙吻与鬃毛保留一部分原画笔触。

近景每幕 240 帧。第二幕第 95 帧从待机切到攻击，第三幕第 96 帧格挡，第 157 帧追击。验证脚本另测四种帧率、三种打断时机及七种动作。`max_gap` 是龙吻到指尖锚点的距离，含刻意保留的间隙。`front_gap` 是前后层在同一脊线截面的中心距离。`spine` 从离线全景中白龙可见的采样帧统计投影总长、相邻采样点距离及连续帧之间总长最大变化，单位均为角色本地坐标。

验证记录中 `anchor` 取横向位移超过 60 的全景帧。保持时钟、动作、抬手进度和解结状态相同，暂时把位移归零，重算龙吻及 153 个躯干采样点，再恢复原状态。`max_artificial_motion` 为两次计算间的最大偏移。`neck_turn_degrees` 为脊线前段第 2 至 19 个采样点处相邻线段的最大夹角，单位为度。

### 颈部的两种角度

- 头颈接缝看龙吻指向枕部的轴线与第一段出发切线的夹角。把摆动、俯首、出手项都置零做几何比较，云隐为约 112.7°，游霭为约 4.8°。新版切线随头转动，两者夹角固定。这个比较描述控制点的朝向，不能当作游戏内观测值。
- 记录中的 `neck_turn_degrees` 只统计脊线内部，不包括头颈接缝。云隐把脊线直接指往左上，内部弯曲较小，接缝转折很大。游霭分散到多节，内部各节允许更多弯曲。
- 试演用 32 个突进帧测得，单独取消前冲位移时，旧版龙身或龙吻最多移动约 89.6 个局部单位，新版为 0。龙仍能俯首、抬头和游动。

## 复演

使用[照影](../README.md)的工具链。在本目录执行，$old 指向云隐的构建目录，$baseline 指向含云隐近景.mp4 的上版试演目录，$build 和 $film 是新目录，$dest 是独立输出目录。

~~~powershell
$ErrorActionPreference='Stop'
$env:PYTHONUTF8='1'
./prepare.ps1 -MoonwakeSource $src38 -MoonwakeBuild $pack38 -Work $build -GameDir $game -BaseLibDll $baseLib -GodotConsole $console
foreach ($task in 'test','interrupt','frames','album','film') {
    ./record.ps1 -BuildWork $build -FilmWork $film -PreviousWork $old -Godot $godot -FFmpeg $ffmpeg -Driver vulkan -Task $task
}
python -B ./compare.py "$film" "$dest"
if ($LASTEXITCODE){throw 'Compare failed'}
python -B ./package.py "$old" "$build" "$film" "$dest" "$ffmpeg"
if ($LASTEXITCODE){throw 'Package failed'}
python -B ./motion.py "$baseline" "$dest"
if ($LASTEXITCODE){throw 'Player failed'}
./duet.ps1 -FFmpeg $ffmpeg -Previous "$dest/云隐同场.mp4" -Current "$dest/游霭近景.mp4" -Output "$dest/云隐与游霭.mp4"
Copy-Item -LiteralPath ./试用说明.md -Destination $dest
~~~
