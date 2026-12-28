'use strict';

// node mix_check.cjs [--json] [--samples=96] [--start=101] [--cross] [--audit] [--hands] [--check-hands]
// 只读取静态设计数据，所有摸牌、选牌及伤害均通过木偶训练场的公开接口执行。
const assert = require('node:assert/strict');
const cards = require('../data/cards.json');
const decks = require('../data/decks.json');
require('./engine.js');
const { create, step, view } = globalThis.LiuEngine;
const opts = process.argv.slice(2);
const number = (key, fallback) => {
  const raw = opts.find(x => x.startsWith('--' + key + '='));
  const value = raw ? Number(raw.slice(key.length + 3)) : fallback;
  assert.ok(Number.isSafeInteger(value) && value > 0, key + ' 应为正整数');
  return value;
};
const count = number('samples', 96);
const first = number('start', 101);
const audit = opts.includes('--audit');
const hands = opts.includes('--hands');
const records = {first,count,max:4, fields:[],candidates:[],lines:{}};
const candidates = ['skip', 'C07', 'C16', 'U02', 'U03', 'U14', 'U23'];
const faces = Object.fromEntries(cards.map(c => [c.id, c.name]));
faces.skip = '跳过';
faces.INJURY = '受伤';
const fields = ['burst', 'swarm', 'guard', 'mixed', 'blind'];
records.candidates = candidates;
records.fields = fields;
const titles = ['单体19', '三靶各6', '守住16', '打10守12', '禁抽打10守12'];
const key = c => c.id + (c.plus ? '+' : '');
const keys = list => list.map(key);
const deckById = id => decks.find(d => d.id === id);
const maxActions = 4;
let commands = 0;
function apply(state, cmd) { ++commands; return step(state, cmd); }

// D2 和 D4 均为无升级的首手。每局没有旧结、前置消耗或已铺能力。
// 先用样例牌组和固定种子获取原出牌顺序。新增牌在起手里，各方案原第五张都去牌顶。
function opening(deck, seed) {
  const v = view(create(cards, { deck, seed }));
  return { sequence: keys([...v.hand, ...v.draw]), relics: v.relics, seed };
}

function start(sample, reward, mode, swarmHp = 6) {
  const pool = sample.sequence.slice();
  if (reward !== 'skip') pool.splice(4, 0, reward);
  const swarm = mode === 'swarm';
  return create(cards, {
    deck: pool, relics: sample.relics, seed: sample.seed, shuffle: false, potions: [], maxPlays: maxActions,
    enemies: swarm ? 3 : [{ hp: 200, intents: [{ damage: 12 }] }],
    enemyHp: swarm ? swarmHp : 200, noDraw: mode === 'blind'
  });
}

function mayDraw(v) {
  return !v.noDraw && v.energy > 0 && v.hand.some(c => ['C12', 'C15', 'R16', 'U23'].includes(c.id));
}

function subsets(p, v, materialCap) {
  const limited = p.title.startsWith('抖落') && materialCap < 2;
  // 窗口结束，弃掉哪张或置顶哪张已无差别。消耗更多材料只可能提高本轮格挡。
  // 没有后继抽牌时，照夜的去留也不影响任何当前目标。
  if (!audit && !limited && v.stats.plays === maxActions) {
    const size = p.title.includes('消耗') ? p.max : p.min;
    return [p.options.slice(0, size)];
  }
  if (!audit && p.title.startsWith('照夜') && !mayDraw(v)) return [[]];
  const answer = [], chosen = [];
  function visit(i) {
    if (limited && chosen.filter(c => c.id !== 'T01').length > materialCap) return;
    if (chosen.length >= p.min) answer.push(chosen.slice());
    if (chosen.length === p.max) return;
    for (let j = i; j < p.options.length; ++j) {
      chosen.push(p.options[j]);
      visit(j + 1);
      chosen.pop();
    }
  }
  visit(0);
  return answer;
}

