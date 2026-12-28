"""Offline checks for plates, inventory, events, alternate lines and card integration."""
from cards import root, target, folder, layout, errors, catalog, sizes, light, args
from playwright.sync_api import sync_playwright, expect
import json
import re
import sys

preview = "--preview" in sys.argv
items = json.loads((root/"design/items.json").read_text(encoding="utf8"))
talks = json.loads((root/"design/talk.json").read_text(encoding="utf8"))
groups = list(dict.fromkeys(t["id"] for t in talks))


def check(page, w):
    page.set_default_timeout(8000)
    page.set_default_navigation_timeout(60000)
    page.on("pageerror",lambda err: errors.append(str(err)))
    page.on("console",lambda msg:errors.append(msg.text[:200]) if msg.type=="error" else None)
    page.on("request",lambda req:errors.append(req.url[:100]) if req.url.startswith(("http:", "https:")) else None)
    page.goto(target+"#gallery")
    find=page.locator

    def shot(name):
        layout(page,w)
        if w in (1440,390):
            page.screenshot(path=str(folder/f"shenshen-{name}-{w}.png"))

    def go(x):
        page.evaluate("(x)=>location.hash=x",x)
        page.wait_for_function("(x)=>location.hash==='#'+x",arg=x)
        expect(find("#"+x.split("/")[0])).to_be_visible()

    def action(x):
        return find(f'[data-do="{x}"]:visible').first

    def click(x):
        action(x).click()

    def hand(key):
        find(f'.handcard[data-card="{key}"]').first.click()

    def meter(label,value):
        expect(find(".meter span").filter(has_text=label).locator("strong")).to_have_text(str(value))

    def verify_gallery(group, count):
        def rendered(img):
            expect(img).to_have_attribute("src",re.compile(".+"))
            assert img.evaluate("async img=>{await img.decode();return img.naturalWidth>0}")
        expect(find('#wall.'+group)).to_be_visible()
        if not preview:
            expect(find('.piece')).to_have_count(count)
        if light:
            rendered(find("#wall img").first)
            ids=find("#wall img").evaluate_all("list=>list.map(x=>x.dataset.defer)")
            assert len(set(ids))==count
            assert all(key in index or key in ('egg','door') for key in ids)
            if group=="cards":
                active=find("#wall img[src]").count()
                assert 0<active<22,active
                print(w,"px 画廊首屏请求",active,"/ 93",flush=True)
                find("#wall img").last.scroll_into_view_if_needed()
                rendered(find("#wall img").last)
                expect(find('#wall img').first).not_to_have_attribute("src",index["B01"]["file"])
                page.evaluate("window.scrollTo(0,0)")
                rendered(find("#wall img").first)
        elif w==1440:
            photos=page.evaluate("""async()=>{const result={}; for(const el of document.querySelectorAll('#wall img')){
            const id=el.parentElement.dataset.photo;
            el.loading='eager';await el.decode();result[id]=[el.naturalWidth,el.naturalHeight]}
            return result}""")
            for key,(width,height) in photos.items():
                assert width>950 and height>700, [key,width,height]
            if not preview:
                for key in photos:
                    if key in ("egg","door"):
                        continue
                    assert photos[key]==[index[key]["width"],index[key]["height"]],key
            print(group,"decoded",len(photos),flush=True)

    verify_gallery("cards",93)
    shot("gallery")
    click("mode/face")
    expect(find(".faceframe")).to_have_count(len(page.evaluate("Object.keys(ARCHIVE.images).filter(x=>/^[BCURAMT]/.test(x))")))
    shot("cardface")
    if w==1440:
        for up in [False,True]:
            find("#printPlus").set_checked(up)
            displayed=find(".facemat").evaluate_all("""list=>list.map(el=>[el.dataset.photo,el.querySelector('strong').textContent,
              el.querySelector('.facerules span').textContent,el.querySelector('.facename b').textContent,
              el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1])""")
            for cid,n,desc,cost,fits in displayed:
                card=next(c for c in catalog if c["id"]==cid)
                assert n==card["name"]+("＋" if up else "") and fits,(cid,n,fits)
                assert desc==card["plus" if up else "text"] and cost==str(card["costPlus" if up else "cost"]),cid
    find("#printPlus").check()
    click("singleFace/B04")
    expect(find('.handcard[data-card="B04"]').first).to_contain_text("7 点格挡")
    click("returnPhoto")
    expect(find("dialog .matte h3")).to_have_text("你先吃")
    find("dialog .lightbox img").click()
    expect(find("dialog")).not_to_be_visible()
    find("#printPlus").uncheck()
    click("mode/plain")
    click("series/B")
    expect(find("#wall .piece")).to_have_count(4)
    find('#wall [data-photo="B04"]').click()
    expect(find(".matte h3")).to_have_text("你先吃")
    page.keyboard.press("ArrowRight")
    expect(find(".matte h3")).to_have_text("打击")
    page.keyboard.press("ArrowLeft")
    shot("lightbox")
    find(".matte a").first.click()
    expect(find("#detail h2")).to_have_text("你先吃")
    expect(find("#detail img")).to_be_visible()
    shot("detail")
    find("#detail .cardart").click()
    find('dialog [data-do="test/B04"]').click()
    expect(find(".notice b")).to_have_text("试用 · 你先吃")
    go("gallery/items")
    verify_gallery("items",13)
    shot("items")
    find("#artSearch").fill("敲瘪")
    expect(find(".piece")).to_have_count(1)
    find("#artSearch").clear()
    click("tab/story")
    verify_gallery("story",14)
    shot("storywall")
    go("adventure/E01")
    expect(find(".reading h2")).to_have_text("有事敲三下")
    shot("sisters")
    click("chooseEvent/E01B")
    expect(find(".eventpick")).to_have_count(2)
    click("close")
    expect(find(".proposal")).to_have_count(3)
    click("chooseEvent/E01A")
    expect(find(".ending")).to_contain_text("两扇窗户")
    expect(find("#journeyStats")).to_contain_text("牌组 10 张")
    go("adventure/E02")
    click("chooseEvent/E02B")
    find(".eventpick").first.select_option(index=0)
    click("resolveEvent")
    find(".routebag details summary").click()
    expect(find(".routebag details")).to_contain_text("鱼雷")
    go("adventure/E03")
    click("chooseEvent/E03A")
    expect(find(".ending")).to_contain_text("远处两扇窗户")
    expect(find("#journeyStats")).to_contain_text("牌组 11 张")
    click("stepBack")
    expect(find("#journeyStats")).to_contain_text("牌组 10 张")
    click("chooseEvent/E03C")
    click("tryWalk")
    expect(find(".notice b")).to_have_text("旅途 · 3 站")
    click("call/wing");meter("格挡",8)
    expect(action("call/clock")).to_have_count(0)
    find("#undo").click()
    click("call/clock");meter("能量",4)
    click("drink/P03")
    expect(find(".after")).to_contain_text("下一对免费")
    go("play/spoon")
    expect(find(".notice b")).to_have_text("有事敲三下")
    meter("来袭",7)
    click("call/clock")
    hand("T01");click("act/block")
    hand("B03");click("act/hit")
    hand("B01");hand("B02");click("act/hit")
    meter("本轮已打",13);meter("格挡",7)
    click("crab");meter("来袭",8)
    click("call/wing")
    hand("T01");click("act/hit")
    hand("B01");click("act/hit")
    meter("本轮已打",12);meter("格挡",8)
    click("crab");meter("来袭",11)
    click("crab");meter("来袭",7)
    hand("B01");hand("B02");expect(find("#panel")).to_contain_text("偏心秤")
    shot("spoon")
    click("act/hit");meter("格挡",4)
    go("play/drinks")
    expect(find(".notice b")).to_have_text("三瓶都装满了")
    expect(action("drink/P02")).to_be_disabled()
    hand("B01");click("act/hit")
    click("drink/P02")
    expect(find("dialog")).not_to_be_visible()
    expect(find(".handcard").filter(has_text="刚捞起")).to_have_count(1)
    find("#undo").click()
    hand("B02");click("act/hit")
    click("drink/P02");expect(find(".pick")).to_have_count(2)
    click("close");click("drink/P02");find(".pick").first.click();click("commit")
    expect(find(".handcard").filter(has_text="刚捞起")).to_have_count(1)
    meter("能量",2)
    click("drink/P03");hand("B03");hand("B04")
    expect(find("#panel")).to_contain_text("半瓶月光")
    click("act/hit");meter("能量",2)
    click("drink/P01")
    expect(find('.handcard[data-card="T01"]').filter(has_text="＋")).to_have_count(2)
    find("#undo").click()
    expect(action("drink/P01")).to_be_enabled()
    click("asBag")
    find("#gear summary").click()
    expect(find("#packP02")).to_be_checked()
    find("#packL10").check()
    find("#gear").evaluate("x=>x.scrollIntoView({block:'start'})")
    shot("gear")
    find("#bring").click()
    expect(action("chooseEvent/E01A")).to_be_disabled()
    expect(action("chooseEvent/E01C")).to_be_disabled()
    click("chooseEvent/E01B");click("resolveEvent")
    expect(find(".ending")).to_contain_text("升级")
    go("adventure/E02");click("chooseEvent/E02A");click("resolveEvent")
    expect(find("#journeyStats")).to_contain_text("最大生命 70")
    click("tryWalk");meter("生命",70)
    go("adventure/N01")
    expect(find("#lines")).to_be_visible()
    shot("voices")
    if w in (1440,390):
        for i,key in enumerate(groups):
            tab=f"N{i+1:02}"
            go("adventure/"+tab)
            variants=[x for x in talks if x["id"]==key]
            expect(find(".reading h2")).to_have_text(variants[0]["title"])
            expect(find("#visits button")).to_have_count(len(variants))
            for j,part in enumerate(variants):
                click("visit/"+str(j))
                assert find(".utterance p").all_text_contents()==[x["line"] for x in part["lines"]]
                assert find(".utterance small").all_text_contents()==[x["speaker"] for x in part["lines"]]
            layout(page,w)
    assert not errors, errors
    print(w,"px 图册、奇遇、物品和喊姐姐通过",flush=True)


if __name__=="__main__":
    if not preview:
        index=json.loads((root/"art/图稿索引.json").read_text(encoding="utf8"))
        assert len(index)==118
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chrome",headless=True,args=args)
        for width,height in sizes:
            page=browser.new_page(viewport={"width":width,"height":height},offline=True)
            try:
                check(page,width)
            except Exception:
                page.screenshot(path=str(folder/"album-last-error.png"))
                print(page.url,errors,flush=True)
                raise
            finally:
                page.close()
        browser.close()
