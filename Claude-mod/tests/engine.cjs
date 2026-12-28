// Run from any directory with node Claude-mod/tests/engine.cjs
'use strict';

const assert = require('node:assert/strict');
const D = require('../web/engine.js');
const cards = require('../design/卡牌设计稿.json');
const start = opts => D.start(cards, opts);
const at = (s, key, target) => assert.ok(D.play(s, s.hand.indexOf(key), target), key);
const hp = s => s.enemies.map(e => e.hp);

function intact(s) {
  const inPlay = [...s.draw, ...s.hand, ...s.discard, ...s.exhaust, ...s.powerCards];
  const normalize = k => k === 'T01+' ? 'T01' : k;
  assert.deepEqual(inPlay.map(normalize).sort(), [...s.deck, ...s.created].map(normalize).sort(), '牌不丢失、不重复');
  assert.ok(s.hand.length <= 10 && s.tick >= 0 && s.tick <= 2);
  assert.ok(s.hp >= 0 && s.energy >= 0 && s.block >= 0);
  for (const enemy of s.enemies) assert.ok(enemy.hp >= 0 && enemy.block >= 0);
}

// 同一手交换顺序。先打两张攻击，第三张技能足以挡满，而攻击赴约改为抢血。
{
  const a = start();
  const b = start();
  assert.deepEqual(a.hand, D.opening);
  assert.deepEqual(a, b);
  const before = a.enemies[0].hp;
  at(a, 'B01'); at(a, 'B01'); at(a, 'B02');
  at(b, 'B02'); at(b, 'B01'); at(b, 'B01');
  assert.deepEqual([a.block, a.enemies[0].hp, a.dates, a.tick], [10, before - 12, 1, 0]);
  assert.deepEqual([b.block, b.enemies[0].hp, b.dates, b.tick], [5, before - 16, 1, 0]);
  assert.ok(D.end(a) && D.end(b));
  assert.deepEqual([a.hp, b.hp, a.tick, a.energy, a.dates, a.totalDates], [70, 65, 0, 3, 0, 1]);
  intact(a); intact(b);
}

// 指定起手只重排现有牌。快照和同种子开局可复现，预览不改变 RNG 或牌堆。
{
  const opts = { deck: ['B02+', ...D.starter], seed: '花钟', opening: ['B02+'] };
  const s = start(opts);
  const before = JSON.stringify(s);
  assert.equal(s.hand[0], 'B02+');
  assert.equal(D.preview(s, 0).block, 8);
  assert.equal(D.play(s, -1), false);
  assert.equal(D.drink(s, 10), false);
  assert.equal(JSON.stringify(s), before);
  assert.deepEqual(start(opts), s);
  assert.throws(() => start({ opening: ['B04', 'B04'] }), /起手/);
  assert.throws(() => start({ deck: ['unknown'] }), /识别/);
  intact(s);
}

// 先打死一只茶壶，怀表改击存活者。固定伤害受格挡、不受力量或易伤。
{
  const s = start({ stage: 2, opening: ['B01', 'B01'], relics: ['L01', 'L02'] });
  const [a, b] = s.enemies;
  const startHp = b.hp;
  a.hp = 4;
  b.vuln = 2;
  b.block = 2;
  s.tick = 2;
  s.str = 3;
  assert.equal(D.play(s, 0, 99), false);
  const v = D.preview(s, 0, 0);
  assert.deepEqual(v.losses, [4, 2]);
  at(s, 'B01', 0);
  assert.deepEqual(hp(s), [0, startHp - 2]);
  assert.equal(D.play(s, 0, 0), false);
  assert.equal(D.preview(s, 0).damage, 13);
  at(s, 'B01');
  assert.equal(b.hp, startHp - 15);
  intact(s);
}

// 首次、第二次和第三次赴约分开计数。R06 和 U12 只在第一次给资源。
{
  const deck = Array(14).fill('B02');
  const s = start({ deck, relics: ['L01', 'L03', 'L04'] });
  assert.equal(s.tick, 1);
  Object.assign(s.powers, { U10: 2, U11: 3, U12: 2, R06: 2, R07: 1, R08: 1 });
  s.dex = 1;
  s.energy = 10;
  const initial = s.enemies[0].hp;
  at(s, 'B02'); at(s, 'B02');
  assert.deepEqual([s.block, s.hand.length, s.energy, s.str, s.dates], [19, 5, 10, 1, 1]);
  for (let i = 0; i < 3; i++) at(s, 'B02');
  assert.deepEqual([s.block, s.hand.length, s.energy, s.str, s.dates], [39, 2, 8, 2, 2]);
  s.potions.push('P01');
  assert.ok(D.drink(s, 0));
  at(s, 'B02');
  assert.deepEqual([s.energy, s.dates, s.str, s.enemies[0].hp], [7, 3, 3, initial - 9]);
  D.end(s);
  assert.deepEqual([s.tick, s.dates, s.totalDates], [1, 0, 3]);
  intact(s);
}

