"use strict";
const assert=require("node:assert/strict");
const cards=require("../tools/card-data.cjs").readCards();
const items=require("../design/items.json"),events=require("../design/events.json"),talks=require("../design/talk.json");
const game=require("../web/school.js")(cards);
const story=require("../web/journey.js")(cards,events,talks);
const at=(s,id)=>s.hand.find(c=>c.id===id);
function test(deck,relics=[],potions=[],extra={}){
  return game.create({deck,relics,potions,size:Math.min(deck.length,5),energy:8,...extra});
}
function move(s,c){
  const r=game.step(s,c);
  assert(r.state,JSON.stringify({cmd:c,error:r.error,need:r.need}));return r.state;
}
function play(s,...keys){return move(s,{ids:keys.map(id=>at(s,id).uid)})}
const clean={deck:game.starter,relics:["L01"],potions:[]};
const base=story.start(clean);
assert.equal(items.filter(x=>x.kind==="药水").length,3);
assert.equal(items.filter(x=>x.kind==="遗物").length,10);
assert.equal(new Set(items.map(x=>x.id)).size,13);
let branches=0;
for(const event of events){
  for(const id of [...event.choices.map(c=>c.id),"leave"]){
    const opt=story.inspect(base,event.id,id);
    assert(!opt.error,JSON.stringify(opt));
    const pos=opt.groups.map(g=>g.list[0].i);
    const copy=structuredClone(base);
    const {state}=story.resolve(base,event.id,id,pos);
    assert(state.seen[event.id].notes.length);
    assert(story.resolve(state,event.id,id,pos).error);
    assert.deepEqual(base,copy);
    if(pos.length)assert(story.resolve(base,event.id,id,[]).error);
    branches++;
  }
}
const spoon=story.resolve(base,"E01","E01A").state;
assert(spoon.relics.includes("L10"));
const together=story.resolve(spoon,"E03","E03A").state;
assert.equal(together.deck.at(-1),"R26");
assert.equal(together.seen.E03.notes.length,story.resolve(base,"E03","E03A").state.seen.E03.notes.length+1);
const upgraded=story.resolve(base,"E01","E01B",[0,1]).state;
assert.deepEqual(upgraded.deck.slice(0,2),["B01+","B02+"]);
assert.equal(story.resolve(upgraded,"E02","E02B",[0]).state.deck[0],"U06+");
assert.equal(story.resolve(upgraded,"E02","E02B",[1]).state.deck[1],"C16+");
const lost=story.resolve(upgraded,"E02","E02A",[3]).state;
assert.equal(lost.hp,70);assert.equal(lost.deck.length,9);
assert(story.resolve({...base,hp:4},"E02","E02A",[1]).error);
assert(story.resolve({...base,deck:["B02"]},"E02","E02A",[0]).error);
assert(story.resolve({...base,potions:["P02"]},"E02","E02C").error);
assert(story.resolve({...base,deck:["R26"]},"E01","E01B").error);
const bottles=events.reduce((s,e)=>story.resolve(s,e.id,e.id+"C").state,base);
assert.deepEqual(bottles.potions,["P01","P02","P03"]);
assert.equal(talks.length,28);assert.equal(new Set(talks.map(t=>t.id)).size,9);
for(const t of talks){
 assert.equal(story.dialogue(t.id,t.visit),t);
 assert(t.lines.every((l,i)=>l.speaker===(i%2?"深深":t.name)&&l.line.length));
}
assert.equal(story.dialogue("VAKUU",5).ind,1);
assert.equal(story.dialogue("THE_ARCHITECT",12).ind,3);
{
 let s=test(["T01","T01","C16","B03","B02","C08"],["L05"]);
 s=play(s,"T01");let u=s.deck.at(-1);
 assert.equal(u.id,"T01");assert(u.up);
 s=play(play(s,"T01"),"C16");assert(at(s,"T01").up);assert.equal(s.sunk,1);
 let a=play(test(["B03","T01"],["L05"]),"B03");assert.equal(a.sunk,0);
}
{
 let s=test(["C15","C09","C07"],["L06"]);
 s=move(s,{ids:[1],picks:[[2]]});s=play(s,"C07");
 assert.equal(game.price(s,at(s,"C09")),0);
 s=test(["A01","C09","C09"],["L06"]);s=move(s,{ids:[1],picks:[[2]]});
 assert.deepEqual(s.hand.map(c=>game.price(s,c)).sort(),[0,2]);
 s=test(["C15","C15","C09","U06","U16"],["L06"]);
 s=move(s,{ids:[1],picks:[[3]]});s=move(s,{ids:[2],picks:[[4]]});s=play(s,"U16");
 assert.equal(game.price(s,at(s,"C09")),0);assert.equal(game.price(s,at(s,"U06")),1);
}
{
 let s=play(test(["C12","U11"],["L07"]),"C12");assert.equal(game.price(s,s.hand[0]),1);
 let v=play(test(["B01+","B02"],["L08"]),"B01","B02");
 assert.equal(v.block,4);assert.equal(v.dmg,5);assert.equal(v.bin.find(c=>c.id==="B02").up,false);
 const twice=play(test(["B01","B02+","B01","B02+"],["L03","L08"]),"B01","B02");
 const again=play(twice,"B01","B02");assert.equal(again.dmg,8);assert.equal(again.block,8);
 const fair=game.create({relics:["L01","L09"]});assert.equal(fair.hand.length,8);
 assert.equal(game.create({deck:game.starter.slice(1),relics:["L09"]}).hand.length,5);
 assert.equal(game.create({deck:Array(10).fill("R26"),relics:["L09"]}).hand.length,5);
}
{
 let s=test(["B01","B02"],["L10"],[],{energy:0});
 const a=move(s,{item:"L10",sister:"wing"});assert.equal(a.block,8);assert.equal(a.played,0);
 const b=move(s,{item:"L10",sister:"clock"});assert.equal(b.energy,1);
 assert.equal(play(b,"B01","B02").dmg,3);
 assert(game.step(move(a,{end:true}),{item:"L10",sister:"clock"}).error);
 assert(game.step(s,{item:"L10"}).error);
}
{
 let s=test(["B01"],[],["P01"]);let x=move(s,{item:"P01"});
 assert.equal(x.hand.filter(c=>c.id==="T01"&&c.up).length,2);
 assert(game.step(x,{item:"P01"}).error);
 s=test(Array(10).fill("B01"),[],["P01","P02"],{size:10,discard:["U06"]});
 assert(game.step(s,{item:"P02"}).error);
 x=move(s,{item:"P01"});assert.equal(x.bin.length,3);
 s=test(["B01"],["L06"],["P02"],{discard:["C09","U06"]});
 const need=game.step(s,{item:"P02"}).need;
 assert.equal(need.list.length,2);assert.equal(s.bin.length,2);
 x=move(s,{item:"P02",picks:[[need.list[0].uid]]});
 assert.equal(x.fished,1);assert.equal(game.price(x,at(x,"C09")),0);
 assert.equal(s.potions.length,1);assert.equal(x.potions.length,0);
 s=test(["B03","B04","B01","B02"],[],["P03"],{energy:0});
 x=play(move(s,{item:"P03"}),"B03","B04");
 assert.equal(x.dmg,12);assert.equal(x.block,4);assert.equal(x.energy,0);
 assert.equal(x.quota,2);assert.equal(x.shares,1);assert.equal(game.splitFee(x),1);
 assert.equal(x.played,2);assert(!x.boost);
 s=play(test(["R09"],[],["P03"]),"R09");assert(game.step(s,{item:"P03"}).error);
}
console.log("旅途通过",branches,"种分支（含离开）、28 段对白、事件联动、6 件新增遗物、3 瓶药水。");
