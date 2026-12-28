'use strict';
// Use the independent engines in exactly the same way as the offline page.
const {D}=require('./source.cjs');
const assert=require('node:assert/strict');
const mk=(seed,old,opts={})=>D.deal({...D.config('compare'),seed,old,...opts});
const view=r=>r.e.view(r.s),play=(r,x)=>D.move(r,D.command(r,x));
const printPile=p=>p.map(c=>[c.id,!!c.plus]);
const new1=mk(42,false),old1=mk(42,true);
const newer=play(new1,'U26'),prior=play(old1,'U26');
assert.deepEqual(view(new1).hand.map(x=>x.id),['C17','U26','B02','B01','R03']);
assert.equal(view(newer).energy,3);
assert.equal(view(prior).energy,2);
assert.equal(view(newer).pending.options.length,4);
assert.equal(view(prior).pending.options.length,6);
const c1=play(newer,'?B01'),c2=play(prior,'?B01');
assert.deepEqual(view(c1).exhaust.map(x=>x.id),['B01']);
assert.deepEqual(view(c2).exhaust.map(x=>x.id),[]);
assert.ok(view(c2).discard.some(c=>c.id==='B01'));
assert.equal(view(c1).energy,4);assert.equal(view(c2).energy,2);
assert.deepEqual(view(c2).hand.filter(x=>x.id==='T01').length,1);
assert.ok(!view(new1).hand.find(x=>x.id==='C17').playable);
const endOld=play(play(old1,'C17'),'|'),endNew=play(play(play(new1,'B02'),'C17'),'|');
assert.equal(view(endOld).energy,4);assert.equal(view(endNew).energy,3);
assert.deepEqual(view(endOld).exhaust.map(x=>x.id),['C17']);
assert.equal(view(endNew).exhaust.length,0);
let matches=0,steps=0,choices=0,longest=0;
const turns=new Set(),results=new Set();
for(const twin of [true,false])for(const breath of [true,false])for(const plus of [true,false])
 for(const seed of [42,43,44,45,46,47,48,49,50,51,52,53,999,1,2,3]){
   const a=mk(seed,false,{twin,plus,breath}),b=mk(seed,true,{twin,plus,breath});
   for(const what of ['hand','draw']){
     assert.deepEqual(printPile(view(a)[what]),printPile(view(b)[what]));
     assert.ok(view(a)[what].filter(x=>['U26','C17'].includes(x.id)).every(x=>x.plus===plus))
   }
   const original=JSON.stringify([a.s,b.s]);
   for(let r of [a,b]){
     let n=0;
     while(r.s.status==='playing'){
       const v=view(r);
       assert.ok(v.energy>=0&&v.block>=0&&v.hand.length<=10);
       turns.add(v.turn);
       const candidates=v.hand.filter(x=>x.playable);
       let cmd;
       if(v.pending){
         const chosen=v.pending.options.find(c=>c.id==='T01')||v.pending.options[0];
         cmd={type:'choose',uids:chosen?[chosen.uid]:[]};choices++;
       }else if(candidates.length){
         const c=candidates[(n+seed)%candidates.length];
         cmd={type:'play',uid:c.uid,target:c.target==='enemy'?0:null}
       }else cmd={type:'end'};
       r=D.move(r,cmd);
       if(++n>400)throw Error('Turn limit seed '+seed);
     }
     results.add(view(r).status);longest=Math.max(longest,n);steps+=n;matches++;
   }
   assert.equal(JSON.stringify([a.s,b.s]),original);
 }
// Skipping turns is a deterministic defeat on both sides. Keep this separate
// from the paired runs, whose weapon timing is free to win every time.
const skipped=[];
for (const old of [false,true]) {
 let r=mk(42,old),n=0;
 const startJSON=JSON.stringify(r.s),first=r;
 while (view(r).status==='playing'&&n<16) {r=play(r,'|');n++}
 const v=view(r);
 assert.equal(v.status,'lost');
 assert.equal(v.hp,0);
 assert.equal(v.canEnd,false);
 assert.equal(n,7);
 assert.equal(JSON.stringify(first.s),startJSON);
 assert.deepEqual(D.tally(r).next,0);
 results.add(v.status);
 skipped.push({old,turn:v.turn,hp:v.hp});
}
assert.equal(matches,256);
assert.ok(choices>0&&turns.size>=5&&results.has('lost')&&results.has('won'));
console.log({matches,steps,choices,longest,turns:turns.size,skipped,results:[...results]});

