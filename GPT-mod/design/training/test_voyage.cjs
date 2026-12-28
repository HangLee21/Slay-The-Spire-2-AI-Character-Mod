'use strict';

// node test_voyage.cjs
// 逐次执行固定操作，所有胜负、药水和回合数都取自真实的木偶训练内核。
const assert = require('node:assert/strict');
const cards = require('../data/cards.json');
const decks = require('../data/decks.json');
require('./engine.js');
require('./voyage.js');
const engine = globalThis.LiuEngine;
const trip = globalThis.LiuVoyage;
const copy = x => JSON.parse(JSON.stringify(x));
const key = c => c.id + (c.plus ? '+' : '') + (c.echo ? '*' : '');
const counts = { groups: 0, routes: 0, fights: 0, actions: 0, rejections: 0 };
const phases = new Set(), saves = new Map();
const startDeck = decks.find(d => d.id === 'D1').cards;
const health = { swarm: [6, 6, 6], kill: [19], guard: [38] };
const pass = ['first', 'second', 'market', 'third'];

function check(title, fn) {
  try {
    fn();
    ++counts.groups;
  } catch (e) {
    console.error('试航检查失败 · ' + title);
    throw e;
  }
}

// 战后和选牌前都可能撤销。每次过节点都验证旧状态和从 JSON 恢复的同一步。
function advance(t, cmd, next) {
  const old = copy(t);
  const out = trip.step(t, cmd);
  assert.deepEqual(t, old, '污染了试航历史记录');
  assert.deepEqual(trip.step(copy(old), copy(cmd)), out);
  assert.equal(out.phase, next);
  assert.ok(out.hp > 0 && out.hp <= out.maxHp);
  assert.ok(!(out.relics.includes('L01') && out.relics.includes('L02')));
  assert.equal(out.relics.includes('L10'), out.ticket === 'front');
  phases.add(t.phase);
  phases.add(next);
  return out;
}

function reject(t, cmd) {
  const old = copy(t);
  assert.throws(() => trip.step(t, cmd));
  assert.deepEqual(t, old);
  ++counts.rejections;
}

function depart(seed, route, gift, first) {
  const t = trip.create(decks, seed, gift);
  assert.deepEqual(t.deck, startDeck);
  const firstPick = advance(t, { type: 'path', id: route }, 'first');
  const battle = advance(firstPick, { type: 'get', id: first }, 'fight');
  assert.equal(battle.reward, first);
  assert.deepEqual(battle.deck, first === 'skip' ? startDeck : [...startDeck, first]);
  return battle;
}

function open(t) {
  const cfg = trip.prepare(t);
  assert.equal(cfg.seed, t.seed + t.part * 3037);
  assert.equal(cfg.art, ['gull', 'buoy', 'bell'][t.part]);
  assert.equal(cfg.back, ['quay', 'deck', 'beacon'][t.part]);
  assert.equal(cfg.shuffle, true);
  for (const name of ['deck', 'relics', 'potions']) {
    assert.deepEqual(cfg[name], t[name]);
    assert.notEqual(cfg[name], t[name]);
  }
  const battle = engine.create(cards, cfg);
  const v = engine.view(battle);
  assert.deepEqual([v.hp, v.maxHp, v.energy, v.block, v.turn, v.knot], [t.hp, t.maxHp, 3, 0, 1, null]);
  assert.deepEqual(v.relics, t.relics);
  assert.deepEqual(v.potions.map(p => p.id), t.potions);
  assert.deepEqual(v.enemies.map(e => e.hp), [health[t.route], [23, 24], [94]][t.part]);
  assert.deepEqual(v.enemies.map(e => e.name), cfg.enemies.map(e => e.name));
  assert.deepEqual([...v.hand, ...v.draw].map(key).sort(), t.deck.slice().sort());
  assert.deepEqual([v.discard.length, v.exhaust.length, v.powers.length], [0, 0, 0]);
  assert.deepEqual(engine.view(engine.create(cards, trip.prepare(copy(t)))), v);
  return battle;
}

