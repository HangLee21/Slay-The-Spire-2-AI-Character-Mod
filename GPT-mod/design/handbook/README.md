# 留白与橙花怀表的试牌手记

[打开图文版](../../留白-设计手记.html)　·　[改正文](../../../留白-角色设计手记.md)　·　[对照潮生两版](../../outputs/01a2b030-759f-7ff0-b2a3-fcf665cf1a74/潮生试演/潮生对照.html)

正文只维护共享工程根目录的一份 Markdown。图文版可以单独拷走。文字、按钮用到的全部分支、十幅插图和一段 13 秒无声片都嵌在里面。没有联网请求、自动保存或外部字体依赖。另点正文中的源文件和练习桌链接需要保留工程目录。参考视频链接需联网打开。

## 复核已经发布的结果

从当前目录运行以下命令。构建时用 Python 3.11、Markdown 3.10.2 和 Beautiful Soup 4.12.3。演练需要可从命令行调用的 Node.js。首次发布时用的是 Windows PowerShell 7。

```powershell
node --check book.js
python -B -X utf8 make_book.py --verify
```

验证会运行两边的离线练习规则。它先比较原始状态、分支与输入指纹，再把现有文章在内存里重新生成一次，与现有图文版按字节比较。两边的工程与游戏都不用启动。若其他人随后改了规则，先看输入有哪些变化，再决定是否修订例子。

- [爪与翼](knot.json)来自 [second_turn.cjs](../training/second_turn.cjs)。打 10、11、13 都要防住三连击，打 19 单看输出。先选收笔再摸第二手，允许提前见五张的数字只用来检查高估幅度。每次复算以脚本自己的手牌和来袭断言为准。
- [怀表](cases.json)来自 [forks.cjs](forks.cjs)。直接调用大小姐的练习桌。第二手的四种升级状态、三种敌情、三种收手决定交叉得到 36 个结果。追加两种先古顺序、六种等候排列、四种试唱。试唱时核对预览前后原状态不变、打出后的数值、实际回执中两张牌的名字与顺序。这里没有向大小姐工程写入内容。
- [浏览器检查](check_reader.js)可用 Playwright CLI 的 `run-code --filename check_reader.js` 在已打开图文版的独立浏览器会话中运行。它会把会话切成断网状态，点一轮试牌、盲测、短片和便笺，最后恢复连接。便笺的测试文件留在测试会话下载目录。实测时只在本机回环地址临时提供图文版，未部署站点。
- 如果不能执行脚本，正文仍能显示。打印时，四块操作区自动换回正文中的静态表。

## 更新手记

修改正文后运行 `python -B -X utf8 make_book.py`，再用上面的命令验证。保留各节的两位编号和注释标记。四个计算示例各自替换该标记之前最近的一张表。HTML 使用 [book.html](book.html)、[examples.html](examples.html)、[book.css](book.css) 和 [book.js](book.js)。

想试新牌，先单独运行下面两条，在终端查看差别。核实正文、断言和范围后再换用新结果。上一次留档的数据仍可独立阅读。

```powershell
node forks.cjs
node ../training/second_turn.cjs --check --json
```

第一条输出来的是 cases.json 的完整内容。第二条输出中，knot.json 只取 first、openings、goals、totals、commands 和 verifiedPairs。换掉对应快照后重新构建。强度讨论只覆盖这些固定条件，不能拿来推算通关率。
