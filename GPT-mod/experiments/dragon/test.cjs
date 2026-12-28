// Usage: node test.cjs <offline folder>
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.argv[2]);
for(const k of ['cards','rules','trial','session','annotations'])require(path.join(root,'src',k+'.js'));
const T=globalThis.Trial,B=globalThis.FourTable,eq=assert.deepStrictEqual;
const lanes=T.ids, flags=[true,false];
let cases=0, divergent=0, coverage=0, replayed=0, basics=0;
const match=(a,b,tag)=>{eq(a,b,tag);basics++};
const one=(id,deck,extra={})=>new B({...T.trialSettings('custom'),deck:T.parse(deck),...extra},id);
const act=(b,key,tar)=>{const c=b.page.hand.find(c=>c.id===key);assert(c,'In hand: '+key+' '+b.id);b.act(c.uid,tar)};
const outcome=l=>{const r=T.result(l);return [r.damage,r.block,r.energy,r.draw,r.opened,r.hp]};
const results=b=>lanes.map(id=>outcome(b.lanes[id]));
const doTrace=(name,m='demo')=>{const b=new B(T.trialSettings(name));const s=b.sample(m);for(const a of s.list)b.add(a,true);return b};
const roundtrip=b=>{
 const res=B.open(b.hash());eq(res.cfg,b.cfg);eq(res.id,b.id);
 for(const k of lanes){eq(res.lanes[k].stop,b.lanes[k].stop);eq(res.lanes[k].stats,b.lanes[k].stats);eq(res.lanes[k].state,b.lanes[k].state);}
 replayed++;
};
function choices(b,mode='first'){
 for(let n=0;b.page.pending;n++){
  assert(n<45);const p=b.page.pending;
  const len=mode==='all'?p.max:mode==='skip'?p.min:Math.min(p.max,Math.max(p.min,1));
  b.choose(p.options.slice(0,len).map(c=>c.uid));
 }
}
function validate(l){
 const s=l.state;
 const ids=[...s.hand,...s.draw,...s.discard,...s.powers,...s.exhaust,...s.resolving];
 assert(new Set(ids).size===ids.length,'card duplicated across zones');
 assert(s.opened===s.pivots+s.continues);assert(s.energy>=0&&s.block>=0&&s.hand.length<=10);
 assert(s.total.damage===s.enemies.reduce((sum,e)=>sum+e.maxHp-e.hp,0));
 assert(s.total.damage===l.stats.damage);
 if(l.id!=='live'){
    assert(!s.log.some(x=>x.includes('白龙形态 →')||x.includes('白龙形态 · 获得')),'old growth');
    assert(Object.values(s.cards).every(c=>c.dragonStart===undefined));
    const n=l.path.flatMap(p=>p.events).filter(e=>e.type==='response').length;
    assert.equal(n,s.opened);
 }
}
match(CARDS.length,93);
match(PAINTINGS.length,133);
match(PAINTINGS.filter(c=>c.tag).length,11);
match(new Set(PAINTINGS.map(c=>c.id)).size,133);
for(const row of [...PAINTINGS,...CARDS]){
 assert(fs.existsSync(path.join(root,'画稿',row.id+'.png')),row.id);
 if(row.tag)assert(fs.existsSync(path.join(root,'修画',row.id+'.png')),row.id);
}
const intact=JSON.stringify(CARDS);
match([T.byId.R26.cost,T.byId.R26.costPlus,T.byId.R26.type],[3,3,'能力']);
match(lanes,['chain','borrow','pair','live']);
match(T.parse('打击+，防御 C16、追问＋ u04'),['B01+','B02','C16','C01+','U04']);
for(const bad of ['','白龙形态','R26+','XXXXX','C16++','B01 '.repeat(51)])assert.throws(()=>T.parse(bad));
for(const bad of ['#play=%', '#play='+encodeURIComponent('[1,2,3]'),'#play='+encodeURIComponent('["chain","__proto__",0,0,0,null,1,3,["C16"],[]]')])assert.throws(()=>B.open(bad));
match(B.open('#rain/pair').id,'pair');
match(B.open('#anything').cfg.scene,'intro');
const intro=doTrace('intro');
match(results(intro),[[10,16,1,1,3,72],[10,9,2,0,1,72],[10,9,1,1,2,72],[13,9,1,0,1,72]]);
match(results(doTrace('intro','alt')),[[10,13,1,1,3,72],[10,9,1,0,1,72],[10,9,1,1,2,72],[13,9,1,0,1,72]]);
match(results(doTrace('rain')).map(r=>r[0]),[107,51,63,51]);
match(results(doTrace('night')).map(r=>r.slice(0,2)),[[16,16],[9,10],[13,10],[9,12]]);
match(results(doTrace('start')).map(r=>r[5]),[67,67,67,69]);
match(results(doTrace('start','alt')).map(r=>r[5]),[67,67,67,67]);
const control=T.control(intro.cfg,intro.line);
match(outcome(control),[10,9,1,0,1,72]);
match(control.state.powers.length,0);
match(T.control({...intro.cfg,inHand:true},intro.line),null);
const onlyNight=T.control({...intro.cfg,night:true},intro.line);
match(outcome(onlyNight),[10,9,1,0,1,72]);
match(T.advance(onlyNight,{type:'end',name:'收笔'}).state.strength,2);
const original=results(intro);
intro.undo();match(intro.line.length,2);intro.redo();match(results(intro),original);intro.go(1);match(intro.page.knot,'爪');
intro.redo();intro.redo();intro.set('night',true);
match(results(intro).map(r=>r[1]),[22,9,15,9]);
intro.set('night',false);match(results(intro),original);
intro.set('plus',true);intro.set('twin',true);roundtrip(intro);
for(const mode of lanes){
 const u=one(mode,'B01 B02 C16 C01 U04',{night:true});
 u.end();match([u.page.knot,u.page.strength],['爪',0]);
 const early=one(mode,'C16 B01 B02 C16 C01 U04',{inHand:true});
 act(early,'C16');act(early,'R26');
 match([early.page.opened,T.pendingSeal(early.here),early.here.state.flags.freeKind??null],[1,null,null]);
 early.end();match(early.page.knot,'翼');
 if(mode==='live')match(LiuEngine.dragonForecast(early.here.state),{hit:3,block:2});
 else match(LabEngine.dragonForecast(early.here.state),{hit:0,block:0});
 const auto=one(mode,'R14 B01 B02 C01 U03 C03 C06 B01 B02 U10');
 act(auto,'R14');assert(auto.page.pending);
 choices(auto,'all');
 match([auto.page.opened,auto.page.lastCard.id,auto.page.finish,auto.page.total.plays],[1,'R14','翼',3]);
 if(mode==='chain')match([auto.page.knot,auto.here.state.flags.linksMade],['翼',1]);
 if(mode==='borrow')match(auto.here.state.flags.freeKind,'攻击');
 if(mode==='pair')match(auto.here.state.flags.waitingFor,'攻击');
 roundtrip(auto);
 const repeat=one(mode,'R23 U07 C16 B01 B02 C01 C03 B03 U17 C16');
 act(repeat,'R23');act(repeat,'C16');repeat.end();choices(repeat,'skip');
 assert(repeat.page.hand.some(c=>c.id==='U07'&&c.carried));
 act(repeat,'U07');match([repeat.page.opened,repeat.page.stats.plays],[2,2]);
 match(repeat.here.path.at(-1).events.filter(e=>e.type==='play').map(e=>e.mode),['manual','replay']);
 match(repeat.here.path.at(-1).events.filter(e=>e.type==='response').length,1);roundtrip(repeat);
 const paid=one(mode,'B01 B02 C16 C01 U04',{inHand:true});
 act(paid,'R26');match([paid.page.energy,paid.page.opened,paid.page.finish],[0,0,'爪']);
}
for(const plus of flags){
 const b=one('chain','B03 C16 B04 B01 B02 C03 C01 U17',{plus,night:true,energy:6});
 act(b,'B03');match([b.page.knot,b.page.finish,b.page.response],['翼','翼','续写']);
 act(b,'C16');match([b.page.block,b.page.response,b.page.knot],[11,'续写','翼']);
 act(b,'B04');match([b.page.finish,b.page.knot],['爪',plus?'爪':null]);
 act(b,'B01');match(b.page.opened,plus?4:3);b.end();
 match([b.page.strength,b.page.knot,b.here.state.flags.linksMade],[2,'爪',undefined]);
 const alt=one('chain','C13 B01 B02 C01 U10 C17 B02',{plus:false});
 act(alt,'C13');assert(alt.page.pending);match(alt.here.state.flags.linksMade,undefined);
 const id=alt.page.pending.options.find(c=>c.id===(plus?'B01':'B02')).uid;
 alt.choose([id]);match([alt.page.finish,alt.page.knot,alt.here.stats.draw],[plus?'爪':'翼',plus?'爪':'翼',2]);roundtrip(alt);
 const r=one('borrow','C16 R03 C03 U04 U10 B01 C01 C17 C03',{plus,knot:'翼'});
 act(r,'C16');match(r.page.hand.find(c=>c.id==='R03').cost,'X');
 match(r.page.hand.find(c=>c.id==='U04').cost,0);
 act(r,'R03');match([r.here.state.flags.freeKind,r.page.energy],['攻击',0]);
 act(r,'C03');match([r.here.state.flags.freeKind,r.here.stats.saved,r.here.stats.draw],[null,0,plus?1:0]);
 const d=one('borrow','C16 U10 B01 B02 C03 B03 C01 U01',{plus,knot:'翼'});
 act(d,'C16');act(d,'U10');
 match([d.page.energy,d.here.stats.saved,d.here.stats.draw],[3,1,plus?1:0]);
 const t=one('pair','C16 B02 B01 C01 U04 C01 C03 B04 C16',{plus,night:true,twin:true});
 act(t,'C16');match([t.page.opened,t.page.energy,t.page.block,t.here.stats.draw,t.here.state.flags.waitingFor],[1,4,10,plus?2:1,'攻击']);
 act(t,'B02');match(t.page.opened,1);
 act(t,'B01');match([t.page.opened,t.page.total.damage,t.page.hand.filter(c=>c.id==='T01').length,T.pendingSeal(t.here)],[2,plus?14:10,1,null]);
 act(t,'C01');match(t.page.opened,2);t.end();match(t.page.strength,2);roundtrip(t);
}
const pivot=one('chain','C16 C03 C01 R01 B02 C01 B04 C17 U16',{energy:6,night:true});
act(pivot,'C16');act(pivot,'C03');act(pivot,'C01');
match([pivot.page.pivots,pivot.page.continues,pivot.page.block],[2,1,16]);act(pivot,'R01');
match(pivot.here.path.at(-1).events.filter(e=>e.type==='hit'&&e.source==='万籁俱寂').length,2);
match(pivot.page.block,24);pivot.end();match(pivot.page.strength,2);
const late=one('chain','B01 C16 C03 C16 B02 B04 C17',{night:true});
act(late,'B01');act(late,'C16');match(late.page.response,'转意');late.end();match(late.page.strength,2);
const slow=one('borrow','C16 B01 B02 B01 C01 U04',{knot:'爪'});
act(slow,'C16');slow.end();match(slow.here.state.flags.freeKind,undefined);
const split=one('borrow','C16 U04 C04 C16 C17 B01 B02 C01',{knot:'翼'});
act(split,'C16');act(split,'U04');act(split,'C04');assert(!split.here.stop);
match(split.lanes.live.stop?.at,3);match(split.lanes.live.at,2);roundtrip(split);
split.id='live';split.go(2);assert(!split.here.stop);act(split,'C17');match(split.back.length,0);roundtrip(split);

