# 留白的木偶训练场

这是纯本地的规则推演。经典脚本 `engine.js` 暴露 `globalThis.LiuEngine`，只接受传入的静态卡牌数据和命令。它不读游戏、存档、时钟或网络，也不触碰页面。按同一种子、牌序和操作可以重演一场练习。

## 接入

```js
const { create, step, view, dragonForecast } = globalThis.LiuEngine
let state = create(cardsArray, {
  deck: ['C15', 'C07', 'U23', 'C16', 'B02+', 'B01', 'R02+'],
  seed: 42, shuffle: false, enemies: 3, enemyHp: 40,
  relics: ['L01', 'L05'], potions: ['P01', 'P02', 'P03']
})
const before = JSON.stringify(state)
state = step(state, { type: 'play', uid: view(state).hand[0].uid })
const prompt = view(state).pending // 振翼已抽两张牌，现在由玩家选丢哪一张
const chosen = prompt.options.find(card => card.id === 'B01')
state = step(state, { type: 'choose', uids: [chosen.uid] })
state = JSON.parse(before) // 撤销整个动作
```

`cardsArray` 为 [cards.json](../data/cards.json) 的完整数组。可把 [decks.json](../data/decks.json) 里的一整条记录作为 `options.deck`，例如 `create(cardsArray, { deck: decks[5] })`。会读取其中的 `cards`、`plus`、`extra` 和 `relic`。D4 额外带受伤，D5 升级白虹，D6 带耸肩无视、未完之书+和额外能量。D7 从尚未铺能力的完整五张开始。

### 开局选项

| 字段 | 用途与默认值 |
| --- | --- |
| `deck` | 牌号数组，升级写 `B01+`，也可传上述整条样例。省略时用初始十张。空数组可用于已铺能力的残局。 |
| `seed`、`shuffle` | 整数或字符串种子。默认种子 1，开场洗牌。传 `false` 时第一项在牌顶。之后的洗牌和随机打击仍使用种子。 |
| `hp`、`maxHp`、`energy`、`draw` | 开局生命、生命上限、每轮基础能量和基础抽数。默认 72、72、3、5。 |
| `enemies`、`enemyHp`、`artifact` | 1 至 3 个木偶，默认单体。后两项统一覆盖木偶血量和人工制品层数。 |
| `relics` | 遗物编号的数组。默认六瓣结，传空数组可练无结或单独依靠白龙形态。双生龙结替换六瓣结。也接受开信刀和棱彩宝石的中文名。显式传入的清单覆盖样例。 |
| `potions` | 药水编号数组，默认 P01、P02、P03 各一瓶。喝完从列表移除。 |
| `ally` | 是否启用伙伴替身。默认按牌组是否含联机牌判断。每轮能手动追击一次，基础伤害 6。替身只记录支援的数值。 |
| `powers`、`discard`、`exhaust` | 额外预置在能力区、弃牌堆、消耗堆的牌号数组。已铺的能力从首轮开始生效。实战手打的掉书袋从下一轮起给鳞。 |
| `knot`、`strength`、`dexterity`、`block` | 特定残局的旧结（爪、翼）、力量、敏捷、起始格挡。一般开局空结，其余为 0。 |
| `noDraw`、`maxPlays` | 可隔离测试禁止额外抽牌、每轮出牌上限。默认关闭限制。禁抽不禁每轮基础抽牌、直接移动和生成。 |

也可把 `enemies` 写成 1 至 3 条配置的数组。每条可指定 `name, hp, maxHp, block, strength, weak, vulnerable, artifact, rage` 和固定循环的 `intents: [{ damage: 5, hits: 3 }, { damage: 0, hits: 1 }]`。`rage` 为见到一张技能后获得的力量，默认零。生命值固定为 6 的三只木偶可快速检查多目标斩杀。

要直接摆出 [第 11 道推演](../data/traces.json)，使用 `{ deck: ['C16','C03','R16'], discard: ['R16'], powers: ['R24'], shuffle: false }`。开局只从指定的牌组取第一手，牌组不足时不提前洗回预设的弃牌。后续抽牌正常洗牌。

