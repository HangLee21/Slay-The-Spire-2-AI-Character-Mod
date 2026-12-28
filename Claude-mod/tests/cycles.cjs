// Two constructive regressions and a decreasing resource score for this deck's
// repeatable, same-turn effects. Does not model other mods or off-colour effects.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const D=require('../web/engine.js');
const current=require('../design/卡牌设计稿.json');
const previous=require('../design/history/tea-v01/卡牌设计稿.json');
const file=path.join(__dirname,'../design/review/cycles.json');
const loops=[
  {deck:['C01','R21','R21'],order:['C01','R21','T01']},
  {deck:['R17+','C01','C09+','C09+'],order:['R17+','T01','T01','C01','C09+','T01']}
];
function run(cards,{deck,order}){
  const s=D.start(cards,{stage:3,opening:deck,deck,relics:[]});
  s.enemies[0].hp=100000;
  let missing='';
  outer:for(let n=0;n<100;n++) for(const k of order){
    if(!D.play(s,s.hand.indexOf(k))) {missing=k;break outer;}
  }
  return {plays:s.plays,remaining:s.energy,damage:100000-s.enemies[0].hp,missing};
}
const results=loops.map(loop=>({...loop,before:run(previous,loop),after:run(current,loop)}));
for(const [i,r] of results.entries()){
  assert.equal(r.before.plays,[300,600][i]);assert.equal(r.before.remaining,3);
  assert.equal(r.after.missing,'T01');
  assert.equal(r.after.plays,[2,5][i]);
}
// Once bounded events have fired, no card generates another repeatable non-token
// card. An ordinary draw/retrieval only replaces a non-token slot. Place Cards
// are retained and exhaust on use. No effect in this roster shuffles them back.
const score=s=>40*s.energy+10*s.tick+s.hand.reduce((sum,k)=>sum+(k.startsWith('T01')?21:14),0);
const universe=current.filter(c=>(!c.exhaust&&c.type!=='能力')||c.id==='T01');
const s=D.start(current,{stage:3,deck:Array(22).fill('B01'),opening:[],relics:['L02','L04']});
s.energy=10;s.dates=2;s.plays=8;s.attacks=s.signed=s.cashed=s.waitPlayed=1;
s.powers=Object.fromEntries(current.filter(c=>c.type==='能力').map(c=>[c.id,1]));
s.enemies[0].hp=10000;
s.discard=['C14','R12'];
s.exhaust=['T01+'];
const effects={};let comparisons=0,largest=-Infinity;
for(const c of universe) for(const suffix of ['','+']){
  const key=c.id+suffix;
  let maximum=-Infinity;
  for(const tick of [0,1,2])for(const weak of [0,1])for(const shield of [0,1])
  for(let seats=0;seats<=9;seats++)for(const extra of [[],['R12'],['C17','R12'],['R12','C17','U15']]){
    if(1+extra.length+seats>10)continue;
    const b=D.fork(s);
    b.tick=tick;b.block=shield;b.enemies[0].weak=weak;
    b.hand=[key,...Array(seats).fill('T01'),...extra];
    const before=score(b);
    assert(D.play(b,0));
    maximum=Math.max(maximum,score(b)-before);
    comparisons++;
  }
  assert.ok(maximum<0,key+' resource cycle candidate, maximum change '+maximum);
  effects[key]=maximum;largest=Math.max(maximum,largest);
}
const summary={results,comparisons,repeatable:universe.length,largest,effects};
const body=JSON.stringify(summary,null,2)+'\n';
if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file,'utf8').replaceAll('\r\n','\n'),body);
else fs.writeFileSync(file,body);
console.log('CYCLES_OK',JSON.stringify(results.map(r=>[r.before.plays,r.after.plays])),comparisons,'repeatable',universe.length,'max change',largest);
