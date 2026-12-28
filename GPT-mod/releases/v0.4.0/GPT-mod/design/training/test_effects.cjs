'use strict';
const assert=require('node:assert/strict');
require('./engine.js');require('./effects.js');
const cards=require('../data/cards.json'),book=require('../data/power_hints.json'),by=Object.fromEntries(cards.map(c=>[c.id,c]));
const powers=cards.filter(c=>c.type==='能力').map(c=>c.id);
const samples=['U28','U29','U30','U31','U32','U33','U34','U35','R18','R19','R20','R21','R22','R23','R24','R25','R26','A02','M04'];
assert.deepEqual([...powers].sort(),[...samples].sort());
const zhs=require('../../prototype/Localization/zhs/powers.json');
const E=globalThis.LiuEngine,L=globalThis.LiuEffects;
let n=0;
for(const id of samples){
 for(const [normal,plus] of [[1,0],[0,1],[1,1],[2,3]]){
   const s=E.create(cards,{deck:['B01','B02'],powers:[...Array(normal).fill(id),...Array(plus).fill(id+'+')]});
   const v=E.view(s);
   const m=L.summarize(v.powers,book,by,E.dragonForecast(s));
   assert.equal(m.length,1);
   const a=m[0];
   assert.equal(a.count,normal+plus);assert.equal(a.plus,plus);
   assert.ok(!/[{}]|NaN|undefined/.test(a.text));
   assert.equal(book[id].text,zhs['LIUBAI-AURA_'+id+'.smartDescription']);
   if(normal===1&&plus===1){
    if(id==='U29')assert.match(a.text,/获得9点格挡。每回合最多触发3次/);
    if(id==='U30')assert.match(a.text,/首次主动丢弃手牌时，抽5张牌/);
    if(id==='U35')assert.match(a.text,/12点伤害。.*获得10点格挡/);
    if(id==='R20')assert.match(a.text,/收笔时获得2点力量，若本回合续写过则改为5点。转意时获得15点格挡/);
    if(id==='R26'){
      assert.deepEqual(book.R26.InkValue,[3,4]);
      assert.deepEqual(book.R26.InkOther,[2,3]);
      assert.equal(a.text,book.R26.text.replace('{InkValue}','7').replace('{InkOther}','5'));
    }
    if(id==='U34')assert.match(a.text,/回合开始时.*3张落鳞/);
    if(id==='M04')assert.match(a.text,/队友各获得14点格挡/);
    if(id==='R24')assert.match(a.text,/22点伤害，并获得2点能量/);
   }
   ++n;
 }
}
// 同样是普通和升级各一层，后者在第一次解结后才入场。
let state=E.create(cards,{deck:['C16','R26+'],powers:['R26'],relics:[],knot:'翼',shuffle:false});
for(const uid of state.hand)state=E.step(state,{type:'play',uid});
const [shape]=L.summarize(E.view(state).powers,book,by,E.dragonForecast(state));
assert.deepEqual([shape.count,shape.plus],[2,1]);
assert.equal(shape.text,book.R26.text.replace('{InkValue}','10').replace('{InkOther}','7'));
console.log('持续效果提示通过 · '+n+' 组普通、升级及混合层，对齐 19 种游戏状态文本。')
