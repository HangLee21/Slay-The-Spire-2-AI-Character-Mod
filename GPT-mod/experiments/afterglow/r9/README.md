# 云隐 · 白龙环游

与[行云](../r8/README.md)保持相同的角色、指尖接触和出牌时刻。改动集中在两个文件。

- `scenes/place_dragon.gd` 用六段三次曲线定姿。龙吻跟随原有手部动作，远处的弧线左右开合，补偿突进时颈部的位移。按弧长采样 152 段，以 826 个局部单位为目标总长，允许少量投影变化。第 73 至 95 段之间从后景渐入前景，门板不会在龙身上截出硬边。尾穗从不同位置长出，按脊线末端的切向和各自的相位继续转弯。
- 沿用 corona 图集中现有的手绘云。把云分成龙背后、回弯前和裙前几层。左侧回弯按时间和弧长淡出，云里保留一层很淡的轮廓。颈后到腹部放缓粗细变化。前景云在出手、晨门、书册出现时分别减弱，避免盖过手和书。
- `scenes/ink_place.gdshader` 根据累计长度排布鳞片，沿截面弧度交错。以背部朝向改变冷影和暖光。模式 10 取云的笔触、亮沿和冷影，时间由原动画时钟驱动。颈部减淡鳞片，龙吻与鬃毛保留一部分原画笔触。

近景每幕 240 帧。第二幕第 95 帧从待机切到攻击，第三幕第 96 帧格挡，第 157 帧追击。验证脚本另测四种帧率、三种打断时机及七种动作。`max_gap` 是龙吻到指尖锚点的距离，含刻意保留的间隙。`front_gap` 是前后层在同一脊线截面的中心距离。`spine` 从离线全景中白龙可见的采样帧统计投影总长、相邻采样点距离及连续帧之间总长最大变化，单位均为角色本地坐标。

## 复演

使用[照影](../README.md)的工具链。在本目录执行，$old 指向行云的构建目录，$baseline 指向含行云近景.mp4 的上版试演目录，$build 和 $film 是新目录，$dest 是独立输出目录。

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
Copy-Item -LiteralPath ./试用说明.md -Destination $dest
~~~
