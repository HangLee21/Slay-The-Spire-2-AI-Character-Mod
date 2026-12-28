'use strict';

// Test the candidate adapter on the training room, the dual-engine template,
// and the paid White Dragon variant. Original files are only read.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const patch = require('./rules.cjs');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../..'));
const trial = path.resolve(process.argv[3] || path.join(root, 'outputs/01a2b030-759f-7ff0-b2a3-fcf665cf1a74'));
const ink = require(path.join(trial, '白龙长线试打/复核资料/ink.cjs'));
const read = file => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
const cards = JSON.parse(read(path.resolve(process.argv[4] || path.join(__dirname, '../data/cards.json'))));
const single = read(path.join(root, 'design/training/engine.js'));
const pair = read(path.join(trial, '银结双相/src/rules.js'));
const compile = code => new Function('globalThis', code + '\nreturn globalThis;')({});
const base = compile(patch(single)).LiuEngine;
const dual = compile(patch(pair));
const breath = compile(ink(patch(pair))).LabEngine;
const eq = assert.deepEqual;
const copy = x => JSON.parse(JSON.stringify(x));
const words = spec => spec ? spec.split(' ') : [];
const ids = zone => zone.map(c => c.id + (c.plus ? '+' : ''));
const hits = s => s.events.filter(e => e.type === 'hit' && e.source === '龙息').map(e => e.amount);
const generated = s => s.events.filter(e => e.type === 'generate').map(e => e.id);
const energies = s => s.events.filter(e => e.type === 'energy').map(e => [e.source,e.amount]);
let groups = 0, steps = 0;
function test(label, fn) {
  try { fn(); ++groups; } catch (err) {
    console.error('FAILED · ' + label);
    throw err;
  }
}
test('规则锚点与卡池数量', () => {
  assert.equal(cards.length, 93);
  assert.equal(cards.filter(row => row.id !== 'T01').length, 92);
  eq(cards.filter(c => ['C17','U26'].includes(c.id)).map(c => [c.rarity,c.type,c.cost,c.costPlus,c.keywords]), [
    ['普通','技能',0,0,[]], ['罕见','技能',0,0,[]]
  ]);
  const exchange = cards.find(c => c.id === 'C17');
  assert.match(exchange.text, /失去4点格挡/);
  assert.match(exchange.plus, /失去3点格挡/);
  assert.equal(patch(ink(pair)), ink(patch(pair)));
  assert.throws(() => patch(patch(single)));
  assert.throws(() => patch(pair.replace("case 'C17': take", "case 'C17': oldTake")));
  assert.throws(() => patch(''));
});

function fixture(e, activate = false) {
  function deal(hand, opts = {}) {
    const defs = activate
      ? cards.map(c => c.id === 'R26' ? {...c,keywords:['虚无']} : c)
      : cards;
    const s = e.create(defs, {
      deck: words(hand), shuffle:false, variant:'silk', potions:[], seed:61,
      energy:0, relics:['L01'], maxHp:250,
      enemies:[{hp:2000,intents:[{damage:0}]}], ...opts
    });
    if (activate) {
      s.inkTest = 'breath';
      s.byCost = true;
      s.breathDamage = 6;
    }
    return s;
  }
  const view = s => e.view(s);
  function step(s, cmd) {
    const untouched = copy(s);
    const after = e.step(s,cmd);
    assert.deepEqual(copy(s),untouched);
    assert.deepEqual(e.step(untouched,cmd),after);
    const zones = ['hand','draw','discard','powers','exhaust','resolving'].flatMap(k => after[k]);
    assert.equal(new Set(zones).size,zones.length);
    assert.equal(zones.length,Object.keys(after.cards).length);
    assert.ok(after.block >= 0 && after.energy >= 0);
    assert.ok(view(after).hand.length <= 10);
    steps++;
    return after;
  }
  function card(s, spec) {
    const byUid = typeof spec === 'number';
    const matches = view(s).hand.filter(c => byUid ? c.uid === spec : c.id === spec);
    assert.ok(matches.length,'需要手牌 ' + spec + '，当前为 ' + ids(view(s).hand));
    return matches.find(c => c.playable) || matches[0];
  }
  function play(s, spec) {
    const c = card(s,spec);
    assert.ok(c.playable,c.name+' · '+c.reason);
    return step(s,{type:'play',uid:c.uid,target:c.target==='enemy'?0:null});
  }
  function blocked(s, spec, pattern) {
    const c = card(s,spec);
    assert.equal(c.playable,false);
    assert.match(c.reason,pattern);
    assert.throws(() => e.step(s,{type:'play',uid:c.uid,target:null}),pattern);
  }
  const end = s => step(s,{type:'end'});
  const choose = (s, ...names) => {
    const p = view(s).pending;
    assert.ok(p,'当前应有选牌');
    const uids = names.map(key => {
      const c = p.options.find(x => x.id === key || x.uid === key);
      assert.ok(c,'没有这个材料 ' + key);
      return c.uid;
    });
    return step(s,{type:'choose',uids});
  };
  return {deal,view,step,card,play,blocked,end,choose};
}

