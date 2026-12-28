"use strict";
const assert=require("node:assert/strict");
const cards=require("../tools/card-data.cjs").readCards();
const drills=require("../design/drills.json");
const decks=require("../design/decks.json");
const lab=require("../web/school.js")(cards);
const {create,step,price,book}=lab;
const target=(hp=500,attack=11,times=1)=>({name:"靶",hp,plans:[[attack,times]]});
const table=(xs,extra={})=>create({packed:false,deck:xs,size:Math.min(5,xs.length),foes:[target()],energy:20,...extra});
function play(s,cmd,auto=true){
  const r=step(s,cmd,auto);assert(r.state,JSON.stringify({cmd,error:r.error,need:r.need}));return r.state;
}
const get=(s,id)=>s.hand.find(c=>c.id===id);
const use=(s,id,opts={})=>play(s,{ids:[get(s,id).uid],...opts});
const pair=(s,a,b,opts={})=>play(s,{ids:[get(s,a).uid,get(s,b).uid],...opts});
const end=s=>play(s,{end:true});
function check(s){
  const all=["deck","hand","bin","gone","active"].flatMap(k=>s[k]);
  assert(s.hand.length<=10);
  assert.equal(all.length,new Set(all.map(c=>c.uid)).size,"实体重复");
  assert(all.every(x=>book[x.id]));
  for(const key of ["hp","energy","str","dex","dmg","total","debt","block","fished","shares","played","quota"]){
    assert(Number.isInteger(s[key])&&s[key]>=0,"非法 "+key);
  }
  assert(s.foes.every(f=>Number.isInteger(f.hp)&&f.hp>=0&&f.armor>=0));
  assert(s.shares<=s.quota);
}
let singles=0,pairs=0,steps=0;
for(const c of cards)for(const p of ["","+"]){
  const s=table([c.id+p,"T01","B02","B01","T01+","C09","U06","C11","R03","C10"],{discard:["U03"],gone:["B02"],energy:4,foes:[target(500,3,3),target()]});
  const orig=structuredClone(s);
  const result=play(s,{ids:[s.hand[0].uid]});
  check(result);check(end(result));
  assert.deepEqual(s,orig,"结算不应污染原状态");
  singles++;
}
for(const a of cards.filter(c=>c.type==="攻击"&&c.half.length))for(const b of cards.filter(c=>c.type==="技能"&&c.half.length)){
  for(const p of ["","+"])for(const q of ["","+"])for(const both of [false,true]){
    const s=table([a.id+p,b.id+q,"T01","B02","B01","C09","B02","U01"],{energy:3,discard:["B03"]});
    s.boost=both;
    const x=pair(s,a.id,b.id),y=pair(s,b.id,a.id);
    assert.deepEqual(x,y,a.id+b.id);
    assert.equal(x.shares,1);assert.equal(x.played,2);assert.equal(x.next.patches,1);
    check(x);check(end(x));pairs++;
  }
}
// 只改一点条件，拒绝偷看下回合。
for(const [hp,hit,kind,up] of [[6,3,"attack",false],[7,3,"split",false],[7,4,"block",false],[7,4,"split",true]]){
  const s=table(["B01",up?"B02+":"B02"],{energy:1,foes:[target(hp,hit)]});
  const trials=[["attack",use(s,"B01")],["block",use(s,"B02")],["split",pair(s,"B01","B02")]];
  const safe=trials.filter(([k,v])=>v.result||v.block>=hit).sort((a,b)=>b[1].dmg-a[1].dmg);
  assert.equal(safe[0][0],kind);
}
// 七个题面
{
 const first=id=>create(drills.find(x=>x.id===id));
 let s=first("first");
 const last=s.deck.at(-1); s=pair(s,"B01","B04");
 assert(get(s,"B03").uid===last.uid&&s.block===2&&s.dmg===3);
 s=first("team");s=use(s,"R17");s=pair(s,"B03","B04");
 assert.equal(s.result,"win");assert.equal(s.helped,1);assert.equal(s.block,4);
 s=first("debt");s=use(use(use(s,"R13"),"B02"),"B02");s=end(s);
 assert.equal(s.hp,74);assert.equal(s.debt,12);
 s=use(s,"C13");const paid=use(use(s,"T01"),"T01");
 assert.equal(paid.debt,0);
 const work=use(use(s,"B03"),"T01");assert.equal(work.debt,6);
 assert.equal(end(work).hp,63);
 s=first("think");const [mark,other]=s.hand.filter(c=>c.id==="U06");
 const ask=step(s,{ids:[get(s,"R14").uid]});assert.equal(ask.need.n,1);
 s=use(s,"R14",{picks:[[mark.uid]]});
 s=use(s,"C16");assert.equal(s.energy,3);
 assert.equal(play(s,{ids:[mark.uid]}).dmg,15);
 assert.equal(play(s,{ids:[other.uid]}).dmg,7);
 s=first("whale");s=end(use(s,"R26"));assert.equal(s.hp,64);
 const skill=pair(s,"B04","B03",{full:"技能"});
 const atk=pair(s,"B04","B03",{full:"攻击"});
 assert.equal(skill.block,4);assert(get(skill,"T01"));assert.equal(skill.foes[1].hp,3);
 assert.equal(atk.block,2);assert(!get(atk,"T01"));assert.equal(atk.foes[0].hp,50);
 s=first("bento");const id=get(s,"U06").uid;
 s=pair(s,"U06","B02",{picks:[[id]]});
 assert.equal(s.deck.at(-1).uid,id);s=use(s,"C16");
 assert.equal(get(s,"U06").uid,id);assert.equal(use(s,"U06").dmg,19);
}
// 连用两张繁忙，旧账穿过新延迟。第一轮未挡十点，下一轮必须支付。
{
 let s=table(["R13","B01","B01","B01","B01","R13+","T01","B02","U20","B01"],{foes:[target(500,10)]});
 s=end(use(s,"R13"));assert.equal(s.debt,10);
 s=use(s,"R13");s=end(s);
 assert.equal(s.hp,64);assert.equal(s.debt,10);assert.equal(s.rate,9);
 s=table(["R13","B01","B01","B01","B01","T01","B02","B01","U14"],{foes:[target(500,10)]});
 s=end(use(s,"R13"));s=use(use(s,"B02"),"T01",{mode:"block"});assert.equal(s.debt,4);
 assert.equal(end(s).hp,68);
}
// 每个标记绑实体。普通抽上来不算捞，换成同名牌不触发思考。
{
 let s=table(["R14","C17","U06","U06","C16"]);
 const [first,second]=s.hand.filter(c=>c.id==="U06").map(c=>c.uid);
 s=use(s,"R14",{picks:[[first]]});s=use(s,"C17",{picks:[[second]]});s=use(s,"C16");
 assert.equal(s.energy,17);assert.equal(s.fished,1);assert(!s.hand.find(c=>c.uid===first).wet);
 let v=table(["U23","C16","B01","B02","B01","B03","C09"]);
 v=use(use(v,"U23"),"C16");assert.equal(v.deck.length,1);assert.equal(price(v,get(v,"C09")),1);
 v=table(["C16"],{discard:["U06"]});v=use(v,"C16");assert.equal(v.fished,0);assert(get(v,"U06"));
 v=table(["R10","B02","B03","B04","B01","C09"]);
 v=use(v,"R10");assert.equal(price(v,get(v,"C09")),0);
 v=table(["R03","A01","A01"]);
 v=use(v,"A01",{picks:[[1]]});v=use(v,"A01");assert.equal(v.dmg,6);
}
// 开场的一顿饭不占正常抽取。卸下饭盆、加筷子或装备井绳应各自独立。
{
 const s=create();
 assert.equal(s.hand.length,6);assert.equal(s.hand.filter(x=>x.id==="T01").length,1);
 const none=create({relics:[]});assert.equal(none.hand.length,5);
 let v=create({deck:["B01","B02","B03","B04","C16","U06","C12","C03","B01"],relics:["L03","L04"]});
 assert.equal(v.quota,2);assert.equal(v.hand.length,5);
 v=pair(v,"B03","B04");assert.equal(v.energy,3);assert.equal(v.next.patches,0);
 v=use(v,"C16");assert.equal(v.energy,2);assert.equal(v.fished,2);
 v=pair(v,"B01","B02");assert.equal(v.shares,2);assert.equal(end(v).quota,1);
}
// 补的去向、额外次数、遗物、形态。
{
 let s=table(["U31","B03","T01+","T01","U30"]);
 s=use(use(use(s,"U31"),"U30"),"B03");
 assert.equal(s.dmg,12);assert.equal(s.block,4);assert(get(s,"T01").up);assert.equal(s.patched,0);
 s=use(s,"T01",{mode:"block"});assert.equal(s.block,9);assert.equal(s.dmg,16);
 s=table(["R19","T01+","U34","B02","T01"]);s=use(use(use(s,"U34"),"R19"),"T01");
 assert.equal(s.dmg,5);assert.equal(s.block,5);
 s=table(["U19","B01","B02","B03","B04","B01"]);
 s=pair(s,"B01","B02");assert(step(s,{ids:[3,4]}).error);s=use(s,"U19");s=pair(s,"B03","B04");
 assert.equal(s.next.patches,1);assert.equal(s.shares,2);
 s=pair(table(["B01","B02"],{relics:[]}),"B01","B02");assert.equal(s.next.patches,0);
 s=table(["B01","B02","R09","U19"]);
 assert(step(pair(s,"B01","B02"),{ids:[3]}).error);
 s=use(use(s,"R09"),"U19");assert(step(s,{ids:[1,2]}).error);
 s=table(["B01","B02","R26"]);s=use(pair(s,"B01","B02"),"R26");assert.equal(s.dmg,3);
 s=table(["A02"]);s=end(use(s,"A02"));assert.equal(lab.splitFee(s),0);
 s=pair(s,"B01","B02");assert.equal(s.energy,3);assert.equal(s.block,4);assert.equal(s.dmg,5);
 s=end(s);assert.equal(s.hand.filter(x=>x.temp).length,2);assert(!s.bin.some(x=>x.temp));
 s=table(["R01","T01"],{energy:0});assert.equal(use(s,"R01").dmg,5);
}
// 满手、保留、撤回、队友记录、连击反伤和死靶。
{
 let s=table(["C13+","B02","B01","B02","B02","B02","B01","B02","B01","U06"],{size:10});
 s=use(s,"C13");assert.equal(s.hand.length,10);assert.equal(s.bin.filter(x=>x.id==="T01").length,2);
 s=table(["C20","B03","B02","U18","B01","B01","B01","B02","B01","B03"]);
 s=end(use(s,"C20",{picks:[[2]]}));assert(s.hand.some(c=>c.uid===2)&&s.hand.some(c=>c.uid===4));
 s=table(["R16"],{gone:["R16","R16+","R13","B03"]});s=use(s,"R16");
 assert.equal(s.hand.length,1);assert(get(s,"R13"));
 s=table(["M01","M02+","M03","M04","M05"]);for(const id of ["M01","M02","M03","M04","M05"])s=use(s,id);
 assert.deepEqual(s.ally,{block:20,normal:0,gold:1,fish:1,draw:0});assert.equal(end(s).ally.draw,1);
 s=table(["U12","C14"],{foes:[target(80,4,3)]});s=end(use(use(s,"U12"),"C14"));
 assert.equal(s.hp,65);assert.equal(s.foes[0].hp,63);
 s=table(["U09"],{foes:[{name:"有甲",hp:60,plans:[[9,1,8]]}]});s=use(s,"U09");
 assert.equal(s.foes[0].hp,53);assert.equal(s.foes[0].vuln,2);
 s=table(["U05","B01"],{foes:[target(9),target(8),target(25)]});s=use(s,"U05");
 assert.equal(s.hand.filter(x=>x.id==="T01").length,2);assert(step(s,{ids:[2],target:1}).error);
}
let rand=17;
for(const recipe of [...decks,...drills,{deck:cards.map(c=>c.id)},{deck:cards.map(c=>c.id+"+")}]){
  for(let seed=0;seed<20;seed++){
    let s=create({...recipe,seed,shuffle:true,hp:90,foes:[target(47,4,2),target(93,4)]});
    for(let turn=0;turn<10&&!s.result;turn++){
      for(let j=0;j<50&&!s.result;j++){
        const m=lab.moves(s,true); if(!m.length)break;
        rand=(Math.imul(1664525,rand)+1013904223)>>>0;
        s=play(s,m[rand%m.length]);steps++;check(s);
      }
      if(!s.result){s=end(s);check(s)}
    }
  }
}
console.log(JSON.stringify({singles,pairs,randomActions:steps,drills:drills.length},null,2));
