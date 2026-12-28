// Claude 大小姐 · 离线试牌。直接使用 同目录的 cards.json 的效果顺序。
(function (root) {
  'use strict';

  const starter = Object.freeze(['B01', 'B01', 'B01', 'B01', 'B02', 'B02', 'B02', 'B02', 'B03', 'B04']);
  const opening = Object.freeze(['B01', 'B04', 'B02', 'B03', 'B01']);
  const encounters = [['bird'], ['black', 'white'], ['clock']];
  // 每一步为 [单段伤害, 段数, 攻击后获得的格挡]。双壶轮换主攻。
  const foes = {
    bird:  { name: '茶匙发条鸟', hp: 36, moves: [[10], [6, 1, 3], [6, 2]] },
    black: { name: '黑瓷茶壶', hp: 27, moves: [[9], [4, 1, 4], [6, 2]] },
    white: { name: '白瓷茶壶', hp: 24, moves: [[4, 1, 4], [6, 2], [5]] },
    clock: { name: '守夜座钟', hp: 72, moves: [[10, 1, 4], [6, 3], [9, 1, 6], [22]] }
  };
  const plain = id => id.endsWith('+') ? id.slice(0, -1) : id;
  const alive = enemy => enemy.hp > 0;
  const active = s => s.status === 'playing';
  const has = (s, id) => s.relics.includes(id);
  const advance = (s, amount) => { s.tick = Math.min(2, s.tick + amount); };

  // 随机状态随战斗保存，预览或复制整个 state 都不会改变下一次洗牌。
  function seedNumber(seed) {
    if (Number.isSafeInteger(seed)) return seed >>> 0;
    if (typeof seed !== 'string') throw new TypeError('种子须为整数或字符串');
    let n = 0;
    for (const ch of seed) n = (Math.imul(n, 31) + ch.codePointAt(0)) >>> 0;
    return n;
  }

  function shuffle(s) {
    for (let i = s.draw.length - 1; i > 0; i--) {
      s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
      const j = Math.floor((s.rng / 4294967296) * (i + 1));
      [s.draw[i], s.draw[j]] = [s.draw[j], s.draw[i]];
    }
  }

  function draw(s, amount) {
    const before = s.hand.length;
    while (amount-- > 0 && s.hand.length < 10) {
      if (!s.draw.length) {
        if (!s.discard.length) break;
        s.draw = s.discard;
        s.discard = [];
        shuffle(s);
      }
      s.hand.push(s.draw.shift());
    }
    return s.hand.length - before;
  }

  function setIntent(enemy, turn) {
    const moves = foes[enemy.id].moves;
    const [base, hits = 1, block = 0] = moves[(turn - 1) % moves.length];
    const damage = enemy.weak > 0 ? Math.floor(base * 0.75) : base;
    let label = '攻击 ' + damage;
    if (hits > 1) label += ' × ' + hits;
    if (block) label += ' · 格挡 ' + block;
    enemy.intent = { damage, hits, block, label };
  }

  function begin(s) {
    s.turn++;
    s.block = s.dates = s.tick = 0;
    s.energy = 3 + s.nextEnergy;
    if (s.turn === 1 && has(s, 'L03')) advance(s, 1);
    advance(s, s.powers.R08 || 0);
    draw(s, 5 + s.nextDraw);
    s.nextEnergy = s.nextDraw = 0;
    for (const enemy of s.enemies) if (alive(enemy)) setIntent(enemy, s.turn);
    s.log.push('第 ' + s.turn + ' 回合' + (s.tick ? ' · 拨快 ' + s.tick + ' 刻' : ''));
  }

  function start(cards, options = {}) {
    const {
      stage = 1, deck = starter, hp = 70, seed = 13,
      relics = ['L01'], potions = [], enemies = encounters[stage - 1]
    } = options;
    if (!Number.isInteger(stage) || !encounters[stage - 1]) throw new Error('场次须为 1、2 或 3');
    if (!Number.isInteger(hp) || hp < 1 || hp > 70) throw new Error('生命须为 1 至 70 的整数');
    if (!deck.length || !enemies.length) throw new Error('需要牌组与对手');
    const defs = Object.fromEntries(cards.map(card => [card.id, card]));
    for (const id of deck) {
      if (!Object.hasOwn(defs, plain(id))) throw new Error('无法识别的牌 ' + id);
    }
    const s = {
      stage, defs, deck: [...deck], rng: seedNumber(seed),
      status: 'playing', turn: 0, hp, maxHp: 70, energy: 0, block: 0, str: 0, dex: 0,
      tick: 0, dates: 0, totalDates: 0, nextDraw: 0, nextEnergy: 0,
      relics: [...new Set(relics)].filter(id => id !== 'L01' || !relics.includes('L02')),
      potions: [...potions], powers: {}, powerCards: [],
      hand: [], draw: [...deck], discard: [], exhaust: [], log: [],
      enemies: enemies.map(id => {
        if (!Object.hasOwn(foes, id)) throw new Error('无法识别的对手 ' + id);
        const { name, hp } = foes[id];
        return { id, name, hp, maxHp: hp, block: 0, weak: 0, vuln: 0, intent: null };
      })
    };
    // 固定的是抽牌堆前缀。每张必须实际存在，以免凭空多出一张牌。
    let top = options.opening === undefined && stage === 1 ? opening : options.opening || [];
    for (const id of top) {
      const i = s.draw.indexOf(id);
      if (i < 0) {
        if (options.opening !== undefined) throw new Error('起手牌不在牌组中或数量不足 ' + id);
        top = [];
        s.draw = [...deck];
        break;
      }
      s.draw.splice(i, 1);
    }
    shuffle(s);
    s.draw.unshift(...top);
    begin(s);
    return s;
  }

  function suffer(unit, amount) {
    const blocked = Math.min(unit.block, amount);
    unit.block -= blocked;
    unit.hp = Math.max(0, unit.hp - (amount - blocked));
  }

  function strike(s, enemy, amount) {
    suffer(enemy, amount);
    if (!s.enemies.some(alive)) s.status = 'won';
  }

  // 遗物和能力给出的伤害、格挡均为固定值。本次刚铺的能力不追溯生效。
  function reward(s, type, old, notes) {
    const upgraded = has(s, 'L02');
    if (upgraded || has(s, 'L01')) {
      const n = upgraded ? 8 : 5;
      if (type === '攻击') {
        const lowest = s.enemies.filter(alive).reduce((a, b) => a.hp <= b.hp ? a : b);
        strike(s, lowest, n);
        notes.push('怀表击中' + lowest.name + ' ' + n);
      } else if (type === '技能') {
        s.block += n;
        notes.push('怀表格挡 ' + n);
      } else {
        notes.push('怀表抽 ' + draw(s, upgraded ? 3 : 2));
      }
    }
    if (!active(s)) return;
    if (s.dates === 2 && has(s, 'L04')) {
      s.energy++;
      notes.push('第二次赴约得 1 能量');
    }
    if (old.U10) {
      s.block += old.U10;
      notes.push('格挡 +' + old.U10);
    }
    if (old.U11) {
      for (const enemy of s.enemies.filter(alive)) strike(s, enemy, old.U11);
      notes.push('全体 ' + old.U11);
    }
    if (!active(s)) return;
    if (s.dates === 1 && old.U12) notes.push('抽 ' + draw(s, old.U12));
    if (s.dates === 1 && old.R06) {
      s.energy += old.R06;
      notes.push('能量 +' + old.R06);
    }
    if (old.R07) {
      s.str += old.R07;
      notes.push('力量 +' + old.R07);
    }
  }

  function plan(s, index, targetIndex) {
    if (!active(s) || !Number.isInteger(index) || !s.hand[index]) return null;
    const key = s.hand[index];
    const card = s.defs[plain(key)];
    const plus = key.endsWith('+');
    const cost = plus ? card.plusCost : card.cost;
    const needsTarget = card.effects.some(([op]) => ['hit', 'weak', 'vuln'].includes(op));
    const target = targetIndex ?? s.enemies.findIndex(alive);
    const validTarget = Number.isInteger(target) && s.enemies[target]?.hp > 0;
    return {
      key, card, plus, cost, needsTarget, target, index, date: s.tick === 2,
      playable: cost <= s.energy && (!needsTarget || validTarget)
    };
  }

  function resolve(s, move) {
    const { key, card, plus, cost, target, index, date } = move;
    const enemy = s.enemies[target];
    const old = { ...s.powers };
    const notes = [card.name + (plus ? '+' : '') + (date ? ' · 赴约' : '')];
    let damage = 0, block = 0;
    // 本牌先离开手牌，等全部结算后再进目标牌堆。洗牌不会把自己抽回。
    s.hand.splice(index, 1);
    s.energy -= cost;
    s.tick = date ? 0 : s.tick + 1;
    if (date) { s.dates++; s.totalDates++; }
    for (const [op, base, upgraded, when] of card.effects) {
      if (!active(s)) break;
      if ((when === 'date' && !date) || (when === 'early' && date)) continue;
      const n = plus ? upgraded : base;
      if (!n) continue;
      switch (op) {
        case 'hit':
        case 'all': {
          for (const victim of op === 'all' ? s.enemies : [enemy]) {
            if (!alive(victim)) continue;
            const hit = Math.floor((n + s.str) * (victim.vuln ? 1.5 : 1));
            if (victim === enemy) damage += hit;
            strike(s, victim, hit);
            notes.push(victim.name + ' ' + hit);
          }
          break;
        }
        case 'block':
          block += n + s.dex;
          s.block += n + s.dex;
          notes.push('格挡 ' + (n + s.dex));
          break;
        case 'draw': notes.push('抽 ' + draw(s, n)); break;
        case 'energy': s.energy += n; notes.push('能量 +' + n); break;
        case 'tick': advance(s, n); notes.push('拨至 ' + s.tick + ' 刻'); break;
        case 'weak':
        case 'vuln':
          if (alive(enemy)) {
            enemy[op] += n;
            setIntent(enemy, s.turn);
            notes.push((op === 'weak' ? '虚弱 ' : '易伤 ') + n);
          }
          break;
        case 'str': s.str += n; notes.push('力量 +' + n); break;
        case 'dex': s.dex += n; notes.push('敏捷 +' + n); break;
        case 'nextDraw': s.nextDraw += n; notes.push('下回合多抽 ' + n); break;
        case 'nextEnergy': s.nextEnergy += n; notes.push('下回合能量 +' + n); break;
        case 'power': s.powers[card.id] = (s.powers[card.id] || 0) + n; break;
        default: throw new Error('无法结算 ' + card.id + ' 的效果 ' + op);
      }
    }
    if (date && active(s)) reward(s, card.type, old, notes);
    const pile = card.type === '能力' ? s.powerCards : card.exhaust ? s.exhaust : s.discard;
    pile.push(key);
    s.log.push(notes.join(' · '));
    return { damage, block };
  }

  function play(s, index, targetIndex) {
    const move = plan(s, index, targetIndex);
    if (!move?.playable) return false;
    resolve(s, move);
    return true;
  }

  function preview(s, index, targetIndex) {
    const move = plan(s, index, targetIndex);
    const view = {
      playable: !!move?.playable, cost: move?.cost ?? 0, date: !!move?.date,
      needsTarget: !!move?.needsTarget, damage: 0, block: 0, tick: s.tick
    };
    if (!move?.playable) return view;
    // 与正式打牌走同一条路径。只拷贝会变的部分，包括每个敌人和随机状态。
    const copy = {
      ...s, hand: [...s.hand], draw: [...s.draw], discard: [...s.discard], exhaust: [...s.exhaust],
      powerCards: [...s.powerCards], powers: { ...s.powers }, log: [],
      enemies: s.enemies.map(enemy => ({ ...enemy }))
    };
    const direct = resolve(copy, move);
    return {
      ...view, ...direct, tick: copy.tick, totalBlock: copy.block - s.block,
      losses: copy.enemies.map((e, i) => s.enemies[i].hp - e.hp),
      energyAfter: copy.energy, summary: copy.log[0]
    };
  }

  function drink(s, index) {
    if (!active(s) || !Number.isInteger(index)) return false;
    switch (s.potions[index]) {
      case 'P01':
        advance(s, 2);
        s.log.push('饮下药水 · 拨至 2 刻 · 抽 ' + draw(s, 1));
        break;
      case 'P02':
        s.block += 12;
        s.nextDraw += 2;
        s.log.push('饮下药水 · 格挡 12 · 下回合多抽 2');
        break;
      default: return false;
    }
    s.potions.splice(index, 1);
    return true;
  }

  function end(s) {
    if (!active(s)) return false;
    const retained = [];
    for (const key of s.hand) {
      (s.defs[plain(key)].retain ? retained : s.discard).push(key);
    }
    s.hand = retained;
    for (const enemy of s.enemies.filter(alive)) {
      const { damage, hits, block } = enemy.intent;
      const before = s.hp;
      enemy.block = block;
      for (let i = 0; i < hits && s.hp > 0; i++) suffer(s, damage);
      const lost = before - s.hp;
      s.log.push(enemy.name + ' · ' + enemy.intent.label + (lost ? ' · 失去 ' + lost + ' 生命' : ' · 完全格挡'));
      if (s.hp === 0) {
        s.status = 'lost';
        return true;
      }
      enemy.weak = Math.max(0, enemy.weak - 1);
      enemy.vuln = Math.max(0, enemy.vuln - 1);
    }
    begin(s);
    return true;
  }

  const Duel = Object.freeze({ starter, opening, start, play, end, drink, preview });
  root.Duel = Duel;
  if (typeof module !== 'undefined' && module.exports) module.exports = Duel;
})(globalThis);