for (const [name,e] of Object.entries({training:base, double:dual.LiuEngine, lab:dual.LabEngine, breath})) {
 const {deal,view,step,card,play,blocked,end,choose} = fixture(e,e===breath);
 test(name+' · 贴地恰好够换气，落鳞恰好够换气升级版', () => {
   const guard = play(deal('C16 C17'), 'C16');
   eq([guard.block,guard.energy],[4,0]);
   const paid = play(guard, 'C17');
   eq([paid.block,paid.energy,view(paid).blockGains],[0,1,1]);
   const reduced = play(deal('C16 C17',{dexterity:-1}), 'C16');
   blocked(reduced,'C17',/4 点格挡/);
   const scale = play(deal('T01 C17 C17+'), 'T01');
   eq([scale.block,scale.energy,scale.stats.exhausts],[3,0,1]);
   const [normal, improved] = scale.hand;
   blocked(scale,normal,/4 点格挡/);
   const after = play(scale,improved);
   eq([after.block,after.energy,after.stats.exhausts],[0,1,1]);
   const dropped = play(deal('T01 C17+',{dexterity:-1}),'T01');
   blocked(dropped,'C17',/3 点格挡/);
 });
 for (const plus of [false,true]) {
  const fee = plus ? 3 : 4;
  const c17 = plus ? 'C17+' : 'C17', u26 = plus ? 'U26+' : 'U26';
  test(name+' · 换气门槛与真实的失挡 '+fee, () => {
    for(const knot of [null,'翼','爪'])for(const relics of [['L01'],['L02']]){
      const under = deal(c17+' B02',{block:fee-1,knot,relics});
      blocked(under,'C17',/格挡/);
      const a = deal(c17+' U10 B01',{block:fee,draw:2,knot,relics,dexterity:7});
      const b = play(a,'C17');
      assert.equal(b.hp,a.hp);
      assert.equal(b.block,knot==='翼'?4:0);
      assert.equal(b.energy,knot==='爪'&&relics[0]==='L02'?2:1);
      assert.equal(b.stats.exhausts,0);
      assert.equal(view(b).next.energy,0);
      assert.equal(view(b).finish,'翼');
      eq(ids(view(b).discard),[c17]);
      eq(b.events.filter(x=>x.type==='blockSpent').map(x=>x.amount),[fee]);
      assert.equal(view(b).blockGains,knot==='翼'?1:0);
      assert.equal(card(b,'U10').cost,knot==='翼'?2:3);
      assert.equal(b.events.filter(x=>x.type==='draw').length,knot==='爪'?1:0);
      eq(generated(b),knot==='翼'&&relics[0]==='L02'?['T01']:[]);
      assert.equal(end(b).energy,0);
    }
    const alone = play(deal(c17,{block:fee+1,relics:[]}), 'C17');
    eq([alone.energy,alone.block,view(alone).next.energy,view(alone).finish],[1,1,0,null]);
    eq(energies(alone),[[plus?'换气+':'换气',1]]);
  });
  test(name+' · 换气不再叠加旧收笔，借来的明天仍有债务减免 '+fee, () => {
    const a = play(deal('R05 '+c17,{energy:1,block:fee}), 'R05');
    eq([view(a).next.energy,end(a).energy],[1,1]);
    const b = play(a,'C17');
    eq([b.energy,view(b).next.energy,end(b).energy],[1,0,0]);
  });
  test(name+' · 换鳞手牌门槛和支付顺序 '+u26, () => {
    blocked(deal(u26+' B01',{draw:1,knot:'爪',relics:['L02'],powers:['R22']}),'U26',/消耗/);
    for(const choice of ['T01','T01+','B02','WOUND','INJURY','DAZED','U11']){
      const a=deal(u26+' '+choice+' B01 B01',{draw:3,knot:'翼',relics:['L02'],powers:['U29','U30','R25']});
      const uid=card(a,'U26').uid;
      assert.equal(card(a,uid).retained,plus);
      const p=play(a,uid), menu=view(p).pending;
      eq([menu.min,menu.max,menu.kind],[1,1,'cards']);
      eq(ids(menu.options),[choice,'B01']);
      eq([p.energy,p.block,p.stats.exhausts,p.discard.length,p.resolving.length],[0,0,0,0,1]);
      assert.throws(()=>step(p,{type:'choose',uids:[uid]}));
      assert.throws(()=>choose(p));
      assert.throws(()=>choose(p,'B01','B01'));
      const b=choose(p,menu.options[0].uid);
      eq([b.energy,b.block,b.stats.exhausts,b.stats.discards,b.total.damage],[choice.startsWith('T01')?2:1,8,1,0,4]);
      eq(ids(view(b).discard),[u26]);
      eq(ids(view(b).exhaust),[choice]);
      eq(ids(view(b).hand),['B01','T01']);
      assert.ok(!b.events.some(x=>x.type==='play'||x.type==='response'||x.type==='draw'));
      const seq=b.events.map(x=>x.type);
      assert.ok(seq.indexOf('exhaust')<seq.indexOf('energy'));
      assert.ok(seq.indexOf('energy')<seq.indexOf('generate'));
    }
    const p=play(deal(u26+' T01 B01',{knot:'爪',relics:['L02'],draw:2}),'U26');
    const b=choose(p,'T01');
    eq(energies(b),[[plus?'换鳞+':'换鳞',2],['双生龙结',1]]);
    eq([b.energy,ids(view(b).hand)],[3,['B01']]);
  });
  test(name+' · 升级保留和跨回合复用 '+u26, () => {
    const a=deal(u26+' B02 B01 B03 B04',{draw:2,powers:['U32']});
    const used=card(a,'U26').uid,b=end(a);
    const cardsNow=view(b).hand;
    assert.equal(cardsNow.some(c=>c.uid===used&&c.carried),plus);
    assert.equal(b.block,plus?5:0);
    eq(ids(cardsNow),plus?['U26+','B01','B03']:['B01','B03']);
    const s=deal(u26+' T01 B01',{draw:3,relics:[]});
    const uid=card(s,'U26').uid,c=end(choose(play(s,uid),'T01'));
    assert.ok(card(c,uid).playable);
    eq([c.turn,c.energy,choose(play(c,uid),'B01').energy],[2,0,1]);
    const d=deal(c17+' C16+',{block:fee,relics:[]});
    const id=card(d,'C17').uid;
    const next=play(end(play(d,id)),'C16');
    assert.equal(card(next,id).playable,true);
    assert.equal(play(next,id).block,7-fee);
  });
  test(name+' · 同名实体、洗回、咬尾、故纸堆 '+u26, () => {
    const start=deal(c17+' '+c17+' U12 R12',{block:3*fee,energy:3});
    const [uidA,uidB]=start.hand;
    const a=choose(play(play(start,uidA),'U12'),uidA);
    blocked(a,uidA,/已经打出/);
    assert.ok(card(a,uidB).playable);
    const b=choose(play(play(a,uidB),'R12'),uidB);
    blocked(b,uidA,/已经打出/); blocked(b,uidB,/已经打出/);
    assert.equal(b.block,fee);
    const s=deal(u26+' '+u26+' T01 T01 B01 U12',{draw:6});
    const [j,k]=s.hand;
    const t=choose(play(choose(play(s,j),'T01'),'U12'),j);
    blocked(t,j,/已经打出/);
    assert.ok(card(t,k).playable);
    const u=choose(play(t,k),'T01');
    eq([u.energy,u.stats.exhausts],[3,3]);
    blocked(u,j,/已经打出/);
  });
  test(name+' · 倒悬彻底跳过两张付款牌 '+u26, () => {
    const s=deal('R14 B02 '+c17+' '+u26+' B01 B02',{energy:1,draw:2,block:fee});
    const p=play(s,'R14');
    eq(ids(view(p).pending.options),['B01','B02']);
    eq(ids(view(p).pending.peek),[c17,u26,'B01','B02']);
    const b=choose(choose(p,'B02','B01'),0);
    eq(ids(view(b).draw),[c17,u26]);
    eq([b.block,b.energy,b.total.damage,b.stats.exhausts],[fee+5,0,6,1]);
    const a=play(deal('R14 B01 '+c17+' '+u26,{energy:1,draw:2,block:fee}),'R14');
    assert.equal(a.pending,null);
    eq(ids(view(a).draw),[c17,u26]);
    eq([a.block,a.energy],[fee,0]);
  });
 }
}

