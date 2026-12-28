'use strict';

// node test_voyage_ui.cjs
// 只替代页面容器、表单和弹窗。选择必须出现在渲染的可用按钮中，三场战斗用内核实际打完。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
require('./engine.js');
require('./voyage.js');
const E = globalThis.LiuEngine, Q = globalThis.LiuVoyage;
const script = new vm.Script(fs.readFileSync(path.join(__dirname, 'voyage_ui.js'), 'utf8'), {filename: 'voyage_ui.js'});
const db = {lore: require('../data/story.json')};
for (const id of ['cards', 'items', 'decks', 'opening', 'talk', 'sail']) db[id] = require('../data/' + id + '.json');
const index = rows => Object.fromEntries(rows.map(row => [row.id, row]));
const by = index(db.cards), it = index(db.items);
const nameOf = k => by[k.slice(0, 3)].name + (k.endsWith('+') ? '+' : '');
const itemName = id => it[id].name;
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const phases = new Set();
let fights = 0;

// 页面示例和另外四条固定路线只共用输入，独立从页面操作取得每一场的配置。
const plans = [db.sail, ...require('./test_voyage.cjs')];
assert.equal(plans.length, 5);

function replay(cfg, tape) {
  let state = E.create(db.cards, cfg), peak = 0;
  const key = c => c.id + (c.plus ? '+' : '') + (c.echo ? '*' : '');
  for (const [round, line] of tape.entries()) {
    assert.equal(E.view(state).turn, round + 1);
    for (const word of line.split(/\s+/)) {
      const v = E.view(state);
      let cmd;
      if (word === '|') cmd = {type:'end'};
      else if (word === 'P01') cmd = {type:'potion', index:0};
      else if (word.startsWith('[')) {
        const pool = v.pending.options.slice();
        const uids = word.slice(1, -1).split(',').map(id => {
          const n = pool.findIndex(c => key(c) === id);
          assert.ok(n >= 0, '待选牌缺少 ' + id);
          return pool.splice(n, 1)[0].uid;
        });
        cmd = {type:'choose', uids};
      } else {
        const [id, target = '0'] = word.split('@');
        const card = v.hand.find(c => key(c) === id && c.playable);
        assert.ok(card, '当前无法打出 ' + word + '，手牌为 ' + v.hand.map(key));
        cmd = {type:'play', uid:card.uid, target:Number(target)};
      }
      state = E.step(state, cmd);
      const after = E.view(state);
      if (after.turn === 1) peak = Math.max(peak, after.block);
    }
  }
  const battle = E.view(state);
  assert.equal(battle.status, 'won');
  return {battle, peak};
}

