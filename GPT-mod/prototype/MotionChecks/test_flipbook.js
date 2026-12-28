async page => {
  const q=s=>page.locator(s), ensure=(v,msg)=>{if(!v)throw Error(msg)}, state=async()=>await q('#state').innerText();
  await page.setViewportSize({width:1366,height:768});
  await q('main[aria-busy=false]').waitFor({timeout:12000});
  // Check the browser's visible canvas. Screenshots and private data never leave the page.
  const signatures=new Set();
  const shot=async name=>{
    const signature=await q('#view').evaluate(canvas=>{
      const c=document.createElement('canvas');c.width=96;c.height=48;
      c.getContext('2d').drawImage(canvas,0,0,c.width,c.height);
      const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let sum=0,min=255,max=0;
      for(let i=0;i<rgba.length;i+=4){
        sum=(Math.imul(sum,33)^rgba[i]^rgba[i+1]<<8^rgba[i+2]<<16)>>>0;
        min=Math.min(min,rgba[i]);max=Math.max(max,rgba[i])
      }
      return [sum,max-min]
    });
    ensure(signature[1]>65,'low or missing contrast '+name);
    ensure(!signatures.has(signature[0]),'repeated canvas '+name);
    signatures.add(signature[0])
  };
  const box=async () => await page.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth,document.documentElement.scrollHeight]);
  let metrics=[await box()];
  await shot('revised');
  const getMs=async()=>Number(await q('#scrub').inputValue());
  ensure(await getMs()===188,'initial');
  await q('#lens').check();await shot('lens');
  const rect=await q('#view').boundingBox();
  await page.mouse.move(rect.x+rect.width*.51,rect.y+rect.height*.43);
  await q('#lens').uncheck();
  await q('#back').selectOption('paper');await q('#ghost').check();await q('#ground').check();
  await q('#marks button').nth(1).click();ensure(await getMs()===460,'tail hit');
  await shot('ghost');
  await q('#back').selectOption('shape');await shot('shadow');
  await q('#ground').uncheck();await q('#ghost').uncheck();await q('#back').selectOption('court');
  let total=0;
  const counts=[];
  for(const a of await q('#actions button').all()){
    await a.click();
    const k=await a.getAttribute('data-id'), frames=await q('#frames button').all();
    counts.push([k,frames.length]);
    ensure((await a.getAttribute('aria-pressed'))==='true','action '+k);
    for(const b of frames){
      await b.click();
      const ms=Number((await b.innerText()).split(' ')[0]);
      ensure(await getMs()===ms,'time '+k+' '+ms);
      ensure((await b.getAttribute('aria-pressed'))==='true','active '+k+' '+ms);total++
    }
    const clipMarks=await q('#marks button').all();
    for(const m of clipMarks){
      await m.click();
      const t=Number((await m.innerText()).match(/(\d+) ms/)[1]);
      ensure(await getMs()===t,'mark '+t);
    }
  }
  ensure(total===62,'count');
  await q('#actions button[data-id=Combo]').click();
  await page.keyboard.press('ArrowLeft');ensure(await getMs()===105,'prev arrow');
  await page.keyboard.press('ArrowRight');ensure(await getMs()===188,'next arrow');
  await q('#scrub').focus();await page.keyboard.press('ArrowLeft');ensure(await getMs()===187,'previous ms');
  ensure((await state()).includes('跃起'),'one before trigger');
  await page.keyboard.press('ArrowRight');ensure((await state()).includes('触掌'),'contact');
  await q('#prev').click();ensure(await getMs()===105,'prev');await q('#next').click();ensure(await getMs()===188,'next');
  await q('#actions button[data-id=Dead]').click();await q('#loop').uncheck();await q('#rate').selectOption('1');
  await q('#play').click();await q('#play[aria-label=播放]').waitFor({timeout:4000});
  ensure(await getMs()===599 && (await state()).includes('跌坐'),'death hold');
  await q('#actions button[data-id=Revive]').click();
  await q('#loop').check();await q('#play').click();await q('#play[aria-label=暂停]').waitFor();
  await q('#source').click();ensure(await q('#about').isVisible(),'dialog');ensure((await q('#play').getAttribute('aria-label'))==='播放','pause');
  await page.keyboard.press('Escape');ensure(!(await q('#about').isVisible()),'dismiss');
  for(const [w,h] of [[1680,1020],[1181,768],[1061,768],[1060,768],[768,900],[390,844],[360,800],[320,690]]){
    await page.setViewportSize({width:w,height:h});
    const [dw,iw,dh]=await box();metrics.push([dw,iw,dh]);
    ensure(dw===iw,'scroll '+w+' '+dw);
    if(w===390){
      await q('#mobile').selectOption('Guard');ensure(await getMs()===87,'guard');
      await shot('guard');
      await q('#mobile').selectOption('Combo');await q('#lens').check();await shot('touch');await q('#lens').uncheck();
    }
  }
  await page.setViewportSize({width:1440,height:900});
  return {total,counts,metrics,distinctViews:signatures.size}
}
