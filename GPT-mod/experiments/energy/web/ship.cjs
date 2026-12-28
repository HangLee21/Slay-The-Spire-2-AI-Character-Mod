'use strict';
const {read,home,root,out,silver,dir,D,pool,source,check}=require('./source.cjs');
const fs=require('node:fs'),p=require('node:path'),assert=require('node:assert/strict');
const dest=p.join(out,'换气试打');
check();
const last=(id,path='a',opts={})=>D.tally(D.example({...D.config(id),...opts},path).at(-1));
assert.equal(pool.length,93);
assert.deepEqual(pool.filter(c=>c.pool==='衍生').map(x=>x.id),['T01']);
assert.equal(pool.filter(c=>c.pool!=='衍生').length,92);
const base=JSON.parse(read(p.join(root,'design/data/cards.json')));
assert.deepEqual(pool.filter((c,i)=>JSON.stringify(c)!==JSON.stringify(base[i])).map(x=>x.id),['C17','U26']);
for(const [id,a,b] of [['bridge',[0,8,24],[0,11,12]],['near',[3,3,0],[4,0,0]],['material',[0,8,6],[0,5,12]],['distinct',[0,0,15],[0,9,5]],['start',[1,8,0],[0,0,0]]]){
 for(const [which,stats] of [['a',a],['b',b]]){
   const {v}=last(id,which);
   assert.deepEqual([v.energy,v.block,v.total.damage],stats,id+which)
 }
}
assert.equal(last('near','a',{plus:true}).v.energy,4);
assert.equal(last('near').v.hand.find(x=>x.id==='C17').playable,false);
for(const [id,piece] of [['lock','C17'],['letter','U26']]){
 assert.match(last(id).v.hand.find(x=>x.id===piece).reason,/本回合已经打出过这张牌/);
}
for(const plus of [true,false])assert.equal(last('keep','a',{plus}).v.hand.some(x=>x.id==='U26'),plus);
assert.equal(last('dragon','a').next,18);assert.equal(last('dragon','b').next,12);
const d=JSON.parse(read(p.join(dir,'study','配对试算.json')));
assert.equal(d.seeds,192); assert.equal(d.attack.length,8);
const rows=Object.entries({plain:'混合',scale:'落鳞高费',cheap:'低费'}).map(([k,label])=>{
 const cells=['C17','C17+','U26','U26+'].map(slot=>{
   const data=d.table[k][slot].now;
   if(slot.startsWith('C17'))assert.equal(data.sum.paidBlock,data.sum.plays*(slot==='C17'?4:3));
   assert.equal(Number((100*data.sum.repeat/d.seeds).toFixed(1)),data.repeatPct);
   return '<td title="'+data.sum.repeat+' / '+d.seeds+'">'+data.repeatPct.toFixed(1)+'%</td>'
 });
 return '<tr><th scope="row">'+label+'</th>'+cells.join('')+'</tr>'
}).join('');
const study='<details><summary>8 回合内，有多少场能用同一张牌回能至少两次？</summary>'+
 '<p>每组 192 场。每副固定 17 张，另放 1 张待测牌，轮换起手与抽牌顺序。下表为同一张牌至少在两个不同回合成功回能的场次占比。</p>'+
 '<div class="compare"><table><thead><tr><th>牌组</th><th>换气</th><th>换气+</th><th>换鳞</th><th>换鳞+</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
 '<p>采用六瓣结、每轮 3 费、5 抽，优先保命。这里统计的是固定出牌策略下的复用率。数字会随牌组和打法变化，不能直接推算实战胜率。</p></details>';
const art=(...parts)=>p.join(root,'art',...parts);
const files={beforeFist:p.join(dir,'art','B01-first.png'),knot:p.join(silver,'画稿','knot.png'),claw:p.join(silver,'画稿','claw.png'),wing:p.join(silver,'画稿','wing.png'),WOUND:art('ailments','Wound.png')};
for(const key of ['B01','B02']){files[key]=p.join(dir,'art',key+'.png'); files['old'+key]=art('cards',key+'.png')}
for(const id of new Set([...Object.values(D.cases).flatMap(x=>x.deck.split(' ')),'R11','T01'])){
 files[id]??=art('cards',id+'.png')
}
const pictures={};
for(const [key,path] of Object.entries(files)){
 const png=fs.readFileSync(path);
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 pictures[key]=png.toString('base64')
}
const css=home('style.css')+'\n.compare{overflow:auto}.compare table{width:min(660px,100%);border-collapse:collapse;background:#272638}.compare td,.compare th{padding:8px 10px;text-align:right;border-bottom:1px solid var(--line);font-weight:400}.compare th:first-child{text-align:left}.compare thead th{color:var(--cream)}.compare td:nth-child(odd){color:var(--teal)}@media(max-width:520px){.compare td,.compare th{font-size:12px;padding:8px 4px}}';
const items={css,study,core:source,pics:JSON.stringify(pictures),ui:home('ui.js')};
for(const key of ['core','ui']){assert.ok(!/<\/script/i.test(items[key]));new Function(items[key])}
const html=home('desk.html').replace(/\{\{(\w+)\}\}/g,(_,k)=>{assert.equal(typeof items[k],'string',k);return items[k]});
assert.ok(!/\{\{(css|core|ui|pics|study)\}\}/.test(html));
assert.ok(!/https?:\/\/|src\s*=\s*["'](?!data:|blob:)|<iframe\b/i.test(html));
fs.mkdirSync(dest,{recursive:true});const f=p.join(dest,'换气与换鳞.html');fs.writeFileSync(f,html,'utf8');
console.log('Standalone page',Object.keys(files).length,'embedded pictures,',fs.statSync(f).size,'bytes.');