function run(p) {
  const port = {innerHTML:'', replaceChildren(){ this.innerHTML = ''; }};
  const fight = {}, hud = {}, title = {}, status = {}, error = {textContent:''};
  const elements = {'#port':port, '#fight':fight, '#deckName':title, '#tripStatus':status, '#tripError':error};
  let listener, cfg, modal = '';
  const document = {
    querySelector(s) {
      if (s === '#tripSeed') return {value:port.innerHTML.match(/id="tripSeed"[^>]*value="(\d+)"/)[1], checkValidity:()=>true};
      if (s === '#tripGift') return {value:port.innerHTML.match(/<option value="([^"]+)" selected/)[1]};
      return elements[s] || null;
    },
    querySelectorAll: s => s === '.in-battle' ? [hud] : [],
    addEventListener(type, fn) { if (type === 'click') listener = fn; }
  };
  const location = {hash:'#trip&seed=' + p.seed + '&gift=' + p.gift};
  const env = {document, location, URLSearchParams, LiuVoyage:Q, scrollTo(){}};
  env.window = env;
  script.runInNewContext(env);
  function check(html, ...texts) {
    assert.doesNotMatch(html, /undefined|null|NaN|Infinity|\[object Object\]/);
    for (const text of texts) assert.ok(text && html.includes(text), '页面缺少 ' + text);
  }
  const close = () => { modal = ''; };
  const ui = env.LiuVoyageUI.attach({
    db, by, it, nameOf, itemName, esc, close,
    newRun(options) { cfg = options; },
    pop(label, body) { modal = label + '\n' + body; check(modal); },
    notify(message) { assert.fail(message); }
  });
  function page(phase, ...texts) {
    assert.equal(port.hidden, false);
    assert.equal(fight.hidden, true);
    assert.equal(hud.hidden, true);
    assert.equal(modal, '');
    check(port.innerHTML, '>' + phase + '<', ...texts);
    phases.add(phase);
  }
  function click(type, key = '') {
    const buttons = [...(modal || port.innerHTML).matchAll(/<button\b[^>]*>/g)].map(m => m[0]);
    const found = buttons.find(b => b.includes('data-voyage="' + type + '"') && b.includes('data-key="' + key + '"'));
    assert.ok(found && !/\bdisabled\b/.test(found), '没有可用按钮 ' + type + ' ' + key);
    const button = {dataset:{voyage:type, key:String(key)}};
    listener({target:{closest: s => s === 'button[data-voyage]' ? button : null}});
    assert.equal(error.textContent, '', type + ' ' + key + ' 渲染失败 ' + error.textContent);
    check(port.innerHTML);
  }
  function play(part) {
    assert.equal(port.hidden, true);
    assert.equal(port.innerHTML, '');
    assert.equal(fight.hidden, false);
    assert.equal(hud.hidden, false);
    assert.equal(cfg.part, part);
    check(title.textContent, Q.actNames[part]);
    check(status.textContent, Q.actNames[part]);
    check(ui.summary());
    phases.add('练习');
    const {battle, peak} = replay(cfg, p.tapes[part]);
    assert.deepEqual([battle.turn, battle.hp, cfg.hp - battle.hp, battle.total.damage, battle.total.plays],
      p.expected[part], Q.actNames[part] + ' 按页面的种子、牌组、遗物与血量复核');
    const result = ui.outcome(battle, peak);
    check(result, 'data-act="advance"', part === 2 ? '读航记' : '继续',
      battle.turn + ' 回合 · 打出 ' + battle.total.plays + ' 张 · 剩余 ' + battle.hp + ' 血');
    if (!part) check(result, '已完成「' + Q.routes[p.route].goal + '」');
    ui.advance(battle, peak);
    assert.doesNotMatch(port.innerHTML, /data-voyage="back"/, '胜利后不能退回上一场');
    fights++;
    return battle;
  }

  ui.render();
  page('启程', Q.routes[p.route].name, 'value="' + p.gift + '" selected');
  ui.walkthrough();
  check(modal, ...Q.actNames, ...db.sail.lead, ...db.sail.tips.flat().map(esc),
    '用了 ' + db.sail.expected.reduce((n, row) => n + row[4], 0) + ' 张牌');
  close();
  click('path', p.route);
  page('拿第一张牌', ...db.opening.rewards.map(r => (100 * r[p.route] / r.hands).toFixed(1) + '%'));
  click('get', p.first);
  assert.equal(cfg.seed, p.seed);
  ui.bag();
  check(modal, '回到战前重选', '留白-卡面集.html#B01');
  click('back');
  page('拿第一张牌');
  click('get', p.first);
  play(0);

  page('第二次拿牌', ...Q.pools.second.map(nameOf));
  click('get', p.second);
  const letter = db.lore.choices.find(c => c.id === p.branch);
  page('来信', db.lore.title, db.lore.text, ...db.lore.choices.map(c => c.branch));
  click('answer', p.branch);
  if (p.target) {
    page('选牌', letter.effect, nameOf(p.target));
    if (p.branch === 'S02') {
      click('pick', cfg.deck.indexOf('B01'));
      page('回信', letter.end, nameOf('B01') + ' → ' + nameOf('B03'));
      click('back');
      page('选牌', letter.effect);
    }
    click('pick', cfg.deck.indexOf(p.target));
  }
  const answer = {S01:'移除' + nameOf('B04'), S02:nameOf('B02') + ' → ' + nameOf('B04'), S03:itemName('L10')};
  page('回信', letter.branch, letter.end, 'art/story/E' + p.branch.slice(1) + '.png', answer[p.branch]);
  click('next');
  page('临水小铺', ...Q.pools.market.map(itemName));
  click('get', p.market);
  assert.equal(cfg.relics.includes('L10'), p.branch === 'S03');
  assert.equal(cfg.maxHp, p.branch === 'S01' ? 68 : 72);
  const middle = play(1);

  page('第三次拿牌', ...Q.pools.third.map(nameOf));
  click('get', p.third);
  page('营火', p.branch === 'S03' ? db.lore.back : 'art/world/camp.png');
  const heal = p.branch === 'S03' ? 8 : 0;
  if (heal) check(port.innerHTML, 'art/story/E04.png', '回复了 8 点生命');
  if (p.camp === 'rest') click('camp', 'rest');
  else {
    click('camp', 'forge');
    page('锻造', by[p.camp].plus);
    click('pick', cfg.deck.indexOf(p.camp));
  }
  const gift = Q.gifts[p.offered], talk = db.talk.find(a => a.id === gift.who && a.visit === 0);
  const reward = {tooth:'A01+', tome:'A02+', touch:'L02'}[p.offered];
  page('先古礼物', gift.owner, gift.name, ...talk.lines.map(l => esc(l.line)),
    reward === 'L02' ? 'art/items/L02.png' : by[reward.slice(0,3)].plus);
  if (p.offered !== p.gift) check(port.innerHTML, '古老牙齿已无目标');
  click('gift', p.take);
  assert.equal(cfg.hp, Math.min(cfg.maxHp, middle.hp + heal + (p.camp === 'rest' ? 18 : 0)));
  assert.ok(!cfg.relics.includes('L10'));
  assert.equal([...cfg.deck, ...cfg.relics].includes(reward), p.take === 'take');
  const last = play(2);
  page('回到港口', ...Q.actNames, answer[p.branch],
    '还剩 ' + last.hp + ' / ' + last.maxHp + ' 点生命', '「' + Q.routes[p.route].goal + '」完成。');
  const href = port.innerHTML.match(/href="留白-战斗演练\.html#([^"]+)"/)[1];
  const params = new URLSearchParams(href.replaceAll('&amp;', '&'));
  const carry = {deck:cfg.deck, relics:cfg.relics, potions:last.potions.map(i => i.id), hp:last.hp, limit:last.maxHp, seed:p.seed};
  for (const [k, v] of Object.entries(carry)) assert.equal(params.get(k), String(v), '离港链接 ' + k);
  click('bag');
  check(modal, ...cfg.deck.map(nameOf), ...cfg.relics.map(itemName));
  close();
  click('restart');
  page('启程', 'value="' + p.gift + '" selected', '种子 ' + p.seed);
  assert.doesNotMatch(port.innerHTML, /data-voyage="back"/);
}

for (const plan of plans) {
  try { run(plan); }
  catch (e) {
    console.error('试航页面回归失败', plan.route, plan.branch, plan.gift, plan.take);
    throw e;
  }
}
assert.equal(phases.size, 13);
assert.equal(fights, plans.length * 3);
console.log('试航页面通过 · ' + phases.size + ' 个节点 · ' + plans.length + ' 条航线 · ' + fights + ' 场实战');
