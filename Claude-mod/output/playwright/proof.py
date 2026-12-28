import json, sys, hashlib, time
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
out=Path(__file__).parent
pagefile=root/'晚音-实卡审阅.html'
wall='wall' in sys.argv
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--disable-gpu','--disable-accelerated-2d-canvas','--disable-software-rasterizer','--renderer-process-limit=1','--enable-low-end-device-mode'])
    p=b.new_page(offline=True,viewport={'width':2560,'height':1440} if wall else {'width':1440,'height':910},accept_downloads=True)
    err=[]
    p.on('pageerror',lambda exc:err.append(str(exc)))
    p.on('request',lambda r:err.append(r.url[:60]) if r.url.startswith('http') else None)
    def poll(predicate, timeout=12500):
        deadline=time.monotonic()+timeout/1000
        while not p.evaluate(predicate):
            if time.monotonic()>deadline: raise RuntimeError(predicate)
            time.sleep(.16)
    p.goto(pagefile.as_uri())
    p.set_default_timeout(12500)
    p.wait_for_selector('#grid .entry')
    rows=p.locator('article.entry:visible')
    assert rows.count()==94
    if wall:
        p.mouse.move(0,0)
        p.click('#wall')
        p.mouse.move(0,0)
        poll("document.body.classList.contains('wall') && document.querySelector('#wallProgress').hidden && [...document.querySelectorAll('.entry .openArt img')].filter(i=>i.clientWidth && i.complete && i.naturalWidth).length===94",timeout=90000)
        print(p.locator('.wallLabel').inner_text())
        bounds=p.locator('.entry .mockCard:visible').evaluate_all("els=>els.filter(e=>{const r=e.getBoundingClientRect();return r.x<0||r.y<0||r.bottom>innerHeight||r.right>innerWidth}).length")
        assert bounds==0,bounds
        from PIL import Image
        regions=p.locator('.entry .openArt img:visible').evaluate_all("""imgs=>imgs.map(i=>{
            const r=i.getBoundingClientRect()
            return [i.closest('article').dataset.id,...[r.left+r.width*.23,r.top+r.height*.29,r.right-r.width*.23,r.top+r.height*.56].map(Math.round)]})""")
        assert len(regions)==94
        for attempt in range(6):
            time.sleep(1.5)
            p.screenshot(path=out/'晚音-94张同屏.png',animations='disabled')
            with Image.open(out/'晚音-94张同屏.png') as shot:
                blank=[k for k,*box in regions if len({shot.getpixel((x,y)) for x in range(box[0],box[2],3) for y in range(box[1],box[3],3)}) < 15]
            print('unpainted regions',blank)
            if not blank: break
        assert not blank,blank
        p.keyboard.press('Escape')
        p.wait_for_selector('body:not(.wall) #grid')
        print('wall + Esc')
    else:
        project=json.loads(p.locator('#manifest').text_content())
        assert len(project['cards'])==94 and p.locator('[id^="img-"]').count()==97
        assert p.locator('.entry[data-state=todo]').count()==94
        for c in project['cards']:
            for field,h in [('file','hash'),('old','oldHash')]:
                if field in c:
                    with (root/c[field]).open('rb') as f: assert hashlib.file_digest(f,'sha256').hexdigest()==c[h]
        print('97 fingerprints verified')
        poll("[...document.querySelectorAll('#grid .openArt:not(.oldPic) img')].slice(0,5).every(i=>i.complete && i.naturalWidth)")
        p.screenshot(path=out/'review-home.png',animations='disabled')
        print('overflow',p.locator('.entry .mockText:visible').evaluate_all("els=>els.filter(e=>e.scrollHeight>e.clientHeight+1 || e.scrollWidth>e.clientWidth+1).map(e=>[e.closest('article').dataset.id,e.scrollHeight])"))
        p.fill('#query','联机')
        assert rows.count()==6,rows.count()
        p.fill('#query','R26')
        assert rows.count()==1
        rows.locator('.openArt').click()
        p.wait_for_selector('#viewer[open]')
        assert '夜莺形态' in p.inner_text('#viewTitle')
        p.locator('#viewForm textarea').fill('核对羽毛')
        p.keyboard.press('Escape')
        p.fill('#query','')
        p.click('#roomy')
        p.click('[data-filter=revision]')
        assert rows.count()==3
        poll("[...document.querySelectorAll('.entry.revised img')].filter(i=>i.clientWidth&&i.complete&&i.naturalWidth).length===6")
        p.locator('article[data-id=B01] .oldChoice').click()
        p.click('#summary')
        assert '核对羽毛' in p.input_value('#reportText')
        p.click('#closeReport')
        with p.expect_download() as d:
            p.click('#export')
        record=json.loads(d.value.path().read_text('utf-8-sig'))
        assert record['counts']['edit']==record['counts']['keep']==1
        assert record['cards'][0]['selectedArt']=='art/cards/B01.png'
        print('notes + old selection + export',record['counts'])
        p.reload()
        p.wait_for_selector('.entry[data-id=B01][data-choice=old]')
        assert p.locator('article[data-id=R26] textarea').input_value()=='核对羽毛'
        p.evaluate("localStorage.clear()")
        p.reload()
        p.wait_for_selector('article[data-id=B01][data-state=todo]')
        p.locator('#import').set_input_files(dict(name="review.json",mimeType="application/json",buffer=d.value.path().read_bytes()))
        p.click('#replace')
        assert p.locator('article[data-id=R26] textarea').input_value()=='核对羽毛'
        assert p.locator('article[data-id=B01]').get_attribute('data-choice')=='old'
        print('reload + import')
    b.close()
    assert not err,err[:4]
