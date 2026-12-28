'use strict';
// Read the two design tables as they stood at the time of the note.
// The practice engine operates on its own copies. Nothing is written to either project.
const assert = require('node:assert/strict');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const base = path.resolve(__dirname,'../../..');
const fromClaude = s=>require(path.join(base,'Claude-mod',s));
const D = fromClaude('web/engine.js'), T = fromClaude('web/table.js');
const cs = fromClaude('design/卡牌设计稿.json'), decks=fromClaude('design/decks.json');
const liu = require('../data/cards.json');
assert.deepEqual([liu.length,cs.length],[93,93]);
for(const list of [liu,cs]){
  assert.equal(list.filter(c=>c.id[0]==='T').length,1);
  assert.deepEqual(['C','U','R'].map(k=>list.filter(c=>c.id[0]===k).length),[20,35,26]);
}
const song=decks.find(d=>d.id==='song');
function fork(up,move,mode){
  // Only upgrade the copy in the second hand. No alteration to the opening order or random seed.
  let deck=[...song.deck];
  if(up!=='none'){const i=deck.indexOf(up,5);assert(i>=5&&i<10);deck[i]+='+'}
  const t=T.make(cs,{...song,deck},{fresh:true,seed:13});
  assert(t.step('R26'));assert(t.step('end'));
  const s=t.state;
  assert.equal(s.hp,60);
  const bird=s.enemies[0];
  if(mode==='lethal') bird.hp=16;
  if(mode==='heavy'){
    bird.intent.base=21;bird.intent.damage=21;bird.intent.label='攻击 21 · 格挡 3';
  }
  const hp=bird.hp;
  assert(t.step('B04'));assert(t.step('R05'));
  assert.deepEqual([t.state.tick,t.state.block,t.state.energy,t.state.dates],[2,20,1,1]);
  const now=t.state.enemies[0].hp;
  if(move!=='wait')assert(t.step(t.state.hand.find(k=>k.startsWith(move))));
  const b=t.state;
  const p=b.status==='playing'?D.previewEnd(b):null;
  if(p)assert(t.step('end'));
  const f=t.state;
  const out={up,move,mode,remaining:now,damage:hp-f.enemies[0].hp,block:b.block,
    lost:60-f.hp,hand:f.status==='playing'?f.hand.length:null,bonus:f.status==='playing'?p.nextDraw:null,
    won:f.status==='won',tick:b.tick,songs:b.stats.songs};
  assert.equal(out.songs,1);
  if(p)assert.equal(p.lost,out.lost);
  return out;
}
const rows=['standard','lethal','heavy'].flatMap(mode=>['none','U15','C17','B01'].flatMap(u=>
 ['wait','B01','C17'].map(m=>fork(u,m,mode))));
const data=rows.filter(r=>r.mode==='standard');
assert.deepEqual(data.map(x=>[x.damage,x.block,x.bonus,x.hand]),[
 [15,20,4,9],[16,20,2,7],[10,27,2,7],
 [19,20,4,9],[18,20,2,7],[12,27,2,7],
 [15,20,6,10],[16,20,3,8],[10,30,3,8],
 [15,20,4,9],[19,20,2,7],[10,27,2,7]]);
