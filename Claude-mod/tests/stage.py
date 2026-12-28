"""Offline theatre acceptance. Standalone HTML, local images, no game or network."""
from hashlib import sha256
import json
import argparse
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
import runpy
import shutil
import tempfile

ROOT=Path(__file__).resolve().parents[1]
stage=runpy.run_path(str(ROOT/'tools/stage.py'))
data=stage['data']
NATIVE=stage['NATIVE']
OUT=ROOT/'output/qa'
SOURCE=stage['OUT']
OUT.mkdir(exist_ok=True,parents=True)
FLAGS=['--disable-gpu','--disable-accelerated-2d-canvas','--disable-dev-shm-usage',
       '--force-color-profile=srgb','--renderer-process-limit=1','--disable-software-rasterizer']
SIZES=[(1366,768),(390,844),(320,568),(768,1024),(844,390),(1920,800)]


def check_art():
    log={}
    for record in sorted((ROOT/'art/prompts').glob('舞台-*.json')):
        for row in data(record):
            assert row['id'] not in log and row['file']=='art/'+str(stage['ASSETS'][row['id']].relative_to(ROOT/'art').as_posix())
            assert row['steps'][-1]['saved']==row['file'],row['id']
            for item in row['steps']:
                assert item['prompt'].strip()
                for ref in [item['saved'],*item.get('referenced_image_paths',[])]:
                    assert (ROOT/ref).is_file(),ref
            log[row['id']]=row
    assert log.keys()==set(stage['ASSETS'])-{'portrait'}
    hashes=set()
    for key,row in log.items():
        source=ROOT/row['file']
        hashes.add(sha256(source.read_bytes()).hexdigest())
        with Image.open(source) as raw,Image.open(stage['CACHE']/(key+'.webp')) as copy:
            assert raw.size==copy.size,key
            if key in stage['GROUPS']['rig'].split():assert raw.size==(1254,1254)
            if row['steps'][-1]['transparent_background']:
                assert raw.mode==copy.mode=='RGBA',key
                a=raw.getchannel('A')
                low,high=a.getextrema()
                # Both shop cels peak at 254. Every byte must match, including the fringe.
                assert low==0 and high>=250 and a.tobytes()==copy.getchannel('A').tobytes(),key
                # The bust is cut at the bottom of the frame in the selection button.
                check_rows=(0,) if key=='select' else (0,raw.height-1)
                assert all(a.getpixel((x,y))<=8 for x in (0,raw.width-1) for y in check_rows),key
                if key=='select':
                    assert a.getpixel((raw.width//2,raw.height-1))>200
    assert len(hashes)==len(log)
    score=data(NATIVE/'score.json')
    for sheet,x,y,w,h,px,py in score['regions'].values():
        assert sheet in stage['ASSETS']
        assert 0<=x<px<x+w<=1254 and 0<=y<py<y+h<=1254,sheet
    for key,cue in data(NATIVE/'tea.json').items():
        steps=cue['poses']
        assert steps[0][0]==0 and steps[-1][1]=='idle'
        assert all(a[0]<b[0] for a,b in zip(steps,steps[1:]))
        assert cue['key'] in log and all(p=='idle' or 'select-'+p in log for _,p in steps),key
    stage['verify']()
    print('SCENE_ART_OK',len(hashes),'new originals, 24 pivots, matching alpha, local assets',flush=True)


def checks(browser, url, width, height):
    mobile=width<900
    page=browser.new_page(viewport={'width':width,'height':height},is_mobile=mobile,has_touch=mobile,
        offline=True,device_scale_factor=1)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:300]))
    page.on('request',lambda r:errors.append('External: '+r.url[:80])
            if not r.url.startswith((url,'data:','blob:')) else None)
    page.on('console',lambda msg:errors.append(msg.text[:180]) if msg.type=='error' else None)
    page.set_default_timeout(12000)
    page.set_default_navigation_timeout(90000)
    page.goto(url+'?film')
    page.locator('#wait').wait_for(state='hidden',timeout=60000)
    def state():return page.evaluate('teaStage.state()')
    def click(sel):
        loc=page.locator(sel)
        if mobile:loc.tap()
        else:loc.click()
    def tick(ms):page.evaluate('ms=>teaStage.next(ms)',ms)
    def shot(name):
        page.screenshot(path=OUT/f'现场-{width}-{name}.png',timeout=40000)
    def verify_layout():
        issues=page.evaluate("""()=>{
            let issues=[];
            if(W!==innerWidth||H!==innerHeight||document.body.scrollWidth>W)issues.push(['viewport',W,H,innerWidth,innerHeight]);
            for(const e of document.querySelectorAll('button,.invitation h1,.sceneText h2,.line,.sceneText p')){
              const b=e.getBoundingClientRect(),c=getComputedStyle(e);
              if(e.closest('[hidden]')||b.width<2||c.visibility==='hidden'||e.matches('.hit'))continue;
              if(b.left<-.1||b.right>W+.1||b.top<-.1||b.bottom>H+.1||e.scrollWidth>e.clientWidth+3)
                  issues.push([e.id||e.textContent,b.x,b.y,b.width,b.height,e.scrollWidth,e.clientWidth]);
              if(e.matches('button:enabled')&&!e.contains(document.elementFromPoint(b.x+b.width*.5,b.y+b.height*.5)))
                  issues.push(['covered',e.id||e.textContent]);
            }
            if(room==='arrival'&&bg.x+bg.w<W-.01)issues.push(['incomplete hero',bg]);
            return issues;
        }""")
        assert not issues,(width,state()['room'],issues)
    try:
        assert state()['ready'] and state()['room']=='arrival'
        assert page.evaluate('Object.keys(sprites).length')==44
        verify_layout()
        click('[data-target="face"]');tick(560)
        assert state()['form']=='fan'
        shot('藏脸')
        click('[data-target="face"]')
        assert state()['greeting']=='again'
        for key in ['tea','chair','flower']:
            click('[data-target="'+key+'"]');tick(540)
            assert state()['greeting']==key,(key,state())
            if key=='tea':assert state()['form']=='sip'
        for n in (1,2,0):
            click('[data-target="watch"]')
            assert state()['ticks']==n
            tick(351)
        tick(591)
        assert state()['form']=='listen' and state()['greeting']=='chime'
        verify_layout()
        click('#depart');tick(476)
        assert state()['room']=='battle' and state()['curtain']
        tick(482)
        verify_layout()
        for i,key in enumerate(['Attack','Guard','Cast','PowerUp','Seal','Nightingale']):
            click('[data-act="'+key+'"]')
            if key=='Nightingale':
                assert page.evaluate('actor.pose[0][2][6]===0'), 'Early wing'
            tick(190)
            assert state()['move']==state()['pose']==key
            if key=='Attack':
                shot('扇尖')
                point=page.evaluate('()=>{const [u,v]=bird(190,"Attack");return [u-actor.pose[1],v-actor.pose[2]]}')
                assert point[0]>=-1.8 and abs(point[1])<3,point
            if key=='Seal':
                verify_layout()
                tick(385);shot('退信')
            tick(256)
        assert state()['night']
        shot('展翼')
        click('[data-act="Attack"]');tick(202)
        click('[data-act="Guard"]');tick(20)
        assert state()['night'] and state()['pose']=='Guard'
        click('#pokeBird');tick(100)
        assert state()['pose']=='Hit'
        click('[data-act="Dead"]');tick(920)
        assert state()['down'] and state()['pose']=='Dead'
        assert page.locator('#deck button:enabled').count()==0
        click('[data-act="Revive"]');tick(734)
        assert not state()['down'] and state()['pose']=='Idle'
        click('[data-act="Win"]');tick(512)
        click('[data-act="Relaxed"]');tick(1121)
        click('#reset')
        assert not state()['night']
        click('#rate');assert state()['rate']==.5
        click('#playAll');tick(9510)
        assert state()['night'] and state()['reel']!=None
        click('#playAll');assert state()['reel']==None
        click('#pauseIt');assert not state()['running']
        click('#pauseIt');assert state()['running']
        click('#hideIt');assert state()['clean']
        click('#backToUI');assert not state()['clean']
        click('[data-room="journey"]');verify_layout()
        click('#interact');tick(300);shot('营火')
        click('[data-place="shop"]');click('#interact');tick(350)
        assert state()['place']=='shop'
        click('[data-place="hands"]')
        assert state()['hand']=='point'
        verify_layout()
        for key in ['rock','paper','scissors']:
            click('[data-hand="'+key+'"]');tick(350)
            assert state()['guest']==key
            verify_layout()
        click('[data-place="map"]')
        for n in [1,2,3,0]:
            click('#interact');assert state()['thing']==n
        click('[data-room="feelings"]')
        verify_layout()
        for key in ['calm','shy','alarm','stamp','sleep','joy']:
            click('[data-mood="'+key+'"]');tick(511)
            assert state()['mood']==key
            verify_layout()
        shot('偷笑')
        click('#expressionNext')
        assert state()['mood']=='calm'
        page.keyboard.press('Escape')
        assert state()['room']=='arrival'
        click('#preview');tick(16730)
        assert state()['demo'] and state()['night']
        tick(9230)
        assert state()['place']=='hands'
        tick(4880)
        assert state()['room']=='feelings'
        tick(7140)
        assert state()['room']=='arrival'
        assert not errors,errors
        print(f'REHEARSAL_E2E_OK {width}x{height} touch={mobile}',flush=True)
    finally:
        page.close()

