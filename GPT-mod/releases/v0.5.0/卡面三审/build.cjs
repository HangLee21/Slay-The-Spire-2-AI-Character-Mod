'use strict';
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const root=path.dirname(__dirname),kit=path.resolve(root,'../../../CardReview/build.cjs');
const [ff,cache]=process.argv.slice(2); if(!ff||!cache) throw Error('Pass ffmpeg executable and a WebP preview cache');
const file=p=>path.join(root,p),text=p=>fs.readFileSync(file(p),'utf8'),read=p=>JSON.parse(text(p));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(file(p))).digest('hex');
const json=(p,x)=>fs.writeFileSync(file(p),JSON.stringify(x,null,2)+'\n');
function manifest(p){
 const bytes=fs.readFileSync(file(p));
 const start=Buffer.from('<script id="manifest" type="application/json">');
 const i=bytes.indexOf(start)+start.length;
 return JSON.parse(bytes.subarray(i,bytes.indexOf('</script>',i)).toString('utf8'));
}
const mf=read('留白-20张改稿复审卡表.json'), notes=read('卡面三审/反馈.json');
const oldPage='卡面复审/留白-20张改稿复审.html', prior=manifest(oldPage);
const chosen=new Set(['C01','C02','C10','U21','R10','R11','R13']);
const rollback=new Set(['U02','U13']);
const focus=Object.keys(notes);
assert.equal(focus.length,11);
assert.equal(mf.cards.length,132);
assert.equal(prior.cards.length,132);
const votes=prior.cards.map((c,i)=>{
 assert.equal(c.id,mf.cards[i].id);
 assert.equal(sha(c.file),c.hash);
 if(c.old)assert.equal(sha(c.old),c.oldHash);
 const previous=rollback.has(c.id),keep=!notes[c.id];
 assert.equal(!!c.changed,previous||chosen.has(c.id)||!keep);
 return {no:c.no,id:c.id,name:c.name,art:c.file,artHash:c.hash,old:c.old||null,oldHash:c.oldHash||null,version:c.version,status:keep?'已保留':'待修改',keep,previous,selectedArt:keep?(previous?c.old:c.file):null,feedback:c.feedback||'',note:notes[c.id]||''};
});
assert.equal(votes.filter(c=>c.keep).length,121);
assert.equal(votes.filter(c=>c.previous).length,2);
assert.equal(votes.filter(c=>c.keep&&c.old&&!c.previous).length,7);
const archive='卡面三审/复审记录-按反馈整理.json';
json(archive,{schema:'card-review/v1',projectId:mf.id,roundId:mf.roundId,title:mf.title,round:mf.round,exportedAt:new Date().toISOString(),source:'用户复审反馈，112 张沿用、7 张选新稿、2 张选回原画。',counts:{all:132,round:20,revision:20,fresh:0,todo:0,edit:11,keep:121},cards:votes});
const cards=mf.cards.map(({old,retained,primaryTitle,alternateTitle,feedback,...rest},i)=>{
 const v=votes[i];
 if(v.keep)return {...rest,file:v.selectedArt};
 const next='卡面三审/改稿/'+v.id+'.png';
 assert.notEqual(sha(next),v.artHash);
 return {...rest,file:next,old:v.art,feedback:v.note,primaryTitle:'本轮新稿',alternateTitle:'上轮改稿'};
});
const model={...mf,view:'art',cards,focus,roundId:'v0.5.0-art-3',round:'双结 · 11 张改稿三审',
 intro:'左边是新稿，右边是上轮改稿。已保留 121 张，其中《绕梁》《回雪》已选回 v0.5.0 原画。'};
const source='留白-11张改稿三审卡表.json',target='卡面三审/留白-11张改稿三审.html';
json(source,model);
 for(const c of cards)for(const ref of [c.file,c.old].filter(Boolean)){
   const dst=path.join(cache,sha(ref)+'.webp');
   if(!fs.existsSync(dst))execFileSync(ff,['-v','error','-nostdin','-threads','1','-i',file(ref),'-c:v','libwebp','-quality','94','-compression_level','3','-n',dst],{windowsHide:true});
 }

execFileSync(process.execPath,[kit,file(source),file(target),'--force','--cache',cache,'--previous',file(archive)],{stdio:'inherit'});
const svg=text(oldPage).match(/<svg class="defs"[^]*?<\/svg>/)[0];
fs.writeFileSync(file(target),text(target).replace(/<svg class="defs"[^]*?<\/svg>/,()=>svg));
const built=manifest(target);
assert.equal(built.cards.length,132);
assert.equal(built.cards.filter(c=>c.active).length,11);
assert.equal(built.cards.filter(c=>c.changed).length,11);
for(const [i,c] of built.cards.entries()){
 const v=votes[i];
 assert.equal(c.id,v.id);assert.equal(c.hash,sha(c.file));
 assert.equal(c.active,!v.keep);
 if(c.changed){assert.equal(c.oldHash,v.artHash);assert.equal(c.feedback,v.note)}
 else assert.equal(c.hash,v.previous?v.oldHash:v.artHash);
}
console.log('Verified 132, preserved 112 + 7 new + 2 originals. 11 pairs with feedback.');