assert.deepEqual(rows.slice(12,15).map(x=>x.won),[false,true,false]);
assert.deepEqual(rows.slice(24,27).map(x=>x.lost),[1,1,0]);
const guest=[['C14','B02','B01'],['B02','C14','B01']].map(cards=>{
  const t=T.make(cs,decks.find(d=>d.id==='guest'));
  for (const card of cards) assert(t.step(card));
  return {cards,block:t.state.block,sung:t.state.stats.sung,hand:t.state.hand};
});
assert.deepEqual(guest.map(a=>[a.block,a.sung]),[[9,2],[5,1]]);
// Same multiset and cost, two known draws. Reorder only the three Waiting cards.
// This compares deal order, not a claim that a player can freely sort a hand.
function threeWaiting(order) {
  const deck = [...song.deck];
  assert.deepEqual([deck[9],deck[17]],['B01','U25']);
  deck.splice(7,3,...order);
  deck[17]='B01';
  assert.deepEqual(deck.slice().sort(),song.deck.slice().sort());
  const t=T.make(cs,{...song,deck},{fresh:true,seed:13});
  for(const id of ['R26','end','B04','R05'])assert(t.step(id));
  const s=t.state;
  assert.deepEqual(s.hand,order);
  assert.deepEqual([s.tick,s.dates,s.energy,s.block,s.stats.sung],[2,1,1,20,2]);
  const result={order,songDamage:36-s.enemies[0].hp,songEnergy:s.nextEnergy,songDraw:s.nextDraw};
  assert(t.step('end'));
  return {...result,damage:36-t.state.enemies[0].hp,energy:t.state.energy,hand:t.state.hand.length};
}
const permutations=[];
for (const a of ['U15','C17','U25'])for (const b of ['U15','C17','U25']){
  if(a===b)continue;
  const c=['U15','C17','U25'].find(i=>i!==a&&i!==b);
  const r=threeWaiting([a,b,c]);
  assert.deepEqual([r.songDamage,r.songEnergy,r.songDraw],[c==='U15'?5:10,c==='U25'?0:1,c==='C17'?0:2]);
  assert.deepEqual([r.damage,r.energy,r.hand],[c==='U15'?10:15,c==='U25'?4:5,c==='C17'?7:9]);
  permutations.push(r);
}
// The two bright corners refer to the hand as dealt. If a Waiting card itself
// chimes, it leaves first. Compare preview, receipt, and actual hand for all four leads.
const auditions=['R05','U15','C17','U25'].map(move=>{
  const deck=[...song.deck];
  [deck[9],deck[17]]=[deck[17],deck[9]];
  const t=T.make(cs,{...song,deck},{fresh:true,seed:13});
  for(const k of ['R26','end','B04'])assert(t.step(k));
  const s=t.state, before=JSON.stringify(s);
  assert.deepEqual(s.hand,['R05','U15','C17','U25']);
  const p=D.preview(s,s.hand.indexOf(move),0);
  assert.equal(JSON.stringify(s),before);
  assert(p.playable&&p.date);
  assert(t.step(move));
  const a=t.state;
  assert.deepEqual(p.handAfter,a.hand);
  assert.deepEqual([p.losses[0],p.nextDraw,p.nextEnergy,p.energyAfter,p.tick,6+p.totalBlock],
    [36-a.enemies[0].hp,a.nextDraw,a.nextEnergy,a.energy,a.tick,a.block]);
  const heard=a.hand.filter(k=>['U15','C17','U25'].includes(k)).slice(0,2);
  assert.equal(a.stats.sung,2);
  const receipt=a.log.at(-1).split('夜莺歌唱').at(-1);
  const tags=heard.map(k=>receipt.indexOf(cs.find(c=>c.id===k).name+' · 等候'));
  assert(tags[0]>=0 && tags[1]>tags[0]);
  return {move,heard,damage:p.losses[0],block:a.block,tick:a.tick,energy:a.energy,
    nextDraw:a.nextDraw,nextEnergy:a.nextEnergy};
});
assert.deepEqual(auditions.map(a=>[a.damage,a.block,a.nextDraw,a.nextEnergy]),
  [[10,20,2,0],[19,6,2,1],[10,18,0,1],[10,11,2,0]]);
const sources={};
for (const f of ['Claude-mod/design/卡牌设计稿.json','Claude-mod/design/decks.json','Claude-mod/web/engine.js',
 'Claude-mod/web/table.js','GPT-mod/design/data/cards.json','GPT-mod/design/training/second_turn.cjs'])
 sources[f]=createHash('sha256').update(readFileSync(path.join(base,f))).digest('hex');
console.log(JSON.stringify({revision:'夜莺 0.2.1 · 离线固定牌序 · 追加敌情仅供比较',sources,rows,guest,permutations,auditions},null,2));