// 一行是一轮。@1 指定第二个靶，| 结束回合，[a,b] 是选牌，* 是未完之书的复制。
function command(v, word) {
  if (word === '|') return { type: 'end' };
  if (word === 'P01') {
    assert.equal(v.potions[0]?.id, word);
    return { type: 'potion', index: 0 };
  }
  if (word.startsWith('[')) {
    assert.equal(v.pending?.kind, 'cards');
    const choices = v.pending.options.slice();
    const uids = word.slice(1, -1).split(',').filter(Boolean).map(id => {
      const n = choices.findIndex(c => key(c) === id);
      assert.ok(n >= 0, '候选中没有 ' + id);
      return choices.splice(n, 1)[0].uid;
    });
    return { type: 'choose', uids };
  }
  const [id, target = '0'] = word.split('@');
  const card = v.hand.find(c => key(c) === id && c.playable);
  assert.ok(card, '这手无法打出 ' + word + '，牌有 ' + v.hand.map(key));
  if (card.echo) {
    assert.equal(card.cost, 0);
    assert.ok(card.ethereal && card.exhaust);
  }
  return { type: 'play', uid: card.uid, target: Number(target) };
}

function fight(t, tape) {
  let s = open(t), peak = 0;
  const log = [];
  for (const [i, line] of tape.entries()) {
    assert.equal(engine.view(s).turn, i + 1);
    for (const token of line.split(/\s+/)) {
      const before = engine.view(s);
      const cmd = command(before, token);
      const next = engine.step(s, cmd);
      assert.deepEqual(next, engine.step(copy(s), cmd));
      const v = engine.view(next);
      ++counts.actions;
      if (v.turn === 1) peak = Math.max(peak, v.block);
      if (token === 'P01') {
        assert.equal(v.potions.length, 0);
        assert.deepEqual(v.hand.slice(-2).map(key), ['T01+', 'T01+']);
        assert.deepEqual([v.energy, v.knot, v.stats.plays], [before.energy, before.knot, before.stats.plays]);
      }
      if (v.pending) assert.equal(v.status, 'playing');
      log.push({ turn: before.turn, token, after: v });
      s = next;
    }
  }
  const battle = engine.view(s);
  assert.equal(battle.pending, null);
  assert.equal(battle.status, 'won');
  assert.equal(battle.turn, tape.length);
  assert.equal(battle.total.damage, trip.formation(t).reduce((n, e) => n + e.hp, 0));
  // 在这组奖励里，落鳞和书中复制是仅有的临时牌。原牌即使进入能力区或消耗堆也能追踪。
  const pool = [...battle.hand, ...battle.draw, ...battle.discard, ...battle.exhaust]
    .filter(c => !c.echo && c.id !== 'T01').map(key);
  for (const p of battle.powers) pool.push(...Array(p.value).fill(key(p)));
  assert.deepEqual(pool.sort(), t.deck.slice().sort());
  return { battle, peak, log };
}