额外牌号支持 `INJURY`（受伤）、`WOUND`（伤口）、`DECAY`（腐朽）、`DAZED`（晕眩）和 `SHRUG`（耸肩无视）。试灵魂之力时，可将数组内某张自耗牌写作 `{ id: 'U15', plus: false, noExhaust: true }`，只改该实例。

## 命令

| 命令 | 行为 |
| --- | --- |
| `{ type: 'play', uid: 6, target: 0 }` | 打出实例 6，单体指定位置 0 的木偶。单体省略目标时先询问，其他类型无需指定目标。 |
| `{ type: 'choose', uids: [8, 3] }` | 只提交当前提示允许的实例，依选择顺序结算。选木偶时用它的 0 起编号。允许跳过时提交空数组。 |
| `{ type: 'end' }` | 结算收笔、回合末选牌、木偶行动和下轮开局。龙眠只预存格挡，可以继续出牌。 |
| `{ type: 'potion', index: 0 }` | 饮用当前列表中对应位置的药水。倒流沙会先询问回收对象。 |
| `{ type: 'ally', target: 0 }` | 让替身追击，若目标有指路标记，在命中之前触发。 |
| `{ type: 'rest' }` | 训练获胜且有未使用的半张船票时，单独模拟进入一次休息处，回复至多 8 点生命并翻面。 |

有 `pending` 时只能提交 `choose`。必要选择即使只有一个合法候选也由玩家确认。可选动作即使有候选也能放弃。没有合法对象的部分直接跳过，并保留其他能执行的效果。非法命令抛中文 `Error`，不会改动传入状态。

`step` 始终返回新的可序列化状态。等待选择时保存的是本次命令开始前的状态、命令及已答的选项。继续时按同一随机状态重放这一条命令，直到下个选择或完成。这样既能展示抽牌后新增的候选，也能在选择中途撤销和恢复。界面只保存 `state`，不要将 `view` 当成状态传回。

## 视图

- `status` 为 `playing`、`won` 或 `lost`。另有 `turn, hp, maxHp, energy, block, strength, dexterity, canEnd, canRest, ticketFlipped`。
- `knot` 是仍待响应的旧结，`response` 为本轮已经触发的续写或转意，`responseKnot` 记录解开的那一个旧结，`finish` 是现在停手时会留下的结，`lastCard` 是最近一次有效主动出牌。没有对应值时为 `null`。
- `hand, draw, discard, exhaust` 是牌实例数组，`draw[0]` 在顶。训练模式可查看全部牌序。每张牌有 `uid, id, plus, name, type, text, cost, baseCost, playable, reason, target, retained, carried, ethereal, exhaust, echo, growth, noExhaust`。名字已含升级符号，费用为数字、`'X'` 或不可打牌的 `null`。`retained` 代表现在停手时会保留，`carried` 表示上回合末已经实际保留。目标为 `enemy, all, random, self, ally` 之一。手牌外的实例不能直接打出。
- `pending` 为空或 `{ kind: 'cards' | 'target', title, min, max, options: [{ uid, label, ... }] }`。牌选项同时带牌字段，目标选项的 `uid` 等于木偶 `id`。所有 `options` 均可选。`playable` 只控制能否直接从手牌打出，等待选择期间为假。查看牌顶时另有 `peek`，可展示包含不符合条件者在内的实际牌序。
- `powers` 为 `[{ id, name, value, text }]`，`value` 是层数，基础和升级版分开列。`relics` 返回编号数组，`potions` 为 `[{ id, name, index, playable, reason, overflow }]`，`overflow` 预告喝鳞光露时有几片鳞进不了手牌。
- `enemies` 依位置排列，死亡后保留原编号。每项有 `id, name, hp, maxHp, block, weak, vulnerable, artifact, strength, mark` 和 `intent: { damage, hits, total, text }`，伤害已计虚弱和力量。没有替身时 `ally` 为空，否则含 `block, draw, energy, nextDraw, nextEnergy, playable`。
- `next` 给出以当前收笔结束回合时的预计能量、抽数、预存格挡和是否留盾，即 `energy, draw, block, keepBlock`。尚未选择保留、手满或后续战斗变化都可能改变实际收益。
- `opened, continues, pivots` 分别记录整场解结、续写、转意次数。倾盆等牌照常读取整场次数。空过、自动打出和重放都不增加计数。`blockGains` 单独记录本轮获得正数格挡的次数。
- `dragonForecast(state)` 接受训练状态，返回下次解结的两种备选收益 `{hit, block}`。没有白龙形态时两项均为 0。变身后第 n 次解结，续写对每个敌人造成 3n 点固定伤害，转意获得 2n 点格挡。升级后分别为 4n、3n。两种应答共用同一个 n，含本次，只兑现对应的一项。每张形态记录入场时的解结总数，后来叠加或离场重上的牌单独从 1 开始。多层的同项收益相加后结算一次。即使没有初始遗物，白龙也能结印，没有有效收笔时 `finish` 为爪。
- `stats` 记录本轮，`total` 记录整场，有 `plays, attacks, skills, exhausts, discards, damage`。伤害只累计实际扣掉的木偶生命。回合末虚无、自然弃牌不计入出牌阶段的弃耗数。
- `log` 为从旧到新的近期中文日志。`events` 只返回最近一步新发生的事件，例有 `{type:'play',uid,id,name,mode,target}`、`{type:'hit',target,amount,blocked,source}`、`{type:'block',amount,source}`、`{type:'hurt',amount,blocked,source}`、`{type:'draw',uid,id}`、`{type:'response',name,knot}`、`{type:'turn',turn}`、`{type:'won'}` 或 `{type:'lost'}`。出牌模式有 `manual, auto, replay`。

