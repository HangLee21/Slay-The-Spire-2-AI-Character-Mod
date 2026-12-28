'use strict';
const b=require('./core.cjs'),assert=require('node:assert/strict');
eval(b.adapt());require('./model.js');
const E=LiuEngine,W=Weave;
const deck='R26 U16+ C01 C19+ B02 C19 C01 B03 C16 B04 U04+ C16 C01+ U16 C19 U17 R04 C16 U04 B04 C19+ C01 U16+ B01 U35'.split(' ');
const plain=process.argv.includes('--plain');
const natural=process.argv.includes('--natural');
const count=Number(process.argv[2]||50);
function match(form,seed,plus=false,order=deck){
 const cards=W.variant(b.cards,form);
 let s=E.create(cards,{trial:'weave',noStatus:plain,form,knot:null,deck:order.map(id=>id==='R26'&&plus?id+'+':id),seed,shuffle:!!seed,energy:4,hp:60,maxHp:78,potions:[],relics:['L01']});
 // Draw the form on turn one to isolate the cost of opening it, no bonus block.
 const pos=s.draw.findIndex(uid=>s.cards[uid].key.startsWith('R26'));
 if(!natural&&pos>=0)[s.hand[0],s.draw[pos]]=[s.draw[pos],s.hand[0]];
 let steps=[],byTurn=[],draws=0;
 const cast=(state,uid)=>E.step(state,{type:'play',uid,target:0});
 function act(cmd){
  const end=cmd==='end';
  if(end)steps.push('end');
  else{
    const uid=cmd,key=s.cards[uid].key.replace('+','');
    const idx=s.hand.filter(n=>s.cards[n].key.replace('+','')===key).indexOf(uid);
    steps.push(key+(idx?'#'+idx:''));
  }
  s=end?E.step(s,{type:'end'}):cast(s,cmd);
  if(!end)draws+=s.events.filter(e=>e.type==='draw').length;
  assert(!s.pending);
 }
 if(!natural&&form!=='none')act(s.hand.find(uid=>s.cards[uid].key.startsWith('R26')));
 while(s.status==='playing'&&s.turn<=24){
   // Score the immediate result of ending now. No lookahead at the next hand.
   function score(x){
     if(x.status==='won')return 1e6;
     const e=x.enemies[0],p=E.noteForm(x);
     const count=x.hand.filter(u=>x.cards[u].key==='WITHER').length;
     const plan=e.intents[(x.turn-1)%3],attack=plan.damage?(plan.damage+e.strength)*plan.hits:0;
     const burns=count*(x.level+1)*3;
     const risk=Math.max(0,attack+burns-x.block-p.guard);
     const hit=Math.min(e.hp,Math.max(0,p.hit-e.block));
     if(hit>=e.hp)return 1e6;
     const last=x.finishUid&&x.cards[x.finishUid].key;
     const carry=last==='U16'?8:last==='U16+'?11:0;
     return x.total.damage+hit-e.block*.28+1.5*(p.hit+p.guard)-2.8*risk+carry*.75+(x.powers.some(uid=>x.cards[uid].key==='U35')?10:0);
   }
   const turn=s.turn;
   const formInHand=s.hand.find(uid=>s.cards[uid].key.startsWith('R26'));
   if(natural&&formInHand&&s.energy>=3)act(formInHand);
   let best=score(s),route=[];
   function plan(x,line){
     if(x.status!=='playing'||x.stats.plays>=3||best>=1e6)return;
     const unique=new Set();
     for(const card of E.view(x).hand){
       if(!card.playable||card.id==='R26'||unique.has(card.id+card.plus))continue;
       unique.add(card.id+card.plus);
       const y=cast(x,card.uid),seq=line.concat(card.uid),value=score(y);
       if(value>best+.01||Math.abs(value-best)<.01&&seq.length<route.length){best=value;route=seq}
       plan(y,seq);
     }
   }
   plan(s,[]);
   for(const uid of route)act(uid);
   if(s.status==='playing')act('end');
   byTurn.push([turn,s.hp,s.enemies[0].hp,s.total.plays,s.devoured,s.breathed]);
 }
 return {seed,won:+(s.status==='won'),turns:byTurn.length,left:s.enemies[0].hp,hp:s.hp,plays:s.total.plays,draws,hand:s.injected,pile:s.added,burn:s.scorched,food:s.devoured,breath:s.breathed,steps,byTurn};
}
module.exports={match};
if(require.main===module){
 let results=[];
 for(const form of ['memory','crest','turn']){
  let out=[];
  for(let i=1;i<=count;i++)out.push(match(form,i));
  const row={form,samples:count};
  for(const k of Object.keys(out[0]).slice(1,-2))row[k]=+(out.reduce((a,r)=>a+r[k],0)/(k==='won'?1:count)).toFixed(2);
  console.log(JSON.stringify(row));results.push({row,out});
 }
 require('fs').writeFileSync(__dirname+'/bench-'+(plain?'plain-':'')+(natural?'natural-':'')+count+'.json',JSON.stringify({deck,results}));
}