'use strict';
const {root,read,cards,adapt,hash}=require('./core.cjs'),fs=require('fs'),path=require('path'),cp=require('child_process');
let art='';
for(const id of [...cards.map(c=>c.id),'L01','Wither1','Wither2','Wither3']){
 const file=root+'/art/'+(id==='L01'?'items':id.startsWith('Wither')?'ailments':'cards')+'/'+id+'.png';
 const src=fs.readFileSync(file),key=hash(src).slice(0,16);
 const cache=path.join(require('os').tmpdir(),'liubai-weave-'+key+'.webp');
 if(!fs.existsSync(cache)){
   const web=cp.execFileSync(process.env.FFMPEG||'ffmpeg',['-v','error','-nostdin','-i',file,'-vf','scale=420:-1:flags=lanczos','-c:v','libwebp','-quality','88','-f','webp','-'],{windowsHide:true});
   if(web.length<512)throw Error(id);
   fs.writeFileSync(cache,web);
 }
 art+='.art-'+id+'{background-image:url(data:image/webp;base64,'+fs.readFileSync(cache).toString('base64')+')}\n';
}
if(process.argv.includes('--prime'))process.exit();
const content=read(__dirname+'/page.html').replace('/*ILLUSTRATIONS*/',()=>art).replace('/*ENGINE*/',()=>adapt()).replace('/*MODEL*/',()=>read(__dirname+'/model.js')).replace('/*DATA*/',()=>JSON.stringify(cards)).replace('/*CLIENT*/',()=>read(__dirname+'/client.js'));
fs.writeFileSync(__dirname+'/留白·白龙记忆.html',content);
console.log('PACKED',Buffer.byteLength(content),hash(content));