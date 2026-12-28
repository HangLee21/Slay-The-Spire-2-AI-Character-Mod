'use strict';
(() => {
 const $=s=>document.querySelector(s);
 const arena=$('#arena'), body=$('#hero'), shadow=$('#shadow'), numbers=$('#numbers');
 const index=JSON.parse($('#paper').textContent);
 const cards=Object.fromEntries(index.cards.map(x=>[x.id,x]));
 const small=()=>arena.clientWidth<655;
 const at=()=>small()?19:22;
 const positions=n=>n===1?[74]:n===2?[59,83]:small()?[45,66,87]:[53,70,87];
 // 横向和纵向落脚锚点使用源图坐标，第三项按头部与肩宽调整相机比例。每帧始终等比显示。
 const anchors={
  ready:[669,1200,1],blink:[669,1200,1],poise:[618,1143,.945],spring:[675,1109,.98],
  palm:[619,1086,1.07],follow:[606,1086,1.06],recover:[640,1104,.95],
  tuck:[654,1157,.93],cover:[728,1068,.89],brace:[702,1008,.865],hurt:[588,1197,.94],down:[625,1060,.96],
  coil:[697,1175,.99],whip:[592,1221,1.03],sweep:[561,1129,1.14],settle:[630,1206,1.02],
  focus:[678,1165,.99],bloom:[669,1177,1]
 };
 const sheet={};
 let token=0,raf=0,last='ready',busy=false,speed=window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:1,stamp=0,state='playing';
 let visible,where=at(),air=0,anchorCount=1;
 for(const key of Object.keys(anchors)){
   if(!index.poses.includes(key))continue;
   const im=new Image();im.alt='';im.hidden=true;im.draggable=false;
   im.src='art/motion/'+key+'.png';body.append(im);sheet[key]=im
 }
 function pose(key,x=at(),lift=0){
    const k=sheet[key]&&sheet[key].complete&&sheet[key].naturalWidth?key:'ready';
    const im=sheet[k];if(!im)return;
    const [ax,ay,s]=anchors[k],h=(small()?60:68)*s;
    if(visible!==im){if(visible)visible.hidden=true;im.hidden=false;visible=im;body.dataset.pose=k}
    im.style.height=h+'%';
    im.style.left=x+'%';im.style.bottom=(18+lift)+'%';
    im.style.transform='translate('+(-100*ax/1254)+'%,'+(100*(1254-ay)/1254)+'%)';
    shadow.style.left=x+'%';shadow.style.opacity=String(Math.max(.34,1-lift/16));
    shadow.style.width=(15-lift*.35)+'%';last=key;where=x;air=lift
 }
 let attire='';
 function scene(art='',back=''){
   if(attire!==art){$('#dummies').replaceChildren();attire=art}
   if(back){arena.style.backgroundImage='url("art/trip/'+back+'.png")';arena.style.backgroundPosition='center 82%'}
   else {arena.style.removeProperty('background-image');arena.style.removeProperty('background-position')}
 }
 function opponent(enemies){
    const list=positions(enemies.length);anchorCount=enemies.length;
    const holder=$('#dummies');
    if(holder.children.length!==2*enemies.length){
       holder.replaceChildren();
       for(const e of enemies){
          const sh=document.createElement('span');sh.className='heel dummy-shadow';
          const dummy=new Image();dummy.className='stake';dummy.id='stake'+e.id;dummy.src=attire?'art/trip/'+attire+'.png':'art/world/dummy.png';dummy.alt='';
          holder.append(sh,dummy)
       }
    }
    for(const e of enemies){
       const el=$('#stake'+e.id);
       el.style.left=el.previousElementSibling.style.left=list[e.id]+'%';
       const spec=({gull:[.40789,.92265,.92],buoy:[.49043,.99123,.965],bell:[.46252,.99203,1.045]})[attire]||[.5,.99,1];
       const [cx,base,z]=spec;
       el.style.height=((small()?(enemies.length===3?33:41):enemies.length===3?41:46)*z)+'%';
       el.style.translate=(-100*cx)+'% '+(-100*base)+'%';el.style.transformOrigin=(100*cx)+'% '+(100*base)+'%';
       el.classList.toggle('out',e.hp<=0)
    }
 }
 function count(x,y,msg,cls=''){
    if(!speed)return;
    const tag=document.createElement('b');tag.textContent=msg;tag.className='impact '+cls;tag.style.left=x+'%';tag.style.top=y+'%';numbers.append(tag);
    setTimeout(()=>tag.remove(),880)
 }
 // 固定追击有自己的一拍。原目标被主击击倒时，规则端不会发出这个事件。
 const tailHit=e=>e.type==='hit'&&(e.source==='爪结尾击'||e.source==='蜕下的尾尖');
 function flash(events,second=false){
    const hits=new Map();let guard=0,hurt=0;
    for(const e of events){
      if(e.type==='hit'&&e.target!=null)hits.set(e.target,(hits.get(e.target)||0)+e.amount);
      if(e.type==='block')guard+=e.amount;
      if(e.type==='hurt')hurt+=e.amount
    }
    for(const [i,num] of hits){
       const el=$('#stake'+i);
       if(el&&speed){el.classList.remove('dealt');void el.offsetWidth;el.classList.add('dealt')}
       count(positions(anchorCount)[i],second?52:41,num?'−'+num:'挡住',second?'second':'')
    }
    if(guard)count(at()-5,46,'+'+guard,'guard');
    if(hurt)count(at()+6,39,'−'+hurt,'hp')
 }
 const homePose=()=>state==='lost'?'down':state==='won'?'bloom':'ready';
 function stop(status=state){
   state=status;token++;cancelAnimationFrame(raf);busy=false;numbers.replaceChildren();pose(homePose())
 }
 function position(target,mode){
    const width=arena.clientWidth||1,h=arena.clientHeight/width;
    const x=positions(anchorCount)[Math.max(0,target??0)]||70;
    const reach=(mode==='tail'||mode==='echo'?39:34)*(small()?0.89:1)*h;
    return Math.max(at()+4,x-reach-Math.min(5,16*h))
 }
 function run(mode,events=[],target=0,slow=1,preview=false){
    const id=++token;cancelAnimationFrame(raf);busy=true;
    if(!speed&&!preview){busy=false;pose(homePose());return}
    const h=at(),x=position(target,mode),reach=x-h;
    // [时刻，姿势，横向位置，脚离地高度，结算提示]。切换原画，动量只作用于整体重心。
    const moves={
      strike:[[0,'poise',h,0],[75,'poise',h-1,0],[105,'spring',h+reach*.13,3],[155,'spring',h+reach*.76,5],[188,'palm',x,0,1],[256,'palm',x,0],[275,'follow',x+1,0],[326,'follow',x+.6,0],[367,'recover',h+reach*.64,4],[438,'recover',h+reach*.10,3],[471,'poise',h,0],[526,'ready',h,0]],
      tail:[[0,'coil',h,0],[98,'coil',h-1,0],[128,'whip',h+reach*.27,1],[173,'whip',h+reach*.61,3],[213,'sweep',x,0,1],[299,'sweep',x,0],[355,'settle',h+reach*.81,0],[402,'recover',h+reach*.39,4],[471,'recover',h+reach*.08,2],[515,'ready',h,0]],
      defend:[[0,'tuck',h,0],[87,'cover',h,0,1],[198,'brace',h-1,0],[270,'cover',h,0],[339,'tuck',h,0],[411,'ready',h,0]],
      cast:[[0,'blink',h,0],[55,'focus',h,0],[172,'bloom',h,0,1],[228,'bloom',h,3],[286,'bloom',h,0],[377,'blink',h,0],[423,'ready',h,0]],
      hurt:[[0,'hurt',h,0,1],[84,'hurt',h-3,2],[131,'hurt',h-3,0],[202,'tuck',h-2,0],[289,'ready',h,0]],
      down:[[0,'hurt',h,0,1],[95,'hurt',h-2,0],[184,'tuck',h-2,0],[315,'down',h-1,0],[485,'down',h,0]],
      win:[[0,'focus',h,0],[158,'bloom',h,1,1],[272,'bloom',h,6],[408,'bloom',h,0],[577,'bloom',h,0]]
    };
    const extra=mode==='combo'||mode==='echo';
    if(extra){
       const r=position(events.find(tailHit)?.target??target,'tail'),dx=r-h;
       const start=mode==='echo'?moves.tail.slice(0,6):moves.strike.slice(0,8);
       moves[mode]=start.concat([
         [348,'coil',x-1,0],[402,'whip',(x+r)*.5,2],[460,'sweep',r,0,2],
         [554,'sweep',r,0],[596,'settle',h+dx*.86,0],[642,'recover',h+dx*.39,4],
         [711,'recover',h+dx*.08,2],[755,'ready',h,0]
       ])
    }
    const seq=moves[mode]||moves.cast,begin=performance.now();
    let i=0,cue=0;
    const tick=time=>{
       if(id!==token)return;
       const t=(time-begin)*(speed||1)/slow;
       while(i<seq.length-1&&seq[i+1][0]<=t)i++;
       const [p,key,x0,y0]=seq[i];
       while(cue<=i){
          const beat=seq[cue++][4];
          if(beat)flash(extra?events.filter(e=>tailHit(e)===(beat===2)):events,beat===2)
       }
       if(i===seq.length-1){
          if(!preview&&state==='won'&&mode!=='win'){run('win');return}
          busy=false;pose(homePose());return
       }
       const [until,,x1,y1]=seq[i+1],r=Math.max(0,Math.min(1,(t-p)/(until-p)));
       pose(key,x0+(x1-x0)*r,y0+(y1-y0)*r);raf=requestAnimationFrame(tick)
    };
    tick(begin)
 }
 function sync(v,animated=false){
    opponent(v.enemies);state=v.status;
    if(!animated){stop(v.status);return}
    const ev=v.events,card=ev.find(e=>e.type==='play'),hit=ev.find(e=>e.type==='hit'),hurt=ev.find(e=>e.type==='hurt'&&e.amount>0);
    const def=ev.some(e=>e.type==='block'||(e.type==='hurt'&&e.blocked)),target=hit?.target??card?.target??0;
    const follows=ev.some(tailHit);
    if(v.status==='lost')run('down',ev);
    else if(hurt&&!card)run('hurt',ev);
    else if(card&&['C02','C07','C09','U12','U13','M03','R04'].includes(card.id))run(follows?'echo':'tail',ev,target);
    else if(card&&cards[card.id]?.type==='攻击')run(follows?'combo':'strike',ev,target);
    else if(follows)run(hit&&tailHit(hit)?'tail':'combo',ev,target);
    else if(def)run('defend',ev);
    else if(card||hit||ev.some(e=>e.type==='turn'))run('cast',ev);
    else if(!busy)pose(homePose())
 }
 setInterval(()=>{
    if(document.hidden||$('#fight').hidden||!speed||busy||state!=='playing'||$('#modal').open)return;
    const t=++stamp,id=token;
    pose('blink');
    setTimeout(()=>{if(t===stamp&&id===token&&!busy)pose('ready')},126);
 },3850);
 window.addEventListener('resize',()=>{if(!busy)pose(homePose())});
 window.LiuPose={scene,sync,stop,positions,run,speed:()=>speed,setSpeed:s=>{speed=s;if(!s)stop()},sample:k=>{stop();pose(k)}};
})();
