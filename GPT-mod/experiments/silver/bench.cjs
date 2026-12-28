// node bench.cjs <offline-folder> [seed-count]. All game states run through the offline engine.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),size=Number(process.argv[3]||256);
for (const name of ['rules','cards','trial','session']) require(path.join(root,'src',name+'.js'));
const T=Trial;
const decks={
  basic:'B01 B01 B01 B01 B02 B02 B02 B02 B03 B04',
  mixed:'B01 B01 B02 B02 B03 B04 C01 C02 C03 C05 C06 C10 C12 C16 C20 U04 U10 U17',
  light:'C16 C03 C03 C16 C06 C06 C05 C01 B03 B04 C20 U17',
};
const names=['base','live','chain','silk','once','loop'];
function battle(kind,mode,seed,cast=false,twin=false,night=false){
 const id=mode==='base'?'live':mode,e=T.engine(id);
 const powers=mode==='base'||cast?[]:['R26'];
 if(night)powers.push('R20');
 let deck=decks[kind].split(' ');
 // Use the same permutation of non-form cards for every mode, even when starting with R26.
 let rng=(seed*16271)>>>0;
 for(let i=deck.length-1;i>0;i--){rng=(Math.imul(rng,1664525)+1013904223)>>>0;let j=Math.floor((rng/4294967296)*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
 if(cast&&mode!=='base') deck.unshift('R26');
 let s=e.create(CARDS,{variant:id,deck,powers,relics:[twin?'L02':'L01'],energy:3,
    enemies:[{hp:50000,intents:[12,14,16,18,20].map(damage=>({damage}))}],
    knot:cast?null:(seed%2?'爪':'翼'),seed,shuffle:false,potions:[]});
 let draws=0,blocks=0,plays=0;
 const summary=[];
 for(let turn=0;turn<(cast?4:1);turn++){
  let n=0;
  while(s.status==='playing'){
   if (s.pending) throw Error('pilot should have no pending choices');
   const v=e.view(s),hand=v.hand.filter(c=>c.playable);
   if(!hand.length||n===40)break;
   // Fixed play policy. The objective is a paired mechanical test, never an optimal winrate.
   // Cast on sight, then play 0-cost cards first. Prefer skills until guarded, then attacks.
   const pref=s.block<v.enemies[0].intent.total?'技能':'攻击';
   const c=hand.find(c=>c.id==='R26')||hand.find(c=>!c.cost&&c.type===pref)
        ||hand.find(c=>!c.cost)||hand.find(c=>c.type===pref)||hand[0];
   s=e.step(s,{type:'play',uid:c.uid,target:c.target==='enemy'?0:null});
   for(const a of s.events){ if(a.type==='draw')draws++;if(a.type==='block')blocks+=a.amount;}
   n++;plays++;
  }
  summary.push({plays,damage:s.total.damage,blocks,draws,opened:s.opened,pivots:s.pivots,continues:s.continues,cap:n===40?1:0,
     lost:72-s.hp+Math.max(0,e.view(s).enemies[0].intent.total-s.block)});
  if(turn<(cast?3:0))s=e.step(s,{type:'end'});
 }
 return summary;
}
function mean(rows,field){return +(rows.reduce((a,r)=>a+r[field],0)/rows.length).toFixed(3);}
function measure(kind,mode,cast,twin,night){
 const rows=Array.from({length:size},(_,i)=>battle(kind,mode,i+1,cast,twin,night));
 return rows[0].map((x,t)=>Object.fromEntries(Object.keys(x).map(k=>[k,mean(rows.map(row=>row[t]),k)])));
}
const out={size,decks,precast:{},paid:{},twin:{},night:{}};
for (const k of ['precast','paid','twin','night']){
 for(const kind of k==='precast'||k==='paid'?Object.keys(decks):['mixed']){
   const box=out[k][kind]={};
   for(const mode of names)box[mode]=measure(kind,mode,k==='paid',k==='twin',k==='night');
   console.log(k,kind,names.map(id=>id+' '+['damage','blocks','draws','opened','lost','cap'].map(b=>box[id].at(-1)[b]).join('/')).join(' | '));
 }
}
const dst=path.join(root,'校验');fs.mkdirSync(dst,{recursive:true});
fs.writeFileSync(path.join(dst,'同局试打.json'),JSON.stringify(out,null,2));

