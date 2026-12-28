// The contact sheet owns the single encoded copy of each painting. Reuse it
// in the table, catalogue and lightbox, including when a card is upgraded.
const folio=(()=>{
  'use strict';
  const byId=id=>document.getElementById(id);
  const gallery=byId('proofs');
  const cards=Object.fromEntries(window.TEA.cards.map(c=>[c.id,c]));
  const buttons=new Map(Array.from(gallery.querySelectorAll('.proof'),el=>[el.dataset.art,el]));
  const all=Array.from(buttons.keys());
  const plates=new Map(all.map(id=>[id,byId('plate-'+id)]));
  const guide=JSON.parse(byId('folioGuide').textContent);
  const selection=guide.featured.filter(id=>buttons.has(id));
  const pairs={}, duets=[];
  for(const [a,b,title] of guide.pairs){
    if(buttons.has(a)&&buttons.has(b)){
      pairs[a]={id:b,title};pairs[b]={id:a,title};
      duets.push({a,b,title});
    }
  }
  const query=byId('artSearch'), pool=byId('artPool'), opposite=byId('opposite');
  const shelves=Array.from(byId('printNav').querySelectorAll('[data-shelf]'));
  const numberOrder=Object.keys(cards).filter(id=>buttons.has(id));
  const byShelf={all,selection,new:guide.new,pairs:duets.flatMap(p=>[p.a,p.b])};
  const lower=s=>s.trim().toLowerCase().replace(/[《》\s]/g,'');
  let shown=all, order=all;
  function showShelf(key,move=false){
    const term=key==='search'?lower(query.value):'';
    if(!term)query.value='';
    if(key!=='pool')pool.value='';
    if(key==='pool'&&!pool.value||key==='search'&&!term)key='all';
    if(key==='pool')shown=numberOrder.filter(id=>id.startsWith(pool.value));
    else if(key==='search')shown=numberOrder.filter(id=>lower(id+cards[id].name+cards[id].en).includes(term));
    else shown=byShelf[key]||all;
    const active=new Set(shown);
    for(const [id,button] of buttons)button.hidden=!active.has(id);
    // Reuse the original image elements when pairing two scenes. No second copy of the art.
    const facing=key==='pairs';
    gallery.classList.toggle('paired',facing);
    for(const group of gallery.querySelectorAll('.diptych')){
      gallery.append(...group.querySelectorAll('.proof'));
      group.remove();
    }
    if(facing){
      duets.forEach(({a,b,title},i)=>{
        const group=document.createElement('div'),line=document.createElement('h3');
        group.className='diptych';
        line.textContent=title;
        line.dataset.n=String(i+1).padStart(2,'0');
        group.append(line,buttons.get(a),buttons.get(b));
        gallery.append(group);
      });
    }else for(const id of shown)gallery.append(buttons.get(id));
    for(const button of shelves)button.setAttribute('aria-pressed',String(button.dataset.shelf===key));
    byId('artCount').textContent=facing?duets.length+' 组对页':shown.length+' / '+all.length+' 幅';
    byId('noPrint').hidden=!!shown.length;
    byId('footprints').hidden=!shown.length;
    byId('morePrints').textContent=key==='selection'?'展开全册 · '+all.length+' 幅':'回到精选';
    byId('morePrints').onclick=()=>showShelf(key==='selection'?'all':'selection',true);
    if(move)byId('album').scrollIntoView({block:'start'});
  }
  byId('printNav').hidden=false;
  for(const button of shelves){
    const key=button.dataset.shelf;
    button.hidden=!byShelf[key]?.length;
    button.onclick=()=>showShelf(key);
  }
  for(const option of pool.options){
    option.disabled=!!option.value&&!all.some(k=>k.startsWith(option.value));
  }
  pool.onchange=()=>showShelf('pool');
  query.oninput=()=>showShelf('search');
  byId('allPrints').onclick=()=>showShelf('all');
  showShelf(selection.length?'selection':'all');
  const modal=byId('folio'), picture=byId('folioImage'), swap=byId('versionArt');
  let index=0, alternate=false;
  function loadInside(parent) {
    for(const img of parent.querySelectorAll('img[data-badge]:not([src])')){
      const icon=byId('icon-'+img.dataset.badge);
      if(icon)img.src=icon.src;
    }
    for(const img of parent.querySelectorAll('img[data-plate]')){
      const src=plates.get(img.dataset.plate);
      if(src && !img.hasAttribute('src')) img.src=src.src;
    }
  }
  function render(next,old=false){
    index=(next+order.length)%order.length;
    const id=order[index], c=cards[id], origin=plates.get(id);
    alternate=old&&!!origin.dataset.previous;
    picture.alt=alternate?origin.dataset.oldCaption:origin.alt;
    picture.src=alternate?origin.dataset.previous:origin.src;
    byId('folioIndex').textContent=String(index+1).padStart(2,'0')+' / '+order.length;
    byId('folioMeta').textContent=id+'　'+c.rarity+' · '+c.type+'　'+c.cost+' 费';
    byId('folioName').textContent=c.name;
    byId('flavour').textContent=c.flavor;
    byId('folioText').textContent=c.text;
    swap.hidden=!origin.dataset.previous;
    swap.textContent=alternate?'看'+origin.dataset.main:'看'+(origin.dataset.alt||'另一稿');
    swap.setAttribute('aria-pressed',String(alternate));
    const other=pairs[id];
    opposite.hidden=!other;
    if(other){
      opposite.textContent=other.title+'　→《'+cards[other.id].name+'》';
      opposite.onclick=()=>open(other.id);
    }
    byId('tryPlate').dataset.try=id;
    byId('tryPlate').dataset.from='album';
    modal.scrollTop=0;
    if(/^#art-[A-Z]\d{2}$/.test(location.hash)) history.replaceState(null,'','#art-'+id);
  }
  function open(id){
    order=shown.includes(id)?shown:all;
    const n=order.indexOf(id);
    if(n===-1)return;
    render(n);
    if(!modal.open) modal.showModal();
  }
  function link(){
    const m=location.hash.match(/^#art-([A-Z]\d{2})$/);
    if(m&&plates.has(m[1])){
      byId('album').scrollIntoView({block:'start'});
      open(m[1]);
    }
  }
  byId('prevPlate').onclick=()=>render(index-1);
  byId('nextPlate').onclick=()=>render(index+1);
  swap.onclick=()=>render(index,!alternate);
  byId('closeArt').onclick=()=>modal.close();
  modal.addEventListener('close',()=>{
    if(/^#art-[A-Z]\d{2}$/.test(location.hash)) history.replaceState(null,'','#album');
  });
  modal.addEventListener('click',e=>{
    if(e.target!==modal)return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) modal.close();
  });
  modal.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault(); render(index+(e.key==='ArrowRight'?1:-1));
    }
  });
  let start=null;
  picture.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
  picture.addEventListener('touchcancel',()=>{start=null},{passive:true});
  picture.addEventListener('touchend',e=>{
    if(!start)return;
    const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
    if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.6)render(index+(dx>0?-1:1));
    start=null;
  },{passive:true});
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-art]');
    if(el)open(el.dataset.art);
  });
  window.addEventListener('hashchange',link);
  loadInside(document);
  link();
  return {
    has:id=>plates.has(id),
    loadInside,
    close(){if(modal.open)modal.close()},
    open
  };
})();
