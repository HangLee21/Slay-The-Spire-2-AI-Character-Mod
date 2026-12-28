"""Headless local smoke/E2E checks. No server, sign-in, downloads or external traffic."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output'/'qa'
OUT.mkdir(exist_ok=True,parents=True)
FILE=(ROOT/'Claude大小姐-随身设计稿.html').resolve().as_uri()
cards=json.loads((ROOT/'design/卡牌设计稿.json').read_text(encoding='utf8'))
album=json.loads((ROOT/'art/album.json').read_text(encoding='utf8'))
guide=json.loads((ROOT/'art/reading.json').read_text(encoding='utf8'))
featured=[key for key in guide['featured'] if any(k['id']==key for k in album)]
names={c['id']:c['name'] for c in cards}
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True)
    for w,h in [(1366,880),(390,844),(320,720),(768,1024)]:
        page=browser.new_page(viewport={'width':w,'height':h},is_mobile=w<800,has_touch=w<800,offline=True,
            reduced_motion="reduce",device_scale_factor=1)
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.on('request',lambda req:errors.append('external '+req.url[:120]) if req.url.startswith(('http:','https:')) else None)
        page.on('console',lambda msg:errors.append(msg.text[:200]) if msg.type=='error' else None)
        page.set_default_timeout(20000)
        page.set_default_navigation_timeout(50000)
        page.goto(FILE,wait_until='load')
        assert not errors,errors
        def click(sel):page.locator(sel).first.click()
        def view(sel):return page.locator(sel).inner_text()
        def snapshot(sel,label):
            el=page.locator(sel)
            el.scroll_into_view_if_needed()
            el.screenshot(path=OUT/f'{label}-{w}.png',animations='disabled')
        def fits():
            assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'),w
        def play(key):click(f'#inhand [data-id="{key}"]')
        def count(n):
            assert page.locator('#records details:visible').count()==n,(n,view('#count'))
        assert page.locator('#board').is_visible()
        count(93)
        def checkArt():
            assert page.locator('.proof').count()==len(album)
            page.locator('#album').scroll_into_view_if_needed()
            page.evaluate("""async () => {
                const images=[...document.querySelectorAll('#album img, #inhand .handArt')];
                for (const img of images) img.loading='eager';
                for (let i=0;i<images.length;i+=6)await Promise.all(images.slice(i,i+6).map(img=>img.decode()));
            }""")
            assert page.eval_on_selector_all('#album img',"""imgs=>imgs.every(img=>
                img.complete && img.naturalHeight>=1000 &&
                Math.abs(img.naturalWidth/img.naturalHeight-25/19)<0.005)""")
            assert page.locator('#records .openart').count()==len(album)
            assert page.locator('#inhand .handArt').count()==3
            assert page.eval_on_selector_all('#inhand img','els=>els.every(el=>el.src===document.getElementById("plate-"+el.dataset.plate).src)')
            def state():
                return [page.locator(el).text_content() for el in ['#player','#decision','#inhand','#latest']]
            initial=state()
            for visible in (False,True):
                click('#cardArtSwitch')
                assert page.locator('#inhand .handArt').count()==(3 if visible else 0)
                assert state()==initial
                assert page.locator('#cardArtSwitch').get_attribute('aria-pressed')==str(visible).lower()
            if w in [1366,390]:
                page.mouse.move(0,0)
                snapshot('#album','album')
            def gallery():
                return page.eval_on_selector_all('#proofs .proof:not([hidden])','els=>els.map(el=>el.dataset.art)')
            assert gallery()==featured
            click('[data-shelf="pairs"]')
            chapters=[(a,b,title) for a,b,title in guide['pairs'] if {a,b} <= {r['id'] for r in album}]
            assert gallery()==[k for a,b,_ in chapters for k in [a,b]]
            assert page.locator('#proofs .diptych h3').all_text_contents()==[t for _,_,t in chapters]
            fits()
            a,b,_=chapters[0]
            click('#proofs .diptych .proof')
            assert view('#folioName')==names[a]
            click('#nextPlate')
            assert view('#folioName')==names[b]
            click('#opposite')
            assert view('#folioName')==names[a]
            click('#closeArt')
            click('[data-shelf="new"]')
            assert not page.locator('.diptych').count()
            assert gallery()==[row['id'] for row in album if row.get('batch')==3]
            for pool in ['B','C','U','R','M','T','A']:
                expected=[c['id'] for c in cards if c['id'].startswith(pool) and any(a['id']==c['id'] for a in album)]
                if expected:
                    page.select_option('#artPool',pool)
                    assert gallery()==expected,(pool,gallery())
                    fits()
            for term in ('u17','First impressions','《下马威》'):
                page.fill('#artSearch',term)
                assert gallery()==['U17']
            click('#album [data-art="U17"]')
            assert view('#folioName')==names['U17']
            click('#opposite')
            assert view('#folioName')==names['C04']
            click('#opposite')
            assert view('#folioName')==names['U17']
            click('#closeArt')
            assert gallery()==['U17']
            page.fill('#artSearch','∅')
            assert gallery()==[] and page.locator('#noPrint').is_visible()
            click('#allPrints')
            assert gallery()==[row['id'] for row in album]
            click('#morePrints')
            assert gallery()==featured
            click('[data-shelf="all"]')
            click('#album [data-art="R26"]')
            assert view('#folioName')=='夜莺形态' and page.locator('#versionArt').is_hidden()
            if w in [1366,390]:snapshot('#folio','form')
            page.keyboard.press('ArrowLeft')
            assert view('#folioName')==names[album[-1]['id']]
            page.keyboard.press('ArrowRight')
            for row in (album if w==1366 else album[:6]):
                key=row['id']
                assert view('#folioName')==names[key]
                assert page.locator('#tryPlate').get_attribute('data-try')==key
                def mainImage():
                    return page.eval_on_selector('#folioImage',f'img=>img.src===document.getElementById("plate-{key}").src')
                assert mainImage() and page.locator('#folioImage').get_attribute('alt')==row['caption']
                assert page.eval_on_selector('#folio','el=>el.scrollWidth<=el.clientWidth+1')
                if key=='R13' and w in [1366,390]:snapshot('#folio','seal')
                if 'alternative' in row:
                    click('#versionArt')
                    assert not mainImage()
                    assert page.locator('#folioImage').get_attribute('alt')==row['alternative']['caption']
                    assert page.eval_on_selector('#folioImage','async img=>{await img.decode();return img.naturalHeight>=1000}')
                    click('#versionArt')
                    assert mainImage()
                else:
                    assert page.locator('#versionArt').is_hidden()
                click('#nextPlate')
            page.keyboard.press('Escape')
            assert not page.locator('#folio').is_visible()
            assert initial==state()
            fits()
        checkArt()
        def checkBadges():
            assert page.locator('#emblems img').count()==25
            assert page.locator('#keepsakes .item-art').count()==6
            assert page.locator('#auras [data-badge="R26"]').count()==1
            page.evaluate("""async () => {
                const emblems=[...document.querySelectorAll('#emblems img')];
                for(const im of emblems){im.loading="eager";await im.decode()}
            }""")
            assert page.eval_on_selector_all('#emblems img','els=>els.every(el=>el.naturalWidth>=256&&el.naturalWidth===el.naturalHeight)')
            assert page.eval_on_selector_all('[data-badge]','els=>els.every(el=>el.src===document.getElementById("icon-"+el.dataset.badge).src)')
            click('#emblems a[href="#item-L03"]')
            assert page.locator('#item-L03[open]').count()==1
            click('#item-L03 summary')
            click('#emblems [data-art="R26"]')
            assert view('#folioName')=='夜莺形态'
            click('#closeArt')
            click('#emblems [data-art="A02"]')
            assert view('#folioName')==names['A02']
            click('#closeArt')
            if w in (1366,390):snapshot('#iconbook','emblems')
        checkBadges()
        fits()
        if w in [1366,390]:
            snapshot('#night','night')
            snapshot('#play','play')
            snapshot('#changes','balance')
        assert '20 格挡' in view('#player') and '多抽 4 张' in view('#decision')
        assert '26 血' in view('#enemies')
        play('B01')
        assert '20 血' in view('#enemies') and '多抽 2 张' in view('#decision')
        click('#back')
        assert '26 血' in view('#enemies')
        click('#forward')
        assert '20 血' in view('#enemies')
        click('#back')
        click('#endturn')
        assert '21 血' in view('#enemies')
        assert page.locator('#inhand button').count()==9
        assert page.locator('#forward').is_disabled()
        fits()
        click('#rewind')
        assert '70 / 70' in view('#player') and '夜莺形态' in view('#inhand')
        play('R26');click('#endturn');play('B04');play('R05')
        assert '多抽 4 张' in view('#decision')
        click('#kit summary');click('#boost')
        assert '夜莺 8' in view('#auras')
        page.select_option('#pickWatch','L02')
        assert '先古' in view('#auras') and '请回借一刻' in view('#latest')
        assert page.locator('#auras [data-badge="L02"]').count()==1
        assert page.locator('#vials [data-badge]').count()==2
        click('[data-vial="P02"] [data-badge="P02"]')
        assert page.locator('#vials [data-badge]').count()==1
        assert '32 格挡' in view('#player')
        click('#back')
        assert '20 格挡' in view('#player')
        click('#kit summary')
        for value in ['guest','twice','red','return','dance','starter','deckrush','deckguest','deckwait','deckchain','song']:
            page.select_option('#scene',value)
            assert page.locator('#inhand button').count()>=3
            if len(album)==len(cards) or value in ('guest','red','return','starter','song'):
                assert page.locator('#inhand button').count()==page.locator('#inhand img.handArt').count()
            if value=='guest':
                for k in ['C14','B02','B01']:play(k)
                assert '请回别关门' in view('#latest') and '固定格挡 4' in view('#latest')
            if value=='twice':
                for k in ['R24+','C01','R05','B01']:play(k)
                assert '掌声格挡 5' in view('#latest') and '19 格挡' in view('#player')
            if value=='red':
                click('[data-foe="1"]');play('C08');play('R13')
                assert '退回自身' in view('#enemies') and '座签' in view('#inhand')
                assert page.locator('#enemies [data-badge="R13"]').count()==1
                assert page.locator('#enemies [data-foe="1"] [data-badge="R13"]').count()==1
                assert page.locator('[data-id="T01"] img[data-plate="T01"]').count()==1
                assert '白瓷茶壶 收回 4' in view('#decision') and '受到虚弱 2' in view('#decision')
                click('#endturn')
                assert '20 血' in view('[data-foe="1"]') and '退回自身' not in view('#enemies')
                assert not page.locator('#enemies [data-badge="R13"]').count()
                assert '护甲 4' in view('#enemies') and '虚弱 2' in view('#auras') and '68 / 70' in view('#player')
                click('#back');click('#back')
                click('[data-foe="0"]');play('R13')
                assert '黑瓷茶壶 收回 9' in view('#decision') and '虚弱 2' in view('#decision') and '不掉血' in view('#decision')
                if w in (1366,390):snapshot('#play','red')
                click('#endturn')
                assert '18 血' in view('[data-foe="0"]') and '退信回执' in view('#latest') and '70 / 70' in view('#player')
            if value=='return':
                assert '保留' in view('[data-id="R13+"]')
                play('R13+')
                assert '会落空' in view('#decision')
                click('#back');click('#endturn')
                assert '6 × 3' in view('#enemies') and '3 费' in view('[data-id="R13+"]')
                play('R13+')
                assert '挡住 8，掉 10 血，易伤 2' in view('#decision')
                if w in (1366,390):snapshot('#play','notary')
                click('#endturn')
                assert '78 血' in view('#enemies') and '易伤 1' in view('#enemies') and '70 / 70' in view('#player')
            if value=='dance':
                click('[data-foe="1"]');play('R19')
                assert '虚弱 2' in view('[data-foe="0"]') and '易伤 2' in view('[data-foe="1"]')
            if value=='starter':
                play('B04');play('B03')
                assert '15 血' in view('#enemies') and '6 格挡' in view('#player')
            if value=='deckchain':
                click('#kit summary')
                now=view('#inhand')
                click('#shuffle')
                assert view('#inhand')!=now
                click('#kit summary')
            fits()
        click('nav [href="#gold"]')
        if w in (1366,390):snapshot('#gold','letter')
        click('#versus summary')
        def bars():return page.locator('#versus .comparebar b').all_text_contents()
        assert bars()==['40','39','50']
        page.locator('#postArmor').press('ArrowRight')
        assert bars()==['39','39','50'] and '持平' in view('#verdict')
        page.locator('#postArmor').press('Home')
        page.locator('#postHit').fill('18');page.locator('#postArmor').fill('8')
        assert bars()==['10','39','50']
        fits()
        if w in (1366,390):snapshot('#versus','comparison')
        click('#postStrike')
        assert bars()==['10','33','44']
        page.locator('#postArmor').press('End')
        assert bars()==['0','33','44']
        click('#versus summary')
        for sid in ['red','return']:
            click('[data-scene="'+sid+'"]')
            assert page.locator('#scene').input_value()==sid
            click('#returnCard')
            assert page.url.endswith('#gold')
        click('[data-filter="rule"]');count(37)
        page.select_option('#revision','name');count(2)
        page.select_option('#revision','wait');count(12)
        click('#clear')
        page.fill('#q','夜莺形态')
        assert page.locator('#R26').is_visible()
        page.fill('#q','suspended');count(1)
        click('#R13 summary');click('#R13 .more a')
        assert page.locator('#C08[open]').count()==1
        click('#R13 [data-try]')
        assert page.locator('#scene').input_value()=='red'
        click('#returnCard')
        assert page.url.endswith('#R13')
        click('#clear')
        page.select_option('#kind','R');count(26)
        click('#R26 summary');fits()
        if w in (1366,390):snapshot('#R26','card')
        click('#R26 [data-try]')
        assert '夜莺形态' in view('#inhand')
        click('#returnCard')
        assert page.url.endswith('#R26')
        click('#clear')
        click('#C19 summary');click('#C19 [data-try]')
        assert '撤碟' in view('#inhand')
        play('C16');play('C19')
        assert '收签' in view('#latest')
        click('#history summary')
        assert '座签' in view('#piles')
        fits()
        assert not errors,errors
        for sid in ['red','return']:
            page.goto(FILE+'#'+sid,wait_until='load')
            page.reload(wait_until='load')
            assert page.locator('#scene').input_value()==sid
            assert page.locator('#play').bounding_box()['y']<100
            assert not errors,errors
        click('[data-shelf="all"]')
        for key in (list(row['id'] for row in album) if w==1366 else ['R13','R26','T01','U25']):
            click(f'#album [data-art="{key}"]')
            click('#tryPlate')
            assert page.url.endswith('#play') and page.locator('#folio').is_hidden()
            assert page.locator(f'#inhand button[data-id="{key}"] img[data-plate="{key}"]').count()>=1,key
            if any(c['id']==key and c['type']=='能力' for c in cards):
                play(key)
                assert page.locator(f'#auras [data-badge="{key}"]').count()>=1,key
                assert page.eval_on_selector('#auras [data-badge="'+key+'"]','el=>el.src===document.getElementById("icon-"+el.dataset.badge).src'),key
            assert page.locator('#returnCard').get_attribute('href')=='#art-'+key
            click('#returnCard')
            page.locator('#folio').wait_for(state='visible')
            assert view('#folioName')==names[key]
            click('#closeArt')
            page.wait_for_function('location.hash==="#album"')
        page.goto(FILE+'#art-R13',wait_until='load')
        assert view('#folioName')=='SUSPENDED' and page.locator('#folio').is_visible()
        click('#nextPlate')
        assert page.url.endswith('#art-T01') and view('#folioName')=='座签'
        page.keyboard.press('Escape')
        page.wait_for_function('location.hash==="#album"')
        assert not errors,errors
        print('OFFLINE_READER_OK',w,h)
        page.close()
    browser.close()
