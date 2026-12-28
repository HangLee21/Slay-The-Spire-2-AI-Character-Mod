'use strict';

// 在此目录执行 node test_engine.cjs。只加载同目录的训练规则和设计数据。
const assert = require('node:assert/strict');
const cards = require('../data/cards.json');
const decks = require('../data/decks.json');
const items = require('../data/items.json');
const rules = require('../data/rules.json');
const traces = require('../data/traces.json');
const opening = require('../data/opening.json');
require('./engine.js');
const { create, step, view, dragonForecast } = globalThis.LiuEngine;

let groups = 0, forms = 0, stressSteps = 0, choices = 0;
const seen = new Set();
const copy = x => JSON.parse(JSON.stringify(x));
const ids = zone => zone.map(c => c.id + (c.plus ? '+' : ''));
const get = (state, id) => view(state).hand.find(card => card.id === id);
const fresh = (deck, opts = {}) => create(cards, { deck, shuffle: false, enemyHp: 1000, ...opts });
const end = s => step(s, { type: 'end' });
const drink = (s, index = 0) => step(s, { type: 'potion', index });
const select = (s, ...uids) => step(s, { type: 'choose', uids });
const ally = (s, target = 0) => step(s, { type: 'ally', target });
const hpLoss = s => view(s).enemies.map(e => e.maxHp - e.hp);

function test(label, check) {
  try {
    check();
    ++groups;
  } catch (err) {
    console.error('回归失败 · ' + label);
    throw err;
  }
}

function play(s, id, target = 0) {
  const c = get(s, id);
  assert.ok(c, '手里没有 ' + id + '，现有 ' + ids(view(s).hand));
  assert.ok(c.playable, c.name + ' · ' + c.reason);
  return step(s, { type: 'play', uid: c.uid, target });
}

function choose(s, ...names) {
  const p = view(s).pending;
  assert.ok(p, '本应等待选择 ' + names.join('、'));
  const available = p.options.slice();
  return select(s, ...names.map(id => {
    const i = available.findIndex(c => c.id === id);
    assert.notEqual(i, -1, p.title + '中找不到 ' + id);
    return available.splice(i, 1)[0].uid;
  }));
}

function sequence(s, ...actions) {
  for (const a of actions) {
    if (a === 'end') s = end(s);
    else if (Array.isArray(a)) s = choose(s, ...a);
    else s = play(s, a);
  }
  return s;
}

function verify(s) {
  const v = view(s);
  const shape = dragonForecast(s);
  assert.equal(v.opened, v.continues + v.pivots);
  assert.ok(Number.isSafeInteger(shape.hit) && Number.isSafeInteger(shape.block));
  assert.equal(shape.hit > 0 && shape.block > 0, v.powers.some(p => p.id === 'R26'));
  assert.ok(v.hp >= 0 && v.hp <= v.maxHp && v.energy >= 0 && v.block >= 0);
  assert.ok(v.hand.length <= 10);
  assert.ok(v.enemies.length >= 1 && v.enemies.length <= 3);
  assert.equal(v.canEnd, !v.pending && v.status === 'playing');
  assert.equal(v.total.damage, v.enemies.reduce((sum, e) => sum + e.maxHp - e.hp, 0));
  for (const e of v.enemies) {
    assert.ok(e.hp >= 0 && e.hp <= e.maxHp && e.block >= 0 && e.artifact >= 0);
    assert.ok(e.weak >= 0 && e.vulnerable >= 0);
    assert.equal(e.intent.damage * e.intent.hits, e.intent.total);
  }
  const zones = [...s.hand, ...s.draw, ...s.discard, ...s.exhaust, ...s.powers, ...s.resolving];
  assert.equal(new Set(zones).size, zones.length, '同一实例出现在两个区域');
  assert.equal(zones.length, Object.keys(s.cards).length, '有实例离开了所有区域');
  for (const uid of zones) assert.equal(s.cards[uid].uid, uid);
  if (!v.pending) {
    assert.equal(s.resolving.length, 0);
    assert.ok(!s.resume);
  } else {
    const p = v.pending;
    assert.equal(v.status, 'playing');
    assert.ok(p.min >= 0 && p.max >= p.min && p.max <= p.options.length && p.options.length);
    assert.equal(new Set(p.options.map(c => c.uid)).size, p.options.length);
    assert.ok(!v.hand.some(c => c.playable));
    assert.ok(!s.resume.base.pending && !s.resume.base.resume);
    if (p.kind === 'target') for (const c of p.options) assert.ok(v.enemies[c.uid].hp > 0);
  }
  if (v.status === 'lost') assert.equal(v.hp, 0);
  if (v.status === 'won') assert.ok(v.enemies.every(e => !e.hp));
}

function autoAnswer(s, skip = false) {
  for (let i = 0; s.pending; i++) {
    assert.ok(i < 20, '疑似选择循环');
    verify(s);
    const p = view(s).pending;
    const count = skip ? p.min : p.max;
    s = select(copy(s), ...p.options.slice(0, count).map(c => c.uid));
  }
  return s;
}

test('静态数据与初始配置', () => {
  assert.equal(cards.length, 93);
  assert.equal(cards.filter(c => c.type === '能力').length, 19);
  assert.deepEqual(['B01','B02'].map(id => {
    const c = cards.find(card => card.id === id);
    return [c.name,c.cost,c.costPlus,c.tags];
  }), [['打击',1,1,['Strike']],['防御',1,1,['Defend']]]);
  const ordinary = cards.filter(c => c.pool === '常规');
  assert.deepEqual(['普通', '罕见', '稀有'].map(rank => ordinary.filter(c => c.rarity === rank).length), [20, 35, 26]);
  const form = ordinary.find(c => c.id === 'R26');
  assert.deepEqual([form.name, form.type, form.rarity, form.cost, form.costPlus], ['白龙形态', '能力', '稀有', 3, 3]);
  assert.equal(new Set(cards.map(c => c.id)).size, cards.length);
  assert.equal(items.length, 13);
  assert.equal(traces.length, 17);
  assert.match(rules.find(x => x.key === '开局').rule, /72点生命，3能量，每回合抽5张/);
  const v = view(create(cards));
  assert.deepEqual([v.turn, v.hp, v.energy, v.hand.length, v.draw.length], [1, 72, 3, 5, 5]);
  assert.deepEqual(v.relics, ['L01']);
  assert.deepEqual(v.potions.map(p => p.id), ['P01', 'P02', 'P03']);
  assert.equal(v.knot, null);
  assert.deepEqual(view(fresh([], { relics: ['L01', 'L02', 'L02'] })).relics, ['L02']);
  assert.equal(view(fresh(['M01'])).ally.playable, true);
  assert.equal(get(fresh(['M01'], { ally: false }), 'M01').playable, false);
});

test('七套样例、额外牌和升级只作用于样例指定的实例', () => {
  const original = JSON.stringify(decks);
  for (const deck of decks) {
    const s = create(cards, { deck, seed: '试一局' });
    verify(s);
    const v = view(s);
    const pool = ids([...v.hand, ...v.draw]);
    assert.equal(pool.length, deck.cards.length + (deck.extra ? 1 : 0));
    if (deck.id === 'D2') assert.ok(v.relics.includes('开信刀'));
    if (deck.id === 'D4') assert.ok(pool.includes('INJURY'));
    if (deck.id === 'D5') assert.equal(pool.filter(c => c === 'R02+').length, 1);
    if (deck.id === 'D6') {
      assert.ok(pool.includes('SHRUG') && pool.includes('A02+'));
      assert.equal(v.energy, 4);
    }
    assert.deepEqual(s, create(cards, { deck, seed: '试一局' }));
  }
  assert.equal(JSON.stringify(decks), original);
});

// 没有前置状态时的数值，从展示给玩家的牌面另行读取。按底牌、升级版各验一次。
function verifyBaseEffect(card, v) {
  const { id, type, text, cost } = card;
  const first = pattern => Number((text.match(pattern) || [])[1] || 0);
  let damage = 0;
  if (type === '攻击') {
    damage = first(/造成(\d+)点伤害/);
    assert.ok(damage > 0, '未识别攻击数值 ' + id);
    if (text.includes('所有敌人')) damage *= 3;
    const count = first(/点伤害(\d+)次/);
    if (count) damage *= count;
    if (cost === 'X') damage *= 3;
  }
  // 倒悬允许全跳过，此时牌顶没有被自动打出。
  assert.equal(v.total.damage, damage, card.name + ' 的起手伤害');
  let block = type === '能力' ? 0 : first(/获得(\d+)点格挡/);
  if (['R01', 'U14', 'U18'].includes(id)) block = 0; // 未转意、未选择消耗或保留目标
  if (id === 'U19') block *= 3;
  if (id === 'U13') block *= new Set(v.events.filter(e=>e.type==='hit').map(e=>e.target)).size;
  if (id === 'R09') block *= 4;
  assert.equal(v.block, block, card.name + ' 的起手格挡');
  let energy = cost === 'X' ? 0 : 3 - cost;
  if (id === 'R10' || id === 'U15') energy += first(/获得(\d+)点能量/);
  if (id === 'C17' || id === 'U26') ++energy; // 换鳞的首个材料是防御。
  assert.equal(v.energy, energy, card.name + ' 的起手剩余能量');
}

// 每版各用三只木偶与四张其他手牌。选牌先取允许上限，再用相同局面逐项跳过。
test('全 93 张原版和升级版的费用、目标、区域、两种选法', () => {
  for (const c of cards) for (const plus of [false, true]) {
    const key = c.id + (plus ? '+' : '');
    const s = fresh([key, 'B02', 'B01', 'C15', 'U11', 'B01', 'C16', 'U24', 'B01', 'M02'], {
      discard: ['B01', 'B02', 'C16'], ally: true, enemies: 3, block: c.id === 'C17' ? (plus ? 3 : 4) : 0
    });
    const before = JSON.stringify(s);
    const original = view(s).hand[0];
    assert.equal(original.name, c.name + (plus ? '+' : ''));
    assert.equal(original.text, plus ? c.plus : c.text);
    assert.equal(original.cost, plus ? c.costPlus : c.cost);
    assert.equal(original.playable, true, key);
    for (const skip of [false, true]) {
      let t = step(s, { type: 'play', uid: original.uid });
      if (original.target === 'enemy') {
        assert.equal(view(t).pending.kind, 'target');
        assert.deepEqual(view(t).pending.options.map(item => item.uid), [0, 1, 2]);
        t = select(copy(t), 2);
      }
      t = autoAnswer(t, skip);
      verify(t);
      const v = view(t);
      if (skip) verifyBaseEffect(original, v);
      if (c.id === 'R14') {
        // 满选前两张为打击和贴地，跳过则两张都还在牌顶。
        assert.deepEqual([v.total.damage, v.block, v.stats.plays], skip ? [0, 0, 1] : [6, 4, 3]);
        assert.equal(v.energy, 3 - original.cost);
        assert.deepEqual(ids(v.draw).slice(0, 2), skip ? ['B01', 'C16'] : ['U24', 'B01']);
      }
      if (c.type === '能力') assert.ok(v.powers.some(p => p.id === c.id), key);
      else if (c.keywords.includes('消耗')) assert.ok(v.exhaust.some(x => x.uid === original.uid), key);
      else assert.ok(v.discard.some(x => x.uid === original.uid), key);
      assert.ok(v.total.plays >= 1, key);
      assert.equal(JSON.stringify(s), before, '原状态被改动 ' + key);
    }
    ++forms;
  }
  assert.equal(forms, 186);
});

