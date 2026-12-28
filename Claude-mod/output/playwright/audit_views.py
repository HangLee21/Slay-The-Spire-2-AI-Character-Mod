"""View sources directly in the browser. Only screenshots are written, under output."""
from pathlib import Path
import sys, json, time
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
out=Path(__file__).parent/'audit-r2'
out.mkdir(exist_ok=True)
cards=json.loads((root/'晚音-第二轮卡表.json').read_text('utf8'))['cards']
def snap(p,name,rows,w,h,cols):
    p.set_viewport_size({'width':w*cols,'height':(h+26)*((len(rows)+cols-1)//cols)})
    p.evaluate('''({rows,w,h,cols})=>{
      document.body.style='margin:0;display:grid;grid-template-columns:repeat('+cols+','+w+'px);background:#151311;color:white;font:16px/26px Microsoft YaHei';
      document.body.replaceChildren(...rows.map(([label,url,x,y,scale])=>{
        const a=document.createElement("section"), b=document.createElement("div"),img=document.createElement('img');
        b.style='overflow:hidden;position:relative;width:'+w+'px;height:'+h+'px';
        a.textContent=label;
        img.src=url;img.style=scale?'position:absolute;left:'+w/2+'px;top:'+h/2+'px;transform:scale('+scale+') translate(-'+x+'%,-'+y+'%);transform-origin:0 0':'width:100%;height:100%;object-fit:contain';
        b.append(img);a.append(b);return a;
      }))
    }''',dict(rows=rows,w=w,h=h,cols=cols))
    p.evaluate("Promise.all([...document.images].map(i=>i.decode()))")
    time.sleep(.27)
    p.screenshot(path=out/(name+'.png'))
    print(name,flush=True)
def row(n,x=50,y=50,s=0):
    c=cards[n-1]
    return [c['no']+' '+c['name']+(' *' if 'old' in c else ''),(root/c['file']).as_uri(),x,y,s]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--disable-gpu','--disable-accelerated-2d-canvas','--disable-software-rasterizer','--renderer-process-limit=1','--enable-low-end-device-mode'])
    p=browser.new_page(offline=True)
    p.goto((root/'README.md').as_uri())
    if len(sys.argv)==1:
        for start in range(1,95,12):
            snap(p,'art%02d'%start,[row(n) for n in range(start,min(start+12,95))],456,346,4)
    elif sys.argv[1]=='frames':
        p.goto((root/'晚音-第二轮复审.html').as_uri())
        p.click('[data-filter=all]')
        p.click('#pure')
        p.set_viewport_size({'width':1700,'height':1120})
        print(p.locator('article.entry:visible').count())
        for first in range(1,95,10):
            p.evaluate("""first=>{
                document.querySelectorAll('header,footer,.utility,.top,.toasts,#roundPairs').forEach(e=>e.style.display='none');
                const grid=document.getElementById('grid');
                grid.style='display:grid;grid-template-columns:repeat(5,330px);width:1650px;gap:0;margin:0 auto';
                for (const [i,e] of Array.from(document.querySelectorAll('article.entry')).entries()){
                     e.hidden=!(i>=first-1 && i<first+9)
                } window.scrollTo(0,0)
            }""",first)
            p.wait_for_timeout(320)
            p.evaluate("Promise.all([...document.querySelectorAll('article:not([hidden]) .openArt img')].filter(i=>i.clientWidth).map(i=>i.decode()))")
            p.wait_for_timeout(260)
            p.locator('#grid').screenshot(path=out/('frame%02d.png'%first),animations='disabled')
            print(first,flush=True)
    else:
        for a in sys.argv[1:]:
            name,*items=a.split(':')
            snap(p,name,[row(int(r.split(',')[0]),*[float(t) for t in r.split(',')[1:]]) for r in items],520,408,3)
    browser.close()
