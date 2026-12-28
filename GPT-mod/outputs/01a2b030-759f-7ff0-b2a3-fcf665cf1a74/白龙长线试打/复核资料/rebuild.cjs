'use strict';
const fs=require('node:fs'),p=require('node:path'),{spawn}=require('node:child_process');
const root=p.resolve(process.argv[2]||p.join(__dirname,'../../银结双相'));
const dest=p.resolve(process.argv[3]||p.join(__dirname,'重建'));
if(!fs.existsSync(p.join(root,'src/rules.js')))throw Error('缺少银结双相的原始规则。请在参数中指定原始资料夹。');
function job(file,...args){
 return new Promise((ok,fail)=>{
   const c=spawn(process.execPath,[p.join(__dirname,file+'.cjs'),root,...args],{cwd:__dirname,stdio:'inherit',windowsHide:true});
   c.on('error',fail);
   c.on('exit',code=>code===0?ok():fail(new Error(file+' 退出状态 '+code)));
 });
}
async function main(){
 await Promise.all([job('opening','four'),job('control','256')]);
 await Promise.all([job('opening','paid'),job('natural','256')]);
 await Promise.all([job('opening','results'),job('strategy','256')]);
 await job('ship',dest);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
