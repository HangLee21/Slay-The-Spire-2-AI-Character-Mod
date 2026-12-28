"""Exercise the emitted single file in offline Chrome. Run python -B -X utf8 tests/cards.py."""
from pathlib import Path
import sys
import json
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
light = "--light" in sys.argv
target = (root / ("深深-轻量画册.html" if light else "output/画册试读.html" if "--preview" in sys.argv else "深深-卡牌设计册.html")).as_uri()
sizes=[(1440,1020),(390,844),(320,680),(768,1024),(1920,1080)]
sizes=[v for v in sizes if "--width" not in sys.argv or v[0]==int(sys.argv[sys.argv.index("--width")+1])]
assert sizes
args=["--disable-gpu","--renderer-process-limit=1","--enable-low-end-device-mode"]
folder = root / "output" / "playwright"
folder.mkdir(parents=True,exist_ok=True)
catalog = json.loads((root/"design"/"cards.json").read_text(encoding="utf8"))
errors=[]


def layout(page, width):
    assert page.evaluate("""() => document.documentElement.scrollWidth <= innerWidth+1 &&
      [...document.querySelectorAll('button,input,select,textarea')].every(x=>{
          const r=x.getBoundingClientRect();
          return !r.width || x.closest('.scroll-x') || (r.left>=-1 && r.right<=innerWidth+1)
      })"""), (width,page.url)
    assert not errors,errors


