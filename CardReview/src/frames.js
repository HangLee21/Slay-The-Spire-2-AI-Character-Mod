'use strict';

// The frame is a view of the original image. Switching layouts only changes CSS.
function cardFrame(c,img){
 const kind=c.frame||({'攻击':'attack','技能':'skill','能力':'power'}[c.type]||'skill');
 const title=elt('span','mockTitle',c.name);
 const type=(c.type.split('·')[0]||'').trim();
 const plaque=elt('span','mockType',type);
 const body=elt('span','mockText');
 const card=elt('span','mockCard '+kind);
 card.dataset.rarity=c.rarity;
 const layer=elt('span','frameLayer');
 // Static paths only. All user-supplied metadata goes through text nodes.
 const artEdge=kind==='ancient'?'<use href="#ancestralFrame"/>':
   '<g fill="none" stroke-linejoin="round"><use href="#frame-'+kind+'" stroke="#081510" stroke-width="12"/>'+
   '<use href="#frame-'+kind+'" stroke="currentColor" stroke-width="7"/>'+
   '<use href="#frame-'+kind+'" stroke="url(#silk)" stroke-width="7"/>'+
   '<use href="#frame-'+kind+'" stroke="#213024" stroke-width="1.3"/></g>';
 layer.innerHTML='<svg viewBox="0 0 300 422" aria-hidden="true">'+artEdge+
   '<use href="#footOrnament"/>'+(type?'<use href="#typeWing"/>':'')+
   '<use href="#scroll"/>'+(c.cost?'<use href="#costJewel"/>':'')+'</svg>';
 const back=elt('span','frameLayer');
 back.innerHTML='<svg viewBox="0 0 300 422" aria-hidden="true"><use href="#baseCard"/></svg>';
 const cost=elt('span','mockCost',c.cost);
 const desc=c.description||c.en||c.tags||c.rarity||c.name;
 if(!c.description)body.classList.add('placeholderText');
 for(const fragment of desc.split(/(\d+%?|X|中毒|敏捷|格挡|虚弱|无实体|小刀|易伤|能量|力量|奇巧|斩杀|固有|保留|消耗|荆棘|人工制品)/g)){
   if(!fragment)continue;
   if(/^(\d+%?|X)$/.test(fragment))body.append(elt('b','',fragment));
   else if(/^(中毒|敏捷|格挡|虚弱|无实体|小刀|易伤|能量|力量|奇巧|斩杀|固有|保留|消耗|荆棘|人工制品)$/.test(fragment))body.append(elt('em','',fragment));
   else body.append(document.createTextNode(fragment));
 }
 const width=s=>Array.from(s).reduce((n,a)=>n+(/[\x00-\x7f]/.test(a)?.57:1),0);
 title.style.fontSize=Math.min(26,Math.max(12,Math.floor(196/width(c.name))))+'px';
 plaque.style.fontSize=Math.min(16,Math.max(10,Math.floor(60/width(type))))+'px';
 cost.style.fontSize=(c.cost.length>1?'27':'34')+'px';
 const lines=desc.split('\n'),longest=Math.max(...lines.map(width));
 const font=Math.min(21,Math.floor(239/longest),Math.floor(136/lines.length/1.43));
 body.style.fontSize=Math.max(12,font)+'px';
 card.append(back,img,layer,title,cost,plaque,body);
 return card
}

