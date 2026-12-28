'use strict';
const assert=require('node:assert/strict');
const B=require('./build.cjs');
assert.equal(B.hash(B.original),'36face467f275723dc8dd047dc361f94f023563b05f48cde3afb1649a5f1315e','请核对云回训练引擎基线');
eval(B.original);
const ref=globalThis.LiuEngine;
eval(B.adapt());
require('./trial.js');
const T=globalThis.Reknot;
const play=(id,mode='tie',route=T.presets[id].route,c={})=>T.replay(B.demoCards,{...T.config(id),...c},mode,route?route.split(' '):[]);
const metrics=({v,drawn})=>[v.total.damage,v.block,v.opened,v.continues,v.pivots,drawn,v.energy,v.strength];
const examples={
 first:[[14,7,0,0,0,0,0,0],[16,9,2,2,0,0,0,0],[16,9,2,2,0,0,0,0]],
 reply:[[18,7,1,1,0,0,0,0],[20,9,3,3,0,0,0,0],[20,9,3,3,0,0,0,0]],
 mix:[[15,11,1,0,1,1,0,0],[22,16,3,2,1,1,0,0],[22,16,3,2,1,1,0,0]],
 rush:[[21,7,1,1,0,0,0,0],[23,9,3,3,0,0,0,0],[38,9,3,3,0,0,0,0]],
 copies:[[30,2,1,0,1,1,0,0],[24,2,2,0,2,2,1,0],[24,20,4,0,4,4,3,0]]
};
for(const [id,answers] of Object.entries(examples)) {
 Object.keys(T.modes).forEach((mode,i)=>assert.deepEqual(metrics(play(id,mode)),answers[i],id+' '+mode));
}
assert.deepEqual(metrics(play('first','tie',undefined,{upgrade:true})),[19,12,2,2,0,0,0,0]);
assert.equal(play('first','tie','B03').v.knot,'翼');
assert.equal(play('first','tie','B03 end').v.knot,'翼');
assert.equal(play('first','tie','B04 end').v.knot,'爪');
assert.equal(play('first','tie','B03 B01 end').v.knot,'爪');
assert.equal(play('rush','tie','B03 B01 end').v.strength,2);
assert.equal(play('rush','tie','B03 B01 end',{upPower:true}).v.strength,3);
assert.equal(play('rush','tie','B03 B01 end').s.flags.tieB03,undefined);
assert.equal(play('rush','tie','B03 B04 B01 end B02').s.dragonCount,2);
assert.equal(play('copies','tie','B03 B03').v.knot,null);
assert.equal(play('copies','free','B03 B03').v.knot,'翼');
assert.ok(play('first','tie','B03 B04 B01 B01').blocked);
let count=0;
for(const [id,p] of Object.entries(T.presets)) for (const knot of [null,'爪','翼']) {
 const c=T.config(id);
 const opt={deck:p.deck.split(' '),enemyHp:250,seed:8,shuffle:false,relics:[c.twins?'L02':'L01'],powers:[c.dragon&&'R26',c.night&&'R20'].filter(Boolean),potions:[],knot};
 function check(s,route) {
   const view=ref.view(s);
   const old=play(id,'old',route.join(' '),{knot});
   assert.deepEqual(old.v,view,id+' '+route.join(' '));
   ++count;
   if(route.length===3)return;
   const used=new Set();
   for(const card of view.hand)if(card.playable&&!used.has(card.id)){
     used.add(card.id);
     check(ref.step(s,{type:'play',uid:card.uid,target:0}),route.concat(card.id));
   }
   if(view.canEnd) check(ref.step(s,{type:'end'}),route.concat('end'));
 }
 check(ref.create(B.demoCards,opt),[]);
}
console.log('PASS 15 demo outcomes, upgrades, turn boundaries, repeated copies and '+count+' views compared against original');