test('单体目标、禁选、手动跳过与中间态撤销', () => {
  const a = fresh(['C15', 'U05', 'U14', 'B02', 'B01', 'C01', 'C02'], { enemies: 2 });
  const s = play(a, 'C15');
  const before = JSON.stringify(s);
  assert.equal(view(s).pending.min, 1);
  assert.deepEqual(ids(view(s).pending.options), ['U05', 'U14', 'B02', 'B01', 'C01', 'C02']);
  assert.throws(() => select(s));
  assert.throws(() => select(s, 35));
  assert.throws(() => end(s));
  assert.throws(() => drink(s));
  assert.equal(JSON.stringify(s), before);
  const t = choose(copy(s), 'C02');
  assert.deepEqual(t, choose(s, 'C02'));
  assert.equal(view(t).events.filter(e => e.type === 'draw').length, 0);
  assert.equal(view(t).events.filter(e => e.type === 'discard').length, 1);
  assert.deepEqual(ids(view(t).discard), ['C02', 'C15']);
  const pending = step(t, { type: 'play', uid: get(t, 'U05').uid });
  assert.equal(view(pending).pending.kind, 'target');
  const mid = select(pending, 1);
  assert.equal(view(mid).pending.min, 0);
  assert.deepEqual(hpLoss(mid), [0, 4]);
  const after = select(mid);
  assert.deepEqual(hpLoss(after), [0, 4]);
  assert.equal(view(after).events.some(e => e.type === 'hit'), false);
  const p = play(after, 'U14');
  assert.throws(() => select(p, 4, 4));
  assert.throws(() => select(p, 4, 5, 6));
  const done = select(copy(p), 6, 4);
  assert.deepEqual(ids(view(done).exhaust), ['C01', 'B02', 'U14']);
  const v = view(done);
  v.enemies[0].hp = 0;
  v.log.push('改坏日志');
  assert.equal(view(done).enemies[0].hp, 1000);
  assert.ok(!view(done).log.includes('改坏日志'));
});

test('非法开局和错误指令不污染状态', () => {
  assert.throws(() => fresh(['B98']));
  assert.throws(() => fresh([], { enemies: 0 }));
  assert.throws(() => fresh([], { enemies: 4 }));
  assert.throws(() => fresh([], { powers: ['B01'] }));
  assert.throws(() => fresh([{ id: 'B01', noExhaust: true }]));
  assert.throws(() => fresh([], { relics: ['P01'] }));
  const s = fresh(['U23'], { energy: 0 });
  assert.equal(get(s, 'U23').playable, false);
  assert.throws(() => step(s, { type: 'play', uid: 1 }), /能量不足/);
  const status = fresh(['DAZED']);
  assert.equal(get(status, 'DAZED').playable, false);
  assert.throws(() => step(status, { type: 'play', uid: 1 }), /无法打出/);
  assert.throws(() => select(s));
  assert.throws(() => step(s, { type: 'play', uid: 1000 }));
  assert.throws(() => step(fresh(['B01']), { type: 'play', uid: 1, target: 5 }));
  assert.throws(() => step(s, { type: 'rest' }));
  assert.throws(() => ally(s));
});

function trace(i, check) { test('例 ' + i + ' · ' + traces[i - 1].title, check); }
const splitHand = ['C07', 'C08', 'U23', 'C20', 'B02', 'B01', 'C03', 'B04'];

trace(1, () => {
  const v = view(sequence(fresh(splitHand), 'C07', 'T01', 'C08'));
  assert.deepEqual([v.stats.damage, v.block, v.finish], [25, 3, '爪']);
});

trace(2, () => {
  const v = view(sequence(fresh(splitHand), 'C07', 'U23', ['T01'], 'C20'));
  assert.deepEqual([v.stats.damage, v.block, v.finish], [6, 10, '翼']);
  assert.deepEqual(ids(v.hand), ['C08', 'B02', 'B01', 'C03', 'B04']);
});

trace(3, () => {
  const s = sequence(fresh(['C18'], { enemies: 3, powers: ['U28', 'R24'], relics: ['L01', '开信刀'] }),
    'C18', 'T01', 'T01');
  assert.deepEqual(hpLoss(s), [19, 19, 19]); // 逆鳞5，开信刀5，吞云吐雾9
  assert.deepEqual([s.energy, s.block, s.stats.skills], [3, 6, 3]);
});

trace(4, () => {
  const s = sequence(fresh(['C10', 'U01', 'C05']), 'C10', 'U01', 'C05');
  assert.deepEqual([s.stats.damage, s.enemies[0].weak, s.enemies[0].vulnerable], [29, 1, 2]);
});

trace(5, () => {
  let s = fresh(['U21', 'B02'], { draw: 1, discard: ['C01'] });
  s = play(s, 'U21');
  assert.equal(view(s).pending.min, 1);
  s = choose(s, 'C01');
  assert.deepEqual(ids(view(s).draw), ['C01', 'B02']);
  assert.deepEqual([s.block, view(s).finish], [6, '爪']);
  s = sequence(s, 'end', 'C01');
  assert.deepEqual([s.stats.damage, s.response], [16, '续写']);
  assert.deepEqual(s.events.filter(e => e.type === 'hit').map(e => e.amount), [7, 5, 4]);
});

function armorCase(relics) {
  return sequence(fresh(['C07', 'INJURY', 'U14', 'R08', 'U03'], { powers: ['U29'], relics }),
    'C07', 'U14', ['T01', 'INJURY'], 'R08', 'U03');
}

trace(6, () => {
  const s = armorCase(['L01']);
  assert.deepEqual([s.stats.damage, s.block, s.exhaust.length], [48, 20, 3]);
  assert.equal(view(s).blockGains, 5); // 两次抖落，三次旧伤成甲
});

trace(7, () => {
  const s = sequence(fresh(['U25', 'R02+']), 'U25', 'R02');
  assert.deepEqual([s.stats.damage, s.block, s.enemies[0].vulnerable], [36, 5, 1]);
  assert.deepEqual(s.events.filter(e => e.type === 'hit').map(e => e.amount), [9, 9, 9, 9]);
});

trace(8, () => {
  const a = fresh(['B04', 'T01', 'C01', 'B02', 'U18'], { draw: 2 });
  const b = sequence(a, 'B04', 'end', 'C01');
  const c = sequence(a, 'B04', 'T01', 'end', 'C01');
  const d = sequence(a, 'T01', 'B04', 'end', 'C01');
  assert.deepEqual([b.stats.damage, c.stats.damage, d.stats.damage], [16, 7, 16]);
  assert.equal(c.response, '转意');
  assert.deepEqual([view(b).responseKnot, view(c).responseKnot, view(d).responseKnot], ['爪', '翼', '爪']);
  assert.equal(view(sequence(c, 'end')).responseKnot, null);
  assert.equal(c.hand.length, b.hand.length + 1);
  assert.equal(b.total.exhausts, 0, '回合末虚无不触发出牌时消耗');
  assert.equal(c.total.exhausts, 1);
});

trace(9, () => {
  const s = sequence(fresh(['B04'], { knot: '翼', powers: ['U35'] }), 'B04', 'end');
  assert.equal(s.hp, 72);
  assert.equal(s.knot, '爪');
  assert.equal(s.events.find(e => e.type === 'block' && e.source === '偏锋').amount, 4);
  assert.equal(s.events.find(e => e.type === 'hurt').blocked, 10);
});

trace(10, () => {
  const a = fresh(['C03', 'R01', 'B02'], { draw: 2, relics: ['L01', 'L02', 'L04'], knot: '翼' });
  const b = play(a, 'C03');
  assert.deepEqual([b.energy, b.hand.length, b.enemies[0].vulnerable], [5, 2, 1]);
  const c = play(b, 'R01');
  assert.equal(c.block, 8);
  assert.equal(c.stats.damage, 45);
  assert.deepEqual(c.events.filter(e => e.type === 'hit').map(e => e.amount), [21, 21]);
  const d = play(end(c), 'B02');
  assert.equal(d.energy, 3, '书签每场只有首次转意回费');
});

function thin(opts = {}) {
  return fresh(['C16', 'C03', 'R16'], { discard: ['R16'], powers: ['R24'], ...opts });
}
const cycle = s => sequence(s, 'C16', 'C03', 'R16', []);
trace(11, () => {
  let s = thin();
  for (let i = 0; i < 4; ++i) s = cycle(s);
  s = sequence(s, 'C16', 'C03');
  assert.deepEqual([s.energy, s.stats.plays, s.stats.damage, s.block], [0, 14, 24, 20]);
  assert.equal(get(s, 'R16').playable, false);
});

trace(12, () => {
  const collar = cycle(cycle(thin({ maxPlays: 6, energy: 4 })));
  assert.equal(collar.stats.plays, 6);
  assert.equal(get(collar, 'C16').playable, false);
  const violin = sequence(thin({ noDraw: true }), 'C16', 'C03', 'R16');
  assert.equal(violin.hand.length, 0);
  assert.equal(violin.stats.plays, 3);
});

trace(13, () => {
  // 把洗牌结果作为已知抽牌堆传入，独立枚举 4! 种等可能牌序。
  function permutations(list) {
    return list.length ? list.flatMap((x, i) =>
      permutations(list.filter((_, j) => j !== i)).map(rest => [x, ...rest])) : [[]];
  }
  const options = permutations(['R16', 'C16', 'C03', 'WOUND']);
  const intact = options.filter(order => {
    const s = sequence(fresh(['R16', ...order], { draw: 1 }), 'R16', []);
    return !get(s, 'WOUND');
  });
  assert.deepEqual([intact.length, options.length], [6, 24]);
});

trace(14, () => {
  const a = sequence(fresh(['C10', 'U01', 'C05'], { artifact: 1 }), 'C10', 'U01', 'C05');
  const b = sequence(fresh(['U25', 'R02+'], { artifact: 1 }), 'U25', 'R02');
  assert.deepEqual([a.stats.damage, b.stats.damage], [25, 18]);
  assert.equal(b.enemies[0].vulnerable, 0);
});

trace(15, () => {
  const s = armorCase(['L01', 'L05']);
  assert.deepEqual([s.stats.damage, s.block, s.exhaust.length], [53, 24, 3]);
  assert.equal(view(s).blockGains, 6); // 小银秤额外一次获挡，借势只多5点
});

trace(16, () => {
  let s = fresh([{ id: 'U15', noExhaust: true }, 'U08', 'DECAY'], { energy: 0, discard: ['U08'] });
  for (let i = 1; i <= 10; i++) {
    s = sequence(s, 'U15', [], 'U08');
    assert.equal(s.energy, 0);
    assert.ok(get(s, 'U15') && get(s, 'U08'));
    assert.equal(s.stats.damage, i * 7);
  }
  const normal = sequence(fresh(['U15', 'U08', 'U08', 'DECAY']), 'U15', [], 'U08');
  assert.ok(!get(normal, 'U15'));
  assert.deepEqual(ids(view(normal).exhaust), ['U15']);
});

trace(17, () => {
  let s = fresh([{ id: 'R10', noExhaust: true }, 'U23', 'U23', 'DECAY', 'R03'], { energy: 0 });
  for (let i = 1; i <= 10; ++i) {
    s = sequence(s, 'R10', 'U23', [i === 1 ? 'DECAY' : 'DAZED']);
    assert.equal(s.energy, i);
    assert.equal(s.exhaust.length, i);
    assert.ok(get(s, 'R10') && get(s, 'U23') && get(s, 'R03'));
  }
  s = play(s, 'R03');
  assert.equal(s.stats.damage, 50);
  assert.equal(s.energy, 0);
  assert.equal(view(s).next.energy, 10); // 初始能量0，十次登云梯均已写入下轮
});

test('爪结优先原目标，目标死亡时不改追其他人；蜕下的尾尖只改第一次', () => {
  const enemies = [{ hp: 4 }, { hp: 70 }];
  const a = play(fresh(['B01'], { enemies, knot: '爪' }), 'B01');
  assert.deepEqual(hpLoss(a), [4, 0]);
  const b = play(fresh(['B01', 'C03'], { enemies, draw: 1, knot: '爪', relics: ['L01', 'L03'] }), 'B01');
  assert.deepEqual(hpLoss(b), [4, 4]);
  const c = play(end(b), 'C03', 1);
  assert.deepEqual(hpLoss(c), [4, 11]);
  assert.ok(c.events.some(e => e.source === '爪结尾击'));
  const d = play(fresh(['C02'], { enemies: [{ hp: 60 }, { hp: 25 }, { hp: 25 }], knot: '爪' }), 'C02');
  assert.deepEqual(hpLoss(d), [9, 13, 9]);
  assert.equal(view(d).opened, 1);
});

