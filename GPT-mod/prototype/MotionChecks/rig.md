# 留白战斗骨骼回归

用官方 Godot 4.5.1 控制台程序和一个空工程。[动作检查](README.md) 的 check.py 已包含本项，使用 --record 时结果存入 last-run.json 的 rig 字段。程序打印的 Scratch 目录内有 project.godot 和记录器根据 InkMotion.cs、包内贴图尺寸生成的 tracks.json。要对同一份 Liubai.pck 单独重跑骨骼检查，在项目根目录执行下面的命令，替换前三行的路径。

~~~powershell
$godot = 'E:\Tools\Godot_v4.5.1-stable_win64_console.exe'
$pck = 'E:\Build\Liubai.pck'
$work = 'E:\Scratch\liubai-motion-check-xxxx'
Copy-Item -LiteralPath 'GPT-mod/prototype/MotionChecks/rig.gd' -Destination $work
& $godot --headless --path $work --script res://rig.gd -- $pck (Join-Path $work 'tracks.json')
~~~

退出码为 0、日志有 RIG_OK 且没有 ERROR 才读取工程内的 rig.json。失败时根据 RIG_FAILED 后的动作名和部件名定位。旧报告可能仍在，不能凭文件存在判断通过。

## 如何读结果

程序挂载 PCK，先确认没有播放器时仍可展示原画。随后按 C# 记录重建五条轨道和下一动作设置，在战斗场景入树前添加 AnimationPlayer。第一份实例用 Godot 正常调度，验证 Puppet 同帧跟上 Relaxed。第二份实例按 30、60、120 Hz 逐步执行播放器的 advance 和包内 Puppet 的 _process，观察真实节点。这里的频率是测试步长，frames 还包含定点和过渡检查。

| 指标 | 读法 |
| --- | --- |
| rates | 每档覆盖 12 个动作。待机稳定后比较相邻两帧头、腰、翼、发、裙、手、尾尖的局部位置，取其中最大位移。眼睛、旧图切换和整人平移不计。idle_stalls 统计八点全都移动不超过 0.0001 像素的帧对。 |
| idle_clear_pairs | 从旧图连续保持 ready 的 idle_same_ready_pairs 中，再筛出两帧新面部材质都没有闭眼的帧对。idle_blinks 统计观察期内闭眼程度超过八成的段数，三次采样起始相位不同，段数可以不同。还检查了表情层是否跟随头部，以及倒地后是否闭眼。 |
| same_art | 每个动作里，pairs 统计相邻两帧未切换旧图的次数，moving 统计其中关节仍有位移的次数。只记录，不据此判定好坏。匀速、攻击停顿和死亡定帧均可通过。 |
| contacts | 在 13 个时点检查姿势和位移。hand_x、tip_x、hip_y 是 Puppet 内的局部坐标，不含前冲距离。连击在 188 毫秒核对伸掌，在 460 毫秒核对扫尾。 |
| travel_error_px、clock_error_ms | 时间跟随播放器，位移在过渡结束后对照原轨。常规动作在 80 毫秒后对照。连续前冲只走剩余距离，按各自触点检查。受击等动作回移最长 120 毫秒。 |
| stance_drift_px、ground_overrun_px | 前者比较待机首帧与后续双脚的落点，后者记录脚底基准点越过地线的最大距离。起跳和收腿不计为离地错误。 |
| paint_overrun_px、idle_paint_gap_px | 从鞋的实际图集区域逐列取透明度至少 50% 的最下缘，求凸包后按每帧的变换投影。可见鞋底越过地线须小于 2 像素，静立时近脚贴地差须小于 1 像素。 |
| min_hand_gap_px | 取两种手势图集上的手心，以袖口的实际变换换算到局部坐标。探爪、扫尾与连击的双手不得近于 15 个单位。 |
| return_transitions、return_gap_px | 探爪尚未收完就再次出招，记录过渡次数和两手中心的最小距离。与完整攻击的 min_hand_gap_px 分开统计。 |
| first_sweep_backstep_px、contact_head_step_px | 探爪在 188 毫秒后立刻接追击，测回移距离和头部相邻采样最大位移。双脚在新的命中时刻回到规定落点，影子在过渡期跟随角色。 |
| ankle_gap_px、elbow_gap_px、knee_gap_px | 对照大腿、小腿与鞋的端点，检查袖口接点到上臂轴线的垂距和连杆长度。一般几何误差容限为 0.025 像素。 |
| death_drift_px、mirror_error_px | 倒地后持续观察 1.6 秒，再独立测试隐藏整段死亡后显示、整树换父节点、复活起身，以及父级缩放和左右镜像。 |

检查不启动游戏或载入模组 DLL。它能发现节点错位、时序走偏、错误回待机和原图叠显。游戏实际发出哪些动作、联机同步、显卡帧率、画面遮挡和美术观感仍须另验。若更换图集、部件名、尾网格或关键姿势，应同步复核测量点与允许范围。

## 验证检查确实能报错

在同一个 PowerShell 窗口执行以下反例。它只在空工程新建一份错误记录，让死亡动作结束后强行回到待机。应返回退出码 1，并报告 Normal death player restarted。换回原 tracks.json 后结果应与首次正例一致。

~~~powershell
@'
from pathlib import Path
import json, sys
work = Path(sys.argv[1])
data = json.loads((work / 'tracks.json').read_text(encoding='utf-8'))
data['player']['next']['Dead'] = 'Idle'
(work / 'bad-rig-tracks.json').write_text(json.dumps(data), encoding='utf-8')
'@ | python -B - $work
& $godot --headless --path $work --script res://rig.gd -- $pck (Join-Path $work 'bad-rig-tracks.json')
~~~
