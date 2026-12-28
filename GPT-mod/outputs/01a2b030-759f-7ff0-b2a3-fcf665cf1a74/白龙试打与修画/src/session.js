(function(G){
  'use strict';
  const T=G.Trial;
  const validKey=k=>typeof k==='string'&&Object.hasOwn(T.scenes,k);
  const validMode=id=>T.ids.includes(id);
  const mask=c=>Number(c.plus)+2*Number(c.night)+4*Number(c.twin);
  const end=()=>({type:'end',name:'收笔'});
  class Table {
    constructor(cfg=T.trialSettings(),id='chain'){
      this.id=id; this.reset(cfg);
    }
    get lanes(){return this.states.at(-1);}
    get here(){return this.lanes[this.id];}
    get page(){return T.vOf(this.here);}
    reset(cfg=this.cfg){this.cfg=cfg;this.states=[T.start(cfg)];this.line=[];this.back=[];}
    set(flag,value){
      const actions=this.line.slice();
      this.reset({...this.cfg,[flag]:value});
      for(const event of actions)this.add(event,true);
    }
    add(action,allowStop=false){
      // Preserve the original setting in which each action was legal, even if
      // later re-evaluations remove the generated card from every lane.
      action={origin:allowStop?'chain':this.id,setting:mask(this.cfg),...action};
      const next=T.apply(this.lanes,action);
      if(!allowStop && next[this.id].stop)throw Error(next[this.id].stop.reason);
      this.back=[];this.states.push(next);this.line.push(action);
    }
    act(uid,target){this.add(T.command(this.here,uid,target));}
    choose(uids){this.add(T.choose(this.here,uids));}
    end(){this.add(end());}
    undo(){
      if(!this.line.length)return;
      this.back.push([this.line.pop(),this.states.pop()]);
    }
    redo(){if(!this.back.length)return;const [a,b]=this.back.pop();this.states.push(b);this.line.push(a);}
    go(at){if(!Number.isSafeInteger(at)||at<0||at>this.line.length)return;while(this.line.length>at)this.undo();}
    sample(which='demo'){
      const s=T.scenes[this.cfg.scene];
      return s[which]&&this.cfg.inHand===(s.field===false)?T.examples(this.cfg,s[which]):null;
    }
    // Compact URL for local replay. Only numeric commands and explicit
    // settings leave the current tab, never HTML or incoming label strings.
    hash(){
      const c=this.cfg;
      const acts=this.line.map(a=>{
        const id=a.origin;
        if(a.type==='play')return [id,0,a.card.uid,a.target??null];
        if(a.type==='end')return [id,1];
        if(a.type==='ally')return [id,2,a.target??null];
        return [id,3,a.kind==='target'?a.picks:a.picks.map(p=>p.uid)];
      });
      if(acts.length>180)throw Error('复盘链接最多记录 180 步。');
      const switches=this.line.map(a=>a.setting).join('');
      const str=JSON.stringify([this.id,c.scene,+c.plus,+c.night,+c.twin,c.knot,+c.inHand,c.energy,c.deck,acts,switches]);
      return '#play='+encodeURIComponent(str);
    }
    static open(hash){
      const brief=hash.replace(/^#/,'').split('/');
      if(validKey(brief[0]))return new Table(T.trialSettings(brief[0]),validMode(brief[1])?brief[1]:'chain');
      if(!hash.startsWith('#play='))return new Table();
      if(hash.length>60000)throw Error('链接太长。');
      const [mode,scene,p,n,t,k,h,e,d,list,switches]=JSON.parse(decodeURIComponent(hash.slice(6)));
      if(!validKey(scene)||!validMode(mode)||![p,n,t,h].every(x=>x===0||x===1)||![null,'爪','翼'].includes(k)||
         !Number.isInteger(e)||e<2||e>6||!Array.isArray(d)||!Array.isArray(list)||list.length>180)throw Error('试玩配置无效。');
      if(!d.every(k=>typeof k==='string'))throw Error('牌组格式无效。');
      const cfg={scene,plus:!!p,night:!!n,twin:!!t,knot:k,inHand:!!h,energy:e,deck:T.parse(d.join(' '))};
      if(scene!=='custom'&&JSON.stringify(cfg.deck)!==JSON.stringify(T.trialSettings(scene).deck))throw Error('示例牌组变化，请重新开局。');
      const b=new Table(cfg,mode);
      const current=mask(cfg), bySource=new Map();
      if(switches==null)switches=String(current).repeat(list.length);
      if(typeof switches!=='string'||switches.length!==list.length||/[^0-7]/.test(switches))throw Error('开关记录无效。');
      // Recreate markers using the exact original hand, not the last
      // surviving lane. Each historical source is evaluated at most once per step.
      function source(id,setting){
        if(setting===current)return b.lanes[id];
        const key=setting+id;
        let l=bySource.get(key)||T.create(id,{...cfg,plus:!!(setting&1),night:!!(setting&2),twin:!!(setting&4)});
        while(!l.stop&&l.at<b.line.length)l=T.advance(l,b.line[l.at]);
        bySource.set(key,l);return l;
      }
      for(const [id,code,x,z] of list){
        if(!validMode(id)||![0,1,2,3].includes(code))throw Error('未知操作。');
        const setting=Number(switches[b.line.length]);
        const lane=source(id,setting);
        if(lane.stop)throw Error('原牌序在这里已中断。');
        const target=value=>value===null||value===0||value===1;
        if((code===0&&(!Number.isSafeInteger(x)||!target(z)))||(code===2&&!target(x))||
           (code===3&&(!Array.isArray(x)||!x.every(Number.isSafeInteger))))throw Error('步骤参数无效。');
        let a;
        if(code===0)a=T.command(lane,x,z);
        else if(code===1)a=end();
        else if(code===2)a={type:'ally',name:'伙伴追击',target:x};
        else a=T.choose(lane,x);
        a.origin=id;a.setting=setting;
        if(setting!==current){
          const next=T.advance(lane,a);
          if(next.stop)throw Error(next.stop.reason);
          bySource.set(setting+id,next);
        }
        b.id=id;
        b.add(a,setting!==current);
      }
      b.id=mode;return b;
    }
  }
  G.FourTable=Table;
})(globalThis);
