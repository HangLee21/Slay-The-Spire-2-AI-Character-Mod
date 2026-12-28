import json, sys, hashlib, time
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
out=Path(__file__).parent
pagefile=root/'晚音-第三轮复审.html'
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
    p.wait_for_selector('#grid .entry:visible')
    rows=p.locator('article.entry:visible')
    assert rows.count()==23
    if 'frames' in sys.argv:
        p.click('#pure')
        p.set_viewport_size({'width':1430,'height':1330})
        for i in range(2):
            p.evaluate("""i=>{
                document.querySelectorAll('header,footer,.utility,.top,.toasts,#roundPairs').forEach(e=>e.style.display='none');
                const grid=document.getElementById('grid');
                grid.style='display:grid;grid-template-columns:repeat(4,330px);width:1320px;gap:0;margin:0 auto';
                const a=[...grid.querySelectorAll('article.entry.revised')];
                if(a.length!==23)throw Error(a.length);
                a.forEach((e,n)=>e.hidden=Math.floor(n/12)!==i);
                window.scrollTo(0,0)
            }""",i)
            p.wait_for_timeout(330)
            p.evaluate("Promise.all([...document.querySelectorAll('article:not([hidden]) .openArt img')].filter(i=>i.clientWidth).map(i=>i.decode()))")
            p.wait_for_timeout(300)
            p.locator('#grid').screenshot(path=out/f'proof-03-{i}.png',animations='disabled')
        p.locator('article[data-id=D01]').screenshot(path=out/'晚音-只许你来-套框.png')
    elif wall:
        p.mouse.move(0,0)
        p.click('#wall')
        p.mouse.move(0,0)
        poll("document.body.classList.contains('wall') && document.querySelector('#wallProgress').hidden && [...document.querySelectorAll('.entry .openArt img')].filter(i=>i.clientWidth && i.complete && i.naturalWidth).length===23",timeout=90000)
        print(p.locator('.wallLabel').inner_text())
        bounds=p.locator('.entry .mockCard:visible').evaluate_all("els=>els.filter(e=>{const r=e.getBoundingClientRect();return r.x<0||r.y<0||r.bottom>innerHeight||r.right>innerWidth}).length")
        assert bounds==0,bounds
        from PIL import Image
        regions=p.locator('.entry .openArt img:visible').evaluate_all("""imgs=>imgs.map(i=>{
            const r=i.getBoundingClientRect()
            return [i.closest('article').dataset.id,...[r.left+r.width*.23,r.top+r.height*.29,r.right-r.width*.23,r.top+r.height*.56].map(Math.round)]})""")
        assert len(regions)==23
        for attempt in range(6):
            time.sleep(1.5)
            p.screenshot(path=out/'晚音-23张复审同屏.png',animations='disabled')
            with Image.open(out/'晚音-23张复审同屏.png') as shot:
                blank=[k for k,*box in regions if len({shot.getpixel((x,y)) for x in range(box[0],box[2],3) for y in range(box[1],box[3],3)}) < 15]
            print('unpainted regions',blank)
            if not blank: break
        assert not blank,blank
        p.keyboard.press('Escape')
        p.wait_for_selector('body:not(.wall) #grid')
        print('wall + Esc')
    else:
        project=json.loads(p.locator('#manifest').text_content())
        assert len(project['cards'])==94 and p.locator('[id^="img-"]').count()==117
        assert p.locator('.entry[data-state=todo]').count()==94
        for c in project['cards']:
            for field,h in [('file','hash'),('old','oldHash')]:
                if field in c:
                    with (root/c[field]).open('rb') as f: assert hashlib.file_digest(f,'sha256').hexdigest()==c[h]
        print('117 fingerprints verified')
        base=json.loads((root/'晚音-第二轮卡表.json').read_text('utf-8'))
        assert len(project['focus'])==23
        for c,prior in zip(project['cards'],base['cards'],strict=True):
            assert all(c[k]==str(prior[k]) for k in ('id','no','name','cost','description','frame','type'))
            if c['id'] in project['focus']:
                assert c['feedback'] and c['old']==prior['file'] and c['changed']
            else:
                assert c['file']==prior['file'] and not c['changed'] and not c.get('feedback')
        p.click('[data-filter=fresh]')
        assert rows.count()==71
        p.click('[data-filter=all]')
        assert rows.count()==94
        p.click('[data-filter=focus]')
        p.fill('#query','留白')
        assert rows.count()>=3
        p.fill('#query','')
        p.click('#roomy')
        assert rows.count()==23
        for n in range(0,23,2):
            rows.nth(n).scroll_into_view_if_needed()
            time.sleep(.1)
        poll("[...document.querySelectorAll('.entry.revised img')].filter(i=>i.complete&&i.naturalWidth).length===46")
        print('46 comparison images loaded')
        p.evaluate('window.scrollTo(0,0)')
        time.sleep(.5)
        p.screenshot(path=out/'review3-pairs.png',animations='disabled')
        p.locator('article[data-id=D01] .oldChoice').click()
        p.locator('article[data-id=C01] textarea').fill('检查光影')
        p.click('#summary')
        assert '检查光影' in p.input_value('#reportText')
        p.click('#closeReport')
        with p.expect_download() as d:
            p.click('#export')
        result=json.loads(d.value.path().read_text('utf-8-sig'))
        assert result['cards'][93]['selectedArt']=='art/cards/D01.png' and result['cards'][4]['note']=='检查光影'
        print(result['counts'])
        p.reload()
        p.wait_for_selector('.entry[data-id=D01][data-choice=old]')
        p.evaluate('localStorage.clear()')
        p.reload()
        p.wait_for_selector('.entry[data-id=D01][data-state=todo]')
        p.locator('#import').set_input_files(dict(name='review.json',mimeType='application/json',buffer=d.value.path().read_bytes()))
        p.click('#replace')
        assert p.locator('article[data-id=C01] textarea').input_value()=='检查光影'
        print('roster, pairing, feedback, reload and import OK')
    b.close()
    assert not err,err[:3]