// 前三条共用种子 8，首轮前四张相同，第五张正好换成所选奖励。
const routes = [
  {
    seed: 8, route: 'swarm', gift: 'tooth', first: 'C02', second: 'U02', branch: 'S01',
    target: 'B04', market: 'L05', third: 'R20', camp: 'rest', offered: 'touch', take: 'take',
    tapes: [
      ['C02'],
      ['P01 B02 C07 C02 T01+ |', 'C20 C08@1 |', 'B03'],
      ['B03 C20 B01 |', 'R20 B01 C07 T01 T01 |', 'C02 C16 C08 B01 |', 'B01 B01 B03']
    ],
    expected: [[1, 55, 0, 18, 1], [3, 55, 0, 47, 7], [4, 60, 8, 94, 15]],
    relics: ['L02', 'L05'], potions: []
  },
  {
    seed: 8, route: 'kill', gift: 'tooth', first: 'C08', second: 'U03', branch: 'S02',
    target: 'B02', market: 'L09', third: 'R01', camp: 'B04', offered: 'tooth', take: 'take',
    tapes: [
      ['B04 C08'],
      ['C07 T01 C08@1 | [B01,C20]', 'C08 B01@1'],
      ['P01 T01+ C08 T01+ U03 | [B01,B04]', 'A01+ C08 |', 'B01 B02 C08 |', 'C08']
    ],
    expected: [[1, 55, 0, 19, 2], [2, 46, 9, 47, 5], [4, 35, 11, 94, 10]],
    relics: ['L01', 'L09'], potions: []
  },
  {
    seed: 8, route: 'guard', gift: 'tome', first: 'C16', second: 'U23', branch: 'S03',
    market: 'L03', third: 'R09', camp: 'C08', offered: 'tome', take: 'take',
    tapes: [
      ['B04 C07 B02 |', 'B01 C20 B01 |', 'C16 B01 C08'],
      ['C16 B01 C07 C20 |', 'B02 C08@1 |', 'B03 B01@1'],
      ['B01 R09 C07 |', 'A02+ B03 |', 'B03* C20 B01 B01 |', 'B01* B03 C16 C08+ |', 'C08+*']
    ],
    expected: [[3, 55, 0, 38, 9], [3, 49, 6, 47, 8], [5, 37, 20, 94, 14]],
    relics: ['L01', 'L03'], potions: ['P01']
  },
  {
    seed: 271, route: 'kill', gift: 'touch', first: 'skip', second: 'skip', branch: 'S03',
    market: 'skip', third: 'skip', camp: 'rest', offered: 'touch', take: 'skip',
    tapes: [
      ['C07 B01 B03'],
      ['B04 B01 B01 C16 |', 'C07 T01 C08@1 |', 'B01 C08@1'],
      ['P01 B01 C07 B01 T01+ T01+ |', 'B02 C08 |', 'B01 C20 C16 B01 |',
        'B03 C08 |', 'B02 C07 C16 B01 T01 |', 'B01']
    ],
    expected: [[1, 55, 0, 19, 3], [3, 42, 13, 47, 9], [6, 57, 11, 94, 19]],
    relics: ['L01'], potions: []
  }
];

// 两套测试共用固定的指令与预期，页面测试自行逐步执行，不读这里的胜负记录。
module.exports = routes;
if (require.main !== module) return;

