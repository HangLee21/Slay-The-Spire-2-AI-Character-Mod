from pathlib import Path
import hashlib, json
from playwright.sync_api import sync_playwright
out=Path(__file__).resolve().parent
root=out.parents[1]
old=json.loads((root/'晚音-第四轮卡表.json').read_text('utf8'))
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--disable-gpu','--disable-accelerated-2d-canvas','--disable-software-rasterizer','--renderer-process-limit=1','--enable-low-end-device-mode'])
    p=b.new_page(offline=True,viewport={'width':1350,'height':950},accept_downloads=True)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.set_default_timeout(7000)
    p.goto((root/'晚音-第五轮复审.html').as_uri())
    p.wait_for_selector('.entry:visible')
    rows=p.locator('.entry:visible')
    data=json.loads(p.locator('#manifest').text_content())
    assert data["focus"]==["R26"]
    assert [c['id'] for c in data['cards'] if c['active']]==data["focus"]
    assert rows.count()==1
    for c,d in zip(data["cards"],old["cards"],strict=True):
        assert all(c[k]==str(d[k]) for k in ('no','id','name','cost','type','description','frame'))
        assert c.get('old' if c['active'] else 'file')==d['file']
        for k,h in [('file','hash'),('old','oldHash')]:
            if c.get(k):
                with (root/c[k]).open('rb') as fp: assert hashlib.file_digest(fp,'sha256').hexdigest()==c[h]
    p.click('#pure')
    p.evaluate("Promise.all([...document.querySelectorAll('.entry.revised .openArt img')].filter(i=>i.clientWidth).map(i=>i.decode()))")
    p.wait_for_timeout(420)
    p.evaluate("""async ()=>{
        const a=document.querySelector('.entry.revised')
        const old=a.cloneNode(true)
        const img=old.querySelector('.openArt img')
        const item=JSON.parse(document.getElementById('manifest').textContent).cards.find(c=>c.id==='R26')
        const data=document.getElementById('img-'+item.oldSrc)
        img.src='data:'+data.dataset.mime+';base64,'+data.textContent.trim()
        old.id='before';a.before(old);await img.decode()
    }""")
    p.evaluate("""()=>{const grid=document.getElementById('grid');grid.style='display:grid;grid-template-columns:repeat(2,330px);width:660px;gap:0;margin:0 auto';}""")
    p.locator('#grid').screenshot(path=out/'晚音-第五轮套框.png',animations='disabled')
    p.evaluate("document.getElementById('before').remove();document.getElementById('grid').removeAttribute('style')")
    p.click('#pure')
    p.click('#roomy')
    p.wait_for_function("[...document.querySelectorAll('.entry.revised img')].filter(i=>i.complete&&i.naturalWidth).length===2")
    p.locator('article[data-id=R26] .oldChoice').click()
    with p.expect_download() as d:
        p.click('#export')
    result=json.loads(d.value.path().read_text('utf-8-sig'))
    print(result['counts'])
    assert result['cards'][84]['selectedArt']==old['cards'][84]['file']
    assert not errors,errors
    print('94 cards, 93 carried, 1 pair, original selection and 95 hashes verified')
    b.close()
