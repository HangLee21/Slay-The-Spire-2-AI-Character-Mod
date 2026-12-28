"use strict";
const {readCards}=require("./card-data.cjs");
const model=require("../web/school.js")(readCards());
const {create,step,moves,labels,book,starter}=model;
const recipes=require("../design/decks.json");
const sum=x=>x.reduce((a,b)=>a+b,0);
function groups(deck) {
 const groups=new Map();
 for(let i=0;i<(1<<deck.length);i++){
   const hand=[],rest=[];
   deck.forEach((id,j)=>(i&(1<<j)?hand:rest).push(id));
   if(hand.length!==5)continue;
   hand.sort();rest.sort();
   rest.forEach((bottom,j)=>{
     const key=hand.join(" ")+"/"+bottom;
     const item=groups.get(key)||{deck:hand.concat(rest.slice(0,j),rest.slice(j+1),bottom),ways:0};
     item.ways++;groups.set(key,item);
   });
 }
 return [...groups.values()];
}
const key=(m,s)=>m.ids.map(id=>s.hand.find(x=>x.uid===id).id+(s.hand.find(x=>x.uid===id).up?"+":"")).join("+")+(m.mode||"");
const skipDuplicates=(s,all)=>[...new Map(moves(s,all).map(m=>[key(m,s)+m.target+(m.full||""),m])).values()];
function lines(deck,packed=true){
 const turns=new Map(),visited=new Set();
 function visit(s){
   const k=[s.energy,s.dmg,s.block,s.shares,s.hand.map(x=>x.id+(x.up?"+":"")).sort().join(".")].join(" ");
   if(visited.has(k))return; visited.add(k);
   const m=[s.dmg,s.block,s.shares];
   turns.set(m.join(" "),m);
   if(!s.hand.length)return;
   for(const move of skipDuplicates(s,false)){
     const next=step(s,move,true).state;
     visit(next);
   }
 }
 visit(create({deck,packed,foes:[{name:"刹车",hp:999,plans:[[10]]}]}));
 return [...turns.values()];
}
function study(deck,packed=true) {
 const xs=groups(deck).map(g=>({...g,lines:lines(g.deck,packed)}));
 const info={groups:xs.length,weight:sum(xs.map(x=>x.ways))};
 for(const [mode,label] of [[-1,"任意"],[0,"整份"],[1,"分一次"]]){
   const record={};
   const options=xs.map(g=>({...g,lines:g.lines.filter(x=>mode<0||x[2]===mode)}));
   const count=f=>sum(options.filter(g=>g.lines.some(f)).map(g=>g.ways));
   record.possible=count(()=>true);
   record.hit=sum(options.map(g=>g.ways*Math.max(0,...g.lines.map(x=>x[0]))))/info.weight;
   record.block=sum(options.map(g=>g.ways*Math.max(0,...g.lines.map(x=>x[1]))))/info.weight;
   for(const [d,b] of [[9,13],[10,8],[10,10],[11,9],[12,8],[12,10],[14,7],[15,5],[15,6],[18,0],[0,16]])record[d+"/"+b]=count(x=>x[0]>=d&&x[1]>=b);
   info[label]=record;
 }
 return info;
}
const variants={};
function bench() {
 variants.early=study(starter,false);
 for(const code of ["B00","B01","B02","B03","B04"]){
   const deck=starter.slice();
   if(code!=="B00")deck[deck.indexOf(code)]=code+"+";
   variants[code]=study(deck);
 }
 return variants;
}
module.exports={bench,groups,lines,skipDuplicates};
if(require.main===module)console.log(JSON.stringify(bench(),null,1));
