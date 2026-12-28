// Pair each randomized draw order with and without a single copy of the form.
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),seeds=+(process.argv[3]||256),N=8;
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const {decks}=JSON.parse(read('four.json'));
const rules=fs.readFileSync(path.join(root,'src/rules.js'),'utf8');
new Function(require('./ink.cjs')(rules))();
require(path.join(root,'src/cards.js'));
const cards=CARDS.map(c=>c.id==='R26'?{...c,keywords:['虚无']}:c);
const old=JSON.parse(read('four.json'));
function shuffle(k,seed){
 const deck=decks[k].split(' ');
 let rng=(seed*16271)>>>0;
 for(let i=deck.length-1;i>0;i--){rng=(Math.imul(rng,1664525)+1013904223)>>>0;let j=Math.floor((rng/4294967296)*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
 return deck;
}
function fight(k,seed,mode,slot,policy='free'){
 const points=mode==='paid'?6:4;
 const deck=shuffle(k,seed),e=mode==='base'?LiuEngine:LabEngine;
 const card=mode.endsWith('+')?'R26+':'R26';
 if(mode!=='base')deck.splice(slot,0,card);
 let s=e.create(cards,{variant:'silk',deck,seed,shuffle:false,relics:['L01'],powers:[],energy:3,potions:[],enemies:[{hp:50000,intents:[12,14,16,18,20,20,22,24].map(damage=>({damage}))}],knot:null,maxHp:500,hp:500});
 if(mode!=='base')assert.equal(s.defs[card].ethereal,card==='R26');
 if(['paid','breath'].includes(mode)){s.inkTest='breath';s.breathDamage=points;s.byCost=mode==='paid';}
 let cast=0,seen=0,breath=0;
 const turns=[];
 for(let i=1;i<=N;i++){
   let n=0,expected=0;
   while(s.status==='playing'){
     assert.ok(!s.pending);
     const v=e.view(s),h=v.hand.filter(c=>c.playable);
     if(!seen&&v.hand.some(c=>c.id==='R26'))seen=i;
     if(!h.length)break;
     const pref=s.block<v.enemies[0].intent.total?'技能':'攻击';
     const forced=h.find(c=>c.id==='R26');
     const order=policy==='free'?(h.find(c=>!c.cost&&c.type===pref)||h.find(c=>!c.cost)||h.find(c=>c.type===pref)||h[0]):h.slice().sort((a,b)=>Number(b.type===pref)-Number(a.type===pref)||b.cost-a.cost)[0];
     const c=forced||order;
     if(c.id==='R26'){assert.ok(!cast);cast=i}
     s=e.step(s,{type:'play',uid:c.uid,target:c.target==='enemy'?0:null});
     const a=s.events.find(z=>z.type==='breathing');
     if(a?.fresh)expected+=points*(mode==='paid'?s.events.find(z=>z.type==='play').paid:1);
     assert.ok(++n<40);
   }
   s=e.step(s,{type:'end'});assert.equal(s.status,'playing');
   const burst=s.events.filter(a=>a.type==='hit'&&a.source==='龙息').reduce((a,z)=>a+z.amount,0);
   assert.equal(burst,expected);
   breath+=burst;
   turns.push({d:s.total.damage,h:500-s.hp,breath});
 }
 if(cast)assert.ok(seen&&seen<=cast);
 if(card==='R26'&&cast)assert.equal(seen,cast);
 return {cast,seen,turns};
}
const avg=(v,f)=>v.reduce((acc,z)=>acc+f(z),0)/v.length;

const controls=JSON.parse(read('natural.json'));
const stats={seeds,rounds:N,table:{}};
for(const policy of ['free','priority']){
 const table=stats.table[policy]={};
 for(const k of ['slow','mixed','thick','light']){
  const size=decks[k].split(' ').length+1;
  const pos=i=>Math.floor((((i-1)*137%seeds)+0.5)*size/seeds);
  const result=table[k]={};
  const run=mode=>Array.from({length:seeds},(_,a)=>fight(k,a+1,mode,pos(a+1),policy));
  const ctrl=run('base');
  const ref=run('breath');
  const paid=run('paid');
  for(const mode of ['breath','paid']){
   const turns=Array.from({length:N},(_,i)=>{
    const base=policy==='free'?controls.table[k].breath.turns[i].d:avg(ref,z=>z.turns[i].d)-avg(ctrl,z=>z.turns[i].d);
    const blast=policy==='free'?controls.table[k].breath.turns[i].breath:avg(ref,z=>z.turns[i].breath);
    {
     assert.equal(base,avg(ref,z=>z.turns[i].d)-avg(ctrl,z=>z.turns[i].d));
     assert.equal(blast,avg(ref,z=>z.turns[i].breath));
     if(policy==='free')assert.equal(avg(paid,z=>z.turns[i].h)-avg(ctrl,z=>z.turns[i].h),controls.table[k].breath.turns[i].h);
     assert.equal(avg(paid,z=>z.turns[i].d)-avg(ctrl,z=>z.turns[i].d),base-blast+avg(paid,z=>z.turns[i].breath));
     assert.equal(avg(paid,z=>z.turns[i].d-z.turns[i].breath),base-blast+avg(ctrl,z=>z.turns[i].d));
     assert.equal(avg(paid,z=>z.turns[i].h),avg(ref,z=>z.turns[i].h));
    }
    return mode==='breath'?base:base-blast+avg(paid,z=>z.turns[i].breath);
   });
   result[mode]=turns;
  }
  assert.deepEqual(paid.map(z=>z.cast),ref.map(z=>z.cast));
  console.log(policy,k,result.breath.at(-1).toFixed(2),result.paid.at(-1).toFixed(2));
 }
}
fs.writeFileSync(path.join(__dirname,'sensitivity.json'),JSON.stringify(stats,null,2));
