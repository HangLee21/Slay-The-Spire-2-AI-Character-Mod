(()=>{
'use strict';
const $=id=>document.getElementById(id);
let deck='mixed';
const keys=['base','live','loop','once','silk'];
const title={base:'无形态',live:'现版',loop:'回环',once:'一线',silk:'收束'};
function paint(){
 const n=+$('phase').value,pre=n===4,tab=research[pre?'precast':'paid'][deck];
 const latest=k=>tab[k][pre?0:n];
 const max=Math.max(1,...keys.map(k=>latest(k).damage));
 $('values').innerHTML=keys.map(k=>{
  const v=latest(k);
  return '<tr class="'+(k==='silk'?'chosen':'')+'"><td>'+title[k]+'</td><td><span class="meter"><i style="width:'+v.damage/max*100+'%"></i></span>'+v.damage.toFixed(1)+'</td>'+['blocks','draws','opened','lost'].map(f=>'<td>'+v[f].toFixed(1)+'</td>').join('')+'</tr>'
 }).join('');
 function delta(key,cutoff=.05){let d=latest('silk')[key]-latest('base')[key];return Math.abs(d)<cutoff?'相同':(d>0?'多 ':'少 ')+Math.abs(d).toFixed(1);}
 $('finding').textContent=(pre?'只看变身后一回合':n===0?'第一回合':(n+1)+' 回合累计')+'，收束比无形态的平均伤害'+delta('damage')+'，平均失血'+delta('lost')+'。';
 const b=research.paid[deck],j=b.silk.findIndex((x,i)=>x.damage>=b.base[i].damage);
 $('detail').textContent=pre?'已在场的收束平均解结 '+latest('silk').opened.toFixed(2)+' 次。此处没有双生或长夜，基础遗物是六瓣结。':
  (j===-1?'这副牌在前四回合内还没追回开局让出的伤害。':'这副牌的累计伤害到第 '+(j+1)+' 回合才追上无形态。')+' 失血另计，追上伤害不代表收回了生命。';
 const names=research.decks[deck].split(' ');$('list').textContent=names.length+' 张 · '+names.map(k=>cardNames[k]).join('、')+'。';
 for(const b of document.querySelectorAll('[data-pack]')) b.setAttribute('aria-pressed',deck===b.dataset.pack);
}
for(const b of document.querySelectorAll('[data-pack]')) b.onclick=()=>{deck=b.dataset.pack;paint()};
$('phase').onchange=paint;paint()
})();
