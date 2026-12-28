// 此文件随 cards.js 一起打包，在同一闭包中使用卡牌、旅途与对话框。
const itemIndex=Object.fromEntries(items.map(x=>[x.id,x]));
const subtitles={B:"初始",C:"普通",U:"罕见",R:"稀有",A:"先古",M:"联机",T:"衍生"};
const portal=makeJourney(cards,events,talks);
const stills=[
 ...cards.map(c=>({id:c.id,title:c.name,group:"cards",tag:typeText(c),hint:c.flavor,search:searchable[c.id]})),
 ...items.map(x=>({id:x.id,title:x.name,group:"items",tag:x.rarity+" · "+x.kind,hint:x.flavor,search:x.effect+x.note})),
 ...events.map(x=>({id:x.id,title:x.title,group:"story",tag:x.place,hint:x.text.at(-1),search:x.text.join(" ")})),
 ...ancients.map(a=>{
   const ts=talks.filter(t=>t.id===a.key),t=ts[0];
   return {id:a.id,title:t.title,group:"story",tag:"先古之民 · "+t.name,hint:t.lines.at(-1).line,search:ts.flatMap(t=>t.lines).map(l=>l.line).join(" ")};
 }),
 {id:"egg",title:"等一下，我在松了",group:"story",tag:"人物 · 海巷清晨",hint:"她真在松。一根指头，一根指头地松。"},
 {id:"door",title:"那，鱼能进来吗",group:"story",tag:"人物 · 门外",hint:"刚才那两下是尾巴敲的。"}
];
const works=Object.fromEntries(stills.map(x=>[x.id,x]));
const photoUrl=new Map();
// 只在图片靠近视口时才读取本地文件或解码内嵌资源。离开视口后可由浏览器回收像素。
const nearView=typeof IntersectionObserver==="function"?new IntersectionObserver(entries=>{
 for(const entry of entries){
   const el=entry.target;
   if(!el.isConnected){nearView.unobserve(el);continue}
   if(entry.isIntersecting){if(!el.hasAttribute("src"))el.src=srcOf(el.dataset.defer)}
   else if(el.hasAttribute("src"))el.removeAttribute("src");
 }
},{rootMargin:"100px 0px"}):null;
function deferred(id){
 return nearView?'data-defer="'+id+'"':'src="'+srcOf(id)+'"';
}
if(nearView){
 const scan=(node,add)=>{
   if(node.nodeType!==1)return;
   const watch=img=>add?nearView.observe(img):nearView.unobserve(img);
   if(node.matches("img[data-defer]"))watch(node);
   node.querySelectorAll("img[data-defer]").forEach(watch);
 };
 new MutationObserver(changes=>{
   for(const record of changes){
     record.removedNodes.forEach(n=>scan(n,false));
     record.addedNodes.forEach(n=>scan(n,true));
   }
 }).observe(document.querySelector("main"),{subtree:true,childList:true});
}
let categoryArt="cards",series="",onWall=[],viewed="",sequence=[],cardFaces=false,returnTo="";
function srcOf(id){
 if(id==="egg"||id==="door")return $(id).src;
 if(!images[id])return "";
 if(ARCHIVE.linked)return images[id];
 if(!photoUrl.has(id)){
   const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(images[id]):fromBinary(atob(images[id]));
   photoUrl.set(id,URL.createObjectURL(new Blob([bytes],{type:"image/webp"})));
 }
 return photoUrl.get(id);
}
function fromBinary(binary){
 const bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes;
}
function tiny(id){
 return images[id]?'<img class="tiny" loading="lazy" decoding="async" '+deferred(id)+' alt="">':"";
}
function paint(id,cls="sceneart"){
 if(!images[id]&&id!=="egg"&&id!=="door")return "";
 const source=(cls==="iconart"||cls==="buttonicon")?deferred(id):'src="'+srcOf(id)+'"';
 return '<button type="button" class="'+cls+'" data-photo="'+id+'" aria-label="放大'+works[id].title+'"><img '+source+' decoding="async" alt="'+(scenes[id]||works[id].title)+'"></button>';
}
function art(id,keep=false){
 const e=works[id],src=srcOf(id);if(!e||!src)return;
 if(!keep)sequence=(phase==="gallery"&&onWall.includes(id)?onWall:stills.filter(z=>z.group===e.group&&(images[z.id]||z.id==="egg"||z.id==="door")).map(z=>z.id)).slice();
 viewed=id;
 const idx=sequence.indexOf(id),it=itemIndex[id];
 let info="",jump="";
 if(book[id]){
    info=e.hint;
    jump='<a class="btn" href="#book/'+id+'">看牌文</a>'+btn("test/"+id,"上桌 ↗","prime");
 }else if(it){
    info=it.effect+"　"+it.flavor;
    jump='<a class="btn" href="#build">去组牌</a>';
 }else{
    info=e.hint;
    jump='<a class="btn" href="'+(images[id]?"#adventure/"+id:"#story")+'">读这一段 ↗</a>';
 }
 modal('<div class="lightbox"><img data-do="close" alt="'+e.title+'" src="'+src+'"><div class="matte"><div class="row space"><div><small>'+(images[id]?id+"　":"")+e.tag+'　'+(idx+1)+' / '+sequence.length+'</small><h3>'+e.title+'</h3></div><div class="row">'+
   btn("slide/-1","←","",sequence.length<2,'aria-label="上一幅"')+btn("slide/1","→","",sequence.length<2,'aria-label="下一幅"')+jump+btn("close","关闭")+'</div></div><p>'+info+'</p></div></div>',true);
}
function turnPage(by){
 if(!sequence.length)return;
 art(sequence[(sequence.indexOf(viewed)+by+sequence.length)%sequence.length],true);
}
window.addEventListener("keydown",e=>{
 if(!$("modal").open||!$("modal").classList.contains("photo"))return;
 if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();turnPage(e.key==="ArrowLeft"?-1:1)}
});
$("inside").addEventListener("click",e=>{if(e.target.closest("a[href],img[data-do=close]"))close()});
let touchPoint=null;
$("inside").addEventListener("touchstart",e=>{
 touchPoint=$("modal").classList.contains("photo")&&e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;
},{passive:true});
$("inside").addEventListener("touchend",e=>{
 if(!touchPoint||!e.changedTouches.length)return;
 const x=e.changedTouches[0].clientX-touchPoint.x,y=e.changedTouches[0].clientY-touchPoint.y;
 touchPoint=null;
 if(Math.abs(x)>58&&Math.abs(x)>Math.abs(y)*1.7){if(e.cancelable)e.preventDefault();turnPage(x>0?-1:1)}
},{passive:false});
function faceText(text){
 return text.replace(/《[^》]+》＋?|\d+ (?:点(?:固定)?(?:伤害|格挡|能量|欠账)?|张牌?|层(?:虚弱|易伤|力量|敏捷)|次|费)|加入手牌|指定队友|下回合|本回合|差额扣血/g,part=>'<span class="together">'+part+'</span>');
}
function wallSource(id){
 return ARCHIVE.linked?deferred(id):'src="'+srcOf(id)+'"';
}
function cardFace(c){
 const up=$("printPlus").checked;
 const tags='<span class="trim">'+c.type+'　·　'+typeText(c).split(" · ")[0]+'</span>';
 const heads='<span class="facename"><b>'+fee(c,up)+'</b><strong>'+c.name+(up?"＋":"")+'</strong><span aria-hidden="true">✦</span></span>';
 const rules='<span class="facerules"><span>'+faceText(desc(c,up))+'</span>'+(c.halfText?'<span class="smallbowl"><b>半份</b> '+faceText(desc(c,up,true))+'</span>':"")+'</span>';
 return '<article class="piece faceframe"><button class="facemat '+(up?"faceplus ":"")+'face-'+c.type+'" data-photo="'+c.id+'" aria-label="放大'+c.name+'">'+
   heads+'<img '+wallSource(c.id)+' alt="'+c.name+'" loading="lazy" decoding="async">'+tags+rules+
   '<span class="facefoot">'+c.id+'　　　✧　　　'+c.route+'</span></button>'+
   '<div class="faceoptions row space"><a href="#book/'+c.id+'">读搭配　→</a>'+btn("singleFace/"+c.id,"上桌试用","link")+'</div></article>';
}
function backToArt(){
 if(!returnTo)return;
 const id=returnTo;returnTo="";categoryArt="cards";go(cardFaces?"gallery/faces":"gallery/cards");
 const open=()=>{const el=document.querySelector('#wall [data-photo="'+id+'"]');if(el){el.scrollIntoView({block:"center"});art(id)}};
 if(phase==="gallery")open();else window.addEventListener("hashchange",open,{once:true});
}
function gallery(tab){
 const targetItem=Object.hasOwn(itemIndex,tab)?tab:null;
 if(targetItem){tab="items";series="";$("artSearch").value=""}
 if(tab==="faces"){categoryArt="cards";cardFaces=true}
 else if(tab==="cards"){categoryArt="cards";cardFaces=false}
 else if(["cards","items","story"].includes(tab))categoryArt=tab;
 const options=categoryArt==="cards"?Object.entries(subtitles):categoryArt==="items"?[["L","遗物"],["P","药水"]]:[["E","奇遇"],["N","先古之民"],["portrait","人物"]];
 if(!options.some(([k])=>k===series))series="";
 $("galleryTabs").innerHTML=[["cards","卡面"],["items","随身物品"],["story","故事"]].map(([key,title])=>btn("tab/"+key,title,"",false,'aria-pressed="'+(categoryArt===key)+'"')).join("");
 $("categories").innerHTML=[["","全部"],...options].map(([k,title])=>btn("series/"+k,title,"link",false,'aria-pressed="'+(series===k)+'"')).join("");
 const term=$("artSearch").value.trim().toLowerCase();
 const candidates=stills.filter(e=>e.group===categoryArt&&(!series||(series==="portrait"?!/^[EN]/.test(e.id):e.id[0]===series))&&(!term||[e.id,e.title,e.tag,e.hint,e.search].join(" ").toLowerCase().includes(term)));
 const display=candidates.filter(e=>images[e.id]||e.id==="egg"||e.id==="door");
 onWall=display.map(e=>e.id);
 $("artCount").textContent=display.length+" 幅　·　点图放大，"+(phone()?"左右滑动翻页":"方向键翻页");
 const face=categoryArt==="cards"&&cardFaces;
 $("artModes").hidden=categoryArt!=="cards";
 $("upgradeSwitch").hidden=!face;
 for(const b of q("#artModes button"))b.setAttribute("aria-pressed",b.dataset.do==="mode/"+(face?"face":"plain"));
 $("wall").className="wall "+categoryArt+(face?" faces":"");
 $("wall").innerHTML=display.map(e=>{
   const c=book[e.id],i=itemIndex[e.id],story=e.group==="story";
   if(face&&c)return cardFace(c);
   const href=story?images[e.id]?"#adventure/"+e.id:"#story":i?"#build":"#book/"+e.id;
   return '<article class="piece"><button class="print" data-photo="'+e.id+'" aria-label="放大'+e.title+'"><img '+wallSource(e.id)+' alt="'+e.title+'" loading="lazy" decoding="async"></button>'+
    '<div class="caption"><div class="row space"><small class="'+(c?classOf(c):"")+'">'+(images[e.id]?e.id+"　":"")+e.tag+'</small>'+(c?coin(c.cost):"")+'</div>'+
    '<h3><a href="'+href+'">'+e.title+' <span>↗</span></a></h3><p>'+(i?i.effect:e.hint)+'</p></div></article>';
 }).join("")||'<p class="empty">没找到这幅画。换个名字试试？</p>';
 if(targetItem){
   const el=document.querySelector('#wall [data-photo="'+targetItem+'"]');
   if(el){el.scrollIntoView({block:"center"});art(targetItem)}
   window.history.replaceState(null,"","#gallery/items");
 }
}
$("artSearch").oninput=()=>gallery();
$("printPlus").onchange=()=>gallery();