## 推演边界

规则取自 [留白的结算约定](../data/rules.json) 和 [物品设计](../data/items.json)。训练用的木偶生命、意图、追击伤害是便于对照的自定参数。它们不能代表正式游戏里的难度、首领压力或通关率。

| 木偶数 | 每只生命 | 四轮意图 |
| --- | ---: | --- |
| 1 | 100 | 10，5 × 3，16，4 × 2 |
| 2 | 54 | 6，3 × 2，9，4 |
| 3 | 36 | 4，2 × 2，6，3 |

多只木偶依位置错开一个意图，按位置依次行动。每段先加力量，再计虚弱的 75%，向下取整。易伤令每段攻击伤害变为 150%，向下取整。固定尾击、偏锋、逆鳞、白龙过隙、白龙形态与开信刀不吃力量和易伤，仍受目标格挡。敌方初始格挡在木偶行动时清空，虚弱、易伤在各自动作后减少一层。

### 尚待实机核对的细节

- 一张牌入场时锁定费用、真实序号和主动解结结果。先结算本体，再处理计次、原费与结的奖励，之后执行可能的重放。整串结束才进对应牌堆。倒悬看 4（6）张、选 0 至 2 张非 X 攻击或技能。按牌堆原顺序自动出，离开抽牌堆则跳过。训练场可以中途再询问目标。细嚼慢咽先抽再选消耗对象。原单体死亡后重放停止。重读的 X 牌沿用首次投入，重放不再扣费。零投入的 X 不算零费。
- 以每次有效格挡为单位给手中裂谷减费。直接卡牌格挡每次算敏捷，能力、遗物和预存格挡按固定值。逆风按目标数算一笔格挡，抖落与换骨按成功消耗数逐笔给挡。溃堤的第二段按格挡值攻击。若本回合已有至少三次正数得盾，第三段取格挡的一半向下取整。后两段仍受力量影响。这里的时序和加成是本地约定。
- 最多 10 张手牌。手满停止抽牌，生成物溢出进入弃牌堆。直接回手只列能容纳的数量。回合末虚无优先，已经会保留的牌和虚无牌都不占额外保留名额。先保留、清理和承受木偶攻击，再开始新回合。正常移除格挡后发放预存格挡和龙骨长城，接着处理未完之书、掉书袋及基础抽牌。
- 未完之书按原升级形态检查原费，复制品显示为 0 费，强制虚无与消耗，不能再录入。灵魂之力仅用作两种重复出牌的局部测试。其他附魔、角色赠牌、地图、交易、掉落、正式休息流程、联网时序和对局存档不在本次训练中。
- 伙伴的抽牌和能量只显示收到的额外数量，不模拟队友牌组、满手或死亡。关闭伙伴后，联机牌均不可打出。每个木偶上的指路只用于当回合的下一次伙伴追击。
- 为便于复核，训练允许看牌序，随机算法只对本训练场内部保证复现。日志保留最近 180 条。结算数值由脚本按卡号显式实现，更新设计数据后应同时复查对应分支。