// 本次刚打出的能力不能触发本次赴约，但旧层仍按旧值生效。
{
  const deck = ['U10', 'U10+', ...D.starter];
  const s = start({ deck, opening: ['U10', 'U10+'], relics: ['L02'] });
  s.tick = 2;
  s.energy = 8;
  at(s, 'U10');
  assert.equal(s.hand.length, 5);
  assert.equal(s.block, 0);
  const previous = s.powers.U10;
  s.tick = 2;
  at(s, 'U10+');
  assert.equal(s.hand.length, 4);
  assert.equal(s.block, previous);
  assert.ok(s.powers.U10 > previous);
  assert.deepEqual(s.powerCards, ['U10', 'U10+']);
  intact(s);
}

// 药水不消耗能量或触发赴约，拨快截在 2 刻，下回合奖励只发一次。
{
  const s = start({ potions: ['P01', 'P02'], relics: ['L01', 'L03'] });
  s.dex = 4;
  assert.ok(D.drink(s, 0) && D.drink(s, 0));
  assert.deepEqual([s.tick, s.dates, s.energy, s.hand.length, s.block, s.nextDraw], [2, 0, 3, 6, 12, 2]);
  assert.ok(!D.drink(s, 0));
  D.end(s);
  assert.deepEqual([s.hp, s.tick, s.hand.length, s.nextDraw], [70, 0, 7, 0]);
  D.end(s);
  assert.deepEqual([s.enemies[0].block, s.hand.length], [3, 5]);
  intact(s);
}

// 胜负后不能继续出牌、结束回合或喝药，生命不会在多段伤害下变成负值。
{
  for (const win of [true, false]) {
    const s = start({ hp: 1, stage: 3, opening: ['B01'], potions: ['P02'] });
    if (win) {
      s.enemies[0].hp = 2;
      at(s, 'B01');
    } else {
      D.end(s);
      assert.equal(s.hp, 0);
    }
    assert.equal(s.status, win ? 'won' : 'lost');
    const before = JSON.stringify(s);
    assert.ok(!D.end(s) && !D.play(s, 0) && !D.drink(s, 0));
    assert.equal(JSON.stringify(s), before);
    intact(s);
  }
}

