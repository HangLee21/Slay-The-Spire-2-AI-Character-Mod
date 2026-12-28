'use strict';
const {adapt,cards}=require('./core.cjs'), assert=require('node:assert/strict');
eval(adapt());require('./model.js');
const W=Weave,E=LiuEngine,samples=100;
const short='B03 B04 C01 C16 U13 C03 C06 B01 B02 U17';
const decks=[short,short+' C04 C02 C05 B01 B02 B01 B02 C07 C08 U04 U11 C20 C19 C12 C01'];
function fight(n,trial,seed){
 const deck=decks[n].split(' '),table=W.variant(cards,trial);
 let s=E.create(table,{deck,trial,seed,shuffle:true,maxHp:999,hp:999,enemyHp:99999,knot:seed%2?'爪':'翼',powers:['R26'],potions:[]});
 let hit=0,guard=0,bursts=0,steps=[],curve=[];
 for(let turn=1;turn<=6;turn++){
  let budget=32,old=hit+guard;
  for(;;){
    const v=E.view(s), playable=v.hand.filter(h=>h.playable);
    if(!playable.length)break;
    assert(--budget>0);assert(!s.pending);
    // Fixed, simple policy. No lookahead, no response to the power itself.
    const card=playable[0];
    steps.push(card.id);
    s=E.step(s,{type:'play',uid:card.uid,target:0});
    for(const e of s.events)if(e.source==='白龙形态'){
        if(e.type==='hit'){hit+=e.amount;bursts++}
        if(e.type==='block'){guard+=e.amount;bursts++}
    }
  }
  curve.push(hit+guard-old);steps.push('|');s=E.step(s,{type:'end'});
 }
 if(trial==='weave')assert.deepEqual(curve,[3,6,9,12,15,18]);
 return {hit,guard,bursts,opens:s.opened,plays:s.total.plays,steps:steps.join(' ')};
}
let rows=[];
for(let n=0;n<2;n++){
 const x=[],y=[];
 for(let seed=1;seed<=samples;seed++){
   let a=fight(n,'weave',seed),b=fight(n,'greedy',seed);
   assert.equal(a.steps,b.steps);x.push(a);y.push(b);
 }
 for(const list of [x,y]){
  const row={size:decks[n].split(' ').length,dragon:list===x?'新白龙':'旧白龙'};
  for(const k of ['plays','opens','bursts','hit','guard'])row[k]=+(list.reduce((a,r)=>a+r[k],0)/samples).toFixed(2);
  rows.push(row);
 }
}
console.table(rows);
require('fs').writeFileSync(__dirname+'/benchmark.json',JSON.stringify({samples,turns:6,decks,rows},null,2));