/* 留白 · 本地木偶训练场。标识和文字取自设计数据，结算细则见 ENGINE.md。 */
(function () {
  'use strict';

  const ATTACK = '攻击', SKILL = '技能', POWER = '能力';
  const LIMIT = 10;
  const STANDARD = ['B01', 'B01', 'B01', 'B01', 'B02', 'B02', 'B02', 'B02', 'B03', 'B04'];
  const ITEM_NAMES = {
    L01: '六瓣结', L02: '双生龙结', L03: '蜕下的尾尖', L04: '褪色书签', L05: '小银秤',
    L06: '逆水梭', L07: '两面印', L08: '空心龙角', L09: '压信石', L10: '半张船票',
    P01: '鳞光露', P02: '倒流沙', P03: '明日酿', 开信刀: '开信刀', 棱彩宝石: '棱彩宝石'
  };
  const EXTRA = {
    INJURY: ['受伤', '诅咒', '无法打出。'],
    WOUND: ['伤口', '状态', '无法打出。'],
    DAZED: ['晕眩', '状态', '虚无。无法打出。'],
    DECAY: ['腐朽', '诅咒', '无法打出。回合结束时若仍在手牌，受到2点伤害。'],
    SHRUG: ['耸肩无视', SKILL, '获得8点格挡。抽1张牌。', '获得11点格挡。抽1张牌。']
  };
  const AREA = ['C02', 'U02', 'U06', 'U19', 'R03', 'R04', 'R07', 'R15'];
  const SUPPORT = ['M01', 'M02', 'M05'];
  const copy = obj => JSON.parse(JSON.stringify(obj));
  const own = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);
  const requireThat = (ok, message) => { if (!ok) throw new Error(message); };
  const has = (s, id) => s.relics.includes(id);
  const hasKnot = s => has(s, 'L01') || has(s, 'L02') || power(s, 'R26') > 0;
  const active = s => s.status === 'playing';
  const live = s => s.enemies.filter(e => e.hp > 0);
  const lowest = s => live(s).reduce((best, e) => !best || e.hp < best.hp ? e : best, null);
  const info = (s, uid) => s.defs[s.cards[uid].key];
  const name = (s, uid) => info(s, uid).name;
  const base = (s, uid) => info(s, uid).baseCost;
  const ethereal = (s, uid) => info(s, uid).ethereal || s.cards[uid].echo;
  const selfExhaust = (s, uid) => s.cards[uid].echo || (info(s, uid).exhaust && !s.cards[uid].noExhaust);
  const keeps = (s, uid) => !ethereal(s, uid) && (info(s, uid).retained || s.cards[uid].keep);
  const qualifying = type => type === ATTACK || type === SKILL;
  const counters = () => ({ plays: 0, attacks: 0, skills: 0, exhausts: 0, discards: 0, damage: 0 });
  const nextTurn = () => ({ energy: 0, draw: 0, block: 0, keepBlock: false, retain: [] });

  function integer(n, label, min = 0, max = 1e6) {
    requireThat(Number.isSafeInteger(n) && n >= min && n <= max, label + '须为 ' + min + ' 至 ' + max + ' 的整数。');
    return n;
  }

  function counted(s, key, amount = 1) {
    s.stats[key] += amount;
    s.total[key] += amount;
    return s.stats[key];
  }

  function note(s, text) {
    s.log.push(text);
    if (s.log.length > 180) s.log.shift();
  }

  function event(s, type, data = {}) { s.events.push({ type, ...data }); }

  // 仅为可重复的洗牌、塞牌和随机攻击。绝不依赖页面全局随机状态。
  function seedNumber(seed) {
    if (Number.isSafeInteger(seed)) return seed >>> 0;
    requireThat(typeof seed === 'string', '种子须为整数或字符串。');
    let v = 2166136261;
    for (const ch of seed) v = Math.imul(v ^ ch.codePointAt(0), 16777619);
    return v >>> 0;
  }

  function rand(s, n) {
    s.rng = (s.rng + 0x6D2B79F5) >>> 0;
    let x = s.rng;
    x = Math.imul(x ^ x >>> 15, x | 1);
    x ^= x + Math.imul(x ^ x >>> 7, x | 61);
    return Math.floor(((x ^ x >>> 14) >>> 0) / 4294967296 * n);
  }

  function shuffle(s, zone) {
    for (let i = zone.length - 1; i > 0; --i) {
      const j = rand(s, i + 1);
      [zone[i], zone[j]] = [zone[j], zone[i]];
    }
  }

  function remove(zone, uid) {
    const at = zone.indexOf(uid);
    requireThat(at !== -1, '这张牌已经离开了原来的位置。');
    zone.splice(at, 1);
  }

  function targetMode(id, type) {
    if (SUPPORT.includes(id)) return 'ally';
    if (AREA.includes(id)) return 'all';
    if (id === 'U13') return 'random';
    if (type === ATTACK || id === 'C12' || id === 'U27') return 'enemy';
    return 'self';
  }

  function definition(row, plus) {
    let { id, name, type, text, cost, keywords } = row;
    if (plus) { name += '+'; text = row.plus; cost = row.costPlus; }
    return {
      id, plus, name, type, text, end: row.end || null, endIfAttack: row.endIfAttack || null, baseCost: cost, target: targetMode(id, type),
      ethereal: keywords.includes('虚无'), retained: keywords.includes('保留'), exhaust: keywords.includes('消耗')
    };
  }

  function extraRow(id) {
    const [name, type, text, plus] = EXTRA[id];
    const cost = id === 'SHRUG' ? 1 : null;
    return { id, name, type, cost, costPlus: cost, text, plus, keywords: id === 'DAZED' ? ['虚无'] : [] };
  }

  // 每个 uid 只属于一个区域。执行中的牌放在 resolving，抽弃洗均不会误取。
  function instance(s, key, options = {}) {
    requireThat(own(s.defs, key), '找不到牌 ' + key + '。');
    const uid = ++s.serial;
    s.cards[uid] = {
      uid, key, discount: 0, keep: false, carried: false, growth: options.growth || 0,
      echo: !!options.echo, noExhaust: !!options.noExhaust
    };
    return uid;
  }

  function prepareDeck(deck) {
    if (Array.isArray(deck)) return { cards: deck, relics: ['L01'] };
    requireThat(deck && Array.isArray(deck.cards), '请提供牌号数组或一条样例牌组。');
    const plus = (deck.plus || []).slice();
    const cards = deck.cards.map(id => {
      const i = plus.indexOf(id);
      if (i < 0) return id;
      plus.splice(i, 1);
      return id + '+';
    });
    if (deck.extra) {
      if (deck.extra === '受伤×1') cards.push('INJURY');
      else if (deck.extra === '铁甲战士的耸肩无视×1') cards.push('SHRUG');
      else throw new Error('未识别的样例额外牌：' + deck.extra);
    }
    const relics = deck.relic ? deck.relic.split(/[、，,]/) : ['L01'];
    return { cards, relics };
  }

  function itemIds(values, kind) {
    requireThat(Array.isArray(values), '请用列表指定遗物和药水。');
    return values.map(value => {
      const id = Object.keys(ITEM_NAMES).find(k => k === value || ITEM_NAMES[k] === value);
      requireThat(id && (id.startsWith('P') === (kind === '药水')), '无法使用' + kind + ' ' + value + '。');
      return id;
    });
  }

  function makeEnemies(opts) {
    const raw = opts.enemies ?? 1;
    const n = integer(Array.isArray(raw) ? raw.length : raw, '木偶数量', 1, 3);
    const defaultHp = [0, 100, 54, 36][n];
    const patterns = [
      [], [[10, 1], [5, 3], [16, 1], [4, 2]],
      [[6, 1], [3, 2], [9, 1], [4, 1]],
      [[4, 1], [2, 2], [6, 1], [3, 1]]
    ][n];
    const dummies = ['枫木偶', '松木偶', '桦木偶'];
    return Array.from({ length: n }, (_, id) => {
      const cfg = Array.isArray(raw) ? raw[id] : {};
      requireThat(cfg && typeof cfg === 'object', '木偶配置须为对象。');
      const maxHp = integer(cfg.maxHp ?? cfg.hp ?? opts.enemyHp ?? defaultHp, '木偶生命上限', 1);
      let intents = cfg.intents;
      if (!intents) intents = patterns.map((_, i) => {
        const [damage, hits] = patterns[(i + id) % patterns.length];
        return { damage, hits };
      });
      requireThat(Array.isArray(intents) && intents.length, '至少给木偶一种意图。');
      return {
        id, name: String(cfg.name || dummies[id]), hp: integer(cfg.hp ?? maxHp, '木偶生命', 1, maxHp), maxHp,
        block: integer(cfg.block ?? 0, '木偶格挡'), strength: integer(cfg.strength ?? 0, '木偶力量', -1e6),
        weak: integer(cfg.weak ?? 0, '虚弱'), vulnerable: integer(cfg.vulnerable ?? 0, '易伤'),
        artifact: integer(cfg.artifact ?? opts.artifact ?? 0, '人工制品'), temporary: 0, mark: 0, marks: [],
        rage: integer(cfg.rage ?? 0, '木偶每张技能的力量', 0, 99),
        intents: intents.map(i => ({ damage: integer(i.damage, '意图伤害'), hits: integer(i.hits ?? 1, '意图段数', 1, 100) }))
      };
    });
  }

  function create(cardsArray, opts = {}) {
    requireThat(Array.isArray(cardsArray), '缺少卡牌设计数据。');
    const rows = new Map(cardsArray.map(row => [row.id, row]));
    for (const id of Object.keys(EXTRA)) rows.set(id, extraRow(id));
    const setup = prepareDeck(opts.deck ?? STANDARD);
    let relics = Array.from(new Set(itemIds(opts.relics ?? setup.relics, '遗物')));
    if (relics.includes('L02')) relics = relics.filter(id => id !== 'L01');
    const maxHp = integer(opts.maxHp ?? 72, '生命上限', 1);
    const s = {
      version: 1, status: 'playing', seed: opts.seed ?? 1, rng: seedNumber(opts.seed ?? 1),
      defs: {}, cards: {}, serial: 0, turn: 0, hp: integer(opts.hp ?? maxHp, '生命', 1, maxHp), maxHp,
      baseEnergy: integer(opts.energy ?? 3, '基础能量') + Number(relics.includes('棱彩宝石')),
      baseDraw: integer(opts.draw ?? 5, '基础抽数', 0, LIMIT), noDraw: !!opts.noDraw,
      maxPlays: integer(opts.maxPlays ?? 0, '出牌上限'), energy: 0, block: integer(opts.block ?? 0, '格挡'),
      strength: integer(opts.strength ?? 0, '力量', -1e6), dexterity: integer(opts.dexterity ?? 0, '敏捷', -1e6),
      hand: [], draw: [], discard: [], exhaust: [], powers: [], resolving: [], next: nextTurn(),
      relics, potions: itemIds(opts.potions ?? ['P01', 'P02', 'P03'], '药水'),
      enemies: makeEnemies(opts), ally: null, knot: null, opened: 0, continues: 0, pivots: 0, response: null, responseKnot: null,
      finishUid: null, bookUid: null, ticketFlipped: false,
      stats: counters(), total: counters(), flags: {}, once: {}, log: [], events: [], pending: null
    };

    // 只装载本局会出现的定义，让每一步撤销快照保持小巧。
    function loadKey(key) {
      if (own(s.defs, key)) return;
      requireThat(typeof key === 'string', '牌号须为字符串。');
      const plus = key.endsWith('+');
      const id = plus ? key.slice(0, -1) : key;
      const row = rows.get(id);
      requireThat(row && (!plus || row.plus), '找不到牌 ' + key + '。');
      s.defs[key] = definition(row, plus);
    }
    for (const key of ['T01', 'T01+', 'DAZED']) loadKey(key);
    function seedZone(list) {
      requireThat(Array.isArray(list), '请用数组指定牌堆。');
      return list.map(item => {
        const rec = typeof item === 'string' ? { id: item } : item;
        requireThat(rec && typeof rec.id === 'string', '请传入牌号或牌实例设置。');
        const key = rec.id + (rec.plus && !rec.id.endsWith('+') ? '+' : '');
        loadKey(key);
        requireThat(!rec.noExhaust || s.defs[key].exhaust, '灵魂之力只能移除牌上原有的消耗。');
        return instance(s, key, { noExhaust: rec.noExhaust });
      });
    }
    s.draw = seedZone(setup.cards);
    s.discard = seedZone(opts.discard ?? []);
    s.exhaust = seedZone(opts.exhaust ?? []);
    for (const uid of seedZone(opts.powers ?? [])) {
      requireThat(info(s, uid).type === POWER, '预置能力区只能放能力牌。');
      enterPower(s, uid);
    }
    const enableAlly = opts.ally ?? Object.values(s.defs).some(row => row.id.startsWith('M'));
    if (enableAlly) s.ally = { block: 0, draw: 0, energy: 0, nextDraw: 0, nextEnergy: 0, acted: false };
    if (opts.knot != null) {
      requireThat(['爪', '翼'].includes(opts.knot) && hasKnot(s), '预设旧结需要六瓣结、双生龙结或白龙形态，且只能设爪或翼。');
      s.knot = opts.knot;
    }
    if (opts.shuffle !== false) shuffle(s, s.draw);
    beginTurn(s, null);
    settle(s);
    return s;
  }

  // 多层能力共享同一触发点，按各自实际升级状况加总数值。
  function power(s, id, normal = 1, upgraded = normal, exclude = null) {
    let value = 0;
    for (const uid of s.powers) {
      const row = info(s, uid);
      if (uid !== exclude && row.id === id) value += row.plus ? upgraded : normal;
    }
    return value;
  }

  function enterPower(s, uid) {
    // 同名牌分开记入场时点。同一实例离场再打也从头计数。
    if (info(s, uid).id === 'R26') s.cards[uid].dragonStart = s.opened;
    s.powers.push(uid);
  }

  // 下一次真实解结，两种结果只兑现一种。当前解结前调用，故需把本次也算入。
  function dragonForecast(s) {
    let hit = 0, block = 0;
    for (const uid of s.powers) {
      const { id, plus } = info(s, uid);
      if (id !== 'R26') continue;
      const n = s.opened - s.cards[uid].dragonStart + 1;
      hit += n * (plus ? 4 : 3);
      block += n * (plus ? 3 : 2);
    }
    return { hit, block };
  }

  function once(s, flag) {
    if (s.flags[flag]) return false;
    s.flags[flag] = true;
    return true;
  }

  function cost(s, uid) {
    const c = s.cards[uid], n = base(s, uid);
    if (typeof n !== 'number') return n;
    return c.echo ? 0 : Math.max(0, n - c.discount);
  }

  function reasonCard(s, uid, auto = false) {
    const row = info(s, uid);
    if (!active(s)) return '训练已结束。';
    if (s.pending) return '请先完成当前选择。';
    if (!auto && !s.hand.includes(uid)) return '此牌不在手中。';
    if (s.maxPlays && s.stats.plays >= s.maxPlays) return '本回合已达出牌上限。';
    if (row.baseCost == null) return '这张牌无法打出。';
    if (row.id.startsWith('M') && !s.ally) return '需要开启伙伴替身。';
    if (!auto && typeof cost(s, uid) === 'number' && cost(s, uid) > s.energy) return '能量不足。';
    return '';
  }

  function reasonPotion(s, id) {
    if (!active(s)) return '训练已结束。';
    if (s.pending) return '请先完成当前选择。';
    if (id === 'P02') {
      if (s.hand.length === LIMIT) return '手牌已满。';
      if (!s.discard.length) return '弃牌堆中没有牌。';
    }
    return '';
  }

  function intent(s, e) {
    if (!e.hp) return { damage: 0, hits: 0, total: 0, text: '已倒下' };
    const plan = e.intents[(s.turn - 1) % e.intents.length];
    const raw = plan.damage ? Math.max(0, plan.damage + e.strength + e.temporary) : 0;
    const damage = Math.floor(raw * (e.weak ? 0.75 : 1));
    const hits = plan.hits;
    const text = !plan.damage ? '停手' : '攻击 ' + damage + (hits > 1 ? ' × ' + hits : '');
    return { damage, hits, total: damage * hits, text };
  }

  function finishKnot(s) {
    if (!hasKnot(s)) return null;
    if (!s.finishUid) return power(s, 'R26') ? '爪' : null;
    const row = info(s, s.finishUid);
    if (row.endIfAttack && s.flags.topAttack) return row.endIfAttack;
    return row.end || (row.type === ATTACK ? '爪' : '翼');
  }

  function forecast(s) {
    if (!active(s)) return { energy: 0, draw: 0, block: 0, keepBlock: false };
    const last = s.finishUid ? info(s, s.finishUid) : null;
    const end = last?.id;
    const retained = s.hand.some(uid => keeps(s, uid));
    const ethereals = s.hand.filter(uid => ethereal(s, uid)).length;
    return {
      energy: Math.max(0, s.baseEnergy + s.next.energy + Number(end === 'R05' || end === 'C17')),
      draw: Math.max(0, s.baseDraw + s.next.draw + Number(end === 'C15') + (end === 'C19' ? (last.plus ? 2 : 1) : 0)),
      block: s.next.block + (end === 'U16' ? (last.plus ? 11 : 8) : 0) + (retained ? power(s, 'U32', 5, 8) : 0)
        + Math.min(12, s.exhaust.length + ethereals) * power(s, 'R18'),
      keepBlock: s.next.keepBlock
    };
  }

  function cardView(s, uid) {
    const row = info(s, uid), c = s.cards[uid];
    let text = row.text;
    if (c.noExhaust) text = text.replace('消耗。', '');
    if (c.echo) {
      if (!row.ethereal) text = '虚无。' + text;
      if (!row.exhaust || c.noExhaust) text += '消耗。';
    }
    if (row.id === 'U07' && c.growth) text = text.replace(/造成\d+点/, '造成' + ((row.plus ? 11 : 8) + c.growth) + '点');
    const reason = reasonCard(s, uid);
    return {
      uid, id: row.id, plus: row.plus, name: row.name, type: row.type, target: row.target, text,
      cost: cost(s, uid), baseCost: row.baseCost, playable: !reason, reason,
      retained: keeps(s, uid), carried: c.carried, ethereal: ethereal(s, uid),
      exhaust: selfExhaust(s, uid), echo: c.echo, growth: c.growth, noExhaust: c.noExhaust
    };
  }

  function view(s) {
    const cards = zone => zone.map(uid => cardView(s, uid));
    const powers = [];
    for (const uid of s.powers) {
      const { id, name, text, plus } = info(s, uid);
      const held = powers.find(p => p.id === id && p.plus === plus);
      if (held) ++held.value;
      else powers.push({ id, name, text, plus, value: 1 });
    }
    const enemies = s.enemies.map(e => ({
      id: e.id, name: e.name, hp: e.hp, maxHp: e.maxHp, block: e.block,
      strength: e.strength + e.temporary, temporary: e.temporary,
      weak: e.weak, vulnerable: e.vulnerable, artifact: e.artifact, rage: e.rage, mark: e.mark, intent: intent(s, e)
    }));
    const potions = s.potions.map((id, index) => {
      const reason = reasonPotion(s, id);
      const overflow = id === 'P01' ? Math.max(0, s.hand.length + 2 - LIMIT) : 0;
      return { id, name: ITEM_NAMES[id], index, playable: !reason, reason, overflow };
    });
    const ready = active(s) && !s.pending;
    let pending = null;
    if (s.pending) {
      const { kind, title, min, max, ids, peek } = s.pending;
      const options = ids.map(uid => {
        if (kind === 'target') {
          const e = s.enemies[uid];
          return { uid, id: uid, label: e.name + ' · ' + e.hp + '/' + e.maxHp };
        }
        const c = cardView(s, uid);
        return { ...c, label: c.name + (c.echo ? ' · 书中复制' : '') + ' #' + uid };
      });
      pending = { kind, title, min, max, options, peek: cards(peek) };
    }
    return {
      status: s.status, turn: s.turn, hp: s.hp, maxHp: s.maxHp, energy: s.energy, block: s.block,
      strength: s.strength, dexterity: s.dexterity, knot: s.knot, opened: s.opened, continues: s.continues, pivots: s.pivots, blockGains: s.flags.blockGains || 0, response: s.response, responseKnot: s.responseKnot || null, finish: finishKnot(s),
      lastCard: s.finishUid ? cardView(s, s.finishUid) : null, hand: cards(s.hand), draw: cards(s.draw),
      discard: cards(s.discard), exhaust: cards(s.exhaust), powers, relics: s.relics.slice(), potions,
      enemies, ally: s.ally && { ...s.ally, playable: ready && !s.ally.acted },
      canEnd: ready, canRest: s.status === 'won' && has(s, 'L10') && !s.ticketFlipped,
      ticketFlipped: s.ticketFlipped, log: s.log.slice(), events: copy(s.events), pending,
      stats: { ...s.stats }, total: { ...s.total }, next: forecast(s), seed: s.seed,
      noDraw: s.noDraw, maxPlays: s.maxPlays, melt: s.flags.melt || 0
    };
  }

  // 询问点保存可复现的输入，不把闭包或 DOM 引用塞进状态。
  class Choice {
    constructor(data) { this.data = data; }
  }

  function ask(ctx, title, ids, min, max, peek = [], kind = 'cards') {
    const { s } = ctx;
    if (!active(s)) return [];
    max = Math.min(max, ids.length);
    if (!max) {
      note(s, title + ' · 无可选对象。');
      return [];
    }
    const answer = ctx.answers[ctx.cursor++];
    if (!answer) throw new Choice({ kind, title, min, max, ids: ids.slice(), peek: peek.slice() });
    requireThat(Array.isArray(answer) && answer.length >= min && answer.length <= max,
      '本次需要选择 ' + (min === max ? min : min + ' 至 ' + max) + ' 项。');
    requireThat(new Set(answer).size === answer.length && answer.every(id => ids.includes(id)),
      '请选择当前候选，不可重复选择。');
    if (!answer.length) note(s, title + ' · 已跳过。');
    return answer.slice();
  }

  function aim(ctx, supplied) {
    const ids = live(ctx.s).map(e => e.id);
    if (supplied == null) return ask(ctx, '选择一名木偶', ids, 1, 1, [], 'target')[0];
    requireThat(ids.includes(supplied), '请选择仍在场的木偶。');
    return supplied;
  }

  function addEnergy(s, amount, source) {
    if (!active(s)) return;
    s.energy += amount;
    note(s, source + ' · 获得 ' + amount + ' 点能量。');
    event(s, 'energy', { amount, source });
  }

  function increase(s, key, amount, source) {
    if (!active(s) || !amount) return;
    s[key] += amount;
    note(s, source + ' · ' + (key === 'strength' ? '力量' : '敏捷') + ' +' + amount + '。');
    event(s, key, { amount, source });
  }

  // 先让最后一张牌离开打出区，再发送唯一的终场事件。
  function settle(s) {
    if (active(s)) return;
    s.next = nextTurn();
    note(s, s.status === 'won' ? '所有木偶倒下，训练获胜。' : '生命耗尽，训练结束。');
    event(s, s.status);
  }

  function hurt(s, n, source) {
    if (!active(s)) return;
    const blocked = Math.min(s.block, n);
    const amount = Math.min(s.hp, n - blocked);
    s.block -= blocked;
    s.hp -= amount;
    event(s, 'hurt', { source, amount, blocked });
    note(s, source + ' · 挡住 ' + blocked + '，失去 ' + amount + ' 点生命。');
    if (s.hp <= 0) s.status = 'lost';
  }

  function damage(s, e, n, source) {
    if (!active(s) || !e || !e.hp) return;
    const blocked = Math.min(e.block, n);
    const amount = Math.min(e.hp, n - blocked);
    e.block -= blocked;
    e.hp -= amount;
    counted(s, 'damage', amount);
    event(s, 'hit', { source, target: e.id, amount, blocked });
    note(s, source + ' → ' + e.name + ' · ' + amount + ' 伤害' + (blocked ? '，抵挡 ' + blocked : '') + '。');
    if (!live(s).length) s.status = 'won';
  }

  function fixedAll(s, n, source) {
    for (const e of live(s)) damage(s, e, n, source);
  }

  function debuff(s, e, key, n, source) {
    if (!e || !e.hp || !active(s)) return;
    const label = { weak: '虚弱', vulnerable: '易伤', strength: '力量下降', temporary: '本回合力量下降' }[key];
    if (e.artifact > 0) {
      --e.artifact;
      note(s, e.name + '的人工制品抵消了' + label + '。');
      return;
    }
    e[key] += (key === 'strength' || key === 'temporary') ? -n : n;
    note(s, source + ' → ' + e.name + ' · ' + label + ' ' + n + '。');
    event(s, 'debuff', { source, target: e.id, name: label, amount: n });
    if (key === 'weak' && power(s, 'R21') && once(s, 'R21')) increase(s, 'dexterity', power(s, 'R21', 2), '薄冰');
  }

  function allyBlock(s, amount, source) {
    if (!active(s) || !s.ally || !amount) return;
    s.ally.block += amount;
    note(s, source + ' · 伙伴获得 ' + amount + ' 点格挡。');
  }

  function block(s, n, source, byCard = false) {
    if (!active(s) || !n) return;
    const amount = Math.max(0, n + (byCard ? s.dexterity : 0));
    if (amount <= 0) return;
    s.block += amount;
    s.flags.blockGains = (s.flags.blockGains || 0) + 1;
    event(s, 'block', { source, amount });
    note(s, source + ' · 获得 ' + amount + ' 点格挡。');
    for (const uid of s.hand) if (info(s, uid).id === 'U10') ++s.cards[uid].discount;
    if (power(s, 'M04') && once(s, 'M04')) allyBlock(s, power(s, 'M04', 7), '同舟');
    if (power(s, 'U28') && once(s, 'U28')) fixedAll(s, power(s, 'U28', 5, 7), '逆鳞');
  }

  function draw(s, n, source, start = false) {
    if (!active(s) || !n) return;
    if (s.noDraw && !start) {
      note(s, source + ' · 当前禁止额外抽牌。');
      return;
    }
    const names = [];
    while (n-- > 0) {
      if (s.hand.length >= LIMIT) {
        note(s, '手牌已满，停止抽牌。');
        break;
      }
      if (!s.draw.length) {
        if (!s.discard.length) break;
        s.draw = s.discard.splice(0);
        shuffle(s, s.draw);
        note(s, '弃牌洗回抽牌堆。');
      }
      const uid = s.draw.shift();
      s.hand.push(uid);
      names.push(name(s, uid));
      event(s, 'draw', { uid, id: info(s, uid).id });
    }
    note(s, source + (names.length ? ' · 抽到' + names.join('、') + '。' : ' · 没有抽到牌。'));
  }

  function generate(s, key, source, opts = {}) {
    if (!active(s)) return;
    const uid = instance(s, key, opts);
    const full = s.hand.length >= LIMIT;
    (full ? s.discard : s.hand).push(uid);
    note(s, source + ' · ' + name(s, uid) + (full ? '因手满进入弃牌堆。' : '加入手牌。'));
    event(s, 'generate', { uid, id: info(s, uid).id, overflow: full });
  }

  function scales(s, count, source, plus = false) {
    for (let i = 0; i < count; ++i) generate(s, plus ? 'T01+' : 'T01', source);
  }

  function scaleRelic(s) {
    if (has(s, 'L05') && once(s, 'L05')) block(s, 4, '小银秤');
  }

  function discardCard(s, uid, source) {
    remove(s.hand, uid);
    s.discard.push(uid);
    counted(s, 'discards');
    note(s, source + ' · 丢弃' + name(s, uid) + '。');
    event(s, 'discard', { uid, id: info(s, uid).id, source });
    scaleRelic(s);
    if (power(s, 'U30') && once(s, 'U30')) draw(s, power(s, 'U30', 2, 3), '风读');
  }

  function exhaustCard(s, uid, source, during = true) {
    s.exhaust.push(uid);
    note(s, source + ' · 消耗' + name(s, uid) + '。');
    event(s, 'exhaust', { uid, id: info(s, uid).id, source });
    if (!during) return;
    counted(s, 'exhausts');
    if (!active(s)) return;
    scaleRelic(s);
    if (power(s, 'U29') && (s.flags.U29 || 0) < 3) {
      s.flags.U29 = (s.flags.U29 || 0) + 1;
      block(s, power(s, 'U29', 4, 5), '旧伤成甲');
    }
    if (power(s, 'R25') && (s.flags.R25 || 0) < 4) {
      s.flags.R25 = (s.flags.R25 || 0) + 1;
      damage(s, lowest(s), power(s, 'R25', 4 + 2 * (s.flags.R25 - 1)), '白龙过隙');
    }
    if (has(s, 'L08') && s.total.exhausts === 3) {
      increase(s, 'strength', 2, '空心龙角');
      increase(s, 'dexterity', 1, '空心龙角');
    }
  }

  function consume(s, ids, source) {
    const locked = ids.filter(uid => s.hand.includes(uid));
    for (const uid of locked) remove(s.hand, uid);
    for (const uid of locked) exhaustCard(s, uid, source);
    return locked.length;
  }

  function move(s, uid, from, to, source, discount = 0) {
    if (to === 'hand' && s.hand.length >= LIMIT) return false;
    remove(s[from], uid);
    if (to === 'draw') s.draw.unshift(uid);
    else s[to].push(uid);
    if (typeof base(s, uid) === 'number') s.cards[uid].discount += discount;
    const verb = { draw: '放到抽牌堆顶', hand: '加入手牌', discard: '移入弃牌堆' }[to];
    note(s, source + ' · ' + name(s, uid) + verb + '。');
    if (from === 'discard' && has(s, 'L06') && once(s, 'L06')) addEnergy(s, 1, '逆水梭');
    return true;
  }

  function retainChoice(ctx, count, source, attackOnly = false) {
    const { s } = ctx;
    const available = s.hand.filter(uid => !keeps(s, uid) && !ethereal(s, uid) && (!attackOnly || info(s, uid).type === ATTACK));
    const choice = ask(ctx, source + ' · 选择保留的手牌', available, 0, count);
    for (const uid of choice) {
      s.cards[uid].keep = true;
      note(s, source + ' · 本轮保留' + name(s, uid) + '。');
    }
    return choice;
  }

  function peek(s, count, source) {
    const ids = s.draw.slice(0, count);
    if (ids.length) note(s, source + ' · 牌顶依次为' + ids.map(x => name(s, x)).join('、') + '。');
    return ids;
  }

  function potion(ctx, index) {
    const s = ctx.s;
    integer(index, '药水位置', 0, s.potions.length - 1);
    const id = s.potions[index];
    const reason = reasonPotion(s, id);
    requireThat(!reason, reason);
    let choice;
    if (id === 'P02') choice = ask(ctx, '倒流沙 · 选一张弃牌回手并减费', s.discard, 1, 1)[0];
    s.potions.splice(index, 1);
    note(s, '饮用' + ITEM_NAMES[id] + '。');
    event(s, 'potion', { id });
    if (id === 'P01') scales(s, 2, '鳞光露', true);
    if (id === 'P02') move(s, choice, 'discard', 'hand', '倒流沙', 1);
    if (id === 'P03') {
      s.next.retain.push({ source: '明日酿', count: 3 });
      s.next.energy += 2;
    }
  }

  function followUp(ctx, target) {
    const s = ctx.s;
    requireThat(s.ally && !s.ally.acted, '当前没有可以追击的伙伴。');
    const e = s.enemies[aim(ctx, target)];
    s.ally.acted = true;
    if (e.mark) {
      const marks = e.marks.splice(0);
      e.mark = 0;
      for (const layers of marks) debuff(s, e, 'vulnerable', layers, '指路');
    }
    damage(s, e, e.vulnerable ? 9 : 6, '伙伴追击');
  }

  function respond(s, frame) {
    const { response, oldKnot, target } = frame;
    if (!response || !active(s)) return;
    if (response === '续写') {
      if (oldKnot === '爪') {
        if (has(s, 'L03') && !s.once.L03) {
          s.once.L03 = true;
          fixedAll(s, 4, '蜕下的尾尖');
        } else {
          const e = target == null ? lowest(s) : s.enemies[target];
          if (e && e.hp) damage(s, e, 4, '爪结尾击');
          else note(s, '原目标已倒下，尾击停止。');
        }
      } else block(s, 4, '翼结续写');
      if (has(s, 'L02')) scales(s, 1, '双生龙结');
    } else {
      draw(s, 1, '转意');
      if (has(s, 'L02')) addEnergy(s, 1, '双生龙结');
      if (has(s, 'L04') && !s.once.L04) {
        s.once.L04 = true;
        addEnergy(s, 1, '褪色书签');
      }
      block(s, power(s, 'R20', 6, 9), '长夜将尽');
    }
    if (active(s) && frame.dragon.hit) {
      if (response === '续写') fixedAll(s, frame.dragon.hit, '白龙形态');
      else block(s, frame.dragon.block, '白龙形态');
    }
  }

  function playTriggers(s, frame) {
    const { uid, type, attackNo, skillNo, value, twoEach } = frame;
    // 仅用于指定木偶。计实际打出的技能，手牌被消耗不会激怒。
    if (type === SKILL) for (const e of live(s)) if (e.rage) {
      e.strength += e.rage;
      note(s, e.name + ' · 激怒，力量增加' + e.rage + '。');
    }
    if (type === ATTACK && attackNo === 2) increase(s, 'strength', power(s, 'U31', 1, 2), '晨练');
    if (type === SKILL && skillNo % 3 === 0 && has(s, '开信刀')) fixedAll(s, 5, '开信刀');
    if (type === SKILL && skillNo === 3 && power(s, 'R24')) {
      fixedAll(s, power(s, 'R24', 9, 13), '吞云吐雾');
      addEnergy(s, power(s, 'R24'), '吞云吐雾');
    }
    const fee = base(s, uid);
    if (typeof fee === 'number' && fee >= 2) {
      const draft = power(s, 'U33', 1, 2, uid);
      const weight = power(s, 'R19', 2, 3, uid);
      if (draft && once(s, 'U33')) draw(s, draft, '腹稿');
      if (weight && once(s, 'R19')) increase(s, 'strength', weight, '一字千钧');
    }
    if (value === 0 && power(s, 'R22') && once(s, 'R22')) draw(s, power(s, 'R22', 1, 2), '风眼');
    if (twoEach) draw(s, 2, '两面印');
    respond(s, frame);
  }

  function registerPlay(s, uid, target, mode, value, x) {
    const { id, name, type } = info(s, uid);
    const manual = mode === 'manual';
    const frame = {
      uid, id, type, mode, target, value, x, playNo: counted(s, 'plays'),
      attackNo: type === ATTACK ? counted(s, 'attacks') : 0,
      skillNo: type === SKILL ? counted(s, 'skills') : 0,
      zeroBefore: !!s.flags.zero, response: null, oldKnot: null, twoEach: false, melt: []
    };
    if (value === 0) s.flags.zero = true;
    if (type === ATTACK) {
      frame.melt = s.flags.meltCasts || [];
      s.flags.meltCasts = [];
      s.flags.melt = 0;
    }
    const action = { manual: '打出', auto: '自动打出', replay: '重放' }[mode];
    event(s, 'play', { uid, id, name, mode, target, value, paid: manual ? (value === 'X' ? x : value) : 0 });
    note(s, action + name + (target == null ? '' : ' → ' + s.enemies[target].name) + '。');
    if (manual && qualifying(type)) {
      s.flags.topAttack = false;
      s.finishUid = uid;
      if (value !== 'X' && !s.cards[uid].echo) s.bookUid = uid;
      if (s.knot) {
        frame.dragon = dragonForecast(s);
        ++s.opened;
        frame.oldKnot = s.knot;
        frame.response = s.knot === (type === ATTACK ? '爪' : '翼') ? '续写' : '转意';
        if (frame.response === '续写') ++s.continues; else ++s.pivots;
        s.response = frame.response;
        s.responseKnot = frame.oldKnot;
        s.knot = null;
        note(s, frame.oldKnot + '结 · ' + s.response + '。');
        event(s, 'response', { name: s.response, knot: frame.oldKnot });
      }
      const key = type === ATTACK ? 'manualA' : 'manualS';
      s.flags[key] = (s.flags[key] || 0) + 1;
      frame.twoEach = has(s, 'L07') && s.flags.manualA >= 2 && s.flags.manualS >= 2 && once(s, 'L07');
    }
    return frame;
  }

  // 本体只管牌文。主动/重放、次数、遗物和出牌区移动由外层统一处理。
  function cardBody(ctx, f) {
    const { s } = ctx;
    const { uid, id, target, response } = f;
    const row = info(s, uid), source = row.name, enemy = s.enemies[target];
    const n = (plain, plus) => row.plus ? plus : plain;
    const guard = amount => block(s, amount, source, true);
    const take = count => draw(s, count, source);
    const addScales = count => scales(s, count, source);
    const seen = new Set();
    function prime(e) {
      if (!e || seen.has(e.id)) return;
      seen.add(e.id);
      for (const layers of f.melt) debuff(s, e, 'vulnerable', layers, '化雪');
    }
    function strike(amount, e = enemy) {
      if (!e || !e.hp || !active(s)) return;
      prime(e);
      const raw = Math.max(0, amount + s.strength);
      damage(s, e, Math.floor(raw * (e.vulnerable ? 1.5 : 1)), source);
    }
    function all(amount) { for (const e of live(s)) strike(amount, e); }
    function askCards(title, ids, min = 1, max = 1, top = []) {
      return ask(ctx, source + ' · ' + title, ids, min, max, top);
    }
    function hand(title, min = 1, max = 1) { return askCards(title, s.hand, min, max); }
    function putOnTop(min) {
      const id = hand('手牌置于抽牌堆顶', min)[0];
      return id && move(s, id, 'hand', 'draw', source) ? id : null;
    }
    function discardOne(min = 1) {
      const id = hand('丢弃一张手牌', min)[0];
      if (id) discardCard(s, id, source);
      return id;
    }
    function recoverTop(type, min) {
      const ids = s.discard.filter(x => info(s, x).type === type);
      const id = askCards('从弃牌堆选一张' + type + '置顶', ids, min)[0];
      return id && move(s, id, 'discard', 'draw', source);
    }
    function burn(max, min = 0) { return consume(s, hand('选择消耗的手牌', min, max), source); }
    function weaken(n) { for (const e of live(s)) debuff(s, e, 'weak', n, source); }

    switch (id) {
      case 'B01': strike(n(6, 9)); break;
      case 'B02': guard(n(5, 8)); break;
      case 'B03': strike(n(8, 11)); break;
      case 'B04': guard(n(7, 10)); break;
      case 'C01':
        strike(n(7, 10));
        if (response === '续写') strike(n(5, 8));
        break;
      case 'C02': all(n(6, 9) + (s.response ? 3 : 0)); break;
      case 'C03':
        strike(n(3, 5));
        if (response === '转意') debuff(s, enemy, 'vulnerable', n(1, 2), source);
        break;
      case 'C04':
        strike(n(12, 16));
        debuff(s, enemy, 'vulnerable', n(2, 3), source);
        break;
      case 'C05':
        for (let i = 0; i < (s.stats.skills ? 3 : 2); ++i) strike(n(4, 6));
        break;
      case 'C06': strike(n(8, 11)); take(response === '续写' ? 2 : 1); break;
      case 'C07': strike(n(6, 9)); addScales(1); break;
      case 'C08': strike(n(14, 18) + (s.block ? 5 : 0)); break;
      case 'C09': strike(n(10, 13)); if (recoverTop(SKILL, 0)) ++s.next.draw; break;
      case 'C10':
        strike(n(8, 10));
        debuff(s, enemy, 'weak', n(1, 2), source);
        break;
      case 'C11': guard(n(6, 9)); retainChoice(ctx, 1, source); break;
      case 'C12': debuff(s, enemy, 'weak', n(2, 3), source); take(1); break;
      case 'C13': {
        take(n(1, 2));
        const placed = putOnTop(0);
        if (f.mode === 'manual') s.flags.topAttack = !!placed && info(s, placed).type === ATTACK;
        break;
      }
      case 'C14': guard(n(5, 8)); if (burn(1)) addScales(1); break;
      case 'C15': take(n(2, 3)); discardOne(); break;
      case 'C16': guard(n(4, 7) + (response === '续写' ? 3 : 0)); break;
      case 'C17': take(n(1, 2)); break;
      case 'C18': addScales(n(2, 3)); break;
      case 'C19': guard(n(14, 18)); break;
      case 'C20':
        guard(n(6, 9));
        if (s.stats.attacks > 0) guard(4);
        break;
      case 'U01':
        strike(n(9, 12));
        if (enemy.weak) debuff(s, enemy, 'vulnerable', n(2, 3), source);
        break;
      case 'U02':
        all(n(6, 9));
        if (s.stats.exhausts) all(n(6, 9));
        break;
      case 'U03': strike(n(5, 7) * (1 + (s.flags.blockGains || 0))); break;
      case 'U04':
        strike(n(18, 23));
        if (f.attackNo === 1) take(2);
        break;
      case 'U05': {
        strike(n(4, 6));
        const pick = discardOne(0);
        if (pick && info(s, pick).type === SKILL) strike(4);
        break;
      }
      case 'U06': all(n(11, 15)); weaken(n(1, 2)); break;
      case 'U07': strike(n(8, 11) + s.cards[uid].growth); break;
      case 'U08': strike(n(7, 10)); if (f.zeroBefore) take(2); break;
      case 'U09': {
        strike(n(8, 11));
        const top = peek(s, n(2, 4), source);
        const pick = askCards('可拿取一张，余牌原序放回', top, 0, Math.min(1, LIMIT - s.hand.length), top)[0];
        if (pick) move(s, pick, 'draw', 'hand', source);
        break;
      }
      case 'U10': strike(n(24, 31)); break;
      case 'U11': strike(n(12, 16)); addScales(n(1, 2)); break;
      case 'U12': {
        strike(n(8, 11));
        const ids = s.discard.filter(x => info(s, x).type === SKILL && base(s, x) === 0);
        const pick = askCards('回收一张原费为0的技能', ids, 0, Math.min(1, LIMIT - s.hand.length))[0];
        if (pick) move(s, pick, 'discard', 'hand', source);
        break;
      }
      case 'U13':
        for (let i = 0; i < 3 && active(s); i++) {
          const targets = live(s);
          strike(n(3, 4), targets[rand(s, targets.length)]);
        }
        if (seen.size) guard(n(2, 3) * seen.size);
        break;
      case 'U14': {
        const count = burn(2);
        for (let i = 0; i < count; ++i) guard(n(4, 6));
        break;
      }
      case 'U15':
        addEnergy(s, 1, source);
        if (putOnTop(0)) s.next.draw += n(1, 2);
        break;
      case 'U16': guard(n(8, 11)); break;
      case 'U17': guard(n(7, 9)); take(s.response === '转意' ? n(2, 3) : 1); break;
      case 'U18': {
        take(n(2, 3));
        const kept = retainChoice(ctx, 1, source);
        if (kept.length && info(s, kept[0]).type === ATTACK) guard(7);
        break;
      }
      case 'U19':
        weaken(n(1, 2));
        guard(n(4, 5) * live(s).filter(e => e.weak > 0).length);
        break;
      case 'U20': {
        const top = peek(s, n(3, 5), source);
        const choice = askCards('任选牌顶的牌移入弃牌堆', top, 0, top.length, top);
        for (const pick of choice) move(s, pick, 'draw', 'discard', source);
        break;
      }
      case 'U21': guard(n(6, 9)); recoverTop(ATTACK, 1); break;
      case 'U22': take(n(3, 4)); --s.next.draw; break;
      case 'U23': take(n(3, 4)); burn(1, 1); break;
      case 'U24': {
        const ids = s.draw.filter(x => info(s, x).type === ATTACK);
        const pick = askCards('检索一张攻击并减费', ids, 1, Math.min(1, LIMIT - s.hand.length))[0];
        if (pick) move(s, pick, 'draw', 'hand', source, n(1, 2));
        break;
      }
      case 'U25':
        guard(n(5, 8));
        (s.flags.meltCasts ||= []).push(n(1, 2));
        s.flags.melt = (s.flags.melt || 0) + n(1, 2);
        break;
      case 'U26': take(2); discardOne(); addScales(n(1, 2)); break;
      case 'U27': debuff(s, enemy, 'temporary', n(7, 10), source); guard(n(6, 9)); break;
      case 'R01':
        strike(n(14, 18));
        if (s.response === '转意') { strike(n(14, 18)); guard(n(8, 12)); }
        break;
      case 'R02': {
        prime(enemy);
        const times = 3 + Math.min(enemy.vulnerable, 4);
        for (let i = 0; i < times; ++i) strike(n(5, 6));
        break;
      }
      case 'R03':
        for (let i = 0; i < f.x && active(s); ++i) all(n(5, 6) + Math.min(5, s.opened) * n(1, 2));
        break;
      case 'R04':
        all(n(9, 13));
        all(s.block);
        if (s.flags.blockGains >= 3) all(Math.floor(s.block / 2));
        break;
      case 'R05': --s.next.energy; strike(n(19, 25)); break;
      case 'R06': {
        strike(n(9, 12));
        const count = burn(3);
        for (let i = 0; i < count; ++i) strike(n(6, 8));
        break;
      }
      case 'R07':
        all(n(14, 18));
        for (const e of live(s)) if (e.weak) debuff(s, e, 'strength', n(2, 3), source);
        break;
      case 'R08': {
        const times = 1 + Math.min(4, Math.floor(s.exhaust.length / 2));
        for (let i = 0; i < times && enemy.hp && active(s); ++i) strike(n(6, 8));
        break;
      }
      case 'R09': {
        const count = consume(s, s.hand.slice(), source);
        for (let i = 0; i < count; ++i) {
          take(1);
          guard(n(3, 4));
        }
        break;
      }
      case 'R10': {
        ++s.next.energy;
        addEnergy(s, n(2, 3), source);
        const pos = rand(s, s.draw.length + 1);
        s.draw.splice(pos, 0, instance(s, 'DAZED'));
        note(s, '登云梯 · 一张晕眩洗入抽牌堆。');
        break;
      }
      case 'R11': guard(n(14, 19)); s.next.block += s.block; break;
      case 'R12': {
        const ids = askCards('选择回手的弃牌', s.discard, 0, Math.min(n(2, 3), LIMIT - s.hand.length));
        for (const pick of ids) move(s, pick, 'discard', 'hand', source, 1);
        break;
      }
      case 'R13':
        s.next.retain.push({ source, count: 3 });
        ++s.next.energy;
        s.next.draw += 2;
        break;
      case 'R14': {
        const top = peek(s, n(4, 6), source);
        const ids = top.filter(x => qualifying(info(s, x).type) && base(s, x) !== 'X' && !reasonCard(s, x, true));
        const picks = askCards('至多两张非X攻技，按牌堆顺序免费自动打出', ids, 0, 2, top);
        for (const pick of top) {
          if (!picks.includes(pick) || !active(s)) continue;
          if (s.draw.includes(pick) && !reasonCard(s, pick, true)) play(ctx, pick, null, true);
          else note(s, source + ' · 跳过已移走或无法打出的' + name(s, pick) + '。');
        }
        break;
      }
      case 'R15':
        weaken(n(1, 2));
        for (const e of live(s)) debuff(s, e, 'vulnerable', n(1, 2), source);
        break;
      case 'R16': take(n(3, 4)); if (putOnTop(0)) addScales(1); break;
      case 'R17': guard(10 + 3 * s.stats.exhausts); s.next.keepBlock = true; break;
      case 'A01': guard(n(16, 22)); take(2); ++s.next.energy; break;
      case 'M01':
        guard(n(6, 8));
        allyBlock(s, n(6, 8), source);
        break;
      case 'M02':
        s.ally.draw += n(2, 3);
        note(s, source + ' · 伙伴额外抽 ' + n(2, 3) + ' 张。');
        addScales(1);
        break;
      case 'M03':
        strike(n(8, 11));
        if (enemy.hp) { enemy.mark += n(1, 2); enemy.marks.push(n(1, 2)); }
        break;
      case 'M05':
        s.ally.nextDraw += 2;
        ++s.ally.nextEnergy;
        take(2);
        note(s, source + ' · 伙伴下回合额外抽 2 张并获得 1 点能量。');
        break;
      case 'T01': guard(n(3, 5)); break;
      case 'SHRUG': guard(n(8, 11)); take(1); break;
      // 这些能力只有持续效果，由出牌、弃耗、起手或收笔节点读取。
      case 'U30': case 'U31': case 'U34': case 'R20': case 'R21': case 'R23':
      case 'U28': case 'U29': case 'U32': case 'U33': case 'U35':
      case 'R18': case 'R19': case 'R22': case 'R24': case 'R25': case 'R26':
      case 'A02': case 'M04': break;
      default: throw new Error('这张牌还没有训练场结算规则：' + id);
    }
  }

  function play(ctx, uid, suppliedTarget, auto = false) {
    const { s } = ctx;
    const zone = auto ? s.draw : s.hand;
    requireThat(zone.includes(uid), auto ? '牌顶已变化。' : '请从当前手牌选择一张牌。');
    const reason = reasonCard(s, uid, auto);
    requireThat(!reason, reason);
    const row = info(s, uid);
    const target = row.target === 'enemy' ? aim(ctx, suppliedTarget) : null;
    const value = cost(s, uid);
    const x = value === 'X' ? s.energy : 0;
    if (!auto) s.energy -= value === 'X' ? x : value;
    remove(zone, uid);
    s.resolving.push(uid);
    let replays = 0;
    if (!auto && row.type === ATTACK && s.cards[uid].carried && power(s, 'R23') && once(s, 'R23')) {
      replays = power(s, 'R23');
    }
    for (let i = 0; i <= replays && active(s); ++i) {
      if (i && target != null && s.enemies[target].hp <= 0) {
        note(s, '原目标已经倒下，重读停止。');
        break;
      }
      if (i && s.maxPlays && s.stats.plays >= s.maxPlays) {
        note(s, '达到出牌上限，重读停止。');
        break;
      }
      const mode = i ? 'replay' : (auto ? 'auto' : 'manual');
      const frame = registerPlay(s, uid, target, mode, value, x);
      cardBody(ctx, frame);
      if (active(s)) playTriggers(s, frame);
    }
    remove(s.resolving, uid);
    if (row.type === POWER) {
      enterPower(s, uid);
      note(s, row.name + ' · 能力生效。');
    } else if (selfExhaust(s, uid)) exhaustCard(s, uid, row.name);
    else s.discard.push(uid);
  }

  function beginTurn(s, record) {
    const start = s.next;
    ++s.turn;
    s.stats = counters();
    s.flags = {};
    s.response = null;
    s.responseKnot = null;
    s.finishUid = null;
    s.bookUid = null;
    s.next = nextTurn();
    if (s.turn > 1 && !start.keepBlock) s.block = 0;
    s.energy = Math.max(0, s.baseEnergy + start.energy);
    if (s.ally) {
      s.ally = {
        block: 0, draw: s.ally.nextDraw, energy: s.ally.nextEnergy,
        nextDraw: 0, nextEnergy: 0, acted: false
      };
    }
    event(s, 'turn', { turn: s.turn });
    note(s, '第 ' + s.turn + ' 回合 · ' + s.energy + ' 点能量，' + (s.knot ? s.knot + '结待解' : '空结') + '。');
    block(s, start.block, '预存格挡');
    block(s, Math.min(12, s.exhaust.length) * power(s, 'R18'), '龙骨长城');
    if (record) for (let i = 0; i < power(s, 'A02'); ++i) {
      generate(s, record.key, '未完之书', { echo: true, growth: record.growth });
    }
    scales(s, power(s, 'U34', 1, 2), '掉书袋');
    // 第一手摆局的弃牌应仍在弃牌区，不能为了凑足五张提前洗进手牌。
    const amount = Math.max(0, s.baseDraw + start.draw);
    draw(s, s.turn === 1 ? Math.min(s.draw.length, amount) : amount, '回合开始', true);
  }

  function endTurn(ctx) {
    const { s } = ctx;
    const last = s.finishUid ? info(s, s.finishUid) : null;
    const nextKnot = finishKnot(s);
    if (last) {
      note(s, last.name + '收笔' + (nextKnot ? ' · 留下' + nextKnot + '结。' : '。'));
      increase(s, 'strength', s.response === '续写' ? power(s, 'R20', 2, 3) : power(s, 'R20'), '长夜将尽');
      if (last.type === ATTACK && power(s, 'U35')) damage(s, lowest(s), power(s, 'U35', 5, 7), '偏锋');
      if (last.type === SKILL) block(s, power(s, 'U35', 4, 6), '偏锋');
    } else if (nextKnot) note(s, '白龙形态 · 本轮没有收笔，自动留下爪结。');
    else if (s.knot) note(s, s.knot + '结未启用，随本轮消散。');
    if (!active(s)) return;
    const record = s.bookUid && power(s, 'A02') ? s.cards[s.bookUid] : null;
    if (record) note(s, '未完之书 · 记下' + name(s, record.uid) + '。');
    for (const { count, source } of s.next.retain) retainChoice(ctx, count, source);
    if (s.response === '转意' && power(s, 'R23')) retainChoice(ctx, power(s, 'R23'), '重读', true);
    if (has(s, 'L09') && s.turn === 1) retainChoice(ctx, 2, '压信石');
    if (last) {
      if (last.id === 'R05' || last.id === 'C17') ++s.next.energy;
      if (last.id === 'C15') ++s.next.draw;
      if (last.id === 'C19') s.next.draw += last.plus ? 2 : 1;
      if (last.id === 'U16') s.next.block += last.plus ? 11 : 8;
    }

    for (const uid of s.hand) {
      if (info(s, uid).id === 'DECAY') hurt(s, 2, '腐朽');
    }
    if (!active(s)) return;
    const kept = [];
    for (const c of Object.values(s.cards)) {
      c.carried = false;
      c.discount = 0;
    }
    for (const uid of s.hand.splice(0)) {
      if (ethereal(s, uid)) exhaustCard(s, uid, '回合末虚无', false);
      else if (keeps(s, uid)) {
        kept.push(uid);
        s.cards[uid].carried = true;
        if (info(s, uid).id === 'U07') {
          const gain = info(s, uid).plus ? 7 : 5;
          s.cards[uid].growth += gain;
          note(s, '藏锋不露 · 保留后本场伤害增加 ' + gain + '。');
        }
      } else s.discard.push(uid);
    }
    s.hand.push(...kept);
    for (const c of Object.values(s.cards)) c.keep = false;
    if (kept.length) s.next.block += power(s, 'U32', 5, 8);

    for (const enemy of live(s)) {
      const { damage, hits } = intent(s, enemy);
      enemy.block = 0;
      for (let i = 0; i < hits && active(s); ++i) {
        if (damage > 0) hurt(s, damage, enemy.name);
      }
      if (!active(s)) return;
      enemy.weak = Math.max(0, enemy.weak - 1);
      enemy.vulnerable = Math.max(0, enemy.vulnerable - 1);
      enemy.temporary = 0;
      enemy.mark = 0;
      enemy.marks = [];
    }
    s.knot = nextKnot;
    beginTurn(s, record);
  }

  function run(ctx, cmd) {
    const { s } = ctx;
    if (cmd.type === 'rest') {
      requireThat(s.status === 'won' && has(s, 'L10') && !s.ticketFlipped, '需要胜利和一张尚未翻面的半张船票。');
      const amount = Math.min(8, s.maxHp - s.hp);
      s.hp += amount;
      s.ticketFlipped = true;
      note(s, '进入休息处 · 半张船票回复 ' + amount + ' 点生命，翻到背面。');
      event(s, 'rest', { amount });
      return;
    }
    requireThat(active(s), '这场训练已经结束。');
    switch (cmd.type) {
      case 'play': play(ctx, cmd.uid, cmd.target); break;
      case 'potion': potion(ctx, cmd.index); break;
      case 'ally': followUp(ctx, cmd.target); break;
      case 'end': endTurn(ctx); break;
      default: throw new Error('不支持的训练指令。');
    }
    settle(s);
  }

  function step(state, cmd) {
    requireThat(state && state.version === 1, '请先建立训练状态。');
    requireThat(cmd && typeof cmd.type === 'string', '请提供训练指令。');
    let base = state, action = cmd, answers = [], sent = 0;
    if (state.pending) {
      requireThat(cmd.type === 'choose' && Array.isArray(cmd.uids), '请先提交当前选择。');
      const resume = state.resume;
      base = resume.base;
      action = resume.action;
      answers = [...resume.answers, cmd.uids];
      sent = resume.sent;
    } else requireThat(cmd.type !== 'choose', '当前没有待选对象。');
    const s = copy(base);
    s.events = [];
    const ctx = { s, answers, cursor: 0 };
    try {
      run(ctx, action);
    } catch (err) {
      if (!(err instanceof Choice)) throw err;
      s.pending = err.data;
      s.resume = { base: copy(base), action: copy(action), answers: copy(answers), sent: s.events.length };
    }
    // 已在上一次选择前展示的打击、抽牌和解结动画不能重复播放。
    if (sent) s.events = s.events.slice(sent);
    return s;
  }

  globalThis.LiuEngine = Object.freeze({ create, step, view, dragonForecast });
})();

