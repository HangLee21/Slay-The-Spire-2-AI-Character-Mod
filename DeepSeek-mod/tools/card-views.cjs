"use strict";
// 记录画廊中已排好版的单张牌面。屏幕快照只取网页组件，不对绘画原件做改动。
const fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url");
const {root}=require("./card-data.cjs");
const {findPlaywright}=require("./encode-art.cjs");
const preview=process.argv.includes("--preview");
const file=path.join(root,preview?"output/画册试读.html":"深深-卡牌设计册.html");
const folder=path.join(root,"output",preview?"牌面试读":"牌面");
const cards=require("../design/cards.json");
async function run(){
 const chrome=await findPlaywright().chromium.launch({channel:"chrome",headless:true});
 try{
  const page=await chrome.newPage({offline:true,viewport:{width:1350,height:940},deviceScaleFactor:3});
  page.setDefaultNavigationTimeout(60000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(pathToFileURL(file).href+"#gallery/faces");
  await page.waitForSelector("#wall.faces .facemat");
  await page.addStyleTag({content:'html{scroll-padding:0;scroll-behavior:auto} .top,footer,.pageHeading,.arttools,.gallerysub,#artModes,.faceoptions{display:none!important}.wrap{margin:0 12px;padding:0} #wall.faces{display:grid;grid-template-columns:repeat(4,312px);gap:12px;padding:10px 0}.facemat,.facemat:hover:not(:disabled){width:312px;min-height:484px;display:flex;flex:none;box-shadow:inset 0 0 0 1.1cqi #12263a,inset 0 0 0 1.45cqi #ceac72}.faceframe,.facemat{pointer-events:none}'});
  const total=await page.locator(".facemat").count();
  if(!preview&&total!==93)throw Error("牌数 "+total);
  const view=async up=>{
    await page.locator("#printPlus").evaluate((el,up)=>{if(el.checked!==up)el.click()},up);
    const entries=await page.locator(".facemat").evaluateAll(async list=>{
      const imgs=list.map(el=>el.querySelector("img"));
      for(const img of imgs)img.loading="eager";
      await Promise.all(imgs.map(img=>img.decode()));
      await document.fonts.ready;
      return list.map(el=>({id:el.dataset.photo,
        title:el.querySelector("strong").textContent,body:el.querySelector(".facerules>span").textContent,
        half:el.querySelector(".smallbowl")?.textContent||"",
        cost:el.querySelector("b").textContent,w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height}));
    });
    return entries;
  };
  const a=await view(false),b=await view(true),maxHeight=Math.ceil(Math.max(...a.concat(b).map(el=>el.h)));
  console.log("两版最大高度",maxHeight,"CSS px");
  if(maxHeight>550)throw Error("个别牌文过长");
  await page.addStyleTag({content:".facemat,.facemat:hover:not(:disabled){height:"+maxHeight+"px}"});
  for(const up of [false,true]){
    const dest=path.join(folder,up?"升级":"普通");
    fs.mkdirSync(dest,{recursive:true});
    const shown=await view(up);
    for(const el of shown){
      const c=cards.find(c=>c.id===el.id);
      if(el.w!==312||el.h!==maxHeight||el.title!==c.name+(up?"＋":"")||el.body!==(up?c.plus:c.text)||el.cost!==String(up?c.costPlus:c.cost)||el.half!==(c.halfText?"半份 "+(up?c.halfPlusText:c.halfText):""))throw Error(JSON.stringify(el));
      if(preview&&!["B01","B04","R13","R26","U12","M02"].includes(el.id))continue;
      const card=page.locator('.facemat[data-photo="'+c.id+'"]');
      if(!await card.evaluate(el=>el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1))throw Error(c.id+" 文字超框");
      const capture=await card.screenshot({path:path.join(dest,c.id+(up?"+":"")+"-"+c.name+".png"),animations:"disabled",scale:"device"});
      if(capture.readUInt32BE(16)!==936||capture.readUInt32BE(20)!==maxHeight*3)throw Error("截幅错误 "+c.id);
    }
    console.log(up?"升级":"普通",shown.length,"种牌面布局与费用核准",936,maxHeight*3);
  }
  if(errors.length)throw Error(errors.join("\n"));
 }finally{await chrome.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
