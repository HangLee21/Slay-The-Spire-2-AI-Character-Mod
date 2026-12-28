'use strict';
const b=require('./core.cjs'),assert=require('node:assert/strict');
eval(b.adapt());require('./model.js');
const W=Weave,E=LiuEngine,mode='memory',cards=W.variant(b.cards,mode);
const go=(k,steps=null,over={})=>W.replay(b.cards,{...W.config(k),...over},mode,steps??W.presets[k].route.split(' '));
for(const k of Object.keys(W.presets)){
 const r=go(k);assert(!r.blocked,k);assert.equal(r.s.devoured,0);
}
let full=go('full');
assert.deepEqual([full.v.status,full.v.turn,full.v.hp,full.v.total.plays,full.s.injected,full.s.added],['won',13,20,33,5,8]);
assert.equal(full.rows.at(-1).end,true);assert(full.rows.at(-2).end);
assert.equal(E.noteForm(full.s).hit,43);assert.equal(E.noteForm(full.s).guard,22);
for(const k of ['write','ordinary']){
 const r=go(k);
 assert.deepEqual([r.v.hp,r.v.total.plays,r.s.breathed,E.noteForm(r.s).hit,E.noteForm(r.s).guard],[58,2,62,31,22]);
}
assert.equal(E.noteForm(go('multihit').s).hit,39);
assert.equal(go('dirty').s.scorched,0);
assert.equal(go('dirty').s.injected,1);
assert.equal(go('dirty').v.hp,48);
assert.equal(go('dirty').s.exhaust.length,0);
assert.equal(go('dirty',null,{plain:true}).s.injected,0);
assert.equal(go('natural',['R26','U16','end']).s.breathed,0);
assert.equal(E.noteForm(go('natural',['R26','U16','end']).s).guard,0);
assert.equal(go('natural',['end']).v.exhaust[0].id,'R26');
assert.equal(go('natural',['end'],{upgrade:true}).v.exhaust.length,0);
let tr=go('natural',['end','end','end']);
assert.equal(tr.s.level,1);assert.equal(tr.s.added,2);assert.equal(tr.v.enemies[0].strength,4);
const room=opts=>E.create(cards,{trial:'weave',form:mode,deck:['C02','C01','B03','B04','B02'],powers:['R26'],shuffle:false,...opts});
const cast=(s,i=0)=>E.step(s,{type:'play',uid:s.hand[i],target:0});
let s=cast(room({glass:false,enemies:3}));assert.equal(E.noteForm(s).hit,6);
s=E.step(s,{type:'end'});assert.deepEqual(s.enemies.map(e=>e.hp),[24,24,24]);
let a=cast(room({deck:['R14','B01','B01','B01','B01','U04','C19']}));
a=E.step(a,{type:'choose',uids:a.pending.ids});
assert.deepEqual([E.noteForm(a).hit,E.noteForm(a).guard],[0,0]);
let t=room({deck:['U04','C19','B01','B02','B02','WITHER','WITHER','WITHER','WITHER','WITHER'],energy:4});
t=cast(t,1);t=cast(t);assert.equal(t.sand,2);assert.equal(t.total.plays,2);
for(const input of ['bench-100','bench-natural-100','bench-plain-natural-100']){
 const results=require('./'+input+'.json').results;
 for(const batch of results){
  assert.equal(batch.out.length,100);
  for(const r of batch.out){
   assert.equal(r.food,0);assert.equal(r.hand,input.includes('plain')?0:Math.floor(r.plays/6));
   let n=0;for(const v of r.steps){if(v==='end')n=0;else assert(++n<=3)}
  }
 }
 console.log(input,results.map(b=>b.row.won));
}
console.log('PASS');