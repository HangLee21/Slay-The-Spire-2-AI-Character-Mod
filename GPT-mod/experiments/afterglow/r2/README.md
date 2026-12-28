# 照影修订 · 守龙与龙骨长城

这是 [照影](../README.md) 的独立美术修订，沿用 v0.3.9 的程序集、清单、296 张贴图与战斗动作。只覆盖 `scenes` 中的五个同名文件。初版仍可单独构建。

- 守龙保留原画及口鼻动作。颈部从鬃毛下方起笔，覆盖关节，颈根半宽由 18 增至 32。鳞片两侧的透明过渡收窄，鬃毛沿外弯分层。与守龙合开时，晨门降到颈弯前。
- 前景墙与角色同属 Puppet，绘制顺序在衣裙之后、攻击光效之前。背景与前景共用能力数据、时间和材质，塔基与门槛都采用站位的局部坐标。场景退出时一起释放。
- 压力检查额外核对前景的可见性、场景变换、图层顺序与计时。成片按实际 PCK 离线排演。对照页两边的拍摄使用同一个渲染设备、相同时刻与同一个剧情脚本。

## 重现

沿用上级工程的 PowerShell 7 环境。在本目录运行以下命令，路径使用绝对路径。`$old` 是初版的工作目录。`$build` 与 `$film` 指向未使用的工作目录，`$dest` 是单独的交付目录。近景仅录制守龙、长城和五景合开，三段各四秒。

```powershell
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
```

录像脚本复用上级的录制流程，生成的临时文件仅写入工作目录。全景核对角色所在区域以排除字幕，近景核对整幅画面。两种检查都解码到最后一帧，并核对采样帧与未压缩的参考帧。离线检查结果见交付目录的 `验证.json`。
