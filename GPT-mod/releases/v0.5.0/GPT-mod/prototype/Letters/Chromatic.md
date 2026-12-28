# 色彩哲学家 · 接口核验

本地静态核对范围为 `sts2.dll` 构建 `5b7e59a8`、BaseLib 3.4.10 和 Harmony 2.4.2。Roslyn 对当时 19 份项目源码做了内存语义检查，零错误、零警告。未启动游戏。核验时事件表只有 `ColorfulPhilosophers` 标为“需扩展”。

BaseLib 已把留白加进角色和解锁池，未发现它扩展本事件的独立颜色列表。补丁只在静态属性 `CardPoolColorOrder` 读取后追加一次 `InkCardPool`。若列表已有留白、接口签名改变或语言键不齐，保留原候选。原版继续排除未解锁池和自己的颜色，再等机会删减到至多三个选项。补丁不调用随机数，也不替换奖励流程。增加候选后，同种子的其他角色可能看到不同组合。

- 颜色键前缀为 `COLORFUL_PHILOSOPHERS.pages.INITIAL.options.CARD_POOL∴LIUBAI-INK_CARD_POOL`，中间的 ∴ 是 U+2234。分别追加 `.title`、`.description`。键取自能量颜色名，和牌池标题无关。
- 组合检查覆盖 1 至 6 个有效颜色。5 色选 3 时每色理论入选率为 3/5，6 色选 3 时为 1/2。游戏内待验留白本人不见银紫、其他角色最多见一次、选中后按普通、罕见、稀有依次出现留白牌奖励。
- 按本版 BaseLib 的命名空间前缀与原生类名转换，`AfterTheSpire`、`L10`、`P01` 至 `P03` 分别对应 `LIUBAI-AFTER_THE_SPIRE`、`LIUBAI-L10`、`LIUBAI-P01` 至 `LIUBAI-P03`。五个标题均与项目简中表匹配，现有类名无需额外 `CustomID`。
