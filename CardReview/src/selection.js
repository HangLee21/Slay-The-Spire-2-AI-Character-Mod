'use strict';

// Export selection is independent from editorial decisions; an old-art approval follows the card.
const picked=new Set(), linkedOriginals=new Map();
let onlyPicked=false, batch=null, busy=false, cancelRequested=false;
function readPicks(){
 try{
  const rows=JSON.parse(localStorage.getItem(ns+'picked.1')||'[]');
  for(const [id,ver] of rows)if(byId.get(id)?.version===ver)picked.add(id)
 }catch{}
}
function pickButton(c){
 const el=button('pickArt',icon('pick')+'<span>选图</span>','选中《'+c.name+'》的原图');
 el.onclick=()=>togglePick(c);return el
}
function markPick(c){
 const t=tiles.get(c.id),yes=picked.has(c.id);
 t.card.classList.toggle('picked',yes);
 t.pick.setAttribute('aria-pressed',yes);
 t.pick.querySelector('span').textContent=yes?'已选':'选图';
 t.pick.title=(yes?'取消选择':'选入导出清单')+' · '+(reviews.get(c.id).previous?'上版':'现稿');
 if(active===c)syncViewPick()
}
function syncViewPick(){
 if(!active)return;
 const yes=picked.has(active.id),old=reviews.get(active.id).previous;
 const single=displayMode==='old'||(paired&&old);
 const label=(yes?'从导出清单移除':'加入导出清单')+(active.changed?(old?'（上版）':'（新稿）'):'');
 $('#viewPick').setAttribute('aria-pressed',yes);
 $('#viewPick').title=label;$('#viewPick').setAttribute('aria-label',label);
 const chosen=Originals.chosen(active,single);
 $('#downloadOne').title='下载'+(single?'上版':'现稿')+'原图 · '+chosen.w+' × '+chosen.h;
 $('#downloadOne').setAttribute('aria-label',$('#downloadOne').title)
}
function togglePick(c){
 if(picked.has(c.id))picked.delete(c.id);else picked.add(c.id);
 markPick(c);savePicks();
 if(viewer.open)notice(picked.has(c.id)?'已选入导出清单'+(c.changed?(reviews.get(c.id).previous?'（上版）':'（新稿）'):''):'已移出导出清单')
}
function savePicks(){
 try{localStorage.setItem(ns+'picked.1',JSON.stringify([...picked].map(id=>[id,byId.get(id).version])))}catch{}
 if(!picked.size)onlyPicked=false;
 if(!viewer.open)apply(held);
 syncPicks()
}
function visibleCards(){return cards.filter(match)}
function syncPicks(){
 const shown=visibleCards();
 const all=shown.length&&shown.every(c=>picked.has(c.id));
 $('#pickVisible').textContent=(all?'取消全选':'全选当前')+' '+shown.length;
 $('#pickVisible').disabled=!shown.length;
 $('#pickVisible').title=all?'仅取消当前筛选中的选择':'勾选当前筛选的全部卡面，保留其他已选卡面';
 $('#onlyPicked b').textContent=picked.size;
 $('#onlyPicked').setAttribute('aria-pressed',onlyPicked);
 $('#onlyPicked').disabled=!picked.size;
 $('#clearPicked').hidden=!picked.size;
 $('#openPack').title=picked.size?'打包 '+picked.size+' 张已选原图，或改用其他范围':'可直接导出已保留、当前筛选或全套原图'
}
function bindSelection(){
 $('#onlyPicked').onclick=()=>{
  onlyPicked=!onlyPicked;
  if(onlyPicked){input.value='';$('#typeFilter').value='';filter='all'}
  choose(filter)
 };
 $('#pickVisible').onclick=()=>{
  const shown=visibleCards(),remove=shown.every(c=>picked.has(c.id));
  for(const c of shown){if(remove)picked.delete(c.id);else picked.add(c.id);markPick(c)}
  savePicks()
 };
 $('#clearPicked').onclick=()=>{picked.clear();for(const c of cards)markPick(c);savePicks()};
 $('#viewPick').onclick=()=>togglePick(active);
 $('#openPack').onclick=()=>openPack();
 $('#downloadOne').onclick=()=>downloadOne();
 $('#naming').onchange=drawPack;
 $('#downloadPack').onclick=()=>downloadBatch();
 for(const b of $$('#packScopes button'))b.onclick=()=>{batch.scope=b.dataset.scope;drawPack()};
 $('#cancelPack').onclick=$('#closePack').onclick=closePack;
 $('#pack').addEventListener('cancel',e=>{e.preventDefault();closePack()});
 for(const [b,f] of [['fromFolder','originFolder'],['fromFiles','originFiles']]){
  $('#'+b).onclick=()=>{const inp=$('#'+f);inp.value='';inp.click()};
  $('#'+f).onchange=async e=>{
   const files=Array.from(e.target.files);e.target.value='';
   if(files.length)await linkFiles(files)
  }
 }
}
function saveBlob(blob,name){
 const a=elt('a');a.download=name;a.href=URL.createObjectURL(blob);
 ($('#pack').open?$('#pack'):viewer.open?viewer:document.body).append(a);
 a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function needFile(i){return !i.embedded&&!linkedOriginals.has(i.hash)}
async function getBytes(i){
 if(cancelRequested)throw Error('已取消打包。');
 if(i.embedded)return Originals.decode(document.getElementById('img-'+i.src).textContent);
 const file=linkedOriginals.get(i.hash);
 if(!file)throw Error('请先选择《'+i.name+'》对应的原图。');
 try{return new Uint8Array(await file.arrayBuffer())}
 catch{linkedOriginals.delete(i.hash);throw Error('无法读取原图，请重新选择 '+file.name)}
}
async function imageDownload(i){
 const bytes=await Originals.check(i,await getBytes(i));
 if(cancelRequested)throw Error('已取消下载。');
 const mime=/\.png$/i.test(i.file)?'image/png':/\.webp$/i.test(i.file)?'image/webp':'image/jpeg';
 saveBlob(new Blob([bytes],{type:mime}),i.output)
}
async function downloadOne(){
 if(busy||!active)return;
 const old=displayMode==='old'||(paired&&reviews.get(active.id).previous);
 const [item]=Originals.names([Originals.chosen(active,old)],'file');
 if(needFile(item)){openPack(item);return}
 try{
  busy=true;cancelRequested=false;$('#downloadOne').disabled=true;
  await imageDownload(item);notice('已生成原图 '+item.output)
 }catch(e){notice(e.message,true)}
 finally{busy=false;$('#downloadOne').disabled=false}
}

const mb=size=>(size/1048576).toFixed(1)+' MB';
const pauseUI=()=>new Promise(done=>setTimeout(done,0));
function openPack(one){
 cancelRequested=false;
 const list=rows=>rows.map(c=>Originals.chosen(c,reviews.get(c.id).previous));
 const groups={picks:list(cards.filter(c=>picked.has(c.id))),kept:list(cards.filter(c=>reviews.get(c.id).keep)),
  visible:list(visibleCards()),all:list(cards)};
 if(one)groups.one=[one];
 batch={groups,scope:one?'one':groups.picks.length?'picks':
  groups.visible.length&&groups.visible.length<cards.length?'visible':groups.kept.length?'kept':'all'};
 $('#packScopes').hidden=!!one;
 $('#pack .help').textContent=one?'下载正在查看的'+(one.previous?'上版':'现稿')+'原文件。':
 '按当前决定导出。选回上版的卡使用上版，其余使用现稿。图片不带卡框，不重新压缩。';
 for(const b of $$('#packScopes button')){
  const n=groups[b.dataset.scope].length;b.disabled=!n;b.querySelector('b').textContent=n
 }
 drawPack();$('#pack').showModal()
}
function drawPack(){
 const items=batch.items=Originals.names(batch.groups[batch.scope],$('#naming').value);
 for(const b of $$('#packScopes button'))b.setAttribute('aria-pressed',b.dataset.scope===batch.scope);
 const list=$('#packList');
 list.replaceChildren(...items.map(i=>{
  const row=elt('div','fileRow');row.setAttribute('role','listitem');
  const title=elt('span','',i.no+' '+i.name);
  if(i.previous)title.append(elt('small','','上版'));
  const file=elt('code','',i.output);file.title=i.file;
  if(needFile(i))file.prepend(elt('small','','缺原图'));
  row.append(title,file,elt('small','',i.w+' × '+i.h));return row
 }));list.scrollTop=0;
 $('#packCount').textContent=items.length+' 张 · '+mb(items.reduce((n,i)=>n+i.size,0));
 const missing=items.filter(needFile);
 $('#relink').hidden=!missing.length;
 $('#linkNote').textContent='轻量页缺少 '+missing.length+' 张原图。请选对应目录或文件，可分次补齐。只读取大小匹配的图片，并在本机核对内容。';
 $('#downloadPack').disabled=!items.length||!!missing.length;
 $('#downloadPack span').textContent=items.length===1?'下载原图':'下载 ZIP';
 const previous=items.filter(i=>i.previous);
 $('#packStatus').textContent=previous.length?'使用上版　'+previous.map(i=>i.no+' '+i.name).join('、'):'';
 $('#packBar').hidden=true
}
function processing(flag,progress=''){
 busy=flag;
 for(const control of $$('#packScopes button,#naming,#downloadPack,#fromFolder,#fromFiles'))
  control.disabled=flag||(control.dataset.scope&&!batch.groups[control.dataset.scope].length);
 $('#cancelPack').textContent=flag?'停止':'取消';
 $('#packBar').hidden=!flag;
 if(flag){$('#packBar progress').value=0;$('#packStatus').textContent=progress}
}
function closePack(){
 if(busy){cancelRequested=true;$('#packStatus').textContent='正在停止…';return}
 $('#pack').close();batch=null
}
async function linkFiles(files){
 if(busy||!batch)return;
 const needs=new Map(batch.items.filter(needFile).map(i=>[i.hash,i]));
 const sizes=new Set([...needs.values()].map(i=>i.size));
 const candidates=files.filter(f=>sizes.has(f.size)&&/\.(png|jpe?g|webp)$/i.test(f.name));
 let count=0,problem='';
 cancelRequested=false;processing(true,'正在本机核对原图…');
 try{
  for(const [n,file] of candidates.entries()){
   if(cancelRequested||!needs.size)break;
   const digest=await Originals.digest(new Uint8Array(await file.arrayBuffer()));
   if(needs.has(digest)){linkedOriginals.set(digest,file);needs.delete(digest);count++}
   $('#packBar progress').value=(n+1)/candidates.length
  }
 }catch(e){problem=e.message}
 finally{
  processing(false);drawPack();
  $('#packStatus').textContent=problem||(cancelRequested?'已停止。':count?'本次核对通过 '+count+' 个原文件。':'未找到匹配原图，请检查所选文件和版本。')
 }
}
async function downloadBatch(){
 if(busy||!batch)return;
 const items=batch.items;
 if(!items.length||items.some(needFile))return;
 cancelRequested=false;processing(true,'正在校验原图…');
 let ok=false,message='';
 try{
  if(items.length===1)await imageDownload(items[0]);
  else{
   const zip=await Originals.archive(items,getBytes,async(n,total,i)=>{
    $('#packStatus').textContent='校验并打包　'+n+' / '+total+'　'+i.name;
    $('#packBar progress').value=n/total;
    if(n%3===0)await pauseUI();
    if(cancelRequested)throw Error('已取消打包。')
   });
   if(cancelRequested)throw Error('已取消打包。');
   const tag={picks:'已选',kept:'已保留',visible:'当前筛选',all:'全套'}[batch.scope];
   saveBlob(zip,Originals.clean(project.title)+'-'+tag+'-'+items.length+'张原图.zip')
  }
  ok=true
 }catch(e){message=e.message}
 finally{processing(false)}
 if(ok){closePack();notice('已核对 '+items.length+' 张原图，下载已发起。')}
 else{drawPack();$('#packStatus').textContent=message}
}
