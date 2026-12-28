# 选角修画 v0.3.5

本目录是独立的美术试用版。原工程保留 v0.3.3，上一版回能试用版在 ../energy。成品的选角色彩和比例见输出目录下的选角实景.png。art/select.png 是绘画底稿，角色分层、头部比例和银白光照由场景在运行时完成。

## 复现

1. 在本目录执行 `python -B stage.py`。它调用 ../energy/stage.py 准备 v0.3.4，再将图稿、绘画记录与六个选角场景文件放入独立的临时工程。最后一行 PORTRAIT_STAGE_OK 后是新工程的路径。已有经过核对的 v0.3.4 临时源码时可传 `--from-034 <原工程> --dest <全新目录>/GPT-mod`。后一种方式会在同一卷复用未更换的 PNG，避免在该临时副本中直接编辑图像。
2. 将输出的工程路径记为 $work。以下 PowerShell 命令沿用 ../energy/build.ps1 的游戏目录、BaseLib 和 Godot 控制台路径。每一步均需成功。

```powershell
$lab = Split-Path -Parent $work
$proto = Join-Path $work 'prototype'
$build = Join-Path $lab 'publish/Liubai'
python -B "$proto/generate.py" --check
python -B "$work/design/art/check_art.py" --all
& "$proto/compile.ps1" -GameDir $GameDir -BaseLibDll $BaseLibDll -OutputPath $build
python -B "$proto/Pack/pack.py" --godot $Godot --output $build
python -B "$proto/Pack/pack.py" --godot $Godot --output $build --verify-only
& "$proto/check_build.ps1" -BuildPath $build
python -B "$proto/MotionChecks/check.py" --godot $Godot --pck "$build/Liubai.pck" --negative-controls *> "$lab/motion.log"
```

3. 在空的 Godot 4.5.1 项目中放入 inventory.gd。用两个独立进程运行 `--headless --script res://inventory.gd -- <PCK> <结果路径>`，把旧版和新版清单分别保存至 $lab 下的 v034.json 和 v035.json。运行 `python -B publish.py <v0.3.4源码目录> <新源码目录> <交付目录>`。打包前会核对资源的原始指纹和导入指纹，限制本次改动范围，并核对三个发布文件的字节。
4. 在同一空项目中加入 capture.gd，使用图形渲染器、Dummy 音频和 `--script res://capture.gd -- proof <截图目录> <PCK>`。生成 full.png 及眼部检查帧。把 proof 改成 joins 可检查衣领与下巴的动态重合，sample 可保存交互关键帧。film 模式把 RGB24 画面发给本机回环端口 LIUBAI_RECORD_PORT 对应的录制器，1920×1080，60 帧每秒，共 420 帧。
5. compare.html 中的 ___BEFORE___、___AFTER___ 和 ___FILM___ 分别填入两张 full.png 和录制 MP4 的 Base64 数据。页面本身不依赖外部资源。

## 下次换画

眼部遮罩以 1672×941 的绘画坐标为基准。更换眼形时，检查 eyes.gd 中的矩形、eyes.gdshader 的两组眼睑边缘、harbor_light.gdshader 的眼部留色和 harbor_parts.gd 中的下颌轮廓。头部、眼睛、发饰亮点和交互范围共同使用 harbor.gd 的头部变换。战斗角色继续使用原本的材质。

