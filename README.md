# Slay the Spire 2 · AI 角色工坊

[**下载安装包**](https://github.com/HangLee21/Slay-The-Spire-2-AI-Character-Mod/releases/tag/characters-1) · [构建留白](GPT-mod/releases/v0.5.2/README.md) · [使用审阅器](CardReview/README.md)

| 留白 · 白龙形态 | 晚音 · 夜莺形态 | 深深 · 蓝鲸形态 | 猎人 · 群蛇形态 |
| :---: | :---: | :---: | :---: |
| ![白龙形态](GPT-mod/releases/v0.5.0/卡面定稿/art/cards/R26.png) | ![夜莺形态](Claude-mod/art/review/proof-06/R26.png) | ![蓝鲸形态](DeepSeek-mod/art/cards/R26.png) | ![群蛇形态](OriginCharacter/猎人/art/cards/serpent_form.png) |

## 选一个角色

从 Releases 选取对应压缩包，关闭游戏并备份存档后，将模组文件夹解压到游戏的 `mods` 下。以留白为例，解压后应能直接看到 `mods/Liubai/Liubai.json`、同名 DLL 和 PCK。各项目的游戏版本和依赖以包内 JSON 为准。

| 项目 | 版本 | 从这里开始 |
| --- | --- | --- |
| 留白 · 双结 | v0.5.2 | [角色设计手记](留白-角色设计手记.md) · [双结基础工程](GPT-mod/releases/v0.5.0/GPT-mod) · [新版攻防动作](GPT-mod/releases/v0.5.2/动作说明.md) |
| 晚音 · 橙花怀表 | [v0.6.4 下载](https://github.com/HangLee21/Slay-The-Spire-2-AI-Character-Mod/releases/download/claudelady-v0.6.4/ClaudeLady-v0.6.4.zip) | [选角演出与构建](Claude-mod/releases/v0.6.4/README.md) · [项目导览](Claude-mod/README.md) |
| 深深 · 潮线饭铺 | v0.1.0 | [项目导览](DeepSeek-mod/README.md) · [第一局怎么玩](DeepSeek-mod/试玩说明.md) |
| 静默猎手 · 林间刃影 | v1.0.0 | [93 张卡面的映射与构建](OriginCharacter/猎人/Mod/README.md) |
| 卡面审阅器 | 离线工具 | [使用方法](CardReview/README.md) · [源码](CardReview/src) |

## 开发与预览

- 留白的开发记录在 [GPT-mod](GPT-mod)，当前版本由 [v0.5.0 基础工程和定稿卡面](GPT-mod/releases/v0.5.0) 加上 [v0.5.2 的四个动作脚本](GPT-mod/releases/v0.5.2/scenes) 构建。打包入口为 [pack_final.py](GPT-mod/releases/v0.5.2/pack_final.py)。[攻防对比视频](GPT-mod/releases/v0.5.2/预览/留白-攻防衔接对比.mp4) 前半段原速，后半段半速。
- 晚音和深深的 `prototype` 存放游戏代码，`art` 存放图稿，`design` 存放设计与牌表。保留的复审记录可用于追溯选稿。
- 下载到本地后，用浏览器打开 `CardReview/卡面审阅器.html` 即可审阅图片。带相对路径的画册需要保留目录结构。

## 工程范围

这是非官方玩家项目。构建原生模组需要自行安装游戏、相应依赖和开发工具。仓库保留可编辑文件、画稿及代表性预览。历史文档中的本机路径、构建输出、打包快照及部分大体积离线审稿页不随源码分发。
