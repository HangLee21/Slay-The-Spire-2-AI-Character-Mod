'use strict';
const path=require('node:path'),eq=require('node:assert/strict').deepStrictEqual,ok=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
for(const src of ['cards','rules','trial','session'])require(path.join(root,'src',src+'.js'));
const T=Trial,B=FourTable;
let replays=0,demos=0,branches=0;
const lane=(mode,deck,settings={})=>new B({...T.trialSettings('custom'),deck:T.parse(deck),...settings},mode);
const push=(b,id)=>{let c=b.page.hand.find(c=>c.id===id);ok(c,id);b.act(c.uid,c.target==='enemy'?0:undefined)};
function state(l){
 const s=l.state,row=T.result(l);
 const zones=['hand','draw','discard','powers','resolving','exhaust'].flatMap(k=>s[k]);
 eq(new Set(zones).size,zones.length);ok(s.energy>=0&&s.block>=0&&s.hand.length<=10);
 eq(row.opened,row.pivot+row.continue);
 return [row.damage,row.block,row.energy,row.draw,row.opened,row.hp];
}
function same(b){
 const r=B.open(b.hash());eq(r.id,b.id);eq(r.cfg,b.cfg);
 for(const id of T.ids){eq(r.lanes[id].state,b.lanes[id].state);eq(r.lanes[id].stop,b.lanes[id].stop);eq(r.lanes[id].stats,b.lanes[id].stats);}
 replays++;
}
function pick(b,max=false){
 for(let i=0;b.page.pending;i++){
  ok(i<18);const p=b.page.pending;
  b.choose(p.options.slice(0,max?p.max:p.min).map(c=>c.uid));
 }
}
function example(scene,id,mask=0,which='demo'){
 const b=new B({...T.trialSettings(scene),...mask},id);
 for(const cmd of b.sample(which).list)b.add(cmd,true);
 return b;
}
for(const m of ['loop','once','silk']){
 eq(example('moon',m).page.energy,3);eq(example('moon',m,{},'alt').page.energy,2);
 eq(state(example('weave',m).here),[26,16,0,2,5,72]);
 eq(state(example('attack',m).here),[30,0,0,0,3,72]);
 eq(state(example('block',m).here),[0,27,0,0,3,72]);
 const empty=example('shut',m);
 eq([empty.page.opened,empty.here.state.flags.linksMade,empty.page.knot],[1,2,'爪']);
 const nothing=lane(m,'B01 B02',{knot:null});nothing.end();eq(nothing.page.knot,null);
 const late=example('shut',m,{},'alt');eq(late.page.opened,0);
 const auto=lane(m,'R14 B01 B02 C01 U03 C03 C06 B01 B02 U10');
 push(auto,'R14');ok(auto.page.pending);pick(auto,true);
 eq([auto.page.opened,auto.page.knot,auto.page.finish,auto.page.total.plays,auto.here.state.flags.linksMade],[1,'翼','翼',3,1]);same(auto);
 const rep=lane(m,'R23 U07 C16 B01 B02 C01 C03 B03 U17 C16');
 push(rep,'R23');push(rep,'C16');rep.end();pick(rep);push(rep,'U07');
 eq(rep.here.path.at(-1).events.filter(e=>e.type==='play').map(e=>e.mode),['manual','replay']);
 eq([rep.page.opened,rep.here.state.flags.linksMade],[2,1]);same(rep);
 const reverse=lane(m,'B03 C16 C03 B04 C01 U16');
 push(reverse,'B03');eq(reverse.page.knot,'翼');push(reverse,'C16');eq(reverse.page.block,11);
 push(reverse,'C03');push(reverse,'B04');eq(reverse.page.knot,'爪');
 for(const plus of [true,false]){
  const pre=lane(m,'C13 B01 B02 C01 U10 C17 B02');
  push(pre,'C13');ok(pre.page.pending);eq(pre.here.state.flags.linksMade,undefined);
  pre.choose([pre.page.pending.options.find(c=>c.id===(plus?'B01':'B02')).uid]);
  eq(pre.page.knot,plus?'爪':'翼');same(pre);
  const miss=example('pay',m,{plus});
  eq(miss.page.exhaust.some(c=>c.id==='R26'),!plus);
  eq(miss.page.hand.some(c=>c.id==='R26'),plus);
  const cast=example('pay',m,{plus},'alt');
  eq(cast.page.powers.filter(c=>c.id==='R26').length,1);
  const power=lane(m,'C16 B02 B01 C01 C06',{inHand:true,plus});
  eq(power.page.hand[0].ethereal,!plus);eq(power.page.hand[0].cost,3);
  ok(power.page.hand[0].text.includes('虚无')===!plus);
  push(power,'R26');eq([power.page.opened,power.page.knot,power.page.energy],[0,'爪',0]);
  const asis=lane(m,'B02 B02 B02 B02 B02',{night:true,knot:'爪'});
  push(asis,'B02');push(asis,'B02');eq([asis.page.pivots,asis.page.continues,asis.page.block],[1,1,20]);
  asis.end();eq(asis.page.strength,2);same(asis);
 }
}
eq(state(example('weave','live').here),[22,9,0,0,1,72]);
for(const s of ['zero','six','twin']){
 let b=example(s,'loop');eq(b.page.opened,8);eq(b.page.energy,3);
 for(let i=0;i<40;i++)push(b,(s==='twin'?['B01','B02']:['C16','C03'])[i%2]);
 eq([b.page.opened,b.page.energy,b.page.turn],[48,3,1]);same(b);
 for(const k of ['once','silk']){const p=example(s,k);eq(p.here.stop.at,4);eq(p.page.opened,2);}
}
for(const k of ['loop','once','silk']){
 let b=example('scales',k);eq(b.page.block,k==='silk'?16:37);
 if(k==='silk'){eq(b.here.stop.at,3);eq(b.page.hand.filter(c=>c.id==='T01').length,0);}
 else{for(let i=0;i<28;i++)push(b,'T01');eq(b.page.block,233);}
 same(b);b.set('twin',false);same(b);b.set('plus',true);same(b);b.set('twin',true);same(b);
}
const fresh=lane('silk','B01 B02 B01 B02 B02 B01',{knot:'翼',twin:true});
push(fresh,'B01');push(fresh,'B02');eq(fresh.page.energy,2);fresh.end();
const now=fresh.page.opened;push(fresh,'B01');eq(fresh.page.energy,3);eq(fresh.page.opened,now+1);same(fresh);
for (const [scene,scenario] of Object.entries(T.scenes)){
 if(!scenario.demo)continue;
 for(let mask=0;mask<8;mask++)for(const which of ['demo','alt']){
  const cfg={...T.trialSettings(scene),plus:!!(mask&1),night:!!(mask&2),twin:!!(mask&4)};
  const b=new B(cfg,'loop'),sample=b.sample(which);demos++;
  ok(sample.list.length>0);
  for(const a of sample.list)b.add(a,true);
  for(const l of Object.values(b.lanes)){state(l);if(l.stop)branches++;}
  same(b);const saved=b.hash();b.undo();b.redo();eq(saved,b.hash());
  for(const k of ['plus','twin','night']){b.set(k,!b.cfg[k]);same(b);}
 }
}
console.log('SILVER_OK',JSON.stringify({demos,replays,branches,forms:T.ids.length,scenes:Object.keys(T.scenes).length}));