function run(plan) {
  const { seed, route, gift, first, second, branch, market, third, camp, take, offered } = plan;
  let t = depart(seed, route, gift, first);
  const history = {};
  function finishFight(part) {
    assert.equal(t.part, part);
    const { battle, peak, log } = fight(t, plan.tapes[part]);
    history['fight' + part] = { t, battle, peak, log };
    const prev = t;
    t = advance(t, { type: 'win', battle, peak }, ['second', 'third', 'finish'][part]);
    assert.deepEqual(t.potions, battle.potions.map(p => p.id));
    assert.deepEqual(t.deck, prev.deck, '战斗中的临时牌混入了牌组');
    assert.deepEqual(t.relics, prev.relics);
    assert.equal(t.hp, battle.hp);
    assert.equal(t.result, true);
    const f = t.fights[part];
    assert.equal(f.part, part);
    assert.deepEqual([f.turn, f.hp, f.loss, f.damage, f.plays], plan.expected[part]);
    ++counts.fights;
  }
  if (seed === 8) {
    assert.deepEqual(engine.view(open(t)).hand.map(key), ['B04', 'C07', 'C08', 'B02', first]);
  }
  assert.deepEqual(t.potions, []);
  finishFight(0);
  history.letter = t = advance(t, { type: 'get', id: second }, 'letter');
  t = advance(t, { type: 'answer', id: branch }, branch === 'S03' ? 'letterEnd' : 'letterPick');
  if (branch === 'S03') {
    assert.deepEqual([t.ticket, t.hp, t.maxHp, t.relics], ['front', history.letter.hp, 72, ['L01', 'L10']]);
    reject(t, { type: 'answer', id: 'S03' });
  } else {
    const n = t.deck.indexOf(plan.target);
    assert.ok(trip.targets(t).some(o => o.n === n));
    assert.equal(t.maxHp, 72);
    t = advance(t, { type: 'pick', n }, 'letterEnd');
    if (branch === 'S01') {
      assert.deepEqual(t.target, { n, was: 'B04' });
      assert.deepEqual(t.deck, history.letter.deck.filter((_, i) => i !== n));
      assert.equal(t.maxHp, 68);
      assert.ok(trip.present(t).substitute);
    } else {
      assert.deepEqual(t.target, { n, was: 'B02', now: 'B04' });
      assert.equal(t.deck.filter(id => id === 'B04').length, 2);
      assert.equal(t.maxHp, 72);
    }
  }
  t = advance(t, { type: 'next' }, 'market');
  const old = t;
  t = advance(t, { type: 'get', id: market }, 'fight');
  assert.deepEqual(t.potions, ['P01']);
  assert.deepEqual(t.relics, market === 'skip' ? old.relics : [...old.relics, market]);
  finishFight(1);
  history.third = t;
  history.camp = t = advance(t, { type: 'get', id: third }, 'camp');
  if (branch === 'S03') {
    assert.equal(history.third.ticket, 'front');
    assert.equal(t.ticket, 'back');
    assert.equal(t.ticketHeal, 8);
    assert.equal(t.hp, history.third.hp + 8);
    assert.ok(!t.relics.includes('L10'));
  } else {
    assert.equal(t.hp, history.third.hp);
    assert.equal(t.ticket, 'none');
  }
  if (camp === 'rest') {
    t = advance(t, { type: 'camp', id: 'rest' }, 'ancient');
    const heal = Math.min(18, history.camp.maxHp - history.camp.hp);
    assert.equal(t.hp, history.camp.hp + heal);
    assert.equal(t.record.at(-1).amount, heal);
  } else {
    t = advance(t, { type: 'camp', id: 'forge' }, 'forge');
    const n = t.deck.indexOf(camp);
    t = advance(t, { type: 'pick', n }, 'ancient');
    assert.equal(t.deck[n], camp + '+');
    assert.equal(t.hp, history.camp.hp);
  }
  history.ancient = t;
  const choice = trip.present(t);
  assert.equal(choice.kind, offered);
  t = advance(t, { type: 'gift', id: take }, 'fight');
  reject(t, { type: 'gift', id: 'take' });
  assert.equal(t.record.at(-1).id, take === 'take' ? offered : 'skip');
  assert.deepEqual(t.relics, plan.relics);
  if (offered === 'tooth') {
    assert.equal(choice.card, 'A01+');
    assert.equal(t.deck[choice.index], 'A01+');
    assert.equal(t.deck.filter(id => id === 'B04').length, branch === 'S02' ? 1 : 0);
  }
  if (offered === 'tome') assert.equal(t.deck.at(-1), 'A02+');
  if (offered === 'touch') assert.deepEqual(t.deck, history.ancient.deck);
  finishFight(2);
  assert.deepEqual(t.potions, plan.potions);
  assert.deepEqual(t.record.filter(r => pass.includes(r.phase)).map(r => r.id), [first, second, market, third]);
  assert.equal(t.fights.length, 3);
  reject(t, { type: 'win', battle: history.fight2.battle, peak: history.fight2.peak });
  reject(t, { type: 'camp', id: 'rest' });
  assert.throws(() => trip.prepare(t));
  history.finish = t;
  saves.set(plan.tips ? 'journal' : seed === 8 ? route : 'skip', history);
  ++counts.routes;
  console.log('种子 ' + seed + ' · ' + trip.routes[route].name + ' · ' + [first, second, branch, market, third, take].join(' → '));
  console.log(t.fights.map(f => trip.actNames[f.part] + ' ' + f.turn + '轮 / 余' + f.hp + '血 / 掉' +
    f.loss + ' / ' + f.plays + '张 / 打' + f.damage).join('　'));
}

check('初始状态和入口', () => {
  const t = trip.create(decks);
  assert.deepEqual([t.phase, t.seed, t.hp, t.maxHp, t.gift, t.result], ['port', 8, 55, 72, 'tooth', null]);
  assert.deepEqual(t.deck, startDeck);
  assert.notEqual(t.deck, startDeck);
  assert.throws(() => trip.create([], 0));
  for (const seed of [0, 9999999]) assert.equal(trip.create(decks, seed).seed, seed);
  for (const seed of [-1, 0.5, 10000000, '8', null, NaN, Infinity]) assert.throws(() => trip.create(decks, seed));
  for (const gift of ['tome+touch', 'constructor', 'toString', '']) assert.throws(() => trip.create(decks, 8, gift));
  assert.throws(() => trip.prepare(t));
  reject(t, { type: 'path', id: 'constructor' });
  reject(t, { type: 'get', id: 'C08' });
  const first = advance(t, { type: 'path', id: 'kill' }, 'first');
  reject(first, { type: 'get', id: 'U23' });
  reject(first, { type: 'path', id: 'guard' });
});

