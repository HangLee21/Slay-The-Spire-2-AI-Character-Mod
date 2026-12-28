async page=>{
 const errors=[],online=[];
 const origin=page.url().split('#')[0];
 const check=(ok,context)=>{if(!ok)throw Error(context)};
 const btn=(name)=>page.getByRole('button',{name,exact:true});
 const group=(field,key)=>page.locator('[data-group="'+field+'"] button[value="'+key+'"]');
 const size=async(width,height=780)=>{
  await page.setViewportSize({width,height});
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width);
 };
 const get=selector=>page.locator(selector).innerText();
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin))online.push(r.url().slice(0,90))});
 await page.context().setOffline(true);
 try{
  const values=await page.evaluate(()=>JSON.parse(document.getElementById('cases').textContent));
  const results={};
  await size(390);
  check(await page.getByRole('heading',{level:2}).count()===8,'chapters');
  check(await page.locator('.printTable:visible').count()===0,'screen tables');
  await page.getByRole('link',{name:'夜莺试唱',exact:true}).click();
  check(page.url().endsWith('#try'),'skip');
  const pos=await page.locator('#try').boundingBox();
  check(pos.y>42&&pos.y<125,'under nav '+pos.y);
  for(const row of values.auditions){
   const button=page.locator('#choir button[value="'+row.move+'"]');
   await button.click();
   const key=await page.locator('#choir button.on').evaluateAll(el=>el.map(e=>e.value));
   check(JSON.stringify(row.heard)===JSON.stringify(key),'singer slots '+row.move);
   const line=(await get('#audition')).replace(/\s/g,'');
   check(line.includes('伤害'+row.damage+'格挡'+row.block+'剩余能量'+row.energy+'表针'+row.tick+'刻'),'preview '+line);
   check(line.includes('预存抽牌'+row.nextDraw+'、能量'+row.nextEnergy),'gifts');
   await button.click();
   check((await get('#audition')).includes('现在亮着'),'cancel');
  }
  results.auditions=values.auditions.length;
  const names={U15:'隔窗听雨',C17:'再等一会儿',U25:'把话咽回去'};
  const seen=new Set();
  for(const id of Object.keys(names)){
   await group('last',id).click();
   for(let j=0;j<2;j++){
    const labels=await page.locator('#orderresult .score b').allTextContents();
    const r=values.permutations.find(x=>x.order.map(k=>names[k]).join()===labels.join());
    check(r&&r.order[2]===id,'wrong order');
    seen.add(r.order.join());
    const line=(await get('#orderresult')).replace(/\s/g,'');
    check(line.includes('收手共打'+r.damage+'下回合手牌'+r.hand+'下回合能量'+r.energy),'order payoffs '+line);
    await page.locator('#swap').click();
   }
  }
  check(seen.size===6,'permutations');results.orders=seen.size;
  await size(1320);
  let files=0;
  for(const deck of values.knot.totals){
   await group('reward',deck.reward).click();
   for(const goal of Object.keys(values.knot.goals)){
    await group('goal',goal).click();
    const r=deck.results[goal];
    for(const k of ['none','claw','wing']){
     const b=await get('#odds [data-type="'+k+'"]');
     check(b.includes(r.blind[k]+' / '+deck.cases)&&b.includes((r.blind[k]*100/deck.cases).toFixed(1)+'%'),'knot '+deck.reward+' '+goal+' '+b);
    }
    await page.locator('#fork details summary').click();
    check((await get('#peek')).includes('就有 '+r.adaptive+' 种'),'peek');
    await page.locator('#fork details summary').click();
    files++;
   }
  }
  results.goals=files;
  let checked=0;
  for(const mode of ['standard','heavy','lethal']){
   await group('mode',mode).click();
   for(const up of ['none','U15','B01','C17']){
    await group('up',up).click();
    const lines=await page.locator('#songresult tbody tr').evaluateAll(rows=>rows.map(row=>[...row.cells].slice(1).map(cell=>cell.textContent.replace(/\s/g,''))));
    const expected=values.rows.filter(r=>r.mode===mode&&r.up===up).map(r=>[String(r.damage),String(r.block),r.won?'击杀':r.lost?'掉'+r.lost:'无伤',r.won?'—':r.hand+'（＋'+r.bonus+'）']);
    check(JSON.stringify(lines)===JSON.stringify(expected),'song '+mode+' '+up+' '+JSON.stringify(lines));
    checked+=lines.length;
   }
  }
  results.payoffs=checked;
  const p=k=>page.locator('#prints button[value="'+k+'"]');
  check(!(await btn('揭晓牌名').isEnabled()),'guess empty');
  await p('D1').click();await p('C2').click();await p('C1').click();
  check(await page.locator('#prints button[aria-pressed=true]').count()===2,'max guesses');
  await btn('揭晓牌名').click();
  check((await get('#artmsg')).includes('防御是'),'wrong guess');
  await btn('打乱重试').click();
  await p('C2').click();await p('D2').click();await btn('揭晓牌名').click();
  check((await get('#artmsg')).includes('都认对了'),'correct guess');
  await btn('放大四张').click();await btn('缩回手牌').click();await btn('打乱重试').click();
  results.art=true;
  await size(375);
  await page.getByRole('link',{name:'看潮生短片',exact:true}).click();
  const frames=[];
  for(const [name,index] of [['白龙形态',65],['白虹贯日',220],['倾盆',378],['溃堤',513],['长夜将尽',666]]){
   await btn(name).click();
   await page.waitForFunction(i=>{
    const v=document.querySelector('video');
    return v.readyState>1&&v.paused&&!v.seeking&&Math.floor(v.currentTime*60)===i;
   },index,{timeout:4500});
   const meta=await page.locator('video').evaluate(v=>[v.videoWidth,v.videoHeight,v.duration]);
   check(meta.join()==='1280,720,13','clip '+meta);frames.push(index)
  }
  results.frames=frames;
  await page.locator('video').evaluate(v=>v.play());
  await page.waitForFunction(()=>document.querySelector('video').currentTime>11.4);
  await page.locator('video').evaluate(v=>v.pause());
  check(await page.locator('#tide button[aria-pressed=true]').count()===0,'PLAY');
  check(!(await btn('下载便笺 .txt').isEnabled()),'empty pad');
  await page.locator('#who').fill('留白 · 霜牙');
  await page.locator('#flip').fill('目标从 10 到 11。<b>原样保留</b>');
  await btn('选取全文').click();
  const area=page.locator('#excerpt');
  const selected=await area.evaluate(e=>e.value.slice(e.selectionStart,e.selectionEnd));
  check(selected.includes('留白 · 霜牙')&&selected.includes('<b>原样保留</b>'),'notepad');
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:4000}),btn('下载便笺 .txt').click()]);
  check(await download.failure()===null,'download');
  results.note=download.suggestedFilename();
  for(const n of ['#who','#flip'])await page.locator(n).fill('');
  check(!(await btn('下载便笺 .txt').isEnabled()),'clear pad');
  for(const width of [320,375,390,446,599,615,735,736,768,935,1080,1366,1920])await size(width);
  results.widths=13;
  await page.emulateMedia({media:'print'});
  results.tables=await page.locator('.printTable:visible').count();
  check(results.tables===4&&await page.locator('.widget:visible').count()===0,'print');
  await page.emulateMedia({media:'screen'});
  check(await page.evaluate(()=>Array.from(document.querySelectorAll('img,video')).every(el=>el.src.startsWith('data:'))),'local media');
  results.errors=errors;
  results.requests=online.length;
  check(errors.length===0&&online.length===0,JSON.stringify({errors,online}));
  return results;
 }finally{
  await page.emulateMedia({media:'screen'});
  await page.context().setOffline(false);
 }
}