test('低血目标的格挡与易伤不改变固定尾击的数值', () => {
  const a = play(fresh(['B01'], {
    enemies: [{ hp: 50, vulnerable: 1, block: 14 }], strength: 2, knot: '爪'
  }), 'B01');
  assert.deepEqual(a.events.filter(e => e.type === 'hit').map(e => [e.amount, e.blocked]), [[0, 12], [2, 2]]);
  const b = play(fresh(['B02'], { dexterity: 3, knot: '翼' }), 'B02');
  assert.equal(b.block, 12);
});

test('无结仍有收笔，能力不改写，空回合消散', () => {
  const a = sequence(fresh(['C17', 'U35'], { relics: [], block: 4 }), 'C17', 'U35');
  assert.equal(view(a).finish, null);
  assert.equal(view(a).lastCard.id, 'C17');
  assert.equal(a.energy, 3);
  assert.equal(a.block, 0);
  const b = end(a);
  assert.equal(b.energy, 3);
  assert.equal(b.hp, 66);
  const c = play(fresh(['U28'], { knot: '爪' }), 'U28');
  assert.equal(c.knot, '爪');
  assert.equal(end(c).knot, null);
  const d = sequence(fresh(['B03', 'A01', 'U13', 'U21']), 'B03', 'A01', 'U13');
  assert.equal(view(d).finish, '翼');
  assert.equal(view(d).next.energy, 4);
});

test('转意在霜镜本体前成立，禁抽时照常回费，续写加鳞不改收笔', () => {
  const opts = { draw: 1, knot: '爪', relics: ['L02', 'L04'] };
  const a = play(fresh(['U17', 'B01', 'B02', 'C12'], opts), 'U17');
  assert.deepEqual([a.hand.length, a.energy, a.block], [3, 4, 7]);
  const b = play(fresh(['U17', 'B01'], { ...opts, noDraw: true }), 'U17');
  assert.deepEqual([b.hand.length, b.energy, b.response], [0, 4, '转意']);
  const c = play(fresh(['B01', 'B02'], opts), 'B01');
  assert.deepEqual(ids(view(c).hand), ['T01']);
  assert.equal(view(c).finish, '爪');
  assert.equal(view(play(c, 'T01')).finish, '翼');
});

test('力量、首击易伤、格挡计入一击和多段', () => {
  const a = sequence(fresh(['C16', 'C08'], {
    enemies: [{ hp: 100, vulnerable: 1 }], strength: 2
  }), 'C16', 'C08');
  assert.equal(a.stats.damage, 31);
  const b = play(fresh(['U03+'], { block: 7, strength: 2 }), 'U03');
  assert.deepEqual([b.stats.damage, b.block, view(b).blockGains], [9, 7, 0]); // 开局存量不是本轮获得
  const c = sequence(fresh(['U25', 'U02', 'C05'], { enemies: 3, strength: 1 }), 'U25', 'U02', 'C05');
  assert.deepEqual(hpLoss(c), [31, 10, 10]); // 绕梁10，飞剪在化雪后打三段7
  assert.deepEqual(c.enemies.map(e => e.vulnerable), [1, 1, 1]);
  const d = play(fresh(['R04'], { block: 4, strength: 1, enemies: 2 }), 'R04');
  assert.deepEqual(hpLoss(d), [15, 15]);
});

test('回雪按实际命中人数合并得挡，两种牌面各覆盖一至三名敌人',()=>{
  for(const plus of [false,true]){
    const coverage=new Set();
    for(let seed=1;seed<=48;++seed){
      const r=play(fresh([plus?'U13+':'U13'],{seed,enemies:3}), 'U13');
      const v=view(r), count=new Set(v.events.filter(e=>e.type==='hit').map(e=>e.target)).size;
      coverage.add(count);
      assert.deepEqual([v.block,v.blockGains,v.finish],[(plus?3:2)*count,1,'翼']);
    }
    assert.deepEqual([...coverage].sort(),[1,2,3]);
  }
});

test('回雪逐段随机选活目标，无目标尾击打最低血，同一种子不漂移', () => {
  const opts = { seed: '藤紫', enemies: [{ hp: 2 }, { hp: 80 }, { hp: 60 }], knot: '爪' };
  const a = play(fresh(['U13'], opts), 'U13');
  const b = play(fresh(['U13'], opts), 'U13');
  assert.deepEqual(a, b);
  const parts = a.events.filter(e => e.type === 'hit');
  assert.equal(parts.length, 4);
  assert.equal(parts[3].source, '爪结尾击');
  assert.ok(parts.filter(e => e.target === 0).length <= 1);
});

test('两次格挡让裂谷减两费，零费和原费分别判断', () => {
  const a = sequence(fresh(['C03', 'U10', 'C20', 'B01', 'C16', 'B04', 'B02'], {
    powers: ['U28', 'U33', 'R19', 'R22']
  }), 'C03', 'C20');
  assert.equal(get(a, 'U10').cost, 1);
  assert.equal(a.stats.damage, 8);
  const b = play(a, 'C16');
  assert.equal(get(b, 'U10').cost, 0);
  const c = play(b, 'U10');
  assert.equal(c.stats.damage, 32);
  assert.equal(c.strength, 2);
  assert.equal(c.hand.length, 3);
  const d = sequence(fresh(['C16', 'U10', 'C11'], { draw: 3 }), 'C16', 'C11', ['U10'], 'end');
  assert.equal(get(d, 'U10').cost, 3);
});

test('新检索的攻击减费，X费不吃检索或回收减费', () => {
  const s = fresh(['U24+', 'C16', 'U10', 'R03'], { draw: 2 });
  const t = sequence(s, 'U24', ['U10']);
  assert.equal(get(t, 'U10').cost, 1);
  assert.equal(get(play(t, 'C16'), 'U10').cost, 0);
  const x = sequence(s, 'U24', ['R03']);
  assert.equal(get(x, 'R03').cost, 'X');
  assert.equal(play(x, 'R03').stats.damage, 10);
  const y = play(fresh(['R03', 'B01'], { energy: 0, draw: 1, powers: ['R22', 'U33', 'R19'] }), 'R03');
  assert.deepEqual([y.stats.damage, y.hand.length, y.strength], [0, 0, 0]);
});

test('虚弱与白息作用于每一段，雪盲持续，薄冰须成功施加虚弱', () => {
  const enemies = [{ hp: 120, intents: [{ damage: 10, hits: 3 }] }];
  let s = sequence(fresh(['U19', 'U27', 'R07'], { energy: 5, enemies, powers: ['R21'] }), 'U19', 'U27');
  assert.deepEqual([s.dexterity, s.block], [2, 14]);
  assert.equal(view(s).enemies[0].intent.total, 6); // floor((10-7)×0.75)×3
  s = play(s, 'R07');
  assert.equal(view(s).enemies[0].intent.total, 0);
  s = end(s);
  assert.equal(view(s).enemies[0].intent.total, 24);
  assert.equal(s.hp, 72);
  const b = play(fresh(['U19'], { artifact: 1, enemies: 3, powers: ['R21'] }), 'U19');
  assert.deepEqual([b.dexterity, b.block], [0, 0]);
  const c = play(fresh(['U19'], { enemies: 3, powers: ['R21', 'R21+'] }), 'U19');
  assert.deepEqual([c.dexterity, c.block], [4, 16]);
});

test('虚无只改消耗堆，风读不自带弃牌，首次主动弃手才补抽', () => {
  const a = end(fresh(['U11', 'T01', 'DAZED', 'U22'], {
    relics: ['L05', 'L08'], powers: ['U29', 'R25', 'R18']
  }));
  assert.deepEqual([a.exhaust.length, a.total.exhausts, a.strength, a.total.damage, a.block], [4, 0, 0, 0, 4]);
  const b = play(fresh(['U30', 'C15', 'T01', 'U05', 'B02', 'U10', 'B01', 'B04', 'B03'], {
    draw: 4, relics: ['L05']
  }), 'U30');
  assert.deepEqual([b.block, b.stats.discards, b.pending], [0, 0, null]);
  assert.deepEqual(ids(view(b).hand), ['C15', 'T01', 'U05']);
  const c = sequence(b, 'C15', ['T01']);
  assert.deepEqual([c.hand.length, c.block, c.stats.discards], [5, 4, 1]);
  assert.deepEqual(ids(view(c).discard), ['T01', 'C15']);
  assert.equal(c.exhaust.length, 0);
  const again = sequence(c, 'U05', ['B02']);
  assert.deepEqual([again.hand.length, again.block, again.stats.discards], [3, 4, 2]);
  assert.deepEqual(ids(view(again).draw), ['B03']);
  const d = sequence(fresh(['U30', 'U05', 'T01', 'B01', 'B02', 'U10', 'B04', 'C10', 'C03'], {
    draw: 3, powers: ['U30+']
  }), 'U30', 'U05', ['T01']);
  assert.deepEqual(ids(view(d).hand), ['B01', 'B02', 'U10', 'B04', 'C10']);
  assert.equal(d.events.filter(e => e.type === 'draw').length, 5);
});

test('断线丢技能触发补击与风读，照夜不算主动丢弃', () => {
  const a = fresh(['U05', 'T01', 'B01', 'B02'], { powers: ['U30'], relics: ['L05'], draw: 2 });
  const t = sequence(a, 'U05', ['T01']);
  assert.deepEqual([t.stats.damage, t.stats.discards, t.exhaust.length, t.block, t.hand.length], [8, 1, 0, 4, 2]);
  const b = sequence(fresh(['U20', 'B01', 'C01', 'U11', 'B02'], {
    draw: 1, powers: ['U30'], relics: ['L05']
  }), 'U20', ['C01', 'B01']);
  assert.deepEqual([b.block, b.stats.discards, b.hand.length], [0, 0, 0]);
  assert.deepEqual(ids(view(b).draw), ['U11', 'B02']);
});

test('顶牌筛选不提前洗牌，弃牌堆回收触发逆水梭每轮一次', () => {
  const a = play(fresh(['U09', 'B01'], { draw: 1, discard: ['B02', 'U18'] }), 'U09');
  assert.deepEqual(ids(view(a).pending.peek), ['B01']);
  assert.equal(choose(a, 'B01').discard.length, 3);
  const b = sequence(fresh(['U09', 'B01', 'B02', 'C01'], { draw: 1 }), 'U09', ['B02']);
  assert.deepEqual(ids(view(b).draw), ['B01', 'C01']);
  const c = sequence(fresh(['R12+', 'U21'], { discard: ['C03', 'C16', 'B02', 'B01'], relics: ['L06'] }),
    'R12', ['C16', 'C03', 'B02'], 'U21', ['B01']);
  assert.deepEqual([c.energy, c.hand.length, c.draw.length], [2, 3, 1]);
  const d = play(fresh(['C06'], { discard: ['B01'], relics: ['L06'] }), 'C06');
  assert.equal(d.energy, 2);
  const e = sequence(fresh(['U12'], { discard: ['U24', 'C03', 'R13+', 'T01'] }), 'U12', ['R13']);
  assert.deepEqual(ids(view(e).hand), ['R13+']);
});

test('换骨先锁其他手牌、换骨自耗排在最后，弃耗累计上限互不干扰', () => {
  const s = play(fresh(['R09', 'B01', 'B02', 'B03', 'B04', 'U10', 'B01', 'C03', 'B01'], {
    powers: ['U29', 'U29+', 'R25', 'R25+'], relics: ['L08']
  }), 'R09');
  assert.deepEqual(ids(view(s).hand), ['U10', 'B01', 'C03', 'B01']);
  assert.deepEqual(ids(view(s).exhaust), ['B01', 'B02', 'B03', 'B04', 'R09']);
  assert.deepEqual([s.block, s.strength, s.dexterity, s.stats.damage], [43, 2, 1, 56]);
  assert.deepEqual(s.events.filter(e => e.type === 'hit').map(e => e.amount), [8, 12, 16, 20]);
  assert.deepEqual(s.events.filter(e => e.type === 'block' && e.source === '旧伤成甲').map(e => e.amount), [9, 9, 9]);
  assert.equal(get(s, 'U10').cost, 0);
  const t = play(fresh(['R09', 'B01', 'B02', 'U10'], { draw: 3, noDraw: true }), 'R09');
  assert.equal(t.block, 6);
  assert.equal(t.hand.length, 0);
  assert.equal(t.draw.length, 1);
});

