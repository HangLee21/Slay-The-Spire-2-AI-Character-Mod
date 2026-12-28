'use strict';

// Applies to the regular training room or both rooms of the silver-knot trial.
// Do not patch the original files on disk. The caller supplies the candidate
// card table, including U26.retainedPlus and the two non-exhausting costs.
module.exports = function patch(source) {
  if (typeof source !== 'string') throw new TypeError('请传入训练场规则源码。');
  const count = source.split('  function reasonCard(s, uid, auto = false) {').length - 1;
  if (count !== 1 && count !== 2) throw new Error('需要单份或双份训练场规则。');
  function replace(before, after) {
    const matches = source.split(before).length - 1;
    if (matches !== count) throw new Error('规则不匹配，已停止。期望 ' + count + ' 处，实际 ' + matches + ' 处。' + before);
    source = source.replaceAll(before, () => after);
  }
  replace("retained: keywords.includes('保留')",
    "retained: keywords.includes('保留') || (plus && row.retainedPlus === true)");
  replace("Number(end === 'R05' || end === 'C17')", "Number(end === 'R05')");
  replace("if (last.id === 'R05' || last.id === 'C17') ++s.next.energy;",
    "if (last.id === 'R05') ++s.next.energy;");

  // Only spend resources on a conscious play, before any ribbon rewards.
  // reasonCard is also used when filtering the candidates offered by R14.
  replace('  function reasonCard(s, uid, auto = false) {', `  function exchangeReason(s, uid, auto) {
    const row = info(s, uid);
    if (row.id !== 'C17' && row.id !== 'U26') return '';
    if (auto) return '这张牌需要主动打出。';
    if (s.flags['exchange:' + uid]) return '本回合已经打出过这张牌。';
    if (row.id === 'C17') {
      const need = row.plus ? 3 : 4;
      if (s.block < need) return '需要至少 ' + need + ' 点格挡。';
    } else if (!s.hand.some(id => id !== uid)) return '需要消耗 1 张其他手牌。';
    return '';
  }

  function reasonCard(s, uid, auto = false) {`);
  replace("    if (row.baseCost == null) return '这张牌无法打出。';",
    `    if (row.baseCost == null) return '这张牌无法打出。';
    const exchange = exchangeReason(s, uid, auto);
    if (exchange) return exchange;`);
  replace("      case 'C17': take(n(1, 2)); break;", `      case 'C17': {
        if (f.mode !== 'manual' || exchangeReason(s, uid, false)) break;
        const amount = n(4, 3);
        s.flags['exchange:' + uid] = true;
        s.block -= amount;
        event(s, 'blockSpent', { uid, amount, source });
        note(s, source + ' · 失去 ' + amount + ' 点格挡。');
        addEnergy(s, 1, source);
        break;
      }`);
  replace("      case 'U26': take(2); discardOne(); addScales(n(1, 2)); break;", `      case 'U26': {
        if (f.mode !== 'manual' || exchangeReason(s, uid, false)) break;
        const material = hand('消耗 1 张手牌，落鳞可换 2 点能量', 1, 1);
        if (material.length !== 1) break;
        const amount = info(s, material[0]).id === 'T01' ? 2 : 1;
        s.flags['exchange:' + uid] = true;
        if (consume(s, material, source) === 1) addEnergy(s, amount, source);
        break;
      }`);
  return source;
};
