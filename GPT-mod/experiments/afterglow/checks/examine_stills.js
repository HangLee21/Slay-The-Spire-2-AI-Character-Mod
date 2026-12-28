async page=>{
 const rows=[],errors=[],screens=[];
 page.on('pageerror',e=>errors.push(e.message));
 if(!page.url().startsWith('http://127.0.0.1:'))throw Error('Use the local test copy only');
 const press=selector=>page.locator(selector).first().click({timeout:5000});
 const shot=async name=>{
   await page.mouse.move(0,0);await page.evaluate(()=>document.activeElement.blur());
   await page.screenshot({path:name+'.png',fullPage:true});
 };
 const size=async(width,height)=>{
   await page.setViewportSize({width,height});
   const a=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);
   if(a[0]>width)throw Error('Overflow at '+width);
   rows.push([width,a[1]]);
 };
 const check=async (value)=>{
   const observed=await page.evaluate(()=>[+document.querySelector('input').value,document.querySelector('#rule').hidden,
     document.querySelector('figure').style.getPropertyValue('--edge'),document.querySelector('#old').getAttribute('aria-pressed'),
     document.querySelector('#fresh').getAttribute('aria-pressed')]);
   if(observed.join('/')!==[value,value===0||value===1000,(value/10)+'%',value===1000,value===0].join('/'))
     throw Error('Wrong comparison state '+observed);
 };
 await page.context().setOffline(true);
 try{
   await size(1350,790);
   for(const [i,f] of [56,230,541,847,1430].entries()){
     await press('[data-n="'+i+'"]');
     const read=await page.evaluate(async()=>{
       await Promise.all([...document.images].map(im=>im.decode()));
       return [[...document.images].every(im=>im.naturalWidth===1280&&im.naturalHeight===720),
               document.querySelector('output').value,document.querySelector('.tabs [aria-pressed="true"]').textContent,
               document.querySelector('#after').src!==document.querySelector('#before').src];
     });
     if(!read[0]||read[1]!==((f/60).toFixed(2)+' 秒')||!read[3])throw Error('Image or time '+JSON.stringify(read));
     screens.push(read[2]);
     if(i===0)await shot('stills');
     await press('#old');await check(1000);await press('#old');await check(500);
     await press('#fresh');await check(0);await press('#fresh');await check(500);
   }
   const track=page.locator('input'),rect=await track.boundingBox();
   await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
   await page.mouse.down();await page.mouse.move(rect.x+rect.width*.22,rect.y+rect.height/2,{steps:8});await page.mouse.up();
   const n=Number(await track.inputValue());
   if(n<190||n>250)throw Error('Dragging failed '+n);await check(n);
   await track.focus();await page.keyboard.press('End');await check(1000);
   await page.keyboard.press('Home');await check(0);
   await page.keyboard.press('ArrowRight');await check(1);
   await press('#fresh');await check(0);
   for(const [w,h] of [[320,568],[375,812],[768,1024],[1000,710],[1440,900],[390,844]])await size(w,h);
   await shot('stills-mobile');
   if(errors.length)throw Error('Script errors '+JSON.stringify(errors));
   return {offline:true,rows,screens,drag:true,keyboard:true,errors};
 }finally{await page.context().setOffline(false)}
}