test('倒悬只看当前牌顶，能暂停选目标、自动打击和回到外层', () => {
  const opts = { draw: 1, enemies: 2, powers: ['U33', 'R19', 'R22'], discard: ['B02'] };
  const a = play(fresh(['R14', 'R03', 'U31', 'U10', 'U23'], opts), 'R14');
  const p = view(a).pending;
  assert.deepEqual(ids(p.peek), ['R03', 'U31', 'U10', 'U23']);
  assert.deepEqual(ids(p.options), ['U10', 'U23']);
  assert.deepEqual([p.min, p.max], [0, 2]);
  const b = choose(a, 'U10');
  assert.equal(view(b).pending.kind, 'target');
  assert.equal(b.events.filter(e => e.type === 'play').length, 0);
  const c = select(copy(b), 1);
  assert.deepEqual(hpLoss(c), [0, 24]);
  assert.deepEqual([c.energy, view(c).finish, c.strength, c.stats.plays], [2, '翼', 2, 2]);
  assert.deepEqual(ids(view(c).hand), ['R03']);
  assert.deepEqual(ids(view(c).draw), ['U31', 'U23']);
  assert.deepEqual(ids(view(c).discard), ['B02', 'U10']);
  assert.equal(c.events.find(e => e.type === 'play').value, 3);
  assert.equal(c.events.find(e => e.type === 'play').paid, 0);
  assert.equal(c.events.find(e => e.type === 'play').mode, 'auto');
  assert.equal(c.events.filter(e => e.type === 'draw').length, 1);
});

test('嵌套倒悬可多次停下选牌，重放指令不会重复抽牌或触发第三张技能', () => {
  let s = fresh(['C16', 'R14', 'R14', 'C15', 'B01', 'C16', 'U10'], { draw: 2, powers: ['R24'] });
  s = sequence(s, 'C16', 'R14', ['R14'], ['C15']);
  assert.equal(view(s).pending.min, 1);
  assert.deepEqual(ids(view(s).pending.options), ['B01', 'C16']);
  assert.equal(s.resolving.length, 3);
  assert.equal(s.events.filter(e => e.type === 'draw').length, 2);
  const t = choose(copy(s), 'C16');
  assert.deepEqual([t.energy, t.stats.skills, t.stats.damage], [3, 4, 9]);
  assert.equal(t.events.filter(e => e.type === 'draw').length, 0);
  assert.deepEqual(ids(view(t).hand), ['B01']);
  assert.deepEqual(ids(view(t).exhaust), ['R14', 'R14']);
  verify(t);
});

test('自动牌占用真实次数但不覆盖主动收笔、两面印或扣除能量', () => {
  const a = fresh(['C03', 'C16', 'R14', 'B01', 'U04', 'B04'], { draw: 4, relics: ['L01', 'L07'] });
  const b = sequence(a, 'C03', 'C16', 'R14', ['U04'], [0]);
  assert.equal(b.stats.attacks, 2);
  assert.equal(b.stats.skills, 2);
  assert.equal(b.hand.length, 1);
  assert.equal(b.energy, 2);
  assert.equal(view(b).finish, '翼');
  const c = play(b, 'B01');
  assert.equal(c.events.filter(e => e.type === 'draw').length, 2);
  assert.equal(c.hand.length, 2);
  const d = sequence(fresh(['U28', 'U04', 'C12', 'U01'], { draw: 2 }), 'U28', 'U04');
  assert.deepEqual(ids(view(d).hand), ['C12', 'U01']); // 先铺能力未占首次攻击
});

test('龙眠自动打出后能继续出手，拍下当刻格挡，手动结束再选压信石', () => {
  const a = sequence(fresh(['R14', 'B01', 'R11', 'C16'], { draw: 2, relics: ['L01', 'L09'] }), 'R14', ['R11']);
  assert.deepEqual(ids(view(a).exhaust), ['R11', 'R14']);
  assert.deepEqual([a.turn, a.energy, a.block, view(a).next.block, a.pending], [1, 2, 14, 14, null]);
  assert.equal(a.resolving.length, 0);
  const later = drink(a);
  const more = play(later, 'T01');
  assert.deepEqual([more.block, view(more).next.block], [19, 14]);
  const p = end(more);
  assert.match(view(p).pending.title, /压信石/);
  const b = choose(p, 'B01');
  assert.equal(b.block, 14);
  assert.deepEqual([b.hp, b.turn, b.knot], [72, 2, '翼']);
  assert.ok(get(b, 'B01').carried);
  assert.equal(view(b).pending, null);
  assert.ok(view(b).canEnd && get(b, 'B01').playable, '下一轮仍能用保留牌继续行动');
});

test('留白、明日酿、压信石分次保留，枕书只加一次，虚无不带往下轮', () => {
  let s = fresh(['R13+', 'C03', 'U07', 'R02+', 'R06', 'B01', 'B02', 'U11', 'T01', 'U10'], {
    draw: 10, powers: ['U32', 'U32+'], relics: ['L01', 'L09'], potions: ['P03']
  });
  s = drink(play(s, 'R13'));
  assert.equal(s.energy, 3);
  assert.equal(view(s).next.energy, 6);
  assert.equal(view(s).next.block, 13);
  s = end(s);
  assert.match(view(s).pending.title, /留白/);
  assert.deepEqual(ids(view(s).pending.options), ['C03', 'R02+', 'R06', 'B01', 'B02', 'U10']);
  s = choose(s, 'C03', 'R02');
  assert.match(view(s).pending.title, /明日酿/);
  s = choose(s, 'B01', 'B02');
  assert.match(view(s).pending.title, /压信石/);
  s = choose(s, 'R06', 'U10');
  assert.deepEqual([s.energy, s.block, s.hand.length, s.turn], [6, 13, 7, 2]);
  assert.ok(view(s).hand.every(c => c.carried));
  assert.equal(get(s, 'U07').growth, 5);
  assert.deepEqual(ids(view(s).exhaust), ['R13+', 'U11', 'T01']);
  assert.equal(end(s).pending, null);
});

test('压信石可以跳过，其他收笔和预存格挡正常到账', () => {
  const a = sequence(fresh(['U16', 'B01'], { relics: ['L01', 'L09'], powers: ['U28', 'U32'] }), 'U16', 'end', []);
  assert.deepEqual([a.block, a.total.damage, a.turn], [8, 10, 2]);
  assert.equal(end(a).pending, null);
  const b = sequence(fresh(['R17', 'B02'], { enemies: [{ intents: [{ damage: 4 }] }] }), 'B02', 'R17');
  assert.ok(view(b).next.keepBlock);
  assert.equal(end(b).block, 11);
  assert.equal(end(end(b)).block, 0);
});

test('重读按实际保留实例叠层，藏锋不露逐次成长，追问奖励只给首段', () => {
  const a = sequence(fresh(['U07'], { powers: ['R23', 'R23+'] }), 'end', 'end');
  assert.equal(get(a, 'U07').growth, 10);
  assert.match(get(a, 'U07').text, /造成18点/);
  const b = play(a, 'U07');
  assert.deepEqual([b.stats.damage, b.stats.plays, b.energy], [54, 3, 2]);
  assert.equal(b.discard.length, 1);
  const c = sequence(fresh(['B04', 'C01'], { powers: ['R23'], relics: ['L01', 'L09'] }),
    'B04', 'end', ['C01'], 'C01');
  assert.deepEqual(c.events.filter(e => e.type === 'hit').map(e => e.amount), [7, 5, 4, 7]);
  assert.equal(c.stats.attacks, 2);
  assert.equal(c.events.filter(e => e.type === 'response').length, 1);
});

test('回合末选中一张同名牌不会让另一张触发重读，重放 X 沿用投入', () => {
  const a = fresh(['C11', 'C01', 'C01'], { powers: ['R23'] });
  const b = end(select(play(a, 'C11'), 3));
  assert.equal(view(b).hand.find(c => c.uid === 2).carried, false);
  assert.equal(view(b).hand.find(c => c.uid === 3).carried, true);
  const c = step(b, { type: 'play', uid: 2, target: 0 });
  assert.equal(c.stats.attacks, 1);
  const d = step(c, { type: 'play', uid: 3, target: 0 });
  assert.equal(d.stats.attacks, 3);
  const x = sequence(fresh(['C11', 'R03'], { powers: ['R23'] }), 'C11', ['R03'], 'end', 'R03');
  assert.deepEqual([x.stats.damage, x.energy, x.stats.plays], [36, 0, 2]);
});

test('借来的明天只有最终主动首段免一笔债，重放与同名先出仍欠费', () => {
  const a = sequence(fresh(['R05', 'R05', 'C16'], { powers: ['R23'], relics: ['L01', 'L09'] }), 'end', ['R05', 'R05']);
  const b = sequence(a, 'R05', 'R05');
  assert.equal(b.stats.damage, 57);
  assert.equal(view(b).next.energy, 1);
  assert.equal(end(b).energy, 1);
  const c = play(b, 'C16');
  assert.equal(view(c).next.energy, 0);
  assert.equal(end(c).energy, 0);
  const d = sequence(fresh(['U22', 'C19', 'B01', 'B02', 'B01', 'B03', 'B04']), 'U22', 'C19');
  assert.equal(view(d).next.draw, 5);
  assert.equal(end(d).hand.length, 5);
});

test('未完之书跳过 X，生成的战斗实例可触发零费、原费、收笔、自耗但不得被录入下一轮', () => {
  const a = sequence(fresh(['R02+', 'R03', 'U07', 'B02', 'B01'], {
    powers: ['A02', 'A02+', 'R22', 'R19', 'U29'], draw: 2
  }), 'R02', 'R03', 'end');
  const copies = view(a).hand.filter(c => c.echo);
  assert.equal(copies.length, 2);
  assert.ok(copies.every(c => c.plus && c.ethereal && c.exhaust && c.baseCost === 2 && c.cost === 0));
  const b = step(a, { type: 'play', uid: copies[0].uid, target: 0 });
  assert.equal(b.response, '续写');
  assert.equal(view(b).finish, '爪');
  assert.equal(b.energy, 3);
  assert.equal(b.strength, 4);
  assert.equal(b.block, 4);
  assert.equal(b.stats.exhausts, 1);
  assert.equal(b.events.filter(e => e.type === 'draw').length, 1);
  const c = end(b);
  assert.equal(c.total.exhausts, 1);
  assert.equal(c.exhaust.length, 2);
  assert.equal(view(c).hand.some(card => card.echo), false);
});

test('未完之书先打后铺也能录入，掉书袋只在回合开始给鳞', () => {
  const a = sequence(fresh(['B01+', 'A02+', 'B02']), 'B01', 'A02', 'end');
  assert.equal(view(a).hand.filter(c => c.echo && c.plus).length, 1);
  const b = play(fresh(['U34+']), 'U34');
  assert.equal(b.hand.length, 0);
  const c = end(b);
  assert.deepEqual(ids(view(c).hand), ['T01', 'T01']);
  assert.equal(c.exhaust.length, 0);
  const d = end(c);
  assert.deepEqual(ids(view(d).hand), ['T01', 'T01']);
  assert.deepEqual([d.exhaust.length, d.total.exhausts], [2, 0]);
});

test('能力只查生效期间的首次，第二攻和第三技能检查总序号且不补发', () => {
  const a = sequence(fresh(['C16', 'U28', 'C16', 'C16']), 'C16', 'U28', 'C16', 'C16');
  assert.equal(a.stats.damage, 5);
  const b = sequence(fresh(['C03', 'C03', 'C03', 'U31', 'C03']), 'C03', 'C03', 'C03', 'U31', 'C03');
  assert.deepEqual([b.strength, b.stats.damage], [0, 12]);
  const c = sequence(fresh(['R19', 'C19', 'C19'], { energy: 6 }), 'R19');
  assert.equal(c.strength, 0);
  assert.equal(sequence(c, 'C19', 'C19').strength, 2);
  const d = sequence(fresh(['C16', 'C16', 'C16', 'R24', 'C16']), 'C16', 'C16', 'C16', 'R24', 'C16');
  assert.equal(d.stats.damage, 0);
});

