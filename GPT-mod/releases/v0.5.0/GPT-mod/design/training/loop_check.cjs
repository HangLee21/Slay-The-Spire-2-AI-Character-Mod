'use strict';

// node loop_check.cjs [--json] [--seeds]。仅对文中列出的固定打法判断闭环。
const assert = require('node:assert/strict');
const cards = require('../data/cards.json');
const decks = require('../data/decks.json');
require('./engine.js');
const { create, step, view, dragonForecast } = globalThis.LiuEngine;
const words = s => s ? s.split(' ') : [];
const card = id => id.endsWith('!') ? { id: id.slice(0, -1), noExhaust: true } : id;
const id = c => c.id + (c.plus ? '+' : '') + (c.noExhaust ? '!' : '');
const bag = a => a.map(id).sort().join(' ');
const report = [];

// ! 只在一个实例上移除原有消耗。手牌从左到右发完，top 作为未抽的牌顶。
function deal({ hand, top, discard, powers, relics, energy = 0, seed = 1, ...other }) {
  const h = words(hand);
  const deck = [...h, ...words(top)].map(card);
  assert.ok(deck.filter(c => c.noExhaust).length <= 1);
  return create(cards, {
    deck, draw: h.length, energy, seed, shuffle: false, enemyHp: 10000, potions: [],
    discard: words(discard), powers: words(powers), relics: words(relics ?? 'L01'), ...other
  });
}

// 偷闲、留一手、回信默认不选。R16:R16 指定把另一张回信放回。
// 细嚼慢咽先抽再选，只烧腐朽或晕眩。同名时优先烧刚抽到的那张。
function play(s, word) {
  const v = view(s), [name, pick] = word.split(':');
  const c = v.hand.find(x => x.id === name);
  if (!c?.playable) return { stop: name + ' · ' + (c?.reason || '手里没有这张牌') };
  let material = pick;
  let next = step(s, { type: 'play', uid: c.uid, target: 0 });
  const ask = view(next).pending;
  if (ask) {
    if (name === 'U23') {
      assert.deepEqual([ask.min, ask.max], [1, 1]);
      material ||= ['DECAY', 'DAZED'].find(k => ask.options.some(x => x.id === k));
      if (!material) return { stop: 'U23 · 抽后没有约定的材料，不消耗关键牌' };
      assert.ok(['DECAY', 'DAZED'].includes(material));
    }
    const options = ask.options.filter(x => x.id === material);
    const chosen = options.find(x => !v.hand.some(h => h.uid === x.uid)) || options[0];
    assert.ok(chosen || (!material && ask.min === 0), ask.title);
    next = step(next, { type: 'choose', uids: chosen ? [chosen.uid] : [] });
    if (name === 'U23') {
      assert.equal(view(next).exhaust.at(-1).uid, chosen.uid);
      if (material === 'DAZED' && bag(v.draw) === 'DAZED')
        assert.equal(chosen.uid, v.draw[0].uid, '直接烧本次从抽堆摸到的晕眩');
    }
  } else assert.ok(!material);
  const out = view(next);
  assert.equal(out.pending, null);
  assert.equal(out.status, 'playing', '木偶生命不足以完成回到同一局面的检验');
  assert.equal(out.next.energy - v.next.energy, Number(name === 'R10'), '下回合预存能量');
  return { next, token: material ? name + ':' + material : name,
    // 循环体不赌洗牌。登云梯只往空抽堆放一张，其余出牌后抽堆必须抽空。
    drained: name === 'R10' ? !v.draw.length && bag(out.draw) === 'DAZED' : !out.draw.length };
}

// 只保留会影响下一轮打法的计数。两笔能量分开，预存不能用于支付此刻的费用。
// 这些局面没有格挡转伤、回收消耗牌、依手牌位置取牌、随机目标或费用修改。
function point(s) {
  const v = view(s);
  const { energy: future, ...next } = v.next;
  const bonus = future - s.baseEnergy;
  assert.equal(bonus, s.next.energy, '这里没有收笔回费或跨回合扣费');
  const power = k => v.powers.some(c => c.id === k);
  const flags = [
    !!s.flags.zero, power('R24') ? Math.min(3, v.stats.skills) : 0,
    v.relics.includes('开信刀') ? v.stats.skills % 3 : 0,
    power('U29') ? Math.min(3, v.stats.exhausts) : 0,
    power('R25') ? Math.min(4, v.stats.exhausts) : 0,
    v.maxPlays ? v.maxPlays - v.stats.plays : null
  ];
  return {
    key: { hand: bag(v.hand), draw: v.draw.map(id).join(' '), discard: bag(v.discard),
      powers: v.powers.map(c => [id(c), c.value]), dragon: dragonForecast(s), flags, knot: v.knot, response: v.response,
      opened: v.opened, continues: v.continues, pivots: v.pivots, strength: v.strength, dexterity: v.dexterity,
      finish: v.finish, last: v.lastCard && id(v.lastCard), next, noDraw: v.noDraw },
    totals: [v.stats.plays, v.energy, v.stats.damage, v.block, v.stats.exhausts, bonus]
  };
}

