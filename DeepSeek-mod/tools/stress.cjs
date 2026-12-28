"use strict";
// 固定选择顺序，不读隐藏牌序。用于找启动困难、回合过长与资源堆积。
const {readCards}=require("./card-data.cjs");
const model=require("../web/school.js")(readCards());
const {create,step,moves,book,price,incoming}=model;
const decks=require("../design/decks.json");
function score(s,cmd){
 const group=cmd.ids.map(id=>s.hand.find(c=>c.uid===id));
 const pair=group.length===2;
 const feed=s.hand.filter(x=>x.id==="T01").length;
 const gap=incoming(s.foes[0])+s.debt-s.block;
 let v=pair?7:0;
 let qty=pair?model.splitFee(s):price(s,group[0]);
 if(!pair&&group[0].id==="T01"){
   if(feed===1&&s.hand.some(x=>x.id!=="T01"&&price(s,x)<=s.energy&&model.rules(x).some(e=>e.when==="help"))&&!s.debt)return -1;
   return (cmd.mode==="block"?gap>0:gap<=0)?(s.debt?40:2):-10;
 }
 for(const c of group){
   const def=book[c.id];
   if(def.type==="能力")return c.id==="R26"?44:24;
   const ops=model.rules(c,pair&&!s.boost&&def.type!==cmd.full);
   for(const e of ops){
     const {op,n,when}=e;
     if(when==="help"&&!feed)continue;
     if(when==="low"&&s.hand.length-group.length>1)v-=6;
     if(when==="shared"&&!s.shares&&!pair)v-=7;
     if(when==="bare"&&s.hand.length>1)v-=10;
     if(op==="block")v+=gap>0?Math.min(n,gap)*1.55:0;
     if(["hit","all","surf"].includes(op))v+=n;
     if(op==="stockHit")v+=n*(1+Math.min(feed,3));
     if(op==="twice")v+=n*2;
     if(when==="first"&&!s.played)v+=14;
     if(op==="weak"||op==="vuln")v+=s.foes[0][op]?0:6;
     if(op==="fish"&&s.deck.length)v+=5;
     if(op==="draw"&&!s.quiet)v+=2*n;
     if(op==="make")v+=5*n;
     if(op==="nextEnergy"||op==="double"||op==="extra")v+=15;
     if(op==="energy")v+=7;
     if(op==="queue")v+=gap>8?10:1;
     if(op==="think"&&s.hand.some(x=>model.rules(x).some(e=>e.op==="fish")))v+=17;
     if(op==="stack")v+=feed*9;
   }
 }
 return v-2*qty+(qty===0?3:0);
}
function trial(deck,seed,shuffle){
 let state=create({deck,shuffle,seed,hp:1000,foes:[{name:"水闸",hp:9999,plans:[[10],[5,2],[14],[0,0,7]]}]});
 let shares=0,fished=0,paid=0,helpers=0,count=0,long=0,whale=0,triggers=0;
 for(let t=1;t<=8;t++){
   let j=0;
   for(;j<60;j++){
     const candidates=moves(state);
     if(!candidates.length)break;
     const [cmd]=candidates.map(c=>[c,score(state,c)]).sort((a,b)=>b[1]-a[1])[0];
     if(cmd.ids.length===2&&state.p.whale&&!state.shares)triggers++;
     state=step(state,cmd,true).state;
     if(state.p.whale&&!whale)whale=t;
     count++;
   }
   if(j>=60)throw Error("异常长链 "+seed);
   long=Math.max(long,j);
   shares+=state.shares;fished+=state.fished;paid+=state.patched;helpers+=state.helped;
   state=step(state,{end:true}).state;
 }
 return {damage:state.total,loss:1000-state.hp,openDebt:state.debt,shares,fished,paid,helpers,count,long,whale,triggers};
}
function stress(){
 const result={};
 for(const {id,deck} of [...decks,{id:"noWhale",deck:decks[1].deck.map(x=>x==="R26"?"C11":x)}]){
   const cases=Array.from({length:64},(_,i)=>trial(deck,i+1,true));
   result[id]={};
   for(const key of Object.keys(cases[0])){
     const values=cases.map(c=>c[key]);
     result[id][key]=key==="long"?Math.max(...values):values.reduce((a,b)=>a+b,0)/values.length;
   }
   result[id].cast=cases.filter(c=>c.whale>0).length;
   result[id].first=cases.filter(c=>c.whale===1).length;
 }
 return result;
}
module.exports={stress,trial};
if(require.main===module)console.table(stress());
