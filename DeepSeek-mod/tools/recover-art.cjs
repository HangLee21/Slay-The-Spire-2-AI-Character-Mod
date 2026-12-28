"use strict";
// 仅在内置图像工具已生成、复制任务因系统延迟中断时使用。本脚本只接受本部作品的编号和工作区路径。
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const crypto=require("node:crypto"),os=require("node:os");
const {root}=require("./card-data.cjs");
const dir=path.join(root,"output","recovery");
const incoming=path.join(os.homedir(),".codex","generated_images").toLowerCase()+path.sep;
const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
function recover(){
 if(!fs.existsSync(dir))return [];
 const recovered=[];
 for(const file of fs.readdirSync(dir).filter(f=>f.endsWith(".json"))){
  const list=JSON.parse(fs.readFileSync(path.join(dir,file),"utf8").replace(/^\uFEFF/,""));
  for(const {id,source,meta} of Array.isArray(list)?list:[list]){
    assert(/^(A02|M01|U29|U30|U31|R06|R13)$/.test(id),id);
    assert.equal(meta.id,id);
    assert(meta.prompt&&meta.scene&&meta.refs?.length,id);
    assert(path.resolve(source).toLowerCase().startsWith(incoming)&&source.endsWith(".png"),id);
    const buf=fs.readFileSync(source),sig=hash(buf);
    assert(buf.toString("ascii",1,4)==="PNG"&&buf.readUInt32BE(16)>1000&&buf.readUInt32BE(20)>940,id);
    const png=path.join(root,"art/cards",id+".png"),record=path.join(root,"art/prompts/cards",id+".json");
    if(fs.existsSync(png)&&hash(fs.readFileSync(png))!==sig){
      assert(["R06","R13"].includes(id),"请人工确认同号来源 "+id);
      const attic=path.join(root,"art/studies"),notes=path.join(root,"art/prompts/studies");
      fs.mkdirSync(attic,{recursive:true});fs.mkdirSync(notes,{recursive:true});
      const old=path.join(attic,id+"-v1.png"),oldJson=path.join(notes,id+"-v1.json");
      if(!fs.existsSync(old))fs.copyFileSync(png,old,fs.constants.COPYFILE_EXCL);
      assert.equal(hash(fs.readFileSync(old)),hash(fs.readFileSync(png)));
      if(!fs.existsSync(oldJson)){
        const v1=JSON.parse(fs.readFileSync(record,"utf8").replace(/^\uFEFF/,""));
        v1.file="art/studies/"+id+"-v1.png";
        fs.writeFileSync(oldJson,JSON.stringify(v1,null,2)+"\n",{flag:"wx"});
      }
    }
    if(!fs.existsSync(png)||hash(fs.readFileSync(png))!==sig)fs.copyFileSync(source,png);
    assert.equal(hash(fs.readFileSync(png)),sig);
    meta.file="art/cards/"+id+".png";
    if(fs.existsSync(record)){
       const prev=JSON.parse(fs.readFileSync(record,"utf8").replace(/^\uFEFF/,""));
       if(prev.prompt!==meta.prompt&&!["R06","R13"].includes(id))throw Error("提示词有异 "+id);
    }
    fs.writeFileSync(record,JSON.stringify(meta,null,2)+"\n");
    recovered.push(id);
  }
 }
 return recovered;
}
module.exports=recover;
if(require.main===module)console.log(recover());
