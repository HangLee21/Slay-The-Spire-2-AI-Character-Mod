'use strict';
const assert=require('node:assert/strict');
require('./engine.js');
require('./picks.js');
const E=globalThis.LiuEngine,P=globalThis.LiuPicks;
const db={decks:require('../data/decks.json'),cards:require('../data/cards.json'),hands:require('./hands.json')};
const h=db.hands;
assert.deepEqual(P.args(db,{pack:'constructor',goal:'unknown',reward:'<x>',seed:'Infinity'}),{pack:'D2',goal:'mixed',reward:'C07',seed:101});
// 固定文章中的全部目标。每行依次为单体、三靶、纯防、攻守兼顾、禁抽攻守兼顾。
assert.deepEqual(h.fields,['burst','swarm','guard','mixed','blind']);
const fixed={
 D2:{skip:[25,84,11,17,14],C07:[36,85,5,27,25],C16:[15,85,23,48,43],U02:[51,96,5,10,9],
     U03:[56,82,5,19,18],U14:[22,85,68,82,68],U23:[26,93,5,10,9]},
 D4:{skip:[55,14,81,60,44],C07:[56,40,75,73,55],C16:[46,9,82,59,38],U02:[71,96,67,72,55],
     U03:[89,19,67,76,60],U14:[54,9,93,77,52],U23:[55,7,83,61,24]}
};
let total=0,ok=0,plays=0,selections=0,targets=0;
const lengthCounts=[0,0,0,0,0];
for(const pack of ['D2','D4']){
 assert.equal(h.lines[pack].length,h.count);
 assert.deepEqual(h.candidates,Object.keys(fixed[pack]));
 for(const field of h.fields){
   const t=P.tally(db,{pack,goal:field,seed:101});
   for(const r of t){
     assert.equal(r.total,t[0].total+r.gain-r.loss);
     assert.equal(r.total,fixed[pack][r.id][h.fields.indexOf(field)],pack+' '+r.id+' '+field);
   }
 }
 for(let seed=h.first;seed<h.first+h.count;++seed){
   const pure=E.view(E.create(db.cards,{deck:db.decks.find(d=>d.id===pack),seed}));
   for(const reward of h.candidates)for(const goal of h.fields){
      const p={pack,seed,reward,goal},cfg=P.make(db,p),s=P.line(db,p);
      let state=E.create(db.cards,cfg),v=E.view(state);
      ++total;
      assert.equal(v.energy,3);assert.equal(v.turn,1);assert.equal(v.hand.length,5);
      assert.equal(v.potions.length,0);assert.equal(v.maxPlays,4);assert.equal(v.noDraw,goal==='blind');
      assert.deepEqual(v.relics,pure.relics);
      assert.equal(v.enemies.length,goal==='swarm'?3:1);
      assert.deepEqual(v.hand.slice(0,4).map(c=>c.id),pure.hand.slice(0,4).map(c=>c.id));
      assert.equal(v.hand[4].id,reward==='skip'?pure.hand[4].id:reward);
      if(reward!=='skip')assert.equal(v.draw[0].id,pure.hand[4].id);
      assert.equal(P.check(v,p).ok,false);
      const description=P.recipe(db,s);
      assert.equal(s.length>0,description.length>0);
      const route=P.proof(s);
      assert.ok(route.length<=h.max);
      ++lengthCounts[route.length];
      if(goal==='swarm'&&reward==='U02')assert.equal(route.length,1,'绕梁在手时一张牌就能清场');
      if(!s)continue;
      const tag=pack+' #'+seed+' '+reward+' '+goal+' '+s;
      for(const act of route){
         assert.equal(P.check(v,p).ok,false,tag+' 已经达标，题解还有多余出牌');
         const c=v.hand.find(c=>c.id===act.id&&c.playable);
         assert.ok(c,tag+' '+act.id);
         const live=v.enemies.filter(e=>e.hp>0);
         state=E.step(state,{type:'play',uid:c.uid,...(c.target==='enemy'&&live.length===1?{target:live[0].id}:{})});
         ++plays;
         v=E.view(state);
         if(v.pending?.kind==='target'){
            state=E.step(state,{type:'choose',uids:[live[0].id]});++targets;
            v=E.view(state);
         }
         if(v.pending){
            assert.notEqual(act.choose,null,tag);
            const options=[...v.pending.options];
            const uids=act.choose.map(id=>{
              const at=options.findIndex(c=>c.id===id);assert.ok(at>=0,tag+' choice '+id);
              return options.splice(at,1)[0].uid
            });
            state=E.step(state,{type:'choose',uids});++selections;
            v=E.view(state)
         }else assert.equal(act.choose,null,tag+' no prompt');
         assert.equal(v.pending,null,tag)
      }
      assert.equal(P.check(v,p).ok,true,tag+' '+JSON.stringify(P.check(v,p)));
      assert.equal(v.stats.plays,route.length);++ok;
   }
 }
}
assert.equal(total,6720);assert.equal(ok,3336);
assert.deepEqual(lengthCounts,[3384,565,578,1246,947]);
console.log('同手换牌 · '+total+' 组配置 · '+ok+' 条可行牌序全部实打复验 · '+plays+' 次出牌 · '+selections+' 次选牌 · '+targets+' 次选敌');
