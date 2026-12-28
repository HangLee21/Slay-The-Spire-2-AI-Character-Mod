"use strict";
// 单文件图册的交付编码。只制作同尺寸 WebP 副本，保留原版 PNG 与透明度。
const path=require("node:path"),fs=require("node:fs"),{createHash}=require("node:crypto");
const {execFileSync}=require("node:child_process");
const {readCards,root}=require("./card-data.cjs");
const items=require("../design/items.json"),events=require("../design/events.json"),talks=require("../design/talk.json");
const cache=path.join(root,"output","webp");
const sha=x=>createHash("sha256").update(x).digest("hex");
const route=(xs,dir)=>xs.map(({id,name,title})=>({id,name:name||title,dir}));
const ancients=[...new Set(talks.map(t=>t.id))].map((key,i)=>({id:"N"+String(i+1).padStart(2,"0"),title:talks.find(t=>t.id===key).title,key}));
const arts=[...route(readCards(),"cards"),...route(items,"items"),...route([...events,...ancients],"story")];
function scan(){
 const list=[];
 for(const spec of arts){
   const {dir,id}=spec,rel="art/"+dir+"/"+id+".png",file=path.join(root,rel),desc="art/prompts/"+dir+"/"+id+".json";
   if(!fs.existsSync(file)||!fs.existsSync(path.join(root,desc)))continue;
   const meta=require(path.join(root,desc));
   if(meta.id!==id||!meta.prompt||!meta.scene||meta.file!==rel)throw Error("缺少绘制记录 "+desc);
   const buf=fs.readFileSync(file),hash=sha(buf);
   list.push({...spec,file,rel,desc,hash,width:buf.readUInt32BE(16),height:buf.readUInt32BE(20),scene:meta.scene,out:path.join(cache,id+"-"+hash.slice(0,18)+".webp")});
 }
 if(new Set(list.map(a=>a.hash)).size!==list.length)throw Error("原画重复");
 return list;
}
function catalog(checkAll=true){
 const data={},index={},list=scan();
 for(const a of list){
   const {id,out,rel,desc,hash,width,height,scene,name}=a;
   if(!fs.existsSync(out)){if(!checkAll)continue;throw Error(id+" 缺少发布副本，先运行 node tools/encode-art.cjs")}
   const packed=fs.readFileSync(out);
   if(packed.toString("ascii",8,12)!=="WEBP")throw Error(id+" 编码损坏");
   data[id]=packed.toString("base64");
   index[id]={name,scene,file:rel,prompt:desc,width,height,sha256:hash};
 }
 if(checkAll&&Object.keys(data).length!==arts.length)throw Error("缺图 "+arts.filter(a=>!data[a.id]).map(a=>a.id).join(" "));
 return {data,index};
}
function findPlaywright(){
 try{return require("playwright")}catch{}
 try{return require("playwright-core")}catch{}
 const driver=execFileSync("python",["-c","import pathlib,playwright;print(pathlib.Path(playwright.__file__).parent/'driver'/'package')"],{encoding:"utf8"}).trim();
 return require(driver);
}
async function timed(work,ms,id){
 let timer;
 try{
   return await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("等待网页编码超时 "+id)),ms)})]);
 }finally{clearTimeout(timer)}
}
async function pack(){
 fs.mkdirSync(cache,{recursive:true});
 const all=scan(),todo=all.filter(x=>!fs.existsSync(x.out));
 if(todo.length){
   const pw=findPlaywright();
   const config={headless:true,args:["--disable-gpu"]};
   const browser=await pw.chromium.launch({channel:"chrome",...config}).catch(()=>pw.chromium.launch(config));
   try{
     const page=await browser.newPage({offline:true});
     for(const a of todo){
       const image=fs.readFileSync(a.file).toString("base64");
       const encoded=await timed(page.evaluate(async ({image,w,h})=>{
         const src=new Image();
         src.src="data:image/png;base64,"+image;await src.decode();
         if(src.naturalWidth!==w||src.naturalHeight!==h)throw Error("原画尺寸不匹配");
         const c=new OffscreenCanvas(w,h),ctx=c.getContext("bitmaprenderer");
         ctx.transferFromImageBitmap(await createImageBitmap(src));
         const blob=await c.convertToBlob({type:"image/webp",quality:0.89});
         if(blob.type!=="image/webp")throw Error("浏览器不支持 WebP");
         const verify=await createImageBitmap(blob);
         if(verify.width!==w||verify.height!==h)throw Error("发布尺寸不匹配");
         verify.close();
         return new Promise((yes,no)=>{const reader=new FileReader();reader.onload=()=>yes(reader.result.split(",")[1]);reader.onerror=no;reader.readAsDataURL(blob)});
       },{image,w:a.width,h:a.height}),30000,a.id);
       const b=Buffer.from(encoded,"base64");
       fs.writeFileSync(a.out,b);
       console.log(a.id+"  "+a.width+" × "+a.height+"  "+Math.ceil(b.length/1024)+" KiB");
     }
   }finally{await browser.close()}
 }
 console.log("同尺寸图册副本 "+all.length+" / "+arts.length+"，新增 "+todo.length);
}
module.exports={arts,catalog,ancients,scan,pack,findPlaywright};
if(require.main===module)pack().catch(err=>{console.error(err);process.exitCode=1});
