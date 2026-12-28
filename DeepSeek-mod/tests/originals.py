"""Open the raw PNG viewer from disk and check the 118 works, shortcuts and reader links."""
from playwright.sync_api import sync_playwright,expect
from cards import root,folder,layout,errors,args,sizes
import json

url=(root/"深深-原画室.html").as_uri()
index=json.loads((root/"art/图稿索引.json").read_text(encoding="utf8"))
series="BCURAMTLPEN"
cardids=[key for key in index if key[0] in "BCURAMT"]

def check(page,width):
    find=page.locator
    page.set_default_navigation_timeout(60000)
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda msg:errors.append(msg.text[:160]) if msg.type=="error" else None)
    page.on("request",lambda req:errors.append(req.url[:80]) if req.url.startswith(("https:","http:")) else None)
    page.goto(url)
    expect(find("#wall figure")).to_have_count(93)
    expect(find("nav button")).to_have_count(12)
    assert find("#wall h3").all_text_contents()==[index[x]["name"] for x in cardids]
    def large(key):
        expect(find("dialog")).to_be_visible()
        expect(find("#caption")).to_contain_text(key+"　"+index[key]["name"])
        expect(find("#raw")).to_have_attribute("href",index[key]["file"])
        assert find("#large").evaluate("async el=>{await el.decode();return [el.naturalWidth,el.naturalHeight]}")==[index[key]["width"],index[key]["height"]]
        assert find("dialog").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        layout(page,width)
    find("#opener img").evaluate("el=>el.decode()")
    layout(page,width)
    if width in (390,1440):
        page.screenshot(path=str(folder/f"shenshen-studio-{width}.png"))
    find("#opener").click()
    large("E01")
    page.keyboard.press("ArrowLeft")
    large("E03")
    page.keyboard.press("ArrowRight")
    large("E01")
    page.keyboard.press("Escape")
    expect(find("dialog")).not_to_be_visible()
    seen=set()
    for k in series:
        keys=[key for key in index if key.startswith(k)]
        find(f'nav [data-group="{k}"]').click()
        expect(find("#wall figure")).to_have_count(len(keys))
        shots=find("#wall .shot")
        assert shots.evaluate_all("els=>els.map(el=>el.dataset.art)")==keys
        assert find("#wall h3").all_text_contents()==[index[key]["name"] for key in keys]
        assert find("#wall img").evaluate_all("els=>els.map(el=>el.dataset.path)")==[index[key]["file"] for key in keys]
        layout(page,width)
        shots.last.scroll_into_view_if_needed()
        expect(shots.last.locator("img")).to_have_attribute("src",index[keys[-1]]["file"])
        if k=="U":
            assert find("#wall img[src]").count()<22
        seen.update(keys)
        shots.last.click()
        large(keys[-1])
        find("#next").click()
        large(keys[0])
        find("#close").click()
    assert set(index)==seen
    page.goto(url+"#U31")
    large("U31")
    page.reload()
    large("U31")
    find("#prev").click()
    large("U30")
    if width==1440:
        find("#jump").click()
        expect(find("#detail h2")).to_have_text(index["U30"]["name"])
        page.goto(url+"#L10")
        large("L10")
        find("#jump").click()
        expect(find("dialog .matte h3")).to_have_text(index["L10"]["name"])
        expect(find(".matte p")).to_contain_text("留白")
        page.goto(url+"#N09")
        large("N09")
        find("#jump").click()
        expect(find(".reading h2")).to_have_text(index["N09"]["name"])
        page.goto(url+"#P")
        expect(find("#wall figure")).to_have_count(3)
        find('header a[href$="gallery/faces"]').click()
        expect(find("#wall.faces .facemat")).to_have_count(93)
    assert not errors,errors
    print(width,"px 原画室、分组、翻页及原图路径通过",flush=True)

if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chrome",headless=True,args=args)
        for width,height in sizes:
            page=browser.new_page(viewport={"width":width,"height":height},offline=True)
            try:check(page,width)
            finally:page.close()
        browser.close()
