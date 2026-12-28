(()=>{
'use strict';
const $=id=>document.getElementById(id), q=css=>Array.from(document.querySelectorAll(css)), v=$('clip');
const modes=[
 ['cc',0,0,'续写','尾击追加 4 点伤害','三道光顺着银绦掠下，跟着尾尖向外挑起。'],
 ['ww',1,1,'续写','额外获得 4 点格挡','两侧的绦带抬起，两道冷光从翼下合托，呼应防御。'],
 ['cw',0,1,'转意','抽 1 张牌','爪结接技能。两束银绦交换位置，一张小牌翻向翼结的青色。'],
 ['wc',1,0,'转意','抽 1 张牌','翼结接攻击。两束银绦反向交错，小牌翻向爪结的暖金色。']
];
const full=!v.canPlayType('video/webm; codecs="vp9"');
let i=0,offset=0,gen=0,drag=false,was=false;
const sec=()=>Math.min(3.4,Math.max(0,v.currentTime-offset));
function show(){
 $('play').textContent=v.paused?'播放':'暂停';
 $('time').textContent=sec().toFixed(2)+' s';
 if(!drag)$('seek').value=Math.min(203,Math.floor(sec()*60));
}
function tick(){
 if(!v.paused){
  if(full&&sec()>=3.395){v.pause();v.currentTime=offset+203/60}
  show();requestAnimationFrame(tick);
 }
}
function play(){
 if(v.ended||sec()>3.37||v.currentTime<offset)v.currentTime=offset;
 const n=gen;
 v.play().then(()=>{if(n===gen)show()}).catch(()=>{if(n===gen)show()});
}
function select(index,go=true){
 i=index;gen++;const n=gen;const [file,old,act,title,gain,reason]=modes[i];
 v.pause();offset=full?i*3.4:0;
 const src=full?'银结双相.mp4':'结饰/'+file+'.webm';
 if(v.getAttribute('src')!==src){v.src=src;v.load()}
 v.playbackRate=+$('speed').value;
 const start=()=>{if(n!==gen)return;v.currentTime=offset;show();if(go)play()};
 if(v.readyState>0)start();else v.addEventListener('loadedmetadata',start,{once:true});
 $('mode').textContent='0'+(i+1)+' / 04';
 for(const el of q('[data-old]'))el.setAttribute('aria-pressed',+el.dataset.old===old);
 for(const el of q('[data-act]'))el.setAttribute('aria-pressed',+el.dataset.act===act);
 $('answer').textContent=title;$('gain').textContent=gain;$('reason').textContent=reason;
 document.documentElement.style.setProperty('--tint',old?'#9fe0dc':'#ffcf95');
}
v.onplay=()=>{show();requestAnimationFrame(tick)};
v.onpause=v.onended=v.onseeked=show;
v.onerror=()=>{$('reason').textContent='本浏览器无法播放这段视频。可点上方「看完整短片」在播放器中查看。'};
for(const el of q('[data-old]'))el.onclick=()=>select(modes.findIndex(m=>m[1]===+el.dataset.old&&m[2]===modes[i][2]));
for(const el of q('[data-act]'))el.onclick=()=>select(modes.findIndex(m=>m[1]===modes[i][1]&&m[2]===+el.dataset.act));
$('play').onclick=$('hit').onclick=()=>v.paused?play():v.pause();
$('speed').onchange=()=>{v.playbackRate=+$('speed').value};
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.reel').requestFullscreen()}catch{if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();else location.href='银结双相.mp4'}};
$('seek').onpointerdown=()=>{drag=true;was=!v.paused;v.pause()};
$('seek').oninput=()=>{const target=+$('seek').value/60;v.pause();v.currentTime=offset+target;show()};
$('seek').onchange=$('seek').onpointercancel=()=>{drag=false;if(was){was=false;play()}};
$('replay').onclick=()=>{v.currentTime=offset;play()};
$('next').onclick=()=>select((i+1)%4);
$('at').onclick=()=>{v.pause();v.currentTime=offset+(i<2?68:76)/60;show()};
for(const el of q('[data-art]'))el.onclick=()=>{
 const name=el.dataset.art;for(const x of q('[data-art]'))x.setAttribute('aria-pressed',x===el);
 $('leftLink').href=$('leftArt').src='画稿/'+name+'.png';$('leftArt').alt='借来的明天 · '+name;
 $('leftTitle').textContent=el.textContent;
};
const pick=modes.findIndex(m=>location.hash==='#'+m[0]);
select(Math.max(0,pick),!matchMedia('(prefers-reduced-motion: reduce)').matches&&!['#paper','#scale'].includes(location.hash));
if(location.hash==='#scale')$('scale').open=true;
})();
