'use strict';
(() => {
  const $ = selector => document.querySelector(selector);
  const db = JSON.parse($('#db').textContent);
  const by = new Map(db.map(x => [x.id, x]));
  const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const keys = [
    ['全部', () => true], ['改动', x => x.state==='改动'], ['保留', x => x.state==='保留'],
    ['新增', x => x.state==='新增'], ['旧版偏弱', x => x.weak], ['旧版相近', x => x.similar],
    ['成长终端', x => x.group==='成长终端'], ['重点观察', x => x.watch]
  ];
  const result=$('#results'), paper=$('#paper'), q=$('#q'), type=$('#type');
  const getId=()=>location.hash.slice(1).toUpperCase();
  const clean=s=>s.toLowerCase().normalize('NFKC').replace(/\s+/g,'');
  const fullText = new Map(db.map(x=>{
    const c=x.card;
    return [x.id, clean([c.id,c.name,c.rarity,c.pool,c.type,c.cost+'费',c.costPlus+'费',c.text,c.plus,
        c.pass,c.line,...c.roles,...c.inputs,...c.outputs,...c.keywords,x.group,x.peer,x.second,
        ...x.peerIDs,...(x.previous||[]),x.review,by.get(c.partner)?.card.name||''].join(' '))];
  }));
  const pairs=JSON.parse($('#pairs').textContent);
  function sample(row,seeds,style){
    if(!seeds.length)return '0';
    const n=seeds[0], pick=$('#whichDeck').value, goal=$('#whichGoal').value;
    const query=new URLSearchParams({pick,goal,seed:n,take:row.card});
    const caption=(row.card==='skip'?'跳过':by.get(row.card).card.name)+'，'+(style==='gain'?'新增解':'失去解')+seeds.length+' 手，试第 '+(n-100)+' 手';
    return '<a class="'+style+'" aria-label="'+esc(caption)+'" title="'+esc(caption)+'" href="留白-战斗演练.html#'+esc(query)+'">'+seeds.length+'</a>';
  }
  function table(){
    const deck=$('#whichDeck').value, goal=$('#whichGoal').value;
    const entries=pairs[deck][goal], high=Math.max(...entries.map(row=>row.now));
    $('#outcomes').innerHTML=entries.map(row=>{
      const name=row.card==='skip'?'跳过':by.get(row.card).card.name;
      return '<tr><th scope="row">'+esc(name)+'</th><td>'+row.old+'</td><td class="'+(row.now===high?'high':'')+'">'+row.now+'</td><td>'+sample(row,row.gain,'gain')+'</td><td>'+sample(row,row.loss,'loss')+'</td></tr>';
    }).join('');
    const best=entries.filter(r=>r.now===high).map(r=>r.card==='skip'?'跳过':by.get(r.card).card.name).join('、');
    $('#pairNote').textContent=best+'在这组目标下解出 '+high+' 手。'+
      (deck==='D4'&&goal==='burst'?'把目标换成清三只木偶，再看看借势和绕梁。':
        goal==='swarm'?'绕梁本体已能打全体 6 点。借势没有得盾时只打 5 点。':'同一手在不同目标下可以有不同的解法。');
  }
  for (const sel of ['#whichDeck','#whichGoal'])$(sel).addEventListener('change',table);
  table();
  function openSection(){
    if(location.hash==='#hands'||location.hash==='#timing')$(location.hash).open=true;
  }
  openSection();
  window.addEventListener('hashchange',openSection);
  // Counts are personal to each copy and exclude the answer being previewed.
  // Both routes use that same next count. The player receives only one of them.
  function forecast(layers) {
    let hit=0, block=0;
    for (const {opened,plus} of layers) {
      const n=opened+1;
      hit+=n*(plus?4:3);
      block+=n*(plus?3:2);
    }
    return {hit,block};
  }
  const clamp=(n,max=999)=>Math.min(max,Math.max(0,Math.trunc(Number(n)||0)));
  const stack=$('#stack'), second=$('#second'), opened=$('#opened'), later=$('#later');
  const steppers=document.querySelectorAll('button[data-field]');
  function calculate(commit=false) {
    const first=clamp(opened.value), late=clamp(later.value,first);
    later.max=String(first);
    if (commit) {
      opened.value=String(first);
      later.value=String(late);
    }
    for(const b of steppers) {
      const old=b.dataset.field==='opened';
      b.disabled=Number(b.dataset.d)<0 ? (old?first:late)===0 : (old?first===999:late===first);
    }
    const layers=[{opened:first,plus:$('#upgrade').checked}];
    if (!second.hidden) layers.push({opened:late,plus:$('#upgradeLater').checked});
    const values=forecast(layers);
    $('#damage').textContent=String(values.hit);
    $('#guard').textContent=String(values.block);
    $('#progress').textContent=second.hidden
      ? '下次是第 '+(first+1)+' 次解结。只算这张形态的收益。'
      : '下次分别按第 '+(first+1)+' 次和第 '+(late+1)+' 次算。第二张只记上场后的结。';
  }
  stack.addEventListener('click',()=>{
    second.hidden=!second.hidden;
    stack.setAttribute('aria-expanded',String(!second.hidden));
    stack.textContent=second.hidden?'叠一张':'减一张';
    calculate(true);
  });
  document.querySelectorAll('.count input').forEach(input=>{
    input.addEventListener('input',()=>calculate());
    input.addEventListener('change',()=>calculate(true));
  });
  for (const b of steppers) b.addEventListener('click',()=>{
    const v=$('#'+b.dataset.field);
    v.value=String(clamp(v.value,Number(v.max))+Number(b.dataset.d));
    calculate(true);
  });
  calculate(true);

  // Fixed "timing" drill. T3: C16 and R20 block, U28 hits once.
  // T4: B02 continues a wing for 5+4 Block. R04 with 4 Strength
  // hits twice for 13. These assumptions are replayed in test_review.cjs.
  function line(early,plus) {
    const bonus=early?forecast([{opened:0,plus}]).block:0;
    const block=4+6+bonus;
    const hit=forecast([{opened:early?1:0,plus}]).hit;
    const hp=61-(16-block), foe=67-5;
    return {early,plus,bonus,block,hp,foe,hit,remaining:foe-hit-5-13-13};
  }
  const sequences=[line(true,false),line(false,false),line(true,true),line(false,true)];
  const leads=$('#timing').querySelectorAll('[data-lead]');
  for (const button of leads) button.addEventListener('click',()=>{
    for(const b of leads)b.setAttribute('aria-pressed',String(button===b));
    const early=button.dataset.lead==='R26';
    const r=sequences[early?0:1];
    $('#timing .outcome').innerHTML='<b>挡 '+r.block+' 点，失去 '+(16-r.block)+' 血。木偶剩 '+r.foe+' 血。</b>'+
      '贴地给 4 挡，转意触发长夜将尽再给 6 挡，逆鳞打 5。'+
      (early?'形态赶上这次转意，额外给 '+r.bonus+' 挡。上轮的续写发生在变龙前，不计入形态。'
            :'这次转意发生在形态上场前。下轮再解结，才是这张形态的第一次。');
    $('#sequences').innerHTML=sequences.map(v=>
      '<tr'+(early===v.early?' class="picked"':'')+'><th scope="row">形态'+(v.plus?'＋':'')+
      (v.early?'在前':'在后')+'</th><td>'+v.block+'</td><td>'+v.hp+'</td><td>'+v.hit+
      '</td><td>'+v.remaining+'</td></tr>').join('');
    $('#compare').hidden=false;
  });
  let filter=0, selected='R26';
  function price(n){return esc(n)+' 费'}
  function sheet([cost,costPlus,base,plus],previous=false) {
    const title=previous?'v0.2.1　改动前':'v0.3.3　现行牌文';
    return '<div class="sheet'+(previous?' prior':'')+'"><h4>'+title+'</h4>'+
      '<p><b>基础</b><span>'+price(cost)+'　'+esc(base)+'</span></p>'+
      '<p><b>升级</b><span>'+price(costPlus)+'　'+esc(plus)+'</span></p></div>';
  }
  function detail(x){
    const c=x.card, friend=by.get(c.partner)?.card;
    const flags=keys.slice(4).filter(([,test])=>test(x)).map(([label])=>'<small class="flag">'+label+'</small>').join('');
    const compare=x.history
      ? '<div class="sheet prior"><h4>'+esc(x.history.version)+'　旧版形态</h4>'+esc(x.history.note)+'</div>'
      : x.state==='改动'?sheet(x.previous,true):'';
    const deck=[x.id,c.partner,'B03','B04','B01','C07','B02','C10','C01','U23','C08','B02'].filter(Boolean);
    const code=new URLSearchParams({deck:deck.join(','),fixed:'1'});
    const preset=({R26:'dragon',R06:'scales',R08:'scales',R25:'scales',U34:'scales',R11:'flood',R04:'flood',R17:'flood',R14:'hang'})[c.id]||(c.pool==='联机'?'partner':'');
    paper.innerHTML='<div class="identity"><img src="art/cards/'+c.id+'.png" alt="'+esc(c.name)+'卡面"><div>'+
      '<span class="meta">'+esc([x.id,c.pool,c.rarity+'·'+c.type,x.group].join('　/　'))+'</span>'+
      '<h3>'+esc(c.name)+' <b class="badge '+x.state+'">'+x.state+'</b></h3><p>'+esc(x.review)+'</p>'+flags+'</div></div>'+
      sheet([c.cost,c.costPlus,c.text,c.plus])+compare+
      '<div class="refs"><p><b>参照一</b><span>'+esc(x.peer)+'</span></p><p><b>参照二</b><span>'+esc(x.second)+'</span></p></div>'+
      '<p class="how"><b>配合</b><span>'+esc(c.line)+'</span></p><p class="how"><b>可跳过</b><span>'+esc(c.pass)+'</span></p>'+
      '<div class="actions">'+(friend?'<button data-with="'+friend.id+'">搭配　'+esc(friend.name)+' →</button>':'')+
      '<a href="留白-卡面集.html#'+c.id+'">看卡面</a>'+
      '<a href="留白-战斗演练.html#'+esc(code)+'">带这张试打 ↗</a>'+
      (preset?'<a href="留白-战斗演练.html#preset='+preset+'">试固定局面 ↗</a>':'')+'</div>';
  }
  function updateAddress(id) {
    const h=id?'#'+id:'#index';
    if(location.hash===h)return;
    try {history.replaceState(null,'',h)}catch(e){}
  }
  function show(id,write,scroll=false) {
    const x=by.get(id);
    if(!x)return;
    selected=id;
    if(write)updateAddress(id);
    result.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
    const b=result.querySelector('[data-id="'+id+'"]');
    if(b){
      b.setAttribute('aria-pressed','true');
      const r=b.getBoundingClientRect(),v=result.getBoundingClientRect();
      if(r.top<v.top||r.bottom>v.bottom)result.scrollTop+=r.top-v.top-(v.height-r.height)/2;
    }
    detail(x);
    if(scroll){
      paper.scrollIntoView({block:'start'});
      paper.focus({preventScroll:true});
    }
  }
  function reset(){filter=0;q.value='';type.value=''}
  function refresh(write=true) {
    const words=q.value.trim().split(/\s+/u).map(clean);
    const list=db.filter(x=>keys[filter][1](x)&&(!type.value||x.card.type===type.value)&&words.every(w=>fullText.get(x.id).includes(w)));
    $('#filters').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(filter===i)));
    $('#total').textContent='找到 '+list.length+' 张　/　共 '+db.length+' 张';
    if(!list.length){
      result.innerHTML='<p class="empty">没有符合条件的牌。</p>';
      paper.innerHTML='<p class="empty">换个关键词试试，或重置筛选查看全部卡牌。</p>';
      if(write)updateAddress(null);
      return;
    }
    const direct=list.find(x=>[x.id.toLowerCase(),clean(x.card.name)].includes(clean(q.value)));
    if(direct){list.splice(list.indexOf(direct),1);list.unshift(direct);selected=direct.id}
    result.innerHTML=list.map(x=>'<button class="item" data-id="'+x.id+'" aria-pressed="false">'+
        '<img src="art/cards/'+x.id+'.png" alt="" loading="lazy"><span>'+esc(x.card.name)+
        '<small>'+x.id+'　'+price(x.card.cost)+'　'+x.card.type+'</small></span><b class="badge '+x.state+'">'+x.state+'</b></button>').join('');
    show(list.some(x=>x.id===selected)?selected:list[0].id,write);
  }
  paper.tabIndex=-1;
  $('#filters').innerHTML=keys.map(([label,test],i)=>'<button data-filter="'+i+'">'+label+' '+db.filter(test).length+'</button>').join('');
  $('#filters').addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(b){filter=Number(b.dataset.filter);refresh()}
  });
  $('#reset').addEventListener('click',()=>{reset();selected='R26';refresh()});
  q.addEventListener('input',()=>refresh());
  type.addEventListener('change',()=>refresh());
  result.addEventListener('click',e=>{
    const b=e.target.closest('button[data-id]');
    if(b)show(b.dataset.id,true,matchMedia('(max-width:825px)').matches||paper.getBoundingClientRect().top < -70);
  });
  paper.addEventListener('click',e=>{
    const b=e.target.closest('button[data-with]');
    if(b){
      const id=b.dataset.with;
      if(!result.querySelector('[data-id="'+id+'"]')){reset();selected=id;refresh()}
      show(id,true,true);
    }
  });
  function openId(id){
    if(!by.has(id))return;
    reset();selected=id;refresh(false);
    if(matchMedia('(max-width:825px)').matches)paper.scrollIntoView({block:'start'});
    else $('#index').scrollIntoView({block:'start'});
  }
  window.addEventListener('hashchange',()=>openId(getId()));
  $('.text-link').addEventListener('click',e=>{e.preventDefault();updateAddress('R26');openId('R26')});
  if(by.has(getId()))openId(getId());else refresh(false);
})();