test('药水不解结；落鳞手满、回收条件、X费和回手减费', () => {
  const a = fresh(Array(9).fill('C16'), { draw: 9, knot: '翼', relics: ['L01', 'L06'] });
  assert.equal(view(a).potions[0].overflow, 1);
  assert.equal(view(a).potions[1].playable, false);
  const b = drink(a);
  assert.deepEqual([b.knot, b.hand.length, b.discard.length], ['翼', 10, 1]);
  assert.equal(get(b, 'T01').plus, true);
  assert.equal(view(b).potions[0].playable, false);
  assert.throws(() => drink(b));
  const c = play(b, 'T01');
  assert.deepEqual([c.response, c.block, c.stats.skills], ['续写', 9, 1]);
  const d = choose(drink(c), 'T01');
  assert.equal(d.energy, 4);
  assert.equal(get(d, 'T01').cost, 0);
  const e = fresh([], { discard: ['R02', 'R03'], potions: ['P02', 'P02'], relics: ['L06'] });
  const f = choose(drink(choose(drink(e), 'R02')), 'R03');
  assert.deepEqual([f.energy, get(f, 'R02').cost, get(f, 'R03').cost], [4, 1, 'X']);
});

test('四种联机支援不替换出牌者的结，指路只在手动追击前触发', () => {
  let s = fresh(['M01', 'M02', 'M03', 'M05', 'B01', 'B02', 'U10'], { powers: ['M04'], energy: 5 });
  s = sequence(s, 'M01', 'M02', 'M03');
  assert.equal(s.ally.block, 13);
  assert.equal(s.ally.draw, 2);
  assert.equal(s.enemies[0].vulnerable, 0);
  const a = ally(s);
  assert.deepEqual([a.stats.damage, a.enemies[0].vulnerable, a.enemies[0].mark], [17, 1, 0]);
  assert.equal(view(a).finish, '爪');
  assert.equal(a.stats.plays, 3);
  assert.throws(() => ally(a));
  const b = play(a, 'M05');
  assert.deepEqual([b.ally.nextDraw, b.ally.nextEnergy], [2, 1]);
  assert.equal(view(b).finish, '翼');
  const c = end(b);
  assert.deepEqual([c.ally.block, c.ally.draw, c.ally.energy, view(c).ally.playable], [0, 2, 1, true]);
  const d = ally(play(fresh(['M03'], { artifact: 1 }), 'M03'));
  assert.deepEqual([d.stats.damage, d.enemies[0].vulnerable], [14, 0]);
  const e = ally(end(play(fresh(['M03']), 'M03')));
  assert.equal(e.stats.damage, 6);
});

test('目标阵亡、胜负、战后船票仅一次与满血翻票', () => {
  const a = play(fresh(['R06', 'T01'], { hp: 60, relics: ['L10'], enemyHp: 3 }), 'R06');
  assert.deepEqual([a.pending, a.status, a.hp, a.stats.damage], [null, 'won', 60, 3]);
  assert.ok(view(a).canRest);
  const b = step(a, { type: 'rest' });
  assert.equal(b.hp, 68);
  assert.equal(view(b).canRest, false);
  assert.ok(view(b).ticketFlipped);
  assert.throws(() => step(b, { type: 'rest' }));
  const c = step(play(fresh(['B01'], { relics: ['L10'], enemyHp: 6 }), 'B01'), { type: 'rest' });
  assert.equal(c.hp, 72);
  assert.equal(c.ticketFlipped, true);
  const d = end(fresh([], { hp: 5, relics: ['L10'] }));
  assert.deepEqual([d.status, d.hp, view(d).canRest], ['lost', 0, false]);
  assert.throws(() => step(d, { type: 'rest' }));
  assert.throws(() => end(d));
});

test('风眼判断本次费用，腹稿和一字千钧判断永久升级形态', () => {
  const a = sequence(fresh(['U24+', 'R02', 'B01', 'B02', 'C16'], {
    draw: 1, powers: ['R22', 'U33', 'R19']
  }), 'U24', ['R02'], 'R02');
  assert.deepEqual([a.energy, a.hand.length, a.strength, a.stats.damage], [2, 2, 2, 15]);
  const b = play(fresh(['R17+', 'C01'], {
    draw: 1, powers: ['U33', 'R19']
  }), 'R17');
  assert.deepEqual([b.energy, b.hand.length, b.strength], [2, 0, 0]);
});

test('晨练在第二次攻击后生效，开信刀每三技能与吞云吐雾恰好第三次区分', () => {
  let a = sequence(fresh(['C03', 'C03', 'C03', 'C03'], { powers: ['U31', 'U31+'] }), 'C03', 'C03');
  assert.deepEqual([a.strength, a.stats.damage], [3, 6]);
  a = sequence(a, 'C03', 'C03');
  assert.deepEqual([a.strength, a.stats.damage], [3, 18]);
  const b = sequence(fresh(Array(6).fill('C16'), {
    draw: 6, powers: ['R24', 'R24+'], relics: ['开信刀']
  }), ...Array(6).fill('C16'));
  assert.deepEqual([b.energy, b.stats.damage], [5, 32]);
});

test('长夜将尽的续写和转意收益、偏锋按最低生命收笔', () => {
  const a = fresh(['R20', 'B01', 'B01'], { knot: '爪' });
  const b = sequence(a, 'R20', 'B01', 'B01');
  assert.deepEqual([b.strength, b.stats.damage], [0, 16]);
  assert.equal(end(b).strength, 2);
  const c = play(fresh(['C16'], { powers: ['R20+'], knot: '爪' }), 'C16');
  assert.deepEqual([c.block, c.response, c.strength], [13, '转意', 0]);
  assert.equal(end(c).strength, 1);
  const d = sequence(fresh(['B03'], { enemies: [{ hp: 40 }, { hp: 6 }], powers: ['U35+'] }), 'B03', 'end');
  assert.deepEqual(hpLoss(d), [8, 6]);
  assert.equal(d.knot, '翼');
});

test('偷闲、伏山和换气的次回合抽能预报不重复相加', () => {
  const a = sequence(fresh(['U15+', 'C19', 'C17', 'B01', 'B02', 'B01', 'C03', 'C20', 'C16', 'C02']), 'U15', ['B01'], 'C19');
  assert.deepEqual([view(a).next.draw, view(a).next.energy], [8, 3]);
  assert.equal(view(end(a)).hand[0].id, 'B01');
  const b = play(a, 'C17');
  assert.deepEqual([b.energy, b.block, view(b).next.draw, view(b).next.energy], [3, 10, 7, 3]);
  const c = end(b);
  assert.deepEqual([c.hand.length, c.energy], [7, 3]);
  const d = sequence(fresh(['U22', 'B02'], { draw: 1 }), 'U22', 'end');
  assert.equal(d.hand.length, 0);
});

test('空心龙角看本场主动消耗数，预设消耗堆与回合末虚无不计', () => {
  const a = fresh(['C18', 'B02', 'U11', 'R15'], {
    relics: ['L08'], exhaust: ['B01', 'B01', 'B01'], draw: 3
  });
  const b = sequence(a, 'C18', 'T01', 'T01', 'end');
  assert.equal(b.exhaust.length, 6);
  assert.deepEqual([b.total.exhausts, b.strength, b.dexterity], [2, 0, 0]);
  const c = play(b, 'R15');
  assert.deepEqual([c.total.exhausts, c.strength, c.dexterity], [3, 2, 1]);
});

test('胜利时最后自耗仍归位，终场事件排最后，欠费和预存不带出战斗', () => {
  const a = play(fresh(['R07'], { enemyHp: 3 }), 'R07');
  assert.deepEqual(a.events.slice(-2).map(e => e.type), ['exhaust', 'won']);
  assert.equal(a.exhaust.length, 1);
  assert.equal(view(a).next.energy, 0);
  const b = play(fresh(['R05'], { enemyHp: 5 }), 'R05');
  assert.equal(b.next.energy, 0);
  assert.equal(view(b).next.energy, 0);
  const c = fresh([], { powers: ['R18', 'U28'], exhaust: ['T01'], enemyHp: 1 });
  assert.equal(c.status, 'won');
  assert.equal(c.events.at(-1).type, 'won');
});

// 0.3 的差异场景：牌文里“此牌触发”只算首段，“本回合”可供后续牌使用。
const hits = s => s.events.filter(e => e.type === 'hit').map(e => e.amount);
const debuffs = s => s.events.filter(e => e.type === 'debuff').map(e => [e.target, e.name, e.amount]);

test('续写只能给追问或叩门打击其中一个加成，回合内的扫尾仍能吃到解结', () => {
  const setup = () => fresh(['C01+', 'C06+', 'C02+', 'B01', 'B02'], { knot: '爪', draw: 3, enemies: 2 });
  const question = play(setup(), 'C01');
  assert.deepEqual(hits(question), [10, 8, 4]);
  const a = sequence(question, 'C06', 'C02');
  assert.deepEqual([hpLoss(a), ids(view(a).hand), view(a).opened], [[45, 12], ['B01'], 1]);
  const b = sequence(setup(), 'C06', 'C01', 'C02');
  assert.deepEqual([hpLoss(b), ids(view(b).hand), view(b).opened], [[37, 12], ['B01', 'B02'], 1]);
  const c = sequence(fresh(['C02+', 'C01'], { knot: '翼', enemies: 2 }), 'C02');
  assert.deepEqual([hpLoss(c), c.response], [[12, 12], '转意']);
});

test('升级霜牙反向留翼，裂冰在伤害后上易伤，已有易伤能提高裂帛本击', () => {
  const a = play(fresh(['C10+', 'U01+', 'C04+'], { energy: 4 }), 'C10');
  assert.equal(view(a).finish, '翼');
  assert.equal(end(a).knot, '翼');
  const b = play(a, 'U01');
  assert.deepEqual([hits(b), b.enemies[0].weak, b.enemies[0].vulnerable], [[12], 2, 3]);
  const c = play(b, 'C04');
  assert.deepEqual([hits(c), c.stats.damage, c.enemies[0].vulnerable], [[24], 46, 6]);
  const d = play(fresh(['C03+'], { knot: '翼' }), 'C03');
  assert.deepEqual([hits(d), d.enemies[0].vulnerable], [[5], 2]);
  assert.equal(play(fresh(['C03+'], { knot: '爪' }), 'C03').enemies[0].vulnerable, 0);
});

test('技能与消耗是独立条件，生成两张鳞并不自动满足任何一个', () => {
  const a = play(fresh(['U11+', 'C05+', 'U02+'], { enemies: 2 }), 'U11');
  assert.deepEqual(ids(view(a).hand), ['C05+', 'U02+', 'T01', 'T01']);
  assert.deepEqual([a.stats.skills, a.stats.exhausts, hits(a)], [0, 0, [16]]);
  assert.deepEqual(hits(play(a, 'C05')), [6, 6]);
  assert.deepEqual(hits(play(a, 'U02')), [9, 9]);
  const b = play(a, 'T01');
  assert.deepEqual(hits(play(b, 'C05')), [6, 6, 6]);
  assert.deepEqual(hits(play(b, 'U02')), [9, 9, 9, 9]);
  const c = sequence(fresh(['C16', 'C05+', 'U02+']), 'C16', 'C05');
  assert.deepEqual([hits(c), hits(play(c, 'U02'))], [[6, 6, 6], [9]]);
});

test('蜕衣须实际烧牌才能得鳞，两次消耗分别触发旧伤成甲和裂谷减费', () => {
  const a = play(fresh(['C14+', 'B01', 'U10', 'U03+'], { powers: ['U29+'] }), 'C14');
  const skip = choose(a);
  assert.deepEqual([skip.block, skip.stats.exhausts, get(skip, 'U10').cost], [8, 0, 2]);
  assert.equal(get(skip, 'T01'), undefined);
  const b = sequence(a, ['B01'], 'T01');
  assert.deepEqual([b.block, view(b).blockGains, get(b, 'U10').cost], [21, 4, 0]);
  assert.deepEqual(ids(view(b).exhaust), ['B01', 'T01']);
  assert.deepEqual(hits(play(b, 'U03')), [35]);
  assert.equal(get(play(fresh(['C14']), 'C14'), 'T01'), undefined);
});

