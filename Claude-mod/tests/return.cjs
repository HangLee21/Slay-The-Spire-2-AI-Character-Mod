'use strict';
const assert=require('node:assert/strict'),same=assert.deepStrictEqual;
const D=require('../web/engine.js'), Tea=require('../web/table.js');
const cards=require('../design/卡牌设计稿.json'), presets=require('../design/decks.json');
// Draws containing R13. Count physical cards separately even for identical Strikes.
// Only check whether R13 can be played On Time, not the historical attack effect.
function* deals(deck, count, offset=0){
  if(!count){yield [];return;}
  for(let i=offset;i<=deck.length-count;i++)
    for(const rest of deals(deck,count-1,i+1)) yield [deck[i],...rest];
}
function onTime(s){
  const index=s.hand.findIndex(k=>k.startsWith('R13'));
  if(index===-1)return false;
  const p=D.preview(s,index);
  if(p.playable&&p.date)return true;
  for(const [i,key] of s.hand.entries()){
    if(i===index)continue;
    const next=D.fork(s);
    if(D.play(next,i)&&onTime(next))return true;
  }
  return false;
}
function countOpening(seal,up,energy=3,extra=[]){
  const pool=[...D.starter,...extra], key=up?'R13+':'R13';
  const defs=cards.map(c=>c.id==='R13'?seal:c);
  let total=0, dated=0;
  for(const rest of deals(pool,4)){
    const s=D.start(defs,{deck:[key,...pool],opening:[key,...rest],stage:3});
    s.energy=energy;
    assert(D.preview(s,0).playable);
    total++; if(onTime(s))dated++;
  }
  return [dated,total];
}
const old=require('../design/history/tea-v02/R13.json');
const seal=cards.find(c=>c.id==='R13');
const results=[countOpening(old,false),countOpening(old,true),countOpening(seal,false),
  countOpening(seal,true),countOpening(seal,false,4),countOpening(seal,false,3,['C08'])];
same(results,[[84,210],[210,210],[0,210],[0,210],[84,210],[120,330]]);
console.log('R13_OPENINGS_OK old / old+ / new / new+ / 4 energy / plus C08',results.map(x=>x.join('/')).join(' '));

