'use strict';
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const dir=p.resolve(__dirname,'..'),root=p.resolve(dir,'../..'),out=p.join(root,'outputs','01a2b030-759f-7ff0-b2a3-fcf665cf1a74'),silver=p.join(out,'银结双相');
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');
const home=f=>read(p.join(__dirname,f));
const pool=JSON.parse(read(p.join(dir,'data/cards.json')));
const ink=require(p.join(out,'白龙长线试打','复核资料','ink.cjs'));
const patch=require('../engine/rules.cjs');
const oldCode=ink(read(p.join(silver,'src/rules.js')));
const engine=patch(oldCode);
const oldCards=JSON.parse(read(p.join(root,'design/data/cards.json'))).filter(c=>['C17','U26'].includes(c.id));
const original='const EARLY_RULES=((globalThis)=>{\n'+oldCode+'\nreturn globalThis;})({});const EARLY_CHANGES='+JSON.stringify(oldCards)+';';
const source=original+'\nconst ENERGY_CARDS='+JSON.stringify(pool)+';\n'+engine+'\n'+home('trial.js');
new Function(source)();
const D=BreathRoom;
const check=()=>{
 let n=0;
 for(const id of D.keys.filter(k=>!D.cases[k].free))for(const which of ['a','b'])for(const plus of [false,true])for(const twin of [false,true])for(const breath of [false,true]){
   const opts={id,plus,twin,breath};
   try{
     const steps=D.example(opts,which),r=steps.at(-1),v=r.e.view(r.s);
     assert.ok(!v.pending);
     if(!twin&&plus===D.config(id).plus&&breath===D.config(id).breath)console.log(id,which,'E',v.energy,'B',v.block,'D',v.total.damage,'next',D.tally(r).next,v.hand.map(x=>x.id+(x.playable?'':'-')).join(','),D.tally(r).lit.join('/'));
     assert.equal(v.block>=0&&v.energy>=0,true);n++;
   }catch(z){console.error(id,which,plus,twin,breath,z.message);throw z;}
 }
 assert.equal(n,144);console.log(n,'verified');
};
if(require.main===module)check();
module.exports={read,home,root,out,silver,dir,D,pool,source,check};
