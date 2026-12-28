// Compare an opening copy in hand with an identical ordinary deck, 8 rounds.
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),seeds=256,rounds=8,mode=process.argv[3];
assert.ok(['four','results','paid'].includes(mode));
const byCost=mode==='paid',points=mode==='four'?4:6;
const order=mode==='results'?'slow,mixed,light,basic,expensive,thick,mixedT,lightT,mixedN,lightN':'slow,mixed,thick,light,basic,expensive,mixedT,lightT,mixedN,lightN';
const old=JSON.parse(fs.readFileSync(path.join(root,'校验','同局试打.json'),'utf8'));
const sample=fs.readFileSync(path.join(root,'校验','bench.cjs'),'utf8');
const source=fs.readFileSync(path.join(root,'src','rules.js'),'utf8');
const activeCode=require('./ink.cjs')(source);new Function(activeCode)();
for(const name of ['cards','trial','session'])require(path.join(root,'src',name+'.js'));
for(const card of CARDS)if(card.id==='R26')card.keywords=['虚无'];
const decks={...old.decks};decks.expensive='B01 B02 B03 B04 C01 C06 C08 C10 C19 U04 U10 U17';
decks.thick=Array(2).fill(decks.mixed).join(' ');
decks.slow='B01 B01 B02 B02 B02 B02 B03 B04 C01 C05 C06 C08 C10 C12 C12 C16 C19 C19 C20 C20 U04 U10 U16 U16 U17 U17 U19 U19 U27 R11';
assert.equal(decks.slow.split(' ').length,30);
const roll=sample.slice(sample.indexOf('let deck=decks'),sample.indexOf('if(cast&&mode'));
const shuffle=new Function('decks','kind','seed',roll+';return deck;');
function go(kind,seed,method,twin=false,night=false){
 const e=method==='base'?LiuEngine:LabEngine;
 const deck=shuffle(decks,kind,seed);
 if(method!=='base')deck.unshift('R26');
 let s=e.create(CARDS,{variant:'silk',deck,seed,shuffle:false,relics:[twin?'L02':'L01'],powers:night?['R20']:[],energy:3,potions:[],enemies:[{hp:50000,intents:[12,14,16,18,20,20,22,24].map(damage=>({damage}))}],knot:null,maxHp:500,hp:500});
 if(!['base','silk'].includes(method)){s.inkTest=method;s.byCost=byCost;s.breathDamage=points;}
 let turns=[];
 for(let i=0;i<rounds;i++){
   const r={d:0,b:0,draw:0,opened:0,paid:0,h:0,plays:0,twocolor:0,twoanswers:0,burst:0,claw:0,wing:0};
   let pivot=0,write=0,expected=0;
   const startDam=s.total.damage,health=s.hp;
   while(s.status==='playing'){
    assert.ok(!s.pending);const v=e.view(s),h=v.hand.filter(c=>c.playable);
    if(!h.length)break;
    assert.ok(r.plays<40);
    const pref=s.block<v.enemies[0].intent.total?'技能':'攻击';
    const c=h.find(c=>c.id==='R26')||h.find(c=>!c.cost&&c.type===pref)||h.find(c=>!c.cost)||h.find(c=>c.type===pref)||h[0];
    s=e.step(s,{type:'play',uid:c.uid,target:c.target==='enemy'?0:null});
    r.plays++;
    for(const a of s.events){
      if(a.type==='breathing'&&a.fresh)expected+=points*(byCost?s.events.find(x=>x.type==='play').paid:1);
      if(a.type==='draw')r.draw++;
      if(a.type==='block')r.b+=a.amount;
      if(a.type==='response'){r.opened++;if(a.knot==='翼')r.wing=1;else r.claw=1;if(a.name==='转意')pivot++;else write++}
    }
   }
   r.twocolor=+(r.wing&&r.claw);r.twoanswers=+(pivot>0&&write>0);
   s=e.step(s,{type:'end'});assert.equal(s.status,'playing');
   r.d=s.total.damage-startDam;r.h=health-s.hp;r.burst=s.events.filter(a=>a.type==='hit'&&a.source==='龙息').reduce((a,e)=>a+e.amount,0);
   if(method==='breath')assert.equal(r.burst,expected);
   if(method==='dial')assert.equal(r.burst,points*(Number(!!pivot)+Number(!!write)));
   turns.push(r);
 }
 return turns;
}
const avg=arr=>Object.fromEntries(Object.keys(arr[0]).map(f=>[f,arr.reduce((v,r)=>v+r[f],0)/arr.length]));
const diff=(one,b)=>Object.fromEntries(Object.keys(one).map(k=>[k,+(one[k]-b[k]).toFixed(3)]));
const stats={decks,seeds,rounds,table:{}};
for(let deck of order.split(',')){
 const res=stats.table[deck]={};
 const twin=deck.endsWith('T'),night=deck.endsWith('N');
 const k=deck.replace(/[TN]$/,'');
 for(const m of (mode==='results'?['base','silk','breath','dial']:['base','silk','breath'])){
  const runs=Array.from({length:seeds},(_,i)=>go(k,i+1,m,twin,night));
  const ts=Array.from({length:rounds},(_,i)=>avg(runs.map(z=>z[i])));
  const early=avg(ts.slice(1,4)),long=avg(ts.slice(1)),pay=avg(ts),data={early,long,pay,ts};
  if(!twin&&!night&&old.paid[k]&&seeds===256&&['base','silk'].includes(m)){
   const total=old.paid[k][m][3];
   for(const [x,y] of [['d','damage'],['draw','draws'],['opened','opened'],['h','lost']])assert.ok(Math.abs(total[y]-ts.slice(0,4).reduce((a,v)=>a+v[x],0))<.002, k+' '+m+' '+x);
  }
  if(m!=='base'){
   data.gain=diff(long,res.base.long);data.gain3=diff(early,res.base.early);
   
   console.log(deck,m,['d','b','draw','opened','h','twocolor','twoanswers','burst'].map(key=>data.gain[key].toFixed(2)).join('/'));
  }
  res[m]=data;
 }
 fs.writeFileSync(path.join(__dirname,mode+'.json'),JSON.stringify(stats,null,2));
}

