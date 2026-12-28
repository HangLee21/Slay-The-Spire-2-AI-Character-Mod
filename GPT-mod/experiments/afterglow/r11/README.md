# 照夜 · 朝前的白龙和篝火边的折纸龙

保留[游霭](../r10/README.md)的银白角色、云层、战斗时序和游动方式。

- `scenes/place_dragon.gd` 让头部朝右。颈部顺着龙吻到后颈的方向向左上延伸，接入高处的背脊。龙须尖端向右上扬，鬃毛向左拖曳。留白抬手时指尖亮起，光点沿弧线飞向龙吻。出招会打断送灯，角色位移依然只影响解结的光线。
- `scenes/ink_place.gdshader` 保留更多鬃毛的笔触，加强背部暗面的银鳞。
- `scenes/camp.tscn` 保留休息点原有的节点、两幅姿势和 6.4 秒周期。用 Camp 动画的时间轨同时控制纸龙、余烬和光源。纸龙在 `nightlight.gd` 里用三维折面绘制，沿曲线从尾尖转到翼边，睁眼时短促弹起再飞回去。每个实例的 `nightlight.gdshader` 材质单独保存光源位置。没有添加鼠标区域。
- `camp_reel.gd` 创建独立的林间放映场景。只在录制时载入，预览用的树木、火堆和星空不写入 PCK。

验证记录中 `contact_peak` 和 `max_gap` 量的是满抬手时指尖到送灯起点的距离。全景逐帧核对龙吻在后颈右方，检查前后两层的接点和颈部弯曲，再保留角色动作只归零前冲距离，检查是否带动龙身。`camp.ps1` 从打包文件载入休息场景，采样完整周期，核对起点与终点、运动步长和纸龙中心位置，录成 384 帧无声视频。

## 复演

使用[照影](../README.md)的工具链。在本目录执行，$old 指向游霭的构建目录，$baseline 指向含游霭近景.mp4 的上版试演目录，$build 和 $film 是新目录，$dest 是独立输出目录。

~~~powershell
$ErrorActionPreference='Stop'
$env:PYTHONUTF8='1'
./prepare.ps1 -MoonwakeSource $src38 -MoonwakeBuild $pack38 -Work $build -GameDir $game -BaseLibDll $baseLib -GodotConsole $console
foreach ($task in 'test','interrupt','frames','album','film') {
    ./record.ps1 -BuildWork $build -FilmWork $film -PreviousWork $old -Godot $godot -FFmpeg $ffmpeg -Driver vulkan -Task $task
}
python -B ./compare.py "$film" "$dest"
if ($LASTEXITCODE){throw 'Compare failed'}
./camp.ps1 -Godot $godot -Pack "$build/release/Liubai/Liubai.pck" -Work "$film/camp" -FFmpeg $ffmpeg -Out $dest
python -B ./package.py "$old" "$build" "$film" "$dest" "$ffmpeg"
if ($LASTEXITCODE){throw 'Package failed'}
python -B ./motion.py "$baseline" "$dest"
if ($LASTEXITCODE){throw 'Player failed'}
./duet.ps1 -FFmpeg $ffmpeg -Previous "$dest/游霭同场.mp4" -Current "$dest/照夜近景.mp4" -Output "$dest/游霭与照夜.mp4"
Copy-Item -LiteralPath ./试用说明.md -Destination $dest
~~~
