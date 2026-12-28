'use strict';
// 合并同名能力。图标保留总层数，文本只计算实际生效的持续收益。
(() => {
  function summarize(powers,book,by,dragon) {
    const groups=new Map();
    for(const p of powers){
      const part=groups.get(p.id)||{id:p.id,name:by[p.id].name,count:0,plus:0};
      part.count+=p.value;
      if(p.plus)part.plus+=p.value;
      groups.set(p.id,part)
    }
    return Array.from(groups.values(),p=>{
      const config=book[p.id],normal=p.count-p.plus;
      const text=config.text.replace(/\{(\w+)\}/g,(_,key)=>{
        if(key==='Amount')return p.count;
        // 白龙的层数相同也可能在不同回合入场，必须读取下一次解结的实际预告。
        if(p.id==='R26'&&key==='InkValue')return dragon.hit;
        if(p.id==='R26'&&key==='InkOther')return dragon.block;
        const [a,b]=config[key];
        return a*normal+b*p.plus
      });
      const layers=p.plus===0?'普通 '+normal:p.plus===p.count?'升级 '+p.plus:'普通 '+normal+' · 升级 '+p.plus;
      return {...p,name:p.name+' ×'+p.count,text,layers}
    })
  }
  globalThis.LiuEffects=Object.freeze({summarize});
})();
