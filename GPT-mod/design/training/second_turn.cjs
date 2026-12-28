'use strict';

// node second_turn.cjs [--json] [--check]
// D1 固定首手。第一轮收笔不能看下一手，第二轮出第一张之前不能看第六张。
const assert = require('node:assert/strict');
const cards = require('../data/cards.json');
const d1 = require('../data/decks.json').find(d => d.id === 'D1');
assert.ok(!d1.plus?.length && !d1.extra && d1.relic==='六瓣结', '请复核 D1 的升级、牌组和遗物');
require('./engine.js');
const { create, step, view } = globalThis.LiuEngine;
const names = Object.fromEntries(cards.map(c => [c.id, c.name]));
names.skip = '跳过';
const rewards = ['skip', 'C01', 'C03', 'C10'];
for (const id of rewards.slice(1)) assert.equal(cards.find(c=>c.id===id).rarity, '普通');
const openings = {
  none: ['B01','C16','B03','B04'],
  claw: ['B01','C16','B03','B04'],
  wing: ['B01','C16','B04','B03']
};
const modes = Object.keys(openings);
const knot = {none:null, claw:'爪', wing:'翼'};
const first = ['B01','B02','B03','B04','C16'];
const goals = {
  pressure: {title:'打10防住三击', stat:'safe', min:10},
  tighter: {title:'打11防住三击', stat:'safe', min:11},
  higher: {title:'打13防住三击', stat:'safe', min:13},
  burst: {title:'仅要求次轮打19', stat:'damage', min:19}
};
let commands = 0;
const audit = process.argv.includes('--check');
const verified = new Set();
const apply = (s,cmd) => { ++commands; return step(s,cmd); };
const ids = xs => xs.map(c => c.id);
const code = hand => [...hand].sort().join(' ');

function subtract(pool, taken) {
  const rest = pool.slice();
  for (const id of taken) {
    const at = rest.indexOf(id);
    assert.ok(at >= 0, '找不到牌 '+id);
    rest.splice(at,1);
  }
  return rest;
}

function residue(reward) {
  const pool = subtract(d1.cards, first);
  if (reward !== 'skip') pool.push(reward);
  return pool;
}

// 按实体牌组合枚举，再把同名同级的手牌合并。保留权重，不能让稀有组合和常见组合等价。
function groups(pool) {
  const grouped = new Map();
  function choose(at, hand) {
    if (hand.length === 5) {
      const key = code(hand);
      grouped.set(key,(grouped.get(key) || 0) + 1);
      return;
    }
    for (let i=at;i<=pool.length - (5-hand.length);i++) choose(i+1,[...hand,pool[i]]);
  }
  choose(0,[]);
  return Array.from(grouped,([key,weight]) => ({hand:key.split(' '), weight}));
}

function play(s, id) {
  const card = view(s).hand.find(c=>c.id===id && c.playable);
  assert.ok(card, '无法打出 '+id);
  return apply(s,{type:'play',uid:card.uid,target:0});
}

function begin(deck, mode, opening = openings[mode]) {
  let s = create(cards, {deck, relics:mode==='none'?[]:['L01'], potions:[], shuffle:false, seed:271});
  assert.deepEqual(ids(view(s).hand), first);
  for (const id of opening) s=play(s,id);
  const v = view(s);
  assert.deepEqual([v.hp,v.block,v.blockGains,v.energy,v.stats.damage,v.knot,v.finish,v.enemies[0].intent.total],
                   [72,11,2,0,14,null,knot[mode],10]);
  s = apply(s,{type:'end'});
  const start = view(s);
  assert.deepEqual([start.turn,start.hp,start.block,start.energy,start.knot,start.enemies[0].intent.total],
                   [2,72,0,3,knot[mode],15]);
  assert.deepEqual(ids(start.hand),deck.slice(5,10));
  assert.deepEqual(ids(start.draw),deck.slice(10));
  return s;
}

// 一只木偶，无药水、无出牌上限。每个前缀都可以结束回合，削鳞生成的落鳞也能打。
// 本牌池没有回合末加伤、加挡或掉血。用当前格挡对照已结算虚弱的逐段意图。
function frontier(initial) {
  const choices = new Map(), start = view(initial);
  function walk(s, path, result) {
    const v = view(s);
    assert.ok(v.status==='playing' && v.turn===2 && !v.pending);
    // 只有首牌转意允许访问牌顶。若以后换入其他过牌手段，不能继续使用本实验的信息分组。
    assert.equal(start.draw.length - v.draw.length, Number(v.response==='转意'));
    const hit = v.stats.damage, need = v.enemies[0].intent.total;
    // 对每种来袭和格挡组合，实际结束一次第二回合，验证损血口径。
    const pair = need+'/'+v.block;
    if (audit && !verified.has(pair)) {
      const after = view(apply(s,{type:'end'}));
      assert.equal(after.hp,v.hp-Math.max(0,need-v.block));
      verified.add(pair);
    }
    if (hit>result.damage) { result.damage=hit; result.hitLine=path; }
    if (v.block>=need && hit>result.safe) { result.safe=hit; result.safeLine=path; }
    const played = new Set();
    for (const c of v.hand) {
      if (!c.playable || played.has(c.id)) continue;
      played.add(c.id);
      const line = path ? path+' '+c.id : c.id;
      const next = apply(s,{type:'play',uid:c.uid,target:0});
      if (path) walk(next,line,result);
      else {
        const branch = {damage:0, safe:-1, response:view(next).response};
        choices.set(c.id,branch);
        walk(next,line,branch);
      }
    }
  }
  walk(initial,'',{damage:0,safe:-1});
  return choices;
}

