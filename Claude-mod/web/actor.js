/* Shared stage choreography. Distinct hand-painted cells turn at real joints.
   score.json is also loaded by the Godot actor. No rule engine or game state. */
class TeaActor {
  constructor(score,asset){
    this.score=score;this.asset=asset;
    this.pose=null;this.startPose=null;this.since=0;this.clip='Idle';this.time=0;
    this.night=false;
  }
  cue(clip,start=true){
    if(!this.score.clips[clip])throw Error(clip);
    const growing=clip==='Nightingale'&&!this.night;
    if(clip==='Nightingale')this.night=true;
    this.startPose=start?this.pose:null;
    if(growing&&this.startPose){
      // Hidden wings on the previous idle pose already have full authored
      // opacity. Keep them hidden during the lead-in to the first reveal.
      const [cells,...tip]=this.startPose;
      this.startPose=[cells.map((layer,n)=>n<3||n===14?[...layer.slice(0,6),0]:layer),...tip];
    }
    this.since=0;this.time=0;this.clip=clip;
  }
  advance(dt){
    const duration=this.score.clips[this.clip].ms;
    this.time+=dt;this.since+=dt;
    if(this.time>=duration){
      if(this.clip==='Dead')this.time=duration;
      else if(this.clip==='Idle'||this.clip==='Relaxed')this.time%=duration;
      else{
        const left=this.time-duration;
        this.pose=this.sample(this.clip,duration);
        this.cue('Idle');this.time=left%this.score.clips.Idle.ms;this.since=left;
      }
    }
    return this.seek(this.clip,this.time);
  }
  sample(clip,t){
    const {frames,ms}=this.score.clips[clip], f=Math.min(ms,Math.max(t,0))*(frames.length-1)/ms;
    const i=Math.min(Math.floor(f),frames.length-2),a=frames[i],b=frames[i+1],q=f-i;
    return this.blend(a,b,q);
  }
  blend(a,b,q){
    const mix=(x,y)=>x+(y-x)*q;
    const layers=a[0].map((x,j)=>{
      let y=b[0][j];
      // A replacement cell has its own authored elbow pivot, outline and scale.
      if(x[0]!==y[0])return [q<.5?x[0]:y[0],mix(x[1],y[1]),mix(x[2],y[2]),...(q<.5?x:y).slice(3)];
      return [x[0],mix(x[1],y[1]),mix(x[2],y[2]),mix(x[3],y[3]),mix(x[4],y[4]),mix(x[5],y[5]),mix(x[6],y[6])];
    });
    return [layers,mix(a[1],b[1]),mix(a[2],b[2]),mix(a[3],b[3])];
  }
  seek(clip,t){
    const frame=this.sample(clip,t);
    if(this.startPose&&this.since<72){
      const q=this.since/72;
      this.pose=this.blend(this.startPose,frame,q*q*(3-2*q));
    }else{this.startPose=null;this.pose=frame}
    return this.pose;
  }
  draw(ctx,pose=this.pose,night=this.night,shade=true){
    if(!pose)return;
    const [cells,x,y,root]=pose;
    if(shade){
      ctx.save();ctx.translate(root-8,-1);ctx.scale(1,.116);
      const fog=ctx.createRadialGradient(0,0,5,0,0,115);
      fog.addColorStop(0,'rgba(18,7,20,.78)');fog.addColorStop(.6,'rgba(21,6,15,.44)');fog.addColorStop(1,'rgba(22,14,17,0)');
      ctx.fillStyle=fog;ctx.fillRect(-115,-115,230,230);ctx.restore();
    }
    for(let n=0;n<cells.length;n++){
      const [key,tx,ty,rot,sx,sy,opacity]=cells[n];
      if(!opacity||(!night&&(n<3||n===14)))continue;
      const [sheet,left,top,w,h,px,py]=this.score.regions[key];
      ctx.save();ctx.translate(tx,ty);ctx.rotate(rot);ctx.scale(sx,sy);
      ctx.globalAlpha*=opacity;
      ctx.drawImage(this.asset(sheet),left,top,w,h,left-px,top-py,w,h);
      ctx.restore();
    }
    return {x,y,root};
  }
}
