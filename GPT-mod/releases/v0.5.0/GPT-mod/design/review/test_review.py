"""离线浏览器回归。用本地 Playwright 和 Chrome 打开已生成的 HTML，不启服务。

运行 python design/review/test_review.py
安装的是 Playwright 自带的 Chromium 时可加 --browser chromium。
"""
import argparse
import hashlib
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
PAGE = "留白-改稿对照.html"


def exercise(page, path):
    url = path.as_uri()
    page.set_default_timeout(5000)
    faults = []
    page.on("pageerror", lambda err: faults.append(str(err)))
    page.on("request", lambda req: faults.append(req.url) if not req.url.startswith("file:") else None)
    page.on("requestfailed", lambda req: faults.append(req.url) if "ERR_FILE_NOT_FOUND" in str(req.failure) else None)
    page.goto(url, wait_until="domcontentloaded")
    find = page.locator
    data = json.loads(find("#artData").text_content())
    edited = [row for row in data if row["changed"]]
    kept = [row for row in data if not row["changed"]]
    original = path.parent / "design/art/compositions-v02.json"
    if original.is_file() or path.parent == ROOT or len(data) >= 92:
        plan = json.loads(original.read_text(encoding="utf-8-sig"))
        ids = [r["id"] for r in plan]
        assert [row["id"] for row in data] == ids and len(set(ids)) == len(ids) == 92
        assert [row["name"] for row in data] == [r["name"] for r in plan]
        assert [row["name"] for row in data[:2]] == ["打击·探爪", "防御·拢翼"]
        assert len(edited) == 50 and len(kept) == 42 and "R26" not in ids
        assert "0.2 版" in find("#counter").inner_text() and "本批 92 张" in find("#counter").inner_text()
        assert "R26" not in find("#artData").text_content()
    assert edited and kept, "需要至少一张改稿和一张保留稿"
    assert find("#list article").count() == len(edited)
    first = edited[0]
    assert find(".sheet .number").first.inner_text() == first["id"]
    assert find(".gallery").get_attribute("href") == "留白-卡面集.html"

    def fit():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert find("dialog").evaluate("d => d.scrollWidth <= d.clientWidth + 1")

    def sizes():
        return find("#stage .frame:visible").evaluate_all(
            "els => els.map(e => [e.clientWidth, e.clientHeight])"
        )

    def pair(ratio=.76):
        boxes = sizes()
        assert len(boxes) == 2 and all(abs(a-b) <= 1 for a, b in zip(*boxes)), boxes
        assert abs(boxes[0][0] * ratio - boxes[0][1]) < 2, boxes

    def thumb_order():
        return find(".thumb").evaluate_all("els => els.map(e => e.dataset.open)")

    # 所有类别互斥，切到全部后保留稿不应再请求一张旧图。
    for group in ("形体", "辨识", "两项", "保留", "全部"):
        find(f'[data-category="{group}"]').click()
        assert find(".sheet").count() == sum(group in ("全部", row["group"]) for row in data)
        assert find(".kept .proof.old").count() == 0
    if len(data) == 92:
        # 右列固定为本批定稿。卡面集重绘同一编号后，旧对照也不能跟着变。
        folders = {row["id"]: row["folder"] for row in data}
        for code in ("C02", "C08", "C15", "U06", "U19", "U31", "R10", "R20", "M02"):
            assert folders[code] == "review/v032"
        for row in data:
            code = row["id"]
            folder = folders[code]
            assert folder in {"cards", "review/v032"}
            file = f"art/{folder}/{code}.png"
            digest = hashlib.sha256((path.parent / file).read_bytes()).hexdigest()[:16]
            assert row["now"] == digest
            assert find(f'.proof.now[data-open="{code}"] img').get_attribute("src") == f"{file}?v={digest}"
            if folder == "review/v032":
                current = path.parent / "art/cards" / f"{code}.png"
                assert digest != hashlib.sha256(current.read_bytes()).hexdigest()[:16]
    # 两张先古牌各有一幅独立的竖画，横卡保留与否不影响竖画的改稿状态。
    tall = {row["id"]: row["tall"] for row in data if row.get("tall")}
    if len(data) == 92:
        assert set(tall) == {"A01", "A02"}
    if tall:
        assert {k: t["changed"] for k, t in tall.items()} == {"A01": True, "A02": False}
        assert find("#tallCount").inner_text() == "另有 2 张先古竖画，改稿 1 张"
        assert find(".portraitLink").count() == 2

        def portrait(code):
            art = tall[code]
            assert find("#detail").get_attribute("data-shape") == "tall"
            assert find("#detailTitle .number").inner_text() == code
            assert find(".go").get_attribute("href") == "留白-卡面集.html#" + code
            assert all(art[k] in find(".detailNotes .notes").text_content() for k in ("problem", "solution"))
            expected = []
            for version in (["old", "now"] if art["changed"] else ["now"]):
                directory = "art/review/v02/ancient" if version == "old" else "art/ancient"
                file = f"{directory}/{code}.png"
                digest = hashlib.sha256((path.parent / file).read_bytes()).hexdigest()[:16]
                assert art[version] == digest
                expected.append(f"{file}?v={digest}")
            assert find("#stage img").evaluate_all("els => els.map(e => e.getAttribute('src'))") == expected
            page.wait_for_function("Array.from(document.querySelectorAll('#stage img')).every(i => i.complete && i.naturalWidth > 0)")
            if art["changed"]:
                pair(art["h"] / art["w"])
            else:
                assert len(sizes()) == 1 and not find("[data-mode-button]").count()
                assert find("#tip").inner_text() == "保留原画"
            fit()

        find('[data-tall="A01"]').click()
        portrait("A01")
        find('[data-plate="old"]').click()
        old = sizes()
        find('[data-plate="old"]').click()
        assert len(old) == 1 and old == sizes() and find("#stage").get_attribute("data-mode") == "now"
        page.keyboard.press("ArrowRight")
        portrait("A02")
        find('[data-format="wide"]').click()
        assert find("#detail").get_attribute("data-shape") == "wide"
        assert not find('#stage img[src*="ancient/"]').count()
        find('[data-format="tall"]').click()
        portrait("A02")
        find('[data-step="1"]').click()
        portrait("A01")
        find("#closeDetail").click()
        find('[data-tall="A02"]').click()
        portrait("A02")
        find("#closeDetail").click()
        for width in (320, 390, 1440):
            page.set_viewport_size({"width":width, "height":844})
            find("#tallJump").click()
            portrait("A01")
            find('[data-mode-button="now"]').click()
            fit()
            find("#closeDetail").click()
        find('[data-tab="small"]').click()
        assert not find('#tallJump').is_visible()
        for edition in ("now", "old"):
            find(f'[data-edition="{edition}"]').click()
            assert thumb_order() == [row["id"] for row in data]
            assert not find('#list img[src*="ancient/"]').count()
            assert not find("#list").inner_text().strip()
        find('[data-tab="sheets"]').click()
    else:
        assert not find('#tallJump').is_visible()
    find("#kind").select_option(first["type"])
    assert find(".sheet").count() == sum(row["type"] == first["type"] for row in data)
    find("#query").fill("不存在的牌名")
    find("#clear").click()
    find("#query").fill(first["id"].lower())
    assert find(".sheet").count() == 1
    find("#query").fill("")
    find('[data-category="已改"]').click()
    find(".large").first.click()
    pair()
    assert find(".go").get_attribute("href") == "留白-卡面集.html#" + first["id"]
    assert find(".sideBySide").evaluate_all("links => links.map(a => a.getAttribute('href'))") == [
        "留白-卡面集.html#" + first["id"] + "-" + other for other in first["compare"]
    ]
    if first["compare"] and (path.parent / "留白-卡面集.html").exists():
        with page.expect_popup() as opened:
            find(".sideBySide").first.click()
        other_page = opened.value
        other_page.set_default_timeout(7000)
        other_page.locator(".big-art").first.wait_for()
        assert other_page.locator(".big-art").evaluate_all("buttons=>buttons.map(b => b.dataset.pairview)") == [
            first["id"], first["compare"][0]
        ]
        assert other_page.locator(".big-art img").evaluate_all(
            "imgs => Promise.all(imgs.map(async im => {await im.decode();return im.naturalWidth>0})).then(ok=>ok.every(Boolean))"
        )
        other_page.close()
        assert find("#detail").is_visible()
    find('[data-plate="old"]').click()
    original = sizes()
    assert len(original) == 1 and original[0][0] > 0
    find('[data-plate="old"]').click()
    assert find("#stage").get_attribute("data-mode") == "now" and original == sizes()
    if len(edited) > 1:
        page.keyboard.press("ArrowRight")
        assert find("#detailTitle .number").inner_text() == edited[1]["id"]
    page.keyboard.press("Escape")
    assert not find("#detail").is_visible()

    shared = next(row for row in edited if row["compare"])
    peer = shared["compare"][0]
    find(f'.sheet [data-from="{shared["id"]}"][data-open="{peer}"]').click()
    assert find("#detailTitle .number").inner_text() == peer
    find("#closeDetail").click()
    find(f'.sheet [data-subset="{shared["id"]}"]').click()
    assert set(thumb_order()) == {shared["id"], *shared["compare"]}
    assert not find("#list").inner_text().strip()
    find("#shuffle").click()
    order = thumb_order()
    find('[data-edition="old"]').click()
    assert order == thumb_order()
    for row in data:
        if row["id"] in order:
            src = find(f'.thumb[data-open="{row["id"]}"] img').get_attribute("src")
            assert ("art/review/v02/" in src) == row["changed"]
    find("#names").check()
    assert all(row["name"] in find("#list").inner_text() for row in data if row["id"] in order)
    find("#exitSubset").click()
    assert find(".sheet").count() == len(edited)
    find('[data-tab="small"]').click()
    assert not find("#list").inner_text().strip()
    for width in ("64", "96", "128"):
        find("#size").select_option(width)
        assert find(".thumb").first.bounding_box()["width"] == int(width)
    find(".thumb").first.click()
    assert find("#detailTitle .number").inner_text() == first["id"]
    find("#closeDetail").click()
    find('[data-tab="sheets"]').click()

    for width in (320, 390, 768, 1024, 1440):
        page.set_viewport_size({"width":width, "height":844})
        fit()
        find(".large").first.click()
        fit()
        pair()
        find('[data-mode-button="now"]').click()
        fit()
        find("#closeDetail").click()
    page.set_viewport_size({"width":390, "height":844})
    find("#mobileGroup").select_option("保留")
    assert find(".sheet").count() == len(kept)
    find(".large").first.click()
    assert len(sizes()) == 1 and find("[data-mode-button]").count() == 0
    find("#closeDetail").click()
    page.goto(url + "#" + first["id"])
    find("#detailTitle").wait_for()
    assert find("#detailTitle .number").inner_text() == first["id"]
    if tall:
        page.goto(url + "#A01-tall")
        find('#detail[data-shape="tall"]').wait_for()
        portrait("A01")
    assert not find(".missing").count() and not faults, faults
    print(f"浏览器离线检查通过。卡面 {len(data)} 张，改稿 {len(edited)} 张，保留 {len(kept)} 张。")
    if tall:
        print("先古竖画单独计数、三幅图片指纹、新旧稿切换和小图隔离检查通过。")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--browser", choices=["chrome", "chromium", "msedge"], default="chrome")
    args = parser.parse_args()
    from playwright.sync_api import sync_playwright
    with sync_playwright() as api:
        browser = api.chromium.launch(channel=args.browser if args.browser != "chromium" else None)
        try:
            page = browser.new_page(offline=True, viewport={"width":1440, "height":900})
            exercise(page, (args.root / PAGE).resolve())
        finally:
            browser.close()


if __name__ == "__main__":
    main()