// 首手没有重读、成长牌及跨轮追踪。每次最多取三张，留足本轮可读的牌顶。
// 消耗堆只查张数。没有回收牌，只在可能触及洗牌时区分弃牌顺序。
// 借势看获得格挡的次数。签名还要区分本轮遗物和能力的触发记录。
function signature(s, v) {
  const flags = Object.keys(s.flags).sort().map(k => k + '=' + s.flags[k]).join('.');
  const hand = keys(v.hand).sort().join('');
  const horizon = mayDraw(v) ? (maxActions - v.stats.plays) * 3 : 0;
  const zones = [keys(v.draw.slice(0, horizon)), horizon > v.draw.length ? keys(v.discard) : [],
    [v.exhaust.length], v.powers.map(p => p.id + ':' + p.value).sort()];
  return [hand, ...zones.map(a => a.join(',')), v.energy, v.block, v.blockGains, v.stats.plays, v.stats.skills,
    v.stats.attacks, v.stats.exhausts, flags, v.enemies.map(e => e.hp + '.' + e.weak).join(',')].join('/');
}

function search(initial, mode, materialCap = 2) {
  const solved = {};
  const seen = new Set();
  let layer = [];
  const allDone = () => mode === 'swarm' ? solved.swarm : mode === 'blind'
    ? solved.blind : solved.burst && solved.guard && solved.mixed;
  function visit(s, line) {
    if (allDone()) return;
    const v = view(s);
    if (v.pending) {
      // 抖落的材料全都先消耗再给挡，照夜保留剩余的牌序。这里没有能改变本轮效果的选择排列。
      for (const choice of subsets(v.pending, v, materialCap)) {
        const next = apply(s, { type: 'choose', uids: choice.map(c => c.uid) });
        visit(next, line + '(' + (keys(choice).join('+') || '跳过') + ')');
        if (allDone()) break;
      }
      return;
    }

    if (mode === 'swarm') {
      if (v.status === 'won') solved.swarm = line;
    } else {
      const e = v.enemies[0];
      const dealt = e.maxHp - e.hp;
      const safe = v.block >= e.intent.total;
      if (mode === 'single') {
        if (dealt >= 19) solved.burst ||= line;
        if (v.block >= (e.weak ? 12 : 16)) solved.guard ||= line;
        if (dealt >= 10 && safe) solved.mixed ||= line;
      } else if (dealt >= 10 && safe) solved.blind = line;
    }
    if (allDone() || v.status !== 'playing' || v.stats.plays >= maxActions) return;
    if (!audit) {
      const sig = signature(s, v);
      if (seen.has(sig)) return;
      seen.add(sig);
    }
    const used = new Set(), moves = [];
    // 单攻只有未得盾的借势低于 6。D2 至多一张借势，D4 除绕梁外没有群伤，
    // 3 费至多三张单攻，出现两次 5 点就无法各杀一只。其余牌不读指定目标的层数。
    // 训练提示统一瞄准最靠前的活靶。审计时枚举所有活靶，另核对这一简化。
    const live = v.enemies.filter(e => e.hp > 0).map(e => e.id);
    for (const c of v.hand) {
      if (used.has(c.id) || !c.playable) continue;
      if (!audit && (c.id === 'R18' || (c.type === '能力' && v.stats.plays === maxActions - 1))) continue;
      used.add(c.id);
      for (const target of audit && c.target === 'enemy' ? live : [live[0]])
        moves.push({ id: c.id, uid: c.uid, target });
    }
    if (moves.length) layer.push({ s, line, moves });
  }
  // 按打出的牌数逐层展开。手动选材料与选目标仍在原层内处理。
  // 同一目标第一次达标即保留该解，避免提示先打三张无关牌才用绕梁清场。
  visit(initial, '');
  while (layer.length && !allDone()) {
    const current = layer;
    layer = [];
    expand: for (const { s, line, moves } of current) {
      for (const { id, uid, target } of moves) {
        const next = apply(s, { type: 'play', uid, target });
        visit(next, (line ? line + ' ' : '') + id);
        if (allDone()) break expand;
      }
    }
  }
  return solved;
}

function analyze(sample, reward) {
  const s = start(sample, reward, 'single');
  const result = search(s, 'single');
  const v = view(s);
  // D4 无群攻时没有零费攻击、打出即抽的攻击或回费。打三名木偶必须把三点能量全给首手单攻。
  if (audit || sample.relics.includes('开信刀') || reward === 'U02' || v.hand.filter(c => c.type === '攻击').length >= 3)
    Object.assign(result, search(start(sample, reward, 'swarm'), 'swarm'));
  if (audit || mayDraw(v)) Object.assign(result, search(start(sample, reward, 'blind'), 'blind'));
  else if (result.mixed) result.blind = result.mixed;
  return result;
}

