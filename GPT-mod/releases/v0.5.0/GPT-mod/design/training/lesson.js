// 小练习与训练场共用结算。UI 按牌名操作，同名同级选最左一张。
const drawTop=['B01','B04','C01','C16','B03','B02','C03','B01','B02','C05'];
const lab=globalThis.LiuEngine;
const labId=card=>card.id+(card.plus?'+':'');
function present(raw,setup,history){
 const v=lab.view(raw),target=v.enemies[0],other=v.enemies[1];
 return {raw,...setup,history,hand:v.hand.map(labId),energy:v.energy,block:v.block,
   last:v.finish||'',answer:v.response||'',skill:v.stats.skills,exhaust:v.stats.exhausts,
   drawn:drawTop.length-v.draw.length,weak:target.weak,rough:target.vulnerable,artifact:target.artifact,
   primed:v.melt,damage:target.maxHp-target.hp,splash:other?other.maxHp-other.hp:0};
}
function initial(i,old='',double=false,lock=false,extra=i===3){
 const setup={i,old,double,lock,extra};
 const relics=[double?'L02':'L01'];
 if(i===3&&extra)relics.push('开信刀');
 const raw=lab.create(cards,{deck:[...scenes[i].cards,...drawTop],relics,shuffle:false,
   noDraw:lock,knot:old||null,potions:[],enemyHp:1000,enemies:i===3?3:1,
   artifact:Number(i===2&&extra),powers:i===3?['U28','R24']:[]});
 return present(raw,setup,[]);
}
function available(s,key){
 const card=lab.view(s.raw).hand.find(c=>labId(c)===key);
 return card?(card.reason||''):'不在手牌';
}
function preview(s,key){
 const card=lab.view(s.raw).hand.find(c=>labId(c)===key);
 if(!card?.playable)throw Error('不能执行 '+key);
 return lab.step(s.raw,{type:'play',uid:card.uid,target:0});
}
function resolve(prior,cmd){
 const [key,feed]=cmd.split(':');
 let raw=preview(prior,key);
 const pending=lab.view(raw).pending;
 if(pending){
   const payment=pending.options.find(c=>labId(c)===feed);
   if(!payment)throw Error('缺少消耗牌');
   raw=lab.step(raw,{type:'choose',uids:[payment.uid]});
 }
 const v=lab.view(raw),{i,old,double,lock,extra}=prior;
 const note=v.log.slice(prior.raw.log.length).join(' ');
 const history=[...prior.history,{key,note,last:v.finish||''}];
 return present(raw,{i,old,double,lock,extra},history);
}
