'use strict';
(()=>{
const E=globalThis.LiuEngine;
const modes={breath:'吞霜',clean:'吐息＋清状态',dry:'只吐息',turn:'上版成长'};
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
 R26:['形态',...[0,1].map(i=>'下回合起，回合末消耗手中状态。解过旧结时按余牌吐息（至多3张）。爪群伤'+[10,12][i]+'，翼群伤'+[6,8][i]+'并获'+[4,5][i]+'挡。状态牌兼得两种效果。')]
};
const roles={C01:'只解',C16:'只解',C03:'只解',C06:'只解'};
const examples={
 full:['完整演示 · 13 回合',null,'R26 U16+ C01 C19+ B02 C19 C01 B03 C16 B04 U04+ C16 C01+ U16 C19 U17 R04 C16 U04 B04 C19+ C01 U16+ B01 U35','R26 U16 end C01 B04 U04 end C01 U17 R04 end C19 C01 U16 end U35 C01 U16 end U17 U16 R04 end B04 C19#1 U16 end U04 C16 C19 end U04 C01 U16 end B01 B04 U16 end U16 U16 R04 end C01 B03 end C19 B04 end','按「下一回合」逐步看白龙出手。25 张牌，6 张已升级。首回合实付 3 费变身。示范每回合最多出 3 张。',{seed:0}],
 dirty:['凋萎在手 · 第六张牌','翼','C19 C01 WITHER WITHER B02 B03 B04 C16 C10 U17 C01 U16 B01 C09 B02','C19 C01 end','打完伏山、追问，刚好触发第六张牌。三张凋萎共 18 伤。看白龙能否在结算前吞掉它们。',{dragon:true,level:1,sand:4,bossStrength:4,bossHp:368,age:4,offset:3}],
 first:['从头打 · 实付三费',null,'R26 U16 C01 C19 B02 C19 C01 B03 C16 B04 U04 C16 C01 U16 C19 U17 C01 C16 U04 B04 C19 C01 U16 C01 U35','R26 U16 end C19 C01 end U04 C01 end','60 血、4 费，实付 3 费开形态。越冬收笔留翼，下一轮伏山接翼，追问收笔留爪。三回合后沙漏开始增伤。'],
 two:['少打一张，还是多打一张','爪','C01 U16 C16 B01 B02 C19 B03 B04 C01 U17 B04 B01 B02 C16 C01','C01 U16','现在看预计吐息。再打 0 费贴地，能换到格挡，但会少一次吐息。撤销后收笔比较。',{dragon:true}],
 empty:['满手凋萎 · 能不能救','爪','WITHER WITHER WITHER WITHER WITHER C01 B03 C16 C19 B04 C01 B02 B01 B02 B04','end','极端构造。五张全是凋萎，没法解结，白龙可以吞掉状态，但这一回合没有吐息也没有护身。',{dragon:true,bossStrength:9,level:2,offset:6,age:7,bossHp:212}],
 scale:['龙鳞消耗 · 白龙过隙','爪','C01 C18 WITHER B04 C16 U16 B01 B02 U34 C19 C04 B02 B01 B02 B04','C01 C18 T01 end','已开白龙过隙。主动打落鳞会走沙漏计数，形态吞凋萎只触发消耗。试试不打落鳞直接结束。',{dragon:true,extra:['R25'],sand:3}],
 check:['没有凋萎 · 普通战斗','爪','C01 U16 C16 B01 B02 C19 B03 B04 C01 U17 B04 B01 B02 C16 C01','C01 U16 end','普通单木偶，没有凋萎和计数器。测试这张形态离开沙漏之后的常规收益。',{dragon:true,glass:false}]
};
const presets=Object.fromEntries(Object.entries(examples).map(([key,[name,knot,deck,route,tip,extras]])=>[key,{name,knot,deck,route,tip,...extras}]));
function config(id){
 const p=presets[id];return {id,knot:p.knot,deck:p.deck,dragon:!!p.dragon,night:!!p.night,twins:!!p.twins,upgrade:false,upPower:false};
}
function variant(cards,mode){
 return cards.map(row=>{
   if(row.id==='R26'&&mode==='turn')return {...row,text:'第 N 回合首次解旧结，爪追击 3N，翼获得 3N 格挡。',plus:'第 N 回合首次解旧结，爪追击 4N，翼获得 4N 格挡。'};
   const draft=change[row.id];
   if(row.id==='R26'&&mode!=='breath'){
     function rule(t){return t.replace('状态牌兼得两种效果。','').replace('消耗手中状态。',mode==='dry'?'。':'消耗手中状态。')}
     return {...row,text:rule(draft[1]),plus:rule(draft[2])}
   }
   return draft?{...row,text:draft[1],plus:draft[2]}:row;
 });
}
function start(cards,c,mode){
 const deck=c.deck.split(' ').map(id=>id+(c.upgrade&&change[id]?'+':''));
 const powers=[c.dragon&&'R26',c.night&&'R20'].filter(Boolean).map(id=>id+(c.upPower?'+':''));
 const p=presets[c.id],s=E.create(variant(cards,mode),{trial:'weave',form:mode,glass:p.glass,deck,knot:c.knot,energy:4,seed:p.seed??8,shuffle:false,relics:[c.twins?'L02':'L01'],powers:powers.concat(p.extra||[]),potions:[],maxHp:78,hp:60,enemyHp:480,level:p.level,sand:p.sand,bossStrength:p.bossStrength,bossHp:p.bossHp});
 for(const uid of s.powers)if(s.cards[uid].dragonStart!=null)s.cards[uid].dragonStart=1-(p.age||1);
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
   rows.push({label,turn:v.turn+(presets[c.id].offset||0),end,choice,replies,extra,flashes,line:queue(s).map(x=>x.k),damage:s.total.damage-v.total.damage,guard:s.block-v.block});
   done++;
 }
 return {s,v:E.view(s),drawn,blocked,rows,white};
}
globalThis.Weave={modes,change,roles,presets,config,variant,start,queue,next,replay};
})();