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
