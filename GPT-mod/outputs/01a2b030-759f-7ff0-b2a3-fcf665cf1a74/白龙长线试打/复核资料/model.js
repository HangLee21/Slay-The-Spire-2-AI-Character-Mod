globalThis.InkDesk=(()=>{
 'use strict';
 const scenes={
   reverse:{name:'两张防御换个顺序',k:'翼',d:'B04 B02 B02 B03 B01 C03 C16 B01 B03 B02',a:['B04','B02'],b:['B02','B04'],prompt:'上回合留翼。只用翼下藏锋和防御，试试同样的 16 挡能不能多吐一次龙息。'},
   high:{name:'同样 32 挡，伤害还是过牌',k:'翼',d:'B04 C19 C16 B01 B02 C03 B03 B01 B02 C01',a:['B04','C19','C16'],b:['C16','B04','C19'],prompt:'两手都是 32 挡、抽 1 张。把贴地从最后换到最前，看看收笔伤害和下一回合的手牌怎么变。'},
   wall:{name:'只守不攻',k:'爪',d:'B02 B02 B02 B04 B01 C16 C03 B03 B01 B02',a:['B02','B02','B02'],b:['B04','B02','B02'],prompt:'从爪结开局，三张防御就能把爪和翼都点亮。切到翼结开局，比较第一张改用翼下藏锋的区别。'},
   chain:{name:'连续五张',k:'爪',d:'B01 B02 C16 C03 B01 B03 B04 C01 C16 B02 B01',a:['B01','B02','C16','C03','B01'],b:['B01','B01','C03','B02','C16'],prompt:'五张都能解结。留意贴地，银结已经亮过时仍可因续写多拿 3 挡。'},
   small:{name:'六张小牌组',k:'爪',d:'C16 C03 B01 B02 B03 B04',a:['C16','C03','C16'],b:['C03','C16','B01'],prompt:'先贴地再抢白。两种结亮过之后，再打抽回的贴地仍算转意，但不再抽牌。'},
   twin:{name:'双生与落鳞',k:'翼',d:'B02 B01 B04 B02 B01 C03 C16 B02',twin:true,a:['B02','T01','B01'],b:['B01','B02','B01'],prompt:'带双生龙结。防御生出落鳞，再打落鳞仍能续写。这次同一枚翼结已亮过，额外落鳞不会再来。'}
 };
 const byId=Object.fromEntries(CARDS.map(c=>[c.id,c]));
 const name=id=>byId[id]?.name||'落鳞';
 const modes=['base','silk','breath'];
 function open(id,kind,knot,amount,night=false){
   const def=scenes[id],e=kind==='base'?LiuEngine:LabEngine;
   const powers=kind==='base'?[]:['R26'];if(night)powers.push('R20');
   const s=e.create(CARDS,{variant:'silk',deck:def.d.split(' '),powers,relics:[def.twin?'L02':'L01'],energy:3,seed:271,shuffle:false,potions:[],knot,enemies:[{hp:500,intents:[{damage:16}]}]});
   if(kind==='breath'){s.inkTest='breath';s.byCost=amount<0;s.breathDamage=Math.abs(amount)}
   return {e,s,kind,lit:[],damageBySeal:{},draw:0,notes:[],blocked:null};
 }
 function add(l,key,index){
   if(l.blocked)return;
   const c=l.e.view(l.s).hand.find(c=>c.id===key&&c.playable);
   if(!c){l.blocked='第 '+index+' 步无法打出'+name(key);return}
   l.s=l.e.step(l.s,{type:'play',uid:c.uid,target:c.target==='enemy'?0:null});
   const ev=l.s.events,resp=ev.find(x=>x.type==='response'),be=ev.find(x=>x.type==='breathing');
   if(be?.fresh){l.lit.push(be.seal);l.damageBySeal[be.seal]=be.blast;}
   l.draw+=ev.filter(x=>x.type==='draw').length;
   l.notes.push({c:c.name,kind:resp?.name||'',k:resp?.knot||null,next:l.s.knot,lit:be?.fresh});
 }
 function simulate(scene,knot,damage,steps,night=false){
   const lanes={};
   for(const k of modes){
     const l=open(scene,k,knot,damage,night);
     steps.forEach((id,i)=>add(l,id,i+1));
     l.v=l.e.view(l.s);
     const end=l.e.step(l.s,{type:'end'});
     l.blast=end.events.filter(ev=>ev.type==='hit'&&ev.source==='龙息').reduce((n,ev)=>n+ev.amount,0);
     l.final=end.total.damage;l.nextHand=l.e.view(end).hand.length;
     if(k==='breath' && l.blast!==Object.values(l.damageBySeal).reduce((a,b)=>a+b,0))throw Error('预告的龙息与收笔不符');
     lanes[k]=l;
   }
   return lanes;
 }
 function route(id,knot,pick) {
   if(pick==='a'&&id==='twin'&&knot!=='翼')return ['B02','B02','T01'];
   if(pick==='a'&&id==='small'&&knot!=='爪')return ['C16','C03','B02'];
   return scenes[id][pick].slice();
 }
 return {scenes,modes,simulate,name,byId,route};
})();
