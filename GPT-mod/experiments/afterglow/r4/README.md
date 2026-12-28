# 云息 · 守龙的去留与动势

继承[回环](../r3/README.md)的角色与动作。回环在留白身前有第二道龙尾，贴近人物时容易误认作衣带。云息将白龙放回背后，只在龙首、颈部和零星的鳞上保留实体轮廓。

- place_dragon.gd 由龙首变换反算后颈，两段三次贝塞尔共用肩部切向。头、肩、云尾的前冲位移分别取 82%、54%、18%。晨门展开时云尾升起。宽笔触和细丝分两批提交，中间绘制鳞片，三个部分按同一条路径取样。
- scenery.gd 让前景节点只负责长城。ink_place.gdshader 区分云丝和鳞片。其余两个场景脚本沿用上版，用于从照影基线恢复相同的分层与角色动作。
- 画室展示原始概念稿。成品复用模组原贴图，概念稿无需导入 Godot。

## 复演

在本目录沿用[照影](../README.md)工具链。$old 为回环的构建目录，$build 与 $film 需要新路径。$dest 指向云息试演目录，预先保留其中的概念稿子目录和三张原图。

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

record.ps1 在临时场景里检查前景归属，并对成片中的守龙采样头颈、肩部两个接点。package.py 校验前后两版清单、动作与场景测试、抽帧像素及压缩包内容。验证.json 的 cloud 记录可见帧轨迹，scenery 中的耗时为本机脚本构造几何采样，不能推断实战帧率。