/* 留白 · 本地木偶训练场。标识和文字取自设计数据，结算细则见 ENGINE.md。 */
(function () {
  'use strict';

  const ATTACK = '攻击', SKILL = '技能', POWER = '能力';
  const LIMIT = 10;
  const STANDARD = ['B01', 'B01', 'B01', 'B01', 'B02', 'B02', 'B02', 'B02', 'B03', 'B04'];
  const ITEM_NAMES = {
    L01: '六瓣结', L02: '双生龙结', L03: '蜕下的尾尖', L04: '褪色书签', L05: '小银秤',
    L06: '逆水梭', L07: '两面印', L08: '空心龙角', L09: '压信石', L10: '半张船票',
    P01: '鳞光露', P02: '倒流沙', P03: '明日酿', 开信刀: '开信刀', 棱彩宝石: '棱彩宝石'
  };
  const EXTRA = {
    INJURY: ['受伤', '诅咒', '无法打出。'],
    WOUND: ['伤口', '状态', '无法打出。'],
    DAZED: ['晕眩', '状态', '虚无。无法打出。'],
    DECAY: ['腐朽', '诅咒', '无法打出。回合结束时若仍在手牌，受到2点伤害。'],
    SHRUG: ['耸肩无视', SKILL, '获得8点格挡。抽1张牌。', '获得11点格挡。抽1张牌。']
  };
  const AREA = ['C02', 'U02', 'U06', 'U19', 'R03', 'R04', 'R07', 'R15'];
  const SUPPORT = ['M01', 'M02', 'M05'];
  const copy = obj => JSON.parse(JSON.stringify(obj));
  const own = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);
  const requireThat = (ok, message) => { if (!ok) throw new Error(message); };
  const has = (s, id) => s.relics.includes(id);
  const hasKnot = s => has(s, 'L01') || has(s, 'L02') || power(s, 'R26') > 0;
  const active = s => s.status === 'playing';
  const live = s => s.enemies.filter(e => e.hp > 0);
  const lowest = s => live(s).reduce((best, e) => !best || e.hp < best.hp ? e : best, null);
  const info = (s, uid) => s.defs[s.cards[uid].key];
  const name = (s, uid) => info(s, uid).name;
  const base = (s, uid) => info(s, uid).baseCost;
  const ethereal = (s, uid) => info(s, uid).ethereal || s.cards[uid].echo;
  const selfExhaust = (s, uid) => s.cards[uid].echo || (info(s, uid).exhaust && !s.cards[uid].noExhaust);
  const keeps = (s, uid) => !ethereal(s, uid) && (info(s, uid).retained || s.cards[uid].keep);
  const qualifying = type => type === ATTACK || type === SKILL;
  const counters = () => ({ plays: 0, attacks: 0, skills: 0, exhausts: 0, discards: 0, damage: 0 });
  const nextTurn = () => ({ energy: 0, draw: 0, block: 0, keepBlock: false, retain: [] });

  function integer(n, label, min = 0, max = 1e6) {
    requireThat(Number.isSafeInteger(n) && n >= min && n <= max, label + '须为 ' + min + ' 至 ' + max + ' 的整数。');
    return n;
  }

  function counted(s, key, amount = 1) {
    s.stats[key] += amount;
    s.total[key] += amount;
    return s.stats[key];
  }

  function note(s, text) {
    s.log.push(text);
    if (s.log.length > 180) s.log.shift();
  }

  function event(s, type, data = {}) { s.events.push({ type, ...data }); }

  // 仅为可重复的洗牌、塞牌和随机攻击。绝不依赖页面全局随机状态。
  function seedNumber(seed) {
    if (Number.isSafeInteger(seed)) return seed >>> 0;
    requireThat(typeof seed === 'string', '种子须为整数或字符串。');
    let v = 2166136261;
    for (const ch of seed) v = Math.imul(v ^ ch.codePointAt(0), 16777619);
    return v >>> 0;
  }

  function rand(s, n) {
    s.rng = (s.rng + 0x6D2B79F5) >>> 0;
    let x = s.rng;
    x = Math.imul(x ^ x >>> 15, x | 1);
    x ^= x + Math.imul(x ^ x >>> 7, x | 61);
    return Math.floor(((x ^ x >>> 14) >>> 0) / 4294967296 * n);
  }

  function shuffle(s, zone) {
    for (let i = zone.length - 1; i > 0; --i) {
      const j = rand(s, i + 1);
      [zone[i], zone[j]] = [zone[j], zone[i]];
    }
  }

  function remove(zone, uid) {
    const at = zone.indexOf(uid);
    requireThat(at !== -1, '这张牌已经离开了原来的位置。');
    zone.splice(at, 1);
  }

  function targetMode(id, type) {
    if (SUPPORT.includes(id)) return 'ally';
    if (AREA.includes(id)) return 'all';
    if (id === 'U13') return 'random';
    if (type === ATTACK || id === 'C12' || id === 'U27') return 'enemy';
    return 'self';
  }

  function definition(row, plus) {
    let { id, name, type, text, cost, keywords } = row;
    if (plus) { name += '+'; text = row.plus; cost = row.costPlus; }
    return {
      id, plus, name, type, text, end: row.end || null, endIfAttack: row.endIfAttack || null, baseCost: cost, target: targetMode(id, type),
      ethereal: keywords.includes('虚无') && !(id==='R26' && plus), retained: keywords.includes('保留'), exhaust: keywords.includes('消耗')
    };
  }

  function extraRow(id) {
    const [name, type, text, plus] = EXTRA[id];
    const cost = id === 'SHRUG' ? 1 : null;
    return { id, name, type, cost, costPlus: cost, text, plus, keywords: id === 'DAZED' ? ['虚无'] : [] };
  }

  // 每个 uid 只属于一个区域。执行中的牌放在 resolving，抽弃洗均不会误取。
  function instance(s, key, options = {}) {
    requireThat(own(s.defs, key), '找不到牌 ' + key + '。');
    const uid = ++s.serial;
    s.cards[uid] = {
      uid, key, discount: 0, keep: false, carried: false, growth: options.growth || 0,
      echo: !!options.echo, noExhaust: !!options.noExhaust
    };
    return uid;
  }

  function prepareDeck(deck) {
    if (Array.isArray(deck)) return { cards: deck, relics: ['L01'] };
    requireThat(deck && Array.isArray(deck.cards), '请提供牌号数组或一条样例牌组。');
    const plus = (deck.plus || []).slice();
    const cards = deck.cards.map(id => {
      const i = plus.indexOf(id);
      if (i < 0) return id;
      plus.splice(i, 1);
      return id + '+';
    });
    if (deck.extra) {
      if (deck.extra === '受伤×1') cards.push('INJURY');
      else if (deck.extra === '铁甲战士的耸肩无视×1') cards.push('SHRUG');
      else throw new Error('未识别的样例额外牌：' + deck.extra);
    }
    const relics = deck.relic ? deck.relic.split(/[、，,]/) : ['L01'];
    return { cards, relics };
  }

  function itemIds(values, kind) {
    requireThat(Array.isArray(values), '请用列表指定遗物和药水。');
    return values.map(value => {
      const id = Object.keys(ITEM_NAMES).find(k => k === value || ITEM_NAMES[k] === value);
      requireThat(id && (id.startsWith('P') === (kind === '药水')), '无法使用' + kind + ' ' + value + '。');
      return id;
    });
  }

  function makeEnemies(opts) {
    const raw = opts.enemies ?? 1;
    const n = integer(Array.isArray(raw) ? raw.length : raw, '木偶数量', 1, 3);
    const defaultHp = [0, 100, 54, 36][n];
    const patterns = [
      [], [[10, 1], [5, 3], [16, 1], [4, 2]],
      [[6, 1], [3, 2], [9, 1], [4, 1]],
      [[4, 1], [2, 2], [6, 1], [3, 1]]
    ][n];
    const dummies = ['枫木偶', '松木偶', '桦木偶'];
    return Array.from({ length: n }, (_, id) => {
      const cfg = Array.isArray(raw) ? raw[id] : {};
      requireThat(cfg && typeof cfg === 'object', '木偶配置须为对象。');
      const maxHp = integer(cfg.maxHp ?? cfg.hp ?? opts.enemyHp ?? defaultHp, '木偶生命上限', 1);
      let intents = cfg.intents;
      if (!intents) intents = patterns.map((_, i) => {
        const [damage, hits] = patterns[(i + id) % patterns.length];
        return { damage, hits };
      });
      requireThat(Array.isArray(intents) && intents.length, '至少给木偶一种意图。');
      return {
        id, name: String(cfg.name || dummies[id]), hp: integer(cfg.hp ?? maxHp, '木偶生命', 1, maxHp), maxHp,
        block: integer(cfg.block ?? 0, '木偶格挡'), strength: integer(cfg.strength ?? 0, '木偶力量', -1e6),
        weak: integer(cfg.weak ?? 0, '虚弱'), vulnerable: integer(cfg.vulnerable ?? 0, '易伤'),
        artifact: integer(cfg.artifact ?? opts.artifact ?? 0, '人工制品'), temporary: 0, mark: 0, marks: [],
        rage: integer(cfg.rage ?? 0, '木偶每张技能的力量', 0, 99),
        intents: intents.map(i => ({ damage: integer(i.damage, '意图伤害'), hits: integer(i.hits ?? 1, '意图段数', 1, 100) }))
      };
    });
  }

  function create(cardsArray, opts = {}) {
    requireThat(Array.isArray(cardsArray), '缺少卡牌设计数据。');
    const rows = new Map(cardsArray.map(row => [row.id, row]));
    for (const id of Object.keys(EXTRA)) rows.set(id, extraRow(id));
    const setup = prepareDeck(opts.deck ?? STANDARD);
    let relics = Array.from(new Set(itemIds(opts.relics ?? setup.relics, '遗物')));
    if (relics.includes('L02')) relics = relics.filter(id => id !== 'L01');
    const maxHp = integer(opts.maxHp ?? 72, '生命上限', 1);
    const s = {
      version: 1, variant: opts.variant, status: 'playing', seed: opts.seed ?? 1, rng: seedNumber(opts.seed ?? 1),
      defs: {}, cards: {}, serial: 0, turn: 0, hp: integer(opts.hp ?? maxHp, '生命', 1, maxHp), maxHp,
      baseEnergy: integer(opts.energy ?? 3, '基础能量') + Number(relics.includes('棱彩宝石')),
      baseDraw: integer(opts.draw ?? 5, '基础抽数', 0, LIMIT), noDraw: !!opts.noDraw,
      maxPlays: integer(opts.maxPlays ?? 0, '出牌上限'), energy: 0, block: integer(opts.block ?? 0, '格挡'),
      strength: integer(opts.strength ?? 0, '力量', -1e6), dexterity: integer(opts.dexterity ?? 0, '敏捷', -1e6),
      hand: [], draw: [], discard: [], exhaust: [], powers: [], resolving: [], next: nextTurn(),
      relics, potions: itemIds(opts.potions ?? ['P01', 'P02', 'P03'], '药水'),
      enemies: makeEnemies(opts), ally: null, knot: null, opened: 0, continues: 0, pivots: 0, response: null, responseKnot: null,
      finishUid: null, bookUid: null, ticketFlipped: false,
      stats: counters(), total: counters(), flags: {}, once: {}, log: [], events: [], pending: null
    };

    // 只装载本局会出现的定义，让每一步撤销快照保持小巧。
    function loadKey(key) {
      if (own(s.defs, key)) return;
      requireThat(typeof key === 'string', '牌号须为字符串。');
      const plus = key.endsWith('+');
      const id = plus ? key.slice(0, -1) : key;
      const row = rows.get(id);
      requireThat(row && (!plus || row.plus), '找不到牌 ' + key + '。');
      s.defs[key] = definition(row, plus);
    }
    for (const key of ['T01', 'T01+', 'DAZED']) loadKey(key);
    function seedZone(list) {
      requireThat(Array.isArray(list), '请用数组指定牌堆。');
      return list.map(item => {
        const rec = typeof item === 'string' ? { id: item } : item;
        requireThat(rec && typeof rec.id === 'string', '请传入牌号或牌实例设置。');
        const key = rec.id + (rec.plus && !rec.id.endsWith('+') ? '+' : '');
        loadKey(key);
        requireThat(!rec.noExhaust || s.defs[key].exhaust, '灵魂之力只能移除牌上原有的消耗。');
        return instance(s, key, { noExhaust: rec.noExhaust });
      });
    }
    s.draw = seedZone(setup.cards);
    s.discard = seedZone(opts.discard ?? []);
    s.exhaust = seedZone(opts.exhaust ?? []);
    for (const uid of seedZone(opts.powers ?? [])) {
      requireThat(info(s, uid).type === POWER, '预置能力区只能放能力牌。');
      enterPower(s, uid);
    }
    const enableAlly = opts.ally ?? Object.values(s.defs).some(row => row.id.startsWith('M'));
    if (enableAlly) s.ally = { block: 0, draw: 0, energy: 0, nextDraw: 0, nextEnergy: 0, acted: false };
    if (opts.knot != null) {
      requireThat(['爪', '翼'].includes(opts.knot) && hasKnot(s), '预设旧结需要六瓣结、双生龙结或白龙形态，且只能设爪或翼。');
      s.knot = opts.knot;
    }
    if (opts.shuffle !== false) shuffle(s, s.draw);
    beginTurn(s, null);
    settle(s);
    return s;
  }

  // 多层能力共享同一触发点，按各自实际升级状况加总数值。
  function power(s, id, normal = 1, upgraded = normal, exclude = null) {
    let value = 0;
    for (const uid of s.powers) {
      const row = info(s, uid);
      if (uid !== exclude && row.id === id) value += row.plus ? upgraded : normal;
    }
    return value;
  }

  function enterPower(s, uid) {
    // 同名牌分开记入场时点。同一实例离场再打也从头计数。
    
    s.powers.push(uid);
  }

  // 下一次真实解结，两种结果只兑现一种。当前解结前调用，故需把本次也算入。
  function dragonForecast(s) {
    return { hit:0, block:0 };
  }
  function once(s, flag) {
    if (s.flags[flag]) return false;
    s.flags[flag] = true;
    return true;
  }

// These methods live inside the *offline* rules closure. No state is shared
  // between the four lanes or carried into the game.
  function labActive(s, key) {
    return s.variant === key && power(s, 'R26') > 0;
  }
  function labOther(type) { return type === ATTACK ? SKILL : ATTACK; }
  function labFree(s, uid) {
    return labActive(s, 'borrow') && s.hand.includes(uid) &&
      s.flags.freeKind === info(s, uid).type && typeof base(s, uid) === 'number';
  }
  function labBefore(s, frame) {
    // A second answer belongs to the ORIGINAL seal. The attack/skill class is
    // tested before the card body, never against a reversed ending.
    if (!s.knot && labActive(s, 'pair') && s.flags.waitingFor === frame.type) {
      s.knot = s.flags.waitingSeal;
      s.flags.waitingSeal = null;
      s.flags.waitingFor = null;
      frame.second = true;
    }
    if (labActive(s, 'loop') || labActive(s,'once') || labActive(s,'silk')) {
      frame.willLink=true;
      // The limit attaches to one physical card, not a name, cost or template.
      // The first manual play spends eligibility even if no previous seal existed.
      if (['once','silk'].includes(s.variant) && power(s,'R26')>0) {
        const seen=s.flags.silkCards||(s.flags.silkCards={});
        if (seen[frame.uid]) {
          note(s, '本回合已用过这张牌 · 只系新结。');
          event(s, 'threadUsed', {uid:frame.uid});
          frame.repeated=true;
        }
        seen[frame.uid]=true;
      }
    }
    if (labActive(s, 'chain')) {
      const n = s.flags.linksMade || 0;
      frame.willLink = n < power(s, 'R26', 2, 3);
    }
  }
  function labAnswer(s, frame) {
    if (frame.response === '转意') s.flags.pivotSeen = true;
    else s.flags.continueSeen = true;
    if (labActive(s, 'pair')) {
      if (!frame.second) {
        s.flags.waitingSeal = frame.oldKnot;
        s.flags.waitingFor = labOther(frame.type);
      }
      frame.extraBase = power(s, 'R26', 0, 1);
    }
    if (labActive(s, 'borrow')) frame.offer = labOther(frame.type);
  }
  function labAfter(s, frame) {
    if (frame.mode !== 'manual' || !qualifying(frame.type) || !active(s)) return;
    if (frame.extraBase) {
      // Repeat ONLY the original base payout, not a second response, L02,
      // L03, L04, Long Night, or the body of the card that opened the knot.
      if (frame.response === '转意') draw(s, 1, '双解加成');
      else if (frame.oldKnot === '翼') block(s, 4, '双解加成');
      else {
        const e = frame.target == null ? lowest(s) : s.enemies[frame.target];
        if (e && e.hp) damage(s, e, 4, '双解加成');
        else note(s, '原目标已倒下，跳过额外尾击。');
      }
    }
    if (!active(s)) return;
    if (frame.offer) {
      s.flags.freeKind = frame.offer;
      note(s, '借势 · 本回合下一张非 X 费' + frame.offer + '免费。');
      event(s,'offer',{kind:frame.offer});
    }
    if (frame.redeemed && power(s, 'R26', 0, 1)) draw(s, 1, '借势加成');
    if (frame.willLink) {
      // C13 only knows how it ends AFTER player placement. Do not run any
      // end-of-turn payouts and do not count this creation as an opening.
      s.knot = finishKnot(s);
      s.flags.linksMade = (s.flags.linksMade || 0) + 1;
      event(s, 'link', {knot:s.knot});
      note(s, (s.variant==='chain'?'连结':s.variant==='loop'?'回环':s.variant==='silk'?'收束':'一线')+' · 当场系好' + s.knot + '结，下一张主动攻击或技能可解。');
    }
  }
  function labCharge(s, uid, auto) {
    if (auto || !labFree(s, uid)) return false;
    const saved = s.cards[uid].echo ? 0 : Math.max(0,base(s,uid)-s.cards[uid].discount);
    s.flags.freeKind = null;
    event(s, 'redeem', {saved, id:info(s,uid).id});
    note(s, '借势 · ' + name(s,uid) + '免费，省下 ' + saved + ' 点能量。');
    return true;
  }

  function cost(s, uid, auto=false) {
    if (!auto && labFree(s,uid)) return 0;
    const c = s.cards[uid], n = base(s, uid);
    if (typeof n !== 'number') return n;
    return c.echo ? 0 : Math.max(0, n - c.discount);
  }

  function reasonCard(s, uid, auto = false) {
    const row = info(s, uid);
    if (!active(s)) return '训练已结束。';
    if (s.pending) return '请先完成当前选择。';
    if (!auto && !s.hand.includes(uid)) return '此牌不在手中。';
    if (s.maxPlays && s.stats.plays >= s.maxPlays) return '本回合已达出牌上限。';
    if (row.baseCost == null) return '这张牌无法打出。';
    if (row.id.startsWith('M') && !s.ally) return '需要开启伙伴替身。';
    if (!auto && typeof cost(s, uid) === 'number' && cost(s, uid) > s.energy) return '能量不足。';
    return '';
  }

  function reasonPotion(s, id) {
    if (!active(s)) return '训练已结束。';
    if (s.pending) return '请先完成当前选择。';
    if (id === 'P02') {
      if (s.hand.length === LIMIT) return '手牌已满。';
      if (!s.discard.length) return '弃牌堆中没有牌。';
    }
    return '';
  }

  function intent(s, e) {
    if (!e.hp) return { damage: 0, hits: 0, total: 0, text: '已倒下' };
    const plan = e.intents[(s.turn - 1) % e.intents.length];
    const raw = plan.damage ? Math.max(0, plan.damage + e.strength + e.temporary) : 0;
    const damage = Math.floor(raw * (e.weak ? 0.75 : 1));
    const hits = plan.hits;
    const text = !plan.damage ? '停手' : '攻击 ' + damage + (hits > 1 ? ' × ' + hits : '');
    return { damage, hits, total: damage * hits, text };
  }

  function finishKnot(s) {
    if (!hasKnot(s)) return null;
    if (!s.finishUid) return power(s, 'R26') && s.variant==='chain' ? '爪' : null;
    const row = info(s, s.finishUid);
    if (row.endIfAttack && s.flags.topAttack) return row.endIfAttack;
    return row.end || (row.type === ATTACK ? '爪' : '翼');
  }

  function forecast(s) {
    if (!active(s)) return { energy: 0, draw: 0, block: 0, keepBlock: false };
    const last = s.finishUid ? info(s, s.finishUid) : null;
    const end = last?.id;
    const retained = s.hand.some(uid => keeps(s, uid));
    const ethereals = s.hand.filter(uid => ethereal(s, uid)).length;
    return {
      energy: Math.max(0, s.baseEnergy + s.next.energy + Number(end === 'R05' || end === 'C17')),
      draw: Math.max(0, s.baseDraw + s.next.draw + Number(end === 'C15') + (end === 'C19' ? (last.plus ? 2 : 1) : 0)),
      block: s.next.block + (end === 'U16' ? (last.plus ? 11 : 8) : 0) + (retained ? power(s, 'U32', 5, 8) : 0)
        + Math.min(12, s.exhaust.length + ethereals) * power(s, 'R18'),
      keepBlock: s.next.keepBlock
    };
  }

  function cardView(s, uid) {
    const row = info(s, uid), c = s.cards[uid];
    let text = row.text;
    if (c.noExhaust) text = text.replace('消耗。', '');
    if (c.echo) {
      if (!row.ethereal) text = '虚无。' + text;
      if (!row.exhaust || c.noExhaust) text += '消耗。';
    }
    if (row.id === 'U07' && c.growth) text = text.replace(/造成\d+点/, '造成' + ((row.plus ? 11 : 8) + c.growth) + '点');
    const reason = reasonCard(s, uid);
    return {
      uid, id: row.id, plus: row.plus, name: row.name, type: row.type, target: row.target, text,
      cost: cost(s, uid), baseCost: row.baseCost, playable: !reason, reason,
      retained: keeps(s, uid), carried: c.carried, ethereal: ethereal(s, uid),
      exhaust: selfExhaust(s, uid), echo: c.echo, growth: c.growth, noExhaust: c.noExhaust
    };
  }

  function view(s) {
    const cards = zone => zone.map(uid => cardView(s, uid));
    const powers = [];
    for (const uid of s.powers) {
      const { id, name, text, plus } = info(s, uid);
      const held = powers.find(p => p.id === id && p.plus === plus);
      if (held) ++held.value;
      else powers.push({ id, name, text, plus, value: 1 });
    }
    const enemies = s.enemies.map(e => ({
      id: e.id, name: e.name, hp: e.hp, maxHp: e.maxHp, block: e.block,
      strength: e.strength + e.temporary, temporary: e.temporary,
      weak: e.weak, vulnerable: e.vulnerable, artifact: e.artifact, rage: e.rage, mark: e.mark, intent: intent(s, e)
    }));
    const potions = s.potions.map((id, index) => {
      const reason = reasonPotion(s, id);
      const overflow = id === 'P01' ? Math.max(0, s.hand.length + 2 - LIMIT) : 0;
      return { id, name: ITEM_NAMES[id], index, playable: !reason, reason, overflow };
    });
    const ready = active(s) && !s.pending;
    let pending = null;
    if (s.pending) {
      const { kind, title, min, max, ids, peek } = s.pending;
      const options = ids.map(uid => {
        if (kind === 'target') {
          const e = s.enemies[uid];
          return { uid, id: uid, label: e.name + ' · ' + e.hp + '/' + e.maxHp };
        }
        const c = cardView(s, uid);
        return { ...c, label: c.name + (c.echo ? ' · 书中复制' : '') + ' #' + uid };
      });
      pending = { kind, title, min, max, options, peek: cards(peek) };
    }
    return {
      status: s.status, turn: s.turn, hp: s.hp, maxHp: s.maxHp, energy: s.energy, block: s.block,
      strength: s.strength, dexterity: s.dexterity, knot: s.knot, opened: s.opened, continues: s.continues, pivots: s.pivots, blockGains: s.flags.blockGains || 0, response: s.response, responseKnot: s.responseKnot || null, finish: finishKnot(s),
      lastCard: s.finishUid ? cardView(s, s.finishUid) : null, hand: cards(s.hand), draw: cards(s.draw),
      discard: cards(s.discard), exhaust: cards(s.exhaust), powers, relics: s.relics.slice(), potions,
      enemies, ally: s.ally && { ...s.ally, playable: ready && !s.ally.acted },
      canEnd: ready, canRest: s.status === 'won' && has(s, 'L10') && !s.ticketFlipped,
      ticketFlipped: s.ticketFlipped, log: s.log.slice(), events: copy(s.events), pending,
      stats: { ...s.stats }, total: { ...s.total }, next: forecast(s), seed: s.seed,
      noDraw: s.noDraw, maxPlays: s.maxPlays, melt: s.flags.melt || 0
    };
  }

  // 询问点保存可复现的输入，不把闭包或 DOM 引用塞进状态。
  class Choice {
    constructor(data) { this.data = data; }
  }

  function ask(ctx, title, ids, min, max, peek = [], kind = 'cards') {
    const { s } = ctx;
    if (!active(s)) return [];
    max = Math.min(max, ids.length);
    if (!max) {
      note(s, title + ' · 无可选对象。');
      return [];
    }
    const answer = ctx.answers[ctx.cursor++];
    if (!answer) throw new Choice({ kind, title, min, max, ids: ids.slice(), peek: peek.slice() });
    requireThat(Array.isArray(answer) && answer.length >= min && answer.length <= max,
      '本次需要选择 ' + (min === max ? min : min + ' 至 ' + max) + ' 项。');
    requireThat(new Set(answer).size === answer.length && answer.every(id => ids.includes(id)),
      '请选择当前候选，不可重复选择。');
    if (!answer.length) note(s, title + ' · 已跳过。');
    return answer.slice();
  }

  function aim(ctx, supplied) {
    const ids = live(ctx.s).map(e => e.id);
    if (supplied == null) return ask(ctx, '选择一名木偶', ids, 1, 1, [], 'target')[0];
    requireThat(ids.includes(supplied), '请选择仍在场的木偶。');
    return supplied;
  }

  function addEnergy(s, amount, source) {
    if (!active(s)) return;
    s.energy += amount;
    note(s, source + ' · 获得 ' + amount + ' 点能量。');
    event(s, 'energy', { amount, source });
  }

  function increase(s, key, amount, source) {
    if (!active(s) || !amount) return;
    s[key] += amount;
    note(s, source + ' · ' + (key === 'strength' ? '力量' : '敏捷') + ' +' + amount + '。');
    event(s, key, { amount, source });
  }

  // 先让最后一张牌离开打出区，再发送唯一的终场事件。
  function settle(s) {
    if (active(s)) return;
    s.next = nextTurn();
    note(s, s.status === 'won' ? '所有木偶倒下，训练获胜。' : '生命耗尽，训练结束。');
    event(s, s.status);
  }

  function hurt(s, n, source) {
    if (!active(s)) return;
    const blocked = Math.min(s.block, n);
    const amount = Math.min(s.hp, n - blocked);
    s.block -= blocked;
    s.hp -= amount;
    event(s, 'hurt', { source, amount, blocked });
    note(s, source + ' · 挡住 ' + blocked + '，失去 ' + amount + ' 点生命。');
    if (s.hp <= 0) s.status = 'lost';
  }

  function damage(s, e, n, source) {
    if (!active(s) || !e || !e.hp) return;
    const blocked = Math.min(e.block, n);
    const amount = Math.min(e.hp, n - blocked);
    e.block -= blocked;
    e.hp -= amount;
    counted(s, 'damage', amount);
    event(s, 'hit', { source, target: e.id, amount, blocked });
    note(s, source + ' → ' + e.name + ' · ' + amount + ' 伤害' + (blocked ? '，抵挡 ' + blocked : '') + '。');
    if (!live(s).length) s.status = 'won';
  }

  function fixedAll(s, n, source) {
    for (const e of live(s)) damage(s, e, n, source);
  }

  function debuff(s, e, key, n, source) {
    if (!e || !e.hp || !active(s)) return;
    const label = { weak: '虚弱', vulnerable: '易伤', strength: '力量下降', temporary: '本回合力量下降' }[key];
    if (e.artifact > 0) {
      --e.artifact;
      note(s, e.name + '的人工制品抵消了' + label + '。');
      return;
    }
    e[key] += (key === 'strength' || key === 'temporary') ? -n : n;
    note(s, source + ' → ' + e.name + ' · ' + label + ' ' + n + '。');
    event(s, 'debuff', { source, target: e.id, name: label, amount: n });
    if (key === 'weak' && power(s, 'R21') && once(s, 'R21')) increase(s, 'dexterity', power(s, 'R21', 2), '薄冰');
  }

  function allyBlock(s, amount, source) {
    if (!active(s) || !s.ally || !amount) return;
    s.ally.block += amount;
    note(s, source + ' · 伙伴获得 ' + amount + ' 点格挡。');
  }

  function block(s, n, source, byCard = false) {
    if (!active(s) || !n) return;
    const amount = Math.max(0, n + (byCard ? s.dexterity : 0));
    if (amount <= 0) return;
    s.block += amount;
    s.flags.blockGains = (s.flags.blockGains || 0) + 1;
    event(s, 'block', { source, amount });
    note(s, source + ' · 获得 ' + amount + ' 点格挡。');
    for (const uid of s.hand) if (info(s, uid).id === 'U10') ++s.cards[uid].discount;
    if (power(s, 'M04') && once(s, 'M04')) allyBlock(s, power(s, 'M04', 7), '同舟');
    if (power(s, 'U28') && once(s, 'U28')) fixedAll(s, power(s, 'U28', 5, 7), '逆鳞');
  }

  function draw(s, n, source, start = false) {
    if (!active(s) || !n) return;
    if (s.noDraw && !start) {
      note(s, source + ' · 当前禁止额外抽牌。');
      return;
    }
    const names = [];
    while (n-- > 0) {
      if (s.hand.length >= LIMIT) {
        note(s, '手牌已满，停止抽牌。');
        break;
      }
      if (!s.draw.length) {
        if (!s.discard.length) break;
        s.draw = s.discard.splice(0);
        shuffle(s, s.draw);
        note(s, '弃牌洗回抽牌堆。');
      }
      const uid = s.draw.shift();
      s.hand.push(uid);
      names.push(name(s, uid));
      event(s, 'draw', { uid, id: info(s, uid).id });
    }
    note(s, source + (names.length ? ' · 抽到' + names.join('、') + '。' : ' · 没有抽到牌。'));
  }

  function generate(s, key, source, opts = {}) {
    if (!active(s)) return;
    const uid = instance(s, key, opts);
    const full = s.hand.length >= LIMIT;
    (full ? s.discard : s.hand).push(uid);
    note(s, source + ' · ' + name(s, uid) + (full ? '因手满进入弃牌堆。' : '加入手牌。'));
    event(s, 'generate', { uid, id: info(s, uid).id, overflow: full });
  }

  function scales(s, count, source, plus = false) {
    for (let i = 0; i < count; ++i) generate(s, plus ? 'T01+' : 'T01', source);
  }

  function scaleRelic(s) {
    if (has(s, 'L05') && once(s, 'L05')) block(s, 4, '小银秤');
  }

  function discardCard(s, uid, source) {
    remove(s.hand, uid);
    s.discard.push(uid);
    counted(s, 'discards');
    note(s, source + ' · 丢弃' + name(s, uid) + '。');
    event(s, 'discard', { uid, id: info(s, uid).id, source });
    scaleRelic(s);
    if (power(s, 'U30') && once(s, 'U30')) draw(s, power(s, 'U30', 2, 3), '风读');
  }

  function exhaustCard(s, uid, source, during = true) {
    s.exhaust.push(uid);
    note(s, source + ' · 消耗' + name(s, uid) + '。');
    event(s, 'exhaust', { uid, id: info(s, uid).id, source });
    if (!during) return;
    counted(s, 'exhausts');
    if (!active(s)) return;
    scaleRelic(s);
    if (power(s, 'U29') && (s.flags.U29 || 0) < 3) {
      s.flags.U29 = (s.flags.U29 || 0) + 1;
      block(s, power(s, 'U29', 4, 5), '旧伤成甲');
    }
    if (power(s, 'R25') && (s.flags.R25 || 0) < 4) {
      s.flags.R25 = (s.flags.R25 || 0) + 1;
      damage(s, lowest(s), power(s, 'R25', 4 + 2 * (s.flags.R25 - 1)), '白龙过隙');
    }
    if (has(s, 'L08') && s.total.exhausts === 3) {
      increase(s, 'strength', 2, '空心龙角');
      increase(s, 'dexterity', 1, '空心龙角');
    }
  }

  function consume(s, ids, source) {
    const locked = ids.filter(uid => s.hand.includes(uid));
    for (const uid of locked) remove(s.hand, uid);
    for (const uid of locked) exhaustCard(s, uid, source);
    return locked.length;
  }

  function move(s, uid, from, to, source, discount = 0) {
    if (to === 'hand' && s.hand.length >= LIMIT) return false;
    remove(s[from], uid);
    if (to === 'draw') s.draw.unshift(uid);
    else s[to].push(uid);
    if (typeof base(s, uid) === 'number') s.cards[uid].discount += discount;
    const verb = { draw: '放到抽牌堆顶', hand: '加入手牌', discard: '移入弃牌堆' }[to];
    note(s, source + ' · ' + name(s, uid) + verb + '。');
    if (from === 'discard' && has(s, 'L06') && once(s, 'L06')) addEnergy(s, 1, '逆水梭');
    return true;
  }

  function retainChoice(ctx, count, source, attackOnly = false) {
    const { s } = ctx;
    const available = s.hand.filter(uid => !keeps(s, uid) && !ethereal(s, uid) && (!attackOnly || info(s, uid).type === ATTACK));
    const choice = ask(ctx, source + ' · 选择保留的手牌', available, 0, count);
    for (const uid of choice) {
      s.cards[uid].keep = true;
      note(s, source + ' · 本轮保留' + name(s, uid) + '。');
    }
    return choice;
  }

  function peek(s, count, source) {
    const ids = s.draw.slice(0, count);
    if (ids.length) note(s, source + ' · 牌顶依次为' + ids.map(x => name(s, x)).join('、') + '。');
    return ids;
  }

  function potion(ctx, index) {
    const s = ctx.s;
    integer(index, '药水位置', 0, s.potions.length - 1);
    const id = s.potions[index];
    const reason = reasonPotion(s, id);
    requireThat(!reason, reason);
    let choice;
    if (id === 'P02') choice = ask(ctx, '倒流沙 · 选一张弃牌回手并减费', s.discard, 1, 1)[0];
    s.potions.splice(index, 1);
    note(s, '饮用' + ITEM_NAMES[id] + '。');
    event(s, 'potion', { id });
    if (id === 'P01') scales(s, 2, '鳞光露', true);
    if (id === 'P02') move(s, choice, 'discard', 'hand', '倒流沙', 1);
    if (id === 'P03') {
      s.next.retain.push({ source: '明日酿', count: 3 });
      s.next.energy += 2;
    }
  }

  function followUp(ctx, target) {
    const s = ctx.s;
    requireThat(s.ally && !s.ally.acted, '当前没有可以追击的伙伴。');
    const e = s.enemies[aim(ctx, target)];
    s.ally.acted = true;
    if (e.mark) {
      const marks = e.marks.splice(0);
      e.mark = 0;
      for (const layers of marks) debuff(s, e, 'vulnerable', layers, '指路');
    }
    damage(s, e, e.vulnerable ? 9 : 6, '伙伴追击');
  }

  function respond(s, frame) {
    const { response, oldKnot, target } = frame;
    if (!response || !active(s)) return;
    if (response === '续写') {
      if (oldKnot === '爪') {
        if (has(s, 'L03') && !s.once.L03) {
          s.once.L03 = true;
          fixedAll(s, 4, '蜕下的尾尖');
        } else {
          const e = target == null ? lowest(s) : s.enemies[target];
          if (e && e.hp) damage(s, e, 4, '爪结尾击');
          else note(s, '原目标已倒下，尾击停止。');
        }
      } else block(s, 4, '翼结续写');
      if (has(s, 'L02') && (s.variant!=='silk' || once(s,'l02SilkScale'))) scales(s, 1, '双生龙结');
    } else {
      draw(s, 1, '转意');
      if (has(s, 'L02') && (s.variant!=='silk' || once(s,'l02SilkRefund'))) addEnergy(s, 1, '双生龙结');
      if (has(s, 'L04') && !s.once.L04) {
        s.once.L04 = true;
        addEnergy(s, 1, '褪色书签');
      }
      block(s, power(s, 'R20', 6, 9), '长夜将尽');
    }

  }

  function playTriggers(s, frame) {
    const { uid, type, attackNo, skillNo, value, twoEach } = frame;
    // 仅用于指定木偶。计实际打出的技能，手牌被消耗不会激怒。
    if (type === SKILL) for (const e of live(s)) if (e.rage) {
      e.strength += e.rage;
      note(s, e.name + ' · 激怒，力量增加' + e.rage + '。');
    }
    if (type === ATTACK && attackNo === 2) increase(s, 'strength', power(s, 'U31', 1, 2), '晨练');
    if (type === SKILL && skillNo % 3 === 0 && has(s, '开信刀')) fixedAll(s, 5, '开信刀');
    if (type === SKILL && skillNo === 3 && power(s, 'R24')) {
      fixedAll(s, power(s, 'R24', 9, 13), '吞云吐雾');
      addEnergy(s, power(s, 'R24'), '吞云吐雾');
    }
    const fee = base(s, uid);
    if (typeof fee === 'number' && fee >= 2) {
      const draft = power(s, 'U33', 1, 2, uid);
      const weight = power(s, 'R19', 2, 3, uid);
      if (draft && once(s, 'U33')) draw(s, draft, '腹稿');
      if (weight && once(s, 'R19')) increase(s, 'strength', weight, '一字千钧');
    }
    if (value === 0 && power(s, 'R22') && once(s, 'R22')) draw(s, power(s, 'R22', 1, 2), '风眼');
    if (twoEach) draw(s, 2, '两面印');
    respond(s, frame);
  }

  function registerPlay(s, uid, target, mode, value, x) {
    const { id, name, type } = info(s, uid);
    const manual = mode === 'manual';
    const frame = {
      uid, id, type, mode, target, value, x, playNo: counted(s, 'plays'),
      attackNo: type === ATTACK ? counted(s, 'attacks') : 0,
      skillNo: type === SKILL ? counted(s, 'skills') : 0,
      zeroBefore: !!s.flags.zero, response: null, oldKnot: null, twoEach: false, melt: []
    };
    if (value === 0) s.flags.zero = true;
    if (type === ATTACK) {
      frame.melt = s.flags.meltCasts || [];
      s.flags.meltCasts = [];
      s.flags.melt = 0;
    }
    const action = { manual: '打出', auto: '自动打出', replay: '重放' }[mode];
    event(s, 'play', { uid, id, name, mode, target, value, paid: manual ? (value === 'X' ? x : value) : 0 });
    note(s, action + name + (target == null ? '' : ' → ' + s.enemies[target].name) + '。');
    if (manual && qualifying(type)) {
      s.flags.topAttack = false;
      s.finishUid = uid;
      if (value !== 'X' && !s.cards[uid].echo) s.bookUid = uid;
      labBefore(s,frame);
      if (s.knot && !frame.repeated) {
        ++s.opened;
        frame.oldKnot = s.knot;
        frame.response = s.knot === (type === ATTACK ? '爪' : '翼') ? '续写' : '转意';
        if (frame.response === '续写') ++s.continues; else ++s.pivots;
        labAnswer(s,frame);
        s.response = frame.response;
        s.responseKnot = frame.oldKnot;
        s.knot = null;
        note(s, frame.oldKnot + '结 · ' + s.response + '。');
        event(s, 'response', { name: s.response, knot: frame.oldKnot });
      }
      const key = type === ATTACK ? 'manualA' : 'manualS';
      s.flags[key] = (s.flags[key] || 0) + 1;
      frame.twoEach = has(s, 'L07') && s.flags.manualA >= 2 && s.flags.manualS >= 2 && once(s, 'L07');
    }
    return frame;
  }

  // 本体只管牌文。主动/重放、次数、遗物和出牌区移动由外层统一处理。
  function cardBody(ctx, f) {
    const { s } = ctx;
    const { uid, id, target, response } = f;
    const row = info(s, uid), source = row.name, enemy = s.enemies[target];
    const n = (plain, plus) => row.plus ? plus : plain;
    const guard = amount => block(s, amount, source, true);
    const take = count => draw(s, count, source);
    const addScales = count => scales(s, count, source);
    const seen = new Set();
    function prime(e) {
      if (!e || seen.has(e.id)) return;
      seen.add(e.id);
      for (const layers of f.melt) debuff(s, e, 'vulnerable', layers, '化雪');
    }
    function strike(amount, e = enemy) {
      if (!e || !e.hp || !active(s)) return;
      prime(e);
      const raw = Math.max(0, amount + s.strength);
      damage(s, e, Math.floor(raw * (e.vulnerable ? 1.5 : 1)), source);
    }
    function all(amount) { for (const e of live(s)) strike(amount, e); }
    function askCards(title, ids, min = 1, max = 1, top = []) {
      return ask(ctx, source + ' · ' + title, ids, min, max, top);
    }
    function hand(title, min = 1, max = 1) { return askCards(title, s.hand, min, max); }
    function putOnTop(min) {
      const id = hand('手牌置于抽牌堆顶', min)[0];
      return id && move(s, id, 'hand', 'draw', source) ? id : null;
    }
    function discardOne(min = 1) {
      const id = hand('丢弃一张手牌', min)[0];
      if (id) discardCard(s, id, source);
      return id;
    }
    function recoverTop(type, min) {
      const ids = s.discard.filter(x => info(s, x).type === type);
      const id = askCards('从弃牌堆选一张' + type + '置顶', ids, min)[0];
      return id && move(s, id, 'discard', 'draw', source);
    }
    function burn(max, min = 0) { return consume(s, hand('选择消耗的手牌', min, max), source); }
    function weaken(n) { for (const e of live(s)) debuff(s, e, 'weak', n, source); }

    switch (id) {
      case 'B01': strike(n(6, 9)); break;
      case 'B02': guard(n(5, 8)); break;
      case 'B03': strike(n(8, 11)); break;
      case 'B04': guard(n(7, 10)); break;
      case 'C01':
        strike(n(7, 10));
        if (response === '续写') strike(n(5, 8));
        break;
      case 'C02': all(n(6, 9) + (s.response ? 3 : 0)); break;
      case 'C03':
        strike(n(3, 5));
        if (response === '转意') debuff(s, enemy, 'vulnerable', n(1, 2), source);
        break;
      case 'C04':
        strike(n(12, 16));
        debuff(s, enemy, 'vulnerable', n(2, 3), source);
        break;
      case 'C05':
        for (let i = 0; i < (s.stats.skills ? 3 : 2); ++i) strike(n(4, 6));
        break;
      case 'C06': strike(n(8, 11)); take(response === '续写' ? 2 : 1); break;
      case 'C07': strike(n(6, 9)); addScales(1); break;
      case 'C08': strike(n(14, 18) + (s.block ? 5 : 0)); break;
      case 'C09': strike(n(10, 13)); if (recoverTop(SKILL, 0)) ++s.next.draw; break;
      case 'C10':
        strike(n(8, 10));
        debuff(s, enemy, 'weak', n(1, 2), source);
        break;
      case 'C11': guard(n(6, 9)); retainChoice(ctx, 1, source); break;
      case 'C12': debuff(s, enemy, 'weak', n(2, 3), source); take(1); break;
      case 'C13': {
        take(n(1, 2));
        const placed = putOnTop(0);
        if (f.mode === 'manual') s.flags.topAttack = !!placed && info(s, placed).type === ATTACK;
        break;
      }
      case 'C14': guard(n(5, 8)); if (burn(1)) addScales(1); break;
      case 'C15': take(n(2, 3)); discardOne(); break;
      case 'C16': guard(n(4, 7) + (response === '续写' ? 3 : 0)); break;
      case 'C17': take(n(1, 2)); break;
      case 'C18': addScales(n(2, 3)); break;
      case 'C19': guard(n(14, 18)); break;
      case 'C20':
        guard(n(6, 9));
        if (s.stats.attacks > 0) guard(4);
        break;
      case 'U01':
        strike(n(9, 12));
        if (enemy.weak) debuff(s, enemy, 'vulnerable', n(2, 3), source);
        break;
      case 'U02':
        all(n(6, 9));
        if (s.stats.exhausts) all(n(6, 9));
        break;
      case 'U03': strike(n(5, 7) * (1 + (s.flags.blockGains || 0))); break;
      case 'U04':
        strike(n(18, 23));
        if (f.attackNo === 1) take(2);
        break;
      case 'U05': {
        strike(n(4, 6));
        const pick = discardOne(0);
        if (pick && info(s, pick).type === SKILL) strike(4);
        break;
      }
      case 'U06': all(n(11, 15)); weaken(n(1, 2)); break;
      case 'U07': strike(n(8, 11) + s.cards[uid].growth); break;
      case 'U08': strike(n(7, 10)); if (f.zeroBefore) take(2); break;
      case 'U09': {
        strike(n(8, 11));
        const top = peek(s, n(2, 4), source);
        const pick = askCards('可拿取一张，余牌原序放回', top, 0, Math.min(1, LIMIT - s.hand.length), top)[0];
        if (pick) move(s, pick, 'draw', 'hand', source);
        break;
      }
      case 'U10': strike(n(24, 31)); break;
      case 'U11': strike(n(12, 16)); addScales(n(1, 2)); break;
      case 'U12': {
        strike(n(8, 11));
        const ids = s.discard.filter(x => info(s, x).type === SKILL && base(s, x) === 0);
        const pick = askCards('回收一张原费为0的技能', ids, 0, Math.min(1, LIMIT - s.hand.length))[0];
        if (pick) move(s, pick, 'discard', 'hand', source);
        break;
      }
      case 'U13':
        for (let i = 0; i < 3 && active(s); i++) {
          const targets = live(s);
          strike(n(3, 4), targets[rand(s, targets.length)]);
        }
        if (seen.size) guard(n(2, 3) * seen.size);
        break;
      case 'U14': {
        const count = burn(2);
        for (let i = 0; i < count; ++i) guard(n(4, 6));
        break;
      }
      case 'U15':
        addEnergy(s, 1, source);
        if (putOnTop(0)) s.next.draw += n(1, 2);
        break;
      case 'U16': guard(n(8, 11)); break;
      case 'U17': guard(n(7, 9)); take(s.flags.pivotSeen ? n(2, 3) : 1); break;
      case 'U18': {
        take(n(2, 3));
        const kept = retainChoice(ctx, 1, source);
        if (kept.length && info(s, kept[0]).type === ATTACK) guard(7);
        break;
      }
      case 'U19':
        weaken(n(1, 2));
        guard(n(4, 5) * live(s).filter(e => e.weak > 0).length);
        break;
      case 'U20': {
        const top = peek(s, n(3, 5), source);
        const choice = askCards('任选牌顶的牌移入弃牌堆', top, 0, top.length, top);
        for (const pick of choice) move(s, pick, 'draw', 'discard', source);
        break;
      }
      case 'U21': guard(n(6, 9)); recoverTop(ATTACK, 1); break;
      case 'U22': take(n(3, 4)); --s.next.draw; break;
      case 'U23': take(n(3, 4)); burn(1, 1); break;
      case 'U24': {
        const ids = s.draw.filter(x => info(s, x).type === ATTACK);
        const pick = askCards('检索一张攻击并减费', ids, 1, Math.min(1, LIMIT - s.hand.length))[0];
        if (pick) move(s, pick, 'draw', 'hand', source, n(1, 2));
        break;
      }
      case 'U25':
        guard(n(5, 8));
        (s.flags.meltCasts ||= []).push(n(1, 2));
        s.flags.melt = (s.flags.melt || 0) + n(1, 2);
        break;
      case 'U26': take(2); discardOne(); addScales(n(1, 2)); break;
      case 'U27': debuff(s, enemy, 'temporary', n(7, 10), source); guard(n(6, 9)); break;
      case 'R01':
        strike(n(14, 18));
        if (s.flags.pivotSeen) { strike(n(14, 18)); guard(n(8, 12)); }
        break;
      case 'R02': {
        prime(enemy);
        const times = 3 + Math.min(enemy.vulnerable, 4);
        for (let i = 0; i < times; ++i) strike(n(5, 6));
        break;
      }
      case 'R03':
        for (let i = 0; i < f.x && active(s); ++i) all(n(5, 6) + Math.min(5, s.opened) * n(1, 2));
        break;
      case 'R04':
        all(n(9, 13));
        all(s.block);
        if (s.flags.blockGains >= 3) all(Math.floor(s.block / 2));
        break;
      case 'R05': --s.next.energy; strike(n(19, 25)); break;
      case 'R06': {
        strike(n(9, 12));
        const count = burn(3);
        for (let i = 0; i < count; ++i) strike(n(6, 8));
        break;
      }
      case 'R07':
        all(n(14, 18));
        for (const e of live(s)) if (e.weak) debuff(s, e, 'strength', n(2, 3), source);
        break;
      case 'R08': {
        const times = 1 + Math.min(4, Math.floor(s.exhaust.length / 2));
        for (let i = 0; i < times && enemy.hp && active(s); ++i) strike(n(6, 8));
        break;
      }
      case 'R09': {
        const count = consume(s, s.hand.slice(), source);
        for (let i = 0; i < count; ++i) {
          take(1);
          guard(n(3, 4));
        }
        break;
      }
      case 'R10': {
        ++s.next.energy;
        addEnergy(s, n(2, 3), source);
        const pos = rand(s, s.draw.length + 1);
        s.draw.splice(pos, 0, instance(s, 'DAZED'));
        note(s, '登云梯 · 一张晕眩洗入抽牌堆。');
        break;
      }
      case 'R11': guard(n(14, 19)); s.next.block += s.block; break;
      case 'R12': {
        const ids = askCards('选择回手的弃牌', s.discard, 0, Math.min(n(2, 3), LIMIT - s.hand.length));
        for (const pick of ids) move(s, pick, 'discard', 'hand', source, 1);
        break;
      }
      case 'R13':
        s.next.retain.push({ source, count: 3 });
        ++s.next.energy;
        s.next.draw += 2;
        break;
      case 'R14': {
        const top = peek(s, n(4, 6), source);
        const ids = top.filter(x => qualifying(info(s, x).type) && base(s, x) !== 'X' && !reasonCard(s, x, true));
        const picks = askCards('至多两张非X攻技，按牌堆顺序免费自动打出', ids, 0, 2, top);
        for (const pick of top) {
          if (!picks.includes(pick) || !active(s)) continue;
          if (s.draw.includes(pick) && !reasonCard(s, pick, true)) play(ctx, pick, null, true);
          else note(s, source + ' · 跳过已移走或无法打出的' + name(s, pick) + '。');
        }
        break;
      }
      case 'R15':
        weaken(n(1, 2));
        for (const e of live(s)) debuff(s, e, 'vulnerable', n(1, 2), source);
        break;
      case 'R16': take(n(3, 4)); if (putOnTop(0)) addScales(1); break;
      case 'R17': guard(10 + 3 * s.stats.exhausts); s.next.keepBlock = true; break;
      case 'A01': guard(n(16, 22)); take(2); ++s.next.energy; break;
      case 'M01':
        guard(n(6, 8));
        allyBlock(s, n(6, 8), source);
        break;
      case 'M02':
        s.ally.draw += n(2, 3);
        note(s, source + ' · 伙伴额外抽 ' + n(2, 3) + ' 张。');
        addScales(1);
        break;
      case 'M03':
        strike(n(8, 11));
        if (enemy.hp) { enemy.mark += n(1, 2); enemy.marks.push(n(1, 2)); }
        break;
      case 'M05':
        s.ally.nextDraw += 2;
        ++s.ally.nextEnergy;
        take(2);
        note(s, source + ' · 伙伴下回合额外抽 2 张并获得 1 点能量。');
        break;
      case 'T01': guard(n(3, 5)); break;
      case 'SHRUG': guard(n(8, 11)); take(1); break;
      // 这些能力只有持续效果，由出牌、弃耗、起手或收笔节点读取。
      case 'U30': case 'U31': case 'U34': case 'R20': case 'R21': case 'R23':
      case 'U28': case 'U29': case 'U32': case 'U33': case 'U35':
      case 'R18': case 'R19': case 'R22': case 'R24': case 'R25': case 'R26':
      case 'A02': case 'M04': break;
      default: throw new Error('这张牌还没有训练场结算规则：' + id);
    }
  }

  function play(ctx, uid, suppliedTarget, auto = false) {
    const { s } = ctx;
    const zone = auto ? s.draw : s.hand;
    requireThat(zone.includes(uid), auto ? '牌顶已变化。' : '请从当前手牌选择一张牌。');
    const reason = reasonCard(s, uid, auto);
    requireThat(!reason, reason);
    const row = info(s, uid);
    const target = row.target === 'enemy' ? aim(ctx, suppliedTarget) : null;
    const value = cost(s, uid, auto);
    const redeemed = labCharge(s,uid,auto);
    const x = value === 'X' ? s.energy : 0;
    if (!auto) s.energy -= value === 'X' ? x : value;
    remove(zone, uid);
    s.resolving.push(uid);
    let replays = 0;
    if (!auto && row.type === ATTACK && s.cards[uid].carried && power(s, 'R23') && once(s, 'R23')) {
      replays = power(s, 'R23');
    }
    for (let i = 0; i <= replays && active(s); ++i) {
      if (i && target != null && s.enemies[target].hp <= 0) {
        note(s, '原目标已经倒下，重读停止。');
        break;
      }
      if (i && s.maxPlays && s.stats.plays >= s.maxPlays) {
        note(s, '达到出牌上限，重读停止。');
        break;
      }
      const mode = i ? 'replay' : (auto ? 'auto' : 'manual');
      const frame = registerPlay(s, uid, target, mode, value, x);
      frame.redeemed = redeemed && i === 0;
      cardBody(ctx, frame);
      if (active(s)) playTriggers(s, frame);
      if (active(s)) labAfter(s, frame);
    }
    remove(s.resolving, uid);
    if (row.type === POWER) {
      enterPower(s, uid);
      note(s, row.name + ' · 能力生效。');
    } else if (selfExhaust(s, uid)) exhaustCard(s, uid, row.name);
    else s.discard.push(uid);
  }

  function beginTurn(s, record) {
    const start = s.next;
    ++s.turn;
    s.stats = counters();
    s.flags = {};
    s.response = null;
    s.responseKnot = null;
    s.finishUid = null;
    s.bookUid = null;
    s.next = nextTurn();
    if (s.turn > 1 && !start.keepBlock) s.block = 0;
    s.energy = Math.max(0, s.baseEnergy + start.energy);
    if (s.ally) {
      s.ally = {
        block: 0, draw: s.ally.nextDraw, energy: s.ally.nextEnergy,
        nextDraw: 0, nextEnergy: 0, acted: false
      };
    }
    event(s, 'turn', { turn: s.turn });
    note(s, '第 ' + s.turn + ' 回合 · ' + s.energy + ' 点能量，' + (s.knot ? s.knot + '结待解' : '空结') + '。');
    block(s, start.block, '预存格挡');
    block(s, Math.min(12, s.exhaust.length) * power(s, 'R18'), '龙骨长城');
    if (record) for (let i = 0; i < power(s, 'A02'); ++i) {
      generate(s, record.key, '未完之书', { echo: true, growth: record.growth });
    }
    scales(s, power(s, 'U34', 1, 2), '掉书袋');
    // 第一手摆局的弃牌应仍在弃牌区，不能为了凑足五张提前洗进手牌。
    const amount = Math.max(0, s.baseDraw + start.draw);
    draw(s, s.turn === 1 ? Math.min(s.draw.length, amount) : amount, '回合开始', true);
  }

  function endTurn(ctx) {
    const { s } = ctx;
    const last = s.finishUid ? info(s, s.finishUid) : null;
    const nextKnot = finishKnot(s);
    if (last) {
      note(s, last.name + '收笔' + (nextKnot ? ' · 留下' + nextKnot + '结。' : '。'));
      increase(s, 'strength', s.flags.continueSeen ? power(s, 'R20', 2, 3) : power(s, 'R20'), '长夜将尽');
      if (last.type === ATTACK && power(s, 'U35')) damage(s, lowest(s), power(s, 'U35', 5, 7), '偏锋');
      if (last.type === SKILL) block(s, power(s, 'U35', 4, 6), '偏锋');
    } else if (nextKnot) note(s, '白龙形态 · 本轮没有收笔，自动留下爪结。');
    else if (s.knot) note(s, s.knot + '结未启用，随本轮消散。');
    if (!active(s)) return;
    const record = s.bookUid && power(s, 'A02') ? s.cards[s.bookUid] : null;
    if (record) note(s, '未完之书 · 记下' + name(s, record.uid) + '。');
    for (const { count, source } of s.next.retain) retainChoice(ctx, count, source);
    if (s.flags.pivotSeen && power(s, 'R23')) retainChoice(ctx, power(s, 'R23'), '重读', true);
    if (has(s, 'L09') && s.turn === 1) retainChoice(ctx, 2, '压信石');
    if (last) {
      if (last.id === 'R05' || last.id === 'C17') ++s.next.energy;
      if (last.id === 'C15') ++s.next.draw;
      if (last.id === 'C19') s.next.draw += last.plus ? 2 : 1;
      if (last.id === 'U16') s.next.block += last.plus ? 11 : 8;
    }

    for (const uid of s.hand) {
      if (info(s, uid).id === 'DECAY') hurt(s, 2, '腐朽');
    }
    if (!active(s)) return;
    const kept = [];
    for (const c of Object.values(s.cards)) {
      c.carried = false;
      c.discount = 0;
    }
    for (const uid of s.hand.splice(0)) {
      if (ethereal(s, uid)) exhaustCard(s, uid, '回合末虚无', false);
      else if (keeps(s, uid)) {
        kept.push(uid);
        s.cards[uid].carried = true;
        if (info(s, uid).id === 'U07') {
          const gain = info(s, uid).plus ? 7 : 5;
          s.cards[uid].growth += gain;
          note(s, '藏锋不露 · 保留后本场伤害增加 ' + gain + '。');
        }
      } else s.discard.push(uid);
    }
    s.hand.push(...kept);
    for (const c of Object.values(s.cards)) c.keep = false;
    if (kept.length) s.next.block += power(s, 'U32', 5, 8);

    for (const enemy of live(s)) {
      const { damage, hits } = intent(s, enemy);
      enemy.block = 0;
      for (let i = 0; i < hits && active(s); ++i) {
        if (damage > 0) hurt(s, damage, enemy.name);
      }
      if (!active(s)) return;
      enemy.weak = Math.max(0, enemy.weak - 1);
      enemy.vulnerable = Math.max(0, enemy.vulnerable - 1);
      enemy.temporary = 0;
      enemy.mark = 0;
      enemy.marks = [];
    }
    s.knot = nextKnot;
    beginTurn(s, record);
  }

  function run(ctx, cmd) {
    const { s } = ctx;
    if (cmd.type === 'rest') {
      requireThat(s.status === 'won' && has(s, 'L10') && !s.ticketFlipped, '需要胜利和一张尚未翻面的半张船票。');
      const amount = Math.min(8, s.maxHp - s.hp);
      s.hp += amount;
      s.ticketFlipped = true;
      note(s, '进入休息处 · 半张船票回复 ' + amount + ' 点生命，翻到背面。');
      event(s, 'rest', { amount });
      return;
    }
    requireThat(active(s), '这场训练已经结束。');
    switch (cmd.type) {
      case 'play': play(ctx, cmd.uid, cmd.target); break;
      case 'potion': potion(ctx, cmd.index); break;
      case 'ally': followUp(ctx, cmd.target); break;
      case 'end': endTurn(ctx); break;
      default: throw new Error('不支持的训练指令。');
    }
    settle(s);
  }

  function step(state, cmd) {
    requireThat(state && state.version === 1, '请先建立训练状态。');
    requireThat(cmd && typeof cmd.type === 'string', '请提供训练指令。');
    let base = state, action = cmd, answers = [], sent = 0;
    if (state.pending) {
      requireThat(cmd.type === 'choose' && Array.isArray(cmd.uids), '请先提交当前选择。');
      const resume = state.resume;
      base = resume.base;
      action = resume.action;
      answers = [...resume.answers, cmd.uids];
      sent = resume.sent;
    } else requireThat(cmd.type !== 'choose', '当前没有待选对象。');
    const s = copy(base);
    s.events = [];
    const ctx = { s, answers, cursor: 0 };
    try {
      run(ctx, action);
    } catch (err) {
      if (!(err instanceof Choice)) throw err;
      s.pending = err.data;
      s.resume = { base: copy(base), action: copy(action), answers: copy(answers), sent: s.events.length };
    }
    // 已在上一次选择前展示的打击、抽牌和解结动画不能重复播放。
    if (sent) s.events = s.events.slice(sent);
    return s;
  }

  globalThis.LabEngine = Object.freeze({ create, step, view, dragonForecast });
})();
