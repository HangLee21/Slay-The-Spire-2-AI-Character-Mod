'use strict';

// 两份实现各自创建局面。输入只有自制牌表、牌号、选取上下限和七种固定开局。
const { execFileSync } = require('node:child_process');
const { isDeepStrictEqual } = require('node:util');
const assert = require('node:assert/strict');
const cards = require('../../design/data/cards.json');
require('../../design/training/engine.js');
const { create, step, view } = globalThis.LiuEngine;

function run(key, max, setting) {
  const [relics, knot, powers] = {
    plain: [[], null, []],
    claw: [['L01'], '爪', []],
    wing: [['L02'], '翼', []],
    silence: [['L02'], '爪', []],
    shed: [['L05', 'L06'], null, ['U28+', 'U29+', 'U30+', 'R25', 'M04']],
    heavy: [['L02', 'L03', 'L04'], '爪', ['U33+', 'R19+', 'R20+', 'R22+']],
    third: [['L07'], null, ['U31', 'R24+']]
  }[setting];
  const first = setting === 'third' ? ['C03', 'C16', 'C03', 'C16'] : [];
  let s = create(cards, {
    shuffle: false, ally: true, seed: 1, block: key.startsWith('C17') ? (key.endsWith('+') ? 3 : 4) : (setting === 'plain' ? 0 : 5),
    deck: [...first, key, 'B02', 'B01', 'T01', 'U10', ...Array(12).fill('B01')], draw: 5 + first.length,
    discard: ['C16', 'B01', 'B02'], exhaust: ['B01', 'B02'],
    enemies: [{ hp: 500, weak: ['wing', 'silence'].includes(setting) ? 1 : 0 }],
    relics, powers, knot, noDraw: setting === 'silence'
  });
  for (const id of first) {
    assert.equal(s.cards[s.hand[0]].key, id);
    s = step(s, { type: 'play', uid: s.hand[0], target: 0 });
  }
  assert.equal(s.cards[s.hand[0]].key, key);
  s = step(s, { type: 'play', uid: s.hand[0], target: 0 });
  while (s.pending) {
    const p = view(s).pending;
    const uids = p.options.slice(0, max ? p.max : p.min).map(c => c.uid);
    s = step(s, { type: 'choose', uids });
  }
  const e = s.enemies[0], a = s.ally;
  const id = uid => uid == null ? null : s.cards[uid].key;
  const draw = s.draw.map(id);
  if (key.startsWith('R10')) draw.sort(); // 不要求两边的随机插入位置相同。
  return {
    energy: s.energy, block: s.block, damage: s.total.damage, strength: s.strength, dexterity: s.dexterity,
    enemy: [e.weak, e.vulnerable, e.strength, e.temporary, e.mark],
    friend: [a.block, a.draw, a.nextDraw, a.nextEnergy],
    next: [s.next.energy, s.next.draw, +s.next.keepBlock, s.next.retain.reduce((n, r) => n + r.count, 0), s.flags.melt || 0, s.next.block, s.opened, s.flags.blockGains || 0],
    counts: [s.stats.plays, s.stats.attacks, s.stats.skills, s.stats.exhausts],
    hand: s.hand.map(id), draw, discard: s.discard.map(id), exhaust: s.exhaust.map(id),
    powers: s.powers.map(u => s.defs[id(u)].id).sort(), kept: s.hand.filter(u => s.cards[u].keep).map(id),
    fees: view(s).hand.map(c => c.cost), last: id(s.finishUid), book: id(s.bookUid)
  };
}

const output = execFileSync('dotnet', ['run', '--project', 'Checks.csproj', '--configuration', 'Release', '--', '--snapshots'], {
  cwd: __dirname, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
  env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' }
});
const cases = new Set(), differences = [];
for (const line of output.trim().split(/\r?\n/)) {
  if (!line.startsWith('{')) continue;
  const { key, max, setting, summary } = JSON.parse(line);
  const label = [key, setting, max ? '选满' : '最少'].join(' ');
  assert.ok(!cases.has(label), '局面重复 ' + label);
  cases.add(label);
  const js = run(key, max, setting);
  for (const name of new Set([...Object.keys(js), ...Object.keys(summary)])) {
    if (!isDeepStrictEqual(js[name], summary[name])) differences.push({ label, name, js: js[name], cs: summary[name] });
  }
}
assert.equal(cases.size, cards.length * 2 * 2 * 7, '局面数不足');
if (differences.length) {
  console.error(differences.slice(0, 12));
  throw new Error(cases.size + ' 个局面有 ' + differences.length + ' 项差异。');
}
console.log('通过  ' + cases.size + ' 个单牌局面的共同行为对照，C# 契约与 JS 训练场相符。');