function analyzeHand(reward, entry) {
  const {hand,weight} = entry;
  const tail = subtract(residue(reward),hand);
  const tops = [...new Set(tail)].map(top => {
    const order = [...first,...hand,top,...subtract(tail,[top])];
    const runs = Object.fromEntries(modes.map(mode=>[mode,frontier(begin(order,mode))]));
    return {top, n:tail.filter(c=>c===top).length, runs};
  });
  // 转意后多抽的牌可立即影响后续打法。不转意时，不同牌顶必须产生完全相同的结果。
  for (const mode of modes) {
    for (const [id,branch] of tops[0].runs[mode]) {
      if (branch.response!=='转意') for (const t of tops) assert.deepEqual(t.runs[mode].get(id),branch);
    }
  }
  return {hand,weight,tops};
}

function score(entry, mode, goal) {
  const {stat,min} = goal, {tops} = entry;
  const ok = branch => branch[stat] >= min;
  const firsts = [...tops[0].runs[mode].keys()];
  const byLead = firsts.map(id=>({
    id, wins:tops.reduce((n,t)=>n+t.n*Number(ok(t.runs[mode].get(id))),0)
  }));
  // 先对未知顶牌按剩余实体张数加权，之后才在所有可用首牌中取最大值。
  const blind = Math.max(...byLead.map(x=>x.wins));
  const peek = tops.reduce((n,t)=>n+t.n*Number([...t.runs[mode].values()].some(ok)),0);
  assert.ok(blind<=peek);
  return {blind,peek,leads:byLead.filter(x=>x.wins===blind).map(x=>x.id)};
}

function analyze(reward) {
  const hands=groups(residue(reward)).map(entry=>analyzeHand(reward,entry));
  const cases=hands.reduce((n,h)=>n+h.weight*h.tops.reduce((a,t)=>a+t.n,0),0);
  assert.equal(cases,reward==='skip'?504:1260);
  const results={};
  for (const [id,goal] of Object.entries(goals)) {
    const rows=hands.map(h=>Object.fromEntries(modes.map(m=>[m,score(h,m,goal)])));
    if (audit && goal.stat==='safe' && reward==='C10') {
      // 不带六瓣结时可独立计数。锁住霜牙、侧身，另外 8 张里选 3 张。
      // 去掉完全没有打击或削鳞的 4 组，剩 56 - 4 = 52 组，每组 5 种牌顶。
      for (const [i,{hand}] of hands.entries()) {
        const direct=goal.min<=14 && hand.includes('C10') && hand.includes('C20') && hand.some(c=>c==='B01'||c==='C07');
        assert.equal(rows[i].none.blind,direct?5:0,'霜牙无遗物对照不符 '+hand);
      }
    }
    const total=fn=>rows.reduce((n,row,i)=>n+hands[i].weight*fn(row),0);
    const blind=Object.fromEntries(modes.map(m=>[m,total(x=>x[m].blind)]));
    const peek=Object.fromEntries(modes.map(m=>[m,total(x=>x[m].peek)]));
    const adaptive=total(x=>Math.max(x.claw.blind,x.wing.blind));
    assert.ok(adaptive>=Math.max(blind.claw,blind.wing) && adaptive<=cases);
    results[id]={blind,peek,adaptive};
  }
  return {reward, cases, results, hands};
}

// 文章使用的真实牌序。逐条结束第二回合，复核实际掉血与是否达标。
const trials = [
  {title:'三张防御', reward:'C10', hand:'B02 B02 B02 C08 C10', chances:[0,5,0], runs:[
    ['claw','C10 B02 B02',12,10,9,0],
    ['none','C10 B02 B02',8,10,9,0]
  ]},
  {title:'三张打击', reward:'C10', hand:'B01 B01 B01 B02 C10', chances:[0,0,5], peak:[20,24,20], runs:[
    ['wing','B02 C10 B01',14,9,9,0],
    ['wing','B02 B01 C10',14,9,9,0],
    ['none','B02 C10 B01',14,5,9,4],
    ['claw','C10 B01 B01',24,0,9,9]
  ]},
  {title:'保留原牌组', reward:'skip', hand:'B01 B01 B01 C20 B02', chances:[0,4,0], runs:[
    ['claw','B01 C20 B02',10,15,15,0]
  ]},
  {title:'插入抢白', reward:'C03', hand:'B01 B01 B01 C03 C20', chances:[0,0,3], runs:[
    ['wing','C03 B01 C20 B02',12,15,15,0],
    ['wing','B01 C03 C20 B02',9,15,15,0]
  ]},
  {title:'用追问抢伤害', reward:'C01', hand:'B01 B02 B02 C01 C20', chances:[0,5,0], runs:[
    ['claw','C01 C20 B02',16,15,15,0],
    ['claw','C01 B01 C20',22,10,15,5],
    ['none','C01 C20 B02',7,15,15,0]
  ]}
];

