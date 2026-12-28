from pathlib import Path
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parents[1]
log=json.loads((root/'art/prompts/联机-窗边回信.json').read_text(encoding='utf8'))
assert [x['id'] for x in log]==['D01','D02']
for x in log:
    assert all((root/ref).is_file() for ref in [x['file'],*x['steps'][0]['referenced_image_paths']])
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--disable-gpu','--disable-accelerated-2d-canvas','--disable-software-rasterizer','--renderer-process-limit=1'])
    for w,h in [(1366,850),(768,1024),(390,844),(320,568)]:
        p=b.new_page(offline=True,viewport={'width':w,'height':h},has_touch=w<800)
        err=[]
        p.on('pageerror',lambda e:err.append(str(e)))
        p.goto((root/'晚音与留白-窗边回信.html').as_uri())
        p.set_default_timeout(6000)
        assert p.evaluate('[...document.querySelectorAll(".art img")].every(i=>i.naturalWidth>1000)')
        def tap(sel):
            el=p.locator(sel).first
            el.tap() if w<800 else el.click()
        tap('#left .art')
        assert p.locator('dialog').is_visible()
        tap('dialog button')
        assert p.locator('#seats button').count()==2
        if w==1366:p.screenshot(path=root/'output/qa/西边第三扇窗.png',full_page=True)
        tap('#seats button:last-child')
        assert p.evaluate('who===1 && block[1]===9 && !block[0] && later[1]===4')
        tap('#plus');tap('#onTime');tap('#seats button:last-child')
        assert p.evaluate('block[1]===21 && !block[0] && later[1]===4 && used.every(Boolean)')
        assert p.locator('#seats button:enabled').count()==0
        tap('#team button')
        assert p.locator('#card').is_hidden() and p.locator('#seats button').count()==0
        tap('#team button:nth-child(2)')
        assert p.locator('#seats button').count()==1
        tap('#who button:last-child');tap('#seats button')
        assert p.evaluate('block[0]===12 && used[1] && !used[0]')
        tap('#reset')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth && !used[1]') and not err,err
        print('DUET_REVIEW_OK',w)
        p.close()
    b.close()
