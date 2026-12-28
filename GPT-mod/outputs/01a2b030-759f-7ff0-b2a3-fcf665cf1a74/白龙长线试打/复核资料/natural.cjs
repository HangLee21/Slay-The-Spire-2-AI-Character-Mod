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
function fight(k,seed,mode,slot,points=4){
 const deck=shuffle(k,seed),e=mode==='base'?LiuEngine:LabEngine;
 const card=mode.endsWith('+')?'R26+':'R26';
 if(mode!=='base')deck.splice(slot,0,card);
 let s=e.create(cards,{variant:'silk',deck,seed,shuffle:false,relics:['L01'],powers:[],energy:3,potions:[],enemies:[{hp:50000,intents:[12,14,16,18,20,20,22,24].map(damage=>({damage}))}],knot:null,maxHp:500,hp:500});
 if(mode!=='base')assert.equal(s.defs[card].ethereal,card==='R26');
 if(mode.startsWith('breath')){s.inkTest='breath';s.breathDamage=points}
 let cast=0,seen=0,breath=0;
 const turns=[];
 for(let i=1;i<=N;i++){
   let n=0;
   while(s.status==='playing'){
     assert.ok(!s.pending);
     const v=e.view(s),h=v.hand.filter(c=>c.playable);
     if(!seen&&v.hand.some(c=>c.id==='R26'))seen=i;
     if(!h.length)break;
     const pref=s.block<v.enemies[0].intent.total?'技能':'攻击';
     const c=h.find(c=>c.id==='R26')||h.find(c=>!c.cost&&c.type===pref)||h.find(c=>!c.cost)||h.find(c=>c.type===pref)||h[0];
     if(c.id==='R26'){assert.ok(!cast);cast=i}
     s=e.step(s,{type:'play',uid:c.uid,target:c.target==='enemy'?0:null});
     assert.ok(++n<40);
   }
   s=e.step(s,{type:'end'});assert.equal(s.status,'playing');
   const burst=s.events.filter(a=>a.type==='hit'&&a.source==='龙息').reduce((a,z)=>a+z.amount,0);
   assert.ok(burst===0||((burst===points||burst===2*points)&&cast));
   breath+=burst;
   turns.push({d:s.total.damage,h:500-s.hp,breath});
 }
 if(cast)assert.ok(seen&&seen<=cast);
 if(card==='R26'&&cast)assert.equal(seen,cast);
 return {cast,seen,turns};
}
const avg=(v,f)=>v.reduce((acc,z)=>acc+f(z),0)/v.length;
const stats={seeds,rounds:N,table:{}};
for(const k of (process.argv[4]||'slow,mixed,thick,light').split(',')){
 const size=decks[k].split(' ').length+1;
 // A fixed permutation of equally spaced quantiles balances all possible positions.
 const pos=i=>Math.floor((((i-1)*137%seeds)+0.5)*size/seeds);
 const bin=Array(size).fill(0);for(let i=1;i<=seeds;i++)bin[pos(i)]++;
 assert.ok(Math.max(...bin)-Math.min(...bin)<=1);
 const result=stats.table[k]={};
 const methods=['base','silk','breath','breath+'];
 const tries={};
 for(const m of methods){
   const arr=Array.from({length:seeds},(_,a)=>fight(k,a+1,m,pos(a+1)));
   tries[m]=arr;
   if(m==='base'){
    if(seeds===old.seeds)assert.equal(avg(arr,z=>z.turns[N-1].d),old.table[k].base.pay.d*N);
    continue;
   }
   if(m!=='silk')assert.deepEqual(arr.map(z=>z.seen),tries.silk.map(z=>z.seen));
   if(m==='breath')assert.deepEqual(arr.map(z=>z.cast),tries.silk.map(z=>z.cast));
   const valid=arr.filter(z=>z.cast>0);
   const agg=result[m]={cast:valid.length,seeds:arr.length,seen:arr.filter(z=>z.seen).length,avgCast:avg(valid,z=>z.cast),turns:[]};
   for(let i=0;i<N;i++){
    const diff=f=>avg(arr,z=>z.turns[i][f])-avg(tries.base,z=>z.turns[i][f]);
    agg.turns.push({cast:arr.filter(z=>z.cast&&z.cast<=i+1).length,d:diff('d'),h:diff('h'),breath:diff('breath')});
   }
   // Validate derivation of the 6-point results when the target cannot die and actions never depend on its HP.
   if(m!=='silk')for(let j=0;j<Math.min(seeds,12);j++){
    const other=fight(k,j+1,m,pos(j+1),6);
    assert.equal(other.cast,arr[j].cast);
    other.turns.forEach((t,i)=>{const now=arr[j].turns[i];assert.equal(t.d,now.d+now.breath/2);assert.equal(t.h,now.h)});
   }
   const q=agg.turns.at(-1);
   console.log(k,m,agg.cast,agg.seen,agg.avgCast.toFixed(2),agg.turns.map(x=>x.d.toFixed(1)).join('/'),'hp loss',q.h.toFixed(2));
 }
}
fs.writeFileSync(path.join(__dirname,'natural.json'),JSON.stringify(stats,null,2));
