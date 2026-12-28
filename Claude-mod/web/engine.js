// Claude 大小姐 · 离线试牌。直接使用 design/卡牌设计稿.json 的效果顺序。
(function (root) {
  'use strict';

  const starter = Object.freeze(['B01', 'B01', 'B01', 'B01', 'B02', 'B02', 'B02', 'B02', 'B03', 'B04']);
  const opening = Object.freeze(['B01', 'B04', 'B02', 'B03', 'B01']);
  const encounters = [['bird'], ['black', 'white'], ['clock']];
  // [单段攻击, 段数, 攻击后格挡, 其他意图]。退信只改变寄给自己的部分。
  const foes = {
    bird:  { name: '茶匙发条鸟', hp: 36, moves: [[10], [6, 1, 3], [6, 2]] },
    black: { name: '黑瓷茶壶', hp: 27, moves: [[9], [4, 1, 4], [6, 2]] },
    white: { name: '白瓷茶壶', hp: 24, moves: [[4, 1, 4], [6, 2], [5]] },
    ink:   { name: '黑瓷茶壶', hp: 27, moves: [[9,1,0,{weak:2}], [4,1,4], [6,2]] },
    notary:{ name: '钟楼书记官', hp: 88, moves: [[0,0,0,{buff:2}],
      [4,3,0,{armor:8,vuln:2}], [36,1,0,{fixed:4,str:-1}]] },
    clock: { name: '守夜座钟', hp: 72, moves: [[10, 1, 4], [6, 3], [9, 1, 6], [22]] }
  };
  const plain = id => id.endsWith('+') ? id.slice(0, -1) : id;
  const isSeat = key => plain(key) === 'T01';
  const isWait = (s, key) => s.defs[plain(key)].effects.some(e => e[3] === 'wait');
  const handLimit = 10;
  const watches = Object.freeze({
    L01: Object.freeze({attack:4, skill:5, power:1, once:true, returnFirst:false}),
    L02: Object.freeze({attack:4, skill:5, power:1, once:true, returnFirst:true})
  });
  const alive = enemy => enemy.hp > 0;
  const active = s => s.status === 'playing';
  const has = (s, id) => s.relics.includes(id);
  const advance = (s, amount) => { s.tick = Math.max(0, Math.min(2, s.tick + amount)); };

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
    while (amount-- > 0 && s.hand.length < handLimit) {
      if (!s.draw.length) {
        if (!s.discard.length) break;
        s.firstDiscard = -1;
        s.draw = s.discard;
        s.discard = [];
        shuffle(s);
      }
      s.hand.push(s.draw.shift());
    }
    return s.hand.length - before;
  }

  function intentDamage(e,s) {
    const recipient=e.suspended ? e : s;
    return Math.floor(Math.max(0,e.intent.base+e.str)*(e.weak>0 ? .75 : 1)*(recipient.vuln>0?1.5:1));
  }
  function setIntent(enemy, turn, s) {
    const moves = foes[enemy.id].moves;
    const [base, hits=1, block=0, extras={}] = moves[(turn-1)%moves.length];
    const {weak=0,vuln=0,str=0,fixed=0,buff=0,armor=0}=extras;
    const a=enemy.intent={base,hits,block,weak,vuln,str,fixed,buff,armor};
    a.damage=intentDamage(enemy,s);
    const sent=[], own=[];
    if(armor) own.push('先叠甲 '+armor);
    if(hits) sent.push('攻击 '+a.damage+(hits>1?' × '+hits:''));
    if(fixed) sent.push('固定伤害 '+fixed);
    if(weak) sent.push('虚弱 '+weak);
    if(vuln) sent.push('易伤 '+vuln);
    if(str<0) sent.push('力量 '+str);
    if(sent.length) own.push((enemy.suspended?'退回自身 · ':'')+sent.join(' · '));
    if(block) own.push('格挡 '+block);
    if(buff) own.push('自身力量 +'+buff);
    a.label=own.join(' · ');
  }

  function begin(s) {
    s.turn++;
    s.block = s.nextBlock;
    s.dates = s.tick = s.attacks = s.signed = s.cashed = s.waitPlayed = 0;
    s.dim = false;
    s.firstType = null;
    s.plays = 0;
    s.firstDiscard = -1;
    s.ally.block = s.ally.nextBlock;
    s.ally.nextBlock = 0;
    s.ally.energy = 3;
    s.ally.extraDraw = s.ally.nextDraw;
    s.ally.nextDraw = 0;
    s.energy = 3 + s.nextEnergy;
    if (s.turn === 1 && has(s, 'L03')) advance(s, 1);
    advance(s, (s.powers.R08 || 0) + s.nextTick);
    draw(s, 5 + s.nextDraw);
    if (s.powers.U32) {
      if (s.hand.some(isSeat)) sign(s, s.powers.U32);
      else seat(s, s.powers.U32);
    }
    s.nextEnergy = s.nextDraw = s.nextBlock = s.nextTick = 0;
    for (const enemy of s.enemies) if (alive(enemy)) setIntent(enemy, s.turn, s);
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
    const watchId = relics.includes('L02') ? 'L02' : relics.includes('L01') ? 'L01' : '';
    const s = {
      stage, defs, deck: [...deck], rng: seedNumber(seed),
      status: 'playing', turn: 0, hp, maxHp: 70, energy: 0, block: 0, str: 0, dex: 0, weak: 0, vuln: 0,
      tick: 0, dates: 0, totalDates: 0, nextDraw: 0, nextEnergy: 0,
      relics: [...new Set(relics)].filter(id => id !== 'L01' || !relics.includes('L02')),
      // Custom values are for paired balance measurements with identical decks.
      watch: watchId ? { ...(options.watch || watches[watchId]) } : null,
      potions: [...potions], powers: {}, powerCards: [], created: [],
      nextBlock: 0, nextTick: 0, waitTurns: 0, songLimit:2,
      stats: { watchHits:0, watchDamage:0, watchBlock:0, watchDraw:0, returns:0,
        replayHits:0, replayDamage:0, replayBlock:0, replayDraw:0, secondEnergy:0,
        songs:0, songDamage:0, sung:0, whispered:0, held:0, spoken:0 },
      ally: { block:0, energy:3, nextBlock:0, nextDraw:0, hand:[] },
      hand: [], draw: [...deck], discard: [], exhaust: [], log: [],
      enemies: enemies.map(id => {
        if (!Object.hasOwn(foes, id)) throw new Error('无法识别的对手 ' + id);
        const { name, hp } = foes[id];
        return { id, name, hp, maxHp: hp, block: 0, weak: 0, vuln: 0, str: 0, suspended: false, intent: null };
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

  function seat(s, count, plus = false, notes = []) {
    const n = Math.min(count, handLimit - s.hand.length);
    const key = plus ? 'T01+' : 'T01';
    if (!s.defs.T01 && n) throw Error('牌表缺少座签');
    for (let i = 0; i < n; i++) { s.hand.push(key); s.created.push(key); }
    if (n) notes.push((plus ? '升级座签 +' : '座签 +') + n);
    if (n !== count) notes.push('手满，少收 ' + (count - n) + ' 张签');
    return n;
  }

  function sign(s, count, notes = []) {
    let n = 0;
    for (let i = 0; i < s.hand.length && n < count; i++) {
      if (s.hand[i] === 'T01') { s.hand[i] = 'T01+'; n++; }
    }
    if (n) notes.push('升级座签 ' + n);
  }

  function volley(s, n, notes) {
    for (const enemy of s.enemies.filter(alive)) strike(s, enemy, n);
    notes.push('全体固定伤害 ' + n);
  }

  function delayed(s, op, n, notes) {
    const label = {nextDraw:'多抽 ', nextBlock:'格挡 +', nextEnergy:'能量 +', nextTick:'拨快 '};
    if (!(op in label)) throw new Error('无法结算延迟效果 ' + op);
    s[op] += n;
    notes.push('下回合' + label[op] + n);
  }

  // Trigger only printed Waiting lines. No card movement, payment, ticks or further triggers.
  function waitLine(s, key, via, notes) {
    const c = s.defs[plain(key)];
    if (!active(s) || !isWait(s, key)) return;
    notes.push(c.name + ' · 等候');
    s.stats[via]++;
    for (const [op, base, up, gate] of c.effects) {
      if (gate !== 'wait' || !active(s)) continue;
      const n = key.endsWith('+') ? up : base;
      if (op === 'guard') { s.block += n; notes.push('固定格挡 ' + n); }
      else if (op === 'volley') volley(s, n, notes);
      else if (op === 'seat') seat(s, n, false, notes);
      else delayed(s, op, n, notes);
    }
  }

  function chorus(s, via, notes) {
    // A card created by this chorus cannot join its own chorus.
    const snapshot = s.hand.filter(k => isWait(s, k))
      .slice(0,via==='sung' ? s.songLimit : handLimit);
    for (const key of snapshot) waitLine(s, key, via, notes);
    return snapshot.length;
  }

  function baseReward(s, type, rules, notes, replay = false) {
    const label = replay ? '掌声' : '怀表', k = replay ? 'replay' : 'watch';
    s.stats[k+'Hits']++;
    if (type === '攻击') {
      const target = s.enemies.filter(alive).reduce((a,b) => a.hp <= b.hp ? a : b);
      strike(s, target, rules.attack);
      s.stats[k+'Damage'] += rules.attack;
      notes.push(label + '追击' + target.name + ' ' + rules.attack);
    } else if (type === '技能') {
      s.block += rules.skill;
      s.stats[k+'Block'] += rules.skill;
      notes.push(label + '格挡 ' + rules.skill);
    } else if (type === '能力') {
      const n = draw(s, rules.power);
      s.stats[k+'Draw'] += n;
      notes.push(label + '抽 ' + n);
    }
  }

  // Resolve the watch first, then relics, ordinary powers, then the nightingale.
  // All powers are read from before the play, even if the card was itself a Power.
  function reward(s, type, old, notes) {
    const first = s.dates === 1;
    if (first) s.firstType = type;
    if (s.watch && (first || !s.watch.once)) {
      baseReward(s, type, s.watch, notes);
      if (active(s) && s.watch.returnFirst && s.firstDiscard >= 0 && s.hand.length < handLimit) {
        const [firstCard] = s.discard.splice(s.firstDiscard, 1);
        s.firstDiscard = -1;
        s.hand.push(firstCard);
        s.stats.returns++;
        notes.push('请回' + s.defs[plain(firstCard)].name);
      }
    }
    if (!active(s)) return;
    if (s.dates === 2 && has(s, 'L04')) {
      s.energy++; s.stats.secondEnergy++;
      notes.push('第二次赴约得 1 能量');
    }
    if (old.U10) { s.block += old.U10; notes.push('留座 +' + old.U10); }
    if (old.U11) volley(s, old.U11, notes);
    if (!active(s)) return;
    if (first && old.U12) notes.push('续杯抽 ' + draw(s, old.U12));
    if (first && old.R06) { s.energy += old.R06; notes.push('返场能量 +' + old.R06); }
    if (old.R07) { s.str += old.R07; notes.push('力量 +' + old.R07); }
    if (first && old.R22) {
      if (type !== '技能') { s.block += old.R22; notes.push('舞会格挡 ' + old.R22); }
      if (type !== '攻击') volley(s, old.R22, notes);
    }
    if (!active(s)) return;
    if (s.dates === 2 && old.R24 && s.firstType) {
      for (let i = 0; i < old.R24 && active(s); i++)
        baseReward(s, s.firstType, watches.L01, notes, true);
    }
    if (first && old.A02 && active(s)) seat(s, old.A02, false, notes);
    if (first && old.R26 && active(s)) {
      s.stats.songs++; s.stats.songDamage += old.R26;
      notes.push('夜莺歌唱');
      volley(s, old.R26, notes);
      if (active(s)) chorus(s, 'sung', notes);
    }
  }

  function plan(s, index, targetIndex) {
    if (!active(s) || !Number.isInteger(index) || !s.hand[index]) return null;
    const key = s.hand[index];
    const card = s.defs[plain(key)];
    const plus = key.endsWith('+');
    const cost = plus ? card.plusCost : card.cost;
    const needsTarget = card.effects.some(([op]) => ['hit', 'weak', 'vuln', 'suspend'].includes(op));
    const target = targetIndex ?? s.enemies.findIndex(alive);
    const validTarget = Number.isInteger(target) && s.enemies[target]?.hp > 0;
    return {
      key, card, plus, cost, needsTarget, target, index, date: s.tick === 2,
      playable: cost <= s.energy && (!needsTarget || validTarget)
    };
  }

  function resolve(s, move) {
    const { key, card, plus, cost, target, index, date } = move;
    const enemy = s.enemies[target], old = { ...s.powers };
    const notes = [card.name + (plus ? '+' : '') + (date ? ' · 赴约' : '')];
    let damage = 0, block = 0;
    s.hand.splice(index, 1);
    s.energy -= cost;
    s.plays++;
    const seats = s.hand.filter(isSeat).length;
    const waiting = s.hand.filter(k => isWait(s, k)).length;
    const state = { date, early: !date, zero:s.tick === 0, one:s.tick === 1, notOne:s.tick !== 1,
      guarded:s.block > 0, weakTarget:enemy?.weak > 0, notWeak:!enemy?.weak,
      has:seats > 0, empty:!seats, cash:false, late:s.dates > 0, again:date && s.dates > 0, wait:false };
    const amount = op => card.effects.find(e => e[0] === op)?.[plus ? 2 : 1] || 0;
    s.tick = date ? 0 : s.tick + 1;
    if (date) { s.dates++; s.totalDates++; }
    if (card.type === '攻击') s.attacks++;
    if (card.id === 'T01') s.signed++;
    if (isWait(s, key)) s.waitPlayed++;
    for (const [op, normal, upgraded, gate] of card.effects) {
      if (!active(s)) break;
      if (gate === 'cash' && !state.cash && seats) {
        const pos = s.hand.includes('T01') ? s.hand.indexOf('T01') : s.hand.indexOf('T01+');
        if (pos >= 0) {
          const [paid] = s.hand.splice(pos, 1);
          s.exhaust.push(paid); state.cash = true; s.cashed++;
          notes.push('收签');
        }
      }
      if (gate && !Object.hasOwn(state, gate)) throw Error('未知条件 ' + gate);
      if (gate && !state[gate]) continue;
      let n = plus ? upgraded : normal;
      if (!n) continue;
      switch (op) {
        case 'hit':
        case 'echoSeat':
        case 'all': {
          if (op === 'hit') n += amount('vigil') * Math.min(s.waitTurns, 4);
          const times = op === 'echoSeat' ? Math.min(3, seats) : 1;
          for (let i = 0; i < times; i++) for (const victim of op === 'all' ? s.enemies : [enemy]) {
            if (!alive(victim)) continue;
            const hit = Math.max(0, Math.floor((n + s.str) * (s.weak>0 ? .75 : 1) * (victim.vuln ? 1.5 : 1)));
            if (victim === enemy) damage += hit;
            strike(s, victim, hit);
            notes.push(victim.name + ' ' + hit);
          }
          break;
        }
        case 'vigil': case 'lined': break; // These modify a single hit/block above or below.
        case 'block': {
          const gain = Math.max(0, n + amount('lined') * Math.min(2, waiting) + s.dex);
          block += gain; s.block += gain;
          notes.push('格挡 ' + gain);
          break;
        }
        case 'draw': notes.push('抽 ' + draw(s, n)); break;
        case 'energy': s.energy += n; notes.push('能量 +' + n); break;
        case 'tick':
        case 'rewind': advance(s, op === 'tick' ? n : -n); notes.push('拨至 ' + s.tick + ' 刻'); break;
        case 'seat': case 'seatPlus': seat(s, n, op === 'seatPlus', notes); break;
        case 'sign': sign(s, n, notes); break;
        case 'dim': s.dim = true; notes.push('一刻留灯'); break;
        case 'rescue':
          for (let i=s.exhaust.length-1;i>=0 && n>0 && s.hand.length<handLimit;i--) {
            if (!isSeat(s.exhaust[i])) continue;
            s.hand.push(s.exhaust.splice(i,1)[0]); n--; notes.push('取回消耗的座签');
          }
          break;
        case 'recallWait': {
          for (let i=s.discard.length-1; i>=0 && n>0 && s.hand.length<handLimit; i--) {
            if (!isWait(s, s.discard[i])) continue;
            if (s.firstDiscard === i) s.firstDiscard = -1;
            else if (s.firstDiscard > i) s.firstDiscard--;
            const [found] = s.discard.splice(i,1);
            s.hand.push(found); n--;
            notes.push('取回' + s.defs[plain(found)].name);
          }
          break;
        }
        case 'extend':
          if (alive(enemy)) {
            if (enemy.weak) enemy.weak += n;
            if (enemy.vuln) enemy.vuln += n;
            setIntent(enemy, s.turn, s);
            if (enemy.weak || enemy.vuln) notes.push('延长减益 ' + n);
          }
          break;
        case 'whisper':
          for (const k of s.hand.filter(k=>isWait(s,k)).slice(0,n)) waitLine(s,k,'whispered',notes);
          break;
        case 'weakHigh': {
          const high=s.enemies.filter(alive).reduce((a,b)=>a.hp>=b.hp?a:b);
          high.weak+=n; setIntent(high, s.turn, s); notes.push(high.name+'虚弱 '+n);
          break;
        }
        case 'friendsDraw': s.ally.nextDraw += n; notes.push('同伴下回合多抽 ' + n); break;
        case 'suspend':
          enemy.suspended = true; setIntent(enemy, s.turn, s);
          notes.push(enemy.name + ' · 本轮退回寄给你的伤害与减益'); break;
        case 'weak': case 'weakAll': case 'weakOthers':
        case 'vuln': case 'guestVuln': {
          const kind = op.startsWith('weak') ? 'weak' : 'vuln';
          const targets = op === 'weakAll' || op === 'weakOthers' ? s.enemies : [enemy];
          if (op === 'guestVuln') n *= Math.min(3, seats);
          for (const victim of targets) {
            if (!alive(victim) || (op === 'weakOthers' && victim === enemy) || !n) continue;
            victim[kind] += n;
            setIntent(victim, s.turn, s);
            notes.push(victim.name + (kind === 'weak' ? '虚弱 ' : '易伤 ') + n);
          }
          break;
        }
        case 'str': s.str += n; notes.push('力量 +' + n); break;
        case 'dex': s.dex += n; notes.push('敏捷 +' + n); break;
        case 'nextDraw': case 'nextEnergy': case 'nextBlock': case 'nextTick': delayed(s, op, n, notes); break;
        case 'power': s.powers[card.id] = (s.powers[card.id] || 0) + n; notes.push('能力生效'); break;
        case 'allyBlock': s.ally.block += n; notes.push('同伴格挡 +' + n); break;
        case 'allyNextBlock': s.ally.nextBlock += n; notes.push('同伴下回合格挡 +' + n); break;
        case 'allyEnergy': s.ally.energy += n; notes.push('同伴能量 +' + n); break;
        case 'allySeat':
          n = Math.min(n, handLimit-s.ally.hand.length);
          s.ally.hand.push(...Array(n).fill('T01')); notes.push('同伴座签 +' + n); break;
        default: throw new Error('无法结算 ' + card.id + ' 的效果 ' + op);
      }
    }
    if (date && active(s)) reward(s, card.type, old, notes);
    if (active(s) && state.cash) {
      if (old.U34 && s.cashed === 1) notes.push('折痕抽 ' + draw(s, old.U34));
      if (old.A02) { s.str += old.A02; notes.push('名册力量 +' + old.A02); }
    }
    if (active(s) && card.id === 'T01' && s.signed === 1 && old.U31) volley(s, old.U31, notes);
    if (active(s) && card.type === '攻击' && s.attacks === 1 && !date && old.U35) {
      s.block += old.U35; notes.push('目不斜视格挡 ' + old.U35);
    }
    if (active(s) && s.waitPlayed === 1 && isWait(s, key) && old.R25) {
      for (let i=0; i<old.R25; i++) waitLine(s, key, 'spoken', notes);
    }
    const pile = card.type === '能力' ? s.powerCards : card.exhaust ? s.exhaust : s.discard;
    // Remember the actual first card, never an identical copy left over from another turn.
    if (s.plays===1 && pile===s.discard && !s.dates) s.firstDiscard = pile.length;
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

  function fork(s) {
    return {
      ...s, hand: [...s.hand], draw: [...s.draw], discard: [...s.discard], exhaust: [...s.exhaust],
      powerCards: [...s.powerCards], powers: { ...s.powers }, log: [], created: [...s.created],
      stats: {...s.stats}, potions: [...s.potions], ally: {...s.ally, hand: [...s.ally.hand]},
      enemies: s.enemies.map(enemy => ({ ...enemy, intent:{...enemy.intent} }))
    };
  }

  function preview(s, index, targetIndex) {
    const move = plan(s, index, targetIndex);
    const view = {
      playable: !!move?.playable, cost: move?.cost ?? 0, date: !!move?.date,
      needsTarget: !!move?.needsTarget, damage: 0, block: 0, tick: s.tick
    };
    if (!move?.playable) return view;
    const copy = fork(s);
    const direct = resolve(copy, move);
    return {
      ...view, ...direct, tick: copy.tick, totalBlock: copy.block - s.block,
      losses: copy.enemies.map((e, i) => s.enemies[i].hp - e.hp),
      energyAfter: copy.energy, handAfter:copy.hand, nextDraw:copy.nextDraw,
      nextEnergy:copy.nextEnergy, nextBlock:copy.nextBlock, stats:copy.stats, summary: copy.log[0]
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

  function closeHand(s) {
    const notes = ['收手 · ' + s.tick + ' 刻'];
    const two = s.tick === 2;
    if (two) s.waitTurns++;
    const count = two || (s.tick === 1 && s.dim) ? chorus(s, 'held', notes) : 0;
    if (active(s) && two) {
      if (s.powers.U30) delayed(s, 'nextDraw', s.powers.U30, notes);
      if (s.powers.U33) { s.block += s.powers.U33; notes.push('门廊灯格挡 ' + s.powers.U33); }
      if (s.powers.R23 && count) delayed(s, 'nextEnergy', s.powers.R23, notes);
    }
    if (!count) notes.push('无人等候');
    s.log.push(notes.join(' · '));
    return count;
  }

  // Return to sender before mitigation. Resolve every hit exactly once. No
  // spillback on lethal and no changes to the issuer's shield or self-buffs.
  // The table models Weak, Vulnerable and Strength loss as concrete examples.
  function enemyPhase(s) {
    const sent=[],received=[];
    const hadWeak=s.weak>0, hadVuln=s.vuln>0;
    let attack=0;
    for (const enemy of s.enemies) {
      if(!active(s)) break;
      if(!alive(enemy)) continue;
      const a=enemy.intent, back=enemy.suspended, who=back?enemy:s;
      enemy.block=a.armor;
      const hp=who.hp, shield=who.block, amounts=[], debuffs=[];
      const apply=n=>{
        if (!active(s) || !alive(enemy) || !alive(who)) return;
        amounts.push(n);
        if(back) strike(s,enemy,n);
        else {
          attack+=n;
          suffer(s,n);
          if(!s.hp)s.status='lost';
        }
      };
      for(let hit=0;hit<a.hits;hit++) apply(intentDamage(enemy,s));
      if (a.fixed) apply(a.fixed);
      if (alive(enemy) && active(s)) {
        if(a.weak) {who.weak+=a.weak;debuffs.push('虚弱 '+a.weak)}
        if(a.vuln) {who.vuln+=a.vuln;debuffs.push('易伤 '+a.vuln)}
        if(a.str<0) {who.str+=a.str;debuffs.push('力量 '+a.str)}
      }
      const lost=hp-who.hp;
      const event={name:enemy.name,amounts,lost,blocked:shield-who.block,debuffs,
        armor:a.armor,postBlock:0,buff:0};
      if(alive(enemy)&&active(s)){
        enemy.block+=a.block; enemy.str+=a.buff;
        event.postBlock=a.block; event.buff=a.buff;
      }
      if(amounts.length || debuffs.length) (back?sent:received).push(event);
      const result=back ? '退回自身，实际掉血 '+lost : (lost?'你失去 '+lost+' 生命':amounts.length?'完全格挡':'');
      s.log.push([enemy.name,a.label,amounts.length||debuffs.length?result:''].filter(Boolean).join(' · '));
      enemy.weak=Math.max(0,enemy.weak-1);
      enemy.vuln=Math.max(0,enemy.vuln-1);
    }
    for(const e of s.enemies)e.suspended=false;
    if(hadWeak)s.weak--;
    if(hadVuln)s.vuln--;
    return {sent,received,attack};
  }

  function previewEnd(s) {
    if (!active(s)) return null;
    const copy=fork(s),count=closeHand(copy);
    const block=copy.block, wonOnWait=!active(copy);
    const resolved=enemyPhase(copy);
    return {count,summary:copy.log[0],block,...resolved,lost:s.hp-copy.hp,
      damage:copy.enemies.map((e,i)=>s.enemies[i].hp-e.hp),
      nextDraw:copy.nextDraw,nextEnergy:copy.nextEnergy,nextTick:copy.nextTick,nextBlock:copy.nextBlock,
      won:copy.status==='won',wonOnWait};
  }

  function end(s) {
    if (!active(s)) return false;
    closeHand(s);
    if (!active(s)) return true;
    const retained=[];
    for (const key of s.hand) {
      const def=s.defs[plain(key)];
      (def.retain || (key.endsWith('+')&&def.plusRetain) ? retained : s.discard).push(key);
    }
    s.hand=retained;
    s.lastReturn=enemyPhase(s).sent;
    if(active(s))begin(s);
    return true;
  }

  const Duel = Object.freeze({ starter, opening, start, play, end, drink, preview, previewEnd, fork, watches });
  root.Duel = Duel;
  if (typeof module !== 'undefined' && module.exports) module.exports = Duel;
})(globalThis);