function gearName(id){return id==="L03"?"extraPair":id==="L04"?"rope":"pack"+id}
function itemLabel(x){
 return '<span><strong>'+x.name+'</strong> <small>'+x.rarity+' · '+x.kind+'</small><span>'+x.effect+'</span></span>';
}
function showGear(){
 const x=itemIndex[$("lunch").value];
 $("lunchdetail").innerHTML=x?'<div class="gearoption">'+paint(x.id,"iconart")+itemLabel(x)+'</div>':"";
 const {relics,potions}=readGear();
 $("equipped").textContent=relics.length+" 件　"+potions.length+" 瓶";
}
function readGear(){
 const ids=[$("lunch").value,...Array.from(q("#gearList input:checked"),x=>x.value)].filter(Boolean);
 return {relics:ids.filter(id=>id[0]==="L"),potions:ids.filter(id=>id[0]==="P")};
}
function setGear(relics,potions){
 $("lunch").value=relics.find(id=>id==="L02"||id==="L01")||"";
 for(const x of q("#gearList input"))x.checked=[...relics,...potions].includes(x.value);
 showGear();
}
function initGear(){
 $("gearList").innerHTML=items.slice(2).map(x=>(x.id==="P01"?"<h3>带点喝的</h3>":"")+
  '<div class="gearoption">'+paint(x.id,"iconart")+'<label><input type="checkbox" id="'+gearName(x.id)+'" value="'+x.id+'">'+itemLabel(x)+'</label></div>').join("");
 $("gear").onchange=showGear;$("plainGear").onclick=()=>setGear(["L01"],[]);showGear();
 $("bring").onclick=()=>travelReset(true);
}
function supplies(s){
 if(s.result)return "";
 const spoon=s.relics.includes("L10");
 if(!spoon&&!s.potions.length)return "";
 const call=spoon?'<div class="row spoon">'+paint("L10","buttonicon")+
   (s.called?'<strong>'+(s.called==="wing"?"留白把你们拢在翅膀里。":"大小姐替你拨回了一格。")+'</strong>':
   btn("call/wing","喊留白　挡 8")+btn("call/clock","喊大小姐　+1 费"))+'</div>':"";
 const potions=s.potions.map(id=>{
   const it=itemIndex[id],reason=valid(s,{item:id});
   return '<div class="row vial">'+paint(id,"buttonicon")+btn("drink/"+id,it.name+"　"+(id==="P01"?"补两张":id==="P02"?"捞弃牌":"免费双整份"),"",!!reason,'title="'+(reason||it.effect)+'"')+
    (reason?'<small>'+reason+'</small>':"")+'</div>';
 }).join("");
 return '<div class="supplies row">'+call+potions+'</div>';
}
const newWalk=()=>portal.start({deck:decks[0].deck,relics:["L01"],potions:[]});
let walk=newWalk(),backlog=[],stopId="E01",pending=null,dialogIndex=0;
function travelReset(custom){
 if(custom&&!bag.length)return say("给深深带几张牌再出发吧。");
 walk=custom?portal.start({deck:bag,...readGear()}):newWalk();
 backlog=[];pending=null;stopId="E01";close();go("adventure/E01");
}
function travel(key){
 if(key&&[...events,...ancients].some(x=>x.id===key)){if(key!==stopId)dialogIndex=0;stopId=key}
 const chatting=stopId[0]==="N";
 for(const [i,link] of Array.from(q("#chapter a")).entries())link.classList.toggle("prime",i===Number(chatting));
 $("stops").innerHTML=(chatting?ancients:events).map(e=>'<a class="btn '+(stopId===e.id?"chosen":"")+'" href="#adventure/'+e.id+'">'+(chatting?talks.find(t=>t.id===e.key).name:(walk.seen[e.id]?"✓ ":"")+e.title)+'</a>').join("");
 if(chatting)return dialogue();
 const e=events.find(x=>x.id===stopId),s=walk,v=s.seen[e.id],decision=e.choices.find(c=>c.id===v?.choice);
 const paragraphs=lines=>lines.map(p=>"<p>"+p+"</p>").join("");
 const visuals='<div class="row souvenirs">'+[...s.relics,...s.potions].map(id=>paint(id,"buttonicon")).join("")+'</div>';
 const intro='<article class="passage"><div class="eyebrow">'+e.place+'</div><h2>'+e.title+'</h2>'+paragraphs(e.text)+'</article>';
 const row=c=>{
   const status=portal.inspect(s,e.id,c.id);
   return btn("chooseEvent/"+c.id,'<strong>'+c.label+'</strong><small>'+(status.error||c.effect)+'</small>',"proposal",!!status.error);
 };
 const next=events.find(t=>!s.seen[t.id]);
 const choices=v?'<div class="ending"><h3>'+(decision?decision.label:"继续赶路")+'</h3>'+paragraphs(v.notes)+
    (decision?'<p class="textgold">'+decision.effect+(v.picked.length?"　选了"+v.picked.map(name).join("、"):"")+'</p>':"")+
    '<div class="row">'+(next?'<a class="btn" href="#adventure/'+next.id+'">去'+next.title+'　→</a>':"")+btn("tryWalk","带着奖励试牌 ↗","prime")+'</div></div>':
    '<div class="proposals">'+e.choices.map(row).join("")+btn("chooseEvent/leave","和她一起离开","link")+'</div>';
 $("journey").innerHTML='<div class="spread"><div class="illustration">'+paint(e.id)+'<p class="mute">'+e.scope+'</p>'+
   '<div class="routebag"><h3>这一路带着的东西</h3><p id="journeyStats">最大生命 '+s.hp+'　·　牌组 '+s.deck.length+' 张　·　药水 '+s.potions.length+' / 3</p>'+visuals+
   '<details><summary>看牌组与行李</summary><p>'+s.deck.map(name).join("、")+'</p><p>'+[...s.relics,...s.potions].map(id=>itemIndex[id].name).join("、")+'</p></details>'+
   '<div class="row">'+btn("stepBack","撤回上次选择","",!backlog.length)+btn("walkFromBag","从我的背包出发","link",!bag.length)+btn("newWalk","重走一遍","link")+'</div></div></div>'+
   '<div class="reading">'+intro+choices+'</div></div>';
}
function openChoice(cid){
 const result=portal.inspect(walk,stopId,cid);
 if(result.error)return say(result.error);
 if(!result.groups.length)return chooseEvent(cid,[]);
 pending=cid;
 const choice=events.find(e=>e.id===stopId).choices.find(c=>c.id===cid);
 const entries=result.groups.map(g=>'<label>'+g.title+'<select class="eventpick">'+g.list.map(x=>option(x.i,x.title+(choice.action==="change"?" → "+name((x.code.startsWith("B01")?"U06":"C16")+(x.code.endsWith("+")?"+":"")):""))).join("")+'</select></label>').join("");
 modal('<div class="eventdialog"><h3>'+choice.label+'</h3><p>'+choice.effect+'</p>'+entries+'<div class="row">'+btn("resolveEvent","就选这份","prime")+btn("close","再想想")+'</div></div>');
}
function chooseEvent(cid,indices){
 const r=portal.resolve(walk,stopId,cid,indices);if(r.error)return say(r.error);
 backlog.push({walk,stopId});walk=r.state;close();pending=null;travel();
 if(phone())document.querySelector(".ending")?.scrollIntoView({block:"center"});
}
function dialogue(){
 const a=ancients.find(a=>a.id===stopId),ts=talks.filter(t=>t.id===a.key);
 if(dialogIndex>=ts.length)dialogIndex=0;
 const t=portal.dialogue(a.key,ts[dialogIndex].visit);
 const visits=ts.map((d,i)=>btn("visit/"+i,d.visit===0?"初见":d.rep?(d.visit===1?"再见":"往后"):"第 "+(d.visit+1)+" 次","",false,'aria-pressed="'+(dialogIndex===i)+'"')).join("");
 const j=(ancients.indexOf(a)+1)%ancients.length,next=ancients[j];
 $("journey").innerHTML='<div class="spread dialogue"><div class="illustration">'+paint(stopId)+'<p class="mute">先古之民　/　'+t.name+'　·　第 '+(ancients.indexOf(a)+1)+' 处，共 '+ancients.length+' 处</p></div>'+
   '<div class="reading"><div class="eyebrow">'+t.name+' 与深深</div><h2>'+t.title+'</h2><div class="types row" id="visits">'+visits+'</div>'+
   '<div id="lines" aria-live="polite">'+t.lines.map(l=>'<div class="utterance '+(l.speaker==="深深"?"fish":"")+'"><small>'+l.speaker+'</small><p>'+l.line+'</p></div>').join("")+'</div>'+
   '<a class="quiet" href="#adventure/'+next.id+'">往前走，遇见'+talks.find(t=>t.id===next.key).name+'　→</a></div></div>';
}
function albumClick(cmd,x){
 switch(cmd){
   case "mode":cardFaces=x==="face";window.history.replaceState(null,"",cardFaces?"#gallery/faces":"#gallery/cards");gallery();break;
   case "singleFace":returnTo=x;solo(x,$("printPlus").checked);break;
   case "returnPhoto":backToArt();break;
   case "tab":series="";$("artSearch").value="";go("gallery/"+x);break;
   case "series":series=x;gallery();break;
   case "slide":turnPage(Number(x));break;
   case "chooseEvent":openChoice(x);break;
   case "resolveEvent":chooseEvent(pending,Array.from(q(".eventpick"),el=>Number(el.value)));break;
   case "visit":dialogIndex=Number(x);dialogue();break;
   case "stepBack":{
     if(!backlog.length)return;
     const prev=backlog.pop();walk=prev.walk;go("adventure/"+prev.stopId);break;
   }
   case "tryWalk":roomConfig={id:"own",title:"旅途 · "+Object.keys(walk.seen).length+" 站",hint:"沿用旅途的背包、生命和物品。重开会还原这场的消耗。",deck:walk.deck.slice(),relics:walk.relics.slice(),potions:walk.potions.slice(),hp:walk.hp};go("play/own");break;
   case "walkFromBag":case "newWalk":modal('<h3>重新出发？</h3><p>这次奇遇的选择会清空。'+(cmd==="walkFromBag"?"从组牌页带来全部卡牌、遗物和药水。":"带上最初的十张牌和一只饭盆。")+'</p><div class="row">'+btn("resetWalk/"+(cmd==="newWalk"?"start":"bag"),"出发","prime")+btn("close","再等等")+'</div>');break;
   case "resetWalk":travelReset(x==="bag");break;
 }
}
