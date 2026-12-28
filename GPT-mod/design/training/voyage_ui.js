/* 在本地串起三个木偶战斗，中途决策和本场命令分开撤回。 */
(function(){
 'use strict';
 function attach({db,esc,by,it,itemName,nameOf,newRun,pop,close,notify}){
  const Q=window.LiuVoyage, $=s=>document.querySelector(s), h=$('#port'),game=$('#fight'), memo=[];
  const track=location.hash.slice(1),incoming=new URLSearchParams(track);
  const seed=/^\d{1,7}$/.test(incoming.get('seed')||'')?Number(incoming.get('seed')):8;
  let t=Q.create(db.decks,seed,Object.hasOwn(Q.gifts,incoming.get('gift'))?incoming.get('gift'):'tooth');
  const labels={first:'石阶前',second:'船舷边',market:'铺子里',third:'篝火前',forge:'锻造',ancient:'先古礼物',camp:'篝火',letter:'墙缝里的信'};
  const phaseNames={port:'启程',first:'拿第一张牌',fight:'练习',second:'第二次拿牌',letter:'来信',letterPick:'选牌',letterEnd:'回信',market:'临水小铺',third:'第三次拿牌',camp:'营火',forge:'锻造',ancient:'先古礼物',finish:'回到港口'};
  const opt=(type,id,body,cl='',off=false)=>'<button class="'+cl+'" data-voyage="'+type+'" data-key="'+id+'" '+(off?'disabled':'')+'>'+body+'</button>';
  const para=(p,cls='')=>'<p class="'+cls+'">'+p+'</p>';
  const tag=(id,label=itemName(id))=>'<span class="belonging"><img src="art/items/'+id+'.png" alt="">'+esc(label)+'</span>';
  const journal=a=>{
     if(a.id==='skip')return '跳过';
     if(a.phase==='letter'){
       if(a.id==='S01')return '移除'+nameOf(a.was)+'，最大生命 −4';
       if(a.id==='S02')return nameOf(a.was)+' → '+nameOf(a.now);
       return '拿到半张船票'
     }
     if(a.id==='rest')return '休息，回复 '+a.amount+' 点生命';
     return a.name||it[a.id]?.name||nameOf(a.id)
  };
  function records(){
    return '<ol class="road-book">'+t.record.map(a=>'<li><small>'+labels[a.phase]+'</small><b>'+esc(journal(a))+'</b></li>').join('')+'</ol>'
  }
  function deckRows(){
    const ids=t.deck;
    return '<div class="bag-cards">'+ids.map((k,i)=>{
      const row=by[k.slice(0,3)],up=k.endsWith('+');
      return '<a href="留白-卡面集.html#'+row.id+'" target="_blank" rel="noopener"><img src="art/cards/'+row.id+'.png" loading="lazy" alt=""><div><b>'+(i+1)+' · '+esc(nameOf(k))+'</b><p>'+esc(up?row.plus:row.text)+'</p></div></a>'
    }).join('')+'</div>'
  }
  const report=()=>'<div class="trip-fights">'+t.fights.map(r=>'<span><b>'+Q.actNames[r.part]+'</b> '+r.turn+' 回合 · '+r.plays+' 张牌 · 掉 '+r.loss+' 血</span>').join('')+'</div>';
  function bag(live=null){
    const hp=live?live.hp:t.hp,pots=live?live.potions.map(i=>i.id):t.potions;
    pop('试航行囊 · '+t.deck.length+' 张','<div class="text">'+
    para('生命 '+hp+' / '+t.maxHp+'　·　种子 '+t.seed+'　·　'+(t.route?Q.routes[t.route].name:'尚未启航'),'small')+
    '<div class="belongings">'+[...t.relics,...pots].map(k=>tag(k)).join('')+'</div>'+
    (t.ticket==='back'?para('船票已经翻面，回复了 '+t.ticketHeal+' 点生命。','small'):'')+
    (t.fights.length?report():'')+
    (t.record.length?records():'')+
    (t.phase==='fight'&&memo.length?'<div class="buttons">'+opt('back','','回到战前重选')+'<span class="small">本场进度会重置。</span></div>':'')+
    '<h3>携带的牌</h3>'+para('按入组顺序排列。点开任意一张可查看原画和搭档。','small')+deckRows()+'</div>')
  }
  const stage=(title,desc,body,art,alt='')=>(
    '<div class="trip-plate '+(art?'split':'wide')+'">'+
    (art?'<div class="panorama"><img src="art/'+art+'.png" alt="'+esc(alt)+'"></div>':'')+
    '<div class="trip-copy"><h2>'+esc(title)+'</h2>'+(desc?para(desc,'trip-lead'):'')+body+'</div></div>'
  );
  function port(){
    const routes=Object.entries(Q.routes).map(([k,x])=>opt('path',k,'<b>'+esc(x.name)+'</b><span>'+esc(x.description)+'</span>','voyage-option')).join('');
    return stage('暮色里的渡口','暗港的信鸥飞错了方向。趁潮水还没涨，去灯塔把它们带回来。',
      '<div class="trip-choices">'+routes+'</div>'+
      '<details class="trip-details"><summary>调整种子和先古演练</summary><div class="trip-settings"><label>种子<input id="tripSeed" type="number" min="0" max="9999999" step="1" required value="'+t.seed+'"></label>'+
      '<label>本次演练<select id="tripGift">'+Object.entries(Q.gifts).map(([k,v])=>'<option value="'+k+'" '+(t.gift===k?'selected':'')+'>'+v.name+'</option>').join('')+'</select></label></div>'+
      para('每次只试其中一份。先古的奖励顺序和概率由正式游戏决定。','small')+'</details>'+
      para('从 D1 的 14 张牌和 55 点生命出发。三场练习串起拿牌、来信和先古礼物。只要赢下战斗就能继续，首轮目标额外记在航记里。','small explanation'),
      'world/select','留白在渡口等你')
  }
  function probability(){
     return '<details class="trip-details"><summary>想先看 5 张起手的达标率？</summary><div class="odds">'+
       db.opening.rewards.map(r=>'<span>'+r.name+' <b>'+((100*r[t.route])/r.hands).toFixed(1)+'%</b><small>'+r[t.route]+' / '+r.hands+'</small></span>').join('')+
       '</div>'+para('穷举 D1 的五张首手，允许按当前目标选最好的出牌顺序。已知首轮的达标率不能代替整场胜率。','small')+'</details>'
  }
  function pickCard(k,text=''){
    const a=by[k.slice(0,3)],up=k.endsWith('+');
    return '<img src="art/cards/'+a.id+'.png" alt="">'+
      '<span class="trip-cap"><b class="'+(up?'teal':'')+'">'+esc(nameOf(k))+'</b><small>'+(up?a.costPlus:a.cost)+' 费 · '+a.type+'</small></span>'+
      '<span class="trip-rule">'+esc(up?a.plus:a.text)+'</span>'+(text?'<span class="trip-reason">'+esc(text)+'</span>':'')
  }
  function draft(){
    const why={C02:'三只纸鸥各有 6 点生命。省下的能量还可以用来防守。',C08:'贴地、落鳞和侧身都能把它变成 19 点单体伤害。',C16:'先挡 4 点，仍有 3 费可以分配。',U02:'先打落鳞，再打绕梁，能多扫一遍。',U03:'先用侧身挡住，已有的格挡能在同一回合补单体伤害。',U23:'吃落鳞换新牌。那片鳞提供的 3 点格挡也就没了。',R01:'这轮先转意，后面的大攻击也能带来防守。',R09:'手里塞满低费牌时，留给换骨，还是先打出去？',R20:'想多打一会儿，就让前面几轮的起手帮你积累优势。'};
    const cards=Q.pools[t.phase].map(k=>opt('get',k,pickCard(k,why[k]),'trip-card')).join('');
    const [title,intro]=({
      first:['拿一张，还是跳过？',Q.routes[t.route].description],
      second:['浮标成对出现','下一场船头和船尾各有一个浮标，分别是 23 血和 24 血，开场合计打 12。先前的牌能和哪一张配起来？'],
      third:['灯塔上有人等你','最后的钟偶有 94 点生命，第一轮打 9，第二轮是 4 点三连击，第三轮打 16。还有一次营火行动。']
    })[t.phase];
    return stage(title,intro,'<div class="draft">'+cards+'</div><div class="trip-foot">'+opt('get','skip','跳过，保留 '+t.deck.length+' 张')+
       (t.phase==='first'?probability():'<span class="small">每一轮都可以不拿牌。</span>')+'</div>')
  }
  function letter(){
    const l=db.lore;
    return stage(l.title,esc(l.text),'<div class="trip-choices">'+l.choices.map(c=>opt('answer',c.id,'<b>'+esc(c.branch)+'</b><span>'+esc(c.effect)+'</span>','voyage-option',c.id!=='S03'&&!Q.targets(t,c.id).length)).join('')+'</div>',
       'story/E00','留白从袖子里抖出一叠未写完的信')
  }
  function arrange(forge=false){
     const which=forge?'forge':t.branch,items=Q.targets(t,which);
     const story=db.lore.choices.find(c=>c.id===which);
     return stage(forge?'锻造一张牌':story.branch,forge?'点选后会沿用升级形态。底行是升级后的费用和效果。':story.effect+'　选同名牌时请留意入组位置。','<div class="pick-list">'+items.map(({id,n})=>{
        const a=by[id.slice(0,3)];
        const hint=forge?a.costPlus+' 费 · '+a.plus:which==='S02'?'改为'+nameOf((id.startsWith('B01')?'B03':'B04')+(id.endsWith('+')?'+':'')):'移除这张牌';
        return opt('pick',n,'<img src="art/cards/'+a.id+'.png" alt=""><span><b>'+(n+1)+' · '+nameOf(id)+'</b><small>'+hint+'</small></span>')
     }).join('')+'</div>')
  }
  function answered(){
    const branch=db.lore.choices.find(c=>c.id===t.branch);
    const answer=journal(t.record.at(-1));
    const tooth=Q.present(t);
    return stage(branch.branch,branch.end,para(esc(answer),'tint')+
       (t.branch==='S03'?'<div class="belongings">'+tag('L10')+'</div>':para(tooth.index<0?'牌组里不再有翼下藏锋。':'下一次古老牙齿会找到第 '+(tooth.index+1)+' 张牌《'+esc(nameOf(t.deck[tooth.index]))+'》。','small explanation'))+
       opt('next','','去临水小铺','primary'),'story/E'+t.branch.slice(1),branch.branch)
  }
  function market(){
    const objects=Q.pools.market.map(id=>opt('get',id,'<img src="art/items/'+id+'.png" alt=""><span><b>'+it[id].name+'</b><small>'+it[id].effect+'</small></span>','pick-relic')).join('');
    return stage('用一颗珍珠换点什么？','老板从鳞片上认出了留白。他把一瓶鳞光露塞进你的行囊，又指指柜台，示意她挑一件。','<div class="counter">'+objects+'</div>'+
       '<div class="trip-foot">'+opt('get','skip','只收下药水')+'<span class="small">选完就上船。药水能留到最后一战。</span></div>','world/shop','留白仔细端详柜台上的物件')
  }
  function camp(){
     const read=t.ticket==='back',heal=Math.min(t.maxHp-t.hp,18);
     return stage(read?'票背面的字':'火边坐一会儿',read?'「'+db.lore.back+'」':'「我就烤一下。烤一下就好。」\n她悄悄把尾尖从火里抽了出来。',
       (read?para('半张船票回复了 '+t.ticketHeal+' 点生命，已经翻面。你仍然可以做一次营火行动。','tint'):'')+
       '<div class="trip-choices">'+opt('camp','rest','<b>休息</b><span>最多回复 18 点。现在能回复 '+heal+' 点。</span>','voyage-option')+
       opt('camp','forge','<b>锻造</b><span>选择一张尚未升级的牌，强化它。</span>','voyage-option',!Q.targets(t,'forge').length)+'</div>'+
       para('本次试航用固定回复量，方便比较锻造的代价。','small explanation'),
       read?'story/E04':'world/camp',read?'船票背后的约定':'火光里的龙娘')
  }
  function ancient(){
    const g=Q.present(t),speech=db.talk.find(a=>a.id===g.who&&a.visit===0);
    const transcript=speech.lines.map(l=>'<p class="speaking"><b>'+esc(l.speaker)+'</b><span>'+esc(l.line)+'</span></p>').join('');
    const prize=g.kind==='tooth'?'第 '+(g.index+1)+' 张《'+nameOf(t.deck[g.index])+'》变为《'+nameOf(g.card)+'》。保留原先的升级。':g.kind==='tome'?'将已经升级的《未完之书+》加入牌组，费用为 2。':'双生龙结替换六瓣结。续写时再送一张落鳞，转意时再给一点能量。';
    const thumb=g.card?'cards/'+g.card.slice(0,3):'items/L02';
    const msg=g.substitute?'你移走了最后的翼下藏锋，古老牙齿已无目标。本次练习改演欧洛巴斯之触。':g.kind==='tome'?'尘封魔典单独给牌，不取古老牙齿的变化目标。':'古老牙齿和欧洛巴斯之触共用一个候选位置。这里按出发时指定的选项演练。';
    return stage(g.owner, '',transcript+'<div class="reward-tile"><img src="art/'+thumb+'.png" alt=""><div><h3>'+g.name+'</h3><p>'+prize+'</p>'+
       (g.card?'<p class="small">'+esc(g.card.endsWith('+')?by[g.card.slice(0,3)].plus:by[g.card].text)+'</p>':'')+'</div></div>'+
       para(msg,'small explanation')+'<div class="buttons">'+opt('gift','take','收下，去点灯','primary')+opt('gift','skip','空手去点灯')+'</div>')
  }
  function walkthrough(){
    const plan=db.sail;
    const named=word=>{
       const [raw,aim]=word.split('@');
       return (raw==='P01'?'喝鳞光露':nameOf(raw))+(aim==null?'':aim==='1'?'（船尾）':'（船头）')
    };
    const legs=plan.tapes.map((rounds,i)=>{
       const score=plan.expected[i],title=Q.actNames[i]+' · '+score[0]+' 回合';
       const rows=rounds.map((ops,j)=>'<li><b>'+esc(ops.split(' ').filter(k=>k!=='|').map(named).join(' → '))+'</b><p>'+esc(plan.tips[i][j])+'</p></li>').join('');
       return '<details class="journal" '+(t.part===i?'open':'')+'><summary>'+title+'</summary><p>'+esc(plan.lead[i])+'</p><ol>'+rows+'</ol></details>'
    }).join('');
    pop('航记示例 · 全程没掉血','<p class="small">种子 '+plan.seed+'　·　追回三封信　·　古老牙齿</p>'+
      para('这条走法用了 25 张牌。打完一行结束回合，最后一行会击倒木偶。重复的牌按从左到右打。换种子、改牌或换顺序后，实际局面会变化。','tint')+legs+
      '<div class="buttons"><a href="留白-战斗演练.html#trip&seed=8&gift=tooth" target="_blank" rel="noopener">另开一局按这条路线试 ↗</a><a href="留白-战斗演练.html#watch" target="_blank" rel="noopener">看逐步演示 ↗</a></div>')
  }
  function finish(){
    const toTraining=new URLSearchParams({deck:t.deck.join(','),relics:t.relics.join(','),potions:t.potions.join(','),hp:String(t.hp),limit:String(t.maxHp),seed:String(t.seed)});
    const end=({S01:'十七只小船都回到了港口。她从你的手心里接过最后一只，放在第一只的旁边。',S02:'船靠岸时，留白早已拎起了鞋。她把两张票递给你，一张去看海，一张留着回来。',S03:'「再给我一张纸。」她说。\n「下次，我想从头写一封。」'})[t.branch];
    return stage('灯亮了。',esc(end),report()+para('还剩 '+t.hp+' / '+t.maxHp+' 点生命。「'+Q.routes[t.route].goal+'」'+(t.result?'完成。':'没有达成，还是按时到了。'),'tint')+
      records()+'<div class="buttons">'+opt('restart','','再航一次','primary')+opt('bag','','看牌组')+'<a href="留白-战斗演练.html#'+esc(toTraining.toString())+'" target="_blank" rel="noopener">带牌离港练习 ↗</a></div>',
      t.branch==='S03'?'story/E04':'story/E'+t.branch.slice(1),'抵达渡口')
  }
  const views={port,first:draft,second:draft,third:draft,letter,letterPick:arrange,letterEnd:answered,market,camp,forge:()=>arrange(true),ancient,finish};
  function render(rewind=null,animated=false){
     close();
     const fighting=t.phase==='fight';
     h.hidden=fighting; game.hidden=!fighting;
     for(const a of document.querySelectorAll('.in-battle'))a.hidden=!fighting;
     if(fighting){
       newRun(Q.prepare(t),rewind,animated);
       $('#deckName').textContent=Q.actNames[t.part]+'　'+(t.part+1)+' / 3';
       $('#tripStatus').textContent='第 '+(t.part+1)+' 场 · '+Q.actNames[t.part]+(t.part===0?'　'+Q.routes[t.route].goal:'');
       h.replaceChildren()
     }else{
       h.innerHTML='<div class="overline"><div class="route-line"><small>'+(t.phase==='finish'?'暗港':['暗港','摆渡船','灯塔'][t.part])+'</small><span>／</span><b>'+phaseNames[t.phase]+'</b></div>'+
       '<div class="baggage">'+(memo.length?opt('back','','重选上一步'):'')+
       '<span>生命 <b>'+t.hp+' / '+t.maxHp+'</b></span>'+opt('bag','','行囊 · '+t.deck.length+' 张')+'</div></div>'+
       views[t.phase]()+'<div id="tripError" role="alert"></div>'+
       '<div class="trip-tail"><span>本地试航 · 退出后不保留进度</span><span>种子 '+t.seed+'　/　'+t.fights.length+' 场完成</span></div>'
     }
     if(!animated)window.scrollTo(0,0)
  }
  function showStep(f,animated=false){
     t=f.voyage;memo.length=0;memo.push(...f.trail);render(f,animated)
  }
  function act(cmd){
     if(cmd.type==='back'&&memo.length){t=memo.pop();render();return}
     if(cmd.type==='restart'){t=Q.create(db.decks,t.seed,t.gift);memo.length=0;render();return}
     if(cmd.type==='bag'){bag();return}
     if(t.phase==='port'){
       const input=$('#tripSeed');
       if(!input.checkValidity()){$('.trip-details').open=true;input.reportValidity();return}
       t=Q.create(db.decks,Number(input.value),$('#tripGift').value)
     }
     const next=Q.step(t,cmd);
     if(cmd.type==='win')memo.length=0;else memo.push(t);
     t=next;render()
  }
  document.addEventListener('click',event=>{
    const b=event.target.closest('button[data-voyage]');
    if(!b||b.disabled)return;
    const {voyage:type,key:id}=b.dataset;
    try{act({type,id,n:Number(id)})}catch(err){
       if($('#tripError'))$('#tripError').textContent=err.message;else notify(err.message)
    }
  });
  function outcome(v,peak){
     const win=v.status==='won';
     const mark=t.part===0&&(t.route==='guard'?peak>=12:v.turn===1&&win);
     const lead=win?(t.part===2?'灯塔亮了':'这一程到了'):'再试一次？';
     const rest=win&&t.part===0?para((mark?'已完成':'这次没完成')+'「'+Q.routes[t.route].goal+'」'):'';
     return '<h2>'+lead+'</h2>'+para(v.turn+' 回合 · 打出 '+v.total.plays+' 张 · 剩余 '+v.hp+' 血')+rest+
       '<div class="buttons"><button data-act="undo">撤回</button><button data-act="again">重来本场</button>'+
       (win?'<button class="primary" data-act="advance">'+(t.part===2?'读航记':'继续')+'</button>':'<button class="primary" data-voyage="back">战前重选</button>')+'</div>'
  }
  return {render,bag,outcome,walkthrough,showStep,advance:(battle,peak)=>act({type:'win',battle,peak}),summary:()=>t.part===0?Q.routes[t.route].description:
    t.part===1?'打倒浮标后能去营火。两只浮标的意图错开。手里的药水能带进最后一场。':'钟偶的五轮意图依次是 9、4 × 3、16、3 × 2、6 × 2。'}
 }
 globalThis.LiuVoyageUI={attach}
})();