def test_live(browser,url):
    # Real rAF, genuine pointer events, no film time driver.
    page=browser.new_page(viewport={'width':1280,'height':720},offline=True)
    problems=[]
    page.on('pageerror',lambda e:problems.append(str(e)[:200]))
    page.set_default_timeout(60000)
    try:
        page.goto(url+'#arrival')
        page.locator('#wait').wait_for(state='hidden')
        page.mouse.move(175,625)
        page.wait_for_timeout(360)
        assert page.evaluate('arrival.x<-.65 && arrival.y>.1')
        page.locator('#pauseIt').click()
        at=page.evaluate('teaStage.state().now')
        page.wait_for_timeout(180)
        assert at==page.evaluate('teaStage.state().now')
        page.locator('#pauseIt').click()
        page.locator('[data-room="battle"]').click()
        page.keyboard.press('6')
        page.wait_for_timeout(260)
        assert page.evaluate('teaStage.state().night && teaStage.state().at>0')
        page.keyboard.press('h')
        assert page.evaluate('teaStage.state().clean')
        page.keyboard.press('Escape')
        assert not page.evaluate('teaStage.state().clean')
        page.keyboard.press('Escape')
        assert page.evaluate('teaStage.state().room')=='arrival'
        assert not problems,problems
        print('LIVE_CLOCK_OK real time, gaze, pause, keys, restore',flush=True)
    finally:
        page.close()


if __name__=='__main__':
    options=argparse.ArgumentParser()
    options.add_argument('--width',type=int,choices=[w for w,h in SIZES])
    choice=options.parse_args()
    check_art()
    with tempfile.TemporaryDirectory(dir=OUT,prefix='solo-') as folder,sync_playwright() as p:
        target=Path(folder)/'带走这一份.html'
        shutil.copyfile(SOURCE,target)
        url=target.as_uri()
        browser=p.chromium.launch(channel='chrome',headless=True,args=FLAGS,timeout=110000)
        try:
            for w,h in SIZES:
                if choice.width in (None,w):checks(browser,url,w,h)
            if choice.width in (None,1366):test_live(browser,url)
        finally:
            browser.close()
