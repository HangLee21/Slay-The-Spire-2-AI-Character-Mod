# Claude 大小姐 · 橙花怀表

原画、卡表和制包脚本随源码提供。下文提及的旧版备份与本地输出目录保留在开发机。

**晚音 v0.6.4 · 回廊赴约**　[下载安装包](https://github.com/HangLee21/Slay-The-Spire-2-AI-Character-Mod/releases/download/claudelady-v0.6.4/ClaudeLady-v0.6.4.zip)　·　[在回廊里看她](releases/v0.6.4/预览/回廊.png)　·　[互动说明与源码构建](releases/v0.6.4/README.md)

晚音换上了新的选角立绘。点一下她的脸，趁她还没收扇再点一次。怀表与钟楼共用三刻。此版带有 94 张牌的战斗演出，保留了 v0.3.5 的牌效。

**晚音 v0.3.5 · 第六轮定稿**　[第六轮复审](晚音-第六轮复审.html)　·　[94 张游戏选图](晚音-第六轮卡表.json)　·　[旧版备份](output/ClaudeLady-before-nightingale-v0.3.4/)

本次仅替换[《夜莺形态》](art/review/proof-06/R26.png)的卡面，沿用 v0.3.4 的其余 93 张和全部牌效。原生包按第六轮卡表的 file 字段取图，含《只许你来》。22 张宽图在临时导入目录按 25∶19 居中取景，原图保持完整。运行 `python -B tests/reviewed_art.py` 可逐张比对复审页内的原图指纹。

**晚音第二轮复审**　[对照 31 张改稿](晚音-第二轮复审.html)　·　[31 张实卡同屏](晚音-31张复审同屏.png)　·　[原批注与构图](art/review/proof-02/批注.tsv)　·　[第二轮卡表](晚音-第二轮卡表.json)

打开默认看本批，切到「原画」左看新稿、右看首轮稿。搜「留白」看双人图，搜「怪物」看客串。另 63 张在「未改」里。两轮分别保存进度，首轮的意见列在「上次意见」。第二轮的勾选只写入浏览器，导出 JSON 可以交接决定。

[改稿源文件](art/review/proof-02/)单独存放，按第二轮卡表的 file 字段取用。12 张原稿略宽，实卡视图按 25∶19 居中显示，原画视图可看全图。入包前须按选定版本检查原生尺寸。本轮没有改动游戏或原画册。使用 `python tools/proof_round2.py` 可重新生成第二轮审阅页，另需 FFmpeg 或 imageio-ffmpeg。

**晚音卡面审阅**　[打开审阅页](晚音-实卡审阅.html)　·　[94 张同屏](晚音-94张同屏.png)　·　[实卡卡表](晚音-实卡卡表.json)

用浏览器离线打开，点「同屏」看整套，选「原画」和「改稿」对比打击、防御与 SUSPENDED。进度存在当前浏览器，换设备前请先「导出记录」。轻量版导出原图时，如有提示，选择本项目的 `art` 文件夹。安装 Python 3.11 和 Node.js 22 以上后，可在本目录运行 `python tools/card_review.py`，用相邻的 CardReview 重新生成卡表和审阅页。

**游戏测试版 v0.3.5**　[下班试打清单](design/第一次赴约.md)　·　[本地安装包](https://github.com/HangLee21/Slay-The-Spire-2-AI-Character-Mod/releases/download/characters-1/ClaudeLady-v0.3.5.zip)　·　[三个游戏文件](dist/ClaudeLady/)

**联机彩蛋**　[《西边第三扇窗》选人演示](晚音与留白-窗边回信.html)　·　[触发规则与联机试法](design/第一次赴约.md#西边第三扇窗)　·　[给留白龙娘的手稿](design/给留白的龙娘-西边第三扇窗.md)

本机已经安装。下次启动时检查 BaseLib 和「Claude 大小姐 · 橙花怀表」是否启用，选 Claude 大小姐开始新局即可。下方的两本网页和短片可以离线预览，无需复制到游戏目录。

[进《初见》](Claude大小姐-初见.html)　·　[看一段无声演出](output/Claude大小姐-橙花赴约.mp4)　·　[看原画和试牌](Claude大小姐-随身设计稿.html#album)　·　[翻透明图标](Claude大小姐-随身设计稿.html#iconbook)

想一起带走，可以拿这份[随身茶会](output/Claude大小姐-随身茶会.zip)。解压后有两本独立网页、38 秒无声短片、[扇后小事](output/Claude大小姐-扇后小事.png)和六张透明表情。手机、电脑都可以用浏览器打开网页。文件管理器内置的预览有时不会运行脚本。

## 初见

- **看她一眼。** 等黑扇抬起来，再看一次。也可以碰一碰茶杯，或者连拨三次怀表。
- **启程。** [月下回廊](Claude大小姐-初见.html#battle)可试合扇刺击、开扇护脸、抬表、碎瓷、退信和夜莺展翼。点发条鸟让它先出手。支持连演、暂停、半速和重置。
- **路上。** [营火和商店](Claude大小姐-初见.html#journey)各有两种神情。看看地图标记，猜拳分一块饼干，或翻[六张小表情](Claude大小姐-初见.html#feelings)。[演出手稿](design/初见与演出.md)记下选角交互、12 段动作、原画位置和独立检查方法。

## 卡面和试牌桌

[茶会精选](output/Claude大小姐-茶会精选.png)　·　[全卡面一览](output/Claude大小姐-全卡面一览.png)　·　[图标一览](output/Claude大小姐-茶会图标.png)　·　[93 幅原图、3 幅对照、25 枚图标与离线画册](output/Claude大小姐-橙花茶会-93幅卡面.zip)　·　[全部分镜](design/卡面分镜.md)

93 种牌已配齐卡面。打开[插画集](Claude大小姐-随身设计稿.html#album)可看 18 幅精选、40 组对页、第三批 75 幅新画或全册。点图放大，左右滑动或按方向键翻页。点“放到手里试”会开启一局，试完可以从牌桌返回同一幅。

- 《打击》和《防御》沿用留白新版的取景，画扇骨碰到鸟喙、茶匙撞上扇沿的那一瞬。这两张和《SUSPENDED》都能切回早期构图。
- 想看她俩一起上场，先看[《悄悄话》](Claude大小姐-随身设计稿.html#art-U30)，再看[《替我说一声》](Claude大小姐-随身设计稿.html#art-M03)。
- [25 枚图标](design/图标一览.md)对应 18 个能力状态、1 个退信标记、4 件遗物和 2 瓶药水。

## 夜莺稿 0.2.1

**三费红章。** [SUSPENDED](design/金卡-SUSPENDED.md) 选一名敌人，它本轮给你的伤害和减益全退回去。升级获得保留，打出照样消耗。[两只茶壶](Claude大小姐-随身设计稿.html#red)可以换目标试手感。[等一封重信](Claude大小姐-随身设计稿.html#return)可以留到第二回合，看看书记官怎样打穿自己的甲。点 [有三费，退信还是吹哨？](Claude大小姐-随身设计稿.html#gold) 可调敌人伤害、护甲和是否补一张打击。

**先试最后一费。** 点顶部[试一手](Claude大小姐-随身设计稿.html#play)。夜莺已经唱过，指针还留在两刻。此时收手，本回合打 15，下轮多抽 4 张。按一下撤回，再出打击，本回合打 16，下轮多抽 2 张。点“从头打”能看见三费变身的代价。

- [角色设计提案](Claude大小姐-角色设计提案.md)和[四姿设定页](Claude大小姐-设定页.html)保留选角与持扇姿势。留白把迟到的人拉到身边，Claude 只会悄悄往旁边让出半个位子。
- [93 种牌的规则和取舍](design/卡牌设计稿.md)包含常规 81 种、初始 4 种、先古 2 种、联机 5 种与衍生 1 种。R26 是[夜莺形态](Claude大小姐-随身设计稿.html#night)，R13 [SUSPENDED](design/金卡-SUSPENDED.md)的红章彩蛋仍在。
- [平衡试算](design/review/平衡试算.md)比较四件遗物、形态上限和两条旧循环。[重复度复核](design/review/重复度复核.md)列出相对 0.1 改效果的 37 张牌，另有 2 张只改名。牌表可筛选这两组和 12 张带等候效果的牌，展开即可对照旧稿、查看搭配或单独试打。
- [插画索引](art/album.json)保留初版网页画册及首轮审阅用图。插画用内置 image_gen 绘制，参考图和提示词记录见[起始牌](art/prompts/cards/起始牌-首批.json)与[橙花茶会](art/prompts/cards/橙花茶会-第二批.json)。

## 能试到哪一步

网页含 11 个场景。每张牌都能从牌表送到试牌桌，展开换表区可升级该牌、喝药或更换遗物。四套自由试牌可换随机起手。点击对手选择目标，点击手牌打出。可撤回、重做，改动配置会重开场景。联机效果只记同伴的资源。常规试牌用发条鸟、双茶壶和守夜座钟。红章题另有带虚弱的黑壶和钟楼书记官。

v0.3.5 使用本机 0.115.0 游戏引用与 BaseLib 3.4.10 编译。93 张原牌、1 张联机限定衍生牌、18 个能力状态、1 个退信标记、4 件遗物、2 瓶药水均有简中和英文文本。可对照[规则源码](prototype/Turns.cs)、[退信逻辑](prototype/Suspended.cs)与[浏览器规则](web/engine.js)。

游戏版包含[原生场景](prototype/Visuals/scenes/)、角色贴图和出招请求。[dist/ClaudeLady](dist/ClaudeLady/) 中的 DLL、PCK 和清单已通过编译、资源挂载和本机安装核对。还没有启动游戏或进真实联机。问号房故事仍是草案。

## 更新画册

把新 PNG 放在 [art/cards](art/cards/)，在 [art/album.json](art/album.json) 登记编号、文件和图注。保留旧稿时另取文件名。打击和防御分别使用 `B01-fan.png` 与 `B02-fan.png`，原来的两张人物稿仍可翻看。插画源文件保持原样，读本使用原尺寸的 WebP 副本。只改图注或页面时可跳过第一行。

```powershell
./tools/prints.ps1
python -B -X utf8 tools/book.py
python -B -X utf8 tests/art.py
python -B -X utf8 tests/reader.py
python -B -X utf8 tools/album_pack.py
```

第一行使用带 libwebp 的 FFmpeg，也可用 `-FFmpeg` 指定路径。插画核对会检查提示词引用的同级 GPT-mod 素材。最后两行使用 Python Playwright 和本机 Chrome。导出命令会把一览图和原画压缩包放入 [output](output/)，逐一核对压缩包内的文件。只看画册或试牌，直接打开 HTML 即可。

## 修改和复核

以 [卡牌设计稿.json](design/卡牌设计稿.json)、[items.json](design/items.json) 和 [decks.json](design/decks.json) 为准。[cards.json](design/cards.json) 是自动生成的原生规则输入，手改会被覆盖。首轮 36 张的历史说明见[旧稿](design/首轮试牌-36种.md)，旧设计和对应试牌程序在 [history/tea-v01](design/history/tea-v01/)。[0.2 红章原稿](design/history/tea-v02/R13.json)单独存档。

在 Claude-mod 目录用 PowerShell 7 运行。现有离线数据无需从游戏重新提取。只想复核规则时，运行下面前六行即可。涉及浏览器的最后一行使用本机 Chrome 和 Python Playwright。

```powershell
python -B -X utf8 tools/book.py --check
node tests/engine.cjs
node tests/table.cjs
node tests/return.cjs
node tests/cycles.cjs --check
./prototype/Checks/run.ps1
node tools/balance.cjs --check
python -B -X utf8 tools/report.py --check
python -B -X utf8 tests/reader.py
```

复核记录包括 558 组基础预览、2,232 组 JS 与 C# 单次结算、两条旧循环回归、47,328 组资源检查以及跨回合交互。红章另测 704 组伤害条件、起手赴约、减益增量、过量伤害和选敌。C# 测试使用命令替身。另用本机程序集的元数据核对五个 Harmony 补丁的签名。两者均未启动游戏。浏览器覆盖 320、390、768、1366 像素四种宽度，页面在离线模式下运行。

修改规则后按顺序重新生成。原版对照只读本机未加密的中英本地化表，留白牌表默认读取同级 GPT-mod。若只想核对旧记录，在各生成命令后追加 `--check`。本机路径如下。

```powershell
$game = 'E:\SteamLibrary\steamapps\common\Slay the Spire 2'
$base = 'E:\SteamLibrary\steamapps\workshop\content\2868840\3737335127\BaseLib\BaseLib.dll'
node tests/cycles.cjs
node tools/balance.cjs
python -B -X utf8 tools/report.py
python -B -X utf8 tools/review.py --game $game
python -B -X utf8 tools/book.py
python -B -X utf8 prototype/generate.py
./prototype/compile.ps1 -GameDir $game -BaseLibDll $base
./prototype/check_build.ps1 -NativeOnly
./prototype/Checks/bindings.ps1 -GameDir $game -BaseLibDll $base
```
