'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
require('./engine.js');require('./voyage.js');require('./replay.js');
const db=Object.fromEntries(['sail','cards','decks'].map(k=>[k,require('../data/'+k+'.json')]));
const E=globalThis.LiuEngine,Q=globalThis.LiuVoyage;
const {frames,parts}=globalThis.LiuReplay.build(db);
const copy=x=>JSON.parse(JSON.stringify(x));
assert.deepEqual(parts,[2,8,22]);
assert.equal(frames.length,46);
assert.equal(frames.reduce((a,f)=>a+f.ms,0),141000);
assert.deepEqual(frames,globalThis.LiuReplay.build(copy(db)).frames);
let plays=0,steps=0;
for(const [n,f] of frames.entries()){
   assert.ok(f.caption&&f.note&&!f.caption.includes('undefined'));
   if(f.badge)assert.ok(fs.existsSync(path.join(__dirname,'..','..','art',f.badge+'.png')),f.badge);
   const g=frames[n+1];
   if(!g){assert.equal(f.voyage.phase,'finish');break}
   assert.ok(f.match&&f.cmd);
   if(f.battle){
      assert.equal(f.voyage.phase,'fight');
      const v=E.view(f.battle);
      assert.deepEqual(f.opts,Q.prepare(f.voyage));
      if(f.cmd.type!=='win'){
         if(f.cmd.type==='play'){
           assert.ok(v.hand.some(c=>c.uid===f.cmd.uid&&c.playable));
           plays++;
         }
         if(f.cmd.type==='potion')assert.equal(v.potions[0].id,'P01');
         const a=E.step(copy(f.battle),f.cmd);
         a.peak=Math.max(f.battle.peak||0,a.turn===1?a.block:0);
         assert.deepEqual(a,g.battle);
         assert.deepEqual(g.previous,f.previous.concat(f.battle));
         steps++;
      }else{
         assert.equal(v.status,'won');assert.deepEqual(v,f.cmd.battle);
         assert.deepEqual(g.voyage,Q.step(copy(f.voyage),f.cmd));
         assert.deepEqual(g.trail,[]);
         assert.deepEqual(g.previous,[]);
      }
   }else{
     assert.deepEqual(g.voyage,Q.step(copy(f.voyage),f.cmd));
     assert.deepEqual(g.trail,f.trail.concat(f.voyage));
     if(g.battle)assert.deepEqual(g.battle,E.create(db.cards,Q.prepare(g.voyage)))
   }
}
assert.deepEqual([steps,plays],[32,25]);
assert.deepEqual(frames.at(-1).voyage.fights.map(f=>[f.turn,f.hp,f.loss,f.damage,f.plays]),db.sail.expected);
// 正在把信递给她。接手时改选「去海边」，不污染原始航记，也能重选前一间房。
const mail=frames.find(f=>f.voyage.phase==='letter');
const pick=Q.step(mail.voyage,{type:'answer',id:'S01'});
const gone=Q.step(pick,{type:'pick',n:pick.deck.indexOf('B04')});
assert.equal(gone.maxHp,68);assert.equal(Q.present(gone).kind,'touch');
assert.ok(mail.voyage.deck.includes('B04'));
assert.equal(mail.trail.at(-1).phase,'second');
const fork=frames[9];
const switched=E.step(fork.battle,{...fork.cmd,target:0});
assert.deepEqual(E.view(switched).enemies.map(e=>e.hp),[11,18]);
assert.deepEqual(E.view(frames[10].battle).enemies.map(e=>e.hp),[17,12]);
assert.deepEqual(frames[10].previous.at(-1),fork.battle);
const afterPotion=frames[36];
assert.equal(E.view(afterPotion.previous.at(-1)).potions[0].id,'P01');
assert.equal(E.view(afterPotion.battle).potions.length,0);
const bad=copy(db);bad.sail.tapes[0][0]='A02+';
assert.throws(()=>LiuReplay.build(bad),/航记不匹配/);
console.log('逐步演示通过。46 个停靠位置，32 次战斗操作，25 张牌。试过改来信、切目标和回到喝药前。');
