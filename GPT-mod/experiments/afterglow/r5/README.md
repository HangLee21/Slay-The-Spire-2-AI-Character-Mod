# 霁影 · 守龙与长城

基于[云息](../r4/README.md)的独立美术试演。继续沿用云息的动作曲线、双层场景、角色贴图和 19 种能力的映射。没有在角色、卡面或其他演出共用的原始纹理上改色。

1. ink_place.gdshader 的 mode 4 对龙首做定向多点采样。保留低频明暗和轮廓，以珍珠白、冷灰与下颌的晨光取代局部高反差。鬃尾沿云气方向散开。漂移与银鳞共用角色时钟，暂停时一起停住。
2. place_dragon.gd 减淡两束鬃丝和须线。仍用原有眼侧回应与龙吻锚点。两版在相同录制时间点的关节轨迹须一致。
3. place_shore.gd 调整两座城楼的大小、墙身坡度、升起距离和塔灯范围。两侧墙最内端向外各退 5 个局部单位，保留正中能看见脚步的缝隙。

## 复演

沿用[照影](../README.md)的工具链，$old 指向云息的构建目录。$build、$film 和 $dest 使用空目录。测试会比较云息与霁影的成品资源、相同时间点的头颈轨迹、单开守龙和长城时的图像变化范围、退场、视频帧和压缩包。两张深浅检查图由独立的临时灯光测试生成，不参与模组打包。

~~~powershell
$ErrorActionPreference = 'Stop'
$env:PYTHONUTF8 = '1'
./prepare.ps1 -MoonwakeSource $src38 -MoonwakeBuild $pack38 -Work $build -GameDir $game -BaseLibDll $baseLib -GodotConsole $console
foreach ($task in 'test','frames','album','film') {
    ./record.ps1 -BuildWork $build -FilmWork $film -PreviousWork $old -Godot $godot -FFmpeg $ffmpeg -Driver vulkan -Task $task
}
python -B ./compare.py "$film" "$dest"
if ($LASTEXITCODE) {throw 'Viewer failed'}
python -B ./package.py "$old" "$build" "$film" "$dest" "$ffmpeg"
if ($LASTEXITCODE) {throw 'Package failed'}
Copy-Item -LiteralPath ./试用说明.md -Destination $dest
~~~

深浅检查仅调整临时 preview.gd 的 archive 函数，设置庭院 Sprite2D 的 modulate。第 16 项守龙使用 Color(1.,.972,.98)，第 20 项五景同场使用 Color(.188,.243,.346)。两者都截取第 79 帧。深浅场景是便于评估可读性的样例。
