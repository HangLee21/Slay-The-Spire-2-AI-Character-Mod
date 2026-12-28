'use strict';
const $=selector=>document.querySelector(selector);
const $$=selector=>Array.from(document.querySelectorAll(selector));
const project=JSON.parse($('#manifest').textContent),{cards}=project;
const label=project.title+' · '+project.round;
document.title=label;
$('#project').textContent=project.title;
$('#round').textContent=project.round;
$('#intro').textContent=project.intro||'勾选保留，或写下修改意见。点图放大。';
for(const id of ['cards','antlers'])$('#'+id+'Emblem').toggleAttribute('hidden',id!==project.emblem);
document.documentElement.style.setProperty('--ratio',project.ratio.join(' / '));
const byId=new Map(cards.map(c=>[c.id,c])), tiles=new Map(), reviews=new Map(), pictures=new Map();
const round=cards.filter(c=>c.active),revised=round.filter(c=>c.changed),fresh=round.filter(c=>!c.changed);
const focusIds=new Set(project.focus);
const eager=new Set(focusIds.size?cards.filter(c=>focusIds.has(c.id)).slice(0,10):(round.length&&project.view!=='card'?revised.concat(fresh):cards).slice(0,10));
const useRound=round.length>0&&round.length<cards.length;
const split=!!(fresh.length&&revised.length);
const groups={focus:'本批重点审阅的卡面',round:'本轮改稿和新绘',revision:'本轮改稿，可选回上版',fresh:'本轮新绘',keep:'包含前几轮保留的画稿'};
for(const b of $$('.filters button')){
 const f=b.dataset.filter;
 b.hidden=(f==='focus'&&!focusIds.size)||(f==='round'&&!useRound)||(['revision','fresh'].includes(f)&&!split);
 b.title=groups[f]||'查看整套中符合此状态的卡面'
}
const meterGroup=round.length?round:cards;
if(!round.length)$('#done').parentNode.firstChild.textContent='全套 ';
const ns='card-review.1.'+JSON.stringify([project.id,project.roundId])+'.';
const key=c=>ns+JSON.stringify([c.id,c.version]);
const storedKeys=new Map(cards.map(c=>[key(c),c]));
const formStates={keep:'已保留',edit:'待修改',todo:'未审'};
const blank=c=>({keep:!!c&&!c.active,note:'',previous:false});
const state=r=>r.keep?'keep':r.note.trim()?'edit':'todo';
const counts=()=>{const n={all:cards.length,round:round.length,revision:revised.length,fresh:fresh.length,todo:0,edit:0,keep:0};for(const r of reviews.values()) n[state(r)]++;return n};
function icon(which){return '<svg class="ico" aria-hidden="true"><use href="#i-'+which+'"/></svg>'}
function elt(tag,cls,txt){
 const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e
}
function button(cls,html,label){
 const e=elt('button',cls);e.type='button';e.innerHTML=html;e.setAttribute('aria-label',label);return e
}
const visualOrder=()=>!$('#roundPairs').hidden?[...revised,...cards.filter(c=>!c.changed)]:cards;
const viewer=$('#viewer'),report=$('#report'),input=$('#query'),confirmBox=$('#importBox');
let filter=focusIds.size?'focus':useRound&&project.view!=='card'?'round':'all',active=null,sequence=[],focusOrigin=null,toastTimer,storageOkay=true,lastId='',held=null;
function notice(text,problem=false){
 if(report.open){$('#reportStatus').textContent=text;return}
 if(viewer.open){$('#viewStatus').textContent=text;$('#viewStatus').hidden=false;return}
 const toast=$('#toast');toast.textContent=text;toast.hidden=false;
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,problem?6300:2600)
}
function storageIssue(){
 storageOkay=false;
 $('#stored span').textContent='仅当前页面';
 $('#stored').removeAttribute('data-active');$('#stored').title='请在关闭前导出记录';
 const warn=$('#warning');warn.hidden=false;
 warn.textContent='浏览器没有保存这次进度。关闭前请先导出记录，下次可从“汇总反馈”导入。';
 if(viewer.open)notice('浏览器未能保存，请在关闭前导出记录。')
}
function readReview(str,c){
 if(str==null)return blank(c);
 const v=JSON.parse(str);
 if(typeof v?.keep!=='boolean'||typeof v?.note!=='string'||typeof v?.previous!=='boolean')throw Error('invalid record');
 return {keep:v.keep,note:v.note,previous:!!(c.changed&&v.keep&&v.previous)}
}
function recall(){
 try{localStorage.setItem(ns+'probe','1');localStorage.removeItem(ns+'probe');
 lastId=localStorage.getItem(ns+'last')||'';
 document.body.classList.toggle('tight',localStorage.getItem(ns+'density')==='compact')}catch{storageIssue()}
 for(const c of cards){
   let r=blank(c);try{r=readReview(localStorage.getItem(key(c)),c)}catch{storageIssue()}
   reviews.set(c.id,r)
 }
}
function writeReview(c,r){
 try{
   if(r.keep===!c.active&&!r.note&&!r.previous)localStorage.removeItem(key(c));
   else localStorage.setItem(key(c),JSON.stringify(r));
   if(storageOkay){
     $('#stored span').textContent='已存本机';
     $('#stored').dataset.active='yes';
     $('#stored use').setAttribute('href','#i-check')
   }
 }catch{storageIssue()}
}
function remember(c){
 lastId=c.id;
 try{localStorage.setItem(ns+'last',lastId)}catch{}
}
function picture(id) {
 if(!pictures.has(id)){
   const source=document.getElementById('img-'+id);
   const bytes=Originals.decode(source.textContent);
   const url=URL.createObjectURL(new Blob([bytes],{type:source.dataset.mime}));
   pictures.set(id,url)
 }
 return pictures.get(id)
}
function reveal(img){
 if(img&&!img.hasAttribute('src'))img.src=picture(img.dataset.ref)
}
const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
 entries.forEach(e=>{if(e.isIntersecting){
   if(!inWall()||e.target.hasAttribute('src')){reveal(e.target);observer.unobserve(e.target)}
  }})
},{rootMargin:'850px 0px'}):null;
function autoHeight(t){
 if(!t.isConnected||!t.clientWidth)return;
 const y=t.scrollTop;
 t.style.height='auto';t.style.height=t.scrollHeight+'px';
 if(y)t.scrollTop=y
}
function resizeFields(){
 for(const t of $$('.field textarea'))if(t.value||t.style.height)autoHeight(t)
}
let resizeFrame;
window.addEventListener('resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(resizeFields)});
function makeForm(c,large=false){
 const keep=elt('label','keep');
 const check=elt('input');check.type='checkbox';check.autocomplete='off';
 const label=c.changed?'保留新稿':(large?'保留现稿':'保留');
 check.setAttribute('aria-label','保留《'+c.name+'》的'+(c.changed?'新稿':'现稿'));
 const mark=elt('span','check');mark.innerHTML=icon('check');
 keep.append(check,mark,elt('span','',label));
 const field=elt('label','field');field.innerHTML=icon('note');
 const note=elt('textarea');note.rows=1;note.spellcheck=false;note.setAttribute('autocomplete','off');note.setAttribute('aria-label','《'+c.name+'》的修改意见或备注');
 field.append(note);
 const choices=elt('div','choices');choices.append(keep);
 let oldChoice=null;
 if(c.changed){
  oldChoice=button('oldChoice','选回上版','选回《'+c.name+'》的上版');
  oldChoice.title='采用上一轮的画稿，再点一次取消选择';
  oldChoice.onclick=()=>{const useOld=!reviews.get(c.id).previous;commit(c,{keep:useOld,previous:useOld},oldChoice)};
  choices.append(oldChoice)
 }
 check.onchange=()=>commit(c,{keep:check.checked,previous:false},check);
 note.oninput=()=>commit(c,{note:note.value},note);
 note.addEventListener('blur',()=>{if(large)return;setTimeout(releaseHeld,55)});
 return {keep,check,field,note,choices,oldChoice}
}
function setForm(form,c,large=false){
 const r=reviews.get(c.id);
 form.check.checked=r.keep&&!r.previous;
 if(form.oldChoice){
   form.oldChoice.setAttribute('aria-pressed',r.previous);
   form.oldChoice.textContent=r.previous?'已选上版':'选回上版'
 }
 if(form.note.value!==r.note)form.note.value=r.note;
 form.note.placeholder=r.keep?'添加备注（可选）':(large?'写下你想改的地方…':c.changed?'写下这次的修改意见…':'写下修改意见…');
 form.keep.title=form.check.checked?'取消保留后，已有文字会归入待修改':'保留'+(c.changed?'新稿':'现稿')+'，已有文字会转为备注';
 if(form.note.isConnected&&(form.note.value||form.note.style.height))autoHeight(form.note)
}
function createTile(c){
 const card=elt('article','entry');card.dataset.id=c.id;card.setAttribute('aria-label',c.no+' '+c.name);
 const art=elt('div','art'),pic=button('openArt','','放大《'+c.name+'》');
 const img=elt('img');img.dataset.ref=c.src;img.alt=c.alt;img.width=c.w;img.height=c.h;img.decoding=eager.has(c)?'sync':'async';
 const hover=elt('span','zoom');hover.innerHTML=icon('cross');
 pic.append(cardFrame(c,img),hover);pic.addEventListener('click',()=>openView(c,false,pic));art.append(pic);
 let oldPic=null;
 if(c.changed){
  card.classList.add('revised');pic.classList.add('newPic');pic.setAttribute('aria-label','放大《'+c.name+'》的新稿');
  pic.append(elt('span','versionTag','新稿'));
  oldPic=button('openArt oldPic','','放大《'+c.name+'》的上版');
  const oldImg=elt('img');oldImg.dataset.ref=c.oldSrc;oldImg.alt=c.oldAlt;oldImg.decoding='async';
  oldPic.append(cardFrame(c,oldImg),hover.cloneNode(true),elt('span','versionTag','上版'));oldPic.onclick=()=>openView(c,'old',oldPic);art.append(oldPic);
  if(!observer||eager.has(c))reveal(oldImg);else observer.observe(oldImg)
 }
 if(c.old){
  const compare=button('duo',icon('compare')+'<span>对照</span>','对照《'+c.name+'》的两个版本');
  compare.title='同时查看'+c.primaryTitle+'和'+c.alternateTitle;
  compare.onclick=()=>openView(c,true,compare);art.append(compare)
 }
 const inner=elt('div','cardForm'),row=elt('div','itemBottom'),name=elt('div','name'),detail=elt('span','type');
 const form=makeForm(c),pick=pickButton(c);
 const tools=elt('div','tileActions');
 const pencil=button('pencil',icon('note'),'填写《'+c.name+'》的意见');
 pencil.title='查看或填写意见';
 pencil.onclick=()=>{
  const shown=card.classList.toggle('writing');pencil.setAttribute('aria-expanded',shown);
  if(shown){autoHeight(form.note);form.note.focus()}
 };
 tools.append(pencil,pick);
 const rarity=elt('span','badge',c.rarity);
 const nameText=elt('strong','',c.name);
 nameText.title=c.name;name.append(elt('i','index',c.no),nameText,detail,rarity);
 row.append(name,form.choices);inner.append(row);
 const choice=art.querySelector('.duo');
 if(choice){
  const compare=button('pencil quickCompare',icon('compare'),'两版对照');
  compare.title='两版对照';compare.onclick=()=>openView(c,true,compare);tools.prepend(compare)
 }
 if(c.feedback){const prior=elt('p','prior');prior.append(elt('span','','上次意见'),document.createTextNode(c.feedback));inner.append(prior)}
 const fieldLine=elt('div','fieldLine');fieldLine.append(form.field);
 inner.append(fieldLine,tools);card.append(art,inner);
 tiles.set(c.id,{card,inner,form,pic,detail,img,oldPic,pick,pencil});paint(c);
 if(!observer||eager.has(c))reveal(img);else observer.observe(img);
 return card
}
function paint(c){
 const {card,inner,form,detail}=tiles.get(c.id);const status=state(reviews.get(c.id));
 card.dataset.state=inner.dataset.state=status;
 card.dataset.choice=reviews.get(c.id).previous?'old':status==='keep'?'new':'';
 detail.textContent=status==='edit'?'待修改':c.type;
 card.classList.toggle('hasNote',!!reviews.get(c.id).note.trim());
 const pencil=tiles.get(c.id).pencil;
 pencil.title=reviews.get(c.id).note||'查看或填写意见';
 markPick(c);
 setForm(form,c);
 if(active?.id===c.id&&viewForm){
  $('#viewForm').dataset.state=status;
  setForm(viewForm,c,true);
 }
}
function refresh(){
 const n=counts(),N=meterGroup.length;
 const rn={todo:0,keep:0,edit:0};for(const c of meterGroup)rn[state(reviews.get(c.id))]++;
 const done=N-rn.todo;
 $('#done').textContent=done;$('#total').textContent=N;
 $('#meter').setAttribute('aria-valuenow',done);
 $('#meter').setAttribute('aria-valuemax',N);
 $('#meter').setAttribute('aria-valuetext','本轮已选 '+rn.keep+' 张，待修改 '+rn.edit+' 张，未审 '+rn.todo+' 张');
 $('#meter i').style.width=rn.keep/N*100+'%';$('#meter i+i').style.width=rn.edit/N*100+'%';
 for(const e of $$('.filters button')){e.querySelector('b').textContent=e.dataset.filter==='focus'?focusIds.size:n[e.dataset.filter];e.setAttribute('aria-pressed',e.dataset.filter===filter)}
 $('#nextTodo').innerHTML=(n.todo?'下一张未审':'审阅完成')+icon(n.todo?'next':'check');
 $('#nextTodo').title=n.todo?'跳到下一张还未处理的卡面':'查看全部反馈'
}
function match(c){
 const q=input.value.trim().toLowerCase().replace(/^#/,'');
 const r=reviews.get(c.id);
 if(filter==='focus'&&!focusIds.has(c.id))return false;
 if(onlyPicked&&!picked.has(c.id))return false;
 const type=$('#typeFilter').value;
 if(type&&(type==='@ancient'?c.frame!=='ancient':c.type.split('·')[0].trim()!==type))return false;
 if(filter==='round'&&!c.active||filter==='revision'&&!c.changed||filter==='fresh'&&(!c.active||c.changed))return false;
 if(Object.hasOwn(formStates,filter)&&filter!==state(r))return false;
 if(!q)return true;
 if(/^\d+$/.test(q))return +q===+c.no;
 return [c.name,c.en,c.id,c.type,c.tags,c.rarity,c.description,r.note,c.feedback||''].some(t=>t.toLowerCase().includes(q))
}
function apply(keep=null){
 let visible=0,comparisons=0;
 const grid=$('#grid'),pairs=$('#roundPairs');
 const groupRevisions=!document.body.classList.contains('framed')&&!document.body.classList.contains('tight')&&(filter==='round'||filter==='revision'||(filter==='all'&&!useRound));
 // Only move nodes when crossing a group boundary, to preserve focus and caret when typing.
 if(groupRevisions!==grid.classList.contains('grouped')){
   if(groupRevisions)pairs.append(...revised.map(c=>tiles.get(c.id).card));
   else grid.replaceChildren(...cards.map(c=>tiles.get(c.id).card));
   grid.classList.toggle('grouped',groupRevisions)
 }
 for(const c of cards){
  const item=tiles.get(c.id),show=match(c)||c.id===keep;
  if(item.card.hidden===show){
   item.card.hidden=!show;
   if(show&&(item.form.note.value||item.form.note.style.height))autoHeight(item.form.note)
  }
  if(show){visible++;if(c.changed)comparisons++}
 }
 pairs.hidden=!groupRevisions||!comparisons;
 pairs.classList.toggle('triple',comparisons===3);
 pairs.classList.toggle('solo',comparisons===1);
 grid.classList.toggle('pairs',!document.body.classList.contains('framed')&&!groupRevisions&&visible===comparisons);
 grid.hidden=groupRevisions&&visible===comparisons;
 document.body.dataset.filter=filter;
 $('#empty').hidden=!!visible;
 syncPicks();
 $('#wall').disabled=!visible&&!inWall();
 if(inWall())fitWall();
 $('#searchInfo').hidden=!input.value.trim()&&!$('#typeFilter').value&&!onlyPicked;
 $('#clear').textContent=onlyPicked||$('#typeFilter').value?'清除筛选':'清除搜索';
 $('#searchInfo span').textContent='找到 '+visible+' 张';
 $('#countLabel').textContent='显示 '+visible+' / '+cards.length+' 张　·　'+project.title;
 if(!visible){
   const search=!!input.value.trim()||onlyPicked||!!$('#typeFilter').value;$('#reset').textContent=search&&filter!=='all'?'在全部 '+cards.length+' 张中搜索':'查看全部';
   $('#empty h2').textContent=search?(filter==='all'?'没有找到匹配的卡面':'此分组中没有匹配的卡面'):({todo:'全部看完了',keep:'还没有勾选保留',edit:'还没有待修改的卡面'})[filter]||'没有卡面';
   $('#empty p').textContent=search?'试试卡名、编号或意见里的关键词。':filter==='todo'?'可以在汇总反馈里查看全部决定。':filter==='keep'?'勾选画面下方的“保留”，就能在这里找到它。':'未勾选保留的卡面，写下意见后会出现在这里。'
 }
}
function commit(c,patch,control){
 const r={...reviews.get(c.id),...patch};
 reviews.set(c.id,r);writeReview(c,r);remember(c);paint(c);refresh();
 if(active){
  if(active===c&&c.changed&&patch.keep&&!paired)changeArt(r.previous?'old':'new');
  return
 }
 if(!Object.hasOwn(formStates,filter)&&!input.value.trim())return;
 const editing=control.tagName==='TEXTAREA';
 held=editing&&!match(c)?c.id:null;
 apply(held)
}
let pointerHeld=false;
function releaseHeld(){
 if(!held||active||pointerHeld||tiles.get(held)?.form.note===document.activeElement)return;
 held=null;apply()
}
document.addEventListener('pointerdown',()=>pointerHeld=true,true);
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,()=>{pointerHeld=false;setTimeout(releaseHeld,50)},true)
function listTop(){
 const y=$('.utility').getBoundingClientRect().top;
 if(y<=1)window.scrollTo(0,0)
}
function choose(filterKey,resetSearch=false){
 held=null;if(resetSearch){input.value='';$('#typeFilter').value='';onlyPicked=false}
 filter=filterKey;apply();refresh();listTop()
}
$$('.filters button').forEach(e=>e.onclick=()=>choose(e.dataset.filter));
$('#clear').onclick=()=>{choose(filter,true);input.focus()};
$('#reset').onclick=()=>{
 const preserve=(input.value.trim()||$('#typeFilter').value||onlyPicked)&&filter!=='all'&&!$('#empty').hidden;
 choose('all',!preserve)
};
input.addEventListener('input',()=>{held=null;apply();listTop()});
input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){const c=visualOrder().find(match);if(c)openView(c,reviews.get(c.id).previous?'old':false,input)}});
$('#toTop').onclick=()=>window.scrollTo(0,0);
addEventListener('scroll',()=>{$('#toTop').hidden=scrollY<760},{passive:true});
let viewForm=null,paired=false,swipe=null,displayMode='new';
function changeArt(option){
 const c=active;
 displayMode=option==='old'&&c.changed?'old':(option===true||option==='both')&&c.old?'both':'new';
 paired=displayMode==='both';
 $('#viewStatus').hidden=true;syncViewPick();
 const compare=$('#compare'),other=$('#oldArt'),art=$('#mainArt');
 compare.hidden=!c.old||c.changed;
 $('#compareTabs').hidden=!c.changed;
 for(const button of $$('#compareTabs button'))button.setAttribute('aria-pressed',button.dataset.mode===displayMode);
 compare.setAttribute('aria-pressed',paired);
 compare.querySelector('span').textContent=paired?'只看现稿':'对照上版';
 const showOld=displayMode==='old';
 art.src=picture(showOld?c.oldSrc:c.src);art.alt=showOld?c.oldAlt:c.alt;
 $('#canvases').classList.toggle('dual',paired);
 $('#canvases').classList.toggle('portrait',c.h>c.w);
 other.parentNode.hidden=!paired;
 if(paired){
  other.src=picture(c.oldSrc);other.alt=c.oldAlt;other.nextElementSibling.textContent=c.alternateTitle;
  art.nextElementSibling.textContent=c.changed?'本轮新稿':c.primaryTitle==='现稿'?'现稿':c.primaryTitle+' · 现稿'
 }else{other.removeAttribute('src');other.alt=''}
}
for(const b of $$('#compareTabs button'))b.onclick=()=>changeArt(b.dataset.mode);
function selectCard(c,compare=false){
 active=c;swipe=null;
 $('#viewTitle').textContent=c.name;$('#viewEnglish').textContent=c.en;
 $('#viewNo').textContent=c.no;
 changeArt(compare);
 const prior=$('#priorView');prior.hidden=!c.feedback;
 prior.replaceChildren();if(c.feedback)prior.append(elt('span','','上次意见'),document.createTextNode(c.feedback));
 const box=$('#viewForm');viewForm=makeForm(c,true);
 box.replaceChildren(viewForm.choices,viewForm.field);box.dataset.state=state(reviews.get(c.id));
 setForm(viewForm,c,true);
 const at=sequence.indexOf(c);
 $('#prev').disabled=$('#next').disabled=sequence.length<2;
 $('#position').textContent=(at+1)+' / '+sequence.length;
 if(!viewer.open)viewer.showModal();
 autoHeight(viewForm.note);
 if(!storageOkay)notice('浏览器未能保存，请在关闭前导出记录。')
}
function openView(c,both,origin,group){
 focusOrigin=origin;
 sequence=group||visualOrder().filter(match);
 if(!sequence.includes(c))sequence=visualOrder().filter(x=>x===c||match(x));
 selectCard(c,both)
}
function move(delta){
 if(!active||sequence.length<2)return;
 const i=sequence.indexOf(active);
 const next=sequence[(i+delta+sequence.length)%sequence.length];
 selectCard(next,displayMode==='both'?'both':reviews.get(next.id).previous?'old':'new')
}
$('#prev').onclick=()=>move(-1);$('#next').onclick=()=>move(1);
$('#compare').onclick=()=>changeArt(!paired);
$('#closeView').onclick=()=>viewer.close();
viewer.addEventListener('close',()=>{
 const c=active;if(!c)return;
 active=null;viewForm=null;held=null;
 $('#viewForm').replaceChildren();$('#viewStatus').hidden=true;
 $('#mainArt').removeAttribute('src');$('#oldArt').removeAttribute('src');
 apply();
 const ordered=visualOrder(),at=ordered.indexOf(c);
 const target=[...ordered.slice(at),...ordered.slice(0,at)].find(match);
 if(target){
  const el=tiles.get(target.id);
  const rect=el.card.getBoundingClientRect();
  const focused=target===c&&el.card.contains(focusOrigin)&&focusOrigin?.offsetWidth?focusOrigin:(el.pic.offsetWidth?el.pic:el.oldPic||el.pic);
  focused.focus({preventScroll:true});
  if(!inWall()&&(rect.top<$('.utility').offsetHeight||rect.bottom>innerHeight+12))el.card.scrollIntoView({block:'center'})
 }else if(!$('#empty').hidden)$('#reset').focus({preventScroll:true});
 focusOrigin=null;sequence=[]
});
viewer.addEventListener('keydown',e=>{
 if(e.target.matches('textarea,input')||e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
});
$('#canvases').addEventListener('touchstart',e=>{swipe=e.touches.length===1?e.touches[0]:null},{passive:true});
$('#canvases').addEventListener('touchcancel',()=>swipe=null,{passive:true});
$('#canvases').addEventListener('touchend',e=>{
 if(!swipe||e.touches.length||window.visualViewport?.scale>1.1)return;
 const touch=e.changedTouches[0],dx=touch.clientX-swipe.clientX,dy=touch.clientY-swipe.clientY;
 if(Math.abs(dx)>55&&Math.abs(dx)>1.6*Math.abs(dy))move(dx<0?1:-1);
 swipe=null
},{passive:true});
$('#nextTodo').onclick=()=>{
 const ordered=visualOrder(),left=ordered.filter(c=>state(reviews.get(c.id))==='todo');
 if(!left.length){openReport();return}
 const recent=ordered.findIndex(c=>c.id===lastId);
 const target=left.find(c=>ordered.indexOf(c)>recent)||left[0];
 if(!match(target)||input.value.trim())choose(useRound&&target.active?'round':'all',true);
 openView(target,!!target.changed,$('#nextTodo'),left)
};

function reportString(){
 const n=counts(),title=c=>c.no+' '+c.name,choice=c=>reviews.get(c.id);
 const lines=[label,'全套 '+n.all+' 张，已保留 '+n.keep+' 张，待修改 '+n.edit+' 张，未审 '+n.todo+' 张。'];
 const items=st=>cards.filter(c=>state(choice(c))===st);
 const edits=items('edit'),kept=items('keep'),pending=items('todo');
 const useFresh=kept.filter(c=>c.active&&!c.changed),useNew=kept.filter(c=>c.changed&&!choice(c).previous),useOld=kept.filter(c=>choice(c).previous);
 const note=c=>title(c)+'\n  '+choice(c).note.trim().replace(/\r?\n/g,'\n  ');
 if(edits.length)lines.push('','【待修改】',...edits.map(note));
 if(useNew.length)lines.push('','【保留新稿】',useNew.map(title).join('、'));
 if(useFresh.length)lines.push('','【保留新绘】',useFresh.map(title).join('、'));
 if(useOld.length)lines.push('','【选回上版】',useOld.map(title).join('、'));
 const notes=kept.filter(c=>choice(c).note.trim());
 if(notes.length)lines.push('','【保留稿备注】',...notes.map(note));
 if(pending.length)lines.push('','【未审】',pending.map(title).join('、'));
 const old=kept.filter(c=>!c.active);
 if(old.length)lines.push('',old.length===cards.length-round.length?'上轮保留的 '+old.length+' 张继续保留。':'【沿用上轮】'+old.map(title).join('、'));
 return lines.join('\n')
}
function syncReport(){
 $('#reportText').value=reportString();$('#reportStatus').textContent=''
}
function openReport(){
 syncReport();report.showModal();$('#copy').focus({preventScroll:true})
}
$('#summary').onclick=$('#summaryBottom').onclick=openReport;
$('#closeReport').onclick=()=>report.close();
$('#copy').onclick=async()=>{
 const r=$('#reportText');let ok=false;
 try{await navigator.clipboard.writeText(r.value);ok=true}catch{}
 if(!ok){
  r.focus();r.select();r.setSelectionRange(0,r.value.length);
  try{ok=document.execCommand('copy')}catch{}
 }
 notice(ok?'已复制，把反馈粘贴到对话就可以了。':'已选中反馈，请按 Ctrl+C 或长按复制。')
};
function records(){
 return cards.map(c=>{
  const r=reviews.get(c.id);
  return {no:c.no,id:c.id,name:c.name,art:c.file,artHash:c.hash,old:c.old||null,oldHash:c.oldHash||null,version:c.version,status:formStates[state(r)],keep:r.keep,previous:r.previous,selectedArt:r.keep?(r.previous?c.old:c.file):null,feedback:c.feedback||'',note:r.note}
 })
}
const schema='card-review/v1';
function saveArchive(){
 const now=new Date(),stamp=now.getFullYear()+[now.getMonth()+1,now.getDate(),now.getHours(),now.getMinutes(),now.getSeconds()].map(e=>String(e).padStart(2,'0')).join('');
 const file=label.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_')+'-记录-'+stamp+'.json';
 const data={schema,projectId:project.id,roundId:project.roundId,title:project.title,round:project.round,exportedAt:now.toISOString(),counts:counts(),cards:records()};
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json;charset=utf-8'});
 const a=elt('a');a.href=URL.createObjectURL(blob);a.download=file;
 (report.open?report:document.body).append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 notice('已生成 '+file+'，可在浏览器下载记录里查看。')
}
$('#export').onclick=$('#exportTwo').onclick=saveArchive;
let incoming=null;
$('#restore').onclick=$('#restoreTwo').onclick=()=>{const chooseFile=$('#import');chooseFile.value='';chooseFile.click()};
function planImport(obj){
 if(obj?.schema!==schema||!Array.isArray(obj.cards)||obj.cards.length===0)throw Error('格式不符，请选用本页导出的 JSON 记录。');
 if(obj.projectId!==project.id)throw Error('这份记录属于其他项目，请核对后再试。');
 if(obj.roundId!==project.roundId)throw Error('审阅轮次不同，请选择本轮导出的记录。');
 const seen=new Set(),changes=[];
 let conflicts=0,skip=0;
 for(const entry of obj.cards){
  if(!entry||typeof entry.id!=='string'||typeof entry.keep!=='boolean'||typeof entry.previous!=='boolean'||entry.previous&&!entry.keep||typeof entry.note!=='string'||typeof entry.version!=='string')throw Error('文件里有不完整的记录，未更改本机进度。');
  const id=entry.id,c=byId.get(id);
  if(seen.has(id))throw Error('文件里有重复的卡面编号，未更改本机进度。');
  seen.add(id);
  if(!c||c.version!==entry.version){skip++;continue}
  if(entry.previous&&!c.changed)throw Error('有卡面不支持选回上版，未更改本机进度。');
  const after={keep:entry.keep,note:entry.note,previous:entry.previous},before=reviews.get(id);
  const inherited=!c.active&&before.keep&&!before.note&&!before.previous;
  if(state(after)==='todo'&&!inherited||before.keep===after.keep&&before.note===after.note&&before.previous===after.previous)continue;
  let conflict=state(before)!=='todo'&&!inherited;if(conflict)conflicts++;
  changes.push({id,after,conflict})
 }
 return {changes,conflicts,skip}
}
$('#import').onchange=async event=>{
 const file=event.target.files[0];if(!file)return;
 event.target.value='';
 try{
  const obj=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
  incoming=planImport(obj);
  const {changes,conflicts,skip}=incoming;
  const warning=skip?' 有 '+skip+' 项不属于当前画稿，已跳过。':'';
  if(!changes.length){notice('没有需要更新的记录。'+warning);return}
  $('#importInfo').textContent='可直接恢复 '+(changes.length-conflicts)+' 张卡面的记录。'+(conflicts?'另有 '+conflicts+' 张与本机记录不同，选择“替换冲突项”会用文件里的决定和意见覆盖这些卡。':'')+' 文件中的空白项不会覆盖本机填写的意见。'+warning;
  $('#merge').hidden=!conflicts||conflicts===changes.length;
  $('#replace').textContent=conflicts?'替换冲突项':'确认导入';
  confirmBox.showModal();$('#cancelImport').focus()
 }catch(e){notice(e instanceof SyntaxError?'无法识别文件，请选择从本页导出的 JSON 记录。':e.message,true)}
};
$('#cancelImport').onclick=()=>confirmBox.close();
function importPlan(replace){
 let n=0;
 for(const {id,after} of incoming.changes){
   const c=byId.get(id),local=reviews.get(id);
   if(!replace&&state(local)!=='todo'&&(c.active||!local.keep||local.note))continue;
   reviews.set(id,after);writeReview(c,after);paint(c);n++
 }
 incoming=null;confirmBox.close();held=null;apply();refresh();
 if(report.open)syncReport();
 notice('已导入 '+n+' 张卡面的审阅记录。'+(storageOkay?'':'请在关闭前导出。'))
}
$('#merge').onclick=()=>importPlan(false);$('#replace').onclick=()=>importPlan(true);

addEventListener('storage',event=>{
 const c=storedKeys.get(event.key);if(!c)return;
 try{
  const r=readReview(event.newValue,c);
  if(document.activeElement===tiles.get(c.id).form.note||active?.id===c.id&&viewForm?.note===document.activeElement){
   notice('另一个窗口更新了《'+c.name+'》，请确认当前意见。',true);
   return
  }
  reviews.set(c.id,r);paint(c);refresh();if(!active)apply(held);if(report.open)syncReport()
 }catch{storageIssue()}
});
recall();readPicks();
$('#grid').replaceChildren(...cards.map(createTile));
bindSelection();bootFrames();
refresh();$('#starting').remove();
if(storageOkay)try{if(cards.some(c=>localStorage.getItem(key(c))))$('#stored span').textContent='已载入记录'}catch{storageIssue()}
window.addEventListener('pageshow',()=>{resizeFields();if(!active)for(const c of cards)paint(c)});