const example = require('../data/sail.json');
check('零伤航记可逐手复现', () => {
  assert.equal(example.tapes.length, 3);
  example.tapes.forEach((tape, i) => assert.equal(tape.length, example.tips[i].length));
  run(example);
  assert.equal(saves.get('journal').finish.fights.reduce((p, f) => p + f.loss, 0), 0);
  const tower = saves.get('journal').fight2.log;
  assert.deepEqual(tower.filter(a => a.token === '|').map(a => a.after.strength), [0, 2, 4, 6]);
  assert.deepEqual(tower.filter(a => a.token === '|').map(a => a.after.knot), ['爪', '翼', '翼', '爪']);
  const power = tower.find(a => a.token === 'R20').after;
  assert.deepEqual([power.strength, power.block, power.knot, power.response], [0, 0, '爪', null]);
  const last = tower.filter(a => a.turn === 5);
  assert.deepEqual(last.map(a => a.after.enemies[0].hp), [4, 0]);
});
for (const plan of routes) check(plan.route + ' 全程 ' + plan.seed, () => run(plan));

check('群战、速杀、守票分别看第一轮', () => {
  assert.deepEqual(['swarm', 'kill', 'guard'].map(id => saves.get(id).fight0.peak), [0, 7, 12]);
  const guard = saves.get('guard').fight0.t;
  const late = fight(guard, ['C07 C16 C08 T01 |', 'B02 B02 C20 |', 'B01 B03']);
  const progress = advance(guard, { type: 'win', battle: late.battle, peak: late.peak }, 'second');
  assert.equal(progress.result, false);
  assert.equal(late.peak, 7);
  assert.ok(late.log.some(r => r.turn === 2 && r.after.block >= 12));
  assert.equal(progress.fights[0].loss, 5);
  for (const id of ['kill', 'swarm']) {
    const initial = saves.get(id).fight0.t;
    const tape = id === 'kill' ? ['|', 'B01 C20 B01 |', 'B03'] : ['|', 'B01 B01@1 |', 'B03@2'];
    const delayed = fight(initial, tape);
    const result = advance(initial, { type: 'win', battle: delayed.battle, peak: delayed.peak }, 'second');
    assert.equal(result.result, false);
    assert.ok(delayed.battle.turn > 1);
  }
});

check('贴地只挡一段，续写、借势与长夜将尽各按时机结算', () => {
  const guard = saves.get('guard').fight0;
  const alternate = fight(guard.t, ['B04 C07 B02 |', 'B01 B01 C20 |', 'C16 B01 B03 B01']);
  for (const [path, response, block, gains] of [[guard, '转意', 4, 1], [alternate, '续写', 11, 2]]) {
    const first = path.log.find(a => a.turn === 3).after;
    assert.deepEqual([first.lastCard.id, first.response, first.block, first.blockGains], ['C16', response, block, gains]);
  }
  const kill = saves.get('kill').fight2.log;
  const n = kill.findIndex(a => a.token === 'U03');
  assert.equal(kill[n - 1].after.blockGains, 2);
  assert.equal(kill[n - 1].after.enemies[0].hp - kill[n].after.enemies[0].hp, 5 * 3);
  const swarm = saves.get('swarm').fight2.log;
  const pivot = swarm.find(a => a.turn === 3 && a.token === 'C02').after;
  assert.deepEqual([pivot.response, pivot.strength, pivot.block, pivot.energy], ['转意', 2, 6, 3]);
  assert.deepEqual(swarm.filter(a => a.token === '|').map(a => a.after.strength), [0, 2, 3]);
});

