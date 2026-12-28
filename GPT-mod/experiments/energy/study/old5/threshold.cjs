'use strict';
// Compare only C17's normal value. The original engine, cards, pairs study,
// and baseline results are read-only throughout the experiment.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/^\uFEFF/,'');
const base=JSON.parse(read('配对试算.json'));
const original=read('pairs.cjs');
const source=read('./source/engine.js');
const candidate=require('./engine/rules.cjs')(source);
const change=(s,from,to)=>{
 assert.equal(s.split(from).length,2,'expected one match: '+from);
 return s.replace(from,()=>to);
};
function trial(price){
 let body=original.slice(0,original.indexOf('const stats={seeds:n'));
 const priced=change(change(candidate,
    'const need = row.plus ? 3 : 5;','const need = row.plus ? 3 : '+price+';'),
    'const amount = n(5, 3);','const amount = n('+price+', 3);');
 body=change(body,'test:compile(patch(source))','test:compile(priced)');
 body=change(body,'v.block-(x.plus?3:5)<due','v.block-(x.plus?3:'+price+')<due');
 body=change(body,'cost,c.plus?3:5','cost,c.plus?3:'+price);
 if(price===4)body=change(body,"const guardCards=['B02'","const guardCards=['C16','B02'");
 body=change(body,'const row={seenTurns:0','const row={exactFour:0,fromC16:0,fromWing:0,seenTurns:0');
 body=change(body,'let seen=false','let lastGuard=null,seen=false');
 body=change(body,'const c=play.c;forced=play.next??null;',[
   "const c=play.c;forced=play.next??null;",
   "if(c.id==='C17'&&v.block===4){row.exactFour++;",
   " if(lastGuard==='贴地')row.fromC16++;if(lastGuard==='翼结续写')row.fromWing++;}"
 ].join('\n'));
 body=change(body,"const charged=events.filter",[
   "lastGuard=events.filter(a=>a.type==='block').at(-1)?.source??lastGuard;",
   "const charged=events.filter"
 ].join('\n'));
 body+="\nconst card=tables.test.find(c=>c.id==='C17');card.text=card.text.replace('失去5点','失去"+price+"点');return {run,deal,summarize,compare,n,engines,tables};";
 return new Function('require','__dirname','process','priced',body)(require,__dirname,{argv:['node','pairs.cjs',String(base.seeds)]},priced);
}
function guardCheck(t,price){
 const e=t.engines.test;
 for(const plus of [false,true])for(const block of [2,3,4,5]){
  const wanted=plus?3:price;
  let s=e.create(t.tables.test,{deck:[plus?'C17+':'C17'],energy:0,block,knot:null,shuffle:false,relics:['L01'],potions:[]});
  const c=e.view(s).hand[0];assert.equal(c.playable,block>=wanted);assert(c.text.includes('失去'+wanted+'点'));
  if(!c.playable)continue;
  s=e.step(s,{type:'play',uid:c.uid,target:null});
  assert.deepEqual([s.block,s.energy],[block-wanted,1]);
  assert.equal(s.events.find(x=>x.type==='blockSpent').amount,wanted);
 }
}
const p5=trial(5),p4=trial(4);
guardCheck(p5,5);guardCheck(p4,4);
const result={seeds:base.seeds,turns:base.attack.length,attack:base.attack,decks:base.decks,table:{}};
for(const [kind,deck] of Object.entries(base.decks)){
 const tab=result.table[kind]={};
 for(const [profile,mode] of [['now','careful'],['alt','risk']]){
  const run=(p,id)=>Array.from({length:base.seeds},(_,i)=>p.run(p.deal(deck,id,i+1),i+1,'C17','test',mode));
  const original=run(p5,'C17'),changed=run(p4,'C17'),plus=run(p4,'C17+');
  const orig=p5.summarize(original),four=p4.summarize(changed),up=p4.summarize(plus);
  for(const [id,stats] of [['C17',orig],['C17+',up]]){
   const b=base.table[kind][id][profile];
   for(const [k,v] of Object.entries(b.sum))assert.equal(stats.sum[k],v,kind+' '+profile+' '+id+' '+k);
  }
  assert.equal(orig.sum.exactFour,0);
  assert.equal(orig.sum.paidBlock,5*orig.sum.recharges);
  assert.equal(four.sum.paidBlock,4*four.sum.recharges);
  assert.equal(up.sum.paidBlock,3*up.sum.recharges);
  const delta=p4.compare(changed,original);
  const resultRow=tab[mode]={five:orig,four,unchangedUpgrade:up,delta};
  console.log(kind,mode,[orig,four,up].map(x=>[x.readyFirstPct,x.readyPct,x.repeatPct,x.mean.gross,x.mean.hpLoss,x.mean.damage].join('/')).join(' · '),
      'delta',delta.mean.hpLoss,delta.mean.damage,'exact4',four.sum.exactFour,four.sum.fromC16,four.sum.fromWing);
 }
}
fs.writeFileSync(path.join(__dirname,'换气四挡对照.json'),JSON.stringify(result,null,2)+'\n');
