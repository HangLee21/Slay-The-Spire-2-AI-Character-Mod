const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const [prev,output]=process.argv.slice(2);
const read=s=>fs.readFileSync(s,'utf8').replace(/^\uFEFF/,'');
const local=f=>read(path.join(__dirname,f)),base=f=>read(path.join(prev,f));
const engine=require('./ink.cjs')(base('src/rules.js')),cards=base('src/cards.js'),model=local('model.js'),view=local('panel.js');
new Function(engine)();new Function(cards)();new Function(model)();new Function(view);
const four=JSON.parse(local('four.json')),six=JSON.parse(local('results.json')),control=JSON.parse(local('audit.json'));
const byCost=JSON.parse(local('paid.json')),natural=JSON.parse(local('natural.json')),policy=JSON.parse(local('sensitivity.json'));
assert.equal(natural.seeds,256);assert.equal(policy.seeds,256);
for(const k of ['slow','mixed','thick','light']) {assert.deepEqual(natural.table[k].breath.turns.map(t=>t.d),policy.table.free[k].breath);assert.deepEqual(natural.table[k].breath.turns.map(t=>t.cast),natural.table[k].silk.turns.map(t=>t.cast));}
let record={},tests=0;
for(const [n,set] of [[4,four],[6,six],[-6,byCost]]){
 assert.equal(set.seeds,256);assert.equal(set.rounds,8);
 record[n]={decks:set.decks,table:{}};
 for(const [k,t] of Object.entries(set.table)){
  const mix=record[n].table[k]={};
  for(const method of ['silk','breath']){
    Object.keys(t[method].gain).forEach(f=>{
      const av=a=>a.ts.slice(1).reduce((acc,x)=>acc+x[f],0)/7;
      assert.ok(Math.abs(av(t[method])-av(t.base)-t[method].gain[f])<.00051);
    });
    mix[method]={gain:Object.fromEntries(Object.keys(t[method].gain).map(f=>[f,t[method].long[f]-t.base.long[f]]))};
  }
  assert.deepEqual(t.silk.gain,four.table[k].silk.gain);
  assert.ok(Math.abs((t.breath.long.d-t.breath.long.burst)-(four.table[k].breath.long.d-four.table[k].breath.long.burst))<1e-6);
  for(const tag of ['draw','b','h','opened'])assert.equal(t.breath.long[tag],four.table[k].breath.long[tag]);
  assert.ok(Math.abs(six.table[k].breath.long.burst*2 - four.table[k].breath.long.burst*3)<.0001);
 }
}
const D=InkDesk;
function test(id,knot,damage,seq,night=false){
 const l=D.simulate(id,knot,damage,seq,night).breath;
 assert(!l.blocked,[id,knot,seq,l.blocked].join('-'));
 assert(l.lit.length<=2&&new Set(l.lit).size===l.lit.length);
 assert.equal(l.final,l.s.total.damage+l.blast);
 if(damage>0)assert.equal(l.blast,l.lit.length*damage);else assert.equal(l.blast%6,0);
 assert.equal(l.v.opened,seq.length-Number(knot===null&&seq.length>0));
 assert(l.v.energy>=0&&l.v.hand.length<=10);tests++;
 return l;
}
for(const [id,def] of Object.entries(D.scenes)){
 for(const d of [4,6,-6])for(const opt of [null,'爪','翼'])for(const night of [false,true]){
  for(const pick of ['a','b']){
   const steps=D.route(id,opt,pick);
   for(let q=0;q<=steps.length;q++)test(id,opt,d,steps.slice(0,q),night);
  }
 }
}
const rows=[];
for(const def of ['a','b']){
 const t=test('reverse','翼',4,D.scenes.reverse[def]);rows.push([t.blast,t.v.block,t.draw]);
}
assert.deepEqual(rows,[[8,16,1],[4,16,0]]);
const z=test('twin','翼',4,['B02','T01']);assert.equal(z.v.block,12);assert(!z.v.hand.some(c=>c.id==='T01'));
const once=test('small','爪',4,D.scenes.small.a);assert.equal(once.draw,2);assert.equal(once.v.opened,3);assert(!once.v.hand.some(c=>c.id==='C03'));
const w=test('wall','爪',4,D.scenes.wall.a);assert.deepEqual([w.v.block,w.blast,w.draw],[19,8,1]);
const high=test('high','翼',-6,D.scenes.high.a), padded=test('high','翼',-6,D.scenes.high.b);
assert.deepEqual([high.v.block,high.draw,high.blast,high.nextHand],[32,1,18,5]);
assert.deepEqual([padded.v.block,padded.draw,padded.blast,padded.nextHand],[32,1,12,6]);
console.log('High order',high.v.block,high.blast,'or',padded.v.block,padded.blast);
let data={};for(const id of ['C19','B01','B02','B03','B04','T01','C03','C16','C01','R26','knot','claw','wing']){
 data[id]='data:image/png;base64,'+fs.readFileSync(path.join(prev,'画稿',id+'.png')).toString('base64');
}
const parts={engine,cards,model,view,natural:JSON.stringify(natural),policy:JSON.stringify(policy),control:JSON.stringify(control),images:JSON.stringify(data),record:JSON.stringify(record),css:local('desk.css')};
const html=local('desk.html').replace(/\{\{(\w+)\}\}/g,(_,k)=>{assert(parts[k]);return parts[k]});
assert(!html.match(/\b(?:https?:\/\/|fetch\(|XMLHttpRequest|localStorage\b)/));
assert.equal((html.match(/<\/script>/g)||[]).length,5);
fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,'双结吐息.html'),html);
console.log('passed',tests,'sequences and states',rows,'bytes',Buffer.byteLength(html));

