# 留白 · 双语文本维护

游戏侧提供简体中文 zhs 和英文 eng。每种语言都有角色、卡牌、能力、遗物、药水、事件和先古七张表，共 529 个键。浏览器里的演练和资料页采用简体中文。修改源文件后，从工作区根目录用 Python 3.11 以上重新生成。

~~~powershell
python -B GPT-mod/prototype/generate.py
python -B GPT-mod/prototype/generate.py --check
node GPT-mod/design/training/test_effects.cjs
~~~

- 中文基础设计见 [cards.json](../data/cards.json)、[items.json](../data/items.json) 和 [power_hints.json](../data/power_hints.json)。角色、先古与普通事件片段在 [zhs](zhs/)。选牌提示在 [selection.json](../../prototype/Actions/selection.json)。信件事件和特殊物品还需核对 [Letters](../../prototype/Letters/) 的本地片段。
- 英文源文案在 [eng](eng/)。所有动态参数都沿用中文模型的键名与格式。英文能力名从同一张英文牌读取。只翻译 power_effects.json 的持续部分，入场动作仍由卡牌本身说明。
- [生成器](../../prototype/generate.py) 逐表检查键、数字、格式占位符、访问次数和建筑师战斗控制值。单张卡的固定数字和动态变量要保留对应关系。生成后的模型与 [Localization](../../prototype/Localization/) 打包表不要手工改动。
- 游戏内的费用图标、长英文牌名、放大字号、换行与动态值高亮仍须实机核对。桌面检查只确认文案和模型一致。

| 中文 | English | 说明 |
| --- | --- | --- |
| 留白 | Liubai | 稀有牌 R13 与角色同名 |
| 收笔 | Last Stroke | 最后手打的攻击或技能 |
| 爪结、翼结 | Claw Knot, Wing Knot | 回合交界的遗物状态 |
| 续写、转意 | Continue, Pivot | 同类与异类开手 |
| 六瓣结、双生龙结 | Six-Petal Knot, Twin Dragon Knot | 初始遗物与先古升级 |
| 落鳞 | Shed Scale | 衍生技能 |
| 一翼遮天 | Sheltering Wing | 古老牙齿对应的技能 |
| 未完之书 | The Unfinished Book | 尘封魔典对应的能力 |
| 等我们出去以后 | When We Get Out | 同一封信的三个选择 |
| 半张船票 | Half a Ticket | 在下一次休息处翻面 |
