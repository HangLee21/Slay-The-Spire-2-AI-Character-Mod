'use strict';
// Runs the archived and candidate engines unchanged. A pair shares the same
// physical positions, opening shuffle, relic, HP, targets, and initial RNG.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8').replace(/^\uFEFF/,'');
const source=read('old5/source/engine.js');
const patch=require('../engine/rules.cjs');
const compile=text=>new Function('globalThis',text+'\nreturn globalThis.LiuEngine;')({});
const engines={old:compile(source),test:compile(patch(source))};
const tables={old:JSON.parse(read('old5/source/cards.json')),test:JSON.parse(read('../data/cards.json'))};
const ids=['C17','U26'];
assert(tables.test.find(c=>c.id==='C17').text.includes('失去4点格挡'));
assert(tables.test.find(c=>c.id==='C17').plus.includes('失去3点格挡'));
for (const d of Object.values(tables)){
 assert.equal(d.filter(x=>x.pool!=='衍生').length,92);
 assert.equal(new Set(d.map(x=>x.id)).size,93);
}
const decks={
 plain:'B01 B01 B02 B02 B03 B04 C01 C05 C06 C10 C12 C16 C19 C20 U04 U16 U17',
 scale:'B01 B01 B02 B02 B03 B04 C07 C07 C08 C18 C18 C19 U03 U04 U10 U17 R04',
 cheap:'B01 B01 B02 B02 B03 B04 C03 C03 C05 C06 C06 C16 C16 C20 U08 U08 U17',
};
for(const deck of Object.values(decks)){
 assert.equal(deck.split(' ').length,17);
 for(const key of deck.split(' ')){
  assert(!ids.includes(key));
  assert.deepEqual(tables.old.find(c=>c.id===key),tables.test.find(c=>c.id===key));
 }
}
const n=Number(process.argv[2]||192);
assert(Number.isInteger(n)&&n>0&&n<=4096);
const attack=[12,14,16,18,20,20,22,24];
const guardCards=['C16','B02','B04','C19','C20','U16','U17']; // Minimum printed Block 4
const byCost=(v,c,save)=>+(c.type!==(v.block<v.enemies[0].intent.total?'技能':'攻击'))*4 + +(c.cost>0) + (save&&c.id==='T01'?8:0);
function deal(deck,slot,seed){
 // Same deterministic Fisher-Yates as the earlier White Dragon desk.
 let a=(deck+' '+slot).split(' '),z=(seed*16271)>>>0;
 for(let i=a.length-1;i>0;i--){
  z=(Math.imul(z,1664525)+1013904223)>>>0;const j=Math.floor(z/4294967296*(i+1));
  [a[i],a[j]]=[a[j],a[i]];
 }
 return a;
}
function decide(v,focus,isNew,policy){
 const x=v.hand.find(c=>c.id===focus);
 // Old C17 tends to do best if it ends the turn. Old U26 is a regular 1-cost
 // skill whose discard can preserve attacks, not an inert placeholder.
 const reserve=isNew&&focus==='U26'&&x?.playable;
 const choice=v.hand.filter(c=>c!==x||(!isNew&&focus==='U26'));
 choice.sort((a,b)=>byCost(v,a,reserve)-byCost(v,b,reserve));
 const due=v.enemies[0].intent.total;
 for(const c of choice){
  if(c.playable)return {c};
  if(!isNew||!x?.playable||c.cost<=v.energy)continue;
  const gap=c.cost-v.energy;
  if(focus==='C17'){
   if(gap!==1)continue;
   if(policy==='careful'&&v.block-(x.plus?3:4)<due&&!guardCards.includes(c.id))continue;
   return {c:x,next:c.uid};
  }
  if(gap>2)continue;
  // Don't pay with the card we are trying to cast. The broad policy may
  // sacrifice a non-basic card as a last resort.
  const other=v.hand.filter(z=>z!==x&&z!==c);
  const mat=other.find(z=>z.id==='T01')||other.find(z=>z.id==='B01')||other.find(z=>z.id==='B02')
   ||(policy==='broad'?other.at(-1):null);
  if(!mat||gap>(mat.id==='T01'?2:1))continue;
  return {c:x,mat,next:c.uid};
 }
 if(!isNew&&focus==='C17'&&x?.playable)return {c:x};
 return null;
}
function run(deck,seed,focus,which,policy){
 const e=engines[which],isNew=which==='test';
 let s=e.create(tables[which],{deck,shuffle:false,seed,energy:3,draw:5,relics:['L01'],potions:[],
   enemies:[{hp:50000,intents:attack.map(damage=>({damage}))}],maxHp:500,hp:500});
 const uid=Object.values(s.cards).find(c=>c.key.startsWith(focus)).uid;
 assert.equal(uid,deck.findIndex(x=>x.startsWith(focus))+1);
 const row={seenTurns:0,readyOnSight:0,readyTurns:0,plays:0,recharges:0,gross:0,spentAboveThree:0,repeat:0,
            usedScale:0,paidBlock:0,energySpent:0,cardDraws:0,damage:0,hpLoss:0,ever:0};
 let previousCredit=0;
 for(let turn=1;turn<=attack.length;turn++){
  assert.equal(s.turn,turn);assert.equal(s.energy,3+previousCredit);
  let seen=false,ready=false,first=false,used=false,forced=null,actions=0,spent=0,credit=previousCredit;
  if(previousCredit){row.gross+=previousCredit;row.recharges++}
  while(true){
   assert.equal(s.pending,null);
   const v=e.view(s),held=v.hand.find(c=>c.id===focus);
   if(held){
    assert.equal(held.uid,uid);
    if(!seen)first=held.playable;
    seen=true;ready||=held.playable;
   }
   const play=forced==null?decide(v,focus,isNew,policy):{c:v.hand.find(z=>z.uid===forced)};
   if(!play)break;
   assert(play.c?.playable);assert(++actions<45);
   const c=play.c;forced=play.next??null;
   if(c.uid===uid){if(isNew)assert(!used);used=true;row.plays++}
   let events=[];
   s=e.step(s,{type:'play',uid:c.uid,target:c.target==='enemy'?0:null});
   events.push(...s.events);
   if(s.pending){
    assert.equal(c.id,'U26');const opts=e.view(s).pending.options;
    const pick=isNew?opts.find(z=>z.uid===play.mat.uid):
      (opts.find(z=>z.id==='B01')||opts.find(z=>z.id==='B02')||opts.at(-1));
    assert(pick);
    s=e.step(s,{type:'choose',uids:[pick.uid]});events.push(...s.events);
   }
   assert(!s.pending);
   const charged=events.filter(a=>a.type==='energy'),paid=events.filter(a=>a.type==='play');
   assert.equal(paid.length,1);assert.equal(c.cost,paid[0].paid);spent+=paid[0].paid;
   row.cardDraws+=events.filter(a=>a.type==='draw').length;
   if(c.uid===uid&&isNew){
    assert.equal(charged.length,1);
    const qty=charged[0].amount,scale=play.mat?.id==='T01';assert.equal(qty,scale?2:1);
    if(focus==='C17'){
     const cost=events.find(a=>a.type==='blockSpent').amount;
     assert.equal(cost,c.plus?3:4);row.paidBlock+=cost;
    }else assert(events.some(a=>a.type==='exhaust'&&a.uid===play.mat.uid));
    row.usedScale+=+scale;row.recharges++;credit+=qty;row.gross+=qty;
   }else assert.equal(charged.length,0);
  }
  assert.equal(3+credit-spent,s.energy);
  assert(!used||ready);assert(!ready||seen);
  row.seenTurns+=+seen;row.readyOnSight+=+first;row.readyTurns+=+ready;
  row.energySpent+=spent;row.spentAboveThree+=Math.max(0,spent-3);
  previousCredit=Number(!isNew&&focus==='C17'&&s.finishUid===uid);
  s=e.step(s,{type:'end'});assert.equal(s.status,'playing');assert(!s.pending);
 }
 row.repeat=+(row.recharges>=2);row.ever=+(row.recharges>0);
 row.damage=s.total.damage;row.hpLoss=500-s.hp;
 assert(row.spentAboveThree<=row.gross);
 if(!isNew&&focus==='C17')assert(row.plays<=1);
 if(isNew)assert(row.plays===row.recharges&&row.recharges<=attack.length);
 return row;
}
const total=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,rows.reduce((a,x)=>a+x[k],0)]));
const pct=(a,b)=>b?+(a/b*100).toFixed(1):null;
function summarize(rows){
 const t=total(rows);
 return {sum:t,mean:Object.fromEntries(Object.keys(t).map(k=>[k,+(t[k]/n).toFixed(3)])),
   readyFirstPct:pct(t.readyOnSight,t.seenTurns),readyPct:pct(t.readyTurns,t.seenTurns),
   repeatPct:pct(t.repeat,n),scalePct:pct(t.usedScale,t.recharges),repeatAmongChargedPct:pct(t.repeat,t.ever)};
}
function compare(row,control){
 const d=row.map((r,i)=>Object.fromEntries(['hpLoss','damage','energySpent','cardDraws','spentAboveThree'].map(k=>[k,r[k]-control[i][k]])));
 const m=Object.fromEntries(Object.entries(total(d)).map(([k,v])=>[k,+(v/n).toFixed(3)]));
 return {mean:m,hpMore:d.filter(x=>x.hpLoss>0).length,hpSame:d.filter(x=>!x.hpLoss).length,hpLess:d.filter(x=>x.hpLoss<0).length};
}
const stats={seeds:n,attack,decks,table:{}};
for(const [kind,deck] of Object.entries(decks)){
 const table=stats.table[kind]={};
 for(const id of ids)for(const suffix of ['', '+']){
  const slot=id+suffix,perm=Array.from({length:n},(_,i)=>deal(deck,slot,i+1));
  const list=(which,policy)=>perm.map((a,i)=>run(a,i+1,id,which,policy));
  const old=list('old','original'),now=list('test','careful'),alt=list('test',id==='C17'?'risk':'broad');
  const t=table[slot]={old:summarize(old),now:summarize(now),alt:summarize(alt),
                       delta:compare(now,old),altDelta:compare(alt,old)};
  console.log(kind,slot,t.now.readyFirstPct,t.now.readyPct,t.now.repeatPct,t.now.mean.gross,t.now.mean.spentAboveThree,t.delta.mean.hpLoss,t.alt.repeatPct,t.altDelta.mean.hpLoss);
 }
}
const filename=n===192?'配对试算.json':'配对试算-'+n+'.json';
fs.writeFileSync(path.join(__dirname,filename),JSON.stringify(stats,null,2)+'\n');