// 只在相同动作段的开头比较。手牌、抽弃堆和触发条件恢复，能量不降，再验证一整段。
// 能量下降时继续实际出牌直至付不起。安全断言只报脚本异常，不据此宣布有循环。
function inspect(label, spec, line, prefix = '', save = true) {
  let s = deal(spec);
  const history = new Map(), path = [], safe = [];
  const record = (kind, detail) => {
    const end = point(s);
    const row = { label, spec, prefix, line, kind, ...detail, end, path: path.join(' ') };
    // 从当前局面分叉，走一次真正的换轮，核实预存确实到账且没有把手头余费带过去。
    if (end.totals[5]) {
      const paid = view(step(s, { type: 'end' }));
      assert.equal(paid.turn, s.turn + 1);
      assert.equal(paid.energy, s.baseEnergy + end.totals[5]);
      assert.equal(paid.next.energy, s.baseEnergy);
      row.nextEnergy = paid.energy;
    }
    if (save) report.push(row);
    return row;
  };
  function follow(seq) {
    for (const word of seq) {
      const move = play(s, word);
      if (move.stop) return move.stop;
      path.push(move.token);
      safe.push(move.drained);
      s = move.next;
    }
  }
  assert.ok(!follow(words(prefix)), label + ' 无法进入给定的起始局面');
  if (!line) return record('停手', {});
  const diff = (a, b) => b.totals.map((n, i) => n - a.totals[i]);
  for (;;) {
    assert.ok(path.length < 512, '未能判定，请人工复查 ' + label);
    const here = point(s), sig = JSON.stringify(here.key);
    const old = history.get(sig);
    if (old && here.totals[1] >= old.totals[1]) {
      const start = old.totals[0];
      assert.ok(safe.slice(start).every(Boolean), label + ' 仍有随机牌序未排除');
      const span = diff(old, here);
      const repeat = path.slice(start);
      assert.equal(span[5], repeat.filter(word => word === 'R10').length);
      assert.ok(!follow(repeat), label + ' 不能再次执行');
      const again = point(s);
      assert.deepEqual(again.key, here.key);
      assert.deepEqual(diff(here, again), span);
      assert.ok(safe.slice(start).every(Boolean));
      const kind = span[1] > 0 ? '增费' : span.slice(2).some(n => n > 0) ? '等费' : '空转';
      return record(kind, { start, span, repeat: repeat.join(' '), from: old });
    }
    history.set(sig, here);
    const reason = follow(words(line));
    if (reason) return record('中断', { reason });
  }
}

const d7 = { hand: 'C16 C03 R16', discard: 'R16', powers: 'R24', energy: 3 };
const full = decks.find(d => d.id === 'D7').cards.join(' ');
const trio = 'C16 C03 R16';
const normal = inspect('D7 · 预铺并拒绝置顶', d7, trio);
assert.deepEqual(normal.end.totals, [14, 0, 24, 20, 0, 0]);
const finalTop = normal.path.replace(/R16 C16 C03$/, 'R16:R16 C16 C03 T01');
const last = inspect('D7 · 末次置顶', d7, '', finalTop);
// 每张回信净补的手牌不超过三张。压回一张换落鳞不额外增加手数。
assert.equal(last.end.totals[0], words(d7.hand).length + 3 * (d7.energy + 1));
assert.deepEqual(last.end.totals, [15, 0, 24, 23, 1, 0]);
assert.equal(last.end.key.hand, '');
for (const [name, spec, expected, prefix] of [
  ['五张开局先铺', { hand: full, energy: 3 }, [9, 0, 18, 12], 'R24'],
  ['两层能力', { ...d7, powers: 'R24 R24' }, [17, 0, 36, 24]],
  ['开信刀', { ...d7, relics: 'L01 开信刀' }, [14, 0, 39, 20]],
  ['禁抽', { ...d7, noDraw: true }, [3, 2, 3, 4]],
  ['四费限六张', { ...d7, energy: 4, maxPlays: 6 }, [6, 3, 15, 8]]
]) {
  const test = inspect('D7 · ' + name, spec, trio, prefix);
  assert.equal(test.kind, '中断');
  assert.deepEqual(test.end.totals, [...expected, 0, 0]);
}
assert.deepEqual(inspect('D7 · 加去耗偷闲和腐朽', { hand: full, top: 'U15! DECAY', energy: 3 },
  'U15 C03 R16', 'R24 R16').span, [3, 0, 3, 0, 0, 0]);