## 回归测试

在本目录运行 `node test_engine.cjs`。测试只用 Node 自带模块，默认含以下检查。

1. 93 张牌的基础与升级版逐一打出。分别尝试全选和合法跳过，核对费用、初始伤害、格挡、目标与离场区域。
2. D1 至 D7 的开局及 [17 个设计局面](../data/traces.json)。两种灵魂之力配合各手动重复十轮，另测禁抽、自动牌嵌套选择、收笔欠费、原费和真实费用、保留与重读、溢出、联机收益及船票一次性翻面。
3. 通过真实出牌接口穷举初始十张的 252 种首手，检查五档压力。再检查 D1 跳过、选扫尾、选掠雪、选贴地共 11,011 种首手。只合并这两组中效果等价的同名实例，保留各组合权重，与 [独立首手模型](../data/opening.json) 比对。
4. 默认 96 局随机混搭，按固定种子检查 HP 变化、牌实例守恒、候选合法性、旧状态不变及 JSON 恢复后重新执行。需要扩大时，可在 PowerShell 中设 `$env:LIU_STRESS='4096'` 后执行同一测试命令。

运行 `node test_terminals.cjs` 检查 19 张能力牌共 38 个版本单独打出时的费用、去向、手牌、印记和攻防，再核对[五项预设](../data/drills.json)、半句话反写和白龙形态的 768 条八回合序列。用 `node test_lesson.cjs` 直接载入试牌手册里的脚本，复算 4 题共 192 组条件。训练场和手册共用 engine.js，改动后同时运行 build_training.py 和 ../refresh_manual.py。

[先变龙还是先贴地](../../留白-战斗演练.html#preset=timing)使用 lead_in.js 依次打出前两轮的六张牌并结束两个回合。撤回能检查所有八步，[从头再来](../../留白-战斗演练.html#preset=timing&turn=1)与改变战斗条件则从第一轮开始。

第三轮先变龙再打贴地可挡 12，先贴地再变龙只挡 10。贴地触发的这次转意都算进整场次数，只有先变龙才让白龙记下这次解结。第四轮防御续写，白龙分别打 6 或 3。再打溃堤，木偶分别剩 25 或 28 血。保持种子 271，第五轮细嚼慢咽消耗一张防御，再打借势。先变龙的路线已经获胜，另一条还差 2 血，可以补一张打击。

### 复核首手对照表

在本目录运行 `node mix_check.cjs --check-hands --audit`，逐一复核 hands.json 中两副牌、每副 96 手、7 个选择、5 个目标。它关闭状态合并和按牌效跳过分支的优化，枚举不同的存活目标，仍合并效果一致的同名实例。按能否达标比较，旧表可能用更多步达到同一目标。用 `--start=101 --samples=24` 指定单段，其余三段分别从 125、149、173 开始。普通版快速回归可省去 `--audit`。

旧版复算要在独立目录中使用 v0.2.1 工程里的 design/data/cards.json、design/data/decks.json、design/training/engine.js、design/training/hands.json，保持目录结构，把本版的 mix_check.cjs 放进该副本的 design/training 后运行相同命令。新版汇总按旧表原始解的有无统计，详见[平衡复盘](../平衡复盘.md)。

正式试玩的 [试航与演示说明](纸船试航.md) 含回看、动画、拿牌习题及复核命令。能力区按每个升级形态分别保存层数，由 [effects.js](effects.js) 根据[持续提示](../data/power_hints.json) 合并显示。此处只改文字与合计，不改时序。