test('回钩只对实际置顶的技能预支一抽，可跳过，无目标也不预支', () => {
  for (const [key, damage] of [['C09', 10], ['C09+', 13]]) {
    const p = play(fresh([key, 'B04', 'B03'], {
      draw: 1, discard: ['C07', 'C12', 'U28']
    }), 'C09');
    assert.deepEqual([p.stats.damage, ids(view(p).pending.options)], [damage, ['C12']]);
    const skipped = choose(p);
    assert.deepEqual([view(skipped).next.draw, ids(view(end(skipped)).hand)], [1, ['B04']]);
    const taken = choose(p, 'C12');
    assert.deepEqual([view(taken).next.draw, ids(view(end(taken)).hand)], [2, ['C12', 'B04']]);
  }
  const empty = play(fresh(['C09'], { discard: ['C07', 'U28'] }), 'C09');
  assert.deepEqual([empty.pending, view(empty).next.draw], [null, 5]);
});

test('留一手可以保留新抽到的牌，只有本次选中攻击才获挡', () => {
  for (const key of ['U18', 'U18+']) {
    const p = play(fresh([key, 'B01', 'B02', 'U11'], { draw: 1 }), 'U18');
    assert.equal(p.hand.length, key === 'U18' ? 2 : 3);
    assert.deepEqual(ids(view(p).pending.options), ['B01', 'B02']); // 虚无不保留
    const attack = choose(p, 'B01');
    assert.deepEqual([attack.block, view(attack).blockGains, get(attack, 'B01').retained], [7, 1, true]);
    const skill = choose(p, 'B02');
    assert.deepEqual([skill.block, get(skill, 'B02').retained], [0, true]);
    assert.equal(choose(p).block, 0);
  }
  const kept = sequence(fresh(['U18', 'U07', 'B02'], { draw: 2 }), 'U18', ['B02']);
  assert.deepEqual([kept.block, get(kept, 'U07').retained], [0, true]);
});

test('换鳞消耗一张其他手牌后立即回能，落鳞翻倍，升级保留', () => {
  for (const key of ['U26', 'U26+']) {
    const a = fresh([key, 'B01', 'T01', 'B04', 'B03', 'C10'], {
      draw: 3, powers: ['U30+']
    });
    assert.equal(get(a, 'U26').retained, key === 'U26+');
    const p = play(a, 'U26');
    assert.deepEqual(ids(view(p).pending.options), ['B01', 'T01']);
    assert.throws(() => choose(p));
    for (const material of ['B01', 'T01']) {
      const b = choose(p, material);
      assert.deepEqual(ids(view(b).hand), [material === 'T01' ? 'B01' : 'T01']);
      assert.deepEqual(ids(view(b).discard), [key]);
      assert.deepEqual(ids(view(b).exhaust), [material]);
      assert.deepEqual([b.stats.discards, b.stats.exhausts, b.draw.length], [0, 1, 3]);
      assert.equal(b.energy, material === 'T01' ? 5 : 4);
      verify(b);
    }
  }
});

test('同舟两版都只在每轮首次获挡时给队友7挡，多次获挡不重复分享', () => {
  for (const key of ['M04', 'M04+']) {
    const a = sequence(fresh(['C16', 'C16'], { powers: [key] }), 'C16', 'C16');
    assert.deepEqual([a.ally.block, view(a).blockGains], [7, 2]);
    const b = play(end(a), 'C16');
    assert.deepEqual([b.ally.block, view(b).blockGains], [7, 2]);
  }
});

test('留白的保留、下轮多抽两张与多一点能量同时兑现，预报不重复累计', () => {
  for (const key of ['R13', 'R13+']) {
    const a = play(fresh([key, 'B01', 'B02', 'C03', 'C16', 'B03'], { draw: 2 }), 'R13');
    assert.equal(a.energy, key === 'R13' ? 2 : 3);
    assert.deepEqual([view(a).next.draw, view(a).next.energy], [4, 4]);
    const b = choose(end(a), 'B01');
    assert.deepEqual(ids(view(b).hand), ['B01', 'B02', 'C03', 'C16', 'B03']);
    assert.deepEqual([get(b, 'B01').carried, b.energy, view(b).next.draw, view(b).next.energy], [true, 4, 2, 3]);
    const skip = choose(end(a));
    assert.deepEqual([skip.hand.length, skip.energy], [4, 4]);
  }
});

test('贴地续写合成单次格挡，只吃一次敏捷，翼结固定4另计', () => {
  const plain = play(fresh(['C16'], { knot: '翼' }), 'C16');
  assert.deepEqual(plain.events.filter(e => e.type === 'block').map(e => e.amount), [7, 4]);
  const a = play(fresh(['C16+', 'C16', 'U10'], { knot: '翼', dexterity: 2 }), 'C16');
  assert.deepEqual(a.events.filter(e => e.type === 'block').map(e => e.amount), [12, 4]);
  assert.deepEqual([view(a).blockGains, get(a, 'U10').cost], [2, 1]);
  const b = play(a, 'C16');
  assert.deepEqual([b.block, view(b).blockGains, get(b, 'U10').cost], [22, 3, 0]);
});

test('振翼、伏山、越冬只落最后一笔，袖中风的跨轮少抽独立扣除', () => {
  const a = sequence(fresh(['C15+', 'C19+', 'U16+', 'U22+', 'B02', ...Array(18).fill('B01')],
    { energy: 4 }), 'C15', ['B02']);
  assert.deepEqual([a.hand.length, view(a).next.draw, end(a).hand.length], [6, 6, 6]);
  const b = play(a, 'C19');
  assert.deepEqual([b.block, view(b).next.draw, end(b).hand.length], [18, 7, 7]);
  const c = play(b, 'U16');
  assert.deepEqual([c.block, view(c).next.draw, view(c).next.block], [29, 5, 11]);
  assert.deepEqual([end(c).hand.length, end(c).block], [5, 11]);
  const d = play(c, 'U22');
  assert.deepEqual([d.hand.length, view(d).next.draw, view(d).next.block], [7, 4, 0]);
  assert.deepEqual([end(d).hand.length, end(d).block], [4, 0]);
});

test('细嚼慢咽可以空手起打，先抽后烧且新抽到的实例可选', () => {
  const blank = play(fresh(['U23']), 'U23');
  assert.deepEqual([blank.pending, blank.energy, blank.exhaust.length], [null, 2, 0]);
  assert.deepEqual(ids(view(blank).discard), ['U23']);
  const a = play(fresh(['U23+', 'B01', 'C16', 'U11', 'WOUND', 'B04'], { draw: 1 }), 'U23');
  const p = view(a).pending;
  assert.deepEqual([p.min, p.max, ids(p.options)], [1, 1, ['B01', 'C16', 'U11', 'WOUND']]);
  assert.throws(() => choose(a), /选择/);
  assert.throws(() => select(a, 6), /候选/);
  assert.equal(a.events.filter(e => e.type === 'draw').length, 4);
  const b = choose(copy(a), 'WOUND');
  assert.deepEqual(ids(view(b).hand), ['B01', 'C16', 'U11']);
  assert.deepEqual(ids(view(b).exhaust), ['WOUND']);
  assert.deepEqual(ids(view(b).draw), ['B04']);
  assert.equal(b.events.filter(e => e.type === 'draw').length, 0);
  const c = play(fresh(['U23', 'B02', 'B01'], { draw: 2, noDraw: true }), 'U23');
  assert.deepEqual(ids(view(c).pending.options), ['B02']);
  assert.deepEqual(ids(view(choose(c, 'B02')).exhaust), ['B02']);
});

test('破晓只看首次攻击，摘星升级看四张并保留其余牌顺序', () => {
  const a = sequence(fresh(['C16', 'U04+', 'U04', 'B02', 'B03', 'C10'], { draw: 3, energy: 4 }), 'C16', 'U04');
  assert.deepEqual([a.stats.damage, ids(view(a).hand)], [23, ['U04', 'B02', 'B03']]);
  const b = play(a, 'U04');
  assert.deepEqual([b.stats.damage, ids(view(b).draw)], [41, ['C10']]);
  const c = play(fresh(['U09+', 'B01', 'B02', 'B03', 'U11', 'C03'], { draw: 1 }), 'U09');
  assert.deepEqual(ids(view(c).pending.peek), ['B01', 'B02', 'B03', 'U11']);
  const d = choose(c, 'U11');
  assert.deepEqual(ids(view(d).draw), ['B01', 'B02', 'B03', 'C03']);
  assert.deepEqual(ids(view(d).hand), ['U11']);
});

test('升级霜镜可当场转意，转意标志也供万籁俱寂使用，次轮清空', () => {
  const deck = ['U17+', 'R01+', 'B01', 'B02', 'C10', 'C16'];
  const a = play(fresh(deck, { knot: '爪', draw: 2 }), 'U17');
  assert.deepEqual([a.block, a.response, ids(view(a).hand)], [9, '转意', deck.slice(1)]);
  const b = play(a, 'R01');
  assert.deepEqual([hits(b), b.block, view(b).opened], [[18, 18], 21, 1]);
  assert.equal(end(b).response, null);
  const c = play(fresh(deck, { draw: 2 }), 'U17');
  assert.deepEqual(ids(view(c).hand), ['R01+', 'B01']);
  const d = play(c, 'R01');
  assert.deepEqual([hits(d), d.block], [[18], 9]);
});

test('群体施弱按存活目标计挡，薄冰每轮仅一次，雪盲只永久削弱带虚弱者', () => {
  const enemies = [{ artifact: 1 }, { artifact: 2 }, { artifact: 0 }];
  const a = play(fresh(['U19+', 'R07+', 'U27+'], { enemies, powers: ['R21+'], energy: 4 }), 'U19');
  assert.deepEqual([a.block, a.dexterity], [7, 2]);
  assert.deepEqual(a.enemies.map(e => [e.weak, e.artifact]), [[0, 0], [0, 1], [2, 0]]);
  const b = play(a, 'R07');
  assert.deepEqual(hpLoss(b), [18, 18, 18]);
  assert.deepEqual(b.enemies.map(e => e.strength), [0, 0, -3]);
  const c = play(b, 'U27', 2);
  assert.deepEqual([c.block, c.enemies[2].temporary, c.energy], [18, -10, 0]);
  assert.equal(view(end(c)).enemies[2].strength, -3);
  const d = sequence(fresh(['U06+', 'R15+'], { powers: ['R21'], enemies: 3 }), 'U06', 'R15');
  assert.deepEqual(hpLoss(d), [15, 15, 15]);
  assert.deepEqual(d.enemies.map(e => [e.weak, e.vulnerable]), [[4, 2], [4, 2], [4, 2]]);
  assert.equal(d.dexterity, 2);
});

test('化雪按每张每目标一次施加，人工制品挡整张，白虹贯日先挂层再数段', () => {
  const a = play(fresh(['U25+', 'R02+'], { artifact: 1 }), 'U25');
  assert.equal(view(a).melt, 2);
  const blocked = play(a, 'R02');
  assert.deepEqual([hits(blocked), debuffs(blocked), view(blocked).melt], [[6, 6, 6], [], 0]);
  const b = sequence(fresh(['U25', 'U25+', 'R02+'], { energy: 4, artifact: 1 }), 'U25', 'U25', 'R02');
  assert.deepEqual(debuffs(b), [[0, '易伤', 2]]);
  assert.deepEqual(hits(b), [9, 9, 9, 9, 9]);
  const c = sequence(fresh(['U25+', 'U02+', 'T01', 'C03'], {
    enemies: [{}, { artifact: 1 }, {}]
  }), 'T01', 'U25', 'U02');
  assert.deepEqual(debuffs(c), [[0, '易伤', 2], [2, '易伤', 2]]);
  assert.deepEqual(hpLoss(c), [26, 18, 26]);
  assert.deepEqual(debuffs(play(c, 'C03', 1)), []);
  for (const [vulnerable, count] of [[0, 3], [1, 4], [2, 5], [3, 6], [4, 7], [9, 7]]) {
    const hit = play(fresh(['R02'], { enemies: [{ vulnerable }], strength: 1 }), 'R02');
    assert.deepEqual(hits(hit), Array(count).fill(vulnerable ? 9 : 6));
  }
});