check('不能把未决、落败或别场的胜利记在本场', () => {
  const guard = saves.get('guard').fight0;
  const kill = saves.get('kill').fight0;
  const claim = (which, battle) => reject(which.t, { type: 'win', battle, peak: which.peak });
  claim(guard, kill.battle);
  claim(kill, guard.battle);
  // 同种子、同一只 19 血纸鸥，撤销拿掠雪并改拿贴地后不能沿用原胜利。
  const repick = depart(8, 'kill', 'tooth', 'C16');
  claim({ t: repick, peak: kill.peak }, kill.battle);
  // 两副牌同名同数，只差锻造对象，旧结算也必须失效。
  const tower = saves.get('guard').fight2;
  const swapPlus = { ...tower.t, deck: tower.t.deck.map(id => id === 'C08+' ? 'C08' : id === 'B04' ? 'B04+' : id) };
  claim({ t: swapPlus, peak: tower.peak }, tower.battle);
  let s = open(guard.t);
  claim(guard, engine.view(s));
  for (let i = 0; i < 10 && engine.view(s).status === 'playing'; ++i) s = engine.step(s, { type: 'end' });
  assert.equal(engine.view(s).status, 'lost');
  claim(guard, engine.view(s));
  for (const change of [
    b => b.hp = 0, b => b.hp = guard.t.hp + 1, b => b.maxHp--,
    b => b.enemies[0].hp++, b => b.enemies[0].name = '别处的木偶',
    b => b.enemies[0].maxHp++, b => b.enemies.pop(), b => b.total.damage--,
    b => b.seed++, b => b.relics.push('L02'), b => b.relics[0] = 'L02', b => b.potions.push({ id: 'P01' })
  ]) {
    const b = copy(guard.battle);
    change(b);
    claim(guard, b);
  }
  const second = saves.get('kill').fight1;
  const extra = copy(second.battle);
  extra.potions.push({ id: 'P01' });
  claim(second, extra);
  extra.potions = [{ id: 'P03' }];
  claim(second, extra);
});

check('遗物、药水和自耗牌只在该起效的地方起效', () => {
  const swarm = saves.get('swarm');
  const scale = swarm.fight1.log.find(a => a.token === 'T01+').after;
  assert.equal(scale.block, 14); // 防御 5、落鳞+ 5、小银秤 4
  assert.deepEqual(swarm.fight2.t.potions, []);
  const kill = saves.get('kill');
  for (const [state, wanted] of [[kill.fight1, ['B01', 'C20']], [kill.fight2, ['B01', 'B04']]]) {
    const waiting = state.log.find(a => a.after.pending);
    assert.equal(waiting.after.pending.max, 2);
    const continued = state.log.find(a => a.token.startsWith('[')).after;
    assert.deepEqual(continued.hand.filter(c => c.carried).map(key), wanted);
    assert.equal(state.log.filter(a => a.after.pending).length, 1);
  }
  assert.deepEqual(kill.fight2.t.potions, ['P01']);
  assert.ok(kill.fight2.log.some(r => r.token === 'A01+' && r.after.block === 22));
  const guard = saves.get('guard');
  const tail = guard.fight1.log.find(r => r.token === 'B03').after;
  assert.equal(tail.response, '续写');
  assert.deepEqual(tail.enemies.map(e => e.hp), [0, 1]); // 蜕下的尾尖同时削掉后靶 4 血
  assert.equal(guard.fight1.battle.canRest, true);
  assert.equal(guard.fight1.battle.ticketFlipped, false);
  assert.equal(guard.fight2.battle.canRest, false);
  assert.deepEqual(guard.fight2.log.filter(a => a.token.endsWith('*')).map(a => a.token),
    ['B03*', 'B01*', 'C08+*']);
  assert.deepEqual(saves.get('skip').finish.deck, startDeck);
});

