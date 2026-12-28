'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=path.resolve(process.argv[2]||path.join(__dirname,'../../银结双相'));
new Function(require('./ink.cjs')(fs.readFileSync(path.join(base,'src/rules.js'),'utf8')))();
require(path.join(base,'src/cards.js'));
const e=LabEngine;
function start(knot,hand,n=1,energy=3,powers=['R26']){
 const s=e.create(CARDS,{variant:'silk',powers,relics:['L01'],energy,deck:hand.split(' '),seed:812,shuffle:false,knot,potions:[],enemies:Array.from({length:n},()=>({hp:500,intents:[{damage:0}]}))});
 s.inkTest='breath';s.byCost=true;s.breathDamage=6;
 return s;
}
function play(s,key){
 const c=e.view(s).hand.find(c=>c.id===key&&c.playable);
 assert.ok(c,'unplayable: '+key);
 return e.step(s,{type:'play',uid:c.uid,target:c.target==='enemy'?0:null});
}
function stop(s){
 const end=e.step(s,{type:'end'});
 const d=end.events.filter(a=>a.source==='龙息'&&a.type==='hit').reduce((z,a)=>z+a.amount,0);
 return {d,end};
}
function order(s,seq){return seq.split(' ').reduce(play,s)}
const high='B04 C19 C16 B01 B02 C03 B03 B01 B02 C01';
for(let n=1;n<=3;n++){
 const a=stop(order(start('翼',high,n),'B04 C19 C16')),b=stop(order(start('翼',high,n),'C16 B04 C19'));
 assert.equal(a.d,18*n);assert.equal(b.d,12*n);assert.equal(e.view(a.end).hand.length,5);assert.equal(e.view(b.end).hand.length,6);
 assert.equal(a.end.knot,'翼');assert.equal(b.end.knot,'翼');
 assert.equal(stop(a.end).d,0);
}
assert.equal(stop(play(start(null,high),'C19')).d,0);
assert.equal(stop(play(start('爪','R03 B01 B02 B03 C01 C03'),'R03')).d,18);
const free=start('翼','B04 U10 C16 C03 B03 B01 B02 C01');
const discount=play(free,'B04');
const gcd=e.view(discount).hand.find(c=>c.id==='U10');
assert.ok(gcd.cost<3);
assert.equal(stop(play(discount,'U10')).d,6*(1+gcd.cost));
const a=order(start('翼',high,1,3,[]),'B04 C19 C16');assert.equal(stop(a).d,0);
const b=order(start('翼','R26 B04 C19 C16 B01 B02 C03 B03 B01 B02 C01',1,6,[]),'R26 B04 C19 C16');assert.equal(stop(b).d,18);
console.log('OK. 1–3 targets, no previous seal, empty turn, later turn, variable energy, discounts, absent and newly played form.');
