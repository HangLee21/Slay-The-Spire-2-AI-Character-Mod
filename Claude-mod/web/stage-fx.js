/* Pure drawing primitives. Coordinates refer to CSS pixels. No external art or fonts. */
const PI=Math.PI, tau=2*PI,{cos,sin,sqrt,abs,min,max,exp}=Math;
const clip=(t,a=0,b=1)=>max(a,min(b,t)),smooth=t=>(t=clip(t),t*t*(3-2*t));
const fade=(t,l,r)=>smooth(t/l)*(1-smooth((t-r+l)/l));
const honey='#ffd27c',shine='#fff0c5',red='#f8843a',ink='#231526';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const ctx=$('#light').getContext('2d'),plate=$('#vista').getContext('2d',{alpha:false}),veil=$('#shutter').getContext('2d');
const sprites={},asset=k=>sprites[k];
// One compressed image at a time. The browser can evict decoded surfaces
// between visits. Never pass a second copy of the full gallery to JSON.parse.
async function loadPlates(){
  for(const element of $$('script[data-plate]')){
    const key=element.dataset.plate;
    let bytes;
    if(typeof Uint8Array.fromBase64==='function')bytes=Uint8Array.fromBase64(element.textContent);
    else{
      const raw=atob(element.textContent);
      bytes=new Uint8Array(raw.length);
      for(let n=0;n<raw.length;n++)bytes[n]=raw.charCodeAt(n);
    }
    element.remove();
    const pic=new Image();
    sprites[key]=pic;
    await new Promise((resolve,reject)=>{
      pic.onload=()=>resolve();
      pic.onerror=()=>reject(Error('Cannot load '+key));
      pic.src=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
    });
    pic.onload=pic.onerror=null;
    if(!pic.naturalWidth)throw Error(key);
  }
}
let W,H,portrait,scale,bg;
function line(x,y,x2,y2,color,width=1){
  ctx.strokeStyle=color;ctx.lineWidth=width;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
}
function arc(x,y,r,a=0,b=tau,color=honey,width=1){
  if(r<=0||width<=0)return;
  ctx.beginPath();ctx.arc(x,y,r,a,b);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
}
function dot(x,y,r,c){
  if(r<=0)return;
  ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=c;ctx.fill();
}
function haze(x,y,r,c,a=1){
  if(r<=0||a<=0)return;
  const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
  gradient.addColorStop(0,c);gradient.addColorStop(1,c+'00');
  ctx.save();ctx.globalAlpha*=clip(a);ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
}
function star(x,y,s,c=shine,a=1){
  if(s<.06||a<=0)return;
  ctx.save();ctx.globalAlpha*=clip(a);ctx.translate(x,y);
  ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(0,-s);
  ctx.quadraticCurveTo(.09*s,-.12*s,.68*s,0);ctx.quadraticCurveTo(.09*s,.12*s,0,s);
  ctx.quadraticCurveTo(-.09*s,.12*s,-.68*s,0);ctx.quadraticCurveTo(-.09*s,-.12*s,0,-s);
  ctx.fill();ctx.restore();
}
function leaf(x,y,angle,r,c,spin=1,a=1){
  if(r<=0||a<=0)return;
  ctx.save();ctx.globalAlpha*=clip(a);ctx.translate(x,y);ctx.rotate(angle);ctx.scale(r,r*spin);
  ctx.beginPath();ctx.moveTo(-1,0);ctx.bezierCurveTo(-.4,-.47,.6,-.69,1,-.1);
  ctx.quadraticCurveTo(.79,.67,-.18,.3);ctx.closePath();ctx.fillStyle=c;ctx.fill();
  ctx.beginPath();ctx.moveTo(-1,0);ctx.quadraticCurveTo(.14,-.15,.89,-.07);
  ctx.lineWidth=.1;ctx.strokeStyle='#fff3ca8f';ctx.stroke();ctx.restore();
}
function sprite(k,x,y,h,base=.5,angle=0,alpha=1,glow=null){
  if(h<=0||alpha<=0)return;
  const pic=asset(k),w=pic.naturalWidth*h/pic.naturalHeight;
  ctx.save();ctx.globalAlpha*=clip(alpha);
  if(glow){ctx.shadowColor=glow;ctx.shadowBlur=max(5,h*.035)*scale}
  ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(pic,-w*.5,-h*base,w,h);ctx.restore();
}
function shade(x,y,r,alpha=.76){
  ctx.save();ctx.translate(x,y);ctx.scale(1,.138);haze(0,0,r,'#130c18',alpha);ctx.restore();
}
function burst(x,y,r,p,kind='spark'){
  if(p<=0||p>=1)return;
  ctx.save();ctx.translate(x,y);
  const v=1-(1-p)**2,weight=sin(p*PI)**.56,stamp=kind==='stamp',n=kind==='bloom'?23:13;
  haze(0,0,r*.68,stamp?'#fc431c':'#ffb84d',.54*(1-v));
  ctx.globalAlpha*=1-v;
  arc(0,0,r*(.16+.81*sqrt(p)),0,tau,stamp?'#ff412e':shine,1+3*(1-v));
  ctx.restore();ctx.save();ctx.translate(x,y);
  for(let j=0;j<n;j++){
    const f=j*2.399963+.16*v,rad=(.25+.82*v)*r*(.7+.28*sin(7+j*5.42));
    const dx=cos(f)*rad,dy=sin(f)*rad+.17*r*p*p;
    if(kind==='bloom'&&r>240&&dx>-40&&dx<99&&dy<18&&dy>-151)continue;
    if(kind==='bloom'&&j%3)leaf(dx,dy,f+p*5,.051*r*weight,j%2?honey:'#fff3e4',.28+.82*cos(f*2-p*6),weight);
    else star(dx,dy,(.045+.035*cos(j*14))*r*weight,stamp?'#ffc895':shine,1-p**3);
  }
  ctx.restore();
}
function sparks(time,room,wind=0){
  const t=time/1000, day=room==='arrival',fire=room==='journey'||room==='feelings';
  for(let j=1;j<=49;j++){
    let v=(j*.373118+t*(.032+.008*(j%5)))%1,u=(j*.61803+1-.147*v+.026*sin(j+v*8))%1;
    if(day&&((u<.33&&!portrait)||(portrait&&v>.535)))continue;
    let a=.72*sin(PI*v)*(.68+.26*cos(t*2+j)),r=clip(H/865,.59,2),phase=(.64+j%4*.19)*t+j;
    let x=W*u,y=H*(fire?1-v:v);
    if(day&&u>.665&&u<.784&&v<.35&&!portrait)a*=.16;
    if(j%4===0&&!fire){
      x-=wind*H*min(v,.4);
      leaf(x,y,phase,r*(5+j%6),j%3?'#ffc66f':'#fee4b5',.37+.62*sin(phase*1.6),a*(day?.88:.56));
    }else{
      ctx.save();ctx.globalAlpha=a;
      dot(x,y,r*(.67+1.17*(1+sin(phase))),fire?'#ffa653':day?shine:'#cce9ff');ctx.restore();
    }
  }
}
function steam(x,y,t,r){
  ctx.save();ctx.translate(x,y);ctx.scale(r,r);ctx.lineCap='round';
  for(let k=0;k<3;k++){
    for(let j=0;j<17;j++){
      const q=(t*.00029+k*.32+j*.011)%1,v=q+.011;
      const pos=n=>[sin(2+k*.73+5*n+t*.0011)*n*24+(k-1)*8,-109*n];
      if(v<1)line(...pos(q),...pos(v),'rgba(255,242,221,'+(.17*sin(PI*q))+')',2+q*3);
    }
  }
  ctx.restore();
}
function clockFace(x,y,r,t,a=1,c=honey){
  ctx.save();ctx.translate(x,y);ctx.globalAlpha*=clip(a);
  arc(0,0,r,0,tau,c,1.35);arc(0,0,r*1.09,0,tau,c,1);
  for(let i=0;i<60;i++){
    const f=t*tau+i*tau/60.0,co=cos(f),si=sin(f),len=i%5===0?.84:.96;
    line(r*len*co,r*len*si,r*co,r*si,c,i%5===0?2.2:1);
    if(i%15===0)star(r*1.09*co,r*1.09*si,r*.07,shine);
  }
  line(0,0,sin(11*t)*r*.88,-cos(11*t)*r*.88,c,1.5);
  line(0,0,cos(3.4*t)*r*.58,sin(3.4*t)*r*.58,c,2.3);
  dot(0,0,3,c);ctx.restore();
}
function closeWatch(amount,cx,cy){
  veil.clearRect(0,0,W,H);
  if(amount<=0)return;
  const a=clip(amount),rad=Math.hypot(max(cx,W-cx),max(cy,H-cy))*1.16*(1-a);
  veil.save();veil.beginPath();veil.rect(0,0,W,H);veil.translate(cx,cy);
  for(let j=0;j<=324;j++){
    const angle=j/324*tau,r=rad/(1+.055*sin(angle*12+a*4));
    const x=cos(angle)*r,y=sin(angle)*r;
    if(!j)veil.moveTo(x,y);else veil.lineTo(x,y);
  }
  veil.closePath();veil.fillStyle='#130f19';veil.fill('evenodd');
  if(a<.98){veil.strokeStyle='#ffcd83';veil.lineWidth=1.4;veil.stroke()}
  veil.restore();
}
