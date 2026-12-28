'use strict';
(function () {
 const {create,view,step,dragonForecast}=globalThis.LiuEngine;
 const modes={old:'云回原版',tie:'接结试案',free:'取消限制'};
 const presets={
   first:{name:'无结起手',knot:null,deck:'B03 B04 B01 B02 B01 B02 B01 B02 B01 B02',route:'B03 B04 B01',tip:'没有旧结也能系起第一结。先出佯攻，再打翼下藏锋，最后接打击。'},
   reply:{name:'爪结开局',knot:'爪',deck:'B03 B04 B01 B02 B01 B02 B01 B02 B01 B02',route:'B03 B04 B01',tip:'试试交替攻防，再改成连续攻击。多打一次续写，还是多抽一张？'},
   mix:{name:'接给别的牌',knot:'翼',deck:'B03 C16 B04 C01 C03 U17 B02 B01 B01 B02',route:'B03 C16 B04 C01',tip:'佯攻转意，贴地续写。翼下藏锋再交给追问，看看原有普通牌能多做什么。'},
   rush:{name:'白龙与长夜',knot:'爪',deck:'B03 B04 B01 B02 B01 B02 B01 B02 B01 B02',route:'B03 B04 B01',dragon:true,night:true,tip:'两张能力已生效。看白龙会追击几次，再结束回合看长夜加了多少力量。'},
   copies:{name:'重复牌压力测试',knot:'翼',deck:'B03 B03 B03 B01 B04 B02 B01 B04 B02 B01',route:'B03 B03 B03 B01',twins:true,dragon:true,tip:'故意摆上三张佯攻和双生龙结。看多余的转意能否形成抽牌、回费和白龙循环。'}
 };
 function config(id) {
   const p=presets[id];
   return {id,knot:p.knot,dragon:!!p.dragon,night:!!p.night,twins:!!p.twins,upgrade:false,upPower:false};
 }
 function start(cards,c,mode){
   const deck=presets[c.id].deck.split(' ').map(id=>id+(c.upgrade&&['B03','B04'].includes(id)?'+':''));
   const powers=[c.dragon&&'R26',c.night&&'R20'].filter(Boolean).map(id=>id+(c.upPower?'+':''));
   const state=create(cards,{trial:mode,deck,knot:c.knot,enemyHp:250,seed:8,shuffle:false,relics:[c.twins?'L02':'L01'],powers,potions:[]});
   for (const d of Object.values(state.defs)) if(mode!=='old' && ['B03','B04'].includes(d.id)){
     const act=d.id==='B03'?'造成'+(d.plus?9:6)+'点伤害':'获得'+(d.plus?8:5)+'点格挡';
     d.text=act+'。接结，系'+d.end+'结。';
   }
   return state;
 }
 function replay(cards,c,mode,actions) {
   let s=start(cards,c,mode), rows=[],drawn=0;
   for (const action of actions){
     const v=view(s),end=action==='end',card=v.hand.find(card=>card.id===action);
     if (v.status!=='playing'||(!end&&!card?.playable)){
       return {s,v,rows,drawn,blocked:'第 '+(rows.length+1)+' 步 '+(v.status!=='playing'?'战斗结束':card?'能量不足':'没有这张牌')};
     }
     s=step(s,end?{type:'end'}:{type:'play',uid:card.uid,target:0});
     const draw=end?0:s.events.filter(e=>e.type==='draw').length;
     const answer=end?null:s.events.find(e=>e.type==='response')?.name;
     drawn+=draw;
     rows.push({label:end?'收笔':card.name,turn:v.turn,answer,knot:s.knot,draw,damage:s.total.damage-v.total.damage,guard:s.block-v.block,end});
   }
   return {s,v:view(s),rows,drawn,blocked:null};
 }
 globalThis.Reknot={modes,presets,config,start,replay,dragonForecast};
})();
