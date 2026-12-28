async page=>{
 const errors=[],rows=[],opened=[];
 page.on("pageerror",e=>errors.push(e.message));
 const video=page.locator("video"),click=async s=>page.locator(s).first().click({timeout:4500});
 const frame=async (i)=>{
  await page.waitForFunction(i=>{const v=document.querySelector("video");return !v.seeking&&v.paused&&v.readyState>=2&&Math.floor(v.currentTime*60+.00001)===i},i,{timeout:3800});
  const st=await video.evaluate(v=>[v.videoWidth,v.videoHeight,v.duration,Math.floor(v.currentTime*60),v.paused,v.muted,v.loop]);
  if(st.join(",")!==[784,684,4,i,true,true,true].join(","))throw Error("Video format or position "+JSON.stringify(st))
 };
 const size=async(width,height)=>{
    await page.setViewportSize({width,height});
    const box=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,[...document.querySelectorAll('button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.innerText)]);
    if(box[0]>width||box[2].length)throw Error('Overflow at '+width+': '+JSON.stringify(box));
    rows.push([width,box[1]]);
 };
 const shot=async(name)=>{
  await page.mouse.move(0,0);await page.evaluate(()=>document.activeElement.blur());await page.screenshot({path:name+'.png',fullPage:true});
 };
 const select=async i=>{
   const b=page.locator('[data-id="'+i+'"]');
   await b.click({timeout:3500});
   if(await b.getAttribute("aria-pressed")!=="true")throw Error(i+" not selected");
   await click('[data-frame="79"]');
   await frame(79);
   const label=await page.locator('h2').innerText();
   const figures=await page.evaluate(()=>[document.querySelector('video').ariaLabel,Array.from(document.images).filter(i=>!i.complete||!i.naturalWidth).length,document.querySelector('#more').children.length]);
   if(!figures[0].includes(label)||figures[1]||figures[2]<(i<19?1:2))throw Error("Card "+label+JSON.stringify(figures));
   await click("summary");
   if(!(await page.locator("#more").isVisible()))throw Error("details");
   await click("summary");
   const jumps=await page.locator(".quick button").evaluateAll(bs=>bs.map(b=>+b.dataset.frame));
   if(jumps.join("/")!==([0,19,20].includes(i)?"79/106/174":"29/79/222"))throw Error(label+" "+jumps);
   for(const n of jumps.filter(n=>n!==79)){await click('[data-frame="'+n+'"]');await frame(n)}
   opened.push(label);
 };
 const remote=[]; const origin=page.url().split("/").slice(0,3).join("/");
 if(!origin.startsWith("http://127.0.0.1:"))throw Error("loopback only");
 const forbid=route=>{let u=route.request().url();if(u.startsWith(origin+"/")||u.startsWith("data:"))return route.continue();remote.push(u.slice(0,100));return route.abort()};
 await page.route("**/*",forbid);
 try{
  await size(1440,900);
  await click('[data-frame="79"]');await frame(79);
  await shot("album");
  await size(390,844);await shot("albumMobile");
  for(const [w,h] of [[320,568],[375,812],[378,650],[768,1024],[977,740],[1190,800],[1350,790]])await size(w,h);
  if(await page.locator('.pick').count()!==19)throw Error("19 cards");
  for(let i=0;i<19;i++)await select(i);
  await click(".tabs button:last-child");
  await frame(79);
  if(await page.locator('.pick').count()!==9)throw Error("9 mixes");
  await shot("mix");
  for(let i=19;i<28;i++)await select(i);
  await click(".tabs button:first-child");await frame(79);
  await click('[data-id="0"]');await frame(79);
  for(const rate of [".25",".5","1"]){
   await page.locator("select").selectOption(rate);
   await click('[data-frame="79"]');await frame(79);
   await click('#toggle');
   await page.waitForFunction(rate=>{const v=document.querySelector('video');return !v.paused&&v.playbackRate===+rate&&v.currentTime*60>89},rate,{timeout:4300});
   await click("video");await frame(Number(await page.locator('input').inputValue()));
  }
  await page.locator('input').focus();await page.keyboard.press("End");await frame(239);
  await page.keyboard.press("ArrowLeft");await frame(238);
  await page.keyboard.press("Home");await frame(0);
  await page.keyboard.press("ArrowRight");await frame(1);
  await click('[data-frame="174"]');await frame(174);await shot("blue");
  await page.locator('input').focus();await page.keyboard.press("End");await frame(239);
  await click('#toggle');
  await page.waitForFunction(()=>{const v=document.querySelector('video');return !v.paused&&v.currentTime<1.4},null,{timeout:2300});
  await click('[data-frame="79"]');await frame(79);
  if(errors.length)throw Error(JSON.stringify(errors));
  return {rows,loopbackOnly:true,opened,seek:true,rates:true,loop:true,errors};
 }finally{await page.unroute("**/*",forbid);if(remote.length)throw Error(JSON.stringify(remote))}
}
