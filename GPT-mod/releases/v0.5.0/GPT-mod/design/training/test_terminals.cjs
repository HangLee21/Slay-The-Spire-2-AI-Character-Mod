'use strict';
const assert = require('node:assert/strict');
const cards = require('../data/cards.json');
const drills = require('../data/drills.json');
require('./engine.js');
require('./lead_in.js');
const {create,step,view,dragonForecast}=globalThis.LiuEngine;
function scene(d) {
  const o=typeof d==='string'?drills.find(e=>e.key===d):d;
  const opts={seed:271,...o,shuffle:false, enemyHp:o.life||700,potions:[],enemies:o.drill?
    [{hp:o.life,rage:o.drill.rage||0,intents:o.drill.damage.map(damage=>({damage}))}]:o.foes||1};
  const initial=create(cards,opts);
  const {battle,previous}=globalThis.LiuLeadIn(globalThis.LiuEngine,initial,o.leadIn||[]);
  let s=battle;
  const v=()=>view(s), use=cmd=>{s=step(s,cmd);return v()};
  const cast=(id,target=0)=>{
    const c=v().hand.find(c=>c.id===id);
    assert.ok(c?.playable, id+' / '+v().hand.map(c=>c.id).join(','));
    return use({type:'play',uid:c.uid,target});
  };
  const choose=(...ids)=>{
    const options=v().pending.options.slice();
    const uids=ids.map(id=>{
      const i=options.findIndex(c=>c.id===id);
      assert.ok(i>=0,'缺少材料 '+id);
      return options.splice(i,1)[0].uid;
    });
    return use({type:'choose',uids});
  };
  const end=()=>use({type:'end'});
  const loss=()=>v().enemies.map(e=>e.maxHp-e.hp);
  return {v,cast,choose,end,loss,previous,forecast:()=>dragonForecast(s)};
}
const rows={};
// Play each ability into a clean board, with extra cards in the draw pile.
// The form may forecast a claw, but cannot actually untie, damage or block here.
let entries=0;
for(const card of cards.filter(c=>c.type==='能力')) for(const plus of [false,true]) {
  const label=card.id+(plus?'+':'');
  const {v,cast}=scene({deck:[label,'B01','B02','B03','B04','B01','B02','B03'],
    relics:['L01'],knot:'翼',powers:[]});
  const before=v(), after=cast(card.id);
  assert.equal(after.energy,before.energy-(plus?card.costPlus:card.cost),label);
  assert.deepEqual(after.powers.map(p=>[p.id,p.plus]),[[card.id,plus]],label);
  assert.deepEqual(after.hand.map(c=>c.uid),before.hand.slice(1).map(c=>c.uid),label);
  assert.equal(after.finish,card.id==='R26'?'爪':before.finish,label);
  for(const key of ['turn','hp','block','strength','dexterity','knot','opened','continues','pivots',
    'blockGains','response','responseKnot','lastCard','draw','discard','exhaust','enemies','ally','pending'])
    assert.deepEqual(after[key],before[key],label+' '+key);
  ++entries;
}
assert.equal(entries,38);
{
  const {cast,end,v,loss,forecast}=scene('dragon');
  assert.deepEqual(forecast(),{hit:0,block:0});
  cast('R26');
  assert.deepEqual([v().energy,v().finish,v().block,v().opened,v().lastCard],[0,'爪',0,0,null]);
  assert.deepEqual(forecast(),{hit:3,block:2});
  end(); cast('B01'); assert.deepEqual(loss(),[13]);
  assert.deepEqual([v().continues,v().pivots,v().opened],[1,0,1]);
  end(); cast('B02'); assert.deepEqual(loss(),[13]); assert.equal(v().block,9);
  end(); cast('B02'); assert.deepEqual(loss(),[22]); assert.equal(v().block,9);
  assert.deepEqual([v().continues,v().pivots,v().opened,v().blockGains],[2,1,3,2]);
  assert.deepEqual(forecast(),{hit:12,block:8});
  rows.dragon={damage:loss()[0],block:v().block,continues:v().continues,pivots:v().pivots};
}
for(const first of ['R26','C16']) {
  const {cast,v,end,choose,forecast,previous}=scene('timing');
  assert.equal(previous.length,8);
  assert.deepEqual(previous.map(s=>view(s).turn),[1,1,1,1,2,2,2,2]);
  const start=v();
  assert.deepEqual([start.turn,start.energy,start.hp,start.enemies[0].hp,start.enemies[0].intent.total,
    start.strength,start.knot,start.continues,start.pivots],[3,3,61,67,16,3,'爪',1,0]);
  assert.deepEqual(start.hand.map(c=>c.id),['R26','B02','B01','C16','B03']);
  const dragonFirst=first==='R26';
  cast(first);
  assert.deepEqual(forecast(),dragonFirst?{hit:3,block:2}:{hit:0,block:0});
  cast(dragonFirst?'C16':'R26');
  assert.deepEqual([v().block,v().enemies[0].hp,v().blockGains,v().energy,v().continues,v().pivots,v().finish],
    [dragonFirst?12:10,62,dragonFirst?3:2,0,1,1,'翼']);
  assert.deepEqual(forecast(),dragonFirst?{hit:6,block:4}:{hit:3,block:2});
  end();
  assert.equal(v().hp,dragonFirst?57:55);
  cast('B02');
  assert.deepEqual([v().continues,v().pivots,v().block,v().blockGains,v().enemies[0].hp],
    [2,1,9,2,dragonFirst?51:54]);
  cast('R04');
  assert.deepEqual([v().status,v().enemies[0].hp],['playing',dragonFirst?25:28]);
  end();
  assert.deepEqual(v().hand.map(c=>c.id),['B02','C13','U23','B02','B02']);
  cast('U23'); choose('B02');
  assert.deepEqual([v().block,v().blockGains,v().continues,v().pivots],[dragonFirst?12:10,2,2,2]);
  cast('U03');
  assert.equal(v().enemies[0].hp,dragonFirst?0:2);
  if(!dragonFirst)cast('B01');
  assert.equal(v().status,'won');
  assert.equal(v().energy,dragonFirst?1:0);
}
for(const burn of [false,true]) {
  const {cast,end,choose,v,loss}=scene('scales');
  const turns=[];
  for(let i=0;i<2;++i) {
    if(!burn) {cast('T01');cast('T01')}
    cast('R06');if(burn) choose('T01','T01');else choose();
    cast('R08');
    const e=v().enemies[0];
    assert.equal(e.strength,burn?0:(i+1)*6);
    assert.equal(v().stats.skills,burn?0:2);
    turns.push({damage:loss()[0],left:e.hp,block:v().block,incoming:e.intent.total});
    if(v().status==='playing')end();
  }
  assert.deepEqual(turns.map(t=>t.damage),burn?[54,111]:[38,84]);
  assert.equal(v().hp,burn?50:28);
  rows[burn?'burn':'play']={turns,hp:v().hp};
}
{
  const {cast,end,v,loss}=scene('flood');
  cast('T01');cast('T01');cast('R17');cast('R11');
  assert.equal(v().block,41);assert.equal(v().next.block,41);
  end(); assert.equal(v().block,64);
  cast('T01');cast('T01');assert.equal(v().blockGains,3);
  cast('R04'); assert.deepEqual(loss(),[118]);
  rows.flood={block:v().block,damage:loss()[0],gains:v().blockGains};
}
for(const spends of [true,false]) {
  const {cast,choose,v,loss}=scene('hang');
  cast('R14');
  assert.deepEqual(v().pending.options.map(c=>c.id),['C06','U10','C04','R11']);
  if(spends) choose('U10','C06');else choose('C04','U10');
  for(let n=0;n<(spends?1:2);n++){
    assert.equal(v().pending.kind,'target'); choose(0);
  }
  assert.equal(v().stats.plays,spends?2:3);
  assert.deepEqual(loss(),[spends?8:36]);assert.equal(v().energy,3);
  assert.equal(v().hand.some(c=>c.id==='U10'),spends);
  rows[spends?'moved':'auto']={damage:loss()[0],plays:v().stats.plays};
}
for(const put of ['B01','B02',null]) {
  const {cast,choose,v}=scene({deck:['C13','B01','B02','C03','U28','B02','C20']});
  cast('C13'); assert.equal(v().pending.min,0);
  choose(...put?[put]:[]);
  assert.equal(v().finish,put==='B01'?'爪':'翼');
  if(put)assert.equal(v().draw[0].id,put);
  cast('U28');assert.equal(v().finish,put==='B01'?'爪':'翼');
  cast('C03');assert.equal(v().finish,'爪');
  cast('B02');assert.equal(v().finish,'翼');
}
// 所有应答序列都走八轮。续写和转意共用序号，只合并兑现其中一项。
let patterns=0;
for(let m=0;m<256;m++) for(const powers of [['R26'],['R26+'],['R26','R26+']]) {
  const {cast,end,v,loss,forecast}=scene({deck:Array.from({length:24},()=>['B01','B02']).flat(),
    knot:'爪',draw:4,life:5000,foes:2,powers,relics:['L01'],hp:999,maxHp:999});
  let a=0,b=0;
  for(let i=0;i<8;++i) {
    const start=v().knot;
    const sustain=(m>>i)&1;
    const attack=sustain?start==='爪':start==='翼';
    const hits=loss();
    const next={hit:(i+1)*powers.reduce((n,p)=>n+(p==='R26+'?4:3),0),
      block:(i+1)*powers.reduce((n,p)=>n+(p==='R26+'?3:2),0)};
    assert.deepEqual(forecast(),next);
    cast(attack?'B01':'B02');
    a+=sustain;b+=1-sustain;
    const dmg=sustain?next.hit:0,guard=sustain?0:next.block;
    assert.deepEqual([v().continues,v().pivots,v().opened],[a,b,i+1]);
    assert.deepEqual(loss().map((n,j)=>n-hits[j]),[dmg+(attack?6+sustain*4:0),dmg]);
    assert.equal(v().block,guard+(attack?0:5+sustain*4));
    assert.equal(v().blockGains,Number(guard>0)+(attack?0:1+sustain));
    assert.deepEqual(v().events.filter(e=>e.source==='白龙形态').map(e=>[e.type,e.target,e.amount]),
      sustain?[['hit',0,dmg],['hit',1,dmg]]:[['block',undefined,guard]]);
    end();
  }
  ++patterns;
}
assert.equal(patterns,768);
if(process.argv.includes('--json')) console.log(JSON.stringify(rows,null,2));
else console.log(entries+' 份能力入场、5 组终盘练习、半句话三种留结、白龙形态 '+patterns+' 条八回合应答序列通过。');
