// The single-file reader and Node scenarios share this exact timeline and the same rules.
(function(root) {
  'use strict';
  const D = root.Duel || require('./engine.js');
  const find = (cards,key)=>cards.find(c=>c.id===key.slice(0,3));
  function pocket(cards,key) {
    const c=find(cards,key);
    if (!c) throw new Error('找不到这张牌');
    // Construct a legal seeded practice pile with support for the selected trigger.
    const tags = new Set(c.effects.map(e=>e[3]));
    let mates=['B04','C01','C16','U15'];
    if(tags.has('cash') || tags.has('has') || ['R09','U20','A02','U34','U31'].includes(c.id))
      mates=['C16','C02','U14','C01'];
    if(tags.has('wait') || c.route==='等候') mates=['B04','R05','U15','C17'];
    if(tags.has('late')||tags.has('again')||['L04','R24'].includes(c.id))
      mates=['C08','R05','C01','U04'];
    if(tags.has('weakTarget')||c.id==='C15') mates=['C03','U17','U21','C01'];
    if(c.cost===3)mates=['C01','C12','U04','C17'];
    if(c.id==='U03')mates=['U15','C16','C18','C07'];
    const deck=[key,...mates.map(k=>k===c.id?'B01':k),'U15','C17','R05','B04','C16','U14','R26','C08','C01','U12','B02','B03','U25'];
    return {id:'own',name:'单牌 · '+c.name,stage:2,focus:key,deck,opening:10,relics:['L01'],
      hint:c.pool==='联机'?'联机牌在这里用同伴记账，只演示给予的资源。':c.pick};
  }
  function make(cards,preset,opts={}) {
    const upgraded = opts.plus ?? preset.focus.endsWith('+');
    const deck = [...preset.deck], slot = deck.indexOf(preset.focus);
    if(slot===-1) throw Error('缺少试牌 '+preset.focus);
    const selected = preset.focus.slice(0,3)+(upgraded?'+':'');
    deck[slot]=selected;
    const relics = opts.relics || preset.relics;
    const s=D.start(cards,{deck,opening:deck.slice(0,preset.opening),seed:opts.seed??13,
      stage:preset.stage,enemies:preset.enemies,relics,potions:['P01','P02']});
    const history=[s];
    let p=0;
    function step(action,target) {
      const old=history[p], b=D.fork(old);
      let ok;
      if(action==='end') ok=D.end(b);
      else if(action==='P01'||action==='P02') ok=D.drink(b,b.potions.indexOf(action));
      else ok=D.play(b,Number.isInteger(action)?action:b.hand.indexOf(action),target);
      if(!ok)return false;
      b.log=[...old.log,...b.log];
      history.splice(++p,history.length,b);
      return true;
    }
    if(!opts.fresh && preset.auto) {
      for(const k of preset.auto) if(!step(k===preset.focus ? selected : k)) throw new Error('起手不合法 '+preset.id+k);
    }
    return {
      step, selected, preset,
      get state(){return history[p]}, get cursor(){return p}, get last(){return history.length-1},
      undo(){if(!p)return false;p--;return true},
      redo(){if(p===history.length-1)return false;p++;return true},
      rewind(){p=0}
    };
  }
  const table={make,pocket};
  root.TeaTable=table;
  if(typeof module!=='undefined'&&module.exports)module.exports=table;
})(globalThis);
