'use strict';
const b=require('./core.cjs'),assert=require('node:assert/strict');
eval(b.raw);
const baseline=LiuEngine;
eval(b.adapt());require('./model.js');
const W=Weave,C=b.cards,E=LiuEngine,V=W.variant(C,'weave');
assert.equal(C.length,93);assert.deepEqual(V.map(r=>r.id),C.map(r=>r.id));
assert.deepEqual(V.filter((r,i)=>r.text!==C[i].text).map(r=>r.id).sort(),Object.keys(W.change).sort());
assert.equal(V.filter((r,i)=>r.plus!==C[i].plus).length,10);
function go(k,route,settings={},mode='weave'){
 const c={...W.config(k),...settings},a=(route??W.presets[k].route).split(' ').filter(Boolean);
 const r=W.replay(C,c,mode,a);
 assert(!r.blocked,k+' '+a.join(' ')+' '+r.blocked);assert.equal(r.s.knots[0]?.k||null,mode==='old'?null:r.s.knot);
 assert.equal(r.v.opened,r.v.continues+r.v.pivots);
 return r;
}
function check(k,route,opts,m,expected){
 const {v,s,drawn}=go(k,route,opts,m);
 assert.deepEqual([v.total.damage,v.block,v.continues,v.pivots,drawn,s.knots.map(x=>x.k).join('')],expected,k);
}
let examples=0;
for(const k of Object.keys(W.presets))for(const mode of Object.keys(W.modes))for(const plus of [false,true]){
  const r=go(k,null,{upgrade:plus,upPower:plus},mode);assert(!r.v.pending);examples++;
}
check('decide','B02 B01 end B03',{},'weave',[22,0,1,0,0,'翼']);
check('decide','B01 B02 end B03',{},'weave',[12,6,0,1,1,'翼']);
check('hold',null,{},'weave',[23,11,2,0,0,'']);
check('hold',null,{},'old',[19,4,1,0,0,'']);
check('start',null,{},'weave',[16,9,2,0,0,'']);
check('pair',null,{},'weave',[22,13,2,0,0,'']);
check('pair','U13 C01 C16',{},'weave',[13,6,0,2,2,'']);
check('cut',null,{},'weave',[18,2,1,1,1,'']);
check('cut','U13 U05 @',{},'weave',[10,2,0,1,1,'爪']);
check('mirror',null,{},'weave',[0,13,1,0,1,'']);
check('mirror',null,{knot:'爪',night:true,twins:true,dragon:true},'weave',[3,11,0,1,3,'']);
assert.equal(go('mirror',null,{knot:'爪',twins:true}).v.energy,3);
assert.equal(go('mirror',null,{twins:true}).v.hand.filter(h=>h.id==='T01').length,1);
assert.equal(go('mirror',null,{dragon:true}).v.block,16);
assert.equal(go('mirror',null,{dragon:true,upPower:true}).v.block,17);
assert.equal(go('mirror',null,{knot:null,dragon:true}).white,0);
assert.equal(go('hold','C10 C01',{dragon:true}).white,3);
assert.equal(go('force',null,{},'greedy').v.total.damage,38);
assert.equal(go('force',null,{}).v.total.damage,23);
assert.equal(go('force',null,{knot:'翼'}).v.block,18);
assert.equal(go('late',null,{}).white,18);
assert.equal(go('late',null,{upPower:true}).white,24);
assert.equal(go('open','R26',{knot:'爪'}).white,0);
assert.equal(go('open',null).white,3);
assert.equal(go('repeat',null).v.energy,1);
assert.equal(go('half','C13 @C16').v.opened,0);
assert.equal(go('half','C13 @C01').s.knots.map(a=>a.k).join(''),'翼爪');
assert.equal(go('tide','U21 @C01').v.draw[0].id,'C01');
assert.equal(go('ancient','A01 end').s.knots.map(a=>a.k).join(''),'爪翼');
assert.equal(go('ancient',null).white,6);
assert.equal(go('ancient','A01 end end C01',{deck:'A01 B01 B02 C01 C16 B04 B03 C01 B01 B02 B01 B02 C01 B02 B04 B01 B02'}).white,9);
assert.equal(go('hold','C10 end').v.knot,'翼');
assert.equal(go('hold','C10 C01 end').v.knot,'翼');
assert.equal(go('hold','C10 C01 B01 end',{deck:'C10 C01 B01 B02 B02 B02'}).v.knot,'爪');
assert.equal(go('hold','C10 C13 @C01',{deck:'C10 C13 C01 C16 B02 B01'}).s.knots.map(x=>x.k).join(''),'爪翼');
assert.equal(go('hold','C10 C01 C03 end',{night:true,deck:'C10 C01 C03 U17 B02 B02 B01 B02 B01'}).v.strength,2);
assert.equal(go('hold','C10 C01 C03 U17',{deck:'C10 C01 C03 U17 B02 B02 B01 B02 B01'}).v.opened,2);
// Pivot then continue: the first response must not be forgotten.
assert.equal(go('hold','C10 C03 C16 R01',{knot:'翼',deck:'C10 C03 C16 R01 B02 B01 B04 B01'}).v.block,19);
const spread=E.create(V,{trial:'weave',enemies:3,deck:['B01','B02','C10','B04','C16'],powers:['R26'],knot:'爪',shuffle:false});
assert.deepEqual(play(spread,'B02').events.filter(e=>e.source==='白龙形态').map(e=>e.amount),[3,3,3]);
// Auto-play may trigger printed effects. It cannot touch the line.
const auto=go('hold','R14 @B03,U13',{deck:'R14 B02 C01 C16 B02 B03 U13 B01 B02'});
assert.equal(auto.v.opened,1);assert.equal(auto.s.knots.length,0);
// A retained attack repeats through R23 only after its own manual action.
function play(s,id){const card=E.view(s).hand.find(r=>r.id===id);return E.step(s,{type:'play',uid:card.uid,target:0})}
function pick(s,id){return E.step(s,{type:'choose',uids:[E.view(s).pending.options.find(r=>r.id===id).uid]})}
let s=E.create(V,{trial:'weave',deck:['C11','U13','C01','B02','B01','B04','B02','B01','C01','B02'],powers:['R23'],knot:'翼',shuffle:false});
s=pick(play(s,'C11'),'U13');s=E.step(s,{type:'end'});s=play(s,'U13');
assert.equal(s.events.filter(e=>e.mode==='replay').length,1);
assert.equal(s.events.filter(e=>e.type==='response').length,1);
assert.equal(s.events.filter(e=>e.type==='tie').length,1);
assert.equal(s.knots.length,2);
// All rows, including ancient, temporary and co-op, with and without an upgrade.
let states=0,branches=0;
function project(s){const {trial,knots,...game}=s;if(s.resume)game.resume={...s.resume,base:project(s.resume.base)};return game}
for(const r of C)for(const plus of r.plus?[false,true]:[false])for(const knot of [null,'爪','翼']){
 const o={deck:[r.id+(plus?'+':''),'B03','B04','C01','C16','U13','U05','U17','B02','B01'],knot,energy:6,block:15,shuffle:false,discard:['B01','B02'],powers:['R26','R20'],enemyHp:500};
 let base=baseline.create(C,o),mirror=E.create(C,{...o,trial:'old'}),a=E.create(V,{...o,trial:'weave'});
 for(let i=0;i<6;i++){
   assert.deepEqual(project(mirror),base);states++;
   const v=baseline.view(base),card=v.hand[0];
   if(!v.pending&&i)break;
   if(!v.pending&&!card.playable)break;
   const cmd=v.pending?{type:'choose',uids:v.pending.options.slice(0,v.pending.min).map(x=>x.uid)}:{type:'play',uid:card.uid,target:0};
   base=baseline.step(base,cmd);mirror=E.step(mirror,cmd);
 }
 for(let i=0;i<10;i++){
  const v=E.view(a);
  assert(a.knots.length<=2);assert.equal(a.knots[0]?.k||null,a.knot);assert.equal(a.opened,a.continues+a.pivots);
  branches++;
  if(v.status!=='playing')break;
  const card=v.hand.find(c=>c.playable);
  const cmd=v.pending?{type:'choose',uids:v.pending.options.slice(0,v.pending.max).map(x=>x.uid)}:card?{type:'play',uid:card.uid,target:0}:{type:'end'};
  a=E.step(a,cmd);
 }
}
console.log('PASS',examples,'demo routes,',states,'baseline snapshots,',branches,'trial snapshots');