test('指路每张算一次易伤，伙伴未出手时不提前耗制品，过轮消失', () => {
  const a = play(fresh(['M03+'], { artifact: 1 }), 'M03');
  assert.deepEqual([a.enemies[0].mark, a.enemies[0].artifact, a.stats.damage], [2, 1, 11]);
  const b = ally(a);
  assert.deepEqual([debuffs(b), b.enemies[0].mark, b.enemies[0].artifact, hits(b)], [[], 0, 0, [6]]);
  const c = sequence(fresh(['M03', 'M03+'], { artifact: 1 }), 'M03', 'M03');
  assert.equal(c.enemies[0].mark, 3);
  const d = ally(c);
  assert.deepEqual([debuffs(d), hits(d)], [[[0, '易伤', 2]], [9]]);
  const e = ally(end(c));
  assert.deepEqual([debuffs(e), hits(e), e.enemies[0].artifact], [[], [6], 1]);
});

test('倾盆计入当前所解之结，跨回合累计，重放不会多解一次', () => {
  const a = play(fresh(['R03+'], { knot: '爪', enemies: 2 }), 'R03');
  assert.deepEqual([view(a).opened, hpLoss(a)], [1, [28, 24]]);
  const b = sequence(fresh(['B02', 'R03+'], {
    knot: '翼', draw: 1, enemies: 2
  }), 'B02', 'end', 'R03');
  assert.deepEqual([view(b).opened, b.response, hpLoss(b)], [2, '转意', [30, 30]]);
  const c = sequence(fresh(['C11', 'R03+'], { powers: ['R23'] }), 'C11', ['R03'], 'end', 'R03');
  assert.deepEqual([view(c).opened, c.stats.plays, c.stats.damage, c.energy], [1, 2, 48, 0]);
  const d = play(fresh(['R03+'], { relics: [], enemies: 2 }), 'R03');
  assert.deepEqual([view(d).opened, hpLoss(d)], [0, [18, 18]]);
  // 逐轮实际解结到四、五、六、八次，额外伤害在第五次封顶。
  for (const [count, normal, upgraded] of [[4, 9, 14], [5, 10, 16], [6, 10, 16], [8, 10, 16]]) {
    for (const [card, amount] of [['R03', normal], ['R03+', upgraded]]) {
      let s = fresh([...Array(count - 1).fill('B02'), card], {
        draw: 1, knot: '翼', enemies: [{ intents: [{ damage: 0 }] }]
      });
      for (let i = 1; i < count; ++i) s = sequence(s, 'B02', 'end');
      const last = play(s, 'R03');
      assert.equal(last.response, '转意');
      assert.deepEqual(hits(last), [amount, amount, amount]);
    }
  }
});

test('溃堤从第三次获挡起追加半盾，先向下取整再计力量', () => {
  const two = sequence(fresh(['C16', 'C16', 'R04+'], {
    block: 4, strength: 1, enemies: 2
  }), 'C16', 'C16', 'R04');
  const three = sequence(fresh(['C16', 'C16', 'C16', 'R04+'], {
    strength: 1, enemies: 2
  }), 'C16', 'C16', 'C16', 'R04');
  assert.deepEqual([two.block, view(two).blockGains, hits(two)], [12, 2, [14, 14, 13, 13]]);
  assert.deepEqual([three.block, view(three).blockGains, hits(three)], [12, 3, [14, 14, 13, 13, 7, 7]]);
  const odd = sequence(fresh(['C16', 'C16', 'C16', 'R04'], {
    block: 3, strength: 1
  }), 'C16', 'C16', 'C16', 'R04');
  assert.deepEqual([odd.block, hits(odd)], [15, [10, 16, 8]]);
  assert.equal(view(end(three)).blockGains, 0);
});

test('剥茧按实际消耗追加，旧誓按消耗堆每两张加一段，最多额外四段', () => {
  const a = play(fresh(['R06+', 'B01', 'B02', 'B03', 'R08+']), 'R06');
  const b = choose(a, 'B01', 'B02', 'B03');
  assert.deepEqual([b.stats.damage, b.stats.exhausts, hits(b)], [36, 3, [8, 8, 8]]);
  assert.deepEqual(hits(play(b, 'R08')), [8, 8]);
  assert.deepEqual([choose(a).stats.damage, choose(a).stats.exhausts], [12, 0]);
  const counts = [[0, 1], [1, 1], [2, 2], [3, 2], [4, 3], [7, 4], [8, 5], [9, 5], [10, 5], [20, 5]];
  for (const [n, count] of counts) {
    for (const [id, amount] of [['R08', 8], ['R08+', 10]]) {
      const c = play(fresh([id], { strength: 2, exhaust: Array(n).fill('B01') }), 'R08');
      assert.deepEqual(hits(c), Array(count).fill(amount));
      assert.equal(c.stats.exhausts, 0);
    }
  }
});

test('登云梯的两次能量分开发放，晕眩进抽牌堆，龙眠快照与避风港分别兑现', () => {
  const a = play(fresh(['R10+'], { energy: 0 }), 'R10');
  assert.deepEqual([a.energy, view(a).next.energy, ids(view(a).draw)], [3, 1, ['DAZED']]);
  const b = end(a);
  assert.deepEqual([b.energy, ids(view(b).hand), view(b).next.energy], [1, ['DAZED'], 0]);
  const c = sequence(fresh(['R11+', 'R17+'], { exhaust: ['B01', 'B02', 'B03'] }), 'R11', 'R17');
  assert.deepEqual([c.block, view(c).next.block, c.stats.exhausts], [32, 19, 2]);
  assert.equal(end(c).block, 41); // 19 + (10 + 3×1)，承伤10后余22，再加快照19。
  const d = sequence(fresh(['R11+', 'R17+']), 'R17', 'R11');
  assert.deepEqual([d.block, view(d).next.block, end(d).block], [29, 29, 48]);
});

test('故纸堆逐个减费，X与原本0费不再减，保留过轮后折扣消失', () => {
  const a = play(fresh(['R12+', 'C11'], { discard: ['B01', 'R04', 'R03', 'C16'] }), 'R12');
  assert.deepEqual([a.pending.min, a.pending.max], [0, 3]);
  assert.throws(() => choose(a, 'B01', 'R04', 'R03', 'C16'), /选择/);
  const b = choose(a, 'R04', 'B01', 'R03');
  assert.deepEqual(['R04', 'B01', 'R03'].map(id => get(b, id).cost), [1, 0, 'X']);
  assert.equal(get(choose(a, 'C16'), 'C16').cost, 0);
  const c = sequence(b, 'C11', ['R04'], 'end');
  assert.deepEqual([get(c, 'R04').carried, get(c, 'R04').cost], [true, 2]);
  const d = play(fresh(['R12', ...Array(9).fill('B02')], {
    draw: 10, discard: ['B01', 'B03']
  }), 'R12');
  assert.equal(d.pending.max, 1);
  assert.equal(choose(d).hand.length, 9);
});

test('倒悬升级可查看六张，逆序点选仍按牌堆执行，空选和无候选均安全', () => {
  const a = play(fresh(['R14+', 'C16', 'U31', 'R03', 'DAZED', 'C05+', 'U10', 'B01'], {
    draw: 1, enemies: 2, energy: 0
  }), 'R14');
  const p = view(a).pending;
  assert.deepEqual(ids(p.peek), ['C16', 'U31', 'R03', 'DAZED', 'C05+', 'U10']);
  assert.deepEqual(ids(p.options), ['C16', 'C05+', 'U10']);
  assert.throws(() => choose(a, 'C16', 'C05', 'U10'), /选择/);
  assert.throws(() => select(a, 2, 2), /重复/);
  const b = choose(a, 'C05', 'C16');
  assert.deepEqual([b.block, b.stats.skills, b.pending.kind], [4, 2, 'target']);
  const c = select(copy(b), 1);
  assert.deepEqual([hpLoss(c), c.stats.plays, c.energy, view(c).finish], [[0, 18], 3, 0, '翼']);
  assert.deepEqual(ids(view(c).draw), ['U31', 'R03', 'DAZED', 'U10', 'B01']);
  assert.deepEqual(c, select(b, 1));
  const skipped = choose(a);
  assert.deepEqual([skipped.draw.length, skipped.stats.plays, skipped.exhaust.length], [7, 1, 1]);
  const empty = play(fresh(['R14', 'R03', 'U31', 'WOUND', 'A02', 'B01'], { draw: 1 }), 'R14');
  assert.deepEqual([empty.pending, empty.draw.length, empty.stats.plays], [null, 5, 1]);
  verify(c);
});

test('倒悬的首选抽走次选或耗尽出牌上限时，次选不再启动', () => {
  const a = sequence(fresh(['R14', 'C06', 'U10', 'B01'], { draw: 1 }), 'R14', ['U10', 'C06'], [0]);
  assert.deepEqual([ids(view(a).hand), ids(view(a).draw), a.stats.plays], [['U10'], ['B01'], 2]);
  assert.deepEqual([a.stats.damage, a.pending, view(a).finish], [8, null, '翼']);
  const b = sequence(fresh(['R14', 'C16', 'B01'], { maxPlays: 2, draw: 1 }), 'R14', ['C16', 'B01']);
  assert.deepEqual([b.stats.plays, b.block, ids(view(b).draw)], [2, 4, ['B01']]);
  const c = sequence(fresh(['R14', 'U04', 'B01', 'B02'], { draw: 2 }), 'R14', ['B01'], [0], 'U04');
  assert.deepEqual([c.stats.attacks, c.hand.length, ids(view(c).draw)], [2, 0, ['B02']]);
  verify(a);
  verify(b);
});

test('重读转意后只可保留攻击，跳过虚无和已有保留，未转意不弹窗', () => {
  const deck = ['C16', 'B01', 'B02', 'U07+', 'U11', 'C05'];
  const a = play(fresh(deck, { draw: 6, knot: '爪', powers: ['R23'] }), 'C16');
  const p = end(a);
  assert.match(p.pending.title, /重读/);
  assert.deepEqual([p.pending.min, p.pending.max, ids(view(p).pending.options)], [0, 1, ['B01', 'C05']]);
  const b = choose(p, 'C05');
  assert.deepEqual([get(b, 'U07').growth, get(b, 'C05').carried], [7, true]);
  assert.deepEqual(ids(view(b).exhaust), ['U11']);
  const c = play(b, 'C05');
  assert.deepEqual([c.stats.attacks, c.stats.damage, c.response], [2, 16, '转意']);
  const d = play(c, 'U07');
  assert.deepEqual([d.stats.attacks, d.stats.damage], [3, 34]);
  assert.equal(get(choose(p), 'C05').carried, false);
  const e = sequence(fresh(deck, { draw: 6, knot: '翼', powers: ['R23'] }), 'C16', 'end');
  assert.deepEqual([e.pending, get(e, 'B01').carried], [null, false]);
});

test('长夜将尽不即时给力，已有收笔才给基础力量，层数按实际升级组合', () => {
  const a = play(fresh(['R20+'], { knot: '爪' }), 'R20');
  assert.deepEqual([a.strength, end(a).strength], [0, 0]);
  const b = sequence(fresh(['B01', 'R20+'], { relics: [] }), 'B01', 'R20');
  assert.deepEqual([b.strength, end(b).strength], [0, 1]);
  const powers = ['R20', 'R20+'];
  const c = play(fresh(['B01'], { knot: '爪', powers }), 'B01');
  assert.deepEqual([c.block, c.strength, end(c).strength], [0, 0, 5]);
  const d = play(fresh(['B01'], { knot: '翼', powers }), 'B01');
  assert.deepEqual([d.block, d.strength, end(d).strength], [15, 0, 2]);
});

test('白龙形态不追认旧结，倾盆仍计入变身前和本次的解结', () => {
  const before = fresh(['B01','R26','R03','B02'], { draw: 2, energy: 4, enemies: 2, knot: '爪' });
  const after = sequence(before, 'B01', 'R26');
  assert.deepEqual(dragonForecast(before), {hit:0,block:0});
  assert.deepEqual(dragonForecast(after), {hit:3,block:2});
  assert.deepEqual([after.opened, hpLoss(after)], [1, [10,0]]);
  const final = sequence(after, 'end', 'R03');
  // 两次解结，每段 7 打四次，爪结尾击只打最低血，白龙只认第二轮。
  assert.deepEqual([final.opened, final.continues, hpLoss(final)], [2,2,[45,31]]);
  assert.deepEqual(dragonForecast(final), {hit:6,block:4});
  assert.deepEqual(dragonForecast(after), {hit:3,block:2}, '读取预告不改动旧状态');
});

