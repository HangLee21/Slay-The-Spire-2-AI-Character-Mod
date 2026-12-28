(function(){
 'use strict';
 function mount(db,voyage,from){
   const $=s=>document.querySelector(s),{frames,parts}=window.LiuReplay.build(db),max=frames.length-1;
   const root=$('#watchBar'),bar=$('#watchTrack'),play=$('#watchPlay'),jump=$('#watchJump'),pic=$('#watchPic');
   const controller=new AbortController(),on=(el,type,fn,capture=false)=>el.addEventListener(type,fn,{capture,signal:controller.signal});
   const first=Number(from.get('at')||1),pace=[1,1.5,2,0.75];
   let n=Math.max(0,Math.min(max,Number.isSafeInteger(first)?first-1:0));
   let speed=0,timer=0,running=!from.has('pause')&&!!LiuPose.speed()&&!document.hidden&&n<max,mark=null;
   bar.max=String(max+1);
   for(const [i,start] of parts.entries())jump.add(new Option(LiuVoyage.actNames[i],String(start)));
   jump.add(new Option('抵达',String(max)));
   root.hidden=false;document.body.classList.add('watching');
   const title='纸船试航 · 航记演示';
   document.title='留白 · '+title;
   function controls(){
      play.textContent=n===max?'重看':running?'暂停':'播放';
      $('#watchPrev').disabled=n===0;
      $('#watchNext').disabled=n===max;
      $('#watchTake').textContent=n===max?'看航记':'我来打';
      $('#watchRate').textContent='×'+pace[speed];
      $('#watchStep').textContent=(n+1)+' / '+(max+1);
      bar.value=String(n+1);
      jump.value=String([0,...parts,max].filter(j=>j<=n).at(-1))
   }
   function plan(){
      clearTimeout(timer);
      if(n===max)running=false;
      controls();
      if(running)timer=setTimeout(()=>go(n+1,true),Math.max(frames[n].ms/pace[speed],1300))
   }
   function go(index,auto=false){
      clearTimeout(timer);
      if(!auto)running=false;
      if(mark)mark.classList.remove('next-move');
      const old=frames[n];n=Math.max(0,Math.min(max,index));
      const f=frames[n],adjacent=!!f.battle&&f.previous.at(-1)===old.battle;
      voyage.showStep(f,adjacent);
      const num=f.battle?'第 '+f.battle.turn+' 回合':({port:'暗港',camp:'营火',forge:'营火',ancient:'先古',letter:'来信',letterEnd:'回信',market:'小铺'})[f.voyage.phase]||'拿牌';
      $('#watchCaption').textContent=f.cmd?num+'　·　'+f.caption:f.caption;
      $('#watchNote').textContent=f.note;
      pic.hidden=!f.badge;
      if(f.badge)pic.src='art/'+f.badge+'.png';
      mark=f.match?$(f.match):null;
      if(mark)mark.classList.add('next-move');
      const hand=$('#hand');
      if(f.battle&&mark&&hand.contains(mark)&&hand.scrollWidth>hand.clientWidth){
          const a=hand.getBoundingClientRect(),b=mark.getBoundingClientRect();
          hand.scrollLeft+=b.left+b.width*.5-a.left-a.width*.5
      }
      // 在窄屏上，营火选项或来信可能延伸到屏外。保留演示条与正在做的选择。
      if(mark&&!f.battle&&mark.getBoundingClientRect().bottom>innerHeight-10){
          mark.scrollIntoView({block:'nearest'})
      }
      plan()
   }
   function pause(){running=false;plan()}
   function toggle(){
      if(n===max){running=true;go(0,true);return}
      running=!running;plan()
   }
   function take(){
      clearTimeout(timer);controller.abort();running=false;
      root.hidden=true;document.body.classList.remove('watching');
      if(mark)mark.classList.remove('next-move');
      // 恢复房间历史、整手牌和本场可撤回动作。玩家改牌后不会继续替他出牌。
      voyage.showStep(frames[n],false);
      document.title='留白 · 纸船试航'
   }
   on(play,'click',toggle);
   on($('#watchPrev'),'click',()=>go(n-1));
   on($('#watchNext'),'click',()=>go(n+1));
   on($('#watchRate'),'click',()=>{speed=(speed+1)%pace.length;plan()});
   on($('#watchTake'),'click',take);
   on(bar,'input',()=>go(Number(bar.value)-1));
   on(jump,'change',()=>go(Number(jump.value)));
   on(document,'visibilitychange',()=>{if(document.hidden)pause()});
   on(document,'click',e=>{
      if(e.target.closest('#watchBar'))return;
      const b=e.target.closest('button,a,summary,input,select');
      if(!b)return;
      pause();
      if(mark&&b===mark){e.preventDefault();e.stopImmediatePropagation();go(n+1);return}
      const d=b.dataset;
      if((d.voyage&&d.voyage!=='bag')||['again','undo','end','play','drink','advance'].includes(d.act)||['tripSeed','tripGift'].includes(b.id)){
         e.preventDefault();e.stopImmediatePropagation();
         if($('#modal').open)$('#modal').close();
         $('#watchNote').textContent='点「我来打」就能接管这一步。用「下一步」继续看原来的走法。'
      }
   },true);
   on(document,'keydown',e=>{
      if(e.altKey||(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()!=='z')return;
      if($('#modal').open){pause();return}
      const input=e.target.matches('input,select,textarea');
      if(e.key==='Escape'){pause();return}
      if(!input&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
         e.preventDefault();e.stopImmediatePropagation();go(n+(e.key==='ArrowLeft'?-1:1));return
      }
      if(!input&&e.code==='Space'&&!e.target.closest('button,a,summary')){
         e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)toggle();return
      }
      if(/^[0-9eE]$/.test(e.key)||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z')){
         e.stopImmediatePropagation()
      }
   },true);
   go(n,running)
 }
 window.LiuWatch=Object.freeze({mount})
})();