// Compare feasibility, not tie-breaking. Old solutions can take extra actions.
if (opts.includes('--check-hands')) {
  const expected = require('./hands.json');
  assert.deepEqual(expected.candidates, candidates);
  assert.deepEqual(expected.fields, fields);
  assert.equal(expected.max, maxActions);
  assert.ok(first >= expected.first && first + count <= expected.first + expected.count,
    '复核范围必须在原始牌序内');
  let checked=0, solved=0, lengths=0;
  for (let seed=first;seed<first+count;++seed) for (const id of ['D2','D4']) {
    const sample=opening(deckById(id),seed);
    const table=expected.lines[id][seed-expected.first];
    for (const [i,reward] of candidates.entries()) {
      const route=analyze(sample,reward);
      for (const [j,goal] of fields.entries()) {
        const ref=table[i][j], got=route[goal] || '';
        assert.equal(typeof ref,'string');
        assert.equal(Boolean(got),Boolean(ref),[id,seed,reward,goal,ref,got].join(' / '));
        ++checked;
        if (got) {
          ++solved;
          if (got.split(' ').length!==ref.split(' ').length) ++lengths;
        }
      }
    }
  }
  console.log(JSON.stringify({first,count,audit,checked,solved,lengths,commands}));
  return;
}

function report(deckId) {
  const deck = deckById(deckId);
  if (hands) records.lines[deckId]=[];
  const tally = Object.fromEntries(candidates.map(c => [c, Object.fromEntries(fields.map(f =>
    [f, { yes: 0, gain: 0, loss: 0, halves: [0, 0] }]))]));
  const offers = ['U02', 'U03', 'U23'];
  const only = Object.fromEntries(['skip', ...offers].map(c =>
    [c, Object.fromEntries(fields.map(field => [field, 0]))]));
  const examples = {};
  // D2 原来没有抖落，因此能直接追踪新牌本身吃掉的非落鳞材料。
  const material = deckId === 'D2' ? [0, 1, 2].map(cap => ({ cap, guard: 0, mixed: 0 })) : [];
  for (let i = 0; i < count; ++i) {
    const sample = opening(deck, first + i);
    const rows = Object.fromEntries(candidates.map(reward => [reward, analyze(sample, reward)]));
    if (hands) records.lines[deckId].push(candidates.map(id=>fields.map(f=>rows[id][f]||'')));
    let previous;
    for (const m of material) {
      const result = m.cap === 2 ? rows.U14 : search(start(sample, 'U14', 'single'), 'single', m.cap);
      for (const f of ['guard', 'mixed']) {
        assert.ok(!previous?.[f] || result[f], '放宽材料限制后应能复现原解');
        if (result[f]) ++m[f];
      }
      previous = result;
    }
    for (const reward of candidates) {
      for (const field of fields) {
        const yes = !!rows[reward][field], control = !!rows.skip[field];
        const cell = tally[reward][field];
        if (yes) ++cell.yes;
        if (yes && !control) ++cell.gain;
        if (!yes && control) ++cell.loss;
        cell.halves[i < count / 2 ? 0 : 1] += Number(yes) - Number(control);
      }
    }
    const save = (id, field) => {
      if (examples[id]) return;
      examples[id] = {
        seed: sample.seed, hand: sample.sequence.slice(0, 5), next: sample.sequence.slice(5, 10), field,
        lines: Object.fromEntries(candidates.map(c => [c, rows[c][field] || null]))
      };
    };
    for (const field of fields) {
      const winning = ['skip', ...offers].filter(id => rows[id][field]);
      if (winning.length === 1) ++only[winning[0]][field];
    }
    if (rows.skip.mixed && offers.every(id => !rows[id].mixed)) save('skipMixed', 'mixed');
    if (rows.skip.blind && offers.every(id => !rows[id].blind)) save('skipBlind', 'blind');
    if (rows.skip.burst && offers.every(id => !rows[id].burst)) save('skipBurst', 'burst');
    if (!rows.skip.swarm && rows.C07.swarm?.includes('T01')) save('scalesClear', 'swarm');
    if (!rows.skip.mixed && rows.C07.mixed?.includes('T01')) save('scalesTrade', 'mixed');
    if (!rows.skip.swarm && rows.U02.swarm?.includes('U14')) save('burnToClear', 'swarm');
    if (!rows.skip.mixed && rows.U14.mixed?.includes('INJURY')) save('burnCurse', 'mixed');
    if (!rows.skip.blind && rows.U23.blind) save('burnBlind', 'blind');
    if (!rows.skip.mixed && rows.U23.mixed && !rows.U23.blind) save('drawDependent', 'mixed');
  }
  for (const stat of Object.values(tally)) for (const f of fields) {
    const x = stat[f];
    assert.equal(x.yes, tally.skip[f].yes + x.gain - x.loss);
    assert.equal(x.gain - x.loss, x.halves[0] + x.halves[1]);
  }
  return { deckId, tally, only, examples, material };
}

