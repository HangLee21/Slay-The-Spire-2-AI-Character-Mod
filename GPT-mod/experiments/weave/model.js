'use strict';
(()=>{
const E=globalThis.LiuEngine;
const modes={weave:'双结 · 新白龙',old:'云回原版',greedy:'双结 · 旧白龙'};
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
 R26:['形态',...[3,4].map(n=>'变身后第 N 个回合首次解开旧结时，爪对所有敌人造成'+n+'×N点伤害，翼获得'+n+'×N点格挡。未收笔留爪。')]
};
const roles={C01:'只解',C16:'只解',C03:'只解',C06:'只解'};
const examples={
 hold:['先挂虚弱，再追问','爪','C10 C01 C16 B03 B04 B01 B02 C03 C06 B02','C10 C01 C16','先用霜牙挂虚弱。旧爪还在，追问和贴地可以各吃一次续写。把起手切到翼，再看牌序要怎么排。'],
 start:['只有初始牌',null,'B03 B04 B01 B02 B01 B02 B01 B02 B01 B02','B03 B04 B01','佯攻系翼，翼下藏锋接住再系爪。试着把打击提到第二张，换一次转意。'],
 pair:['回雪 · 一攻一守',null,'U13 C16 C01 C03 B02 B01 B02 U17 C02 B03','U13 C16 C01','回雪系翼、爪。先贴地再追问，两次续写。反过来出牌，能用同一对结抽两张。'],
 cut:['断线 · 一次解两个',null,'U13 U05 B02 C03 U17 C02 B03 C16 C01 B04','U13 U05 @B02','丢弃防御让断线多解一个结。第一枚翼转意抽牌，第二枚爪续写追击。再试试跳过弃牌，留爪给追问。'],
 mirror:['霜镜 · 一结两响','翼','U17 C01 C16 R03 C10 B04 B01 B02 B03 C06','U17','翼结给两次 4 挡。换成爪结就额外抽两张牌。霜镜只解一个结，白龙和遗物各触发一次。'],
 half:['半句话 · 约好下一抽','翼','C13 C01 C16 C06 B03 B04 U17 C03 B01 B02','C13 @C01 C16 C06 C01','把追问置顶，保住翼结再系爪。贴地续翼，叩门打击续爪并抽回追问。'],
 tide:['退潮 · 把追问捞回来','翼','U21 C06 C16 C03 B01 B02 B04 B01 U17 C02','U21 @C01 C16 C06 C01','弃牌堆里有追问。退潮把它放回牌顶。先贴地再叩门打击，恰好把它拿回来。',{discard:['C01']}],
 ancient:['一翼遮天 · 留到明天',null,'A01 B02 B02 B01 B01 B01 B02 C01 C16 B03 B04 C06 B02','A01 end C01 C16','先用一翼遮天，再直接结束回合。两枚新结都带过去。下回合追问接贴地，白龙只响应第一枚。',{dragon:true}],
 decide:['收笔 · 明天要攻还是守',null,'B01 B02 C10 C01 C16 B03 B04 B01 B02 C01 C16 U17 C03 B01 B02','B02 B01 end B03','打出防御、打击，结束回合，再打佯攻。重开后把前两张对调，第二回合仍打佯攻。注意旧结、龙息和抽牌的变化。',{dragon:true}],
 force:['白龙 · 一手三解','爪','B03 B04 B01 B02 B01 B02 B01 B02 B01 B02','B03 B04 B01','切换起手爪与翼。无论这次续写还是转意，白龙只看上回合留下什么。对照旧白龙，看同回合连解带来的差距。',{dragon:true,night:true}],
 late:['白龙 · 连打三回合','爪','C10 C01 C16 B01 B02 U13 C16 C01 B02 B04 B02 B04 C01 C16 B03 B01 C01 C16 B03 B04 C02 U17 B01 B02 C10','C10 C01 C16 end U13 C16 C01 end B03 B04 C01','25 张的牌组，白龙已生效。你可以连续出牌，也可以每回合只解一次旧结，比较第 3 回合龙息的大小。',{dragon:true}],
 open:['白龙 · 从手牌变身',null,'R26 B01 B02 C16 B04 B03 B04 B01 U17 B02 U13 C16 C01 B02 B04','R26 end B03 B04 B01','先花 3 费开启白龙形态。空过时它会替你留爪。等到下个回合，第一枚旧结才有龙息。'],
 repeat:['双生龙结 · 重复佯攻','翼','B03 B03 B03 B01 B04 B02 B01 B04 B02 B01','B03 B03 B03 B01','双生龙结转意会回费。第二张佯攻仍可解结，但同名牌这回合不会再次系翼。',{twins:true,dragon:true}]
};
const presets=Object.fromEntries(Object.entries(examples).map(([key,[name,knot,deck,route,tip,extras]])=>[key,{name,knot,deck,route,tip,...extras}]));
function config(id){
 const p=presets[id];return {id,knot:p.knot,deck:p.deck,dragon:!!p.dragon,night:!!p.night,twins:!!p.twins,upgrade:false,upPower:false};
}
function variant(cards,mode){
 return cards.map(row=>{
   const draft=mode!=='old'&&!(row.id==='R26'&&mode==='greedy')&&change[row.id];
   return draft?{...row,text:draft[1],plus:draft[2]}:row;
 });
}
function start(cards,c,mode){
 const deck=c.deck.split(' ').map(id=>id+(c.upgrade&&change[id]?'+':''));
 const powers=[c.dragon&&'R26',c.night&&'R20'].filter(Boolean).map(id=>id+(c.upPower?'+':''));
 return E.create(variant(cards,mode),{trial:mode,deck,knot:c.knot,enemyHp:600,seed:8,shuffle:false,relics:[c.twins?'L02':'L01'],powers,potions:[],discard:presets[c.id].discard||[]});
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
   const flashes=s.events.filter(e=>e.type==='white');
   white+=flashes.reduce((a,e)=>a+e.hit+e.block,0);
   const extra=s.events.filter(e=>e.type==='mirror').length;
   rows.push({label,turn:v.turn,end,choice,replies,extra,flashes,line:queue(s).map(x=>x.k),damage:s.total.damage-v.total.damage,guard:s.block-v.block});
   done++;
 }
 return {s,v:E.view(s),drawn,blocked,rows,white};
}
globalThis.Weave={modes,change,roles,presets,config,variant,start,queue,next,replay};
})();