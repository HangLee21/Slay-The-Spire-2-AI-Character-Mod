'use strict';
// 每个方案都从同一组真实训练场配置取序。题解只在“看牌序”后显示，不参与结算。
(() => {
 const goals={mixed:'打 10，挡住 12',swarm:'击倒三只 6 血木偶',guard:'挡住 16',burst:'打出 19 点伤害',blind:'禁抽，打 10 挡 12'};
 const titles={D2:'开信刀',D4:'小银秤与受伤'};
 const label=(db,id)=>id==='skip'?'跳过':id==='INJURY'?'受伤':db.cards.find(c=>c.id===id)?.name||id;
 function args(db,raw={}){
   const {count,first,candidates,fields}=db.hands;
   const pack=raw.pack==='D4'?'D4':'D2';
   const seed=Number(raw.seed),goal=fields.includes(raw.goal)?raw.goal:'mixed';
   return {pack,seed:Number.isSafeInteger(seed)&&seed>=first&&seed<first+count?seed:first,goal,
     reward:candidates.includes(raw.reward)?raw.reward:'C07'};
 }
 function make(db,r){
   const p=args(db,r),deck=db.decks.find(d=>d.id===p.pack),E=globalThis.LiuEngine;
   const v=E.view(E.create(db.cards,{deck,seed:p.seed}));
   const sequence=[...v.hand,...v.draw].map(c=>c.id+(c.plus?'+':''));
   const fifth=sequence[4];if(p.reward!=='skip')sequence.splice(4,0,p.reward);
   const crowd=p.goal==='swarm',guard=p.goal==='guard';
   return {key:'custom',deck:sequence,seed:p.seed,relics:v.relics,shuffle:false,potions:[],
      maxPlays:db.hands.max,noDraw:p.goal==='blind',enemies:crowd?3:[{hp:200,intents:[{damage:guard?16:12}]}],
      enemyHp:crowd?6:200,comparison:p,original:fifth};
 }
 function check(view,p){
   const e=view.enemies[0],damage=view.enemies.reduce((t,x)=>t+x.maxHp-x.hp,0);
   const left=view.enemies.filter(x=>x.hp>0).length;
   const safe=view.block>=e.intent.total;
   const success=p.goal==='swarm'?!left:p.goal==='burst'?damage>=19:p.goal==='guard'?safe:damage>=10&&safe;
   return {ok:!!(success&&!view.pending&&view.turn===1),damage,left,block:view.block,incoming:e.intent.total};
 }
 function line(db,p){
   const h=db.hands;return h.lines[p.pack][p.seed-h.first][h.candidates.indexOf(p.reward)][h.fields.indexOf(p.goal)];
 }
 function tally(db,p){
   const h=db.hands,k=h.fields.indexOf(p.goal),base=h.candidates.indexOf('skip'),seq=h.lines[p.pack];
   return h.candidates.map((id,i)=>{
     let total=0,gain=0,loss=0;
     for(const offer of seq){
       const yes=Boolean(offer[i][k]),control=Boolean(offer[base][k]);
       total+=+yes;gain+=+(yes&&!control);loss+=+(!yes&&control);
     }
     return {id,total,gain,loss,here:!!seq[p.seed-h.first][i][k]};
   });
 }
 function proof(s){
   return s?s.split(' ').map(token=>{
      const [,id,materials]=token.match(/^([A-Z]\d+)(?:\(([^)]+)\))?$/);
      return {id,choose:materials==null?null:materials==='跳过'?[]:materials.split('+')};
   }):[];
 }
 function recipe(db,s){
   return proof(s).map(a=>label(db,a.id)+(a.choose?'（'+(a.choose.map(x=>label(db,x)).join('、')||'不选')+'）':'')).join(' → ');
 }
 function attach({db,esc,pop,close,newRun,from}){
   const el=document.getElementById('pickBar'),head=document.getElementById('pickCells'),
       row=document.getElementById('pickOptions'),note=document.getElementById('pickClue');
   let p=args(db,{pack:from.get('pick'),seed:from.get('seed'),goal:from.get('goal'),reward:from.get('take')});
   let config,revealed=false;
   const name=id=>esc(label(db,id));
   const href=()=>('#'+new URLSearchParams({pick:p.pack,goal:p.goal,seed:p.seed,take:p.reward})).replaceAll('+','%20');
   const left=()=>p.seed-db.hands.first;
   const opt=(values,sel)=>values.map(([k,v])=>'<option value="'+k+'" '+(String(sel)===String(k)?'selected':'')+'>'+esc(v)+'</option>').join('');
   const select=(key,title,values,sel)=>'<select aria-label="'+title+'" data-key="'+key+'">'+opt(values,sel)+'</select>';
   const ready=()=>{
      config=make(db,p);revealed=false;
      const h=db.hands;
      head.innerHTML=select('pack','比较用的牌组',Object.entries(titles).map(([k,v])=>[k,k+' · '+v]),p.pack)+
       select('goal','这手的目标',Object.entries(goals),p.goal)+
       '<div class="pick-numbers"><button aria-label="上一手" data-hop="-1">‹</button>'+
       select('seed','固定牌序',Array.from({length:h.count},(_,i)=>[i+h.first,'第 '+(i+1)+' 手']),p.seed)+
       '<button aria-label="下一手" data-hop="1">›</button></div>'+
       '<button data-cardinal="hints" aria-pressed="false">看牌序</button><button class="sample-more" data-cardinal="table">看 96 手</button>';
      row.innerHTML='<span>第五张</span>'+h.candidates.map(k=>'<button data-reward="'+k+'" aria-pressed="'+(p.reward===k)+'">'+
        (k==='skip'?'跳过 · '+name(config.original):'<img src="art/cards/'+k+'.png" alt="">'+name(k))+'</button>').join('');
      note.hidden=true;note.replaceChildren();el.hidden=false;
      try{history.replaceState(null,'',href())}catch{} // 部分本地文件浏览器禁止更新地址。
      newRun(config)
   };
   function change(patch){
      close();p=args(db,{...p,...patch});ready()
   }
   function clue(){
      revealed=!revealed;note.hidden=!revealed;
      const control=head.querySelector('[data-cardinal="hints"]');
      control.setAttribute('aria-pressed',String(revealed));control.textContent=revealed?'收起牌序':'看牌序';
      const s=line(db,p);
      note.textContent=s?'一种走法　'+recipe(db,s)+(p.goal==='swarm'?'。单攻选最靠前的存活木偶。':''):'这组牌在四张内没找到解。可以换第五张，或换一个目标。'
   }
   function table(){
     const stats=tally(db,p),n=db.hands.count;
     const comment=p.goal==='mixed'?(p.pack==='D2'?'已经有开信刀，差的常是把第三张技能塞进 3 费里。试试零费的贴地。':'受伤可以交给抖落。要补伤害时，试试削鳞，两片落鳞进消耗堆，旧誓就能多打一段。'):
       p.goal==='swarm'?'这里的三只木偶各有 6 点生命。绕梁一段就够了，起手能否拿到比触发第二段更要紧。':
       p.goal==='blind'?'手牌里的受伤仍然可以消耗。抽不到牌时，留意打出技能的次数和消耗触发的格挡。':
       p.goal==='guard'?'虚弱能让 16 降成 12。目标是这一击不掉血，只要挡住变化后的伤害就算过关。':
       '只看这一回合能打多少。也可以保留第五张，看看它是否比新拿的牌更适合这道题。';
     pop('同样的 96 手，换第五张', '<p class="small">'+p.pack+' · '+titles[p.pack]+'　/　'+goals[p.goal]+'　/　第 '+(left()+1)+' 手</p>'+
       '<p class="pick-comment">'+comment+'</p>'+
       '<div class="pick-grid"><div class="pick-legend"><span>点击换牌</span><span>本手</span><span>有解手数</span><span>新增 / 失去</span></div>'+
       stats.map(r=>'<button class="pick-stat" data-try="'+r.id+'" aria-pressed="'+(r.id===p.reward)+'">'+
          '<span>'+(r.id==='skip'?'':('<img src="art/cards/'+r.id+'.png" alt="">'))+name(r.id)+'</span>'+
          '<span class="'+(r.here?'teal':'')+'">'+(r.here?'有解':'—')+'</span><span><i><i style="width:'+100*r.total/n+'%"></i></i><b>'+r.total+'</b></span>'+
          '<span>'+(r.id==='skip'?'基准':'+'+r.gain+' / −'+r.loss)+'</span></button>').join('')+'</div>'+
       '<p class="pick-about">每次只换第五张。跳过会保留原来的'+name(config.original)+'，拿牌则把它放回牌顶。每个方案从同一批牌序开始，限首轮 3 费、最多打 4 张，空结、无药水，能看抽牌堆顺序。</p>'+
       '<p class="pick-about">左边的加号表示原本无解、换牌后有解的手数。右边的减号表示原本有解、换牌后失去的手数。横条只回答这道题，不能用它预测通关率。</p>'+
       '<div class="buttons"><button data-act="close">回到这手</button><button data-locate="gain">找一手拿牌能救的</button><button data-locate="loss">找一手跳过更好的</button></div><p class="small" id="pickReply" role="status"></p>');
     const sheet=document.getElementById('sheet');
     for(const b of sheet.querySelectorAll('[data-try]'))b.onclick=()=>change({reward:b.dataset.try});
     for(const b of sheet.querySelectorAll('[data-locate]'))b.onclick=()=>{
       const loss=b.dataset.locate==='loss';
       const rewards=p.reward==='skip'?db.hands.candidates.slice(1):[p.reward];
       for(let i=1;i<=n;++i){
           const seed=db.hands.first+(i+left())%n;
           const ctrl=!!line(db,{...p,seed,reward:'skip'});
           if(ctrl!==loss)continue;
           for(const reward of rewards)if(!!line(db,{...p,seed,reward})!==ctrl){
             change({seed,reward});return
           }
       }
       document.getElementById('pickReply').textContent='这 96 手里没有符合条件的对照。可以换一张牌再找。'
     }
   }
   function help(){
     pop('这张要拿吗？','<div class="text"><p class="tint">'+p.pack+' · '+titles[p.pack]+'　'+goals[p.goal]+'</p><p>固定前四张，点上方的小卡图换第五张。原来的牌会被放到抽牌堆顶。「跳过」能让原牌回到手里。切换题目或牌组会从头起手。</p>'+
     '<p>你有 3 费，最多打 4 张。达到目标就能停手。撤回、重来和看牌堆都可用。数字键可打牌，E 打开对照表。想看一种可行的出牌顺序，点「看牌序」。</p>'+
     '<p>表中把原来能解的、后来新解的和因为换牌失去的手数分开列。点一行就能试那一张。还可以找一手只有拿这张才比跳过好的，或找相反的例子。</p>'+
     '<p>例如第 1 手选 D2，拿削鳞，再把目标换到禁抽，能打满吗？第 3 手选 D4，拿抖落，想想要不要留下手里的受伤。</p>'+
     '<p><a class="teal" href="留白-战斗演练.html">转去自由练习 ↗</a></p></div>')
   }
   function guidance(v){
     if(v.pending)return '先完成上面的选择。';
     const r=check(v,p);
     return (r.ok?'<b class="teal">达成</b>　':'')+(p.goal==='swarm'?'击倒 '+(3-r.left)+' / 3 只':
      (p.goal==='guard'?'':'伤害 <b>'+r.damage+'</b> / '+(p.goal==='burst'?19:10))+
      (p.goal==='burst'?'':'　格挡 <b>'+r.block+'</b> / '+r.incoming))+'　打出 '+v.stats.plays+' / '+db.hands.max+' 张'
   }
   function outcome(v){
     return '<h2>三只都倒了</h2><p>打出 '+v.stats.plays+' 张，剩余 '+v.energy+' 能量。</p><div class="buttons"><button data-act="undo">撤回</button><button data-act="again">再试</button><button data-act="compare" class="primary">看 96 手</button></div>'
   }
   el.addEventListener('change',e=>{
     const key=e.target.dataset.key;if(!key)return;change({[key]:e.target.value});
     head.querySelector('[data-key="'+key+'"]').focus({preventScroll:true})
   });
   el.addEventListener('click',e=>{
     const b=e.target.closest('button');if(!b)return;
     if(b.dataset.reward){
       change({reward:b.dataset.reward});row.querySelector('[data-reward="'+p.reward+'"]').focus({preventScroll:true})
     } else if(b.dataset.hop){
       const h=db.hands;change({seed:(left()+h.count+Number(b.dataset.hop))%h.count+h.first});
       head.querySelector('[data-hop="'+b.dataset.hop+'"]').focus({preventScroll:true})
     } else if(b.dataset.cardinal==='hints')clue();
     else if(b.dataset.cardinal==='table')table()
   });
   return {ready,table,help,guidance,outcome,title:()=>p.pack+' · '+(p.reward==='skip'?'跳过':'拿'+name(p.reward))};
 }
 globalThis.LiuPicks=Object.freeze({args,make,check,line,proof,recipe,tally,attach});
})();
