// Era 2 invariants. These exercise the actual reader's random state, history and editable table.
'use strict';
const assert=require('node:assert/strict');
const D=require('../web/engine.js'),T=require('../web/table.js');
const cs=require('../design/卡牌设计稿.json'), presets=require('../design/decks.json');
const live=s=>s.status==='playing';
const at=(s,key,target)=>assert(D.play(s,s.hand.indexOf(key),target),key);
const open=(hand,relics=['L01'],stage=3)=>D.start(cs,{deck:[...hand,...D.starter],opening:hand,stage,relics});
const make=id=>T.make(cs,presets.find(d=>d.id===id));
const same=assert.deepEqual;
function check(s){
  const normalize=k=>k==='T01+'?'T01':k;
  const all=[...s.hand,...s.discard,...s.exhaust,...s.powerCards,...s.draw];
  same(all.map(normalize).sort(),[...s.deck,...s.created].map(normalize).sort());
  assert(s.stats.watchHits<=s.turn&&s.stats.secondEnergy<=s.turn&&s.stats.songs<=s.turn);
  assert(s.stats.sung<=s.stats.songs*2);
  assert(s.hand.length<=10&&s.hp>=0&&s.energy>=0&&[0,1,2].includes(s.tick));
  if(s.firstDiscard>=0) assert(s.discard[s.firstDiscard]);
}
// The user-facing fork is derived from paid actions, not pre-granted powers.
{
  const t=make('song'), raw=JSON.stringify(t.state);
  same([t.cursor,t.state.turn,t.state.hp,t.state.block,t.state.energy,t.state.tick],[4,2,60,20,1,2]);
  same(t.state.hand,['U15','C17','B01']);
  assert(t.step('end'));
  same([t.state.enemies[0].hp,t.state.hand.length,t.state.waitTurns],[21,9,1]);
  assert(t.undo());assert.equal(JSON.stringify(t.state),raw);
  assert(t.step('B01'));assert(!t.redo());
  same([t.state.enemies[0].hp,t.state.nextDraw,t.state.stats.songs,t.state.stats.watchHits],[20,2,1,1]);
  t.step('end');same([t.state.hand.length,t.state.waitTurns],[7,0]);
  t.undo();t.undo();t.step('C17');
  same([t.state.enemies[0].hp,t.state.block,t.state.nextDraw],[26,27,2]);
  t.rewind();assert(!t.undo());same(t.state.hand[0],'R26');
}
// Two different On Time types, three appointments. The starter table does not trigger twice.
{
  const t=make('twice');
  for(const id of ['R24+','C01','R05','B01'])assert(t.step(id));
  const s=t.state;
  same([s.block,s.energy,s.stats.watchBlock,s.stats.replayBlock,s.stats.secondEnergy],[19,2,5,5,1]);
  s.tick=2;at(s,'C18');
  same([s.block,s.dates,s.stats.watchHits,s.stats.replayHits,s.stats.secondEnergy],[21,3,1,1,1]);
  check(s);
}
{
  const s=open(['C01','C01','C05','C01','B01'],['L01','L02']);
  s.powers.R24=1;
  for(const k of ['C01','C01','C05','C01','B01'])at(s,k);
  same([s.stats.watchDamage,s.stats.replayDamage,s.stats.returns,s.hand],[4,4,1,['C01']]);
  check(s);
}
// The first actual card is returned before the song, never the topmost substitute.
{
  const t=make('guest');
  for(const id of ['C14','B02','B01'])assert(t.step(id));
  same([t.state.block,t.state.hand,t.state.stats.sung],[9,['U15','C18','C14'],2]);
  t.undo();t.undo();t.undo();
  for(const id of ['B02','C14','B01'])assert(t.step(id));
  same([t.state.block,t.state.hand,t.state.stats.sung],[5,['U15','C18','B02'],1]);
  const s=open(['C01','U11','C12'],['L02']);at(s,'C01');at(s,'U11');
  s.draw=[];at(s,'C12');
  assert.equal(s.stats.returns,0,'a shuffled card is not an invitation');
  const full=open(['C01','C01','U11'],['L02']);
  at(full,'C01');at(full,'C01');
  while(full.hand.length<10)full.hand.push('B01');
  full.draw=['B02'];at(full,'U11');
  same([full.stats.watchDraw,full.stats.returns,full.hand.length],[1,0,10]);
}
// A generated sign is not played. Cash In spends exactly one, base before upgraded.
{
  const s=open(['T01+','R15','T01','C19','B01']);
  s.powers={U31:5,U34:2,A02:1};
  at(s,'R15');
  same([s.energy,s.nextDraw,s.cashed,s.signed,s.str,s.exhaust,s.tick],[4,2,1,0,1,['T01','R15'],1]);
  assert(s.hand.includes('T01+')); assert.equal(s.enemies[0].hp,72);
  at(s,'C19');same([s.cashed,s.str,s.block,s.hand.length],[2,2,20,3]);
  check(s);
}
{
  const s=open(['T01+','U06','B04','C01','R05']);
  at(s,'T01+');at(s,'C01');at(s,'U06');
  same([s.nextDraw,s.exhaust,s.hand.at(-1)],[2,['U06'],'T01+']);check(s);
  const a=open(['B04','C16','U20']);
  at(a,'B04');at(a,'C16');assert.equal(a.hand.at(-1),'T01+');at(a,'T01+');same(a.nextDraw,2);check(a);
}
// A single play can trigger the held chorus and its own Waiting from R25, never twice on one card.
{
  const s=open(['U15','C17','C14','R18','U25']);
  s.powers={R26:13,R25:1,R23:2,U30:1,U33:4};s.tick=2;s.energy=9;
  at(s,'U15');
  same([s.enemies[0].hp,s.block,s.nextDraw,s.nextBlock,s.stats.songs,s.stats.sung,s.stats.spoken],
       [40,4,2,0,1,2,1]);
  at(s,'C17');same(s.nextDraw,2);
  at(s,'C14');same(s.tick,2);
  assert.equal(D.previewEnd(s).nextBlock,12);D.end(s);
  same([s.energy,s.block,s.waitTurns],[6,12,1]);check(s);
}
{
  const s=open(['U28','C01','C17','U25','R18']);
  s.powers={U30:1,U33:6,R23:2};s.tick=2;at(s,'U28');at(s,'C01');
  const end=D.previewEnd(s);same([end.count,end.nextDraw,end.block,end.nextEnergy,end.nextBlock],[3,2,11,1,12]);
  D.end(s);same([s.waitTurns,s.block,s.energy,s.dim],[0,12,4,false]);check(s);
}
// The nightingale reads the current hand, including a card pulled back by a paid U03.
{
  const s=open(['U03','T01','B02','B01','B02']);
  s.powers.R26=5;s.tick=2;
  s.discard=['R18','C14+','B01'];
  at(s,'U03');
  same([s.stats.sung,s.nextBlock,s.block,s.hand.at(-1),s.exhaust],[1,0,6,'C14+',['T01']]);
  const b=open(['R26','U15','C14','B01']);b.tick=2;at(b,'R26');
  same([b.stats.songs,b.enemies[0].hp,b.stats.watchDraw],[0,72,1]);
}
// Values are based on the state before play. Single hits and conditional soft control.
{
  const s=open(['U17','C15']);at(s,'U17');at(s,'C15');
  same([s.enemies[0].hp,s.enemies[0].vuln],[44,3]);
  const w=open(['C03','C03','C15']);
  at(w,'C03');at(w,'C03');same([w.tick,w.enemies[0].weak],[2,1]);
  const g=open(['C10','R11','U15','C17','C14']);g.dex=3;g.str=3;g.waitTurns=99;
  at(g,'C10');at(g,'R11');same([g.block,g.enemies[0].hp],[14,45]);
  const a=open(['R19'],[],2); at(a,'R19',1);
  same(a.enemies.map(e=>[e.weak,e.vuln]),[[2,0],[0,2]]);
  const b=open(['R19'],[]);at(b,'R19');same(b.enemies[0].weak,0);
  const c=open(['R13+','R13','B02'],[],2);c.energy=6;
  at(c,'R13+',1);at(c,'R13',1);D.end(c);
  same([c.hp,c.enemies[1].hp,c.enemies[1].block,c.enemies[1].intent.damage,c.enemies[1].suspended],[61,20,4,6,false]);
}
// Exercise the whole pocket builder, alternate watches, undo and divergent histories.
let steps=0,roundtrips=0;
for(const scene of [...presets,...cs.map(c=>T.pocket(cs,c.id))]){
  for (const plus of [false,true])for(const relics of [[],['L01'],['L02','L04'],['L01','L03']]){
    const t=T.make(cs,scene,{plus,relics});
    let moves=0;
    while(live(t.state)&&t.state.turn<=6&&moves++<75){
      const s=t.state, snapshot=JSON.stringify(s), choices=[];
      const end=D.previewEnd(s);
      for(let i=0;i<s.hand.length;i++){
        const p=D.preview(s,i);if(p.playable)choices.push(i);
      }
      assert.equal(JSON.stringify(s),snapshot);
      const chosen=moves===1&&choices.includes(0)?0:choices.length?choices[(steps+3)%choices.length]:'end';
      assert(t.step(chosen));
      check(t.state);steps++;
      if (chosen==='end'){
        same(t.state.hp,s.hp-end.lost);
        same(t.state.enemies.map((e,i)=>s.enemies[i].hp-e.hp),end.damage);
      }
      if(moves%3===1){
        const post=JSON.stringify(t.state);
        assert(t.undo());assert.equal(JSON.stringify(t.state),snapshot);
        assert(t.redo());assert.equal(JSON.stringify(t.state),post);roundtrips++;
      }
    }
  }
}
console.log('TABLE_OK',presets.length,'scenarios',cs.length,'pocket cards',steps,'actions',roundtrips,'roundtrips');
