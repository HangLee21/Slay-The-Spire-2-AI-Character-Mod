/* 纸船试航。原型采用固定节点，让两次试航可以只改一个选择。 */
(function () {
 'use strict';
 const routes={
   swarm:{name:'追回三封信',description:'三只纸鸥，各有 6 点生命。试着首回合一口气清场。',goal:'首轮清场'},
   kill:{name:'赶上末班船',description:'一只纸鸥，19 点生命。试着第一回合就把它拦下。',goal:'首轮打 19'},
   guard:{name:'守住船票',description:'一只纸鸥，38 点生命。它第一轮要打 12，试着在第一轮叠够 12 点格挡。',goal:'首轮挡 12'}
 };
 const gifts={
   tooth:{name:'古老牙齿',owner:'欧洛巴斯',who:'OROBAS'},
   touch:{name:'欧洛巴斯之触',owner:'欧洛巴斯',who:'OROBAS'},
   tome:{name:'尘封魔典',owner:'达弗',who:'DARV'}
 };
 const pools={
   first:['C02','C08','C16'],second:['U02','U03','U23'],third:['R01','R09','R20'],
   market:['L03','L05','L09']
 };
 const actNames=['码头石阶','摆渡船','灯塔之顶'];
 const at=(str)=>str.replace(/\+$/,'');
 const hasPlus=str=>str.endsWith('+')?'+':'';
 const copy=a=>JSON.parse(JSON.stringify(a));
 function check(ok,why='现在不能这样选。'){if(!ok)throw Error(why)}
 function create(decks,seed=8,gift='tooth'){
   const start=decks.find(p=>p.id==='D1');
   check(start&&Array.isArray(start.cards),'需要 D1 的牌组。');
   check(Number.isSafeInteger(seed)&&seed>=0&&seed<=9999999,'种子为 0 到 9999999 之间的整数。');
   check(Object.hasOwn(gifts,gift),'请选择一项先古演练。');
   return {phase:'port',part:0,seed,gift,route:'',hp:55,maxHp:72,deck:start.cards.slice(),relics:['L01'],
     potions:[],ticket:'none',branch:'',target:null,record:[],fights:[],reward:null,result:null}
 }
 function targets(t,which=t.branch){
    return t.deck.map((id,n)=>({id,n})).filter(({id})=>{
       if(which==='forge')return !hasPlus(id);
       if(which==='S01')return t.maxHp>4;
       if(which==='S02')return ['B01','B02'].includes(at(id));
       return false
    })
 }
 function present(t){
   const index=t.deck.findIndex(k=>at(k)==='B04');
   const substitute=(t.gift==='tooth'&&index<0);
   const kind=substitute?'touch':t.gift;
   return {kind,substitute,index,...gifts[kind],card:kind==='tooth'?'A01'+hasPlus(t.deck[index]):kind==='tome'?'A02+':null}
 }
 function formation(t){
   const mk=(name,hp,pattern)=>({name,hp,intents:pattern.map(a=>({damage:a[0],hits:a[1]||1}))});
   if(t.part===0){
     if(t.route==='swarm')return [mk('左纸鸥',6,[[4],[3],[2,2]]),mk('中纸鸥',6,[[2,2],[3],[4]]),mk('右纸鸥',6,[[6],[3],[4]])];
     if(t.route==='kill')return [mk('快递鸥',19,[[9],[4,2],[11]])];
     return [mk('守桥鸥',38,[[12],[4,2],[10]])]
   }
   if(t.part===1)return [mk('船头浮标',23,[[6],[3,2],[8],[4]]),mk('船尾浮标',24,[[3,2],[9],[4],[6]])];
   return [mk('守灯钟偶',94,[[9],[4,3],[16],[3,2],[6,2]])]
 }
 function prepare(t){
   check(t.phase==='fight');
   return {
     key:'trip',part:t.part,deck:t.deck.slice(),seed:t.seed+t.part*3037,
     hp:t.hp,maxHp:t.maxHp,shuffle:true,energy:3,enemies:formation(t),relics:t.relics.slice(),
     potions:t.potions.slice(),art:['gull','buoy','bell'][t.part],back:['quay','deck','beacon'][t.part]
   }
 }
 function step(input,cmd){
   check(cmd&&typeof cmd.type==='string');const t=copy(input),id=cmd.id,n=cmd.n;
   const p=t.phase;
   if(p==='port'&&cmd.type==='path'){
      check(Object.hasOwn(routes,id)); t.route=id;t.phase='first';return t
   }
   if(Object.hasOwn(pools,p)&&cmd.type==='get'){
      check(id==='skip'||pools[p].includes(id));
      if(p==='first')t.reward=id;
      if(id!=='skip'){if(p==='market')t.relics.push(id);else t.deck.push(id)}
      t.record.push({phase:p,id});
      t.phase=({first:'fight',second:'letter',market:'fight',third:'camp'})[p];
      if(p==='market')t.potions.push('P01');
      if(p==='third'&&t.ticket==='front'){
         const amount=Math.min(8,t.maxHp-t.hp);
         t.hp+=amount;t.ticket='back';t.ticketHeal=amount;
         t.relics=t.relics.filter(r=>r!=='L10')
      }
      return t
   }
   if(p==='letter'&&cmd.type==='answer'){
     check(['S01','S02','S03'].includes(id));t.branch=id;
     if(id==='S03'){
       t.ticket='front';t.relics.push('L10');t.phase='letterEnd';
       t.record.push({phase:p,id})
     }else{check(targets(t).length);t.phase='letterPick'}
     return t
   }
   if(p==='letterPick'&&cmd.type==='pick'){
     check(targets(t).some(o=>o.n===n));
     const was=t.deck[n]; t.target={n,was};
     if(t.branch==='S01'){
       t.deck.splice(n,1);t.maxHp-=4;t.hp=Math.min(t.hp,t.maxHp)
     }else{
       t.deck[n]=(at(was)==='B01'?'B03':'B04')+hasPlus(was);
       t.target.now=t.deck[n]
     }
     t.record.push({phase:'letter',id:t.branch,...t.target});t.phase='letterEnd';return t
   }
   if(p==='letterEnd'&&cmd.type==='next'){t.phase='market';return t}
   if(p==='camp'&&cmd.type==='camp'){
      if(id==='forge'){check(targets(t,'forge').length);t.phase='forge'}
      else{
        check(id==='rest');const amount=Math.min(18,t.maxHp-t.hp);t.hp+=amount;
        t.record.push({phase:p,id,amount});t.phase='ancient'
      }
      return t
   }
   if(p==='forge'&&cmd.type==='pick'){
     check(targets(t,'forge').some(o=>o.n===n));t.deck[n]+='+';
     t.record.push({phase:p,id:t.deck[n],n});t.phase='ancient';return t
   }
   if(p==='ancient'&&cmd.type==='gift'){
     const g=present(t);check(id==='take'||id==='skip');
     if(id==='take'){
        if(g.kind==='tooth')t.deck[g.index]=g.card;
        if(g.kind==='tome')t.deck.push(g.card);
        if(g.kind==='touch'){
          check(t.relics.includes('L01'));t.relics[t.relics.indexOf('L01')]='L02'
        }
     }
     t.record.push({phase:p,id:id==='take'?g.kind:'skip',name:g.name});t.phase='fight';return t
   }
   if(p==='fight'&&cmd.type==='win'){
     const a=cmd.battle;
     check(a.status==='won'&&a.hp>0&&a.hp<=t.hp&&a.maxHp===t.maxHp,'赢下这一场后再继续。');
     const paid=t.potions.slice();
     for(const k of a.potions){const i=paid.indexOf(k.id);check(i>=0);paid.splice(i,1)}
     const targets=formation(t);
     check(a.enemies.length===targets.length&&a.enemies.every((e,i)=>e.hp===0&&e.maxHp===targets[i].hp&&e.name===targets[i].name),'战斗和当前航程不符。');
     check(a.total.damage===targets.reduce((s,z)=>s+z.hp,0)&&a.seed===t.seed+t.part*3037,'请使用本场的结算。');
     check(a.relics.length===t.relics.length&&a.relics.every((id,i)=>id===t.relics[i]));
     // 只核对随身牌。当前试航只会临时生成落鳞和书中回声，不把它们带到下一场。
     const pool=[...a.hand,...a.draw,...a.discard,...a.exhaust,...a.powers]
       .filter(c=>!c.echo&&c.id!=='T01').flatMap(c=>Array(c.value||1).fill(c.id+(c.plus?'+':''))).sort();
     check(pool.length===t.deck.length&&t.deck.slice().sort().every((k,i)=>pool[i]===k),'请使用这副牌的结算。');
     if(t.part===0)t.result=t.route==='guard'?cmd.peak>=12:a.turn===1;
     t.fights.push({part:t.part,turn:a.turn,hp:a.hp,loss:t.hp-a.hp,damage:a.total.damage,plays:a.total.plays});
     t.hp=a.hp;t.potions=a.potions.map(k=>k.id);
     if(t.part===2)t.phase='finish';
     else{t.part++;t.phase=t.part===1?'second':'third'}
     return t
   }
   throw Error('这一步已经结束。')
 }
 globalThis.LiuVoyage=Object.freeze({create,step,prepare,targets,present,formation,routes,pools,gifts,actNames});
})();
