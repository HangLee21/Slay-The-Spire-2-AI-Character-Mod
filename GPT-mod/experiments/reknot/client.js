const T=Reknot,$=id=>document.getElementById(id);
let c=T.config('first'),mode='tie',actions=[];
const checkboxes=['dragon','night','twins','upgrade','upPower'];
const knot=k=>'<span class="'+(k==='爪'?'claw':k==='翼'?'wing':'neutral')+'">'+(k?k+'结':'无结')+'</span>';
const metric=(title,x)=>'<div class="metric"><small>'+title+'</small><strong>'+x+'</strong></div>';
function nav(element,items,chosen,fn){
 $(element).replaceChildren(...Object.entries(items).map(([key,name])=>{
   const b=document.createElement('button');
   b.textContent=name;
   b.setAttribute('aria-pressed',key===chosen);
   if(key===chosen)b.className='active';
   b.onclick=()=>{fn(key);render()};
   return b;
 }));
}
function run(m){return T.replay(cards,c,m,actions)}
function render(){
 const initial=run(mode);
 let warning='';
 if(initial.blocked){
   warning=initial.blocked+'，已停在上一步。';
   actions=actions.slice(0,initial.rows.length);
 }
 const {v,s,rows}=run(mode);
 $('preset').value=c.id;
 $('message').textContent=warning|| (v.status==='won'?'木偶倒下了，可以撤销或重开。':v.status==='lost'?'试练结束，可以撤销或重开。':'');
 $('message').hidden=!$('message').textContent;
 nav('modes',T.modes,mode,key=>mode=key);
 nav('knots',{'':'无结',爪:'爪结',翼:'翼结'},c.knot||'',key=>c.knot=key||null);
 for(const id of checkboxes)$(id).checked=c[id];
 $('upPower').disabled=!c.night&&!c.dragon;
 $('tip').textContent=T.presets[c.id].tip;
 $('demo').textContent='示范牌序 · '+T.presets[c.id].route.split(' ').length+' 张';
 $('undo').disabled=!actions.length;$('end').disabled=!v.canEnd;
 const foe=v.enemies[0];
 $('turn').innerHTML='<b>第 '+v.turn+' 回合</b>　留白 '+v.hp+'/'+v.maxHp+'　·　木偶 '+foe.hp+'　·　'+foe.intent.text+(foe.vulnerable?'　易伤 '+foe.vulnerable:'');
 $('state').innerHTML=metric('现在待解',knot(v.knot))+'<span>→</span>'+metric('此刻收笔留',knot(v.finish))+'<span class="sep"></span>'+metric('能量',v.energy+' / 3')+metric('格挡',v.block);
 const dragon=T.dragonForecast(s);
 const power=c.dragon?'　·　白龙'+(c.upPower?'+':'')+(dragon.hit?'下一次　续写 '+dragon.hit+' 伤 / 转意 '+dragon.block+' 挡':'本回合已发动'):'';
 $('line').innerHTML=(mode==='old'?'原版只在收笔时指定结。':mode==='tie'?'先解现结，再系新结。每个牌名每回合接一次，白龙每回合发动一次。':'每张都能接，白龙每次都发动。')+power;
 $('hand').replaceChildren(...v.hand.map(card=>{
    const b=document.createElement('button'),tie=['B03','B04'].includes(card.id),attack=card.type==='攻击';
    b.className='card '+(attack?'attack':'skill');b.disabled=!card.playable;
    const old=v.knot;
    const r=!old?'':old===(attack?'爪':'翼')?(attack?'续写 +4伤':'续写 +4挡'):'转意抽 1';
    const k=card.id==='B03'?'翼':'爪';
    const after=tie&&mode!=='old'?(mode==='tie'&&s.flags['tie'+card.id]?'接结已用':'系'+k+'结'):'';
    const badge=b.disabled?(card.reason||'不可用'):[r,after].filter(Boolean).join(' → ')||'打出';
    b.title=card.name+' · '+card.text+' '+badge;
    b.innerHTML='<span class="art art-'+card.id+'"></span><span class="cost">'+card.cost+'</span><span class="title">'+card.name+'</span><span class="desc">'+card.text+'</span><span class="effect '+(after?(k==='爪'?'claw':'wing'):'neutral')+'">'+badge+'</span>';
    b.onclick=()=>{actions.push(card.id);render()};
    return b;
 }));
 $('tags').innerHTML=rows.length?rows.map(r=>'<div class="tag">'+(r.end?'第 '+r.turn+' 回合收笔':r.label+(r.answer?' · '+r.answer:''))+(r.knot?' → '+knot(r.knot):'')+'</div>').join(''):'点一张手牌，或用「示范牌序」看三种规则的差别。';
 $('tags').scrollTop=$('tags').scrollHeight;
 $('compare').innerHTML=Object.entries(T.modes).map(([m,name])=>{
   const {v,drawn,blocked}=run(m);
   return '<tr class="'+(m===mode?'current':'')+'"><td>'+name+'</td>'+(blocked?'<td colspan="8">'+blocked+'，无法复现余下牌序</td>':[v.total.damage,v.block,v.opened,v.continues,v.pivots,drawn,v.energy,v.strength].map(x=>'<td>'+x+'</td>').join(''))+'</tr>';
 }).join('');
 $('next').textContent='抽牌堆顶起 · '+(v.draw.map(x=>x.name).join(' / ')||'空')+'　弃牌 '+v.discard.length+'　消耗 '+v.exhaust.length;
 $('log').innerHTML=[...v.log].reverse().map(x=>'<p>'+x+'</p>').join('');
}
$('preset').innerHTML=Object.entries(T.presets).map(([id,p])=>'<option value="'+id+'">'+p.name+'</option>').join('');
$('preset').onchange=e=>{c=T.config(e.target.value);actions=[];render()};
for(const id of checkboxes)$(id).onchange=()=>{c[id]=$(id).checked;render()};
$('undo').onclick=()=>{actions.pop();render()};
$('reset').onclick=()=>{actions=[];render()};
$('demo').onclick=()=>{actions=T.presets[c.id].route.split(' ');render()};
$('end').onclick=()=>{actions.push('end');render()};
render();
