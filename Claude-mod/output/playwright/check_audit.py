from pathlib import Path
from playwright.sync_api import sync_playwright
root = Path(__file__).resolve().parents[2]
out = Path(__file__).parent/'audit-r2'
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',headless=True,args=['--disable-gpu','--disable-accelerated-2d-canvas','--disable-software-rasterizer','--renderer-process-limit=1','--enable-low-end-device-mode'])
    p=b.new_page(offline=True,viewport={"width":1420,"height":935})
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.set_default_timeout(4500)
    p.goto((root/"晚音-龙娘自审.html").as_uri())
    def check(n):
        p.wait_for_function("n=>document.querySelector('#title').innerText.startsWith(n)",arg=n)
        p.evaluate('document.querySelector("#art").decode()')
        assert p.evaluate("getComputedStyle(document.querySelector('#proof')).backgroundImage.startsWith('url(')")
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    check("46")
    assert p.locator('.item').count()==7
    assert p.evaluate('localStorage.length')==0
    p.click('#zoom')
    p.wait_for_timeout(300)
    p.screenshot(path=out/'report.png',full_page=True)
    p.click('#reset')
    assert p.locator('.item').count()==94
    assert p.evaluate('''()=>{const a=document.querySelector('.item[aria-pressed=true]').getBoundingClientRect(),b=document.querySelector('#list').getBoundingClientRect();return a.top>=b.top&&a.bottom<=b.bottom}''')
    for k,n in [('先',7),('润',16),('验',2),('留',69)]:
        p.click('button[data-rank="'+k+'"]')
        assert p.locator('.item').count()==n
    p.click('#reset')
    p.check('#newOnly')
    assert p.locator('.item').count()==31
    p.click('[data-rank=先]')
    assert p.locator('.item').count()==2
    p.click('#reset')
    p.fill('#q','一桌之隔')
    check('68')
    p.click('#full')
    p.wait_for_timeout(200)
    p.locator('#proof').screenshot(path=out/'proof68.png')
    p.fill('#q','空集')
    assert p.is_visible('#empty')
    p.click('#reset')
    p.click('[data-rank=验]')
    check("86")
    p.keyboard.press('ArrowRight')
    check("87")
    p.click('#reset')
    p.select_option('#tag','手部')
    p.set_viewport_size({"width":380,"height":824})
    p.click('#zoom')
    check("01")
    p.keyboard.press('ArrowRight')
    check('04')
    assert not errors,errors
    print('Passed desktop, phone, proof, image, filters, search, keyboard and read-only checks.')
    b.close()