// 搜索返回第一条可行牌序。另核对文章中的手动操作，以及更高血量的三靶对照。
function demonstrations() {
  function run(deckId, seed, reward, mode, line, expected, swarmHp = 6) {
    const sample = opening(deckById(deckId), seed);
    let s = start(sample, reward, mode, swarmHp);
    const hand = keys(view(s).hand);
    for (const action of line) {
      const [id, ...choices] = action.split('+');
      const c = view(s).hand.find(x => x.id === id && x.playable);
      assert.ok(c, deckId + ' #' + seed + ' 无法使用 ' + action);
      s = apply(s, { type: 'play', uid: c.uid, target: 0 });
      const p = view(s).pending;
      if (p) {
        const options = p.options.slice();
        const selected = choices.map(choice => {
          const j = options.findIndex(x => x.id === choice);
          assert.ok(j >= 0, action + ' 找不到 ' + choice);
          return options.splice(j, 1)[0].uid;
        });
        s = apply(s, { type: 'choose', uids: selected });
      } else assert.equal(choices.length, 0);
      assert.equal(view(s).pending, null);
    }
    const v = view(s);
    const result = [v.stats.damage, v.block, v.energy, v.stats.exhausts];
    assert.deepEqual(result, expected, deckId + ' #' + seed + ' 的牌序效果发生变化');
    if (mode === 'swarm') assert.equal(v.status, 'won');
    else assert.equal(view(apply(s, { type: 'end' })).hp, 72);
    return { deckId, seed, reward, mode, ...(mode === 'swarm' ? { swarmHp } : {}), hand, line, damage: result[0], block: result[1],
      energyLeft: result[2], exhausted: result[3] };
  }
  return [
    run('D2', 101, 'C07', 'blind', ['B04', 'C12', 'C07', 'T01'], [11, 10, 0, 1]),
    run('D2', 103, 'skip', 'single', ['C12', 'B04', 'C07', 'T01'], [11, 10, 0, 1]),
    run('D4', 103, 'U14', 'blind', ['U14+INJURY+U23', 'R08'], [12, 12, 2, 3]),
    run('D4', 108, 'U02', 'swarm', ['U02'], [18, 0, 2, 0]),
    run('D4', 108, 'U02', 'swarm', ['U14', 'U02'], [18, 4, 2, 1]),
    run('D4', 108, 'U02', 'swarm', ['U14', 'U02'], [30, 4, 2, 1], 10),
    run('D4', 108, 'U03', 'single', ['U14+B02+C18', 'U03'], [20, 12, 2, 3]),
    run('D4', 116, 'skip', 'blind', ['B02', 'U16', 'U03'], [15, 13, 0, 0]),
    run('D4', 134, 'U23', 'single', ['U23+U29', 'C14+B03', 'R08', 'T01'], [12, 12, 0, 3])
  ];
}

// D3 第二轮单独穷举。允许随时停手，不受前一项四张牌的检验窗口限制。
// 此局可摸到的额外牌只有顶端的防御、白虹和双生结生成的鳞，没有额外选牌或循环。
function frontier(state) {
  const best = new Map();
  function visit(s, path) {
    const v = view(s);
    assert.equal(v.pending, null, 'D3 牌序变动后出现额外选择，请重新核对。');
    const stopped = view(apply(s, { type: 'end' }));
    const hpLoss = v.hp - stopped.hp;
    const damage = v.stats.damage;
    const old = best.get(hpLoss);
    if (!old || old.damage < damage || (old.damage === damage && path.length < old.path.length)) {
      best.set(hpLoss, { hpLoss, damage, path });
    }
    for (const c of v.hand) {
      if (!c.playable) continue;
      const next = apply(s, { type: 'play', uid: c.uid, target: 0 });
      visit(next, [...path, c.id]);
    }
  }
  visit(state, []);
  let previous = -1;
  return Array.from(best.values()).sort((a, b) => a.hpLoss - b.hpLoss).filter(row => {
    if (row.damage <= previous) return false;
    previous = row.damage;
    return true;
  });
}

