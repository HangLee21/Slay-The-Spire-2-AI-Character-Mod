'use strict';
// 用可控时钟检查动作时序和触发来源。场景排版仍需浏览器复核。
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const cards=require('../data/cards.json');require('./engine.js');
const E=globalThis.LiuEngine;
const poses=fs.readdirSync(path.join(__dirname,'../../art/motion')).map(s=>s.slice(0,-4));
const env=()=>({children:[],style:{removeProperty(k){delete this[k]}},hidden:false,complete:true,naturalWidth:1254,dataset:{},
  append(...items){for(const a of items){a.previousElementSibling=this.children.at(-1);this.children.push(a)}},
  replaceChildren(){this.children=[]},classList:{toggle(){},remove(){},add(){}},remove(){}});
const arena={...env(),clientWidth:1310,clientHeight:326};
const nodes={'#arena':arena,'#hero':env(),'#numbers':env(),'#paper':{textContent:JSON.stringify({cards,poses})},'#shadow':env(),'#dummies':env(),'#fight':env(),'#modal':env()};
const next=new Map();let serial=0,now=0;
const doc={querySelector:s=>nodes[s]||nodes['#dummies'].children.find(a=>'#'+a.id===s),createElement:env};
const win={matchMedia:()=>({matches:false}),addEventListener(){}};
const scope={document:doc,window:win,performance:{now:()=>now},Image:function(){return env()},setInterval(){},setTimeout(){},
  requestAnimationFrame:fn=>{next.set(++serial,fn);return serial},cancelAnimationFrame:id=>next.delete(id)};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'pose.js'),'utf8'),scope);
const P=win.LiuPose;
const names=()=>nodes['#numbers'].children.map(e=>e.textContent);
const pose=()=>nodes['#hero'].dataset.pose;
function at(t){
  now=t;
  const list=[...next.values()];next.clear();
  for(const f of list)f(now);
  assert.ok(next.size<=1);
  assert.equal(nodes['#hero'].children.filter(x=>!x.hidden).length,1);
  return pose()
}
function begin(id,enemies=[{hp:40}],opts={}){
   const state=E.create(cards,{deck:[id],knot:'爪',shuffle:false,enemies,...opts});
   const before=E.view(state),after=E.step(state,{type:'play',uid:before.hand[0].uid,target:0});
   P.sync(before);now=0;P.sync(E.view(after),true);return after
}
assert.equal(nodes['#hero'].children.length,poses.length);
for(const im of nodes['#hero'].children)assert.ok(fs.existsSync(path.join(__dirname,'../..',im.src)),im.src);
begin('B01');
assert.equal(at(100),'poise');assert.deepEqual(names(),[]);
assert.equal(at(199),'palm');assert.deepEqual(names(),['−6']);
assert.equal(at(458),'whip');assert.deepEqual(names(),['−6']);
assert.equal(at(460),'sweep');assert.deepEqual(names(),['−6','−4']);
assert.equal(at(800),'ready');
begin('C01');at(520);assert.deepEqual(names(),['−12','−4']);
begin('B01',[{hp:4},{hp:50}]);assert.equal(at(500),'poise');at(800);assert.deepEqual(names(),['−4']);
begin('B01',[{hp:4},{hp:50}],{relics:['L01','L03']});at(223);assert.deepEqual(names(),['−4']);
assert.equal(at(490),'sweep');assert.deepEqual(names(),['−4','−4']);
assert.ok(parseFloat(nodes['#numbers'].children[1].style.left)>70);
begin('C02',[{hp:30},{hp:25},{hp:25}]);assert.equal(at(230),'sweep');assert.equal(at(470),'sweep');
assert.deepEqual(names(),['−9','−9','−9','−4']);
assert.equal(nodes['#numbers'].children[3].style.left,'70%');
for(const id of ['C02','C07','C09','U12','U13','M03','R04']){
   begin(id,[{hp:90}],{knot:'翼',ally:true});
   assert.equal(at(212),'whip',id+' 转身');
   assert.equal(at(213),'sweep',id+' 尾击')
}
begin('B02',[{hp:30}],{knot:'翼'});assert.equal(at(225),'brace');assert.deepEqual(names(),['+9']);
begin('B01',[{hp:5}]);assert.equal(at(620),'focus');assert.equal(at(1220),'bloom');assert.deepEqual(names(),['−5']);
begin('B01');at(193);P.stop();assert.equal(at(700),'ready');assert.deepEqual(names(),[]);
begin('B01');P.setSpeed(0);assert.equal(at(900),'ready');assert.deepEqual(names(),[]);
P.run('combo',[],0,3,true);assert.equal(at(1480),'palm');assert.equal(at(2320),'sweep');
P.stop();P.setSpeed(2);begin('B01');assert.equal(at(245),'sweep');assert.deepEqual(names(),['−6','−4']);
for(const [w,h] of [[320,202],[390,226],[1300,326],[1740,505]]){
  arena.clientWidth=w;arena.clientHeight=h;P.setSpeed(1);
  for(const action of ['strike','tail','defend','cast','hurt','down','win','combo','echo']){
    P.stop('playing');now=0;P.run(action,[],0,1,true);
    for(let f=0;f<860;f+=17){
      at(f);const show=nodes['#hero'].children.find(a=>!a.hidden);
      const x=parseFloat(show.style.left);assert.ok(x>=0&&x<=100&&Number.isFinite(x));assert.ok(poses.includes(pose()))
    }
    assert.equal(pose(),'ready')
  }
}
console.log('动作时序通过。复核七张扫尾牌、双段尾击、原目标倒下、群体追击、撤回、慢放、倍速及 4 种场宽。');
