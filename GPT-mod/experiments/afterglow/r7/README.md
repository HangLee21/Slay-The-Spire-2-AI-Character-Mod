# 照掌 · 白龙环游

从[游墨](../r6/README.md)单独派生。参考用户提供的白龙环游构图，保留角色已有的外观和攻击节奏。角色朝右，布局与设计图互为镜像。

- combat.gd 在闲置时带动远侧手臂和视线。过渡只处理参与迎接的那只手，攻击、受击和格挡等动作仍由 AnimationPlayer 驱动。前臂在切换时继续缓动，近侧手保留原有攻击关键帧。
- place_dragon.gd 用能力年龄安排低头和回望。低头先按时间靠近，临近接触才跟随指尖的位置。把高处龙脊和裙前尾段按同一个曲线截面划分索引。scenery.gd 的前景节点在长城或白龙出现时启用，先画龙尾，后画城墙。
- ink_place.gdshader 沿脊线参数绘制低反差鳞片，保留鬃毛与额角的半透明边缘。龙首回望时，人物和白龙间的留空用于接近、停顿和撤手。
- record.ps1 在临时放映工程中安排动作。两版使用相同镜头。第 95 帧从待机切到攻击，第三幕第 96 帧格挡，第 157 帧追击。所有动作开始于本幕的计时。interrupt.gd.inc 在四种帧率下各测试三种打断时机与七种动作，并检查重复接触。max_gap 是龙吻和指尖锚点的距离，包含有意保留的少量间隙，单位为角色局部坐标。验证记录中的 front_gap 表示前后两层在交接截面的中心点差距。

## 复演

使用[照影](../README.md)的工具链。在本目录执行，$old 指向游墨的构建目录，$build、$film、$baseline 是新目录，$dest 是独立输出目录。

~~~powershell
$ErrorActionPreference='Stop'
$env:PYTHONUTF8='1'
./prepare.ps1 -MoonwakeSource $src38 -MoonwakeBuild $pack38 -Work $build -GameDir $game -BaseLibDll $baseLib -GodotConsole $console
foreach ($task in 'test','interrupt','frames','album','film') {
    ./record.ps1 -BuildWork $build -FilmWork $film -PreviousWork $old -Godot $godot -FFmpeg $ffmpeg -Driver vulkan -Task $task
}
./record.ps1 -BuildWork $old -FilmWork $baseline -PreviousWork $old -Godot $godot -FFmpeg $ffmpeg -Driver vulkan -Task album
python -B ./compare.py "$film" "$dest"
if ($LASTEXITCODE){throw 'Compare failed'}
python -B ./package.py "$old" "$build" "$film" "$dest" "$ffmpeg"
if ($LASTEXITCODE){throw 'Package failed'}
python -B ./motion.py "$baseline" "$dest"
if ($LASTEXITCODE){throw 'Player failed'}
Copy-Item -LiteralPath ./试用说明.md -Destination $dest
~~~
