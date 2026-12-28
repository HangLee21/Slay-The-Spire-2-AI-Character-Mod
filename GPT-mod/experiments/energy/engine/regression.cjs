'use strict';

// Keep the old full-pool test runnable in a candidate folder without touching
// the v0.3.3 baseline. C17 now needs enough actual Block to be legal.
module.exports = function regression(source) {
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  source = source.replaceAll('\r\n', '\n');
  function replace(before, after) {
    if (source.split(before).length !== 2) throw Error('旧训练测试已变化，需检查锚点。' + before);
    source = source.replace(before, () => after);
  }
  replace("discard: ['B01', 'B02', 'C16'], ally: true, enemies: 3",
    "discard: ['B01', 'B02', 'C16'], ally: true, enemies: 3, block: c.id === 'C17' ? (plus ? 3 : 4) : 0");
  replace("  assert.equal(v.energy, energy, card.name + ' 的起手剩余能量');",
    `  if (id === 'C17' || id === 'U26') ++energy; // 换鳞的首个材料是防御。
  assert.equal(v.energy, energy, card.name + ' 的起手剩余能量');`);
  replace("fresh(['C17', 'U35'], { relics: [] })", "fresh(['C17', 'U35'], { relics: [], block: 4 })");
  replace("  assert.equal(view(a).lastCard.id, 'C17');\n  const b = end(a);\n  assert.equal(b.energy, 4);",
    `  assert.equal(view(a).lastCard.id, 'C17');
  assert.equal(a.energy, 3);
  assert.equal(a.block, 0);
  const b = end(a);
  assert.equal(b.energy, 3);`);
  replace("  assert.deepEqual([view(b).next.draw, view(b).next.energy], [7, 4]);\n  const c = end(b);\n  assert.deepEqual([c.hand.length, c.energy], [7, 4]);",
    `  assert.deepEqual([b.energy, b.block, view(b).next.draw, view(b).next.energy], [3, 10, 7, 3]);
  const c = end(b);
  assert.deepEqual([c.hand.length, c.energy], [7, 3]);`);
  // This relic needs a third self-exhausting play. R15 still self-exhausts.
  replace("fresh(['C18', 'B02', 'U11', 'C17']", "fresh(['C18', 'B02', 'U11', 'R15']");
  replace("  const c = play(b, 'C17');\n  assert.deepEqual([c.total.exhausts, c.strength, c.dexterity], [3, 2, 1]);",
    "  const c = play(b, 'R15');\n  assert.deepEqual([c.total.exhausts, c.strength, c.dexterity], [3, 2, 1]);");

  const start = source.indexOf("test('换鳞先抽两张再弃一张");
  const end = source.indexOf("test('同舟两版", start);
  if (start < 0 || end <= start || source.slice(start, end).split("test('").length !== 2) {
    throw Error('旧换鳞测试已变化，需检查用例范围。');
  }
  source = source.slice(0, start) + `test('换鳞消耗一张其他手牌后立即回能，落鳞翻倍，升级保留', () => {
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

` + source.slice(end);
  return source.replaceAll('\n', eol);
};
