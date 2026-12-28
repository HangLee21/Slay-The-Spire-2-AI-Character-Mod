/* Independent practice hands plus a seeded shuffle. Card ids refer to s.types. */
(function (root) {
  "use strict";
  const cards = {
    s: {name: "打击", cost: 1, attack: 6, block: 0, bonus: 0},
    d: {name: "防御", cost: 1, attack: 0, block: 5, bonus: 0},
    p: {name: "借过一下", cost: 2, attack: 14, block: 0, bonus: 4},
    h: {name: "搭把手", cost: 1, attack: 0, block: 6, bonus: 4},
    q: {name: "有人吗？", cost: 1, attack: 0, block: 6, bonus: 0, exhaust: true, call: true},
    r: {name: "在呢", cost: 0, attack: 0, block: 7, bonus: 0, exhaust: true, reply: true}
  };
  const rooms = {
    first: {name: "生锈的绞盘", hp: 32, intent: [10,15,8], deck: "sdpds"+"dsdsh",
      hint: "绞盘卡住了。试试两回合拆掉它，别蹭破手。"},
    rush: {name: "失控的井盖", hp: 24, intent: [16,6,12], deck: "dshsd"+"sddsp",
      hint: "井盖朝你们滚过来了。能在它撞上来之前拦下吗？"},
    echo: {name: "沉重的水闸", hp: 32, intent: [13,16,6], deck: "spqds"+"sdsh",
      hint: "“这回先别拉绳。我想问它一句话。”"},
    free: {name: "井壁的齿轮", hp: 50, intent: [8,14,5,11], deck: "ssssddddph",
      hint: "每次洗一副新牌。看看这回沉在井底的是什么。"}
  };

  function create(room = "first", seed = 1) {
    if (!Object.hasOwn(rooms, room)) throw new Error("Unknown scene");
    const scenario = rooms[room];
    // Unique card ids keep the salvaged card distinct from a second copy of the same type.
    const s = {room, seed: seed >>> 0, rng: seed >>> 0, types: scenario.deck,
      hp: 72, foe: scenario.hp, turn: 0, energy: 0, block: 0,
      hand: [], draw: Array.from(scenario.deck, (_, i) => i), discard: [], exhaust: [],
      lifted: null, sent: null, touched: false, outcome: "", log: []};
    if (room === "free") shuffle(s, s.draw);
    startTurn(s);
    return s;
  }

  function shuffle(s, pile) {
    for (let i = pile.length - 1; i > 0; i--) {
      s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(s.rng / 4294967296 * (i + 1));
      [pile[i], pile[j]] = [pile[j], pile[i]];
    }
  }

  function startTurn(s) {
    s.turn++;
    s.energy = 3;
    s.block = 0;
    s.lifted = null;
    s.sent = null;
    s.touched = false;
    for (let i = 0; i < 5; i++) {
      if (s.draw.length === 0) {
        s.draw = s.discard.splice(0);
        shuffle(s, s.draw);
      }
      if (!s.draw.length) break;
      s.hand.push(s.draw.shift());
    }
  }

  function bottom(s) { return s.draw.at(-1) ?? null; }
  function intent(s) {
    const sequence = rooms[s.room].intent;
    return s.foe > 0 ? sequence[(s.turn - 1) % sequence.length] : 0;
  }
  function canLift(s) {
    return !s.outcome && !s.touched && s.hand.length > 0 && bottom(s) !== null;
  }
  function describe(s, id, preview = false) {
    if (!Number.isInteger(id) || id < 0 || id >= s.types.length) throw new Error("Unknown card");
    const c = cards[s.types[id]];
    const active = id === s.lifted || (preview && id === bottom(s) && canLift(s));
    const amount = (c.attack || c.block) + (active ? c.bonus : 0);
    return {...c, active, amount, energyGain: active && c.reply ? 1 : 0, effect: c.attack ? "伤害" : "格挡"};
  }
  function note(s, text) { s.log.push({turn: s.turn, text}); }

  // All changes create a new state so undo also rolls back the next shuffle.
  function act(prev, type, id) {
    if (prev.outcome) return prev;
    const index = prev.hand.indexOf(id);
    if (type !== "end" && index < 0) return prev;
    const s = {...prev, hand: [...prev.hand], draw: [...prev.draw],
      discard: [...prev.discard], exhaust: [...prev.exhaust], log: [...prev.log]};
    if (type === "lift") {
      if (!canLift(prev)) return prev;
      s.lifted = bottom(s);
      s.sent = id;
      s.touched = true;
      s.draw[s.draw.length - 1] = id;
      s.hand[index] = s.lifted;
      note(s, "放下《" + describe(s,id).name + "》，捞起《" + describe(s,s.lifted).name + "》。");
    } else if (type === "play") {
      const c = describe(s, id);
      if (s.energy < c.cost) return prev;
      s.energy -= c.cost;
      s.hand.splice(index, 1);
      (c.exhaust ? s.exhaust : s.discard).push(id);
      if (c.attack) s.foe = Math.max(0, s.foe - c.amount);
      else s.block += c.amount;
      s.energy += c.energyGain;
      if (c.call) {
        s.draw.push(s.types.length);
        s.types += "r";
      }
      note(s, "《" + c.name + "》" + (c.attack ? "造成 " : "获得 ") + c.amount + " 点" + c.effect +
        (c.energyGain ? "，回复 1 点能量" : "") + (c.call ? "，将《在呢》放到抽牌堆底" : "") +
        (c.exhaust ? "，消耗" : "") + "。");
      if (s.foe === 0) s.outcome = "won";
    } else if (type === "end") {
      const damage = Math.max(0, intent(s) - s.block);
      const blocked = Math.min(intent(s), s.block);
      s.hp = Math.max(0, s.hp - damage);
      note(s, "挡下 " + blocked + " 点伤害，" + (damage ? "失去 " + damage + " 点生命。" : "毫发无伤。"));
      s.discard.push(...s.hand.splice(0));
      if (s.hp === 0) s.outcome = "lost";
      else startTurn(s);
    } else return prev;
    return s;
  }
  const api = {cards, rooms, create, act, intent, bottom, describe, canLift};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Well = api;
})(globalThis);