// D3：同一套牌同一手牌，只改变前三张先后。每个手工方案用真实的结束回合来核算损血。
const frontiers = {};
function twoTurns() {
  const startHand = ['B03', 'B02', 'U21', 'B04', 'C11'];
  const drawOrder = ['C12', 'U01', 'C05', 'B01', 'B02', 'R02'];
  const rest = deckById('D3').cards.slice();
  for (const id of [...startHand, ...drawOrder, 'C01']) {
    const i = rest.indexOf(id);
    assert.ok(i >= 0, 'D3 已变更，请重摆跨回合案例：' + id);
    rest.splice(i, 1);
  }
  const play = (s, id) => {
    const card = view(s).hand.find(c => c.id === id);
    assert.ok(card?.playable, '此牌序无法打出 ' + id);
    const result = apply(s, { type: 'play', uid: card.uid, target: 0 });
    if (id === 'U21') {
      const chosen = view(result).pending.options.find(c => c.id === 'C01');
      return apply(result, { type: 'choose', uids: [chosen.uid] });
    }
    assert.ok(!view(result).pending);
    return result;
  };
  const lines = {
    爪攻: ['C01', 'U01', 'C05'], 翼守: ['C12', 'U01', 'C05'],
    转易伤: ['C12', 'U01', 'R02'], 转保底: ['C12', 'U01', 'C05', 'C01'],
    翼转攻: ['C01', 'C12', 'U01', 'C05'], 双生: ['C12', 'U01', 'R02', 'C05'],
    双生守: ['C12', 'T01', 'U01', 'C05']
  };
  const run = (finish, relics, route, noDraw = false) => {
    const a = create(cards, {
      deck: [...startHand, ...drawOrder, ...rest], discard: ['C01'], shuffle: false, relics, noDraw, potions: [],
      enemies: [{ hp: 200, intents: [{ damage: 11 }, { damage: 12 }] }]
    });
    const one = finish === '爪' ? ['B03', 'B02', 'U21'] : ['U21', 'B02', 'B03'];
    const b = one.reduce(play, a);
    assert.deepEqual([view(b).stats.damage, b.block, b.energy], [8, 11, 0]);
    const c = apply(b, { type: 'end' });
    const mid = view(c);
    assert.equal(mid.hp, 72);
    assert.deepEqual(keys(mid.hand), ['C01', 'C12', 'U01', 'C05', 'B01']);
    assert.deepEqual(keys(mid.draw.slice(0, 2)), ['B02', 'R02']);
    const label = (mid.knot || '空') + ' ' + (relics.join('+') || '无') + (noDraw ? ' 禁抽' : '');
    frontiers[label] ||= frontier(c);
    const d = lines[route].reduce(play, c);
    const v = view(d);
    const e = apply(d, { type: 'end' });
    return {
      round1: one.join(' '), knot: mid.knot, relics, noDraw, round2: lines[route].join(' '),
      response: v.response, damage: v.stats.damage, block: v.block, hpLoss: 72 - view(e).hp,
      extraDraw: v.hand.length + v.stats.plays - 5 - Number(relics.includes('L02') && v.response === '续写'),
      energyLeft: v.energy
    };
  };
  const pair = ['L01', 'L04'];
  const result = [
    run('爪', [], '爪攻'), run('爪', [], '翼守'), run('爪', ['L01'], '翼守'),
    run('爪', pair, '爪攻'), run('爪', pair, '转易伤'), run('翼', pair, '翼守'),
    run('翼', pair, '翼转攻'), run('爪', pair, '转保底', true),
    run('爪', ['L02', 'L04'], '双生'), run('翼', ['L02', 'L04'], '双生守')
  ];
  assert.deepEqual(result.map(r => [r.damage, r.hpLoss, r.extraDraw]),
    [[24, 12, 0], [27, 9, 1], [27, 9, 2], [33, 12, 0], [44, 9, 2], [27, 5, 1],
      [34, 9, 2], [37, 9, 0], [62, 9, 2], [27, 2, 1]]);
  const pairs = label => frontiers[label].map(r => [r.hpLoss, r.damage]);
  assert.deepEqual(pairs('空 无'), [[4, 12], [9, 27]]);
  assert.deepEqual(pairs('爪 L01'), [[4, 16], [9, 28], [12, 33]]);
  assert.deepEqual(pairs('爪 L01+L04'), [[4, 27], [9, 44]]);
  assert.deepEqual(pairs('翼 L01+L04'), [[0, 12], [4, 21], [5, 27], [7, 28], [9, 34]]);
  assert.deepEqual(pairs('爪 L01+L04 禁抽'), [[9, 37]]);
  assert.deepEqual(pairs('爪 L02+L04'), [[1, 16], [4, 44], [9, 62]]);
  assert.deepEqual(pairs('翼 L02+L04'), [[0, 12], [2, 27], [4, 34], [9, 52]]);
  return result;
}

