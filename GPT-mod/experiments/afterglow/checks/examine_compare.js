async page=>{
 const rows=[],errors=[],rates=[];
 page.on("pageerror",e=>errors.push(e.message));
 const click=async b=>page.getByRole("button",{name:b}).click({timeout:4500});
 const state=async()=>page.evaluate(()=>[...document.querySelectorAll("video")].filter(v=>v.getClientRects().length).map(v=>[Math.floor(v.currentTime*60+1e-5),v.paused,v.videoWidth,v.videoHeight,v.duration,v.playbackRate]));
 const frame=async (i,n=2)=>{
  await page.waitForFunction(()=>[...document.querySelectorAll("video")].filter(v=>v.getClientRects().length).every(v=>!v.seeking&&v.readyState>=2),null,{timeout:4000});
  const current=await state();
  if(current.length!==n||!current.every(([pos,p,w,h,s])=>pos===i&&p&&w===1280&&h===720&&s===25))throw new Error('Expect frame '+i+' got '+JSON.stringify(current));
 };
 const size=async(width,height)=>{
    await page.setViewportSize({width,height});
    const box=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);
    if(box[0]>width)throw Error('Overflow at '+width);
    rows.push([width,box[1]]);
 };
 const shot=async(name)=>{await page.mouse.move(0,0);await page.evaluate(()=>document.activeElement.blur());await page.screenshot({path:name+'.png',fullPage:true});}
 const remote=[]; const origin=page.url().split("/").slice(0,3).join("/");
 if(!origin.startsWith("http://127.0.0.1:"))throw Error("loopback only");
 const forbid=route=>{let u=route.request().url();if(u.startsWith(origin+"/")||u.startsWith("data:"))return route.continue();remote.push(u.slice(0,100));return route.abort()};
 await page.route("**/*",forbid);
 try{
   await size(1350,790);await frame(56,1);await click("同屏对照");await click("白虹三击");await frame(56);
   await shot("pair");
   await size(390,844);await shot("phone");
   for(const [w,h] of [[320,568],[375,812],[768,1024],[1000,740],[1440,900]])await size(w,h);
   const stops=[["白虹三击",56],["白虹七击",218],["白龙形态",480],["解结",541],["长夜将尽",847],["龙骨长城",989],["未完之书",1112],["一字千钧",1241],["五景合开",1430]];
   for(const [label,i] of stops){await click(label);await frame(i)}
   await click("上一帧");await frame(1429);
   await click("下一帧");await frame(1430);
   await click("月落");await frame(1430,1);
   await click("照影");await frame(1430,1);
   await click("同屏对照");await frame(1430);
   await click("白虹三击");await frame(56);
   for(const rate of ['.25','.5','1']){
     await page.getByRole("combobox").selectOption(rate);
     await click("播放");
     await page.waitForFunction(()=>document.querySelector("#now video").currentTime>1.13,null,{timeout:3500});
     const a=await state();
     if(a.some(row=>row[1]||row[5]!==Number(rate))||Math.abs(a[1][0]-a[0][0])>3)throw Error("Rate or sync "+JSON.stringify(a));
     rates.push([rate,a[0][0],a[1][0]]);
     await click("暂停");const cur=Number(await page.getByRole("slider").inputValue());await frame(cur);
     await click("白虹三击");await frame(56);
   }
   const loops=[];
   for(const [name,from,to] of [["解结",516,684],["五景合开",1296,1500]]){
    await click(name);await click("循环本幕");
    await page.waitForFunction(end=>{const v=document.querySelector("#now video");return !v.paused&&!v.seeking&&v.currentTime*60>end-30},to,{timeout:5300});
    await page.waitForFunction(start=>{const v=document.querySelector("#now video");return !v.paused&&!v.seeking&&v.currentTime*60>=start&&v.currentTime*60<start+53},from,{timeout:4100});
    const looped=await state();
    if(looped.some(r=>r[0]<from||r[0]>from+80)||Math.abs(looped[0][0]-looped[1][0])>3)throw Error("drift after loop "+JSON.stringify(looped));
    loops.push([name,looped[0][0],looped[1][0]]);
    await click("暂停");await click("循环本幕");
   }
   await page.getByRole("slider").focus();await page.keyboard.press("End");await frame(1499);
   await page.keyboard.press("ArrowLeft");await frame(1498);
   await page.keyboard.press("Home");await frame(0);
   await page.keyboard.press("ArrowRight");await frame(1);
   await click("照影"); await size(1280,800);
   await click("白虹三击");await frame(56,1);
   await shot("solo");
   if(errors.length)throw Error(JSON.stringify(errors));
   return {rows,loopbackOnly:true,chapters:stops.length,sync:true,rates,loops,errors}
 }finally{await page.unroute("**/*",forbid);if(remote.length)throw Error(JSON.stringify(remote))}
}
