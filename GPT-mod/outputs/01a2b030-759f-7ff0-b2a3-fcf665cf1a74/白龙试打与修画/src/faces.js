(function(){
'use strict';
const $=k=>document.getElementById(k), all=PAINTINGS, edits=all.filter(x=>x.tag);
const hashID=()=>location.hash.substring(1);
let index=Math.max(0,edits.findIndex(x=>x.id===hashID())), mode='focus',large,sequence,fresh=true,detail=false;
const view=$('viewer'),lib=$('library');
function el(tag,text){const n=document.createElement(tag);if(text)n.textContent=text;return n;}
function src(row,now){return (now?'修画/':'画稿/')+row.id+'.png';}
function paint(button,row,now,focus){
 const i=button.querySelector('img');
 const path=src(row,now);if(i.getAttribute('src')!==path)i.setAttribute('src',path);
 i.alt=row.name+(row.id.includes('tall')?' · 先古竖画':'')+(now?' · 修画稿':' · 原稿');
 // Keep the nose/visible eye aligned when the generated canvas differs
 // slightly in framing. This only adjusts the focus view, never the files.
 const [dx,dy,dz]=(now&&focus&&({Folly:[-.25,1.5,1],FranticEscape:[.8,1.86,.98],U18:[-.64,1.83,.955]})[row.id])||[0,0,1];
 const zoom=focus&&row.z?row.z*dz:1;
 const move=center=>Math.max(-(zoom-1)*50,Math.min((zoom-1)*50,(50-center)*zoom));
 i.style.transform=zoom===1?'none':'translate('+move(row.x+dx)+'%,'+move(row.y+dy)+'%) scale('+zoom+')';
}
function render(){
 const a=edits[index];
 document.title=a.name+' · 留白五官修画对照';
 $('title').textContent=a.name;
 $('tag').textContent=(a.flag==='确定应修'?'建议调整':'细节备选')+'  /  '+a.tag+'  ·  '+(index+1)+' / '+edits.length;
 $('caption').textContent=a.text;$('look').textContent=a.look;
 for(const k of ['focus','whole','mini'])$(k).setAttribute('aria-pressed',String(k===mode));
 $('pair').classList.toggle('small',mode==='mini');
 $('pair').classList.toggle('full',mode==='whole');
 for(const id of ['old','new'])paint($(id),a,id==='new',mode==='focus');
 [...$('thumbs').children].forEach((b,i)=>b.setAttribute('aria-current',String(index===i)));
 const current=$('thumbs').children[index];
 if(current)$('thumbs').scrollLeft=Math.max(0,current.offsetLeft-($('thumbs').clientWidth-current.clientWidth)/2);
}
function show(i,nav=true){
 index=(i+edits.length)%edits.length;
 if(nav){try{history.replaceState(null,'','#'+edits[index].id)}catch{/* Read-only local preview. */}}
 render();
}
function enlarge(row,now,newFocus=false,seq=edits){
 large=row;sequence=seq;fresh=!!now&&!!row.tag;detail=!!newFocus&&!!row.tag;
 const isRef=row.id==='三视图';
 $('zoomTitle').textContent=isRef?'留白 · 三视图':row.name+(row.id.includes('tall')?'（竖）':'')+(fresh?' · 修画稿':' · 原稿');
 $('review').textContent=isRef?'银白长发、尖耳、双角、花结与垂珠的位置参考。':(row.tag?row.look:row.detail);
 $('bar').hidden=isRef;$('flip').hidden=$('zoomFocus').hidden=!row.tag;
 $('big').classList.toggle('closeup',detail);$('big').classList.toggle('single',!row.tag);
 $('big').disabled=!row.tag;
 $('flip').textContent=fresh?'切回原稿':'看修画稿';$('zoomFocus').textContent=detail?'看全画':'看五官';
 paint($('big'),row,fresh,detail);if(!view.open)view.showModal();
}
function advance(n){
 if(view.open){
  if(!sequence.length)return;
  const row=sequence[(sequence.indexOf(large)+n+sequence.length)%sequence.length];
  if(sequence===edits)show(edits.indexOf(row));
  enlarge(row,fresh,detail,sequence);
 }else if(!lib.open)show(index+n);
}
edits.forEach((a,i)=>{
 const b=el('button');b.append(el('span',a.name));b.title=a.tag+' · '+a.name;b.onclick=()=>show(i);
 $('thumbs').append(b);
});
for(const k of ['focus','whole','mini'])$(k).onclick=()=>{mode=k;render()};
$('old').onclick=() =>enlarge(edits[index],false,mode==='focus');
$('new').onclick=() =>enlarge(edits[index],true,mode==='focus');
$('flip').onclick=$('big').onclick=()=>{if(large.tag)enlarge(large,!fresh,detail,sequence)};
$('zoomFocus').onclick=()=>enlarge(large,fresh,!detail,sequence);
$('prior').onclick=$('zoomPrior').onclick=()=>advance(-1);
$('next').onclick=$('zoomNext').onclick=()=>advance(1);
$('ref').onclick=()=>enlarge({id:'三视图',name:'留白三视图'},false,false,[]);
function list(){
 const box=$('libraryList');box.replaceChildren();
 const q=$('query').value.trim().toLowerCase(),flag=$('kind').value;
 const set=all.filter(a=>(!flag||a.flag===flag)&&[a.id,a.name,a.detail,a.text||''].join('').toLowerCase().includes(q));
 box.append(el('p','共 '+set.length+' 幅。'+(set.length?'点画面看原图，有修画稿的可以切换。':'请试试其他词。')));
 for(const a of set){
  const b=el('button'),i=el('img'),desc=el('div');
  i.alt='';i.loading='lazy';i.src=src(a,false);
  desc.append(el('strong',a.name+'　'+a.id),el('small',(a.flag==='无脸'?'无可判面部':a.flag)+(a.tag?' · 有修画稿':'')),el('p',a.detail));
  b.append(i,desc);b.onclick=()=>enlarge(a,false,false,set);box.append(b);
 }
}
$('all').onclick=()=>{lib.showModal();list();};
$('kind').onchange=$('query').oninput=list;
for(const btn of document.querySelectorAll('.close'))btn.onclick=()=>btn.closest('dialog').close();
for(const dlg of [view,lib])dlg.onclick=e=>{
 const r=dlg.getBoundingClientRect();
 if(e.target===dlg&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dlg.close();
};
view.onclose=()=>$('big').querySelector('img').removeAttribute('src');
lib.onclose=()=>$('libraryList').replaceChildren();
addEventListener('keydown',e=>{
 if(e.altKey||e.shiftKey||e.ctrlKey||e.metaKey||lib.open&&!view.open)return;
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();advance(e.key==='ArrowLeft'?-1:1);}
 if(e.key===' '&&view.open&&large.tag){e.preventDefault();$('flip').click();}
});
addEventListener('hashchange',()=>show(Math.max(0,edits.findIndex(x=>x.id===hashID())),false));
render();
})();
