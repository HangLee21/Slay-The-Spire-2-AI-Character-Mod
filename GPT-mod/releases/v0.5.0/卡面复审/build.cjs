'use strict';
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const root=path.dirname(__dirname),kit=path.resolve(root,'../../../CardReview/build.cjs');
const [ff,cache]=process.argv.slice(2); if(!ff||!cache) throw Error('Pass ffmpeg executable and a WebP preview cache');
const file=p=>path.join(root,p),text=p=>fs.readFileSync(file(p),'utf8'),read=p=>JSON.parse(text(p));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(file(p))).digest('hex');
const json=(p,x)=>fs.writeFileSync(file(p),JSON.stringify(x,null,2)+'\n');
const mf=read('GPT-mod/留白-卡面审阅卡表.json'),notes=read('卡面复审/反馈.json');
function manifest(p){
 const bytes=fs.readFileSync(file(p));
 const start=Buffer.from('<script id="manifest" type="application/json">');
 const i=bytes.indexOf(start)+start.length;
 return JSON.parse(bytes.subarray(i,bytes.indexOf('</script>',i)).toString('utf8'));
}
const original=manifest('卡面审阅/留白-卡面审阅.html');
assert.equal(mf.cards.length,132);assert.equal(Object.keys(notes).length,20);
const votes=original.cards.map((c,i)=>{
 assert.equal(c.id,mf.cards[i].id);
 assert.equal(sha('GPT-mod/'+c.file),c.hash);
 const keep=!notes[c.id];
 return {no:c.no,id:c.id,name:c.name,art:c.file,artHash:c.hash,old:null,oldHash:null,version:c.version,status:keep?'已保留':'待修改',keep,previous:false,selectedArt:keep?c.file:null,feedback:'',note:notes[c.id]||''};
});
assert.equal(votes.filter(v=>v.keep).length,112);
const archive='卡面复审/初审记录-按反馈整理.json';
json(archive,{schema:'card-review/v1',projectId:mf.id,roundId:mf.roundId,title:mf.title,round:mf.round,exportedAt:new Date().toISOString(),source:'依据用户提供的初审清单整理。未审栏 112 张获明确认可。',counts:{all:132,round:132,revision:0,fresh:132,todo:0,edit:20,keep:112},cards:votes});
const cameo=['M03','M04','M05'];
function page(side){
 const focus=side?cameo:Object.keys(notes);
 const cards=mf.cards.filter(c=>!side||focus.includes(c.id)).map(c=>{
   const first='GPT-mod/'+c.file;
   if(!focus.includes(c.id))return {...c,file:first,retained:true};
   const now='卡面复审/改稿/'+c.id+'.png';
   assert.notEqual(sha(first),sha(now));
   return {...c,retained:false,file:now,old:first,feedback:side?'小黄人雨衣的换成晚音吧 客串一下':notes[c.id],primaryTitle:side?'晚音客串':c.id==='R05'?'银结双相':'本轮改稿',alternateTitle:'v0.5.0 原画'};
 });
 const model={...mf,view:'art',cards,focus,roundId:side?'v0.5.0-wanyin-1':'v0.5.0-art-2',
 round:side?'联机番外 · 晚音客串':'双结 · 20 张改稿复审',
 intro:side?'这三张原画已通过。这里单独比较晚音和黄雨衣，选择不会影响主审阅页。':'只列出你点名的 20 张。左边为新稿，右边为原画。另 112 张已保留，可点「全部」查看。'};
 const basename=side?'晚音客串-3张对照':'留白-20张改稿复审';
 const source=basename+'卡表.json',target='卡面复审/'+basename+'.html';
 json(source,model);
 for(const c of cards)for(const ref of [c.file,c.old].filter(Boolean)){
   const dst=path.join(cache,sha(ref)+'.webp');
   if(!fs.existsSync(dst))execFileSync(ff,['-v','error','-nostdin','-threads','1','-i',file(ref),'-c:v','libwebp','-quality','94','-compression_level','3','-n',dst],{windowsHide:true});
 }
 const args=[kit,file(source),file(target),'--force'];
 if(!side)args.push('--cache',cache,'--previous',file(archive));
 execFileSync(process.execPath,args,{stdio:'inherit'});
 const html=text(target);
 const styled=html.replace(/<svg class="defs"[^]*?<\/svg>/,()=>text('卡面审阅/留白-卡面审阅.html').match(/<svg class="defs"[^]*?<\/svg>/)[0]);
 fs.writeFileSync(file(target),styled);
 const built=manifest(target);
 assert.equal(built.cards.filter(c=>c.active).length,focus.length);
 assert.equal(built.cards.filter(c=>c.changed).length,focus.length);
 for(const c of built.cards){
   assert.equal(c.hash,sha(c.file));
   if(c.changed){assert.equal(c.oldHash,sha(c.old));assert(c.feedback)}
   else assert.equal(c.hash,original.cards.find(k=>k.id===c.id).hash);
 }
 console.log(basename+' image fingerprints and decisions OK');
}
page(false);page(true);