// 覆盖每张牌的基础、升级和三种起始刻度。比较实际结算和预览，包括双敌选择。
let checked = 0;
for (const card of cards) {
  for (const plus of [false, true]) {
    const key = card.id + (plus ? '+' : '');
    for (const tick of [0, 1, 2]) {
      const s = start({ stage: 2, deck: [key, ...D.starter], opening: [key], relics: [] });
      s.tick = tick;
      s.energy = plus ? card.plusCost : card.cost;
      for (const e of s.enemies) e.hp = e.maxHp = 200;
      const before = JSON.stringify(s);
      const view = D.preview(s, 0, 1);
      assert.equal(JSON.stringify(s), before);
      assert.ok(view.playable, key + ' 没有正确识别费用');
      assert.equal(view.date, tick === 2);
      assert.equal(view.cost, s.energy);
      assert.ok(D.play(s, 0, 1));
      assert.deepEqual(hp(s), view.losses.map(loss => 200 - loss));
      assert.deepEqual([s.tick, s.block, s.energy], [view.tick, view.totalBlock, view.energyAfter]);
      assert.equal(s.log.at(-1), view.summary);
      // The seeded four other cards are starters. No signs, auras or pre-existing debuffs.
      const eligible = {zero: tick===0, one:tick===1, notOne:tick!==1, empty:true,
        date:tick===2, early:tick!==2, notWeak:true};
      const value = action => card.effects
        .filter(([op,,, condition]) => op === action && (!condition || eligible[condition]))
        .reduce((sum, effect) => sum + effect[plus ? 2 : 1], 0);
      assert.equal(s.tick, Math.max(0,Math.min(2, (tick + 1) % 3 + value('tick')-value('rewind'))), key);
      assert.equal(s.energy, value('energy'), key);
      assert.equal(s.str, value('str'), key);
      assert.equal(s.dex, value('dex'), key);
      assert.equal(s.nextDraw, value('nextDraw'), key);
      assert.equal(s.nextEnergy, value('nextEnergy'), key);
      assert.equal(s.enemies[1].weak, value('weak')+value('weakAll'), key);
      assert.equal(s.enemies[1].vuln, value('vuln'), key);
      assert.equal(s.enemies[0].weak + s.enemies[0].vuln, value('weakAll')+value('weakOthers'), key);
      assert.equal(s.powers[card.id] || 0, value('power'), key);
      assert.equal(s.hand.length, Math.min(10, 4 + value('draw') + value('seat') + value('seatPlus')), key);
      const destination = card.type === '能力' ? s.powerCards : card.exhaust ? s.exhaust : s.discard;
      assert.deepEqual(destination, [key]);
      intact(s);
      const damage = (value('weakOthers') || value('weakAll') ? 6 : 9) +
        (value('suspend') ? 0 : value('weak') || value('weakAll') ? 3 : 4);
      const still = s.tick===2;
      const loss = Math.max(0, damage - s.block - (still ? s.powers.U33||0 : 0));
      const keep = s.hand.filter(k=>k.startsWith('T')).length;
      const after = D.previewEnd(s);
      assert.equal(after.lost,loss,key);
      D.end(s);
      assert.equal(s.tick, Math.min(2, (s.powers.R08 || 0) + value('nextTick')),key);
      assert.equal(s.energy, 3 + value('nextEnergy'),key);
      assert.equal(s.hand.length, Math.min(s.deck.length+keep-(card.exhaust||card.type==='能力'?1:0),
        10, 5 + keep + value('nextDraw') + (still ? s.powers.U30||0 : 0)) + (s.powers.U32 || 0), key);
      assert.equal(s.hp, 70 - loss,key);
      intact(s);
      checked++;
    }
  }
}

// 保留牌挤占手牌上限，但不扣掉下回合正常抽牌数。
for (const card of cards.filter(c => c.retain)) {
  const deck = [card.id, ...D.starter, ...D.starter];
  const s = start({ deck, opening: [card.id, 'B01', 'B01', 'B02', 'B02'] });
  D.end(s);
  assert.equal(s.hand[0], card.id);
  assert.equal(s.hand.length, 6);
  s.nextDraw = 8;
  D.end(s);
  assert.equal(s.hand.length, 10);
  intact(s);
}

// 只用初始牌，依照眼前的攻击和有效格挡选择，验证三关能连续打通。
// 不读抽牌堆，也不取关间回血、药水或卡牌奖励。
function route(seed) {
  const result = [];
  let hp = 70;
  for (const stage of [1, 2, 3]) {
    const s = start({ stage, hp, seed });
    for (let n = 0; n < 160 && s.status === 'playing'; n++) {
      const incoming = s.enemies.filter(e => e.hp > 0)
        .reduce((sum, e) => sum + e.intent.damage * e.intent.hits, 0);
      let best = -Infinity, selected = null;
      for (const i of s.hand.keys()) {
        for (const [j, e] of s.enemies.entries()) {
          if (!e.hp) continue;
          const v = D.preview(s, i, j);
          if (!v.playable) continue;
          const dealt = v.losses.reduce((sum, loss) => sum + loss, 0);
          const kills = v.losses.filter((loss, k) => loss && loss === s.enemies[k].hp).length;
          const covered = Math.min(Math.max(0, incoming - s.block), v.totalBlock);
          const score = (dealt + covered + kills * 10 + (v.tick - s.tick) / 10) / Math.max(0.25, v.cost);
          if (score > best) { best = score; selected = [i, j]; }
        }
      }
      assert.ok(selected ? D.play(s, ...selected) : D.end(s));
      intact(s);
    }
    assert.equal(s.status, 'won', '第 ' + stage + ' 场未胜利');
    hp = s.hp;
    result.push(s.turn + ' 回合 / 剩 ' + hp + ' 生命');
  }
  return result;
}
const run = route(13);
assert.deepEqual(route(13), run);
console.log('通过 ' + checked + ' 组卡牌预览与结算、回合边界、遗物药水及连续三关测试');
console.log('固定种子 13 · ' + run.join(' → '));
