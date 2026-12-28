'use strict';
(() => {
 const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 const db=JSON.parse($('#paper').textContent),E=window.LiuEngine,P=window.LiuPose;
 const by=Object.fromEntries(db.cards.map(c=>[c.id,c])), it=Object.fromEntries(db.items.map(i=>[i.id,i]));
 const origin=db.cards.flatMap(c=>Array(c.count||0).fill(c.id));
 const nameOf=t=>typeof t==='string'?(by[t.slice(0,3)]?.name||t)+(t.endsWith('+')?'+':''):t.name;
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const itemName=id=>it[id]?.name??id;
 const sources=[
   {key:'lesson',name:'一片鳞，两种用法',deck:['C07','C08','U23','C20','B02','C16','B01','C01','B04','B03','B02','B01','B02','B01','B02','B01'],fixed:true,
    note:'试试削鳞接落鳞，再打掠雪。也可以把落鳞交给细嚼慢咽。前五张同试牌手册，后续回合由你继续。'},
   {key:'knot',name:'六瓣结 · 两张牌',deck:['B01','B02','B01','B02','B03','B04','B02','B01','B02','B01'],fixed:true,life:28,potions:[],note:'只抽两张。先打击或先防御，试试用攻击解开翼结多抽一张。木偶每回合打 9。'},
   ...(db.drills||[]),
   {key:'start',name:'起始十张',deck:origin,note:'初始遗物六瓣结。用佯攻或翼下藏锋改变这回合留下的结。'},
   ...db.decks.map(d=>({key:d.id,name:d.id+' · '+d.facing,deck:d,note:d.choice,foes:d.id==='D1'||d.id==='D2'?3:1})),
   {key:'fork',name:'D3 · 同样打 8 挡 11',deck:['B03','B02','U21','B04','C11','C12','U01','C05','B01','B02','R02','B01','C10','C13','C15','U08','U18','U35'],discard:['C01'],fixed:true,life:200,relics:['L01','L04'],potions:[],note:'佯攻、防御、退潮，把追问置顶，留下爪结。重来时把前三张反过来打。木偶交替攻击 11 和 12。次轮先吹雪再裂冰，看看白虹能否赶到。'},
   {key:'swirl',name:'D4 · 抖落也能空打',deck:['U14','B02','C18','R08','U02','B01','B02','B03','B04','C07','C10','C14','C15','U03','U16','U23','U29','R16','R18','INJURY'],fixed:true,life:10,foes:3,relics:['L01','L05'],potions:[],note:'抖落可以一张都不吃。它自己会消耗，试试花 1 费让绕梁打两轮。'},
   {key:'silver',name:'D4 · 禁抽下的旧誓',deck:['INJURY','U23','R08','C14','U14','B01','B02','B02','B03','B04','C07','C10','C15','C18','U03','U14','U16','U29','R16','R18'],fixed:true,life:80,relics:['L01','L05'],potions:[],noDraw:true,note:'禁抽时打出抖落，消耗受伤和细嚼慢咽，再打旧誓。看消耗堆里有几张。'},
   {key:'demo',name:'D7 · 能力已铺的残局',deck:['C16','C03','R16'],discard:['R16'],powers:['R24'],fixed:true,note:'吞云吐雾已经铺好。贴地、抢白、回信交替打，回信不置顶。另有一张回信在弃牌堆。'},
   {key:'gather',name:'三只 6 血木偶',deck:['B01','C02','B02','C07','B03','B02','B01'],foes:3,life:6,fixed:true,note:'单点和群体的区别。扫尾打所有目标，攻击单体时可以点选任意存活木偶。'},
   {key:'ancient',name:'先古礼物',deck:['A02+','U06','B01','C16','B02','A01','U23','U34','C01','C08','B01','B02','C12','U08'],relics:['L02','棱彩宝石'],foes:2,fixed:true,note:'未完之书+与压风起手。下回合拿到免费复制品，试试续写。此处把多件礼物放在同一局观察交互。'},
   {key:'partner',name:'兜帽旅伴',deck:['M03','M01','M02','M04','M05','B01','C17','C01','U08','C20','R02','U25','B02','B02'],fixed:true,note:'这是一位练习替身。用指路标记木偶，再让旅伴追击。替身只记录支援数值，每轮可手动追击一次。'},
   {key:'tomb',name:'遗忘之墓 · 灵魂之力',deck:[{id:'U15',noExhaust:true},'U08','DECAY'],discard:['U08'],life:140,fixed:true,note:'模拟去掉偷闲的消耗。偷闲不选置顶，两张余响打击轮流打。可切换禁抽或出牌上限作对照。'},
   {key:'ladder',name:'遗忘之墓 · 登云梯',deck:[{id:'R10',noExhaust:true},'U23','U23','DECAY','R03'],life:110,fixed:true,note:'模拟去掉登云梯的消耗。两张细嚼慢咽先抽后烧，刚抽到的晕眩也能当材料，最后用倾盆。'},
   {key:'custom',name:'自选牌组',deck:origin,note:'用牌名或编号输入，以空格、逗号或换行分隔。按同样顺序重复输入同名牌。牌名或编号末尾的 + 表示升级。'}
 ];
 const byKey=k=>sources.find(d=>d.key===k);
 let inputDeck=null;
 const from=new URLSearchParams(location.hash.slice(1));
 // 浏览器会把另一个预设视为同页锚点。重新按新地址建局，避免显示上一手的战况。
 // 页内选牌只用 history.replaceState，不会触发这个事件。
 window.addEventListener('hashchange',()=>{
    const next=new URLSearchParams(location.hash.slice(1));
    if(!location.hash||['preset','deck','pick','trip','watch','motion'].some(key=>next.has(key)))location.reload();
 });
 const trip=from.has('trip')||from.has('watch');let voyage=null;
 const pickMode=!trip&&from.has('pick');let picks=null;
 const extra=new Set(['INJURY','WOUND','DECAY','DAZED','SHRUG']);
 function parseDeck(txt){
    const list=txt.trim().replaceAll('＋','+').split(/[\s、,，]+/u).filter(Boolean);
    if(!list.length)throw Error('牌组至少需要一张牌。');
    const ids=list.map(raw=>{
       const plus=raw.endsWith('+'),name=raw.replace(/\+$/,'').toUpperCase();
       const id=by[name]?.id||db.cards.find(c=>c.name===name)?.id||({受伤:'INJURY',伤口:'WOUND',腐朽:'DECAY',晕眩:'DAZED',耸肩无视:'SHRUG'})[name]||(extra.has(name)?name:null);
       if(!id)throw Error('没有找到「'+raw+'」，请用完整牌名或图鉴编号。');
       return id+(plus?'+':'')
    });
    return ids
 }
 try{if(from.get('deck'))inputDeck=parseDeck(from.get('deck'))}catch(e){}

 const defaultRelics=d=>d.relics||d.deck.relic?.split('、').map(n=>db.items.find(i=>i.name===n)?.id||n)||['L01'];
 const defaults=key=>{
    const d=byKey(key)||sources[0],c=d.key==='custom';
    return {key:d.key,drill:d.drill,leadIn:d.leadIn,deck:c?(inputDeck||origin):d.deck,seed:271,shuffle:!d.fixed,
     enemies:d.foes||1,enemyHp:d.life||[0,100,54,36][d.foes||1],artifact:0,energy:3,
     relics:defaultRelics(d),potions:d.potions||['P01','P02','P03'],noDraw:!!d.noDraw,maxPlays:0,
     powers:d.powers||[],discard:d.discard||[],knot:d.key==='knot'?({wing:'翼',claw:'爪',none:null})[from.get('last')||'claw']||null:null,hp:72,maxHp:72}
 };
 const info=key=>byKey(key)?.note||'';
 const label=(title,body)=>'<span><small>'+title+'</small><b>'+body+'</b></span>';
 const disabled=b=>b?' disabled':'';
 const button=(action,text,cls='',off=false,other='')=>'<button data-act="'+action+'" class="'+cls+'" '+other+disabled(off)+'>'+text+'</button>';
 let history=[],opts=null,s,v,sel=[],timer=0,pickTarget=null;
 function notify(txt,ms=1800){
    clearTimeout(timer);$('#floater').textContent=txt;
    if(txt)timer=setTimeout(()=>$('#floater').textContent='',ms)
 }
 function newRun(o,rewind=null,animated=false){
    const initial=rewind?.battle||E.create(db.cards,o.drill?
      {...o,enemies:Array.from({length:o.enemies},()=>({hp:o.enemyHp,rage:o.drill.rage||0,intents:o.drill.damage.map(damage=>({damage}))}))}:
      ['fork','silver','knot'].includes(o.key)?{...o,...(o.key==='knot'?{draw:2}:{}),enemies:Array.from({length:o.enemies},()=>({hp:o.enemyHp,intents:o.key==='fork'?[{damage:11},{damage:12}]:[{damage:o.key==='knot'?9:12}]}))}:o);
    if(!rewind && o.leadIn)rewind=window.LiuLeadIn(E,initial,o.leadIn);
    P.scene(o.art||'',o.back||'');
    opts=o;s=rewind?.battle||initial;history=rewind?rewind.previous.slice():[];sel=[];pickTarget=null;notify('');render(animated)
 }
 function commit(cmd){
    try{
      const prev=s;const next=E.step(s,cmd);
      if(trip)next.peak=Math.max(prev.peak||0,next.turn===1?next.block:0);
      history.push(prev);if(history.length>120)history.shift();
      s=next;pickTarget=null;sel=[];notify('');render(true);
      if(v.pending&&v.pending.kind==='cards'&&($('#waiting').getBoundingClientRect().bottom>innerHeight||$('#waiting').getBoundingClientRect().top<0))$('#waiting').scrollIntoView({block:'nearest'});
      if(v.pending?.kind==='target'&&$('#arena').getBoundingClientRect().top<0)$('#arena').scrollIntoView({block:'start'});
      if(v.status!=='playing'&&$('#arena').getBoundingClientRect().top<0)$('#arena').scrollIntoView({block:'start'})
    }catch(err){notify(err.message,2600)}
 }
 function undo(){
    if(pickTarget){pickTarget=null;render();return}
    if(history.length){s=history.pop();sel=[];notify('');render()}
 }
 function play(c){
    if(!c||!c.playable||v.pending)return;
    const options=v.enemies.filter(e=>e.hp>0);let target;
    if(c.target==='enemy'&&options.length===1)target=options[0].id;
    commit({type:'play',uid:c.uid,...(target!=null?{target}:{})})
 }
 function life(n,hp,max,cls=''){
   return '<div class="life '+cls+'"><span>'+esc(n)+'</span><strong>'+hp+' / '+max+'</strong><i class="bar" style="--bar:'+Math.min(100,Math.max(0,100*hp/max))+'%"></i></div>'
 }
 function conditions(e){
   return [['虚弱',e.weak],['易伤',e.vulnerable],['人工制品',e.artifact],['力量',e.strength],['激怒',e.rage],['标记',e.mark],['格挡',e.block]].filter(r=>r[1]).map(([k,n])=>k+n).join(' ')
 }
 function displayFoes(){
   const foes=v.enemies,x=P.positions(foes.length);
   const marked=v.pending?.kind==='target'?v.pending.options.map(x=>x.uid):pickTarget?foes.filter(o=>o.hp>0).map(o=>o.id):[];
   $('#enemyTargets').innerHTML=foes.map(e=>{
      const go=marked.includes(e.id),sub=conditions(e),l=life(e.name,e.hp,e.maxHp,foes.length===1?'single':'');
      return '<button class="enemy '+(e.hp<=0?'out':'')+'" data-act="enemy" data-id="'+e.id+'" '+(go?'data-target="yes"':'')+' style="--x:'+x[e.id]+'%" '+disabled(e.hp<=0)+' aria-label="'+(go?'指定':'查看')+e.name+'，生命'+e.hp+'，'+e.intent.text+' '+esc(sub)+'">'+(e.hp>0?'<span class="intent">'+esc(e.intent.text)+(sub?'<span>'+esc(sub)+'</span>':'')+'</span>'+'<span class="mark">选它</span>':'')+l+'</button>'
   }).join('');
   $('#heroLabel').innerHTML=life('留白',v.hp,v.maxHp,'me')
 }
 function aura(p){
    return '<img class="aura-img" src="art/powers/'+p.id+'.png" alt="" decoding="async">'
 }
 const effects=()=>window.LiuEffects.summarize(v.powers,db.power_hints,by,E.dragonForecast(s));
 function auras(){
    if(!v.powers.length)return '';
    const m=effects();
    const shown=m.slice(0,3).map(aura).join('');
    const names=m.map(p=>p.name).join('、');
    return button('powers','<span class="aura-rail">'+shown+'</span>能力 '+v.powers.reduce((n,p)=>n+p.value,0),'token aura-token',false,'title="'+esc(names)+'"')
 }
 function art(c){
    const picture=({WOUND:'Wound',DAZED:'Dazed',INJURY:'Injury',DECAY:'Decay'})[c.id];
    const src=picture?'art/ailments/'+picture:by[c.id]?'art/cards/'+c.id:'';
    return src?'<img class="art" src="'+src+'.png" alt="" decoding="async">':'<span class="art placeholder">'+esc(c.name)+'</span>'
 }
 function closing(c){
    if(c.id==='R26')return '空过自动留爪';
    if(!v.relics.some(k=>['L01','L02'].includes(k))&&!v.powers.some(p=>p.id==='R26'))return '';
    if(!['攻击','技能'].includes(c.type))return '不改变收笔';
    const key=c.type==='技能'?'翼':'爪';
    const bonus=v.knot?(v.knot===key?'续写':'转意')+' · ':'';
    if(c.id==='C13')return bonus+'置顶攻击留爪，否则留翼';
    return bonus+'收笔留'+(by[c.id]?.end||key)+'结'
 }
 function chip(c,choice=false){
    const cls=({攻击:'attack',技能:'skill',能力:'power'})[c.type]||'status';
    const note=choice?(sel.includes(c.uid)?'已选第 '+(sel.indexOf(c.uid)+1)+' 张':'点击选择'):c.playable?closing(c):(c.reason||'本回合不可打出');
    const badges=[c.echo?'复制':'',c.retained?'保留':'',c.noExhaust?'附魔':''].filter(Boolean);
    const cost=c.cost==null?'–':c.cost;
    const text=art(c)+'<b class="cost">'+esc(cost)+'</b><span class="badge">'+badges.map(b=>'<em>'+b+'</em>').join('')+'</span>'+
      '<span class="cap"><b class="'+(c.plus?'plus':'')+'">'+esc(c.name)+'</b><small>'+c.type+'</small></span>'+
      '<span class="desc">'+esc(c.text)+'</span><span class="note">'+esc(note)+'</span>';
    return button(choice?'pick':'play',text,'card '+cls+(sel.includes(c.uid)?' picked':''),!choice&&(!c.playable||!!v.pending||!!pickTarget||v.status!=='playing'),
      'data-uid="'+c.uid+'" aria-label="'+(choice?'选择':'打出')+esc(c.name)+'，'+cost+' 费，'+esc(c.text)+' '+esc(note)+'" '+(choice?'aria-pressed="'+sel.includes(c.uid)+'"':''))
 }

 function itemTag(id,action,text,cls,off,attr=''){
    const img=it[id]?'<img src="art/items/'+id+'.png" alt="">':'';
    return button(action,img+(text?'<span>'+esc(text)+'</span>':''),'token '+cls,off,'data-item="'+esc(id)+'" aria-label="'+(action==='potion'?'查看并使用':'查看')+esc(itemName(id))+'" title="'+esc(itemName(id)+(it[id]?' · '+it[id].effect:''))+'" '+attr)
 }
 function status(){
   $('#turn').textContent='第 '+v.turn+' 回合';
   $('#deckName').textContent=trip?window.LiuVoyage.actNames[opts.part]+'　'+(opts.part+1)+' / 3':pickMode?picks.title():byKey(opts.key).name;
   $('#speed').textContent=P.speed()?'动画 ×'+P.speed():'跳过动画';
   $('#undo').disabled=!history.length&&!pickTarget;
   const seal=(k,root='')=>{
     const icon=({'爪':'claw','翼':'wing','转意':'turn'})[k];
     const img=icon?'ui/'+icon:root?'items/'+root:'';
     return img?'<img class="knot" src="art/'+img+'.png" alt="">':'';
   };
   const dragon=E.dragonForecast(s);
   const old=v.knot?v.knot+'结':v.response||'空结';
   const root=v.relics.includes('L02')?'L02':v.relics.includes('L01')?'L01':'';
   $('#stats').innerHTML='<div class="orb"><strong>'+v.energy+'</strong>能量</div><div class="orb shield"><strong>'+v.block+'</strong>格挡</div>'+
    '<div class="stat">'+seal(v.knot||(v.response==='转意'?'转意':v.responseKnot),root)+label(v.response?v.responseKnot+'结已解':'上轮留下',(root||dragon.hit)?old:'无遗物')+'</div><span class="connector">→</span>'+
    '<div class="stat">'+seal(v.finish)+label('现在收笔',v.finish?v.finish+'结':v.lastCard?v.lastCard.name:'未定')+'</div>'+
    '<div class="stat next">'+label('预计下轮',v.next.energy+' 能量　抽 '+v.next.draw+(v.next.block?'　挡 '+v.next.block:'')+(v.next.keepBlock?'　留盾':''))+'</div>';
   const marks=v.opened?'已解 '+v.opened+'（续 '+v.continues+' · 转 '+v.pivots+'）':'';
   const parts=[marks,v.blockGains?'得挡 '+v.blockGains+' 次':'',v.strength?'力量 '+v.strength:'',v.dexterity?'敏捷 '+v.dexterity:'',v.noDraw?'禁抽':'',v.maxPlays?'出牌 '+v.stats.plays+'/'+v.maxPlays:'',v.melt?'化雪 '+v.melt:''].filter(Boolean);
   if(dragon.hit)parts.push('白龙下次解结　续写群伤 '+dragon.hit+' 或转意得挡 '+dragon.block);
   const ally=v.ally;
   $('#active').innerHTML='<div class="group"><b class="category">遗物</b>'+v.relics.map(id=>itemTag(id,'relic',v.relics.length>3&&it[id]?'':itemName(id),v.relics.length>3&&it[id]?'filled':'',false)).join('')+
    auras()+'</div>'+
    '<div class="stat-tags">'+(parts.length?parts.map(p=>'<b class="teal">'+p+'</b>').join(''):'')+
    (ally?button('ally','旅伴追击','token ally',!ally.playable||!!pickTarget)+button('support','查看支援','token'):'')+'</div>'+
    '<div class="group">'+(v.potions.length?'<span class="category">药水</span>':'')+v.potions.map(p=>itemTag(p.id,'potion',p.name,'pot',!!v.pending||!!pickTarget||v.status!=='playing','data-index="'+p.index+'"')).join('')+'</div>';
 }
 function pending(){
   const box=$('#waiting'),p=v.pending;
   box.hidden=!p&&!pickTarget;
   if(box.hidden){box.replaceChildren();return}
   if(pickTarget||p.kind==='target'){
     box.innerHTML='<div class="frow"><h3>'+(p?esc(p.title):'旅伴要追击哪个目标？')+'</h3><div class="buttons">'+
        (p?p.options:v.enemies.filter(o=>o.hp).map(e=>({uid:e.id,label:e.name}))).map(o=>button('enemy',esc(o.label),'',false,'data-id="'+o.uid+'"')).join('')+
        button('undo','取消选择')+'</div></div>';return
   }
   const peek=(p.peek||[]).map(c=>c.name);
   box.innerHTML='<div class="frow"><h3>'+esc(p.title)+'</h3><div class="buttons"><span class="smaller">已选 '+sel.length+' / '+p.max+'</span>'+
    button('undo','退一步')+(p.min===0?button('skip','跳过'):'')+button('confirm','确定','primary',sel.length<Math.max(1,p.min)||sel.length>p.max)+'</div></div>'+
    (peek.length?'<p class="smaller">从牌顶起　'+esc(peek.join('、'))+'</p>':'')+
    '<div class="choice-list">'+p.options.map(c=>chip(c,true)).join('')+'</div>'
 }
 function guidance(){
   if(pickMode)return picks.guidance(v);
   if(v.status!=='playing')return '记录已经保留，可撤回最后一步。';
   if(v.pending||pickTarget)return '先完成上面的选择。';
   const val=v.enemies.reduce((n,e)=>n+(e.hp?e.intent.total:0),0),risk=Math.max(0,val-v.block);
   return '木偶将打 <b>'+val+'</b>，'+(risk?'还差 <b>'+risk+'</b> 点格挡':'<b class="teal">已挡住</b>')+(v.finish?'　·　收笔留'+v.finish+'结':'')
 }
 function result(){
    const box=$('#banner');box.hidden=v.status==='playing';
    if(box.hidden){box.replaceChildren();return}
    if(trip){box.innerHTML=voyage.outcome(v,s.peak||0);return}
    if(pickMode){box.innerHTML=picks.outcome(v);return}
    const won=v.status==='won';
    box.innerHTML='<h2>'+(won?'练习完成':'这次没挡住')+'</h2><p>'+v.turn+' 回合　·　打出 '+v.total.plays+' 张　·　造成 '+v.total.damage+' 伤害</p>'+
       (v.canRest?'<div class="buttons">'+button('rest','带半张船票去休息处','primary')+'</div>':'')+
       (v.ticketFlipped?'<p>'+esc(db.lore.back)+'</p>':'')+'<div class="buttons">'+button('undo','撤回','',!history.length)+button('again','同牌序重来')+button('setup','换一局','primary')+'</div>'
 }

 function render(animated=false){
   v=E.view(s);status();displayFoes();pending();result();P.sync(v,animated);
   $('#guide').innerHTML=guidance();
   $('#pileButtons').innerHTML=[['draw','抽牌'],['discard','弃牌'],['exhaust','消耗']].map(([key,t])=>button('pile',t+' <b>'+v[key].length+'</b>','',false,'data-zone="'+key+'"')).join('');
   $('#endButtons').innerHTML=pickMode?button('compare','对照','primary'):button('end','结束回合','primary',!v.canEnd||!!pickTarget);
   const hand=$('#hand');
   hand.style.setProperty('--n',Math.max(1,Math.min(v.hand.length,innerWidth>1220?8:6)));
   hand.innerHTML=v.hand.map(c=>chip(c)).join('')||'<div class="empty">手里没有牌了</div>';
   $('#lastLog').textContent=v.log.slice(-2).join('　');
   if(animated&&v.events.some(e=>e.type==='response'))notify(v.events.find(e=>e.type==='response').name+'　·　'+v.events.find(e=>e.type==='response').knot+'结',800)
 }
 const modal=$('#modal'),sheet=$('#sheet');
 function pop(title,html){
   $('#sheetTitle').textContent=title;sheet.innerHTML=html;
   if(!modal.open)modal.showModal();modal.scrollTop=0
 }
 function close(){if(modal.open)modal.close()}
 function rows(cards,asPowers=false){
   return '<div class="table-rows">'+cards.map((c,j)=>'<div class="card-row"><span class="small">'+(j+1)+'</span><span>'+(by[c.id]?(asPowers?aura(c):art(c)):esc(c.type))+'</span><div><b>'+esc(c.name)+'</b>　<small>'+(asPowers?esc(c.layers):c.cost==null?'不可打出':c.cost+' 费')+'</small><p>'+esc(c.text)+'</p></div></div>').join('')+'</div>'
 }
 function showItem(id,idx){
    const i=it[id],bottle=v.potions.find(k=>k.index===idx);
    const special={'开信刀':'本地练习中，每打出 3 张技能牌，对所有木偶造成 5 点伤害。','棱彩宝石':'本地练习中，每回合多 1 点能量。试组直接指定外色牌。'};
    pop(itemName(id),i?'<div class="text"><img class="preview-img icon" src="art/items/'+id+'.png" alt=""><p class="gold">'+esc(i.flavor)+'</p><p>'+esc(i.effect)+'</p><p class="small">'+esc(i.limit)+'</p></div>'+
       (bottle?'<p class="warn">'+esc(bottle.reason)+(bottle.overflow?'手牌空间不足，有 '+bottle.overflow+' 张会溢出。':'')+'</p><div class="buttons">'+button('drink','饮用'+i.name,'primary',!bottle.playable,'data-index="'+idx+'"')+button('close','先收好')+'</div>':''):'<p>'+esc(special[id])+'</p>')
 }
 function showTarget(id){
    if(v.pending?.kind==='target'){commit({type:'choose',uids:[id]});return}
    if(pickTarget){commit({type:'ally',target:id});return}
    const e=v.enemies[id];
    pop(e.name,'<div class="text"><p>生命 '+e.hp+' / '+e.maxHp+'　格挡 '+e.block+'</p><p>本轮意图　'+e.intent.text+'，合计 '+e.intent.total+' 点伤害。</p><p>'+esc(conditions(e)||'没有额外状态')+'</p><p class="small">木偶按固定循环行动。上方数字已经计入力量和虚弱。打出单体牌后，多只木偶在场时由你选目标。</p></div>')
 }
 function showPowers(){
    pop('生效中的能力',rows(effects(),true))
 }
 const rowOf=(t,list)=>'<h3>'+t+'</h3><div class="pillrow">'+list.join('')+'</div>';
 function vals(arr,current){return arr.map(([k,n])=>'<option value="'+esc(k)+'" '+(String(current)===String(k)?'selected':'')+'>'+esc(n)+'</option>').join('')}
 function checkbox(id,text,checked,group=''){
    return '<label class="tag-input"><input type="checkbox" data-set="'+group+'" id="pref-'+id+'" value="'+id+'" '+(checked?'checked':'')+'>'+esc(text)+'</label>'
 }
 function setup(o=opts){
   const checks=(label,ids,selected,group)=>rowOf(label,ids.map(i=>checkbox(i,itemName(i),selected.includes(i),group)));
   const cost=o.relics.includes('L02')?'L02':o.relics.includes('L01')?'L01':'';
   const draft=o.key==='custom'?o.deck:inputDeck||origin;
   const field=(n,k,a,b)=>'<label>'+n+'<input type="number" min="'+a+'" max="'+b+'" step="1" id="set-'+k+'" value="'+o[k]+'" required></label>';
   pop('换一局','<form id="config"><div class="fields">'+
    '<label class="span3">起始局面<select id="scenario">'+vals(sources.map(d=>[d.key,d.name]),o.key)+'</select></label>'+
    (o.key==='custom'?'<label class="span3">牌组<textarea rows="3" id="deckInput">'+esc(draft.join(' '))+'</textarea></label>':'')+
    '<div class="span3 tint">'+esc(info(o.key))+'</div>'+
    field('木偶数量','enemies',1,3)+field('每只生命','enemyHp',1,9999)+field('人工制品','artifact',0,30)+
    field('生命上限','maxHp',1,999)+field('起始生命','hp',1,999)+field('每轮基础能量','energy',0,10)+field('种子','seed',0,9999999).replace('<label>','<label class="span3">')+
    '<label>初始遗物<select id="starter">'+vals([['L01','六瓣结'],['L02','双生龙结'],['','不携带']],cost)+'</select></label>'+
    '<label>上一轮的结<select id="knot">'+vals([['','空结'],['爪','爪结'],['翼','翼结']],o.knot||'')+'</select></label>'+
    '<label>出牌上限<select id="cap">'+vals([[0,'无限制'],[6,'每轮 6 张']],o.maxPlays)+'</select></label></div>'+
    '<div class="pillrow">'+checkbox('fixed','起手不洗牌',!o.shuffle)+checkbox('noDraw','禁止额外抽牌',o.noDraw)+'</div>'+
    checks('附加遗物',[...db.items.filter(i=>i.kind==='遗物'&&!['L01','L02'].includes(i.id)).map(i=>i.id),'开信刀','棱彩宝石'],o.relics,'relic')+
    checks('药水',db.items.filter(i=>i.kind==='药水').map(i=>i.id),o.potions,'pot')+
    '<p class="small noteBox">带联机牌会自动启用旅伴替身。棱彩宝石额外给 1 费。切换起始局面会恢复该组的建议设置。</p>'+
    '<div class="setup-footer frow"><span class="inline-tip" id="invalid"></span><button type="submit" class="primary">开始练习</button></div></form>');


   $('#scenario').onchange=e=>{
       if($('#deckInput')){try{inputDeck=parseDeck($('#deckInput').value)}catch(err){}}
       setup(defaults(e.target.value))
   };
   $('#config').onsubmit=event=>{
      event.preventDefault();
      try{
        const q={...o};
        for(const k of ['enemies','enemyHp','artifact','hp','maxHp','energy','seed'])q[k]=Number($('#set-'+k).value);
        if(q.hp>q.maxHp)throw Error('起始生命不能超过生命上限。');
        q.knot=$('#knot').value||null;
        q.maxPlays=Number($('#cap').value);
        q.shuffle=!$('#pref-fixed').checked;
        q.noDraw=$('#pref-noDraw').checked;
        const selected=key=>$$('[data-set="'+key+'"]:checked').map(el=>el.value);
        q.relics=[$('#starter').value,...selected('relic')].filter(Boolean);
        q.potions=selected('pot');
        if(q.key==='custom')q.deck=parseDeck($('#deckInput').value);
        if(q.leadIn){
           const standard=defaults(q.key);
           const keys=['enemies','enemyHp','artifact','hp','maxHp','energy','seed','knot','maxPlays','shuffle','noDraw','relics','potions'];
           if(keys.some(k=>JSON.stringify(q[k])!==JSON.stringify(standard[k])))delete q.leadIn;
        }
        newRun(q);
        if(q.key==='custom')inputDeck=q.deck;
        close();window.scrollTo(0,0)
      }catch(e){$('#invalid').textContent=e.message}
   }
 }
 function help(){
    pop('先试一手','<div class="text"><p class="tint"><b>'+esc(trip?'纸船试航':byKey(opts.key).name)+'</b>　'+esc(trip?voyage.summary():info(opts.key))+'</p>'+
      '<p>点手牌直接打出。单体攻击遇到多个目标时，再点一只木偶。挑牌时点击牌面选中或取消，按选择顺序结算。撤回可以退到刚才那一步，重来会沿用种子和整套配置。</p>'+
      '<h3>回合之间的绳结</h3><p>最后主动打出的攻击或技能决定<b>收笔</b>。攻击留下爪结，技能留下翼结。有几张牌会反过来，例如佯攻留下翼结。能力不改收笔。</p>'+
      '<p>下回合第一张主动攻击或技能解结。同类叫<b>续写</b>，爪追击 4 点，翼多挡 4 点。不同类叫<b>转意</b>，多抽 1 张。这回合只解一次，下一回合看你重新留下的结。</p>'+
      '<h3>可以试的事</h3><p>点药水先看效果，再决定喝不喝。也可以看牌堆的真实顺序。'+(trip?'进入「行囊」能回到战前选择，同一场重来时会恢复开战时的生命和药水。点「航记示例」可以看一条无伤走法。':'点「换一局」切换牌组、木偶、药水、遗物、禁抽和出牌上限。自选牌组能输入同名牌和升级牌。')+'</p>'+
      '<p>数字 1 至 9 打出对应位置的牌，0 对应第十张。E 结束回合，Ctrl + Z 撤回。按 Esc 可以关窗口，或在选择时重选。</p>'+
      '<p class="small">训练采用固定循环的木偶和本地规则。意图已计入虚弱与力量。预计下轮只列当前已知效果，手满、保留与回合末变化都会影响实际结果。<a href="留白-试牌手册.html#trial" target="_blank" rel="noopener">看更多试题</a></p></div>')
 }
 const moves=[['strike','打击'],['tail','扫尾'],['combo','续写尾击'],['defend','防御'],['cast','展翅'],['hurt','受击'],['down','力竭'],['win','欢呼']];
 const demo=document.createElement('section');demo.className='preview';demo.hidden=true;$('#stats').after(demo);
 function motion(){
   demo.hidden=!demo.hidden;
   if(demo.hidden){P.stop();return}
   demo.innerHTML='<div class="frow"><div class="buttons">'+moves.map(([k,n])=>button('showMove',n,'',false,'data-move="'+k+'"')).join('')+'</div>'+
     '<div class="buttons">'+checkbox('slow','慢放',true)+button('motion','收起预演')+'</div></div><p class="small">点一个动作看演出。慢放时长为正常的三倍。预演不会影响战斗。</p>';
   $('#arena').scrollIntoView({block:'nearest'})
 }
 function showLog(){
   const record=t=>'出牌 '+t.plays+'　攻击 '+t.attacks+'　技能 '+t.skills+'　消耗 '+t.exhausts+'　丢弃 '+t.discards+'　伤害 '+t.damage;
   pop('结算记录','<div class="text"><p><b>本回合</b>　'+record(v.stats)+'</p><p><b>整场</b>　'+record(v.total)+'</p>'+
      '<p class="small">最近的行动在上，至多显示 180 条。伤害只计实际扣除的木偶生命。</p></div><ol class="records" reversed>'+v.log.slice().reverse().map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>')
 }
 function handpick(id){
    if(!v.pending||v.pending.kind!=='cards')return;
    if(sel.includes(id))sel=sel.filter(n=>n!==id);
    else if(v.pending.max===1)sel=[id];
    else if(sel.length<v.pending.max)sel.push(id);
    else{notify('已经选满，再点一次选中的牌可取消。');return}
    const focus=document.activeElement?.dataset?.uid===String(id);
    pending();
    if(focus)$('#waiting [data-uid="'+id+'"]')?.focus({preventScroll:true})
 }
 function follow(){
   const live=v.enemies.filter(e=>e.hp>0);
   if(live.length===1)commit({type:'ally',target:live[0].id});
   else if(v.ally?.playable){pickTarget='ally';render();$('#arena').scrollIntoView({block:'nearest'})}
 }
 function support(){
   const a=v.ally;
   pop('兜帽旅伴','<div class="text"><p>这是一位练习替身。每回合你可以指挥它攻击一次，基础伤害 6。打出指路后，让它攻击有标记的木偶。</p><p><b>本轮支援</b>　格挡 '+a.block+'　抽牌 '+a.draw+'　能量 '+a.energy+'</p><p><b>下轮支援</b>　抽牌 '+a.nextDraw+'　能量 '+a.nextEnergy+'</p><p class="small">这里只记录支援，不模拟旅伴的牌堆、生命或联网操作。</p></div>')
 }
 document.addEventListener('click',event=>{
   const b=event.target.closest('button[data-act]');if(!b||b.disabled)return;
   const d=b.dataset;
   switch(d.act){
     case 'close': close();break;
     case 'setup': trip?voyage.bag(v):pickMode?picks.help():setup();break;
     case 'compare': if(pickMode)picks.table();break;
     case 'advance': if(trip&&v.status==='won'){try{voyage.advance(v,s.peak||0)}catch(e){notify(e.message,3200)}}break;
     case 'walkthrough': if(trip)voyage.walkthrough();break;
     case 'help': pickMode?picks.help():help();break;
     case 'motion': motion();break;
     case 'showMove': P.run(d.move,[],v.enemies.find(e=>e.hp)?.id||0,($('#pref-slow').checked?3:1)*(P.speed()||1),true);break;
     case 'speed': P.setSpeed(({1:2,2:0,0:1})[P.speed()]);status();break;
     case 'undo': undo();break;
     case 'again': newRun(opts);window.scrollTo(0,0);break;
     case 'log': showLog();break;
     case 'play': play(v.hand.find(c=>c.uid===Number(d.uid)));break;
     case 'pick': handpick(Number(d.uid));break;
     case 'skip': commit({type:'choose',uids:[]});break;
     case 'confirm': commit({type:'choose',uids:sel.slice()});break;
     case 'relic': showItem(d.item);break;
     case 'potion': showItem(d.item,Number(d.index));break;
     case 'drink': close();commit({type:'potion',index:Number(d.index)});break;
     case 'end': commit({type:'end'});break;
     case 'rest': commit({type:'rest'});break;
     case 'enemy': showTarget(Number(d.id));break;
     case 'ally': follow();break;
     case 'support': support();break;
     case 'powers': showPowers();break;
     case 'pile': {
       const a=v[d.zone];
       pop(({draw:'抽牌堆',discard:'弃牌堆',exhaust:'消耗堆'})[d.zone]+' · '+a.length,
          (a.length?(d.zone==='draw'?'<p class="small noteBox">训练中允许看牌序，第一张在牌顶。</p>':'')+rows(a):'<p class="noteBox">这里还是空的。</p>'));break
     }
   }
 });
 document.addEventListener('keydown',ev=>{
    if($('#fight').hidden||modal.open||ev.altKey||ev.repeat||ev.target.matches('input,textarea,select'))return;
    if(ev.key==='Escape'&&(v.pending||pickTarget)){ev.preventDefault();undo();return}
    if(ev.ctrlKey||ev.metaKey){
       if(ev.key.toLowerCase()==='z'){ev.preventDefault();undo()}
       return
    }
    if(v.status!=='playing'||v.pending||pickTarget)return;
    if(ev.key.toLowerCase()==='e'&&(v.canEnd||pickMode)){ev.preventDefault();if(pickMode)picks.table();else commit({type:'end'})}
    else if(/^[0-9]$/.test(ev.key)){ev.preventDefault();play(v.hand[(Number(ev.key)||10)-1])}
 });
 const loadOpts=defaults(inputDeck?'custom':byKey(from.get('preset'))?from.get('preset'):'lesson');
 if(loadOpts.leadIn && from.get('turn')==='1')delete loadOpts.leadIn;
 if(inputDeck&&from.has('relics')){
     const allowed=new Set([...db.items.filter(i=>i.kind==='遗物').map(i=>i.id),'开信刀','棱彩宝石']);
     loadOpts.relics=Array.from(new Set(from.get('relics').split(',').filter(s=>allowed.has(s))));
 }
 if(inputDeck){
   if(from.has('potions'))loadOpts.potions=Array.from(new Set(from.get('potions').split(',').filter(k=>it[k]?.kind==='药水')));
   if(/^\d{1,7}$/.test(from.get('seed')||''))loadOpts.seed=Number(from.get('seed'));
   if(from.get('fixed')==='1')loadOpts.shuffle=false;
   if(/^[1-9]\d{0,2}$/.test(from.get('limit')||''))loadOpts.maxHp=Number(from.get('limit'));
   if(/^[1-9]\d{0,2}$/.test(from.get('hp')||''))loadOpts.hp=Math.min(loadOpts.maxHp,Number(from.get('hp')));
   if(/^[123]$/.test(from.get('enemies')||'')){
      loadOpts.enemies=Number(from.get('enemies'));loadOpts.enemyHp=[0,100,54,36][loadOpts.enemies]
   }
 }
 if(trip){
   document.title='留白 · 纸船试航';
   $('#walkthrough').hidden=false;$('#roomName').textContent='纸船试航';$('#roomName').classList.add('voyage-mark');
   $('#switchMode').href='留白-战斗演练.html';$('#switchMode').textContent='自由练习';
   $('[data-act="setup"]').textContent='行囊';
   voyage=window.LiuVoyageUI.attach({db,esc,by,it,itemName,nameOf,newRun,pop,close,notify});
   if(from.has('watch')){
     try{window.LiuWatch.mount(db,voyage,from)}
     catch(e){console.error(e);voyage.render();$('#tripError').textContent='这份航记暂时不能重放。可以自行试航。'}
   }else voyage.render()
 }else if(pickMode){
   document.title='留白 · 这张要拿吗？';
   document.body.classList.add('picking');
   $('#tripStatus').remove();$('#roomName').textContent='这张要拿吗？';
   $('#switchMode').href='留白-战斗演练.html';$('#switchMode').textContent='自由练习';
   $('[data-act="setup"]').textContent='玩法';
   picks=window.LiuPicks.attach({db,esc,pop,close,newRun,from});picks.ready()
 }else{
   $('#tripStatus').remove();newRun(loadOpts);
   if(from.has('motion'))motion()
 }
 let resizing;
 window.addEventListener('resize',()=>{
    clearTimeout(resizing);
    resizing=setTimeout(()=>{if(!v||$('#fight').hidden)return;displayFoes();P.sync(v,false);$('#hand').style.setProperty('--n',Math.max(1,Math.min(v.hand.length,innerWidth>1220?8:6)))},130)
 });
})();
