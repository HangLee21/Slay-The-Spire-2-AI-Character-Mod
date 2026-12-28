'use strict';
const T=Weave,$=id=>document.getElementById(id);
let c=T.config('write'),mode='memory',actions=[],draft=[];
const switches=['dragon','night','twins','upgrade','upPower','plain'];
const tint=k=>k==='爪'?'claw':k==='翼'?'wing':'neutral';
const join=ks=>ks.map(k=>'<span class="'+tint(k)+'">'+k+'</span>').join(' → ');
function line(ks){
 return '<div class="cord">'+(ks.length?ks.map(a=>'<div class="bead"><span class="pip '+tint(a.k)+'">'+a.k+'</span><small>'+a.tag+'</small></div>').join('<span class="divider">→</span>'):'<span class="sub">无结</span>')+'</div>';
}
function nav(id,items,chosen,fn){
 $(id).replaceChildren(...Object.entries(items).map(([key,name])=>{
   const b=document.createElement('button');b.textContent=name;b.classList.toggle('active',key===chosen);
   b.setAttribute('aria-pressed',key===chosen);b.onclick=()=>{fn(key);render()};return b;
 }));
}
function run(m){return T.replay(cards,c,m,actions)}
const token=(opts,card)=>card.id+'#'+opts.filter(r=>r.id===card.id).indexOf(card);
const desc=(s,card)=>{
 const custom=mode!=='old',k=s.knot,id=card.id,attack=card.type==='攻击';
 if(card.id==='WITHER')return '收笔时受 '+(s.level+1)*3+' 伤';
 if(card.type==='能力'&&card.playable)return '开启能力';
 if(!card.playable)return card.reason||'不可用';
 const prepare=custom&&['C10','C13','U21'].includes(id);
 const bind=custom&&({B03:'翼',B04:'爪',C10:'翼',U21:'爪',C13:'爪',U13:'翼爪',A01:'爪翼'}[id]);
 const current=!k?'':prepare?'保留'+k:k===(attack?'爪':'翼')?(attack?'爪 +4伤':custom&&id==='U17'?'翼 +4挡 ×2':'翼 +4挡'):(custom&&id==='U17'?'转意抽 2':'转意抽 1');
 const space=2-s.knots.length+Number(!!k&&!prepare);
 let after='';
 if(bind)after=s.flags['tie'+id]?'已系过':!space?'结已满':(id==='C13'?'可系':'系')+bind.slice(0,space);
 if(custom&&id==='U05'&&s.knots.length>1)after='可解'+s.knots[1].k;
 if(custom&&!after&&s.knots.length>1)after='余'+s.knots[1].k;
 return [current,after].filter(Boolean).join(' → ')||'打出';
};
function showChoice(pending){
 $('choice').hidden=!pending;if(!pending)return;
 const p=pending,picks=[];
 $('chooseTitle').textContent=p.title+'　选 '+(p.min===p.max?p.max:p.min+' 至 '+p.max)+' 张';
 $('peek').textContent=p.peek.length?'牌顶 · '+p.peek.map(r=>r.name).join(' / '):'';
 function update(){
   $('submit').disabled=picks.length<p.min;
   $('submit').textContent=picks.length?'确定选择':p.min?'请选择':'跳过';
   $('choices').replaceChildren(...p.options.map(card=>{
     const b=document.createElement('button');b.textContent=card.label;b.title=card.text||'';
     b.classList.toggle('selected',picks.includes(card));b.onclick=()=>{
       const i=picks.indexOf(card);
       if(i!==-1)picks.splice(i,1);else if(p.max===1)picks.splice(0,1,card);else if(picks.length<p.max)picks.push(card);
       update();
     };return b;
   }));
 }
 $('submit').onclick=()=>{actions.push('@'+picks.map(r=>token(p.options,r)).join(','));render()};update();
}
function render(){
 let main=run(mode);
 const warning=main.blocked;
 if(warning)actions=actions.slice(0,main.rows.length);
 const {s,v,rows}=main,p=T.presets[c.id],custom=c.deck!==p.deck;
 $('preset').value=c.id;
 const msg=warning?warning+'，停在上一步。':v.status==='won'?'战斗胜利。':v.status==='lost'?'试练结束。':'';
 $('message').hidden=!msg;$('message').textContent=msg;
 nav('modes',T.modes,mode,k=>mode=k);
 nav('knots',{'':'无结',爪:'爪结',翼:'翼结'},c.knot||'',k=>c.knot=k||null);
 for(const id of switches)$(id).checked=c[id];$('upPower').disabled=!c.dragon&&!c.night;
 $('tip').textContent=custom?'自选 '+c.deck.split(' ').length+' 张。前五张起手，按加入顺序抽牌。'+(p.discard?'初始弃牌堆有追问。':''):p.tip;
 $('demo').disabled=custom;$('demo').textContent=custom?'自选牌组':'示范牌序 · '+p.route.split(' ').filter(a=>!a.startsWith('@')&&a!=='end').length+' 张';
 $('advance').hidden=c.id!=='full'||custom;
 $('advance').disabled=v.status!=='playing'||actions.length>=p.route.split(' ').length;
 $('undo').disabled=!actions.length;$('end').disabled=!v.canEnd;
 const foe=v.enemies[0];
 $('turn').innerHTML='<b>第 '+(v.turn+(p.offset||0))+' 回合</b>　留白 '+v.hp+'/'+v.maxHp+'　·　'+foe.name+' '+foe.hp+(foe.block?'（挡 '+foe.block+'）':'')+'　·　'+foe.intent.text+(foe.weak?'　虚弱 '+foe.weak:'')+(foe.vulnerable?'　易伤 '+foe.vulnerable:'');
 const queue=T.queue(s).map(a=>({k:a.k,tag:a.born<s.turn?'上回合':'新系'})),future=T.next(s,v).map((k,i)=>({k,tag:i?'第二枚':'第一枚'}));
 $('state').innerHTML='<div class="metric big"><small>现在待解　·　从左到右</small>'+line(queue)+'</div><div class="metric big"><small>此刻收笔，下回合带着</small>'+line(future)+'</div><div class="metric"><small>剩余能量</small><strong class="gold">'+v.energy+' / 4</strong></div><div class="metric"><small>当前格挡</small><strong class="wing">'+v.block+'</strong></div>';
 const f=LiuEngine.noteForm(s),fore=LiuEngine.dragonForecast(s);
 $('grain').hidden=!s.glass||s.noStatus;
 $('grain').innerHTML='<b>距下张凋萎还要打 '+(6-s.sand)+' 张</b>　'+('◆'.repeat(s.sand)+'◇'.repeat(6-s.sand))+'　·　凋萎每张 '+(s.level+1)*3+' 伤　·　手中 '+v.hand.filter(x=>x.id==='WITHER').length+' 张　·　沙漏力量 '+foe.strength+'　·　人工制品 '+foe.artifact;
 const tile=(key,r,total)=>{
   const a=key==='爪',art=cards.find(row=>row.name===r?.name.replace(/\+$/,''));
   return '<div class="record '+(a?'claw':'wing')+'"><span class="art '+(art?'art-'+art.id:'empty')+'"></span><div><small>'+key+' · '+(a?'回合末群伤':'回合末格挡')+'</small>'+(r?r.name:'尚未记下')+'</div><strong>'+total+'</strong></div>';
 };
 $('records').innerHTML=mode==='turn'?'':tile('爪',f.claw[0],f.hit)+tile('翼',f.wing[0],f.guard);
 $('line').innerHTML=v.status!=='playing'?'本场已结束，可撤销或重开。':v.pending?'请先完成选牌。':!v.powers.some(r=>r.id==='R26')?'白龙尚未变身。先打出 3 费白龙形态，或勾选预置。':mode==='turn'?('按回合成长 · '+(fore.hit?'解旧爪追击 '+fore.hit:fore.block?'解旧翼格挡 '+fore.block:'等待下一枚旧结')):!LiuEngine.ready(s)?'已经变身，从下回合开始记录。':(mode==='crest'?'只记直接触发续写的牌。':'白龙只记最强的一攻一守。')+' 空过也能触发，不计作出牌。';
 showChoice(v.pending);
 $('hand').replaceChildren(...v.hand.map(card=>{
   const b=document.createElement('button'),badge=desc(s,card);
   b.className='card '+(card.id==='WITHER'?'status':card.type==='攻击'?'attack':card.type==='技能'?'skill':'power');b.disabled=!card.playable;
   const head=card.type==='攻击'?'claw':card.type==='技能'?'wing':'neutral';
   b.title=card.name+' · '+card.text+' '+badge;
   b.innerHTML='<span class="art art-'+(card.id==='WITHER'?'Wither'+Math.min(3,s.level+1):card.id)+'"></span><span class="cost">'+(card.cost??'—')+'</span><span class="title">'+card.name+'</span><span class="desc">'+card.text+'</span><span class="effect '+head+'">'+badge+'</span>';
   b.onclick=()=>{actions.push(token(v.hand,card));render()};return b;
 }));
 const trail=[];
 for(const r of rows){
   if(!r.choice||!trail.length){trail.push({...r});continue}
   const last=trail.at(-1);
   last.label+='（'+r.label+'）';last.line=r.line;last.replies.push(...r.replies);last.extra+=r.extra;last.flashes.push(...r.flashes);
 }
 $('tags').innerHTML=trail.length?trail.map(r=>'<div class="tag">'+(r.end?'第 '+r.turn+' 回合收笔':(r.choice?'选 · ':'')+r.label)+(r.replies.length?'　<strong>'+r.replies.join(' / ')+'</strong>':'')+(r.extra?' ×2':'')+r.records.map(x=>'　记下 '+x.value).join('')+r.flashes.map(f=>'　白龙 '+(f.hit||0)+' 伤 / '+(f.guard||f.block||0)+' 挡').join('')+(r.line.length?'　留下 '+join(r.line):'')+'</div>').join(''):'点选手牌开始。也可以点示范牌序，再撤销一步试试别的打法。';
 $('tags').scrollTop=$('tags').scrollHeight;
 $('compare').innerHTML=Object.entries(T.modes).map(([m,title])=>{
   const {v,s,drawn,blocked}=run(m);
   return '<tr class="'+(m===mode?'current':'')+'"><td>'+title+'</td>'+(blocked?'<td colspan="8">'+blocked+'，无法继续</td>':[v.total.damage,v.hp,v.total.plays,drawn,s.injected,s.added,m==='turn'?'—':s.breathed,s.scorched].map(x=>'<td>'+x+'</td>').join(''))+'</tr>';
 }).join('');
 $('next').textContent='抽牌堆顶起 · '+(v.draw.map(x=>x.name).join(' / ')||'空')+'　弃牌 '+v.discard.length+'　消耗 '+v.exhaust.length+'　能力 '+(v.powers.map(p=>p.name).join('、')||'无');
 $('log').innerHTML=[...v.log].reverse().map(x=>'<p>'+x+'</p>').join('');
}
$('preset').innerHTML=Object.entries(T.presets).map(([k,p])=>'<option value="'+k+'">'+p.name+'</option>').join('');
$('preset').onchange=e=>{c=T.config(e.target.value);actions=[];render()};
for(const id of switches)$(id).onchange=()=>{c[id]=$(id).checked;render()};
$('undo').onclick=()=>{actions.pop();render()};
$('reset').onclick=()=>{actions=[];render()};
$('demo').onclick=()=>{actions=T.presets[c.id].route.split(' ');render()};
$('advance').onclick=()=>{
 const a=T.presets[c.id].route.split(' ');
 const pos=actions.every((x,i)=>x===a[i])?actions.length:0;
 const end=a.indexOf('end',pos);actions=a.slice(0,end===-1?a.length:end+1);render();
};
$('end').onclick=()=>{actions.push('end');render()};
const byId=Object.fromEntries(cards.map(r=>[r.id,r]));
$('changes').innerHTML='<table><thead><tr><th>位置</th><th>云回原版</th><th>双结</th><th>升级后</th></tr></thead><tbody>'+Object.entries(T.change).map(([id,[role,t,u]])=>'<tr><td><b>'+byId[id].name+'</b><br>'+role+'</td><td>'+byId[id].text+'</td><td class="detail">'+t+'</td><td>'+u+'</td></tr>').join('')+'</tbody></table>';
$('read').onclick=()=>$('rules').showModal();$('close').onclick=()=>$('rules').close();
function listDeck(){
 $('apply').disabled=!draft.length;
 $('count').textContent=draft.length+' 张';
 $('deck').replaceChildren(...draft.map((id,i)=>{
   const b=document.createElement('button');b.textContent=(id==='WITHER'?'凋萎':byId[id.replace('+','')].name+(id.endsWith('+')?'+':''))+' ×';b.onclick=()=>{draft.splice(i,1);listDeck()};return b;
 }));
}
function listCards(){
 const query=$('query').value.trim();
 const items=T.variant(cards,mode).filter(r=>(r.name+r.text+r.id+(T.change[r.id]?.[0]||'')).includes(query)).sort((a,b)=>Number(!!T.change[b.id])-Number(!!T.change[a.id]));
 $('catalog').replaceChildren(...items.map(r=>{
   const b=document.createElement('button');b.className='pick';
   b.innerHTML='<span class="art art-'+r.id+'"></span><span><b>'+r.name+'</b>　'+r.cost+' 费 · '+r.type+'<small>'+r.text+'</small></span>';
   b.onclick=()=>{draft.push(r.id);listDeck();$('deck').scrollTop=$('deck').scrollHeight};return b;
 }));
}
$('edit').onclick=()=>{draft=c.deck.split(' ');$('query').value='';listDeck();listCards();$('builder').showModal()};
$('clear').onclick=()=>{draft=[];listDeck()};
$('query').oninput=listCards;
$('cancel').onclick=()=>$('builder').close();
$('apply').onclick=()=>{c.deck=draft.join(' ');actions=[];$('builder').close();render()};
render();