const spare = { hand: 'U15! U08 DECAY', discard: 'U08' };
const echo = 'U15 U08';
for (const [name, change, expected] of [
  ['双余响', {}], ['保留原消耗', { hand: 'U15 U08 DECAY' }, [2, 0, 7, 0, 1, 0]],
  ['仅一张余响', { discard: '' }, [3, 1, 7, 0, 0, 0]],
  ['禁抽', { noDraw: true }, [2, 0, 7, 0, 0, 0]],
  ['限六张', { maxPlays: 6 }, [6, 0, 21, 0, 0, 0]],
  ['伤口已在手', { hand: spare.hand + ' WOUND' }],
  ['伤口压在牌顶', { top: 'WOUND' }, [2, 0, 7, 0, 0, 0]],
  ['另一次首洗', { top: 'WOUND', seed: 0 }, [3, 1, 7, 0, 0, 0]],
  ['爪结先摸走伤口', { top: 'WOUND', knot: '爪' }]
]) {
  const test = inspect('偷闲 · ' + name, { ...spare, ...change }, echo);
  assert.equal(test.kind, expected ? '中断' : '等费');
  assert.deepEqual(test.span || test.end.totals, expected || [2, 0, 7, 0, 0, 0]);
}
const mirror = { hand: 'U15! U08 U17 DECAY' };
const mix = 'U15 U08 U15 U17';
assert.equal(inspect('偷闲 · 余响和霜镜，空结', mirror, mix).kind, '中断');
assert.deepEqual(inspect('偷闲 · 余响和霜镜，爪结', { ...mirror, knot: '爪' }, mix).span, [4, 0, 7, 7, 0, 0]);
// 不带结类遗物，只靠白龙形态维持旧结。反复打同一段牌不会重复解结。
for (const [knot, hits, guard, continues, pivots] of [['翼', 10, 4, 1, 0], ['爪', 7, 2, 0, 1]]) {
  const shape = inspect('白龙形态 · 偷闲接' + knot, { ...spare, knot, powers: 'R26', relics: '' }, echo);
  assert.deepEqual(shape.from.totals, [2, 0, hits, guard, 0, 0]);
  assert.deepEqual([shape.end.key.opened, shape.end.key.continues, shape.end.key.pivots], [1, continues, pivots]);
  assert.deepEqual(shape.end.key.dragon, {hit:6,block:4});
  assert.deepEqual(shape.span, [2, 0, 7, 0, 0, 0]);
}
const hold = { hand: 'U15! U18 DECAY', discard: 'U18', powers: 'R24' };
assert.equal(inspect('偷闲 · 双留一手和吞云', hold, 'U15 U18').kind, '空转');
assert.deepEqual(inspect('偷闲 · 再加开信刀', { ...hold, relics: 'L01 开信刀' }, 'U15 U18').span,
  [6, 0, 10, 0, 0, 0]);

const stairs = { hand: 'R10! U23 U23 DECAY R03' };
const burn = 'R10 U23';
const bare = { hand: 'R10! U23', discard: 'U23' };
const gain = [2, 1, 0, 0, 1, 1];
assert.deepEqual(inspect('登云梯 · 双细嚼', stairs, burn).span, gain);
assert.equal(inspect('登云梯 · 保留原消耗', { hand: 'R10 U23 U23 DECAY R03' }, burn).kind, '中断');
assert.equal(inspect('登云梯 · 禁抽', { ...stairs, noDraw: true }, burn).kind, '中断');
assert.deepEqual(inspect('登云梯 · 空手抽后烧', bare, burn).span, gain);
assert.deepEqual(inspect('登云梯 · 升级后空手抽后烧', { ...bare, hand: 'R10+! U23' }, burn).span,
  [2, 2, 0, 0, 1, 1]);
// 另用正常三费开局。先验证上面的可重复段，再分叉验证八段后换轮，排除把余费当预存。
const bank = inspect('登云梯 · 升级后连续八段换轮', { ...bare, hand: 'R10+! U23', energy: 3 },
  '', Array(8).fill(burn).join(' '));
assert.deepEqual(bank.end.totals, [16, 19, 0, 0, 8, 8]);
assert.equal(bank.nextEnergy, 11);
assert.equal(inspect('登云梯 · 无事件同牌序', { ...bare, hand: 'R10 U23' }, burn).kind, '中断');
assert.equal(inspect('登云梯 · 空手禁抽', { ...bare, noDraw: true }, burn).kind, '中断');
assert.equal(inspect('登云梯 · 只有一张细嚼', { hand: bare.hand }, burn).kind, '中断');
const limits = inspect('登云梯 · 旧伤成甲和白龙过隙', { ...stairs, powers: 'U29 R25' }, burn);
assert.deepEqual(limits.from.totals.slice(2), [28, 12, 4, 4]);
assert.deepEqual(limits.span, gain);
assert.deepEqual(inspect('登云梯 · 限六张', { ...stairs, maxPlays: 6 }, burn).end.totals, [6, 3, 0, 0, 3, 3]);
assert.deepEqual(inspect('登云梯 · 第六张打倾盆', { ...stairs, maxPlays: 6 }, '',
  'R10 U23 R10 U23 R10 R03').end.totals, [6, 0, 20, 0, 2, 3]);
