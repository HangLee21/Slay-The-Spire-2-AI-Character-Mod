"""Exercise both outcomes and the in-progress dialogue switch with the network off."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
url = (root / "大肥鱼-我第三费呢.html").as_uri()
out = root / "output" / "playwright"
out.mkdir(parents=True, exist_ok=True)


def verify(page, w):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: errors.append(r.url) if r.url.startswith(("http:", "https:")) else None)
    page.set_default_timeout(4000)
    page.goto(url)
    find = page.locator
    assert find("#source").evaluate("img=>img.naturalWidth===3*img.naturalHeight && img.naturalWidth>1500")

    def fits():
        assert page.evaluate("""() => document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll('button, .speech, .picture')].every(el => {
            const r = el.getBoundingClientRect();
            return r.x>=0 && r.right<=innerWidth+1;
          })"""), w

    def click(name):
        find("#"+name).click()
        fits()

    def status(energy, hp, strikes):
        expect(find(".pip.on")).to_have_count(energy)
        expect(find("#meter b").first).to_have_text(f"{hp}/18")
        expect(find("#meter b").last).to_have_text("× "+str(strikes))

    def shot(name):
        if w == 1366:
            page.screenshot(path=str(out / f"rice-{name}.png"))

    fits()
    status(3,18,3)
    page.screenshot(path=str(out / f"rice-{w}.png"))
    click("think")
    status(2,18,3)
    click("ask")
    shot("2")
    click("hit")
    status(1,12,2)
    click("table")
    seen = set()
    for _ in range(7):
        seen.add(find("#headline").inner_text())
        click("next")
    assert len(seen) == 7
    click("back")
    expect(find("#headline")).to_contain_text("我家人")
    expect(find("#dialogue")).to_contain_text("筷子早就拆好了")
    click("play")
    status(1,12,2)
    click("hit")
    status(0,6,1)
    shot("3")
    click("bonk")
    status(0,0,1)
    click("care")
    expect(find("#dialogue")).to_contain_text("揉揉")
    click("retry")
    for choice in ("think", "count", "hit", "hit", "bonk", "praise"):
        click(choice)
    expect(find("#dialogue")).to_contain_text("计算费")
    click("again")
    for choice in ("myself","hit","hit"):
        click(choice)
    status(0,0,0)
    click("comic")
    expect(find(".strip img")).to_have_count(3)
    assert find(".strip img").evaluate_all("imgs => imgs.every(i=>i.complete && i.naturalWidth>1500)")
    shot("comic")
    click("close")
    click("rules")
    expect(find("#heading")).to_contain_text("不锈钢")
    page.keyboard.press("Escape")
    expect(find("#popup")).to_be_hidden()
    assert not errors, errors
    print("PASS",w,flush=True)


with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    for width, height in [(320,740),(390,844),(768,1024),(1366,768),(1920,1080)]:
        ctx = browser.new_context(offline=True,viewport={"width":width,"height":height},
                                  is_mobile=width < 700,has_touch=width < 700)
        verify(ctx.new_page(),width)
        ctx.close()
    browser.close()