const scenario=(id,options)=>Tea.make(cards,presets.find(p=>p.id===id),options);
const fresh=(enemies=['ink'],keys=['R13'])=>D.start(cards,{
  deck:[...keys,...D.starter],opening:keys,enemies
});
assert(seal.exhaust&&seal.plusRetain&&!seal.retain&&seal.cost===3&&seal.plusCost===3);
for(const plus of [false,true]){
  const t=scenario('return',{plus});
  const key=plus?'R13+':'R13';
  assert(t.step('end'));
  same(t.state.hand.includes(key),plus);
  same(t.state.discard.includes(key),!plus);
  same([t.state.enemies[0].str,t.state.hp],[2,70]);
  assert(t.undo()&&t.step('B02'));
  const prev=JSON.stringify(t.state);
  assert(!t.step(key));
  same(JSON.stringify(t.state),prev);
  t.rewind();
  assert(t.step(key));
  same([t.state.energy,t.state.exhaust],[0,[key]]);
  same(D.previewEnd(t.state).sent,[]);
  assert(t.step('end'));
  same(t.state.enemies[0].str,2); // Own buff survives and the mark expires.
  same(D.previewEnd(t.state).lost,18);
}
for(const who of [0,1]){
  const t=scenario('red');
  assert(t.step('C08')&&t.step('R13',who));
  same([t.state.block,t.state.energy,t.state.dates,t.state.hand.includes('T01')],[7,0,1,true]);
  const before=JSON.stringify(t.state), v=D.previewEnd(t.state);
  same(JSON.stringify(t.state),before);
  same(v.sent.map(e=>[e.amounts,e.debuffs]),who?[[[4],[]]]:[[[9],['虚弱 2']]]);
  same(v.received.map(e=>[e.amounts,e.debuffs]),who?[[[9],['虚弱 2']]]:[[[4],[]]]);
  assert(t.step('end'));
  const s=t.state,[black,white]=s.enemies;
  same(s.lastReturn,v.sent);
  same([s.hp,s.weak,black.hp,black.weak,white.hp,white.block],who?[68,2,27,0,20,4]:[70,0,18,1,24,4]);
  same([black.suspended,white.suspended],[false,false]);
  same(D.preview(s,s.hand.indexOf('B02'),0).playable,true);
  assert(t.undo());same(JSON.stringify(t.state),before);
  assert(t.redo());same(JSON.stringify(t.state),JSON.stringify(s));
}
{
  const t=scenario('return');
  assert(t.step('end')&&t.step('R13+'));
  const v=D.previewEnd(t.state);
  same(v.sent.map(e=>[e.amounts,e.blocked,e.lost,e.debuffs]),[[[6,6,6],8,10,['易伤 2']]]);
  assert(t.step('end'));same([t.state.hp,t.state.enemies[0].hp,t.state.enemies[0].vuln],[70,78,1]);
  t.rewind();
  assert(t.step('end')&&t.step('end')&&t.step('R13+'));
  same([t.state.hp,t.state.vuln],[52,2]);
  same(D.previewEnd(t.state).sent.map(e=>[e.amounts,e.lost,e.debuffs]),[[[38,4],42,['力量 -1']]]);
  assert(t.step('end'));
  const s=t.state;
  same([s.hp,s.str,s.vuln,s.enemies[0].hp,s.enemies[0].str],[52,0,1,46,1]);
}
{
  const s=fresh();s.weak=3;s.vuln=1;s.block=30;
  assert(!D.play(s,0,-1)&&!D.play(s,0,1));
  assert(D.play(s,0));
  const v=D.previewEnd(s);
  same([v.attack,v.lost,v.block,v.damage],[0,0,30,[9]]); // Enemy takes a regular hit, not 1.5x from our Vulnerable.
  D.end(s);
  same([s.hp,s.weak,s.vuln,s.enemies[0].weak],[70,2,0,1]);
}
{
  const s=fresh();
  assert(D.play(s,0));
  s.enemies[0].intent.hits=0;s.enemies[0].intent.vuln=2; // Script an entirely non-damaging move.
  const v=D.previewEnd(s);
  same(v.sent.map(e=>[e.amounts,e.debuffs]),[[[],['虚弱 2','易伤 2']]]);
  D.end(s);same([s.hp,s.vuln,s.weak,s.enemies[0].vuln],[70,0,0,1]);
}
{
  const s=fresh(['ink','white'],['R13','R13+']);s.energy=6;
  assert(D.play(s,0,0)&&D.play(s,0,1));
  const v=D.previewEnd(s);
  same([v.damage,v.attack,v.lost,v.sent.length],[[9,4],0,0,2]);
  D.end(s);same([s.hp,s.enemies[1].block],[70,4]);
}
{
  const s=fresh();s.enemies[0].hp=1;
  assert(D.play(s,0));
  Object.assign(s.enemies[0].intent,{hits:3,base:40,fixed:7});
  const v=D.previewEnd(s);
  same([v.won,v.wonOnWait,v.sent[0].amounts,v.sent[0].debuffs,v.lost],[true,false,[40],[],0]);
  D.end(s);same([s.status,s.hp],['won',70]);
}
// Exercise a whole range of hit counts, damage, shields, Weak and Vulnerable.
// The expected result comes from a closed-form calculation independent of preview.
let cases=0;
for(const amount of [0,3,6,11,33,39,40,44,50,51,75])
for(const hits of [1,2,3,6])for(const armor of [0,5,8,60])
for(const weak of [0,1])for(const vuln of [0,1]){
  const s=fresh(['notary']);
  const e=s.enemies[0];e.weak=weak;e.vuln=vuln;e.hp=e.maxHp=1000;
  assert(D.play(s,0));
  Object.assign(e.intent,{base:amount,hits,armor,fixed:0,buff:0});
  const expected=Math.max(0,hits*Math.floor(amount*(weak ? .75 : 1)*(vuln ? 1.5 : 1))-armor);
  const view=D.previewEnd(s);
  same([view.lost,view.damage],[0,[expected]]);
  D.end(s);same([s.hp,e.hp,e.suspended],[70,1000-expected,false]);cases++;
}
console.log('R13_RETURN_OK',cases,'damage combinations, plus duration, actors, buffs, debuffs, overkill, retained draws and replay');
