/* 留白 · single-user, offline. No storage, network requests or game hooks. */
(function(){
'use strict';
const T=Trial, Table=FourTable, $=k=>document.getElementById(k);
const escapeMap={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=s=>String(s??'').replace(/[&<>"']/g,k=>escapeMap[k]);
const art=(id,cls='',lazy=false)=>'<img alt="" class="'+cls+'" '+(lazy?'loading="lazy" ':'')+'src="画稿/'+esc(id)+'.png">';
const btn=(a,name,bits='')=>'<button data-act="'+a+'" '+bits+'>'+name+'</button>';
const attr=(key,value)=>' data-'+key+'="'+esc(value)+'"';
const checked=on=>on?' checked':'';
const plural=(xs,sep=' · ')=>xs.filter(Boolean).join(sep);
const signed=n=>n>0?'+'+n:String(n);
const E={type:'end',name:'收笔'};
const zones={draw:'抽牌',discard:'弃牌',exhaust:'消耗',powers:'能力'};
const labels=['方案','总伤','格挡','余费','额抽','解结','生命'];
const meanings=['点击切换视角','全场对所有木偶实扣的生命之和','此刻的格挡，不跨回合相加','此刻可用能量','回合内实际抽到的牌，不含每轮开始的抽牌和生成牌','本场实际解结次数','当前生命值'];
let board,selection=[],notice,run=null,config,loadError='';
try{board=Table.open(location.hash)}catch(err){board=new Table();loadError=err.message}
function active(){return !board.here.stop&&board.page.status==='playing'}
function say(s){
 clearTimeout(notice);$('toast').textContent=s;$('toast').classList.add('show');
 notice=setTimeout(()=>$('toast').classList.remove('show'),3200);
}
function route(){
 const s=T.scenes[board.cfg.scene];
 if(!s.demo||board.line.length)return null;
 const preview=board.sample();
 return preview?.list.length===s.demo.length?preview:null;
}
function names(list,limit) {
 const short=list.map(v=>v.type==='choose'?'选'+v.name:v.name);
 return short.length<=limit?short.join(' → '):short.slice(0,limit-1).join(' → ')+' 等 '+short.length+' 步';
}
function tableHead(){
 const {id,cfg,page:v}=board, f=T.forms[id],s=T.scenes[cfg.scene];
 const faded=v.exhaust.some(c=>c.id==='R26');const warmed=v.powers.some(c=>c.id==='R26');
 const tag=id==='live'?'现版  v0.3.3':'试案 0'+(T.ids.indexOf(id)+1);
 $('which').textContent=tag+'　'+(warmed?'已变身':faded?'已消耗':'未变身');
 $('name').textContent=f.name+(cfg.plus?' +':'');$('text').textContent=(cfg.plus?f.plus:f.rule)+(id==='silk'&&cfg.twin?' 双生龙结每回合两种奖励各限一次。':'');
 $('toggles').innerHTML=[['plus','形态升级'],['night','长夜将尽'],['twin','双生龙结']].map(([k,name])=>
  btn('toggle','<i></i>'+name,attr('key',k)+' aria-pressed="'+cfg[k]+'" title="切换后重算已有牌序"')).join('');
 const preview=route(),start=!board.line.length, compare=preview?.lanes||board.lanes;
 $('comparison').textContent=preview?'示例结果　'+names(preview.list,4):start?'开局状态 · 点击下方手牌':'实打结果　'+board.line.length+' 步 · 第 '+v.turn+' 回合';
 $('comparison').title=preview?names(preview.list,40):'四案各自计算。点击一行切换，牌序不变。';
 $('rows').innerHTML='<div class="row labels">'+labels.map((k,i)=>'<span title="'+meanings[i]+'">'+k+'</span>').join('')+'</div>'+
 T.ids.map(k=>{
  const lane=compare[k],t=T.result(lane),f=T.forms[k],stop=lane.stop;
  const name='<span class="col-name">'+art(f.icon)+'<b>'+f.name+'</b></span>';
  const values=stop?'<span class="halt">停在第 '+stop.at+' 步 · '+esc(stop.name)+' · '+esc(stop.reason)+'</span>':
    [t.damage,t.block,t.energy,t.draw,t.opened,t.hp].map((val,i)=>'<span title="'+meanings[i+1]+'">'+val+'</span>').join('');
  return btn('switch',name+values,'class="row values"'+attr('id',k)+' aria-pressed="'+(k===id)+'" title="切换到'+f.name+'查看手牌和结算"');
 }).join('');
 $('scene').value=cfg.scene;
 const hasDemo=s.demo&&cfg.inHand===(s.field===false)&&cfg.energy>=3;
 $('alt').hidden=!hasDemo;$('demo').hidden=!hasDemo;
 $('demo').textContent=run?'Ⅱ 暂停':'▶ 演示';
 $('alt').textContent='换顺序';$('alt').title='重开此局，演示另一种顺序';
 $('demo').title='重开此局并演示牌序，期间可暂停接手';
 for(const k of ['undo','redo'])document.querySelector('[data-act="'+k+'"]').disabled=!(k==='undo'?board.line:board.back).length;
 $('goal').innerHTML='<strong>'+esc(s.title)+'</strong><span>'+esc(s.clue)+'</span>';
}
// Sprite sheets are transparent Godot renders of the C# knot. The data panel
// and interaction always show the new state, even if the next move interrupts a clip.
const silks={};
for(const tag of ['cc','ww','cw','wc']){
  const sheet=new Image();sheet.src='结饰/'+tag+'.png';silks[tag]=sheet;
}
function flashSeal(){
 const l=board.here,move=l.path.at(-1);
 if(!move || l.stop || board.page.pending || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const event=move.events.find(e=>e.type==='response');
 if(!event)return;
 const letter=event.knot==='爪'?'c':'w';
 const tag=letter+(event.name==='续写'?letter:letter==='c'?'w':'c');
 const base=document.querySelector('.seal .seal-art');
 if(!base)return;
 const layer=document.createElement('i');
 layer.className='loom';layer.setAttribute('aria-hidden','true');layer.dataset.effect=tag;
 layer.style.backgroundImage='url("'+silks[tag].src+'")';
 base.after(layer);base.style.opacity='0';
 const start=performance.now();
 function show(now){
  if(!layer.isConnected)return;
  let n=(now-start)*.060;
  const tail=event.name==='续写'?43:51;
  const i=Math.min(63,Math.max(0,Math.floor(n)));
  layer.style.backgroundPosition=(i%8*100/7)+'% '+(Math.floor(i/8)*100/7)+'%';
  const f=Math.max(0,Math.min(1,(n-tail+11)/11));
  layer.style.opacity=1-f;base.style.opacity=f;
  if(n<tail)requestAnimationFrame(show);
  else {layer.remove();base.style.removeProperty('opacity');}
 }
 requestAnimationFrame(show);
}

function seat(){
 const lane=board.here,v=board.page, f=lane.state.flags, k=T.pendingSeal(lane);
 const on=v.powers.some(c=>c.id==='R26'), kind=v.status==='playing';
 let focus= k?(k+'结待解'+(f.waitingFor?' · 限'+f.waitingFor:'')):(v.response?'已'+v.response+' · '+v.responseKnot+'结':'空结');
 let note;
 if(!kind)focus=v.status==='won'?'训练胜利':'止步于此';
 if(!on)note=v.exhaust?.some(c=>c.id==='R26')?'白龙已虚无消耗':v.hand.some(c=>c.id==='R26'&&c.ethereal)?'3 费 · 这回合不打将消耗':'白龙未生效 · 变身需 3 费';
 else if(['loop','once','silk'].includes(lane.id)){
   note=(lane.id==='loop'?'每次都解':'首次可解')+' · 系 '+(f.linksMade||0)+' 次';
 }else if(lane.id==='chain'){
   const left=Math.max(0,(board.cfg.plus?3:2)-(f.linksMade||0));
   note=left?'还能当场系结 '+left+' 次':'当场系结次数已用完';
 }else{
   const n=LiuEngine.dragonForecast(lane.state);
   note='下次续写群伤 '+n.hit+' · 转意格挡 '+n.block;
 }
 if(v.pending){
   focus=v.pending.kind==='target'?'选择目标':'等待选牌';
   note='选好后继续结算';
 }
 const finish=v.pending?'收笔待定':v.finish?(v.lastCard?v.lastCard.name+'收笔':'空过')+'留'+v.finish+'结':'未收笔';
 const field='<div class="player">'+art('portrait','avatar')+'<div><strong>留白 <small>第 '+v.turn+' 回合</small></strong><div class="stats"><span class="red">生命 '+v.hp+'/'+v.maxHp+'</span><span class="mint">格挡 '+v.block+'</span>'+
  (v.strength?'<span>力量 '+v.strength+'</span>':'')+(v.dexterity?'<span>敏捷 '+v.dexterity+'</span>':'')+'</div></div></div>'+
  btn('seal','<span class="knotwell">'+art(k==='爪'?'claw':k==='翼'?'wing':v.response?'turn':'knot','seal-art')+'</span><span><strong>'+esc(focus)+'</strong><small>'+esc(note)+'</small></span>','class="seal" title="查看解结和收笔规则"')+
  '<div class="finish"><span>'+(kind?esc(finish):'本局结束')+'</span><small>续写 '+v.continues+'　转意 '+v.pivots+'</small></div>'+
  '<div class="enemies">'+v.enemies.map(e=>{
    const debuff=plural([e.weak?'虚弱 '+e.weak:'',e.vulnerable?'易伤 '+e.vulnerable:'',e.strength?'力量 '+e.strength:'',e.mark?'指路':'',e.block?'格挡 '+e.block:''],'　');
    return '<div class="dummy'+(!e.hp?' down':'')+'">'+art('dummy','avatar')+'<div><strong>'+esc(e.name)+' <small>'+e.hp+'/'+e.maxHp+'</small></strong><span class="red">'+esc(e.intent.text)+'</span>'+(debuff?'<small>'+debuff+'</small>':'')+'</div></div>';
  }).join('')+'</div>';
 $('field').innerHTML=field;
 $('energy').innerHTML='<span class="gem">'+v.energy+'</span> 可用能量';
 $('piles').innerHTML=Object.entries(zones).map(([k,label])=>btn('pile',label+' <b>'+v[k].length+'</b>',attr('key',k)+' class="plain"')).join('');
 $('end').disabled=!v.canEnd||!!lane.stop;
 const next=v.canEnd&&!lane.stop?T.advance(lane,E):null;
 let tip='';
 if(lane.stop)tip='牌序已分岔，返回上一步后可继续。';
 else if(!kind)tip='共造成 '+v.total.damage+' 点伤害，解结 '+v.opened+' 次';
 else if(v.pending)tip='先完成选择，四案会分别结算。';
 else if(next?.state.pending)tip='结束回合时还要选择保留牌。';
 else if(next&&!next.stop){
  const loss=Math.max(0,v.hp-Math.max(0,next.state.hp));
  tip=next.state.status==='won'?'现在收笔可以击倒木偶':loss?'现在收笔会失去 <b class="red">'+loss+'</b> 点生命':'<span class="mint">现在收笔可以无伤过回合</span>';
 }
 $('tip').innerHTML=tip;
}
function answer(c){
 const lane=board.here,s=lane.state,k=T.pendingSeal(lane), f=s.flags;
 if(c.type!=='攻击'&&c.type!=='技能')return c.id==='R26'?(c.ethereal?'虚无 · 变身':'变身'):'能力';
 if(f.freeKind===c.type&&typeof c.baseCost==='number')return '借势 · 免费';
 if(['once','silk'].includes(lane.id)&&f.silkCards?.[c.uid])return '已用 · 只系结';
 if(!k||f.waitingFor&&f.waitingFor!==c.type){
   if(['loop','once','silk'].includes(lane.id)&&s.powers.some(uid=>s.cards[uid].key.startsWith('R26')))return '只系新结';
   if(lane.id==='chain'&&s.powers.some(uid=>s.cards[uid].key.startsWith('R26'))&&(f.linksMade||0)<(board.cfg.plus?3:2))return '当场系结';
   return c.type+(c.echo?' · 复制':c.retained?' · 保留':'');
 }
 const pay=(lane.id==='pair'&&board.cfg.plus&&board.page.powers.some(x=>x.id==='R26'))?2:1;
 if((c.type==='攻击'?'爪':'翼')===k)return '续写 · '+(k==='翼'?'挡':'尾击')+(pay*4);
 return '转意 · 抽'+pay;
}
function card(c,i,action='play'){
 const caption=action==='play'?answer(c):c.type+(c.echo?' · 复制':'');
 const inert=action==='play'&&!c.playable,marked=selection.includes(c.uid);
 const free=caption==='借势 · 免费';
 const tone=caption.startsWith('续写')?'same':caption.startsWith('转意')?'pivot':free?'free':'';
 const aria=(action==='play'?'打出':'选择')+c.name+'，'+(c.cost??'不可用')+'费，'+caption+'。'+c.text;
 return '<article class="hand-card '+(inert?'inactive':'')+' '+(marked?'picked':'')+'">'+
  btn(action,'<div class="canvas">'+art(c.id)+'<span class="price '+(free||c.cost<c.baseCost?'lowered':'')+'">'+(c.cost??'—')+'</span><span class="effect '+tone+'">'+esc(caption)+'</span></div>'+
   '<h3 class="'+(c.plus?'up':'')+'">'+esc(c.name)+'</h3><p>'+esc(c.text)+'</p>',
   'class="face"'+attr('uid',c.uid)+' aria-label="'+esc(aria)+'" title="'+esc((inert?c.reason+' ':'')+c.text)+'" '+(inert?'aria-disabled="true"':'')+(action==='pick'?' aria-pressed="'+marked+'"':''))+
  btn('inspect','<span>'+((i<9&&action==='play')?i+1:'＋')+'</span>','class="detail" title="查看完整卡牌" aria-label="查看'+esc(c.name)+'详情"'+attr('uid',c.uid))+'</article>';
}
function hand(){
 const {here:l,page:v}=board, p=v.pending, box=$('hand');
 let markup='';
 if(l.stop){
  markup='<div class="outcome"><h2>'+T.forms[l.id].name+'停在第 '+l.stop.at+' 步</h2><p>「'+esc(l.stop.name)+'」无法继续。'+esc(l.stop.reason)+'。保留第 '+l.at+' 步的现场，未强行出牌。</p>'+btn('rewind','回到分岔前继续',attr('index',l.at)+' class="primary"')+'</div>';
 }else if(v.status!=='playing'){
  markup='<div class="outcome"><h2>'+(v.status==='won'?'木偶倒下了':'留白需要休息了')+'</h2><p>第 '+v.turn+' 回合 · 解结 '+v.opened+' 次 · 造成 '+v.total.damage+' 点伤害</p>'+btn('undo','撤回最后一步')+btn('reset','重试这手','class="primary"')+'</div>';
 }else if(p){
  if(p.kind==='target')markup='<div class="decision"><strong>'+esc(p.title)+'</strong> '+p.options.map(o=>btn('target',art('dummy')+esc(o.label),attr('uid',o.uid))).join('')+'</div>';
  else{
   const n=selection.length;
   markup='<div class="decision"><strong>'+esc(p.title)+'</strong><span>已选 '+n+' / '+p.max+'</span>'+
      (p.min===0?btn('skip','跳过'):'')+btn('confirm','确认选择','class="primary"'+(n<Math.max(1,p.min)||n>p.max?' disabled':''))+'</div>';
   if(p.peek.length)markup+='<p class="peek">牌顶　'+p.peek.map(c=>esc(c.name)).join(' → ')+'</p>';
   markup+='<div class="fan choices">'+p.options.map((c,i)=>card(c,i,'pick')).join('')+'</div>';
  }
 }else{
   if(v.ally)markup+='<div class="decision"><span>伙伴　格挡 '+v.ally.block+' · 额抽 '+v.ally.draw+' · 能量 '+v.ally.energy+'</span>'+btn('ally','伙伴追击',v.ally.playable?'':'disabled')+'</div>';
   markup+=v.hand.length?'<div class="fan '+(v.hand.length>6?'many':'')+'" style="--n:'+Math.min(v.hand.length,6)+'">'+v.hand.map((c,i)=>card(c,i)).join('')+'</div>':'<div class="outcome">手牌已空，点「结束回合」或撤回上一步。</div>';
 }
 box.innerHTML=markup;
}

function logbar(){
 const l=board.here,trail=$('moves'),v=board.page;
 trail.innerHTML=board.line.length?btn('rewind','起手',attr('index',0))+
 board.line.map((a,i)=>btn('rewind',esc((a.type==='choose'?'选 · ':'')+a.name)+(a.target!=null&&v.enemies.length>1?' ➀➁'[a.target+1]:''),attr('index',i+1)+' class="'+(l.stop&&i>=l.at?'failed':a.type==='end'?'cut':'')+'" title="回到第 '+(i+1)+' 步"')).join(''):
 '<em>点手牌出牌，右键看详情。上方点一行可换方案。</em>';
 trail.scrollLeft=trail.scrollWidth;
 const f=T.forms[board.id], label=board.id==='live'?'现版规则':f.name+'细则';
 const last=l.path.at(-1);
 let summary='选择「演示」走一遍，再点「换顺序」比较。';
 if(!T.scenes[board.cfg.scene].demo||$('demo').hidden)summary='上方四行显示同一牌序在四个版本里的结果。';
 if(last){
  const effects=last.events.filter(e=>['link','response','offer','redeem','turn'].includes(e.type)).map(e=>
  ({response:e.knot+'结'+e.name,link:'当场系'+e.knot+'结',offer:e.kind+'可免费',redeem:'省 '+e.saved+' 费',turn:'第 '+e.turn+' 回合'})[e.type]);
  summary='刚才'+(last.type==='choose'?'选了':'')+'「'+last.name+'」'+(effects.length?'，'+effects.join('，')+'。':'。'+(v.log.at(-1)||''));
 }
 $('notes').innerHTML='<div><strong>'+label+'</strong><p>'+esc(f.edge)+'</p></div><div><strong>这一手</strong><p>'+esc(summary)+'</p></div><div class="compare-actions">'+
  btn('night','对照《长夜将尽》 ↗')+btn('summary','逐步对照 ↗')+'</div>';
}
function draw(clear=true){
 if(clear)selection=[];
 tableHead();seat();hand();logbar();
}
function dialog(title,markup,kind=''){
 $('modalTitle').textContent=title;$('body').innerHTML=markup;
 $('modal').className=kind;
 if(!$('modal').open)$('modal').showModal();
 $('modal').scrollTop=0;
}
function close(){$('modal').close()}
function help(){
 dialog('白龙形态 · 四种玩法',
 '<p>每案只有一张 3 费稀有能力「白龙形态」。默认已变身，想亲自支付费用可以选「亲手变身」。前三案空过不留结。现版空过留爪。虚无牌若在手中过回合就会消耗。前三案升级后仅去掉虚无，变身后的效果不变。</p><div class="rules">'+
 T.ids.map(k=>{const f=T.forms[k];return '<section><h3>'+art(f.icon)+esc(f.name)+' <small>'+esc(f.short)+'</small></h3><p>'+esc(f.rule)+'</p><p class="up">升级后　'+esc(f.plus)+'</p><p>'+esc(f.edge)+'</p></section>'}).join('')+
 '</div><h3>怎样试</h3><p>点「演示」从头走一遍，点「暂停」随时接手。「换顺序」演示第二条路线。点击上方四行可切换视角。切换形态升级、长夜将尽或双生龙结时，从第一步重算。点击牌序里的牌名可以回到当时。</p>'+
 '<p>点牌或按 1 至 9 出牌，点角标或右键放大。Z 撤回，Y 重做，Esc 关窗。牌序相同也可能出现手牌和能量差异。某案无法执行下一步时会停下，并保留上一步的真实状态。</p>'+
 '<h3>表里怎样计数</h3><p>总伤为所有木偶实际损失的生命之和，格挡、余费与生命显示当前值。额抽只计回合中抽到的牌，不含每回合开始抽牌或生成的牌。解结按真实触发次数算。出牌前标有「示例结果」的数字来自上方指定牌序，打出第一张就会切回当前实况。</p>'+
 '<h3>试验范围</h3><p>基于留白 v0.3.3 的本地训练场。木偶按固定意图出手，首轮按给定牌序，洗牌种子为 271，各案单独结算。多人牌用伙伴木偶。暂不模拟原版战斗、随机奖励、其他模组或多张形态叠加。没有改动任何游戏文件。</p>'+
 btn('seal','查看解结细则')+' '+btn('night','比较长夜将尽'),'wide');
}
function sealRules(){
 const v=board.page, label=T.pendingSeal(board.here);
 dialog('六瓣结 · 解结与收笔','<div class="rules"><section><h3>'+art('claw')+'爪结</h3><p>先出攻击会续写，追加一次 4 点尾击。先出技能会转意，抽 1 张牌。</p></section>'+
 '<section><h3>'+art('wing')+'翼结</h3><p>先出技能会续写，获得 4 点格挡。先出攻击会转意，抽 1 张牌。</p></section></div>'+
 '<h3>现在'+(label?'有'+label+'结':'没有待解的结')+'</h3><p>'+esc(T.forms[board.id].edge)+'</p>'+
 '<p>只有主动打出的攻击或技能能解结。收笔看最后主动打出的攻击或技能，通常攻击留爪、技能留翼。佯攻、翼下藏锋等能反过来留结。能力、自动打出和重放不会抢走解结或收笔。</p>'+
 '<h3>与其他牌一起用</h3><p>双生龙结在续写时给予 1 张落鳞，转意时回 1 费。只有收束一案把两种奖励各限为每回合一次。长夜将尽在每次转意时给 6 挡，收笔时检查这回合有没有续写过，有就给 2 力量，否则给 1。没有收笔就没有这次力量。</p>'+
 '<p>回合开始时会清空临时机会。下回合预计 '+v.next.energy+' 费，计划抽 '+v.next.draw+' 张，另有 '+v.next.block+' 点预存格挡。手牌上限为 10。</p>'+btn('help','返回四种玩法'));
}
function pile(key){
 const list=board.page[key], heading=key==='powers'?'生效能力':zones[key]+'堆';
 dialog(heading+' · '+list.length,
   (key==='draw'?'<p>从上到下是将要抽到的顺序。抽空后洗入弃牌。</p>':'')+
   (list.length?'<div class="stack">'+list.map(c=>'<div>'+art(c.id,'',true)+'<div><strong>'+esc(c.name)+(c.value>1?' × '+c.value:'')+'</strong><small> '+(c.type?c.type+' · '+(c.cost??'—')+' 费':'能力')+(c.echo?' · 复制':'')+'</small><p>'+esc(c.text)+'</p></div></div>').join('')+'</div>':'<p>这里还没有牌。</p>'));
}
function inspect(uid){
 const v=board.page,c=(v.pending?.options||v.hand).find(c=>c.uid===uid);if(!c?.text)return;
 const p=T.byId[c.id], current=v.hand.includes(c)&&!v.pending;
 const can=current&&c.playable&&!board.here.stop;
 const target={enemy:'单体',all:'群体',random:'随机',ally:'队友',self:'自身'}[c.target]||'';
 const desc=plural([c.id,c.type,target,(c.cost??'—')+' 费',c.echo?'复制品':'',c.retained?'保留':'',c.carried?'上回合保留':'']);
 dialog(c.name,'<div class="inspect">'+art(c.id)+'<div><small>'+esc(desc)+'</small><p>'+esc(c.text)+'</p>'+
  ((p?.plus&&!c.plus)?'<p class="up">升级后　'+esc(c.id==='R26'?T.forms[board.id].plus:p.plus)+((p.cost!==p.costPlus)?'（'+p.costPlus+' 费）':'')+'</p>':'')+
  (c.id==='R26'?'<p>'+esc(T.forms[board.id].edge)+'</p>':'')+
  (current?'<p><strong>'+esc(c.playable?answer(c):c.reason)+'</strong></p>':'')+
  (can?btn('play','打出这张牌',attr('uid',c.uid)+' class="primary"'):'')+'</div></div>');
}
function ledger(){
 const v=board.page,l=board.here;
 dialog('结算记录 · '+T.forms[board.id].name,
 '<p>总伤 '+v.total.damage+'　解结 '+v.opened+' 次　续写 '+v.continues+'　转意 '+v.pivots+'　此回合即时系结 '+(l.state.flags.linksMade||0)+' 次</p>'+
 '<p>最近的动作在最上方，最多列出 180 条。</p><ol class="events" reversed>'+v.log.slice().reverse().map(s=>'<li class="'+(/结 · |连结 · |双解加成|借势 · |长夜将尽|白龙形态/.test(s)?'hot':'')+'">'+esc(s)+'</li>').join('')+'</ol>');
}
function traceTitle(pre){
 return pre?'示例牌序　'+names(pre.list,20):'当前牌序　'+names(board.line,8);
}
function summary(){
 const pre=route(),line=pre?pre.list:board.line, states=pre?[T.start(board.cfg)]:board.states;
 if(pre)for(const a of line)states.push(T.apply(states.at(-1),a));
 const header='<tr><th>每步之后</th>'+T.ids.map(id=>'<th>'+T.forms[id].name+'</th>').join('')+'</tr>';
 const body=states.map((lanes,i)=>'<tr><th>'+(i?i+' · '+esc(line[i-1].name):'起手')+'</th>'+T.ids.map(id=>{
  const l=lanes[id],r=T.result(l),s=l.state,last=l.path.at(-1);
  if(l.stop)return '<td class="red">'+(l.stop.at===i?esc(l.stop.reason):'已停下')+'</td>';
  const effects=(last?.events||[]).filter(e=>['link','response','redeem'].includes(e.type)).map(e=>e.type==='link'?'系'+e.knot:e.type==='response'?e.name:'省'+e.saved+'费');
  return '<td>'+r.damage+' / '+r.block+' / '+r.energy+'<small>'+esc(effects.join(' · '))+(s.pending?'待选择':'')+'</small></td>';
 }).join('')+'</tr>').join('');
 dialog('一步一步对照','<p>每格依次为累计伤害、当前格挡、剩余能量。'+(pre?'这里演示「'+esc(names(line,15))+'」，尚未算入实打。':'')+'</p>'+
 '<div class="scroll"><table><thead>'+header+'</thead><tbody>'+body+'</tbody></table></div>'+btn('night','比较长夜将尽'),'wide');
}
function night(){
 const pre=route(),line=pre?pre.list:board.line;
 const off=T.run({...board.cfg,night:false},line),on=T.run({...board.cfg,night:true},line);
 function row(l){
   if(l.stop)return '<span class="red">第 '+l.stop.at+' 步停下</span>';
   const v=T.result(l),after=l.state.pending||l.state.status!=='playing'?null:T.advance(l,E);
   const post=after?.state.strength??v.power;
   return v.damage+' / '+v.block+' / '+v.power+'<small>现在收笔　'+(after&&!after.stop?'力量 '+post:'—')+'</small>';
 }
 const baseline=board.cfg.inHand?'':'<tr class="anchor"><th>不带白龙</th><td>'+row(T.control({...board.cfg,night:false},line))+'</td><td>'+row(T.control({...board.cfg,night:true},line))+'</td></tr>';
 const html=baseline+T.ids.map(id=>'<tr><th>'+T.forms[id].name+'</th><td>'+row(off[id])+'</td><td>'+row(on[id])+'</td></tr>').join('');
 dialog('白龙形态 × 长夜将尽','<div class="night">'+art('R20')+'<div><h3>长夜将尽 · 1 费能力</h3><p>'+esc(T.byId.R20.text)+'</p></div></div>'+
  '<p>每行都走相同的牌序。左右两列只差开局是否多放一张未升级的长夜将尽。'+(board.cfg.inHand?'这局要亲手变身，为保留实际费用和起手，不列无形态对照。':'第一行不带白龙，方便单看长夜的收益。')+'</p>'+
  '<p><strong>'+esc(traceTitle(pre))+'</strong><br>每格依次为总伤、当前格挡、当前力量。小字预演立刻结束回合后的力量。</p>'+
  '<div class="scroll"><table><thead><tr><th>形态</th><th>不预置长夜</th><th>预置长夜</th></tr></thead><tbody>'+html+'</tbody></table></div>'+
  '<p>每次转意都能拿挡。只要本回合有过续写，最后即使转意，收笔仍得 2 力量。整回合空过时，白龙会留爪，长夜不给力量。</p>'+
  btn('newNight','重开「长夜将尽」局面','class="primary"')+' '+btn('summary','逐步对照'));
}

function gear(){
 const c=board.cfg;
 config={deck:c.deck.slice(),scene:c.scene,plus:false};
 const options=(items,val)=>items.map(([key,title])=>'<option value="'+key+'"'+(key===val?' selected':'')+'>'+title+'</option>').join('');
 dialog('换牌与开局','<form id="settings">'+
  '<div class="switches"><label>上回合的结<select id="initial">'+options([['爪','爪结'],['翼','翼结'],['','空结']],c.knot||'')+'</select></label>'+
  '<label>每回合能量<select id="charge">'+options([2,3,4,5,6].map(n=>[n,n+' 费']),c.energy)+'</select></label>'+
  '<label>白龙形态<select id="initialForm">'+options([[0,'已变身'],[1,'起手持有']],+c.inHand)+'</select></label></div>'+
  '<div class="switches checks">'+[['plus','升级形态'],['night','预置长夜将尽'],['twin','双生龙结']].map(([k,l])=>'<label><input type="checkbox" id="config_'+k+'"'+checked(c[k])+'>'+l+'</label>').join('')+'</div>'+
  '<label for="cardsInput"><strong>从左到右放牌</strong></label> <small id="count"></small><p>用牌名或编号，空格分开。加号表示升级。若选择起手持有，白龙形态会自动排第一，另取前四张。</p>'+
  '<textarea spellcheck="false" id="cardsInput" rows="3" maxlength="700"></textarea><p id="issue" role="alert"></p>'+
  '<div class="spread conf-buttons"><div>'+btn('clearDeck','清空','type="button"')+btn('restore','还原牌组','type="button"')+btn('pop','移除末张','type="button"')+'</div>'+
  '<button class="primary" type="submit" id="apply">用这组牌重开</button></div>'+
  '<p class="info">改变牌组后切换到自选局面，使用 180 生命的单只木偶。只改能量、旧结或形态时保留原局面。设置在重开后生效。</p>'+
  '</form><div class="list-tools picker"><input id="find" type="search" placeholder="搜索卡名、编号或牌文" aria-label="搜索卡牌">'+
  '<select id="category" aria-label="卡牌分类"><option value="">全部卡牌</option><option>攻击</option><option>技能</option><option>能力</option></select>'+
  '<label><input type="checkbox" id="enhanced">加入升级版</label></div><span id="deckMsg" role="status"></span><div id="pool"></div>','wide');
 $('cardsInput').value=c.deck.map(T.label).join(' ');
 $('settings').onsubmit=ev=>{
  ev.preventDefault();
  try{
    const deck=T.parse($('cardsInput').value);
    const use=deck.join(' ')===config.deck.join(' ')?config.scene:'custom';
    const cfg={scene:use,deck,plus:$('config_plus').checked,night:$('config_night').checked,twin:$('config_twin').checked,
      inHand:$('initialForm').value==='1',energy:+$('charge').value,knot:$('initial').value||null};
    board.reset(cfg);setAddress();close();draw();
  }catch(err){$('issue').textContent=err.message;}
 };
 $('find').oninput=catalog;$('category').onchange=catalog;$('enhanced').onchange=catalog;
 $('cardsInput').oninput=validate;
 validate();catalog();
}
function validate(){
 const s=$('cardsInput').value;
 let issue='',list=[];
 try{list=T.parse(s)}catch(err){issue=err.message}
 $('count').textContent=list.length?list.length+' / 50 张':'';
 $('issue').textContent=issue;$('apply').disabled=!!issue;
 $('cardsInput').setAttribute('aria-invalid',String(!!issue));
}
function catalog(){
 const filter=$('category').value,plus=$('enhanced').checked,q=$('find').value.toLowerCase().trim();
 const pool=CARDS.filter(c=>c.id!=='R26'&&(!filter||c.type===filter)&&[c.name,c.id,c.text,c.plus||''].join(' ').toLowerCase().includes(q));
 $('pool').innerHTML=pool.map(c=>{
   const up=plus&&!!c.plus,k=c.id+(up?'+':'');
   const txt=up?c.plus:c.text;
   return btn('append',art(c.id,'',true)+'<span><strong>'+esc(T.label(k))+'</strong><small> '+(up?c.costPlus:c.cost)+' 费 · '+c.type+'</small><span>'+esc(txt)+'</span></span>',attr('key',k)+' title="加入'+esc(T.label(k))+'"');
 }).join('')||'<p>找不到这张牌。白龙形态已单独放好。</p>';
}
function deckEdit(k){
 const t=$('cardsInput'),v=t.value.trim();$('deckMsg').textContent='';
 if(k==='restore')t.value=config.deck.map(T.label).join(' ');
 else if(k==='clearDeck')t.value='';
 else if(k==='pop')t.value=v.split(/[\s，,、]+/).slice(0,-1).join(' ');
 else{
  if(v.split(/[\s，,、]+/).filter(Boolean).length>=50){$('deckMsg').textContent='牌组已满。';return;}
  t.value=(v+' '+T.label(k)).trim();
  $('deckMsg').textContent='已加入 '+T.label(k)+' · 共 '+t.value.split(/[\s，,、]+/).filter(Boolean).length+' 张';
 }
 t.scrollTop=t.scrollHeight;validate();
}
async function link(){
 const address=location.href.split('#')[0]+board.hash();
 try{
   await navigator.clipboard.writeText(address);
   say('已复制本地复盘链接。仅在相同文件路径有效。');
 }catch{
   dialog('复制本地复盘链接','<p>链接包含当前开局设置和牌序，在同一台电脑、同一路径可重放。</p><textarea readonly rows="5" id="address"></textarea>');
   $('address').value=address;$('address').select();
 }
}
function halt(){
 if(!run)return false;
 clearTimeout(run.token);run=null;return true;
}
function step(){
 if(!run)return;
 const a=run.list[run.at++];board.add(a,true);
 if(run.at===run.list.length||board.here.stop)run=null;
 else run.token=setTimeout(step,1075);
 draw();flashSeal();
}
function watch(which){
 const sample=board.sample(which);
 if(!sample?.list.length)return say('这个开局没有可演示的牌序。');
 board.reset();
 run={list:sample.list,at:0};step();
}
function setAddress(){
 // Keep normal navigation compact. Explicit replay links contain the whole state.
 const hash='#'+board.cfg.scene+'/'+board.id;
 if(location.hash!==hash){try{history.replaceState(null,'',hash)}catch{/* A read-only preview still supports play. */}}
}
function scene(key){
 board.reset(T.trialSettings(key));setAddress();draw();
}
function play(uid){
 const card=board.page.hand.find(x=>x.uid===uid);
 if(!card||board.here.stop)return;
 if(!card.playable){say(card.reason);return;}
 board.act(uid);draw();flashSeal();
}
function act(a,d){
 if(a==='close')return close();
 const paused=halt();
 if(paused)draw(false);
 if(a==='demo'&&paused)return;
 const uid=+d.uid;
 switch(a){
 case 'help':return help();
 case 'jump':{
   const k=d.to==='top'?'rows':'field';
   $(k).scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
   return;
 }
 case 'seal':return sealRules();
 case 'log':return ledger();
 case 'night':return night();
 case 'summary':return summary();
 case 'newNight':close();return scene('night');
 case 'inspect':return inspect(uid);
 case 'pile':return pile(d.key);
 case 'config':return gear();
 case 'link':return link();
 case 'restore':case 'clearDeck':case 'pop':return deckEdit(a);
 case 'append':return deckEdit(d.key);
 case 'play':close();return play(uid);
 case 'demo':case 'alt':return watch(a);
 case 'undo':board.undo();break;
 case 'redo':board.redo();break;
 case 'reset':board.reset();break;
 case 'end':if(!board.here.stop)board.end();break;
 case 'ally':if(!board.here.stop)board.add({type:'ally',name:'伙伴追击'});break;
 case 'rewind':board.go(+d.index);break;
 case 'pick':{
   const {max}=board.page.pending;
   if(selection.includes(uid))selection=selection.filter(n=>n!==uid);
   else if(max===1)selection=[uid];
   else if(selection.length<max)selection.push(uid);
   else return say('至多选择 '+max+' 张。');
   return hand();
 }
 case 'confirm':board.choose(selection);break;
 case 'skip':board.choose([]);break;
 case 'target':board.choose([uid]);break;
 case 'toggle':board.set(d.key,!board.cfg[d.key]);break;
 case 'switch':board.id=d.id;setAddress();break;
 default:return;
 }
 draw();if(['target','skip','confirm','redo'].includes(a))flashSeal();
}
async function execute(action,data={}){
 try{await act(action,data)}catch(err){say(err.message)}
}
$('scene').innerHTML=Object.entries(T.scenes).map(([k,s])=>'<option value="'+k+'">'+esc(s.name)+'</option>').join('');
$('scene').onchange=()=>{
 halt();
 if($('scene').value==='custom'){$('scene').value=board.cfg.scene;gear();config.scene='custom'}
 else scene($('scene').value);
};
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');
 if(!b||b.disabled)return;
 execute(b.dataset.act,b.dataset);
});
$('hand').oncontextmenu=e=>{
 const b=e.target.closest('[data-uid]');if(!b||b.dataset.act==='target')return;
 e.preventDefault();execute('inspect',b.dataset);
};
$('modal').onclick=e=>{
 const r=$('modal').getBoundingClientRect();
 if(e.target===$('modal')&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))close();
};
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||$('modal').open||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
 const k=e.key.toLowerCase();
 if(k==='z'||k==='y'){e.preventDefault();execute(k==='z'?'undo':'redo');return;}
 if(k==='escape'&&run){halt();draw();return;}
 if(/^[1-9]$/.test(k)&&active()&&!board.page.pending){
   const c=board.page.hand[Number(k)-1];if(c)execute('play',{uid:c.uid});
 }
});
addEventListener('hashchange',()=>{
 try{const different=Table.open(location.hash);halt();close();board=different;draw()}
 catch(err){say(err.message)}
});
draw();if(loadError)say(loadError);
})();