function replay(data,example) {
  const hand=example.hand.split(' ');
  const tail=subtract(residue(example.reward),hand);
  const deck=[...first,...hand,...tail];
  const group=data.hands.find(h=>code(h.hand)===code(hand));
  const policies=modes.map(m=>score(group,m,goals.pressure));
  const scores=policies.map(p=>p.blind);
  assert.deepEqual(scores,example.chances,example.title+'的可解顶牌数变化');
  if (example.peak) {
    const visible=group.tops.find(t=>t.top===tail[0]);
    const peak=modes.map(m=>Math.max(...[...visible.runs[m].values()].map(b=>b.damage)));
    assert.deepEqual(peak,example.peak,'次轮输出上限变化');
  }
  const records=example.runs.map(([mode,path,...expected])=>{
    const opening=openings[mode==='none'?example.runs[0][0]:mode];
    let s=begin(deck,mode,opening);
    for(const id of path.split(' ')) s=play(s,id);
    const v=view(s), after=view(apply(s,{type:'end'}));
    const metrics=[v.stats.damage,v.block,v.enemies[0].intent.total,v.hp-after.hp];
    assert.deepEqual(metrics,expected,example.title+' '+mode);
    assert.equal(after.turn,3);
    assert.equal(after.knot,v.finish,'预告收笔应和第三回合收到的结一致');
    const params=new URLSearchParams({deck:deck.join(','),fixed:1,seed:271,relics:v.relics.join(','),potions:''});
    return {mode,first:opening.join(' '),second:path,response:v.response,finish:after.knot,
      damage:metrics[0],block:metrics[1],incoming:metrics[2],loss:metrics[3],
      link:'../../留白-战斗演练.html#'+params};
  });
  const bestLeads=Object.fromEntries(modes.map((m,i)=>[m,scores[i]?policies[i].leads:[]]));
  return {title:example.title,deck,top:tail[0],scores,bestLeads,records};
}

const all=rewards.map(analyze);
const demos=trials.map(t=>replay(all.find(d=>d.reward===t.reward),t));
assert.deepEqual(demos[3].deck.filter(id=>id!=='C03'),demos[2].deck);
assert.deepEqual(demos[1].records.map(r=>r.finish),['爪','翼',null,'爪'],'霜牙作为最后一张攻击反写成翼');
const totals=all.map(({reward,cases,results})=>({reward,cases,results}));
const report={first,openings,goals,totals,demos,commands,verifiedPairs:verified.size};
if (audit) {
  const article=require('node:fs').readFileSync(require('node:path').join(__dirname,'第二回合.md'),'utf8');
  for (const {reward,cases,results} of totals) {
    const {blind}=results.pressure;
    const ratio=n=>n+'（'+(n*100/cases).toFixed(1)+'%）';
    const row=[names[reward],cases,...modes.map(m=>ratio(blind[m]))];
    assert.ok(article.includes('| '+row.join(' | ')+' |'),'请更新无伤打 10 表格的'+names[reward]+'一行');
    const comparison=[names[reward],...['tighter','higher','burst'].map(id=>{
      const b=results[id].blind;
      return b.claw+' / '+b.wing;
    })];
    assert.ok(article.includes('| '+comparison.join(' | ')+' |'),'请更新更换目标表格的'+names[reward]+'一行');
  }
  for (const {title,records} of demos) {
    assert.ok(article.includes(records[0].link),'请更新'+title+'的演练链接');
  }
  assert.equal(totals.find(r=>r.reward==='C10').results.pressure.blind.none,(56-4)*5);
  const {blind,adaptive}=totals.find(r=>r.reward==='C10').results.pressure;
  assert.ok(article.includes('从 '+blind.claw+' 虚高到 '+adaptive),'请更新提前见牌的对照');
}
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report,null,2));
} else {
  for (const [id,goal] of Object.entries(goals)) {
    console.log('\n'+goal.title+'　表内为达标数，最后一列仅作提前见牌的对照');
    console.log('选择\t总数\t无结\t留爪\t留翼\t见五张后选结');
    for (const {reward,cases,results} of totals) {
      const {blind,adaptive}=results[id];
      console.log([names[reward],cases,blind.none,blind.claw,blind.wing,adaptive].join('\t'));
    }
  }
  for (const {title,deck,records} of demos) {
    console.log('\n'+title+'　'+deck.join(' '));
    for (const row of records) {
      console.log((knot[row.mode]||'无')+'结　'+row.first+' | '+row.second+
        '　打 '+row.damage+' 挡 '+row.block+' 来袭 '+row.incoming+' 掉血 '+row.loss+'　第三回合 '+(row.finish||'无')+'结');
    }
  }
  if (audit) console.log('\n已核对文章表格、链接及 '+verified.size+' 种来袭与格挡组合。');
  console.log('共执行 '+commands+' 条训练场指令。加 --json 查看每手的本地演练链接。');
}
