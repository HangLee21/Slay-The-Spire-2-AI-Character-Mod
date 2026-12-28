'use strict';
// Only touch the offline training engine, in memory. Refuse if the original has drifted.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const base = process.env.REKNOT_BASE || path.resolve(__dirname,'../../releases/v0.4.0/GPT-mod');
const read = f => fs.readFileSync(path.join(base, f), 'utf8').replace(/^\uFEFF/,'').replace(/\r/g,'');
const original = read('design/training/engine.js');
const cards = JSON.parse(read('design/data/cards.json'));
const hash = v => crypto.createHash('sha256').update(v).digest('hex');
const ids=['B01','B02','B03','B04','C01','C03','C16','U17','R26','R20','T01'];
const demoCards=cards.filter(r=>ids.includes(r.id));
function adapt() {
 let engine=original;
 function edit(a,b,expected=1){
   if(engine.split(a).length!==expected+1)throw Error('引擎不匹配 '+a);
   engine=engine.replaceAll(a,b);
 }
 edit('version: 1, status:',"trial: opts.trial || 'old', dragonCount: 0, version: 1, status:");
 edit("s.cards[uid].dragonStart = s.opened;","s.cards[uid].dragonStart = s.dragonCount;");
 edit('const n = s.opened - s.cards[uid].dragonStart + 1;',`if (s.trial === 'tie' && s.flags.dragonUsed) continue;
      const n = s.dragonCount - s.cards[uid].dragonStart + 1;`);
 edit('frame.dragon = dragonForecast(s);',`frame.dragon = dragonForecast(s);
        if (power(s, 'R26') && (s.trial !== 'tie' || !s.flags.dragonUsed)) {
          ++s.dragonCount;
          s.flags.dragonUsed = true;
        }`);
 edit("s.response = frame.response;",`s.response = frame.response;
        s.flags[frame.response] = true;`);
 edit("s.response === '转意'", "s.flags['转意']",3);
 edit("s.response === '续写'", "s.flags['续写']");
 edit("case 'B03': strike(n(8, 11)); break;", "case 'B03': strike(s.trial === 'old' ? n(8,11) : n(6,9)); break;");
 edit("case 'B04': guard(n(7, 10)); break;", "case 'B04': guard(s.trial === 'old' ? n(7,10) : n(5,8)); break;");
 edit('    respond(s, frame);',`    respond(s, frame);
    if (s.trial !== 'old' && active(s) && frame.mode === 'manual' && hasKnot(s) &&
        ['B03','B04'].includes(frame.id) &&
        (s.trial === 'free' || once(s,'tie'+frame.id))) {
      s.knot = info(s,frame.uid).end;
      note(s, '接结 · 立即系上'+s.knot+'结。');
      event(s,'tie',{knot:s.knot});
    }`);
 return engine;
}
module.exports={adapt,base,original,hash,cards,demoCards,ids};
if(require.main===module) {
 const source = f=>fs.readFileSync(path.join(__dirname,f),'utf8').trim();
 const packed = ids.map(id=>'.art-'+id+'{background-image:url(data:image/png;base64,'+
   fs.readFileSync(path.join(base,'art/cards/'+id+'.png')).toString('base64')+')}').join('\n');
 const html=source('page.html').replace('/*ILLUSTRATIONS*/',()=>packed)
 .replace('/*ENGINE*/',()=>adapt())
 .replace('/*MODEL*/',()=>source('trial.js'))
 .replace('/*DATA*/',()=>JSON.stringify(demoCards))
 .replace('/*CLIENT*/',()=>source('client.js'));
 fs.writeFileSync(path.join(__dirname,'留白·接结试牌.html'),html);
 console.log('BUILT',Buffer.byteLength(html),'engine(normalized)',hash(original));
}