test('未完之书带来的技能复制按新实例处理，虚无优先于保留', () => {
  const {deal,view,card,play,choose,end}=fixture(base);
  const a=deal('U26+ B02 C16 B01 B02',{powers:['A02'],draw:3,relics:[]});
  const first=card(a,'U26').uid;
  const b=end(choose(play(a,first),'B02'));
  const clone=view(b).hand.find(c=>c.echo);
  assert.ok(clone&&clone.uid!==first);
  eq([clone.ethereal,clone.exhaust,clone.retained,clone.playable],[true,true,false,true]);
  const c=choose(play(b,clone.uid),'B01');
  assert.ok(view(c).exhaust.some(c=>c.echo&&c.id==='U26'));
  assert.equal(c.energy,1);
  const d=end(b);
  assert.ok(view(d).exhaust.some(c=>c.echo&&c.id==='U26'));
});
test('格挡、落鳞与双生龙结的奖励都不是白龙吐息的支付', () => {
  const {deal,play,end,choose}=fixture(breath,true);
  const opt={powers:['R26'],relics:['L02'],block:4,knot:'爪'};
  for(const [key,oldEnergy] of [['C17',2],['U26',3]]){
    const a=play(deal(key+' T01 B01 C19 R03 B03 B02',opt),key);
    const b=key==='C17'?a:choose(a,'T01');
    assert.equal(b.energy,oldEnergy);
    eq(b.flags.breaths,[0]);
    eq(hits(end(b)),[]);
    const c=play(b,'C19');
    assert.equal(c.energy,oldEnergy-2);
    eq(c.flags.breaths,[0,12]);
    eq(hits(end(c)),[12]);
    const x=play(b,'R03');
    eq(x.flags.breaths,[0,6*oldEnergy]);
    eq(hits(end(x)),[6*oldEnergy]);
  }
});
test('最高 3 个目标的付费吐息，先付费再零费回能不抹掉已点亮的结', () => {
  const {deal,play,end,choose}=fixture(breath,true);
  for(let count=1;count<=3;count++){
    const s=deal('B04 C19 C17 U26 T01',{powers:['R26'],knot:'翼',energy:3,
      enemies:Array.from({length:count},()=>({hp:500,intents:[{damage:0}]}))});
    const t=play(play(s,'B04'),'C19');
    eq(t.flags.breaths,[6,12]);
    const p=choose(play(play(t,'C17'),'U26'),'T01');
    eq([p.block,p.energy,p.opened,p.flags.breaths],[21,3,4,[6,12]]);
    eq(hits(end(p)).reduce((a,b)=>a+b,0),18*count);
  }
});
test('同回合限制是按实例，不能靠切回旧存档丢掉标志', () => {
  const {deal,play,step,blocked,choose,card}=fixture(base);
  const s=deal('C17 U26 T01 U12 U12 B02',{block:10,draw:6});
  const a=choose(play(play(s,'C17'),'U26'),'T01');
  const b=choose(play(a,'U12'),'C17');
  const c=choose(play(b,'U12'),'U26');
  for(const key of ['C17','U26']){
    blocked(copy(c),key,/已经打出/);
    assert.throws(()=>step(c,{type:'play',uid:card(c,key).uid}),/已经打出/);
  }
  eq([c.block,c.energy,c.stats.exhausts],[6,1,3]);
});
test('重放发出的牌体不得再次付款或发奖', () => {
  // Existing R23 only targets attacks. This temporary test hook forces a
  // skill replay to cover the same defensive branches without altering play.
  const hook = patch(single).replace('let replays = 0;', "let replays = ['C17','U26'].includes(row.id) ? 1 : 0;");
  const {deal,play,choose}=fixture(compile(hook).LiuEngine);
  const a=play(deal('C17',{block:10}),'C17');
  eq([a.block,a.energy,a.stats.plays],[6,1,2]);
  const b=choose(play(deal('U26 T01 T01'),'U26'),'T01');
  eq([b.energy,b.stats.plays,b.stats.exhausts,b.pending],[2,2,1,null]);
});

