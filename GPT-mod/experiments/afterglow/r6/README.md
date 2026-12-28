# 游墨 · 白龙绕肩

继承[霁影](../r5/README.md)的白龙头部、塔楼、墙体和人物动作。试演仅改 place_dragon.gd 与 ink_place.gdshader。

- 原有的两段云气扩成四段三次贝塞尔。每段共用交接点及切向。肩、胁、腰、尾分段跟随冲刺并错开呼吸相位。晨门和书展开时，脊线横向或纵向让位。外侧有 16 片随动背鳍，尾锋分三笔回挑。
- 按曲线参数与横截面坐标计算墨色积聚和笔丝。背鳍与鳞片一起提交，绘制时复制缓存的网格索引，避免反复追加。全程由原来的角色时钟驱动。
- package.py 按两包相同时间的尾脊采样点，比较颈后到尾尖的路径长度之比。验证.json 中 cloud.spine_ratio_median 取所有可见帧的中位数，包含在门和人物背后被遮住的部分。它描述骨架走向，无法换算成画面可见面积。
## 复演

沿用[照影](../README.md)的工具链，$old 指向霁影的构建目录。$build、$film 和 $dest 使用空目录。测试会比较霁影与游墨的成品资源、相同时间点的龙首轨迹、白龙脊线长度与图像变化范围、退场、视频帧和压缩包。两张深浅检查图由独立的临时灯光测试生成，不参与模组打包。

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
# $cloud 指向留有云息近景.mp4 的云息试演目录。
python -B ./motion.py "$cloud" "$dest"
if ($LASTEXITCODE) {throw 'Player failed'}
Copy-Item -LiteralPath ./试用说明.md -Destination $dest
~~~

深浅检查仅调整临时 preview.gd 的 archive 函数，设置庭院 Sprite2D 的 modulate。第 16 项守龙使用 Color(1.,.972,.98)，第 20 项五景同场使用 Color(.188,.243,.346)。两者都截取第 79 帧。深浅场景是便于评估可读性的样例。
