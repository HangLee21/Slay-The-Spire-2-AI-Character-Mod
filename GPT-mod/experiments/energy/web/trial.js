globalThis.BreathRoom=(()=>{
'use strict';
const cases={
 bridge:{name:'两种回能一起用',sub:'这回合敌人打 8。鳞雨给两片落鳞。把其中一片换成 2 费，多打两段倾盆，还能挡住吗？',k:'翼',energy:3,damage:8,deck:'B02 C17 C18 U26 R03 B01 C19 B04 C16 U17',
  a:'B02 C17 C18 U26 ?T01 T01 R03',b:'B02 C17 C18 T01 T01 R03',la:'一片换费，一片防守',lb:'两片都打出'},
 near:{name:'差 1 点格挡',sub:'贴地刚好够 4 挡，落鳞只有 3 挡。勾选升级再试，看看一片落鳞够不够换 1 费。',k:null,energy:3,damage:4,deck:'T01 C17 C16 B01 R03 B01 B04 C18 U26',
  a:'T01',b:'C16 C17',la:'只打落鳞',lb:'贴地后换气'},
 material:{name:'烧伤口还是落鳞',sub:'留爪开局。消耗伤口只回 1 费，落鳞仍可打出挡 3。消耗落鳞能回 2 费，伤口却会跟着你走。',k:'爪',energy:1,damage:8,deck:'U26 WOUND T01 B02 R03 B04 B01 U17 C17',
  a:'U26 ?WOUND T01 B02 R03',b:'U26 ?T01 B02 R03',la:'清掉伤口',lb:'多打一段'},
 keep:{name:'把换鳞留到下回合',sub:'这一手没有落鳞。下一轮会抽到鳞雨。看升级前后的换鳞能不能等到它。',k:null,plus:true,energy:3,damage:5,deck:'U26 B02 B01 C17 C16 C18 R03 B02 C19 C17 B01',
  a:'B02 |',b:'B02 | C18',la:'防御后结束回合',lb:'下一轮打鳞雨'},
 lock:{name:'换气洗回手中',sub:'从 1 费和爪结开始。打出防御触发转意。霜镜能把换气洗回来，本回合这张牌会变灰。',k:'爪',energy:1,damage:8,deck:'B02 C17 U17 U17',
  a:'B02 C17 U17',b:'B02 C17 U17 | B02 C17',la:'看本轮抽回',lb:'下一轮再用'},
 letter:{name:'回信能无限回能吗',sub:'回信把打击放在牌堆顶，生成一片落鳞。打出换鳞之后再打回信，检查洗回来的换鳞。',k:null,energy:1,damage:0,deck:'U26 B01 R16 R16',
  a:'R16 ?B01 U26 ?T01 R16 ?B01',b:'R16 ?B01 U26 ?T01 R16 ?B01 |',la:'试一次循环',lb:'再看下一轮'},
 distinct:{name:'两张同名换气',sub:'已有 8 格挡，两张换气互相独立。起手 1 费，观察倾盆能打几段。',k:null,energy:1,block:8,damage:6,deck:'C17 C17 R03 B02 B01 C16 B04 C19',
  a:'C17 C17 R03',b:'C17 B02 R03',la:'打出两张换气',lb:'保留格挡'},
 start:{name:'这轮能不能变身',sub:'开局只有 3 费。先防御、拆挡、造鳞，再用一片落鳞换回能量，看看能不能安全开白龙。',k:'翼',energy:3,damage:8,deck:'B02 C17 C18 U26 R26 B04 C19 C17 U26 T01 R03 B01 C16',
  a:'B02 C17 C18 U26 ?T01 R26 T01',b:'R26',la:'先挡再变身',lb:'直接开形态'},
 dragon:{name:'双结吐息与回能',sub:'白龙已经在场。先用翼下藏锋、伏山点亮两种结，之后用换气和换鳞把能量补回来。切换白龙规则可和游戏候选对照。',k:'翼',energy:3,damage:21,active:true,breath:true,deck:'B04 C19 C17 U26 T01 R03 B01 B02 C18 C16',
  a:'B04 C19 C17 U26 ?T01',b:'U26 ?T01 B04 C19 C17',la:'先用有费用的牌',lb:'先用零费牌'},
 compare:{name:'18 张牌新旧对局',sub:'同一副 18 张牌，两边起手相同。点版本切换，另一边的手牌和进度会保留。两边都能撤回，也能换一组牌序重新试。',k:null,energy:3,free:true,damage:8,deck:'B01 B01 B01 B01 B02 B02 B02 B02 B03 B04 C16 C17 C18 C19 U17 U26 R03 R26'}
};
const keys=Object.keys(cases);
const idmap=Object.fromEntries(ENERGY_CARDS.map(x=>[x.id,x]));
const breathText='主动打出攻击或技能时，解结再系结。爪、翼每回合首次解开时发放奖励。收笔时，点亮银结每花 1 费，对所有敌人造成 6 点伤害。';
const dragonDef=ENERGY_CARDS.map(x=>x.id==='R26'?{...x,text:'虚无。'+breathText,plus:breathText,keywords:['虚无']}:x);
const legacy=t=>t.map(c=>EARLY_CHANGES.find(x=>x.id===c.id)||c);
const prior=legacy(ENERGY_CARDS),priorDragon=legacy(dragonDef);
function config(id){const c=cases[id];return {id,plus:!!c.plus,breath:!!c.breath,twin:false}}
function deal(opts) {
 const c=cases[opts.id],old=c.free&&opts.old;
 const e=old?(opts.breath?EARLY_RULES.LabEngine:EARLY_RULES.LiuEngine):(opts.breath?LabEngine:LiuEngine);
 const cards=old?(opts.breath?priorDragon:prior):(opts.breath?dragonDef:ENERGY_CARDS);
 const danger=c.free?[8,10,12,8,14,12,16,18]:[c.damage,10,12,12,14];
 const deck=c.deck.split(' ').map(id=>opts.plus&&['C17','U26'].includes(id)?id+'+':id);
 const s=e.create(cards,{variant:'silk',deck,knot:c.k,energy:c.energy,block:c.block||0,shuffle:!!c.free,seed:c.free?(opts.seed??42):61,relics:[opts.twin?'L02':'L01'],powers:c.active?['R26']:[],maxHp:72,hp:72,potions:[],enemies:[{hp:c.free?150:320,intents:danger.map(damage=>({damage}))}]});
 if(opts.breath){s.inkTest='breath';s.byCost=true;s.breathDamage=6}
 return {e,s,opts};
}
function move(room,cmd){
 const {s,e}=room;
 return {...room,s:e.step(s,cmd)};
}
function command(room,key) {
 if(key==='|')return {type:'end'};
 const v=room.e.view(room.s);
 if(key[0]==='?'){
   const match=v.pending?.options.find(c=>c.id===key.slice(1));
   if(!match)throw Error('找不到示例材料 '+key);
   return {type:'choose',uids:[match.uid]};
 }
 const c=v.hand.find(c=>c.id===key&&c.playable);
 if(!c)throw Error('这一步无法打出'+(idmap[key]?.name||key)+'。');
 return {type:'play',uid:c.uid,target:c.target==='enemy'?0:null};
}
function seq(options,which){
 const sc=cases[options.id];
 let walk=sc[which];
 if(options.id==='near'&&options.plus&&which==='a')walk+=' C17';
 return walk.split(' ');
}
function example(options,which){
 let room=deal(options);const history=[room];
 for(const token of seq(options,which)){room=move(room,command(room,token));history.push(room)}
 return history;
}
function tally(room) {
 const s=room.s,v=room.e.view(s);
 const blasts=s.flags.breaths||[];
 let next=0;
 if(v.canEnd)next=room.e.step(s,{type:'end'}).total.damage-v.total.damage;
 return {v,blasts,next,lit:['爪','翼'].filter(x=>s.flags['white'+x])};
}
return {cases,keys,config,deal,move,command,example,tally,idmap,seq};
})();
