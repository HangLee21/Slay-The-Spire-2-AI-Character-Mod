"use strict";
// 同尺寸发布副本的可选本地编码路径。仅对原始 PNG 更换容器，保留全部像素范围。
const path=require("node:path"),fs=require("node:fs");
const {pathToFileURL}=require("node:url");
const {root}=require("./card-data.cjs");
const {scan}=require("./encode-art.cjs");
async function encode(PNG){
 const lib=path.join(root,"output/vendor/node_modules/@jsquash/webp");
 const api=await import(pathToFileURL(path.join(lib,"codec/enc/webp_enc.js")).href);
 const meta=await import(pathToFileURL(path.join(lib,"meta.js")).href);
 const wasmBinary=fs.readFileSync(path.join(lib,"codec/enc/webp_enc.wasm"));
 const codec=await api.default({wasmBinary,noInitialRun:true});
 const output=[];
 for(const a of scan()){
   if(fs.existsSync(a.out))continue;
   const src=PNG.sync.read(fs.readFileSync(a.file));
   if(src.width!==a.width||src.height!==a.height)throw Error(a.id);
   const encoded=codec.encode(new Uint8Array(src.data),a.width,a.height,{...meta.defaultOptions,quality:89});
   const buf=Buffer.from(encoded);
   if(buf.toString("ascii",8,12)!=="WEBP"||buf.length<10000)throw Error("编码失败 "+a.id);
   fs.mkdirSync(path.dirname(a.out),{recursive:true});
   fs.writeFileSync(a.out,buf);
   output.push(a.id);
 }
 return output;
}
module.exports=encode;
if(require.main===module){
 let driver;
 try{driver=path.dirname(require.resolve("playwright-core"))}
 catch{driver=require("node:child_process").execFileSync("python",["-c","import pathlib,playwright;print(pathlib.Path(playwright.__file__).parent/'driver'/'package')"],{encoding:"utf8"}).trim()}
 encode(require(path.join(driver,"lib/utilsBundle.js")).PNG).then(xs=>console.log("本地编码完成",xs)).catch(e=>{console.error(e);process.exitCode=1});
}