function scaleCards(){
 if(!document.body.classList.contains('framed'))return;
 if(inWall()){fitWall();return}
 const max=$('#grid').parentElement.clientWidth/330;
 const factor=Math.min(max,Number($('#scale').value));
 const css=document.documentElement.style;
 css.setProperty('--card-zoom',factor);
 css.setProperty('--card-width',Math.floor(330*factor)+'px');
 css.setProperty('--card-height',Math.ceil(448*factor)+'px');
 $('#dimensions span').textContent=Math.round(300*factor)+' × '+Math.round(422*factor);
 $('#dimensions').title=(factor<Number($('#scale').value)?'已适配窄屏。':'')+'自绘预览 · 点击查看尺寸说明';
 document.body.classList.toggle('miniFrame',factor<.85)
}
function anchorLayout(change){
 const y=$('.utility').getBoundingClientRect().bottom;
 const anchor=scrollY>$('.top').offsetHeight?visualOrder().map(c=>tiles.get(c.id).card)
   .find(t=>!t.hidden&&t.getBoundingClientRect().bottom>y+60):null;
 change();
 if(anchor&&!anchor.hidden)window.scrollBy(0,anchor.getBoundingClientRect().top-$('.utility').getBoundingClientRect().bottom-12);
}
function layout(mode,save=true){
 const frame=mode==='card',tight=mode==='compact';
 document.body.classList.toggle('tight',tight);
 document.body.classList.toggle('framed',frame);
 $('#scaleTools').hidden=!frame;
 $('#life').setAttribute('aria-pressed',frame);
 $('#roomy').setAttribute('aria-pressed',!frame&&!tight);
 $('#compact').setAttribute('aria-pressed',tight);
 if(save)try{localStorage.setItem(ns+'layout.2',mode)}catch{}
 scaleCards();apply(held);resizeFields()
}
function bootFrames(){
 let mode=project.view;
 try{
  const saved=localStorage.getItem(ns+'layout.2'),factor=localStorage.getItem(ns+'scale');
  if(['card','compact','art'].includes(saved))mode=saved;
  else if(mode==='art'&&document.body.classList.contains('tight'))mode='compact';
  if([...$('#scale').options].some(o=>o.value===factor))$('#scale').value=factor
 }catch{}
 const types=new Set(cards.map(c=>c.type.split('·')[0].trim()).filter(Boolean));
 for(const type of types)$('#typeFilter').add(new Option(type,type));
 if(cards.some(c=>c.frame==='ancient'))$('#typeFilter').add(new Option('先古牌','@ancient'));
 $('#typeFilter').hidden=types.size<=1;
 $('#typeFilter').onchange=()=>{held=null;apply();listTop()};
 $('#scale').onchange=()=>{
  try{localStorage.setItem(ns+'scale',$('#scale').value)}catch{}
  anchorLayout(()=>{scaleCards();resizeFields()})
 };
 $('#pure').onclick=()=>anchorLayout(()=>{
  const hide=document.body.classList.toggle('onlyCards');
  $('#pure').setAttribute('aria-pressed',hide);$('#pure').textContent=hide?'显示操作':'纯看卡';
  if(!hide)resizeFields()
 });
 $('#sizeNote').textContent=project.frameNote||'自绘卡框仅供观察卡名、边框和文字与画面的相对位置。其他项目可在卡表中填写费用、类型和牌面文字。';
 $('#dimensions').onclick=()=>$('#sizeBox').showModal();
 $('#closeSize').onclick=()=>$('#sizeBox').close();
 for(const [button,view] of [['life','card'],['compact','compact'],['roomy','art']])
  $('#'+button).onclick=()=>anchorLayout(()=>layout(view));
 window.addEventListener('resize',scaleCards);
 bindWall();layout(mode,false)
}