check('删牌先选后扣上限，取消、越界和重复提交不能消耗第二次', () => {
  const letter = saves.get('swarm').letter;
  const answer = { type: 'answer', id: 'S01' };
  for (const t of [{ ...letter, maxHp: 4, hp: 4 }, { ...letter, deck: [] }]) {
    assert.deepEqual(trip.targets(t, 'S01'), []);
    reject(t, answer);
  }
  const before = { ...letter, hp: 72, deck: ['B04', 'B01', 'B04+'] };
  const select = advance(before, answer, 'letterPick');
  assert.deepEqual([select.hp, select.maxHp], [72, 72]);
  assert.equal(trip.targets(select).length, 3);
  for (const n of [-1, 3, '0', 1.5, null]) reject(select, { type: 'pick', n });
  const after = advance(select, { type: 'pick', n: 0 }, 'letterEnd');
  assert.deepEqual([after.hp, after.maxHp, after.deck], [68, 68, ['B01', 'B04+']]);
  assert.deepEqual([trip.present(after).index, trip.present(after).card], [1, 'A01+']);
  reject(after, { type: 'pick', n: 0 });
  assert.deepEqual([before.hp, before.maxHp, before.deck], [72, 72, ['B04', 'B01', 'B04+']]);
});

check('变化只选打击或防御的指定实例，两条路径分别保留升级', () => {
  const letter = saves.get('kill').letter;
  const answer = { type: 'answer', id: 'S02' };
  const deck = ['B03', 'B02+', 'B01+', 'C07', 'B01', 'B04+'];
  const select = advance({ ...letter, deck }, answer, 'letterPick');
  assert.deepEqual(trip.targets(select).map(o => o.n), [1, 2, 4]);
  for (const [n, now] of [[1, 'B04+'], [2, 'B03+'], [4, 'B03']]) {
    const after = advance(select, { type: 'pick', n }, 'letterEnd');
    assert.deepEqual(after.target, { n, was: deck[n], now });
    assert.deepEqual(after.deck, deck.map((id, i) => i === n ? now : id));
    assert.equal(after.maxHp, 72);
  }
  for (const n of [0, 3, 5]) reject(select, { type: 'pick', n });
  reject({ ...letter, deck: ['B03', 'B04'] }, answer);
});

check('船票到营地才翻面，满血、临近上限和正常治疗都不占用营火行动', () => {
  const before = saves.get('guard').third;
  for (const hp of [72, 69, 60, 3]) {
    const t = { ...before, hp };
    const enter = { type: 'get', id: 'skip' };
    const camp = advance(t, enter, 'camp');
    const heal = Math.min(8, 72 - hp);
    assert.deepEqual([camp.hp, camp.ticket, camp.ticketHeal], [hp + heal, 'back', heal]);
    assert.ok(!camp.relics.includes('L10'));
    reject(camp, enter);
    const rest = advance(camp, { type: 'camp', id: 'rest' }, 'ancient');
    assert.equal(rest.hp, Math.min(72, camp.hp + 18));
    const forge = advance(camp, { type: 'camp', id: 'forge' }, 'forge');
    const after = advance(forge, { type: 'pick', n: 0 }, 'ancient');
    assert.deepEqual([after.hp, after.deck[0], after.ticket], [camp.hp, 'B01+', 'back']);
    reject(after, { type: 'camp', id: 'rest' });
  }
});

check('锻造与先古礼物只处理相应的目标，不能叠两次礼物', () => {
  const camp = { ...saves.get('guard').camp, deck: ['B04', 'B04+', 'C07+'], gift: 'tooth' };
  const forge = advance(camp, { type: 'camp', id: 'forge' }, 'forge');
  assert.deepEqual(trip.targets(forge, 'forge'), [{ id: 'B04', n: 0 }]);
  reject(forge, { type: 'pick', n: 1 });
  reject({ ...camp, deck: ['B01+'] }, { type: 'camp', id: 'forge' });
  const ancient = advance(forge, { type: 'pick', n: 0 }, 'ancient');
  for (const [gift, deck, relic] of [
    ['tooth', ['A01+', 'B04+', 'C07+'], 'L01'],
    ['touch', ['B04+', 'B04+', 'C07+'], 'L02'],
    ['tome', ['B04+', 'B04+', 'C07+', 'A02+'], 'L01']
  ]) {
    const t = { ...ancient, gift };
    assert.equal(trip.present(t).kind, gift);
    assert.equal(trip.present(t).substitute, false);
    reject(t, { type: 'gift', id: gift });
    const taken = advance(t, { type: 'gift', id: 'take' }, 'fight');
    assert.deepEqual(taken.deck, deck);
    assert.deepEqual(taken.relics, [relic, 'L03']);
    reject(taken, { type: 'gift', id: 'take' });
    const skipped = advance(t, { type: 'gift', id: 'skip' }, 'fight');
    assert.deepEqual(skipped.deck, t.deck);
    assert.deepEqual(skipped.relics, t.relics);
  }
  const plain = { ...ancient, deck: ['B04', 'B04+'] };
  assert.deepEqual(advance(plain, { type: 'gift', id: 'take' }, 'fight').deck, ['A01', 'B04+']);
  reject({ ...ancient, gift: 'touch', relics: ['L02'] }, { type: 'gift', id: 'take' });
});

