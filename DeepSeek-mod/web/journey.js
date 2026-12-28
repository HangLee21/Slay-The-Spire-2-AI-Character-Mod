// 旅途只修改一次离线演练的副本，事件与试牌桌共享牌号、升级和随身物品。
(function(root){
 "use strict";
 function build(cards,events,talks) {
   const book=Object.fromEntries(cards.map(c=>[c.id,c]));
   const event=id=>events.find(e=>e.id===id);
   const find=(id,choice)=>event(id)?.choices.find(c=>c.id===choice);
   const text=x=>book[x.slice(0,3)].name+(x.endsWith("+")?"＋":"");
   function start(input) {
     const state={deck:[...input.deck],relics:[...input.relics],potions:[...input.potions],hp:input.hp??74,seen:{}};
     if(!state.deck.length||state.deck.some(x=>!book[x.slice(0,3)]))throw Error("先在背包放好牌");
     return state;
   }
   function inspect(s,id,choice){
     if(!event(id))return {error:"没有这处问号房"};
     if(s.seen[id])return {error:"这处问号房已经走过了"};
     if(choice==="leave")return {groups:[]};
     const ch=find(id,choice);
     if(!ch)return {error:"没有这个选项"};
     const all=s.deck.map((x,i)=>({i,code:x,title:(i+1)+" · "+text(x),def:book[x.slice(0,3)]}));
     const groups=[];
     if(ch.action==="relic"&&s.relics.includes(ch.reward))return {error:"已经带着这把勺子了"};
     if(ch.action==="potion"){
       if(s.potions.includes(ch.reward))return {error:"同款已经在背包里了"};
       if(s.potions.length>=3)return {error:"三个瓶位都满了"};
     }
     if(ch.action==="polish"){
       for(const type of ["攻击","技能"]){
         const list=all.filter(x=>!x.code.endsWith("+")&&x.def.half.length&&x.def.type===type);
         if(!list.length)return {error:"缺少尚未升级的半份"+type};
         groups.push({title:"挑一张"+type,list});
       }
     }
     if(ch.action==="remove"){
       if(s.hp<=4||s.deck.length<2)return {error:"至少留一点最大生命和一张牌"};
       groups.push({title:"要让机器洗掉哪一张？",list:all});
     }
     if(ch.action==="change"){
       const list=all.filter(x=>["B01","B02"].includes(x.def.id));
       if(!list.length)return {error:"背包里已经没有打击或防御了"};
       groups.push({title:"往竹筒里塞哪一张？",list});
     }
     return {groups};
   }
   function resolve(s,id,choice,indices=[]){
     const {groups,error}=inspect(s,id,choice);
     if(error)return {error};
     if(groups.length!==indices.length||groups.some((g,i)=>!g.list.some(x=>x.i===indices[i])))return {error:"选好原牌，才可以继续"};
     const v=structuredClone(s),c=find(id,choice);
     const picked=indices.map(i=>v.deck[i]);
     if(c){
       switch(c.action){
         case "relic":v.relics.push(c.reward);break;
         case "potion":v.potions.push(c.reward);break;
         case "polish":indices.forEach(i=>v.deck[i]+="+");break;
         case "remove":v.hp-=4;v.deck.splice(indices[0],1);break;
         case "change":{
           const x=picked[0];
           v.deck[indices[0]]=(x.startsWith("B01")?"U06":"C16")+(x.endsWith("+")?"+":"");
           break;
         }
         case "card":v.deck.push(c.reward);break;
         default:throw Error("不支持的选项 "+choice);
       }
     }
     v.seen[id]={choice,picked,notes:c?c.end.slice():[event(id).leave]};
     if(id==="E03"&&choice==="E03A"&&v.relics.includes("L10")){
       v.seen[id].notes.push("你捏着小钢勺，正要再敲第三下。远处两扇窗户同时亮了起来。");
     }
     return {state:v};
   }
   function dialogue(id,priorVisits){
     const variants=talks.filter(t=>t.id===id&&t.visit<=priorVisits).sort((a,b)=>b.visit-a.visit);
     return variants.find(t=>t.visit===priorVisits||t.rep);
   }
   return {start,inspect,resolve,dialogue};
 }
 if(typeof module!=="undefined"&&module.exports)module.exports=build;
 else root.makeJourney=build;
})(globalThis);
