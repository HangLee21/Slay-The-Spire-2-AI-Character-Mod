"""Record the actual offline performance frame by frame, without opening the game."""
import argparse
from collections import Counter
from hashlib import file_digest
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'output'
HTML = ROOT/'Claude大小姐-初见.html'
FILM = OUT/'Claude大小姐-橙花赴约.mp4'
FLAGS = ['--disable-gpu', '--disable-accelerated-2d-canvas', '--disable-dev-shm-usage',
         '--force-color-profile=srgb', '--renderer-process-limit=1', '--disable-software-rasterizer']
PRINTS = {'初见':500,'藏脸':1680,'赴约':9020,'打击':11290,'防御':12363,'怀表':13445,
          '退信':14553,'展翼':16768,'营火':21950,'商店':24200,'猜拳':26567,'表情':31490}


def filehash(path):
    with path.open('rb') as source:
        return file_digest(source,'sha256').hexdigest()


def run(width, rate, photos_only, binary):
    height=width*9//16
    assert width%32==0 and rate in [25,30,50,60]
    if not binary:
        binary=shutil.which('ffmpeg')
    if not binary:
        import imageio_ffmpeg
        binary=imageio_ffmpeg.get_ffmpeg_exe()
    digest=filehash(HTML)
    screens=OUT/'初见'
    screens.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pk, tempfile.TemporaryDirectory(prefix='film-', dir=OUT/'qa') as tmp:
        browser=pk.chromium.launch(channel='chrome', headless=True, args=FLAGS,timeout=110000)
        page=browser.new_page(viewport={'width':width,'height':height}, device_scale_factor=1, offline=True)
        problems=[]
        page.on('pageerror',lambda e:problems.append(str(e)[:140]))
        page.on('request',lambda r:problems.append(r.url[:100]) if r.url.startswith(('http:','https:')) else None)
        page.set_default_timeout(85000)
        page.goto(HTML.resolve().as_uri()+'?film')
        page.locator('#wait').wait_for(state='hidden')
        page.evaluate('document.fonts.ready.then(()=>null)')
        assert page.evaluate('[W,H]')==[width,height]
        length=page.evaluate('teaStage.duration')
        assert not problems,problems
        for label, when in PRINTS.items():
            page.evaluate('t=>teaStage.seek(t)',when)
            page.screenshot(path=screens/(label+'.png'))
        print('STILLS_OK',len(PRINTS),flush=True)
        if photos_only:
            browser.close()
            return
        number=round(length*rate/1000)
        # Keep each completed section until the final movie decodes cleanly.
        # Only one renderer runs at a time. Encoding starts after Chrome exits.
        takes=OUT/'qa'/f'takes-{digest[:16]}-{width}-{rate}'
        takes.mkdir(exist_ok=True)
        entries=[]
        started=time.monotonic()
        step=rate*3
        take=Counter()
        for start in range(0,number,step):
            stop=min(number,start+step)
            target=takes/f'{start:05d}.mjpg'
            entry=target.with_suffix('.json')
            meta=json.loads(entry.read_text(encoding='utf8')) if entry.exists() else {}
            if not (target.exists() and meta.get('frames')==stop-start and
                    filehash(target)==meta.get('hash') and sum(meta.get('rooms',{}).values())==stop-start):
                rooms=Counter()
                part=target.with_suffix('.part')
                with part.open('wb') as out:
                    for i in range(start,stop):
                        clock=i*1000/rate
                        room=page.evaluate('t=>{teaStage.seek(t);return teaStage.state().room}',clock)
                        rooms[room]+=1
                        encoded=page.screenshot(type='jpeg', quality=97)
                        assert encoded[:2]==b'\xff\xd8' and encoded[-2:]==b'\xff\xd9'
                        out.write(encoded)
                        assert not problems, problems[:3]
                part.replace(target)
                meta={'frames':stop-start,'hash':filehash(target),'rooms':rooms}
                temp=entry.with_suffix('.new')
                temp.write_text(json.dumps(meta),encoding='utf8')
                temp.replace(entry)
            take.update(meta['rooms'])
            entries.append((target,entry))
            print(f'Captured {stop}/{number} frames, {time.monotonic()-started:.1f}s',flush=True)
        browser.close()
        assert not problems and len(take)==4 and sum(take.values())==number
        assert digest==filehash(HTML)
        video=Path(tmp)/'show.mp4'
        cmd=[str(binary),'-nostdin','-hide_banner','-loglevel','error','-xerror',
             '-f','image2pipe','-framerate',str(rate),'-c:v','mjpeg','-threads','1','-i','pipe:0',
             '-filter_threads','1','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
             '-c:v','libx264','-threads','2','-preset','fast','-crf','16','-movflags','+faststart',
             '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
             '-metadata','title=Claude 大小姐 · 橙花赴约','-an',str(video)]
        print('Encoding H.264',flush=True)
        with subprocess.Popen(cmd,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL) as ff:
            try:
                for target,_ in entries:
                    with target.open('rb') as source:
                        shutil.copyfileobj(source,ff.stdin,256*1024)
            finally:
                ff.stdin.close()
            assert ff.wait()==0,'FFmpeg failed'
        check=subprocess.run([str(binary),'-v','error','-xerror','-threads','2','-i',str(video),'-map','0:v:0',
                              '-progress','pipe:1','-f','null','-'],check=True,stdout=subprocess.PIPE,text=True)
        assert 'frame='+str(number)+'\n' in check.stdout
        assert 'progress=end' in check.stdout
        assert digest==filehash(HTML)
        video.replace(FILM)
        details={'html':digest,'file':FILM.name,'sha256':filehash(FILM),
                 'width':width,'height':height,'fps':rate,'frames':number,'ms':length,'rooms':take}
        (OUT/'qa/film.json').write_text(json.dumps(details,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
        for target,entry in entries:
            target.unlink()
            entry.unlink()
        if not any(takes.iterdir()):takes.rmdir()
        print('FILM_OK',details,flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--width',type=int,default=1600)
    parser.add_argument('--fps',type=int,default=30)
    parser.add_argument('--photos-only',action='store_true')
    parser.add_argument('--ffmpeg',type=Path)
    args=parser.parse_args()
    (OUT/'qa').mkdir(exist_ok=True,parents=True)
    run(args.width,args.fps,args.photos_only,args.ffmpeg)
