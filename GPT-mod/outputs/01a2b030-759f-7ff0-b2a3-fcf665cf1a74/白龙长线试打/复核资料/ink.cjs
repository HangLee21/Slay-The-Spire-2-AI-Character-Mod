'use strict';
function use(s,a,b){
 if(s.split(a).length!==2)throw Error('missing or duplicate: '+a);
 return s.replace(a,()=>b);
}
module.exports=function testForm(source){
 const p=source.indexOf('})();',source.indexOf('globalThis.LiuEngine = '))+5;
 const original=source.slice(0,p);
 let code=source.slice(p);
 // 'breath': each type of knot can yield the relic reward and one breath once per turn.
 // 'dial': each type of answer can yield the relic reward once, for comparison.
 // Card conditions, Long Night, and end-of-turn counting still read every answer.
 code=use(code,"if (['once','silk'].includes(s.variant) && power(s,'R26')>0)", "if (!s.inkTest && ['once','silk'].includes(s.variant) && power(s,'R26')>0)");
 code=use(code,'  function labAnswer(s, frame) {',`  function labAnswer(s, frame) {
    if(s.inkTest && power(s,'R26')){
      const bySeal=s.inkTest==='breath';
      const pair='white'+(bySeal?frame.oldKnot:frame.response);
      const fresh=once(s,pair);
      frame.silentKnot=!fresh;
      const paid=frame.value==='X'?frame.x:frame.value;
      const blast=fresh?(s.byCost?paid:1)*s.breathDamage:0;
      if(fresh)(s.flags.breaths||(s.flags.breaths=[])).push(blast);
      event(s, 'breathing', {fresh, seal:frame.oldKnot, paid, blast});
    }`);
 code=use(code,'    const nextKnot = finishKnot(s);',`    const nextKnot = finishKnot(s);
    if(s.inkTest && power(s,'R26') && last && s.flags.breaths){
      for(const points of s.flags.breaths)if(points>0 && active(s))fixedAll(s,points,'龙息');
    }`);
 code=use(code,"    if (!response || !active(s)) return;",`    if (!response || !active(s)) return;
    if (frame.silentKnot) {
      if(response==='转意') {
        if(has(s,'L04') && !s.once.L04){s.once.L04=true;addEnergy(s,1,'褪色书签');}
        block(s,power(s,'R20',6,9),'长夜将尽');
      }
      return;
    }`);
 code=code.replaceAll("s.variant!=='silk' || once(s,'l02Silk","s.inkTest || s.variant!=='silk' || once(s,'l02Silk");
 return original+code;
};
