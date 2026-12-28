"use strict";
// 用实际离线网页检查所有卡图，快照只用于对照和目录预览，原图不做任何改动。
const fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url");
const {root}=require("./card-data.cjs");
const {findPlaywright}=require("./encode-art.cjs");
const preview=process.argv.includes("--preview"), dest=path.join(root,"output","画稿核对");
const url=pathToFileURL(path.join(root,preview?"output/画册试读.html":"深深-卡牌设计册.html")).href;
async function run(){
 const chrome=await findPlaywright().chromium.launch({channel:"chrome",headless:true});
 try{
  const page=await chrome.newPage({offline:true,viewport:{width:1600,height:1400}});
  page.setDefaultNavigationTimeout(60000);
  fs.mkdirSync(dest,{recursive:true});
  const errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  await page.goto(url+"#gallery");
  await page.waitForSelector("#wall.cards .piece");
  await page.addStyleTag({content:'@media screen{html{scroll-padding-top:0} .top,footer,.arttools,.gallerysub,#artModes{display:none!important}.wrap{width:auto;margin:0 20px}.wall{gap:15px 12px;padding:8px}.wall.cards{grid-template-columns:repeat(4,minmax(0,1fr))}.wall.items{grid-template-columns:repeat(5,minmax(0,1fr))}.wall.story{grid-template-columns:repeat(3,minmax(0,1fr))}.wall .piece{text-align:left}.caption{display:flex;align-items:baseline;gap:10px;padding:5px 1px}.caption p,.caption .coin,.caption h3 span{display:none}.caption h3,.caption small{font:500 16px/1.35 "Microsoft Yahei UI",sans-serif;margin:0}.print{border-radius:4px}.print img{object-fit:contain}#gallery{padding-bottom:12px}.pageHeading{padding:26px 9px 6px;margin:0}.pageHeading h1{font-size:38px}.eyebrow{display:none}.wall .piece[hidden]{display:none!important}}'});
  const plate=async group=>{
    await page.evaluate(group=>location.hash="gallery/"+group,group);
    const wall=page.locator("#wall."+group);
    await wall.waitFor();
    const ids=await wall.locator("img").evaluateAll(async list=>{
       await Promise.all(list.map(el=>{el.loading="eager";return el.decode()}));
       return list.map(el=>el.closest("[data-photo]").dataset.photo);
    });
    for(let i=0;i<ids.length;i+=12){
      await wall.locator(".piece").evaluateAll((list,i)=>list.forEach((el,j)=>{el.hidden=j<i||j>=i+12}),i);
      const tag=group+"-"+(1+i/12);
      await wall.screenshot({path:path.join(dest,tag+".png")});
      console.log(tag,ids.slice(i,i+12).join(" "));
    }
    await wall.locator(".piece").evaluateAll(list=>list.forEach(el=>{el.hidden=false}));
    if(!preview){
      const title=({cards:"深深　/　九十三张牌",items:"潮线饭铺　/　十件遗物，三瓶药水",story:"从饭铺到渡口　/　深深的旅途"})[group];
      await page.locator("#gallery h1").evaluate((el,s)=>el.textContent=s,title);
      if(group==="cards")await page.addStyleTag({content:'.wall.cards{grid-template-columns:repeat(6,minmax(0,1fr))}.wall.cards .caption small{font-size:12px;letter-spacing:0}.wall.cards .caption h3{font-size:15px}'});
      await page.setViewportSize({width:group==="cards"?1980:1600,height:1400});
      const out=({cards:"卡面一览",items:"物品一览",story:"旅途一览"})[group];
      const fullHeight=Math.ceil((await page.locator("#gallery").boundingBox()).height)+300;
      await page.setViewportSize({width:group==="cards"?1980:1600,height:fullHeight});
      await page.locator("#gallery").screenshot({path:path.join(root,"output","深深-"+out+".png")});
      await page.setViewportSize({width:1600,height:1400});
    }
  };
  for(const group of ["cards","items","story"])await plate(group);
  if(errors.length)throw Error(errors.join("\n"));
 }finally{await chrome.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
