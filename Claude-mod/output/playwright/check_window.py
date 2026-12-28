from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[2]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--disable-gpu','--disable-accelerated-2d-canvas','--disable-software-rasterizer','--renderer-process-limit=1','--enable-low-end-device-mode'])
    p=b.new_page(offline=True,viewport={"width":1280,"height":730})
    p.goto((root/"晚音与留白-窗前.html").as_uri())
    p.evaluate('Promise.all([...document.images].map(i=>i.decode()))')
    p.screenshot(path=Path(__file__).parent/'窗前-双人对照.png',full_page=True)
    p.click('#old')
    p.evaluate('document.images[0].decode()')
    assert p.locator('#letter').get_attribute('src')=='art/cards/D01.png'
    p.click('#old')
    p.click('#size')
    assert p.locator('#letter').bounding_box()['width']==250
    for w in (375,1280):
        p.set_viewport_size({'width':w,'height':730})
        for i in range(2):
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
            p.click('#size')
    b.close()
    print('Pair, originals, card scale and phone width OK')
