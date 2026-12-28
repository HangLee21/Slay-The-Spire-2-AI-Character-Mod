"""Check the actual local, self-contained file with the browser network offline."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect


ROOT = Path(__file__).resolve().parents[1]
PAGE = (ROOT / "小寻-井底有人吗.html").as_uri()
OUT = ROOT / "output" / "playwright"
OUT.mkdir(parents=True, exist_ok=True)
sizes = [(320, 740), (390, 844), (768, 1024), (1366, 768), (1920, 1080)]


def run(page, width):
    errors, remote = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: remote.append(r.url) if r.url.startswith(("https:", "http:")) else None)
    page.goto(PAGE)
    assert page.evaluate("""() => document.querySelectorAll('[id]').length === new Set(
        Array.from(document.querySelectorAll('[id]'), el => el.id)).size""")
    page.set_default_timeout(4000)
    pick = page.locator
    click = lambda x: pick("#" + x).click()

    def card(name):
        pick('#hand button[aria-label*="《' + name + '》"]:enabled').first.click()

    def check_fit():
        measurements = page.evaluate("""() => [
          document.documentElement.scrollWidth, window.innerWidth,
          [...document.querySelectorAll('button.card, #bottom, .used, .player, .enemy')].filter(
             n => n.scrollWidth > n.clientWidth + 2).map(n => n.textContent)
        ]""")
        assert measurements[0] <= measurements[1] and not measurements[2], (width, measurements)

    def shot(name):
        if width in (320, 390, 1366):
            page.screenshot(path=str(OUT / f"{width}-{name}.png"))

    def section(name):
        page.evaluate("id => document.getElementById(id).scrollIntoView()", name)

    check_fit()
    shot("hello")
    click("towel")
    expect(pick("#meeting")).to_contain_text("呆毛")
    click("towel")
    expect(pick("#meeting")).to_contain_text("托了一下")
    for scene, text in [("watch", "能按几次"), ("theory", "井哪会敲门"), ("home", "家门口"),
                        ("sea", "购物单"), ("truth", "拽多少下"), ("guess", "我想去")]:
        pick(f'button[data-scene="{scene}"]').click()
        expect(pick("#conversation")).to_contain_text(text)
        check_fit()
        if scene == "home":
            section("voices")
            shot("home")
    click("notebook")
    click("reverse")
    expect(pick("dialog")).to_contain_text("已深度思考")
    shot("book")
    page.keyboard.press("Escape")
    expect(pick("dialog")).not_to_be_visible()
    page.get_by_role("link", name="接过绳头").click()
    expect(pick("#depth")).to_contain_text("可捞")
    shot("play")
    click("info")
    expect(pick("dialog")).to_contain_text("格挡")
    click("close")
    click("bottom")
    expect(pick("#end")).to_be_disabled()
    click("undo")
    expect(pick("#end")).to_be_enabled()
    click("bottom")
    page.keyboard.press("Escape")
    expect(pick("#end")).to_be_enabled()
    click("bottom")
    card("防御")
    expect(pick("#bottom")).to_be_disabled()
    click("deck")
    expect(pick("dialog")).to_contain_text("防御 × 3")
    click("close")
    click("undo")
    click("bottom")
    card("打击")
    card("搭把手")
    expect(pick("#guard")).to_have_text("格挡 10")
    card("借过一下")
    check_fit()
    expect(pick("#energy")).to_have_text("能量 0/3")
    click("end")
    expect(pick("#bottom")).to_be_disabled()
    expect(pick("#bottom")).to_contain_text("空了")
    for _ in range(3):
        card("打击")
    expect(pick("#result")).to_contain_text("第 2 回合")
    expect(pick("#health")).to_have_text("生命 72/72")
    click("undo")
    expect(pick("#after")).not_to_be_visible()
    card("打击")
    for choice, line in [("blue", "三十多颗"), ("white", "门就开了")]:
        click("epilogue")
        click(choice)
        expect(pick("dialog")).to_contain_text(line)
        click("close")
    click("log")
    expect(pick("dialog")).to_contain_text("放下《打击》")
    click("close")
    click("next")
    click("bottom")
    card("防御")
    card("借过一下")
    card("打击")
    expect(pick("#result")).to_contain_text("第 1 回合")
    page.get_by_role("link", name="试试这两张牌").click()
    expect(pick("#room")).to_have_value("echo")
    card("有人吗？")
    expect(pick("#bottom")).to_contain_text("在呢")
    check_fit()
    section("play")
    shot("echo")
    click("undo")
    expect(pick("#bottom")).to_contain_text("搭把手")
    card("有人吗？")
    click("bottom")
    card("防御")
    card("在呢")
    expect(pick("#energy")).to_have_text("能量 3/3")
    expect(pick("#guard")).to_have_text("格挡 13")
    card("借过一下")
    card("打击")
    click("end")
    card("打击")
    card("打击")
    expect(pick("#post")).to_contain_text("没掉一滴血")
    click("reset")
    click("bottom")
    card("防御")
    card("搭把手")
    card("有人吗？")
    click("end")
    expect(pick("#line")).to_contain_text("你也会来找我")
    card("在呢")
    expect(pick("#guard")).to_have_text("格挡 7")
    expect(pick("#energy")).to_have_text("能量 3/3")
    pick("#room").select_option("free")
    click("reset")
    for _ in range(12):
        if pick("#after").is_visible():
            break
        click("end")
    expect(pick("#result")).to_contain_text("先歇一歇")
    click("undo")
    expect(pick("#end")).to_be_visible()
    click("clue")
    click("close")
    section("gallery")
    shot("gallery")
    for key in ("origin", "cover", "s", "d", "p", "h", "q", "r"):
        pick(f'[data-picture="{key}"]').click()
        expect(pick("dialog img")).to_be_visible()
        assert pick("dialog img").evaluate("(img) => img.naturalWidth > 1000"), key
        click("close")
    check_fit()
    assert not errors and not remote, (width, errors, remote)
    print(f"PASS offline {width} px. Dialogue, practice, endings, all eight images.", flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    for w, h in sizes:
        ctx = browser.new_context(viewport={"width": w, "height": h}, offline=True,
                                  reduced_motion="reduce", is_mobile=w <= 390, has_touch=w <= 390)
        run(ctx.new_page(), w)
        ctx.close()
    browser.close()
