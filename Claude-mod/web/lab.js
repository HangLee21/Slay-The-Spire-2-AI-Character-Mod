(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {cards,decks,items}=window.TEA;
  const definitions=Object.fromEntries(cards.map(c=>[c.id,c]));
  const card=k=>definitions[k.slice(0,3)];
  const text=k=>card(k)[k.endsWith('+')?'plus':'text'];
  const name=k=>card(k).name+(k.endsWith('+')?'＋':'');
  const isWaiting=k=>card(k).effects.some(e=>e[3]==='wait');
  const names=keys=>keys.map(name).join('、')||'空';
  const item=k=>items.find(i=>i.id===k);
  const badge=k=>'<img class="miniIcon" data-badge="'+k.slice(0,3)+'" width="32" height="32" alt="">';
  const foe=(s,i)=>s.enemies[i]?.hp>0;
  const labels={L01:'橙花',L02:'先古',L03:'发条',L04:'银匙'};
  let withArt=true, table, target=0, preset=decks[0], seed=13, plus=false;
  function start(overrides={}) {
    const relics=$('pickWatch').value.split(' ').filter(Boolean);
    table=TeaTable.make(cards,preset,{seed,plus,relics,...overrides});
    target=0; paint();
  }
  function choose(d) {
    preset=d; seed=13; plus=d.focus.endsWith('+');
    $('scene').value=d.id;
    $('pickWatch').value=d.relics.join(' ');
    $('hint').textContent=d.hint;
    $('shuffle').hidden=!!d.opening;
    start();
  }
  function receipt(ev) {
    const {amounts,blocked,lost,name,debuffs}=ev;
    const equal=amounts.length>1&&amounts.every(n=>n===amounts[0]);
    const hits=equal?amounts[0]+' × '+amounts.length:amounts.join(' ＋ ');
    const line=hits?hits+' 伤害'+(blocked?'，挡住 '+blocked:'')+'，掉 '+lost+' 血':'';
    return name+' 收回 '+[line,...debuffs].filter(Boolean).join('，')+'。';
  }
  function announceEnd(s) {
    const view=Duel.previewEnd(s);
    if(!view) return '<b>'+(s.status==='won'?'这一桌，赢了。':'这一桌没能守住。')+'</b> 可以撤回上一步，或换个起手再试。';
    if(view.wonOnWait) return '<b>现在收手就能赢。</b> 等候会先于敌人的攻击结算。';
    const losses=view.damage.reduce((a,b)=>a+b,0)-view.sent.reduce((a,b)=>a+b.lost,0);
    const lines=view.sent.map(receipt);
    if(!lines.length&&s.enemies.some(e=>e.hp&&e.suspended&&!e.intent.hits&&!e.intent.fixed&&!e.intent.weak&&!e.intent.vuln&&!e.intent.str))
      lines.push('它只给自己强化。红章这回合会落空。');
    const notices=lines.map(l=>'<span class="receipt">退信　'+l+'</span>').join('');
    const incoming=view.received.flatMap(e=>e.debuffs);
    const tomorrow=[view.nextDraw?'多抽 '+view.nextDraw+' 张':'',view.nextEnergy?'能量 ＋'+view.nextEnergy:'',
      view.nextBlock?'固定格挡 ＋'+view.nextBlock:'',view.nextTick?'拨快 '+Math.min(2,view.nextTick)+' 刻':''].filter(Boolean);
    const tag=view.count?'等候 '+view.count+' 张':'没有触发等候';
    return notices+'<b>现在收手</b>　'+tag+(losses?'，等候再打 '+losses:'')+
      (view.lost?'，你掉 '+view.lost+' 血':'，你不掉血')+(incoming.length?'，受到'+incoming.join('、'):'')+'。'+
      (view.won?'对手会被退信击败。':view.lost>=s.hp?'这一击会致命。':tomorrow.length?'下回合'+tomorrow.join('，')+'。':'');
  }
  function paint() {
    const s=table.state, live=s.status==='playing';
    if(!foe(s,target))target=Math.max(0,s.enemies.findIndex(e=>e.hp));
    $('board').hidden=false;
    if(preset.id==='song' && preset.auto?.length){
      $('hint').textContent=table.cursor===4&&s.turn===2&&s.dates===1&&s.hand.slice(0,3).join()==='U15,C17,B01'?
        preset.hint:'第一回合花三费变身。第二回合先借一刻，再把表拨回去。留在手中的牌会先唱一次，收手前再看一眼指针。';
    }
    $('dialText').textContent=s.tick+' 刻';
    $('handLine').style.transform='rotate('+((s.tick-1)*60)+'deg)';
    $('player').innerHTML='<b>第 '+s.turn+' 回合　'+s.energy+' 费　'+s.block+' 格挡</b><span>生命 '+s.hp+' / '+s.maxHp+
      '　赴约 '+s.dates+' 次</span><span>'+(s.tick===2?'下一张赴约':'距赴约 '+(3-s.tick)+' 张')+
      (!s.watch?'　无怀表':s.dates?'　怀表已响':'　怀表待响')+'</span>';
    $('enemies').innerHTML=s.enemies.map((e,i)=>'<button type="button" data-foe="'+i+'" '+
      (e.suspended?'class="sealed" ':'')+(live&&e.hp?'':'disabled ')+'aria-pressed="'+(i===target&&!!e.hp)+'">'+
      (e.suspended?badge('R13'):'')+e.name+'　'+e.hp+' 血<span>'+(e.hp?e.intent.label:'已离席')+'</span><span>'+
      (e.str?'力量 '+e.str+' ':'')+(e.block?'护甲 '+e.block+' ':'')+(e.vuln?'易伤 '+e.vuln+' ':'')+(e.weak?'虚弱 '+e.weak:'')+'</span></button>').join('');
    const effects=['<span>'+(s.relics.map(k=>badge(k)+labels[k]).join('＋')||'无遗物')+'</span>'];
    if(s.powers.R26)effects.push('<span class="active">'+badge('R26')+'夜莺 '+s.powers.R26+'　'+(s.dates?'本轮已唱':'等待首响')+'</span>');
    for(const power of s.powerCards)if(!power.startsWith('R26'))effects.push(badge(power)+name(power));
    if(s.str||s.dex)effects.push('力量 '+s.str+'　敏捷 '+s.dex);
    if(s.weak)effects.push('虚弱 '+s.weak);
    if(s.vuln)effects.push('易伤 '+s.vuln);
    if(s.dim)effects.push('一刻留灯');
    if(s.nextDraw||s.nextEnergy||s.nextBlock||s.nextTick)effects.push('已存　'+[
      s.nextDraw?'抽牌 ＋'+s.nextDraw:'',s.nextEnergy?'能量 ＋'+s.nextEnergy:'',s.nextBlock?'格挡 ＋'+s.nextBlock:'',
      s.nextTick?'拨快 '+Math.min(s.nextTick,2):''].filter(Boolean).join('　'));
    if(s.hand.some(k=>k.startsWith('M'))||s.deck.some(k=>k.startsWith('M'))) effects.push('同伴　'+s.ally.block+' 格挡　'+s.ally.energy+' 费　'+s.ally.hand.length+' 签　下轮多抽 '+s.ally.nextDraw+'、预存格挡 '+s.ally.nextBlock);
    $('auras').innerHTML=effects.map(a=>'<span>'+a+'</span>').join('');
    let songSlots=s.powers.R26&&!s.dates?2:0;
    $('inhand').style.setProperty('--slots',s.hand.length);
    $('inhand').innerHTML=s.hand.map((k,i)=>{
      const c=card(k), p=Duel.preview(s,i,target), busy=!p.playable, wait=isWaiting(k);
      const lit=live&&wait&&songSlots>0;if(lit)songSlots--;
      const bits=[], cost=k.endsWith('+')?c.plusCost:c.cost;
      if(!busy){
        const loss=p.losses.reduce((a,b)=>a+b,0);
        if(p.date)bits.push('赴约');
        if(loss)bits.push('伤害 '+loss);
        if(p.totalBlock)bits.push('格挡 '+p.totalBlock);
        bits.push('→ '+p.tick+' 刻');
      }else if(live)bits.push('还差 '+(cost-s.energy)+' 费');
      let rule=text(k).replace(/等候时，([^。]+。)/,'<span class="still">等候时，$1</span>');
      const illustrated=withArt&&folio.has(c.id);
      const portrait=illustrated?'<img class="handArt" data-plate="'+c.id+'" alt="">':'';
      return '<button class="'+(illustrated?'with-art ':'')+(lit?'singable':'')+'" type="button" data-card="'+i+'" data-id="'+k+'" '+
        (busy?'disabled':'')+'>'+portrait+'<b><i>'+cost+' 费</i>'+name(k)+'</b><span>'+rule+'</span>'+
        '<span class="payoff">'+bits.join(' · ')+'</span></button>';
    }).join('')||(live?'<p>手里没有牌了。</p>':'');
    $('decision').innerHTML=announceEnd(s);
    $('endturn').disabled=!live;
    $('endturn').textContent=live&&Duel.previewEnd(s).count?'收手 · 等候':'结束回合';
    $('back').disabled=$('rewind').disabled=table.cursor===0;
    $('forward').disabled=table.cursor===table.last;
    $('latest').textContent=(s.lastReturn?.length&&!s.plays?'退信回执　'+s.lastReturn.map(receipt).join('')+'　':'')+s.log.at(-1);
    $('piles').innerHTML='<p>抽牌堆 '+s.draw.length+' 张　弃牌堆 '+s.discard.length+' 张　消耗 '+s.exhaust.length+' 张</p>'+
      '<p>弃牌堆（最近的在前）　'+names([...s.discard].reverse())+'</p><p>消耗堆　'+names([...s.exhaust].reverse())+'</p>';
    $('trail').innerHTML=[...s.log].reverse().map(n=>'<li>'+n+'</li>').join('');
    $('keytext').textContent=name(table.selected)+'　'+text(table.selected);
    $('boost').textContent=plus?'切回基础版':'升级《'+name(table.selected)+'》';
    $('boost').setAttribute('aria-pressed',String(plus));
    $('vials').innerHTML=s.potions.map(k=>'<button type="button" data-vial="'+k+'" '+(live?'':'disabled')+
      '>'+badge(k)+'喝下'+item(k).name+'　'+item(k).desc+'</button>').join('')||'两瓶都喝完了。';
    folio.loadInside($('board'));
  }
  $('scene').onchange=()=>choose(decks.find(d=>d.id===$('scene').value)||preset);
  $('pickWatch').onchange=()=>start();
  $('boost').onclick=()=>{plus=!plus;start()};
  $('shuffle').onclick=()=>{seed++;start()};
  $('retry').onclick=()=>start();
  $('rewind').onclick=()=>{table.rewind();paint()};
  $('back').onclick=()=>{table.undo();paint()};
  $('forward').onclick=()=>{table.redo();paint()};
  $('endturn').onclick=()=>{if(table.step('end'))paint()};
  $('inhand').onclick=e=>{const b=e.target.closest('[data-card]');if(b&&table.step(+b.dataset.card,target))paint()};
  $('vials').onclick=e=>{const b=e.target.closest('[data-vial]');if(b&&table.step(b.dataset.vial))paint()};
  $('enemies').onclick=e=>{const b=e.target.closest('[data-foe]');if(b){target=+b.dataset.foe;paint()}};
  $('cardArtSwitch').onclick=e=>{
    withArt=!withArt;
    e.currentTarget.setAttribute('aria-pressed',String(withArt));
    e.currentTarget.textContent=withArt?'隐藏卡面':'显示卡面';
    paint();
  };
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-try]');if(!b)return;
    const c=card(b.dataset.try);
    const album=b.dataset.from==='album';
    if(album)folio.close();
    let d=TeaTable.pocket(cards,c.id);
    for(const group of $('scene').querySelectorAll('option[value="own"]'))group.remove();
    if(c.id==='R26') d={...decks[0],auto:[],hint:'先花三费进入夜莺形态，再结束回合。下回合试试《借一刻》接《把表拨回去》。'};
    else if(c.id==='R13') d=decks.find(d=>d.id==='red');
    else $('scene').append(new Option(d.name,'own'));
    choose(d);
    $('kit').open=false;
    $('returnCard').hidden=false;$('returnCard').href=(album?'#art-':'#')+c.id;
    $('returnCard').textContent=(album?'回到画册《':'回到《')+c.name+'》';
    if(location.hash!=='#play')location.hash='play';
    $('play').scrollIntoView({block:'start'});
  });
  function redTable(id){
    choose(decks.find(d=>d.id===id));
    $('kit').open=false;
    $('returnCard').hidden=false;
    $('returnCard').href='#gold';
    $('returnCard').textContent='回到红章';
  }
  for(const link of document.querySelectorAll('[data-scene]'))
    link.addEventListener('click',()=>redTable(link.dataset.scene));
  // Fixed comparison, no starting Block or modifiers. Whistle resolves and
  // stuns before the enemy can gain the defense printed on the intent.
  function compare(){
    const incoming=Number($('postHit').value),shield=Number($('postArmor').value);
    const strike=$('postStrike').checked?card('B01').effects[0][1]:0;
    const sent=Math.max(0,incoming-shield), damage=[sent,33+strike,44+strike];
    $('postHitValue').textContent=incoming;
    $('postArmorValue').textContent=shield;
    document.querySelectorAll('#versus .comparebar').forEach((bar,i)=>{
      bar.querySelector('em').style.width=damage[i]/80*100+'%';
      bar.querySelector('b').textContent=damage[i];
    });
    const diff=(label,value)=>value===sent?'与'+label+'持平':
      '比'+label+(value>sent?'少 ':'多 ')+Math.abs(value-sent)+' 点';
    $('verdict').textContent='红章让敌人掉 '+sent+' 血，'+diff('吹哨那手',damage[1])+'，'+diff('升级吹哨那手',damage[2])+'。';
  }
  $('versus').addEventListener('input',compare);
  compare();
  const initial=location.hash.slice(1);
  if(['red','return'].includes(initial)){
    redTable(initial);
    $('play').scrollIntoView({block:'start'});
  } else choose(preset);
})();