// Fit the filtered set in one viewport. The floating proof always stays at native scale.
let beforeWall=0,wallLoad=0;
function inWall(){return document.body.classList.contains('wall')}
function hidePeek(){const el=$('#peek');el.hidden=true;el.replaceChildren()}
function fitWall(){
 if(!inWall())return;
 hidePeek();
 const grid=$('#grid'),n=grid.querySelectorAll('.entry:not([hidden])').length;
 const w=grid.parentElement.clientWidth,h=Math.max(100,innerHeight-$('.utility').offsetHeight-18);
 let columns=1,best=0;
 for(let cols=1;cols<=Math.max(1,n);cols++){
  const k=Math.min(1,w/(cols*330),h/(Math.ceil(Math.max(1,n)/cols)*448));
  if(k>best){best=k;columns=cols}
 }
 const css=document.documentElement.style;
 css.setProperty('--wall-cols',columns);
 css.setProperty('--wall-h',h+'px');
 css.setProperty('--card-zoom',best);
 css.setProperty('--card-height',Math.floor(448*best)+'px');
 css.setProperty('--card-width',Math.floor(330*best)+'px');
 hydrateWall();
 $('.wallLabel span').textContent=(n===cards.length?n:n+' / '+cards.length)+' 张';
 $('.wallLabel small').textContent=(best<.97&&innerWidth>=760&&innerHeight>=495?'悬停看实卡　·　Shift + 点击选图　·　':'')+'点击看原画　·　Esc 返回'
}
function hydrateWall(){
 const token=++wallLoad,bar=$('#wallProgress');
 const images=$$('#grid .entry:not([hidden]) .openArt img').filter(i=>i.clientWidth);
 const pending=images.filter(i=>!i.complete||!i.naturalWidth);
 bar.max=images.length||1;bar.value=images.length-pending.length;bar.hidden=!pending.length;
 // Yield between groups, so controls are usable even with uncompressed PNGs.
 (async()=>{
  for(let index=0;index<pending.length;index+=6){
   if(token!==wallLoad||!inWall())return;
   const group=pending.slice(index,index+6);
   await Promise.all(group.map(async img=>{
    try{reveal(img);await img.decode()}catch{
     if(!img.naturalWidth)notice('有图片未能载入，请确认离线文件完整。',true)
    }
   }));
   if(token!==wallLoad)return;
   bar.value+=group.length
  }
  if(token===wallLoad)bar.hidden=true
 })()
}
function setWall(flag){
 if(flag)beforeWall=scrollY;
 else{wallLoad++;$('#wallProgress').hidden=true}
 document.body.classList.toggle('wall',flag);
 $('#wall').setAttribute('aria-pressed',flag);
 $('#wall span').textContent=flag?'退出同屏':'同屏';
 hidePeek();scaleCards();
 if(!flag){
  resizeFields();
  if(observer)for(const img of $$('.entry img:not([src])')){observer.unobserve(img);observer.observe(img)}
 }
 window.scrollTo(0,flag?0:beforeWall)
}
function showPeek(pic){
 if(!inWall()||innerWidth<760||innerHeight<495||document.querySelector('dialog[open]'))return;
 const rect=pic.getBoundingClientRect();
 if(rect.width>=320)return;
 const el=$('#peek'),art=pic.querySelector('.mockCard');
 reveal(art.querySelector('img'));
 el.replaceChildren(art.cloneNode(true));
 el.style.left=Math.round(rect.left+rect.width/2<innerWidth/2?Math.min(innerWidth-334,rect.right+6):Math.max(4,rect.left-336))+'px';
 el.style.top=Math.round(Math.min(innerHeight-462,Math.max($('.utility').offsetHeight+4,rect.top+rect.height/2-229)))+'px';
 el.hidden=false
}
function bindWall(){
 $('.wallLabel b').textContent=project.title;
 $('#wall').onclick=()=>setWall(!inWall());
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&inWall()&&!e.isComposing&&!document.querySelector('dialog[open]')){
   e.preventDefault();setWall(false);$('#wall').focus({preventScroll:true})
  }
 });
 for(const el of $$('.entry .openArt')){
  el.addEventListener('click',event=>{
   if(!event.shiftKey||!inWall())return;
   event.preventDefault();event.stopImmediatePropagation();hidePeek();
   togglePick(byId.get(el.closest('.entry').dataset.id))
  },true);
  el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')showPeek(el)});
  el.addEventListener('focus',()=>{if(el.matches(':focus-visible'))showPeek(el)});
  for(const type of ['pointerleave','blur','click'])el.addEventListener(type,hidePeek)
 }
}
