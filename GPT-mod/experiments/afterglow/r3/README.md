# 回环 · 守龙的姿态与分层

以 [照影修订](../r2/README.md) 为对照。保留前景的城墙。构图研究参考[白龍](https://mall.iopenmall.tw/066496/index.php?action=product_detail&prod_no=P6649611603250)的前后交叠和[角色立绘](https://www.biubiu001.com/yys/17237.html)中从肩上探出的姿态。外部图片只用于观察，所有绘制使用留白原有的材质。

- 头部前伸，躯干从另一肩后弯下，穿过人物后方后折返至裙前。战斗朝向和相机变换都沿用角色节点。
- 五段曲线的首尾共用位置和切向，同一处鳞片沿脊线连续采样。分界选在右侧回弯处，前后材质共用时间、行进量和呼吸相位。移动时龙吻跟随前冲距离的 82%，尾端跟随 39%。
- 新的着色器分支只在守龙的鳞片上启用。前景图层与长城共用，撤掉其中一张能力不会让另一张一起消失。
- 相对照影修订，成品的变化仅限于 place_dragon.gd、scenery.gd 和 ink_place.gdshader。编译从月落开始，沿用照影的动作资源。其余两个同名脚本用于恢复上一版长城。

## 复演

使用上级 [照影](../README.md) 的工具链。以下命令在本目录执行。$old 指向 r2 的 BuildWork。$build 与 $film 使用新目录，$dest 单独存放交付文件。若提供同批姿态小样，在 $film 的同级目录下放入 frames/arc/stage-016.png、frames/bow/stage-016.png。缺少小样时，网页仍可对照两版成品。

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

record.ps1 在临时的预览工程里生成接点追踪记录。检查时实际分别计算两层的几何，验证头颈连接、前后景的交接、出招前移和退场。验证.json 的 spiral 表示逐帧轨迹检查。scenery 中的耗时为脚本构造几何的本机采样，测试期间有并行录制，不能从这些数值推断实战帧率。