const result = {
  first, count, maxActions,
  demos: demonstrations(), cross: twoTurns(),
  frontiers, paired: opts.includes('--cross') ? [] : ['D2', 'D4'].map(report)
};
result.commands = commands;
if (hands) {
  assert.ok(!opts.includes('--cross') && count===96 && first===101, '--hands 固定取 101 至 196');
  console.log(JSON.stringify(records));
}
else if (opts.includes('--json')) console.log(JSON.stringify(result, null, 2));
else {
  if (result.paired.length) {
    console.log('配对种子 ' + first + ' 至 ' + (first + count - 1) + '，每个方案至多主动打 ' + maxActions + ' 张。');
    console.log('每格为有解手数（相对跳过新解数/失去的解数），不同目标独立找解。');
  }
  for (const d of result.paired) {
    console.log('\n' + d.deckId);
    console.log(['方案', ...titles].join('\t'));
    for (const id of candidates) {
      const row = d.tally[id];
      const values = fields.map(f => {
        const x = row[f];
        return id === 'skip' ? x.yes : x.yes + '(+' + x.gain + '/-' + x.loss + ')';
      });
      console.log([faces[id], ...values].join('\t'));
    }
    console.log('只比较跳过、绕梁、借势、细嚼慢咽时，恰有这一项能达标的手数');
    for (const [id, row] of Object.entries(d.only)) console.log([faces[id], ...fields.map(f => row[f])].join('\t'));
    for (const m of d.material) {
      console.log('抖落最多吃 ' + m.cap + ' 张非落鳞材料，守住16有 ' + m.guard + ' 手，打10守12有 ' + m.mixed + ' 手。');
    }
    for (const [id, ex] of Object.entries(d.examples)) {
      console.log('  ' + id + ' 种子 ' + ex.seed + '，首手 ' + ex.hand + '，后五张 ' + ex.next);
      console.log('  ' + ex.field + ' ' + JSON.stringify(ex.lines));
    }
  }
  console.log('\n固定实操，牌号后的加号表示选中的材料');
  for (const d of result.demos) {
    console.log(d.deckId + ' #' + d.seed + ' ' + faces[d.reward] + ' ' + d.mode + (d.swarmHp ? '×' + d.swarmHp : '') + ' ' + d.hand + '  →  ' +
      d.line.join(' ') + '  打' + d.damage + ' 挡' + d.block + ' 余' + d.energyLeft + '费 耗' + d.exhausted);
  }
  console.log('\nD3 同牌换序，第二轮实际结算');
  for (const r of result.cross) {
    console.log([r.round1, r.knot || '空', r.relics.join('+') || '无', r.noDraw ? '禁抽' : '正常',
      r.round2, r.response || '无', '打' + r.damage, '挡' + r.block, '掉' + r.hpLoss, '抽' + r.extraDraw,
      '余' + r.energyLeft + '费'].join('\t'));
  }
  console.log('\nD3 第二轮全部合法牌序中，按损血从小到大列出不被其他方案同时压过的解。');
  for (const [label, values] of Object.entries(frontiers)) {
    console.log(label + '  ' + values.map(row =>
      '掉' + row.hpLoss + '打' + row.damage + ' ' + row.path.join(' ')).join(' / '));
  }
  console.log('共执行 ' + commands + ' 次引擎命令。');
}