const tap = 'R10 U23 C06';
const knock = { hand: 'R10! U23 C06 DECAY' };
const strike = [3, 0, 8, 0, 1, 1];
assert.deepEqual(inspect('登云梯 · 细嚼和叩门', knock, tap).span, strike);
assert.deepEqual(inspect('叩门 · 无事件同牌序', { hand: 'R10 U23 C06' }, tap).end.totals, [3, 0, 8, 0, 2, 1]);
assert.deepEqual(inspect('叩门 · 禁抽', { ...knock, noDraw: true }, tap).end.totals, [3, 0, 8, 0, 1, 1]);
assert.deepEqual(inspect('叩门 · 限六张', { ...knock, maxPlays: 6 }, tap).end.totals, [6, 0, 16, 0, 2, 2]);
assert.deepEqual(inspect('登云梯 · 无首份材料', { hand: 'R10! U23 C06' }, tap).span, strike);
assert.deepEqual(inspect('登云梯 · 空手抽回叩门', { ...bare, discard: 'C06' }, tap).span, strike);
assert.deepEqual(inspect('登云梯 · 无材料改先叩门', { hand: 'R10! U23 C06' }, 'R10 C06 U23').end.totals,
  [5, 1, 16, 0, 1, 2]);
assert.deepEqual(inspect('登云梯 · 去耗升级版', { hand: 'R10+! U23 C06 DECAY' }, tap).span,
  [3, 1, 8, 0, 1, 1]);
const jam = { hand: 'R10! U23 DAZED', top: 'WOUND', discard: 'C06', exhaust: ['DECAY'] };
assert.equal(inspect('叩门 · 伤口后先摸登云梯', jam, tap).kind, '中断');
assert.equal(inspect('叩门 · 伤口后先摸叩门', { ...jam, seed: 5 }, tap).kind, '中断');
assert.deepEqual(inspect('叩门 · 细嚼升级后', { ...jam, hand: 'R10! U23+ DAZED' }, tap).span, strike);

// 首洗恰好有四张不同牌。收集引擎实际发出的每种排列，各只算一次，不把种子频率当概率。
function firstShuffle() {
  const permutations = new Map();
  for (let seed = 1; permutations.size < 24; ++seed) {
    assert.ok(seed < 10000, '没有收集齐四张牌的排列');
    let s = deal({ ...d7, discard: 'R16 WOUND', seed });
    for (const name of words(trio)) s = play(s, name).next;
    const v = view(s), order = [...v.hand, ...v.draw].map(id).join(' ');
    assert.equal(bag([...v.hand, ...v.draw]), 'C03 C16 R16 WOUND');
    if (permutations.has(order)) continue;
    const ready = bag(v.hand) === 'C03 C16 R16';
    const canDraw = !!play(s, 'R16').next;
    permutations.set(order, { seed, order, ready, canDraw });
  }
  const cases = [...permutations.values()];
  return { ready: cases.filter(x => x.ready).length, canDraw: cases.filter(x => x.canDraw).length, cases };
}
const shuffle = firstShuffle();
assert.deepEqual([shuffle.ready, shuffle.canDraw], [6, 18]);
let checks = 0;
if (process.argv.includes('--seeds')) {
  // 额外复算启动能否稳定到达相同局面。是否闭环仍由上面的状态和抽牌检查决定。
  for (const row of report.filter(r => r.span)) for (let seed = 0; seed < 64; ++seed) {
    const test = inspect(row.label, { ...row.spec, seed }, row.line, row.prefix, false);
    assert.deepEqual(test.span, row.span);
    assert.deepEqual(test.from.key, row.from.key);
    ++checks;
  }
}
if (process.argv.includes('--json')) console.log(JSON.stringify({ report, shuffle, checks }, null, 2));
else {
  console.log('顺序为出牌、本轮能量、伤害、格挡、消耗、下轮额外能量。闭环列每段净变化，中断或停手列本轮余费和其余累计值。');
  for (const r of report) console.log([r.label, r.kind, (r.span || r.end.totals).join(' / '),
    r.reason || r.repeat || r.path].join('\t'));
  console.log('D7 弃堆混入伤口，24 种排列里完整三张 ' + shuffle.ready + ' 种，能再打回信 ' + shuffle.canDraw + ' 种。');
  if (checks) console.log('更换洗牌种子后另行复算 ' + checks + ' 次，启动后的局面与每段净变化一致。');
}