// Three known unguarded sequences. Compare identical hands with only the
// per-instance lock disabled. No unguarded engine reaches the test page.
const unguarded = compile(ink(patch(pair)).replaceAll("if (s.flags['exchange:' + uid]) return", 'if (false) return')).LabEngine;
const loops = [];
for (const [which,engine] of [['locked',breath],['unlocked',unguarded]]) {
  const {deal,play,blocked,choose,view,card} = fixture(engine,true);
  const rounds=which==='locked'?1:12;
  function report(k,s,key,expect){
    const summary=[s.stats.plays,s.energy,s.block,s.total.damage,s.stats.exhausts];
    eq(summary,expect);
    if(which==='locked')blocked(s,key,/已经打出/);
    else assert.ok(card(s,key).playable);
    loops.push({which,k,summary});
  }
  test(which+' · 防御和两张霜镜',()=>{
    let s=play(deal('B02 C17 U17 U17',{knot:'爪',energy:1}),'B02');
    for(let i=0;i<rounds;i++)s=play(play(s,'C17'),'U17');
    report('防御 / 换气 / 霜镜 × 2',s,'C17',[2*rounds+1,0,5+3*rounds,0,0]);
  });
  test(which+' · 回信供落鳞',()=>{
    let s=choose(play(deal('U26 B01 R16 R16',{energy:1}),'R16'),'B01');
    for(let i=0;i<rounds;i++){
      s=choose(play(s,'U26'),'T01');
      s=choose(play(s,'R16'),'B01');
    }
    report('换鳞 / 打击 / 回信 × 2',s,'U26',[2*rounds+1,rounds,0,0,rounds]);
    eq(ids(view(s).hand).sort(),['R16','T01','U26']);
  });
  test(which+' · 长夜与白龙',()=>{
    let s=play(deal('C16+ C17 U08 U08',{powers:['R20','R26'],knot:'爪'}),'C16');
    for(let i=0;i<rounds;i++)s=play(play(s,'C17'),'U08');
    report('贴地+ / 换气 / 余响打击 × 2',s,'C17',[2*rounds+1,0,11+8*rounds,7*rounds,0]);
  });
}
console.log('循环测试各列依次表示出牌数、能量、格挡、伤害和消耗数。');
for(const {which,k,summary} of loops)console.log(which==='locked'?'有限制':'无限制',k,summary.join(' / '));
console.log('通过 '+groups+' 组专测，'+steps+' 步含材料选择和回合结束，每步都校验序列化重放及牌区守恒。');