// Deterministic scenario matrix. Four legitimate divergences are expected:
// the upgraded pair draws an extra card in climb + claw and draws C16 too early.
for(const [key,scene] of Object.entries(T.scenes))if(scene.demo)
 for(const plus of flags)for(const night of flags)for(const twin of flags)
 for(const knot of ['爪','翼',null])for(const take of ['demo','alt']){
   const cfg={...T.trialSettings(key),plus,night,twin,knot};
   const b=new B(cfg),demo=b.sample(take);
   assert.equal(demo.list.length,scene[take].length,key+'/'+take);
   for(const a of demo.list)b.add(a,true);
   for(const id of lanes){
     const l=b.lanes[id];validate(l);
     if(l.stop){assert(key==='climb'&&take==='demo'&&id==='pair'&&plus&&knot==='爪');eq(l.stop,{at:4,name:'贴地',reason:'没有贴地'});divergent++;}
   }
   roundtrip(b);cases++;
 }
match(cases,336);match(divergent,4);
// Exercise normal and upgraded versions of every card in every lane.
// Resolve both ordinary and nested interactions and verify replay invariants.
for(const c of CARDS)for(const plus of flags)for(const id of lanes){
 const cfg={energy:6,night:true,twin:true,knot:plus?'翼':'爪'};
 const tail='B01 B02 C16 C03 U04 C17 B01 U10 B03 B04 C16 C01 C06';
 const b=c.id==='R26'?one(id,tail,{...cfg,inHand:true,plus}):one(id,c.id+(plus?'+':'')+' '+tail,cfg);
 assert.equal(b.page.hand[0].id,c.id);
 b.act(b.page.hand[0].uid);choices(b,'all');validate(b.here);
 if(b.page.ally){b.add({type:'ally',name:'伙伴追击'});choices(b);}
 if(b.page.status==='playing'){b.end();choices(b,'all');}
 validate(b.here);roundtrip(b);coverage++;
}
match(coverage,744);
// Manual target + a second choice. Hash must roundtrip through suspended commands.
const multiple=B.open('#rain/borrow');
act(multiple,'C03');assert.equal(multiple.page.pending.kind,'target');roundtrip(multiple);multiple.choose([1]);roundtrip(multiple);
const pending=one('pair','C13 B03 C16 B01 C01 U10 B02 C17');
act(pending,'C13');roundtrip(pending);
const held=pending.page;
assert.throws(()=>pending.choose([4321098]));match(pending.page,held);
pending.choose([]);roundtrip(pending);
// Play through full battles with no AI peeking at future draws.
let games=0,totalTurns=0,wins=0,losses=0;
for(const id of lanes)for(const key of Object.keys(T.scenes))for(const plus of flags){
 const b=new B({...T.trialSettings(key),plus},id);
 for(let i=0;i<160&&b.page.status==='playing';i++){
   const v=b.page,c=v.hand.find(c=>c.playable);
   if(c)b.act(c.uid);else b.end();
   choices(b,'first');validate(b.here);
 }
 assert.notEqual(b.page.status,'playing',id+':'+key);
 if(b.page.status==='won')wins++;else losses++;
 totalTurns+=b.page.turn;games++;
 assert.throws(()=>b.end());roundtrip(b);
}
// Copying a trial must preserve its fork even when a toggle removes a
// generated scale everywhere. Restore the toggle and the old turn must return.
let switchChecks=0;
for(const key of Object.keys(T.scenes))for(const id of lanes)for(const plus of flags) {
 const b=new B({...T.trialSettings(key),plus,twin:true},id);
 for(let i=0;i<30&&b.page.status==='playing';i++){
   if(b.page.pending){const p=b.page.pending;b.choose(p.options.slice(0,p.min).map(c=>c.uid));continue;}
   const c=b.page.hand.find(c=>c.playable);if(c)b.act(c.uid);else b.end();
 }
 const before=b.here.state;
 for(const key of ['plus','night','twin']){
    b.set(key,!b.cfg[key]);roundtrip(b);
    b.set(key,!b.cfg[key]);eq(b.here.state,before);switchChecks++;
 }
}
const switches=B.open('#start/pair');
switches.act(1);switches.set('plus',true);
match(switches.page.powers.find(c=>c.id==='R26').plus,true);
switches.act(2);switches.set('night',false);switches.end();switches.set('twin',true);
roundtrip(switches);
match(switchChecks,192);
match(games,64);match(JSON.stringify(CARDS),intact,'shipped cards must be immutable');
console.log('CHECK_OK',JSON.stringify({basics,scripted_orders:cases,expected_divergences:divergent,variants_tested:coverage,full_battles:games,total_turns:totalTurns,switch_checks:switchChecks,replay_roundtrips:replayed}));