check('四个奖励池与全部可达节点', () => {
  const { fight0, fight1, letter, third, camp } = saves.get('guard');
  const second = advance(fight0.t, { type: 'win', battle: fight0.battle, peak: fight0.peak }, 'second');
  reject(second, { type: 'get', id: 'R09' });
  reject(letter, { type: 'answer', id: 'skip' });
  const note = advance(letter, { type: 'answer', id: 'S03' }, 'letterEnd');
  const market = advance(note, { type: 'next' }, 'market');
  reject(market, { type: 'get', id: 'P01' });
  reject(fight1.t, { type: 'get', id: 'L05' });
  reject(third, { type: 'get', id: 'A01' });
  reject(camp, { type: 'camp', id: 'heal' });
  assert.deepEqual([...phases].sort(), ['port', 'first', 'fight', 'second', 'letter', 'letterPick',
    'letterEnd', 'market', 'third', 'camp', 'forge', 'ancient', 'finish'].sort());
});

check('手册附加练习 · 白龙从空结起步，续写和转意共用解结序号', () => {
  const manual = require('node:fs').readFileSync(require('node:path').join(__dirname, '纸船试航.md'), 'utf8');
  const link = manual.match(/留白-战斗演练\.html#(deck=R26[^)]+)/);
  assert.ok(link, '手册中缺少白龙形态的固定牌序');
  const opts = new URLSearchParams(link[1]);
  assert.deepEqual(['fixed', 'seed', 'relics', 'potions'].map(k => opts.get(k)), ['1', '271', '', '']);
  for (const plus of [false, true]) {
    const deck = opts.get('deck').split(',');
    assert.equal(deck[0], 'R26');
    if (plus) deck[0] += '+';
    let s = engine.create(cards, { deck, shuffle: false, seed: 271, relics: [], potions: [] });
    const round = tape => {
      for (const token of tape.split(' ')) {
        s = engine.step(s, command(engine.view(s), token));
        ++counts.actions;
      }
      return engine.view(s);
    };
    const hit = plus ? 4 : 3, guard = plus ? 3 : 2;
    const a = round(deck[0]);
    assert.deepEqual([a.energy, a.stats.damage, a.block, a.lastCard, a.finish], [0, 0, 0, null, '爪']);
    assert.deepEqual(engine.dragonForecast(s), {hit, block:guard});
    const b = round('| B01 B02 B04');
    assert.deepEqual([b.stats.damage, b.block, b.finish, b.continues, b.pivots], [10 + hit, 12, '爪', 1, 0]);
    const c = round('| B02');
    assert.deepEqual([c.stats.damage, c.block, c.finish, c.continues, c.pivots], [0, 5 + 2 * guard, '翼', 1, 1]);
    assert.equal(c.hand.at(-1).id, 'B03', '转意抽到佯攻');
    const d = round('| B02');
    assert.deepEqual([d.stats.damage, d.block, d.opened, d.continues, d.pivots], [3 * hit, 9, 3, 2, 1]);
    assert.deepEqual(engine.dragonForecast(s), {hit:4 * hit, block:4 * guard});
  }
});

console.log('试航检查通过 · ' + counts.groups + ' 组，' + phases.size + ' 个节点，' + counts.routes +
  ' 条全程，' + counts.fights + ' 场主线战斗，含额外样例共 ' + counts.actions +
  ' 条战斗指令，拒绝 ' + counts.rejections + ' 次不合法的试航操作。');