test('白龙形态分层入场，转意合并为一笔。移除后同一张重上从头起算', () => {
  const initial = fresh(['C16','R26+','R26','B01','B02','B03'], {
    draw: 3, energy: 6, enemies: 2, knot: '翼', relics: [], powers: ['R26']
  });
  const a = sequence(initial, 'C16', 'R26', 'R26');
  // 普通层第 2 次，升级与另一普通层均为第 1 次。
  assert.deepEqual(dragonForecast(a), {hit:13,block:9});
  const b = sequence(copy(a), 'end', 'B01');
  assert.deepEqual([hpLoss(b), b.block, view(b).blockGains], [[9,3],9,1]);
  assert.deepEqual(dragonForecast(b), {hit:23,block:16});
  // 训练菜单没有拆除能力的按钮。把第一张实例移回手牌，再通过正常出牌重新入场。
  const c = copy(b);
  const uid = c.powers.shift();
  c.hand.push(uid);
  verify(c);
  assert.deepEqual(dragonForecast(c), {hit:14,block:10});
  const d = step(c, {type:'play', uid});
  assert.deepEqual(dragonForecast(d), {hit:17,block:12});
  assert.deepEqual([d.opened, d.continues, d.pivots, d.block], [2,1,1,9]);
  verify(d);
});

test('形态的群伤不吃力量与易伤，转意格挡不吃敏捷，只有牌面格挡吃敏捷', () => {
  const opts = {strength: 8, dexterity: 6, powers: ['R26','R26+'], relics: [],
    enemies: [{hp:100, block:2, vulnerable:4},{hp:100, vulnerable:3}]};
  const a = play(fresh(['B02'], {...opts, knot:'翼'}), 'B02');
  assert.deepEqual([hpLoss(a), a.block, view(a).blockGains], [[5,7],15,2]);
  const b = play(fresh(['B02'], {...opts, knot:'爪'}), 'B02');
  assert.deepEqual([hpLoss(b), b.block, view(b).blockGains], [[0,0],16,2]);
  assert.deepEqual(dragonForecast(a), {hit:14,block:10});
  assert.deepEqual(dragonForecast(b), dragonForecast(a));
});

test('形态空过留爪不涨，重读重放也不重复增长', () => {
  const a = sequence(fresh(['B01'], {powers:['R26+','R23'], relics:['L09'], knot:'翼'}),
    'end', ['B01']);
  assert.deepEqual([a.opened, a.knot, get(a,'B01').carried], [0,'爪',true]);
  assert.deepEqual(dragonForecast(a), {hit:4,block:3});
  const b = play(a,'B01');
  assert.deepEqual(b.events.filter(e=>e.type==='play').map(e=>e.mode), ['manual','replay']);
  assert.deepEqual([b.stats.damage, b.opened, b.continues, b.pivots], [20,1,1,0]);
  const c = sequence(b, 'end', 'end', 'end');
  assert.deepEqual([c.opened, c.knot, dragonForecast(c)], [1,'爪',{hit:8,block:6}]);
});

test('倒悬的两张自动牌不添解结，选牌与选目标之间存取进度只结算一次', () => {
  const a = play(fresh(['R14','B01','B02'], {
    draw: 1, powers: ['R26'], knot: '翼', relics: []
  }), 'R14');
  assert.equal(a.pending.kind, 'cards');
  const b = choose(copy(a), 'B02', 'B01');
  assert.equal(b.pending.kind, 'target');
  const c = choose(copy(b), 0);
  for (const s of [a,b,c]) {
    assert.deepEqual([s.opened,s.continues,dragonForecast(s)], [1,1,{hit:6,block:4}]);
  }
  assert.deepEqual([c.stats.plays, c.stats.damage, c.block, view(c).blockGains], [3,9,9,2]);
  const events = [a,b,c].flatMap(s=>s.events);
  assert.deepEqual(events.filter(e=>e.type==='play').map(e=>e.mode), ['manual','auto','auto']);
  assert.deepEqual(events.filter(e=>e.source==='白龙形态').map(e=>e.amount), [3]);
});

test('白龙过隙的四档伤害逐轮重置，旧伤成甲只认前三次，逆鳞只认首次', () => {
  const powers = ['U29', 'R25+', 'U28+'];
  let s = fresh(Array(10).fill('T01'), { powers });
  const ladder = [];
  for (let i = 0; i < 5; ++i) {
    s = play(s, 'T01');
    ladder.push(hits(s));
  }
  assert.deepEqual(ladder, [[7, 4], [6], [8], [10], []]);
  assert.deepEqual([s.block, s.stats.exhausts, s.stats.damage], [27, 5, 35]);
  const b = play(end(s), 'T01');
  assert.deepEqual([hits(b), b.block, b.stats.exhausts], [[7, 4], 11, 1]); // 本轮翼结另给4
});

// 在真实 create/step/view 上遍历初始牌和 D1 的第一轮，和 Python 的独立首手模型比对。
// 仅这两组牌不抽牌且没有依赖具体实例的效果，因此可合并同名的牌序。
function handsOfFive(pool) {
  const weights = new Map();
  function collect(index, picked) {
    if (picked.length === 5) {
      const signature = picked.slice().sort().join(',');
      weights.set(signature, (weights.get(signature) || 0) + 1);
      return;
    }
    for (let i = index; i <= pool.length - 5 + picked.length; ++i) collect(i + 1, [...picked, pool[i]]);
  }
  collect(0, []);
  return weights;
}

const openingCache = new Map();
function outcomes(key, swarm = false) {
  const cacheKey = key + '/' + swarm;
  if (openingCache.has(cacheKey)) return openingCache.get(cacheKey);
  const paths = [], visited = new Set();
  const s = fresh(key.split(','), swarm ? { enemies: 3, enemyHp: 6 } : {});
  function explore(s) {
    const v = view(s);
    const signature = [ids(v.hand).sort().join(','), v.energy, v.block, v.stats.damage, v.finish].join('/');
    if (visited.has(signature)) return;
    visited.add(signature);
    paths.push({ attack: v.stats.damage, guard: v.block, knot: v.finish, won: v.status === 'won' });
    const pos = v.enemies.find(e => e.hp > 0)?.id;
    const used = new Set();
    for (const c of v.hand) {
      if (!c.playable || used.has(c.id)) continue;
      used.add(c.id);
      const next = step(s, { type: 'play', uid: c.uid, target: pos });
      assert.ok(!next.pending);
      explore(next);
      if (swarm && paths.at(-1).won) return;
    }
  }
  explore(s);
  openingCache.set(cacheKey, paths);
  return paths;
}

test('初始十张的全部 252 手牌在五档压力下，与独立首手模型一致', () => {
  const hands = handsOfFive(cards.flatMap(c => Array(c.count || 0).fill(c.id)));
  for (const row of opening.pressure) {
    let total = 0, full = 0, both = 0, optimal = 0;
    for (const [key, n] of hands) {
      total += n;
      const valid = outcomes(key).filter(p => p.guard >= row.intent);
      if (!valid.length) continue;
      full += n;
      const best = Math.max(...valid.map(p => p.attack));
      if (new Set(valid.map(p => p.knot)).size === 2) both += n;
      if (new Set(valid.filter(p => p.attack === best).map(p => p.knot)).size === 2) optimal += n;
    }
    assert.deepEqual([total, full, both, optimal], [row.hands, row.full, row.both, row.optimal]);
  }
});

test('D1 四种拿牌各自的所有起手，群攻、点杀、攻防和全挡四列独立复核', () => {
  for (const row of opening.rewards) {
    const pool = decks.find(d => d.id === 'D1').cards.slice();
    if (row.add !== 'skip') pool.push(row.add);
    let total = 0, swarm = 0, kill = 0, cover = 0, guard = 0;
    for (const [key, n] of handsOfFive(pool)) {
      total += n;
      const paths = outcomes(key);
      if (outcomes(key, true).some(p => p.won)) swarm += n;
      if (paths.some(p => p.attack >= 19)) kill += n;
      if (paths.some(p => p.attack >= 10 && p.guard >= 10)) cover += n;
      if (paths.some(p => p.guard >= 12)) guard += n;
    }
    assert.deepEqual([total, swarm, kill, cover, guard], [row.hands, row.swarm, row.kill, row.cover, row.guard]);
  }
});

function randomizer(seed) {
  // 选牌脚本和训练场洗牌使用独立序列，保证出现故障的种子可以直接重放。
  let v = seed | 0;
  return n => {
    v ^= v << 13;
    v ^= v >>> 17;
    v ^= v << 5;
    return (v >>> 0) % n;
  };
}

function randomCommand(v, pick) {
  if (v.pending) {
    const p = v.pending, pool = p.options.map(o => o.uid);
    const count = p.min + pick(p.max - p.min + 1);
    const uids = [];
    for (let i = 0; i < count; ++i) uids.push(pool.splice(pick(pool.length), 1)[0]);
    ++choices;
    return { type: 'choose', uids };
  }
  const potions = v.potions.filter(p => p.playable);
  if (potions.length && pick(9) === 0) return { type: 'potion', index: potions[pick(potions.length)].index };
  const alive = v.enemies.filter(e => e.hp > 0);
  if (v.ally && v.ally.playable && pick(6) === 0) return { type: 'ally', target: alive[pick(alive.length)].id };
  const playable = v.hand.filter(c => c.playable);
  if (!playable.length || v.stats.plays > 18 || (v.stats.plays && !pick(10))) return { type: 'end' };
  const card = playable[pick(playable.length)];
  const cmd = { type: 'play', uid: card.uid };
  if (card.target === 'enemy' && pick(3)) cmd.target = alive[pick(alive.length)].id;
  return cmd;
}

function exercise(seed) {
  const pick = randomizer(seed * 13579);
  const rolls = n => Array.from({ length: n }, () => cards[pick(cards.length)].id + (pick(3) ? '' : '+'));
  const deck = seed <= 7 ? decks[seed - 1] : rolls(12 + pick(17));
  const powers = cards.filter(card => card.type === '能力' && pick(10) === 1).map(card => card.id + (pick(2) ? '+' : ''));
  const relics = items.filter(x => x.kind === '遗物' && pick(2)).map(x => x.id);
  const s0 = create(cards, {
    deck, powers, relics, seed, ally: true, enemies: 1 + pick(3), enemyHp: 120 + pick(200),
    maxHp: 120, energy: 3 + pick(3), artifact: pick(3), noDraw: !pick(11), maxPlays: pick(4) ? 0 : 6,
    discard: rolls(2), exhaust: rolls(pick(4))
  });
  let state = s0;
  let iteration = 0;
  let cmd;
  try {
    while (state.status === 'playing' && (state.turn <= 12 || state.pending)) {
      assert.ok(++iteration < 700, '单局超过步数预期。');
      const v = view(state);
      cmd = randomCommand(v, pick);
      const before = JSON.stringify(state);
      const t = step(state, cmd);
      assert.equal(JSON.stringify(state), before, 'step 改写旧状态。');
      if (iteration % 11 === 0 || state.pending && iteration % 3 === 0) {
        assert.deepEqual(step(JSON.parse(before), copy(cmd)), t, '序列化或撤销后无法复现。');
      }
      for (const e of t.events) if (e.type === 'play') seen.add(e.id);
      verify(t);
      state = t;
      ++stressSteps;
    }
  } catch (err) {
    console.error({ seed, iteration, cmd, recent: state.log.slice(-10) });
    throw err;
  }
}

const rounds = Number(process.env.LIU_STRESS || 96);
test('随机混搭、重复指令和区域守恒', () => {
  assert.ok(Number.isInteger(rounds) && rounds > 0);
  for (let seed = 1; seed <= rounds; ++seed) exercise(seed);
});

console.log('训练规则通过 ' + groups + ' 组测试，含 ' + forms + ' 种卡牌形态和 ' + traces.length + ' 条设计局面。');
const native = cards.filter(c => seen.has(c.id)).length;
console.log('随机训练 ' + rounds + ' 局，' + stressSteps + ' 步，' + choices + ' 次选择。打出留白牌 ' + native + ' 种，外色示例牌 ' + (seen.size - native) + ' 种。');
