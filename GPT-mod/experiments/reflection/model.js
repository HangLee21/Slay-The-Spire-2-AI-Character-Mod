'use strict';
(()=>{
const E=globalThis.LiuEngine;
const modes={memory:'白龙记忆',crest:'只记续写',turn:'回合成长'};
const change={
 B03:['接结','造成6点伤害。接结，系翼。','造成9点伤害。接结，系翼。'],
 B04:['接结','获得5点格挡。接结，系爪。','获得8点格挡。接结，系爪。'],
 C10:['只系','造成7点伤害，给予1层虚弱。不解结，系翼。','造成9点伤害，给予2层虚弱。不解结，系翼。'],
 C13:['只系','不解结。抽1张牌，可将1张手牌置顶。若置顶攻击牌，系爪。消耗。','不解结。抽2张牌，可将1张手牌置顶。若置顶攻击牌，系爪。消耗。'],
 U21:['只系','获得6点格挡。将弃牌堆中1张攻击牌置顶。不解结，系爪。','获得9点格挡。将弃牌堆中1张攻击牌置顶。不解结，系爪。'],
 U13:['双系','随机造成2点伤害3次。每命中一名不同敌人，获得2点格挡。依次系翼、爪。','随机造成3点伤害3次。每命中一名不同敌人，获得3点格挡。依次系翼、爪。'],
 A01:['双系','获得16点格挡，抽2张牌。下回合获得1点能量。依次系爪、翼。','获得22点格挡，抽2张牌。下回合获得1点能量。依次系爪、翼。'],
 U05:['双解','造成4点伤害。可丢弃1张其他手牌。若弃掉技能牌，再造成4点伤害并解第2个结。','造成6点伤害。可丢弃1张其他手牌。若弃掉技能牌，再造成4点伤害并解第2个结。'],
 U17:['复响','获得5点格挡，抽1张牌。此牌解结时，额外结算一次该结的基础效果。','获得8点格挡，抽1张牌。此牌解结时，额外结算一次该结的基础效果。'],
 R26:['形态',...[false,true].map(plus=>(plus?'':'虚无。')+'从下回合起，记住主动打出的单张攻击的最高单体伤害、单张技能的最高格挡。回合末以两者对全体造成伤害并获得格挡。')]
};
const roles={C01:'只解',C16:'只解',C03:'只解',C06:'只解'};
const examples={
 full:['完整演示 · 最后一回合不出牌',null,'R26 U16+ C01 C19+ B02 C19 C01 B03 C16 B04 U04+ C16 C01+ U16 C19 U17 R04 C16 U04 B04 C19+ C01 U16+ B01 U35','R26 U16 end B03 B04 U04 end C01 U17 R04 end U04 C19 end U35 C19#1 U16 end B01 U04 U16 end U16 C01 R04 end C01 B02 C19 end C01 C19 C01 end U16 U16 R04 end B04 C19 U16 end B04 C01 end end','先花 3 费变身。第 2 回合用破晓写下 27 伤。第 7 回合，越冬和追问铺垫溃堤。最后一回合不出牌，让白龙收尾。',{seed:0}],
 write:['两张牌，记住一攻一守','翼','C19+ U10+ B03 B04 C01 B01 B02 B03 B04 C16 C01 U17 U16 C10 B01','C19 U10 end end','伏山＋续翼共 22 挡，裂谷＋减费并打出 31 伤。下一回合什么也不打，看白龙能不能独立攻守。',{dragon:true}],
 ordinary:['无状态 · 同场对照','翼','C19+ U10+ B03 B04 C01 B01 B02 B03 B04 C16 C01 U17 U16 C10 B01','C19 U10 end end','关掉所有凋萎，保留同样的生命、攻击、格挡和力量。结算数值不依赖敌人塞牌。',{dragon:true,noStatus:true}],
 multihit:['多段攻击 · 白虹贯日','爪','R02 C19 B01 B04 C16 B02 B04 B01 B01 C03 B02 U17 B03 B01 B02','R02 C19 end','敌人已有 2 层易伤。白虹贯日的五次命中按同一目标相加，再算续写尾击。形态不会额外打出这张牌。',{dragon:true,vulnerable:2}],
 starter:['开局只有初始牌','爪','B03 B04 B01 B02 B01 B02 B01 B02 B01 B02','B03 B04 B01 end','初始牌的上限本来就低。先留下一攻一守，后面打出更强的一张时会自动替换。',{dragon:true}],
 dirty:['实战压力 · 三张凋萎','翼','C19 C01 WITHER WITHER B02 B03 B04 C16 C10 U17 C01 U16 B01 C09 B02','C19 C01 end','打完伏山和追问凑到第六张，手中三张凋萎照常结算。白龙只能用记下的格挡替你扛。',{dragon:true,level:1,sand:4,bossStrength:4,bossHp:368,age:4,offset:3}],
 natural:['从头打 · 自己安排牌序',null,'R26 U16+ C01 C19+ B02 C19 C01 B03 C16 B04 U04+ C16 C01+ U16 C19 U17 R04 C16 U04 B04 C19+ C01 U16+ B01 U35','R26 U16 end','满血沙漏，留白 60 血、4 费。起手 3 费变身，再用越冬。这之后由你选择最想留给白龙的攻击和技能。',{seed:0}]
};
const presets=Object.fromEntries(Object.entries(examples).map(([key,[name,knot,deck,route,tip,extras]])=>[key,{name,knot,deck,route,tip,...extras}]));
function config(id){
 const p=presets[id];return {id,plain:!!p.noStatus,knot:p.knot,deck:p.deck,dragon:!!p.dragon,night:!!p.night,twins:!!p.twins,upgrade:false,upPower:false};
}
function variant(cards,mode){
 return cards.map(row=>{
   if(row.id==='R26'&&mode==='turn')return {...row,text:'第 N 回合首次解旧结，爪追击 3N，翼获得 3N 格挡。',plus:'第 N 回合首次解旧结，爪追击 4N，翼获得 4N 格挡。'};
   const draft=change[row.id];
   if(row.id==='R26'){
     const note=t=>mode==='crest'?t.replace('主动打出的','触发续写的'):t;
     return {...row,text:note(draft[1]),plus:note(draft[2])};
   }
   return draft?{...row,text:draft[1],plus:draft[2]}:row;
 });
}
function start(cards,c,mode){
 const deck=c.deck.split(' ').map(id=>id+(c.upgrade&&change[id]?'+':''));
 const powers=[c.dragon&&'R26',c.night&&'R20'].filter(Boolean).map(id=>id+(c.upPower?'+':''));
 const p=presets[c.id],s=E.create(variant(cards,mode),{trial:'weave',form:mode,glass:p.glass,noStatus:c.plain,deck,knot:c.knot,energy:4,seed:p.seed??8,shuffle:false,relics:[c.twins?'L02':'L01'],powers:powers.concat(p.extra||[]),potions:[],maxHp:78,hp:60,enemyHp:480,level:p.level,sand:p.sand,bossStrength:p.bossStrength,bossHp:p.bossHp});
 for(const uid of s.powers)if(s.cards[uid].dragonStart!=null)s.cards[uid].dragonStart=1-(p.age||1);
 if(p.vulnerable)s.enemies[0].vulnerable=p.vulnerable;
 return s;
}
function queue(s){
 return s.trial==='old'?(s.knot?[{k:s.knot,born:s.turn-1}]:[]):s.knots;
}
function next(s,v){
 const xs=queue(s).filter(a=>a.born===s.turn).map(a=>a.k);
 return xs.length?xs:v.finish?[v.finish]:[];
}
function replay(cards,c,mode,actions){
 let s=start(cards,c,mode),rows=[],drawn=0,blocked=null,done=0,white=0;
 for(const action of actions){
   const v=E.view(s),end=action==='end',choice=action.startsWith('@');
   const fail=msg=>{blocked='第 '+(done+1)+' 步 · '+msg};
   if(v.status!=='playing'){fail('战斗结束');break;}
   let cmd,label;
   if(choice){
     if(!v.pending){fail('无需选牌');break;}
     const ids=action.slice(1).split(',').filter(Boolean),opts=v.pending.options.slice(),chosen=[];
     for(const token of ids){
       const [id,index]=token.split('#'),pick=v.pending.options.filter(x=>String(x.id)===id)[+index||0];
       if(!pick||!opts.includes(pick)){fail('备选牌不同');break;}
       opts.splice(opts.indexOf(pick),1);chosen.push(pick);
     }
     if(blocked)break;
     if(chosen.length<v.pending.min||chosen.length>v.pending.max){fail('选牌数不同');break;}
     cmd={type:'choose',uids:chosen.map(r=>r.uid)};label=chosen.map(r=>r.name||r.label).join('、')||'跳过';
   }else if(v.pending){fail('需要选牌');break;}
   else if(end){cmd={type:'end'};label='收笔';}
   else{
     const [id,index]=action.split('#'),card=v.hand.filter(x=>x.id===id)[+index||0];
     if(!card?.playable){fail(card?.reason||'手中没有这张牌');break;}
     cmd={type:'play',uid:card.uid,target:0};label=card.name;
   }
   s=E.step(s,cmd);
   if(!end)drawn+=s.events.filter(e=>e.type==='draw').length;
   const replies=s.events.filter(e=>e.type==='response').map(e=>e.knot+'·'+e.name);
   const flashes=s.events.filter(e=>e.type==='white'||e.type==='breath');
   white+=flashes.reduce((a,e)=>a+e.hit+e.block,0);
   const extra=s.events.filter(e=>e.type==='mirror').length;
   rows.push({label,turn:v.turn+(presets[c.id].offset||0),end,choice,replies,extra,flashes,records:s.events.filter(e=>e.type==='record'),line:queue(s).map(x=>x.k),damage:s.total.damage-v.total.damage,guard:s.block-v.block});
   done++;
 }
 return {s,v:E.view(s),drawn,blocked,rows,white};
}
globalThis.Weave={modes,change,roles,presets,config,variant,start,queue,next,replay};
})();