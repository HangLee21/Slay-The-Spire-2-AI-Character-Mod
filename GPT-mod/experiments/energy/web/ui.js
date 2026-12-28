(()=>{
'use strict';
const D=BreathRoom,$=id=>document.getElementById(id);
const name=k=>({beforeFist:'打击 · 手部修正前',oldB01:'旧版打击',oldB02:'旧版防御',WOUND:'伤口'}[k]||D.idmap[k]?.name||k);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const pic=(img,key)=>{if(!PICS[key])throw Error('缺少图像 '+key);if(img.dataset.ready===key)return;img.src=PICS[key];img.dataset.ready=key};
for(const img of document.querySelectorAll('[data-pic]'))pic(img,img.dataset.pic);
function inspect(key){
 const c=$('inspect');pic(c,key);c.alt=name(key);
 $('caption').textContent=name(key)+(key.startsWith('old')?'　·　v0.3.3':'　·　回能候选');
 $('lightbox').showModal();
}
document.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>inspect(b.dataset.zoom));
$('lightbox').onclick=ev=>{if(ev.target===$('lightbox'))$('lightbox').close()};
function figure(parent,key,title) {
 const n=document.createElement('figure');
 n.innerHTML='<button class="mini" aria-label="放大'+esc(title)+'"><span class="window"><img alt=""></span></button><figcaption>'+esc(title)+'</figcaption>';
 pic(n.querySelector('img'),key);
 n.querySelector('button').onclick=()=>inspect(key);
 $(parent).append(n)
}
for(const k of ['B01','B02']) {
 figure('paintGrid','old'+k,name(k)+' · 原画');
 figure('paintGrid',k,name(k)+' · 新画')
}
figure('fistPair','beforeFist','修正前');figure('fistPair','B01','修正后');
for(const k of ['C17','B01','B04','B02','U26','R11'])figure('nearby',k,name(k));
$('cover').onclick=()=>{const cover=$('nearby').classList.toggle('cover');$('cover').textContent=cover?'显示牌名':'隐藏牌名';$('cover').setAttribute('aria-pressed',cover)};
for(const id of ['thumb','large'])$(id).onclick=()=>{
 $('paintGrid').className=id;
 for(const b of ['thumb','large'])$(b).setAttribute('aria-pressed',b===id);
};
let opts,stack=[],pair=null,seed=42,early=false;
const lineFor=(which)=>{
 const head=pair[which].at(-1);
 const v=head.e.view(head.s);
 return (v.status==='won'?'胜利':v.status==='lost'?'败北':'第 '+v.turn+' 回合')+'　'+v.hp+' 生命　'+v.total.damage+' 伤害';
};
function side(old) {
 early=!!old;stack=pair[early?'old':'now'];paint();
}
$('oldRun').onclick=()=>side(true);$('newRun').onclick=()=>side(false);
$('shuffle').onclick=()=>{seed=seed===999?1:seed+1;early=false;reset()};
$('duel').onclick=()=>{begin('compare');$('table').scrollIntoView({block:'start'})};
const room=()=>stack.at(-1);
const dealMenu=$('case'),plus=$('plus'),twin=$('twin'),form=$('form');
D.keys.forEach((key,i)=>dealMenu.add(new Option((i+1)+'　'+D.cases[key].name,key)));
function begin(key){
 seed=42;early=false;opts=D.config(key);dealMenu.value=key;
 plus.checked=opts.plus;twin.checked=opts.twin;form.value=opts.breath?'breath':'game';
 $('formChoice').hidden=!['start','dragon','compare'].includes(key);
 reset()
}
function reset(){
 opts={id:dealMenu.value,plus:plus.checked,twin:twin.checked,breath:form.value==='breath'};
 const c=D.cases[opts.id];
 pair=null;
 $('match').hidden=!c.free;$('demoPaths').hidden=!!c.free;$('duel').hidden=!!c.free;
 $('reset').textContent=c.free?'两边重来':'重来';
 $('ask').textContent=c.sub;
 $('price').textContent=opts.plus?3:4;
 if(c.free){
   pair={now:[D.deal({...opts,seed})],old:[D.deal({...opts,old:true,seed})]};
   $('roundSeed').textContent='牌序 '+seed;
   side(early);return;
 }
 $('pathA').textContent=opts.id==='near'&&opts.plus?'落鳞后换气':c.la;
 $('pathB').textContent=c.lb;
 stack=[D.deal(opts)];paint()
}
for(const n of [plus,twin,form])n.onchange=reset;
dealMenu.onchange=()=>begin(dealMenu.value);
$('reset').onclick=reset;
function undo(){if(stack.length>1){stack.pop();paint()}}
$('undo').onclick=undo;
for(const [id,path] of [['pathA','a'],['pathB','b']])$(id).onclick=()=>{
 stack=D.example(opts,path);paint(true);
};
function issue(cmd){
 try{stack.push(D.move(room(),cmd));paint()}catch(e){$('notice').textContent=e.message;throw e}
}
$('end').onclick=()=>{
 if(room().s.status==='playing')issue({type:'end'});
 else if(pair){stack.length=1;paint()}else reset()
};
$('stacks').onclick=()=>{const hide=!$('stackInfo').hidden;$('stackInfo').hidden=hide;$('stacks').setAttribute('aria-expanded',!hide);$('stacks').textContent=hide?'看牌堆':'收起牌堆'};
function trail(){
 const list=[];
 for(let i=1;i<stack.length;i++){
   const r=stack[i],before=stack[i-1];
   if(before.s.pending){
    const p=before.s.pending,ex=r.s.events.find(x=>x.type==='exhaust'&&x.id);
    const discard=r.s.events.find(x=>x.type==='discard'&&x.id);
    if(discard)list.push('丢弃'+name(discard.id));
    else if(ex)list.push('消耗'+name(ex.id));
    else if(p.min===0)list.push(r.s.events.some(x=>x.type==='generate')?'放回牌顶':'跳过');
   }
   for(const e of r.s.events){
     if(e.type==='play')list.push(e.name);
     if(e.type==='hit'&&e.source==='龙息')list.push('吐息 '+e.amount)
   }
   if(before.s.turn!==r.s.turn)list.push('【第 '+r.s.turn+' 回合】');
 }
 return (list.length>12?'… → ':'')+list.slice(-12).join(' → ')
}
function preview(c,v){
 if(!c.playable){
   if(c.reason.includes('这张牌')&&c.reason.includes('本回合'))return '本轮已用过';
   if(c.id==='U26'&&c.reason.includes('其他'))return '缺少其他手牌';
   if(c.id==='C17'&&c.reason.includes('格挡'))return '还缺 '+Math.max(0,(c.plus?3:4)-v.block)+' 挡';
   if(c.id==='WOUND')return '可以作为材料';
   return c.reason.replace('。','');
 }
 if(early&&c.id==='C17')return '收笔为下回合存 1 费';
 if(early&&c.id==='U26')return '抽 2 弃 1，获得落鳞';
 if(c.id==='C17')return '−'+(c.plus?3:4)+' 格挡　+1 费';
 if(c.id==='U26')return v.hand.some(x=>x.id==='T01')?'落鳞能换 2 费':'手牌能换 1 费';
 if(c.id==='T01'&&v.hand.some(x=>x.id==='U26'&&x.playable))return '可交给换鳞';
 if(c.id==='R03')return '消耗剩余 '+v.energy+' 费';
 if(c.type==='能力')return '不解结';
 if(!v.knot)return c.type==='攻击'?'攻击':'技能';
 return (c.type==='攻击'?'爪':'翼')===v.knot?'续写':'转意'
}
function hand(v){
 const holder=$('hand');holder.replaceChildren();
 const pending=v.pending;
 $('answer').hidden=!pending;
 if(pending){
   $('answer').textContent=pending.title+'。'+(pending.min?'点选一张，或撤回。':'可以不选。');
   if(!pending.min){
    const skip=document.createElement('button');skip.textContent='跳过';skip.onclick=()=>issue({type:'choose',uids:[]});$('answer').append(skip)
   }
 }
 const options=pending?pending.options:v.hand;
 options.forEach((c,i)=>{
  const b=document.createElement('button'),chosen=pending&&pending.min===1;
  const drop=early&&chosen;
  const tag=drop?'丢弃此牌':pending?(chosen?(c.id==='T01'?'交出落鳞　+2 费':'消耗此牌　+1 费'):'放回抽牌堆顶'):preview(c,v);
  b.className='card'+(pending?' pay':['U26','C17'].includes(c.id)?' exchange':'');
  b.disabled=!pending&&!c.playable;
  b.innerHTML='<span class="window"><img alt=""><span class="cost">'+(c.cost??'–')+'</span><span class="num">'+(i+1)+'</span></span><b class="'+(c.plus?'up':'')+'">'+esc(c.name)+'</b><span class="txt">'+esc(c.text)+'</span><span class="state">'+esc(tag)+'</span>';
  pic(b.querySelector('img'),c.id);
  b.setAttribute('aria-label',(drop?'丢弃':pending?chosen?'消耗':'置顶':'打出')+c.name+'，'+tag);
  b.title=c.text+' '+tag;
  b.onclick=()=>issue(pending?{type:'choose',uids:[c.uid]}:{type:'play',uid:c.uid,target:c.target==='enemy'?0:null});
  holder.append(b)
 });
 if(!options.length){const t=document.createElement('p');t.className='empty';t.textContent='手牌已打完。可以结束回合，也可以撤回再试。';holder.append(t)}
}
function paint(demo=false){
 const r=room(),s=r.s,{v,next}=D.tally(r),c=D.cases[opts.id];
 if(pair){
  $('newStat').textContent=lineFor('now');$('oldStat').textContent=lineFor('old');
  $('newRun').setAttribute('aria-pressed',!early);$('oldRun').setAttribute('aria-pressed',early);
 }
 const over=v.status!=='playing',ending=v.canEnd?r.e.step(s,{type:'end'}):null;
 $('energy').textContent=v.energy;$('turn').textContent='第 '+v.turn+' 回合';
 $('knot').textContent=v.knot?v.knot+'结待解':'空结';$('mark').hidden=!v.knot;
 if(v.knot)pic($('mark'),v.knot==='爪'?'claw':'wing');
 $('block').textContent=v.block;$('intent').textContent=over?'–':v.enemies[0].intent.total;
 $('dmg').textContent=v.total.damage;
 $('risk').textContent=ending?Math.max(0,v.hp-ending.hp):'–';$('risk').style.color=ending&&v.hp>ending.hp?'#ffac9a':'var(--teal)';
 $('end').disabled=!!v.pending;$('end').textContent=over?'再试一手':'结束回合';
 $('undo').disabled=stack.length<2;
 $('hp').textContent='生命 '+v.hp+' / '+v.maxHp;
 $('relic').textContent=opts.twin?'双生龙结':'六瓣结';
 $('kNext').textContent=(v.finish?'收笔留'+v.finish+'结':'收笔不留结')+(v.powers.some(x=>x.id==='R26')?' · '+(opts.breath?'双结吐息':'白龙形态'):'');
 $('total').textContent=opts.breath&&v.powers.some(x=>x.id==='R26')?'预计吐息 '+next+' 伤':'木偶剩余 '+v.enemies[0].hp+' 生命';
 hand(v);
 const path=trail();
 $('flow').textContent=path||(pair?(early?'原效果　·　换气收笔存费，换鳞抽二弃一再造鳞。':'回能版　·　多余的格挡和愿意交出的手牌都能换成能量。'):'试试上面两种牌序，或自己出牌。');
 const spent=v.hand.some(x=>x.reason.includes('本回合已经打出过这张牌'));
 let hint='这一轮的敌人准备打 '+v.enemies[0].intent.total+'。换气要先付格挡，换鳞要交出另一张牌。';
 if(early)hint='换气只在收笔时给下一轮加费，打出后消耗。换鳞先抽两张，再丢一张，最后造鳞。';
 if(path){
   const last=v.log.at(-1)||'';
   hint=(v.pending?(v.pending.min?(early?'丢弃一张手牌后获得落鳞。':'消耗一张手牌后回能。'):'选一张放回牌顶，或直接跳过。'):(v.log.slice(-2).join(' ')).replaceAll('收束 ·','白龙 ·'));
   if(last.includes('回合开始'))hint=(early?'':'新一轮可以重新使用回能牌。')+last;
 }
 if(demo||!v.hand.length&&!v.pending)hint='当前 '+v.energy+' 费，'+v.block+' 格挡，累计打出 '+v.total.damage+' 点伤害。'+(ending?(v.hp===ending.hp?'现在收笔能挡住这次攻击。':'现在收笔会失去 '+(v.hp-ending.hp)+' 点生命。'):'');
 if(demo&&opts.id==='keep')hint=opts.plus?'换鳞+ 已留到第二轮，可以等鳞雨造鳞。':'普通换鳞已被弃掉。勾选升级再比较这一手。';
 if(demo&&opts.id==='near'&&v.hand.some(c=>c.id==='C17'&&!c.playable))hint='落鳞的 3 点格挡还差 1 点。勾选升级后，再试落鳞接换气。';
 if(spent&&!v.pending)hint='同一张回能牌已经回到手里。本回合不能再用，下一回合恢复。';
 if(opts.breath&&v.powers.some(x=>x.id==='R26')&&v.canEnd)hint+=' 当前吐息 '+next+'。';
 if(over)hint=v.status==='won'?'木偶战结束，你赢了。':'本局结束，可以撤回一步试别的顺序。';
 $('notice').textContent=hint;
 $('stackInfo').innerHTML=[['抽牌堆',v.draw],['弃牌堆',v.discard],['消耗堆',v.exhaust],['能力',v.powers]].map(([key,a])=>'<p><b>'+key+' '+a.length+'</b>'+a.map(x=>esc(x.name)).join('、')+'</p>').join('')+'<p>'+v.log.slice(-6).map(t=>esc(t.replaceAll('收束 ·','白龙 ·'))).join('　')+'</p>';
}
document.addEventListener('keydown',e=>{
 if($('lightbox').open||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target.closest('input,select'))return;
 if(e.key.toLowerCase()==='z')undo();
 if(/^[1-9]$/.test(e.key))$('hand').children[Number(e.key)-1]?.click();
});
const key=location.hash.slice(1);begin(D.keys.includes(key)?key:'bridge');
if(key==='handcheck')requestAnimationFrame(()=>$('handcheck').scrollIntoView({block:'start'}));
})();
