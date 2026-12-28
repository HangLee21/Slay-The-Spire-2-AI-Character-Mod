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
const mf=read('留白-11张改稿三审卡表.json'), notes=read('卡面四审/反馈.json');
const oldPage='卡面三审/留白-11张改稿三审.html', prior=manifest(oldPage);
const chosen=new Set(['B03','C15','U06','R05','R24']);
const rollback=new Set(['R07','M02']);
const focus=Object.keys(notes);
assert.equal(focus.length,4);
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
assert.equal(votes.filter(c=>c.keep).length,128);
assert.equal(votes.filter(c=>c.previous).length,2);
assert.equal(votes.filter(c=>c.keep&&c.old&&!c.previous).length,5);
const archive='卡面四审/三审记录-按反馈整理.json';
json(archive,{schema:'card-review/v1',projectId:mf.id,roundId:mf.roundId,title:mf.title,round:mf.round,exportedAt:new Date().toISOString(),source:'用户三审反馈，121 张沿用、5 张选新稿、2 张选回二审稿。',counts:{all:132,round:11,revision:11,fresh:0,todo:0,edit:4,keep:128},cards:votes});
const cards=mf.cards.map(({old,retained,primaryTitle,alternateTitle,feedback,...rest},i)=>{
 const v=votes[i];
 if(v.keep)return {...rest,file:v.selectedArt};
 const next='卡面四审/改稿/'+v.id+'.png';
 assert.notEqual(sha(next),v.artHash);
 return {...rest,file:next,old:v.art,feedback:v.note,primaryTitle:'本轮新稿',alternateTitle:'上轮改稿'};
});
const model={...mf,view:'art',cards,focus,roundId:'v0.5.0-art-4',round:'双结 · 4 张改稿四审',
 intro:'左边是新稿，右边是三审稿。已保留 128 张，其中《雪盲》《抛绳》已选回二审稿。'};
const source='留白-4张改稿四审卡表.json',target='卡面四审/留白-4张改稿四审.html';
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
assert.equal(built.cards.filter(c=>c.active).length,4);
assert.equal(built.cards.filter(c=>c.changed).length,4);
for(const [i,c] of built.cards.entries()){
 const v=votes[i];
 assert.equal(c.id,v.id);assert.equal(c.hash,sha(c.file));
 assert.equal(c.active,!v.keep);
 if(c.changed){assert.equal(c.oldHash,v.artHash);assert.equal(c.feedback,v.note)}
 else assert.equal(c.hash,v.previous?v.oldHash:v.artHash);
}
for(const id of rollback) assert.equal(built.cards.find(c=>c.id===id).hash,sha('卡面复审/改稿/'+id+'.png'));
for(const id of chosen) assert.equal(built.cards.find(c=>c.id===id).hash,sha('卡面三审/改稿/'+id+'.png'));
console.log('Verified 132, preserved 121 + 5 new + 2 second round. 4 pairs with feedback.');