def check(page,width):
    page.set_default_timeout(10000)
    page.set_default_navigation_timeout(60000)
    page.on("pageerror",lambda error: errors.append(str(error)))
    page.on("console",lambda msg:errors.append(msg.text[:150]) if msg.type=="error" else None)
    page.on("request",lambda r:errors.append(r.url[:100]) if r.url.startswith(("https:","http:")) else None)
    page.goto(target)
    find=page.locator
    def shot(name):
        if width in (390,1440):
            page.screenshot(path=str(folder/f"shenshen-{name}-{width}.png"))
    def click(action):
        find(f'[data-do="{action}"]').first.click()
    def hand(name):
        find(f'.handcard[data-card="{name}"]').first.click()
    def play(name,mode="hit"):
        hand(name)
        click("act/"+mode)
    def combo(a,b):
        hand(a)
        hand(b)
        click("act/hit")
    def practice(key):
        find("#case").select_option(key)
        expect(find("#case")).to_have_value(key)
        page.wait_for_function("(k)=>location.hash==='#play/'+k",arg=key)
        page.wait_for_function("(k)=>document.querySelector('.notice b')?.innerText===document.querySelector('#case').selectedOptions[0].textContent",arg=key)
    def go(key):
        find(f'nav a[href="#{key}"]').click()
        expect(find("#"+key)).to_be_visible()
    def meter(label,value):
        expect(find(".meter span").filter(has_text=label).locator("strong")).to_have_text(str(value))
    def ready(key):
        return find(f'.entry[data-do="card/{key}"]')

    expect(find(".entry")).to_have_count(93)
    assert find("#egg").evaluate("img=>img.naturalWidth===1672")
    if light:
        assert find("#results img").count()==0
    else:
        assert find("#door").evaluate("img=>img.naturalWidth===1672")
    if width<=680:
        assert find(".paint").bounding_box()["width"]>=find(".hero").bounding_box()["width"]-3
    layout(page,width);shot("book")
    find("#halves").check()
    expect(find(".entry")).to_have_count(32)
    find('[data-type="技能"]').click()
    expect(find(".entry")).to_have_count(15)
    find("#resetFilters").click()
    find("#rarity").select_option("稀有")
    expect(find(".entry")).to_have_count(26)
    find("#cost").select_option("X")
    expect(find(".entry")).to_have_count(1)
    expect(find("#detail h2")).to_have_text("盆盆有响")
    find("#resetFilters").click()
    find("#search").fill("并不存在的空牌")
    expect(find(".entry")).to_have_count(0)
    find("#search").fill("R26")
    ready("R26").click()
    expect(find("#detail h2")).to_have_text("蓝鲸形态")
    layout(page,width)
    click("buddy/B04")
    expect(find("#detail h2")).to_have_text("你先吃")
    click("test/B04")
    expect(find(".notice b")).to_have_text("试用 · 你先吃")
    click("change/B04")
    expect(find('.handcard[data-card="B04"]').first).to_contain_text("7 点格挡")
    practice("half");meter("能量",1)
    layout(page,width);shot("half")
    hand("B01");hand("B02")
    expect(find(".tally")).to_contain_text("格挡 +3")
    click("act/hit");meter("本轮已打",3);meter("格挡",3);meter("能量",0)
    click("end");meter("生命",74);meter("回合",2)
    assert find('.handcard[data-card="T01"]').count()==1
    click("rollback");meter("回合",1)
    click("hp");play("B01");expect(find(".result h2")).to_have_text("收工！")
    click("again");click("intent");click("hp");click("change/B02")
    combo("B01","B02");meter("格挡",4)
    practice("fork")
    play("T01","block");play("B02");play("B04");play("B03")
    meter("本轮已打",12);meter("格挡",12)
    click("intent")
    play("T01","block");play("B03");play("B04");play("T01","block");combo("B01","B02")
    meter("本轮已打",11);meter("格挡",13);meter("来袭",13)
    shot("fork")
    practice("debt")
    play("R13");play("B02");play("B02");click("end");meter("欠账",12)
    play("C13");play("T01","block");meter("欠账",6)
    play("T01","hit");expect(find(".meter span").filter(has_text="欠账")).to_have_count(0)
    practice("think")
    play("R14");expect(find("dialog")).to_be_visible()
    layout(page,width)
    click("close");meter("能量",3)
    click("act/hit");find(".pick").filter(has_text="鱼雷").first.click();click("commit");play("C16")
    meter("能量",3)
    expect(find(".handcard").filter(has_text="刚捞起")).to_have_count(1)
    practice("whale")
    play("T01","block");play("R26");click("end")
    hand("B04");hand("B03");click("full/攻击")
    expect(find(".tally")).to_contain_text("打掉 16 血")
    layout(page,width);shot("whale")
    click("act/hit");meter("本轮已打",16)
    practice("bento");combo("B02","U06")
    find(".pick").filter(has_text="鱼雷").click();click("commit")
    expect(find(".after")).to_contain_text("堆底　鱼雷")
    practice("team");play("R17");combo("B03","B04");expect(find(".result h2")).to_have_text("收工！")
    practice("first");find("#shuffle").click()
    expect(find(".notice")).to_contain_text("种子")
    practice("share");click("asBag");expect(find("#build")).to_be_visible()
    expect(find("#bag .bagline")).to_have_count(18)
    click("promote/0");click("down/0");click("remove/0")
    find("#bagSearch").fill("R26");click("add/R26+")
    expect(find("#bag .bagline")).to_have_count(18)
    layout(page,width)
    find("#build details summary").filter(has_text="用编号保存或导入").click()
    find("#code").fill("INVALID");find("#import").click()
    expect(find("#bag .bagline")).to_have_count(18)
    find("#code").fill("C03 R08+ B01 B02 T01 B03 B04 B02 U01 C02 R02")
    find("#import").click()
    find("#gear summary").click()
    find("#lunch").select_option("")
    find("#extraPair").check()
    find("#rope").check()
    layout(page,width)
    find("#startDeck").click()
    expect(find(".notice b")).to_have_text("我的背包")
    play("R08");expect(find("dialog")).to_be_visible()
    find(".pick").first.click();click("commit")
    find(".pick").first.click();click("commit")
    expect(find("dialog")).not_to_be_visible();meter("可分饭",3)
    go("story");find("#wait").click()
    assert find("#door").evaluate("async img=>{img.loading='eager';await img.decode();return img.naturalWidth===1672}")
    expect(find("#reply")).to_contain_text("尾巴尖")
    find("#yes").click();expect(find("#reply")).to_contain_text("被子")
    find('[data-photo="door"]').click()
    expect(find("dialog.photo img")).to_be_visible()
    page.keyboard.press("Escape");layout(page,width)
    go("notes");find(".notes details summary").last.click();layout(page,width)
    expect(find(".notes")).to_contain_text("810")
    go("book");find("#resetFilters").click()
    if width==1440:
        for c in catalog:
            ready(c["id"]).evaluate("e=>e.click()")
            assert find("#detail h2").inner_text()==c['name']
            assert find("#detail .line1").all_text_contents()==[c['text'],c['plus']]
        print("93 个索引条目与 JSON 匹配",flush=True)
    assert not errors, errors
    print(f"{width}px 离线通过",flush=True)


if __name__=="__main__":
    with sync_playwright() as p:
        browser=p.chromium.launch(channel="chrome",headless=True,args=args)
        for w,h in sizes:
            page=browser.new_page(viewport={"width":w,"height":h},offline=True)
            try:
                check(page,w)
            except Exception:
                page.screenshot(path=str(folder/"cards-last-error.png"))
                print(page.url,errors,flush=True)
                raise
            finally:
                page.close()
        browser.close()
